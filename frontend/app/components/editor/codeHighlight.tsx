import React from "react";

const TOKEN_CLASS = {
  comment: "italic text-foreground-muted",
  string: "text-emerald-600 dark:text-emerald-400",
  decorator: "font-medium text-secondary",
  number: "text-amber-600 dark:text-amber-400",
  keyword: "font-medium text-violet-600 dark:text-violet-400",
  declaration: "font-semibold text-primary dark:text-rose-400",
  type: "font-medium text-sky-600 dark:text-sky-400",
  property: "font-medium text-sky-600 dark:text-sky-400",
  variable: "text-amber-600 dark:text-amber-400",
  plain: "text-foreground",
} as const;

type TokenKind = keyof typeof TOKEN_CLASS;

const PYTHON_PURPLE_KEYWORDS = new Set([
  "from",
  "import",
  "return",
  "if",
  "elif",
  "else",
  "for",
  "while",
  "in",
  "not",
  "and",
  "or",
  "as",
  "with",
  "try",
  "except",
  "raise",
  "pass",
  "None",
  "True",
  "False",
]);

const PYTHON_PRIMARY_KEYWORDS = new Set(["async", "await", "def", "class"]);

const PYTHON_TOKEN_REGEX =
  /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(@[A-Za-z_][\w.]*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/gm;

function renderToken(key: string | number, kind: TokenKind, text: string) {
  return (
    <span key={key} className={TOKEN_CLASS[kind]}>
      {text}
    </span>
  );
}

/**
 * Existing Python line highlighter preserved verbatim for backwards compatibility.
 */
export function renderHighlightedPythonLine(line: string, lineIndex: number) {
  if (!line) {
    return <div key={lineIndex} className="h-[1.65em]" />;
  }

  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let prevIdentifier: string | null = null;
  let match: RegExpExecArray | null;

  PYTHON_TOKEN_REGEX.lastIndex = 0;
  while ((match = PYTHON_TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }

    const [full, comment, str, decorator, number, word] = match;

    if (comment) {
      tokens.push(renderToken(match.index, "comment", comment));
    } else if (str) {
      tokens.push(renderToken(match.index, "string", str));
    } else if (decorator) {
      tokens.push(renderToken(match.index, "decorator", decorator));
    } else if (number) {
      tokens.push(renderToken(match.index, "number", number));
    } else if (word) {
      let tokenKind: TokenKind = "plain";
      if (PYTHON_PURPLE_KEYWORDS.has(word)) {
        tokenKind = "keyword";
      } else if (PYTHON_PRIMARY_KEYWORDS.has(word)) {
        tokenKind = "declaration";
      } else if (
        prevIdentifier === "def" ||
        prevIdentifier === "class" ||
        prevIdentifier === "import" ||
        /^[A-Z]/.test(word)
      ) {
        tokenKind = "type";
      }
      tokens.push(renderToken(match.index, tokenKind, word));
      prevIdentifier = word;
    } else {
      tokens.push(full);
    }

    lastIndex = PYTHON_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return (
    <div key={lineIndex} className="whitespace-pre">
      {tokens}
    </div>
  );
}

function wrapLine(lineIndex: number, content: React.ReactNode) {
  return (
    <div key={lineIndex} className="whitespace-pre">
      {content}
    </div>
  );
}

function renderEmptyLine(lineIndex: number) {
  return <div key={lineIndex} className="h-[1.65em]" />;
}

function findBlockCommentOpen(
  line: string,
  fromIndex: number,
  openDelim: string,
  respectQuotes: boolean,
): number {
  if (!respectQuotes) {
    return line.indexOf(openDelim, fromIndex);
  }

  let quote: string | null = null;
  for (let i = fromIndex; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && i + 1 < line.length) {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }

    // Stop before a single-line `//` comment so `// /*` does not open a block comment
    if (ch === "/" && line[i + 1] === "/") {
      return -1;
    }

    if (line.startsWith(openDelim, i)) {
      return i;
    }
  }
  return -1;
}

/**
 * Splits a line around multi-line block comment delimiters (e.g. `/* ... *\/`
 * or `<!-- ... -->`) while threading `inComment` state across lines.
 */
function renderWithBlockComments(
  lines: string[],
  openDelim: string,
  closeDelim: string,
  renderCodeSegment: (segment: string, keyPrefix: string) => React.ReactNode[],
): React.ReactNode[] {
  let inComment = false;
  const respectQuotes = openDelim === "/*";

  return lines.map((line, lineIndex) => {
    if (!line) {
      return renderEmptyLine(lineIndex);
    }

    const parts: React.ReactNode[] = [];
    let cursor = 0;
    let partIdx = 0;

    while (cursor < line.length) {
      if (inComment) {
        const closeIdx = line.indexOf(closeDelim, cursor);
        if (closeIdx === -1) {
          parts.push(renderToken(`c-${partIdx++}`, "comment", line.slice(cursor)));
          cursor = line.length;
        } else {
          const end = closeIdx + closeDelim.length;
          parts.push(renderToken(`c-${partIdx++}`, "comment", line.slice(cursor, end)));
          cursor = end;
          inComment = false;
        }
      } else {
        const openIdx = findBlockCommentOpen(line, cursor, openDelim, respectQuotes);
        if (openIdx === -1) {
          parts.push(...renderCodeSegment(line.slice(cursor), `s-${partIdx++}-`));
          cursor = line.length;
        } else {
          if (openIdx > cursor) {
            parts.push(...renderCodeSegment(line.slice(cursor, openIdx), `s-${partIdx++}-`));
          }
          const closeIdx = line.indexOf(closeDelim, openIdx + openDelim.length);
          if (closeIdx === -1) {
            parts.push(renderToken(`c-${partIdx++}`, "comment", line.slice(openIdx)));
            cursor = line.length;
            inComment = true;
          } else {
            const end = closeIdx + closeDelim.length;
            parts.push(renderToken(`c-${partIdx++}`, "comment", line.slice(openIdx, end)));
            cursor = end;
          }
        }
      }
    }

    return wrapLine(lineIndex, parts);
  });
}

const JSON_TOKEN_REGEX =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"(?=\s*:))|("(?:[^"\\]|\\.)*")|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b(?:true|false|null)\b)/g;

function highlightJsonSegment(segment: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  JSON_TOKEN_REGEX.lastIndex = 0;
  while ((match = JSON_TOKEN_REGEX.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(segment.slice(lastIndex, match.index));
    }
    const [full, comment, propKey, str, num, literal] = match;
    if (comment) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "comment", comment));
    } else if (propKey) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "property", propKey));
    } else if (str) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "string", str));
    } else if (num) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "number", num));
    } else if (literal) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "keyword", literal));
    } else {
      tokens.push(full);
    }
    lastIndex = JSON_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < segment.length) {
    tokens.push(segment.slice(lastIndex));
  }
  return tokens;
}

const SHELL_KEYWORDS = new Set([
  "if",
  "then",
  "else",
  "elif",
  "fi",
  "for",
  "in",
  "do",
  "done",
  "while",
  "case",
  "esac",
  "export",
  "local",
  "set",
  "unset",
  "source",
  "return",
  "exit",
  "function",
]);

const SHELL_TOKEN_REGEX =
  /((?:^|\s)#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\$\{[^}]+\}|\$[A-Za-z_]\w*)|((?:^|\s)--?[A-Za-z0-9][\w-]*)|(\|\||&&|[|;])|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w./-]*)/g;

function highlightShellLines(lines: string[]): React.ReactNode[] {
  return lines.map((line, lineIndex) => {
    if (!line) return renderEmptyLine(lineIndex);

    const tokens: React.ReactNode[] = [];
    let lastIndex = 0;
    let expectCommand = true;
    let match: RegExpExecArray | null;

    SHELL_TOKEN_REGEX.lastIndex = 0;
    while ((match = SHELL_TOKEN_REGEX.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(line.slice(lastIndex, match.index));
      }

      const [full, comment, str, envVar, flag, operator, num, word] = match;

      if (comment) {
        const leadingSpace = comment.match(/^\s+/)?.[0] ?? "";
        if (leadingSpace) tokens.push(leadingSpace);
        tokens.push(renderToken(match.index, "comment", comment.slice(leadingSpace.length)));
      } else if (str) {
        tokens.push(renderToken(match.index, "string", str));
        expectCommand = false;
      } else if (envVar) {
        tokens.push(renderToken(match.index, "variable", envVar));
        expectCommand = false;
      } else if (flag) {
        const leadingSpace = flag.match(/^\s+/)?.[0] ?? "";
        if (leadingSpace) tokens.push(leadingSpace);
        tokens.push(renderToken(match.index, "decorator", flag.slice(leadingSpace.length)));
        expectCommand = false;
      } else if (operator) {
        tokens.push(renderToken(match.index, "keyword", operator));
        expectCommand = true;
      } else if (num) {
        tokens.push(renderToken(match.index, "number", num));
        expectCommand = false;
      } else if (word) {
        if (SHELL_KEYWORDS.has(word)) {
          tokens.push(renderToken(match.index, "keyword", word));
          expectCommand = word === "then" || word === "do" || word === "else";
        } else if (expectCommand) {
          tokens.push(renderToken(match.index, "declaration", word));
          expectCommand = word === "sudo" || word === "env";
        } else {
          tokens.push(word);
        }
      } else {
        tokens.push(full);
      }

      lastIndex = SHELL_TOKEN_REGEX.lastIndex;
    }

    if (lastIndex < line.length) {
      tokens.push(line.slice(lastIndex));
    }

    return wrapLine(lineIndex, tokens);
  });
}

const HTML_TAG_REGEX =
  /(<!DOCTYPE[^>]*>)|(<\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?>)|(&[A-Za-z0-9#]+;)/gi;
const HTML_ATTR_REGEX = /([A-Za-z_:][\w:.-]*)(\s*=\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\{[^}]*\})|(\b[A-Za-z_:][\w:.-]*\b)/g;

function highlightHtmlAttributes(attrs: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  HTML_ATTR_REGEX.lastIndex = 0;
  while ((match = HTML_ATTR_REGEX.exec(attrs)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(attrs.slice(lastIndex, match.index));
    }
    const [, attrName, eq, attrVal, bareAttr] = match;
    if (attrName && attrVal) {
      nodes.push(renderToken(`${keyPrefix}a-${match.index}`, "property", attrName));
      nodes.push(eq);
      nodes.push(renderToken(`${keyPrefix}v-${match.index}`, "string", attrVal));
    } else if (bareAttr) {
      nodes.push(renderToken(`${keyPrefix}b-${match.index}`, "property", bareAttr));
    }
    lastIndex = HTML_ATTR_REGEX.lastIndex;
  }

  if (lastIndex < attrs.length) {
    nodes.push(attrs.slice(lastIndex));
  }
  return nodes;
}

function highlightMarkupSegment(segment: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  HTML_TAG_REGEX.lastIndex = 0;
  while ((match = HTML_TAG_REGEX.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(segment.slice(lastIndex, match.index));
    }

    const [full, doctype, openBracket, tagName, attrs, closeBracket, entity] = match;
    if (doctype) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "keyword", doctype));
    } else if (tagName) {
      tokens.push(renderToken(`${keyPrefix}o-${match.index}`, "comment", openBracket));
      tokens.push(renderToken(`${keyPrefix}t-${match.index}`, "declaration", tagName));
      if (attrs) {
        tokens.push(...highlightHtmlAttributes(attrs, `${keyPrefix}${match.index}-`));
      }
      tokens.push(renderToken(`${keyPrefix}c-${match.index}`, "comment", closeBracket));
    } else if (entity) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "number", entity));
    } else {
      tokens.push(full);
    }

    lastIndex = HTML_TAG_REGEX.lastIndex;
  }

  if (lastIndex < segment.length) {
    tokens.push(segment.slice(lastIndex));
  }
  return tokens;
}

const CSS_TOKEN_REGEX =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(@[A-Za-z-]+)|(!important\b)|([A-Za-z-]+(?=\s*:))|(--[A-Za-z0-9-]+)|(#[0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|deg|fr)?\b)|([A-Za-z-]+(?=\())/g;

function highlightCssSegment(segment: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  CSS_TOKEN_REGEX.lastIndex = 0;
  while ((match = CSS_TOKEN_REGEX.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(segment.slice(lastIndex, match.index));
    }

    const [full, comment, str, atRule, important, prop, cssVar, hex, num, fn] = match;
    if (comment) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "comment", comment));
    } else if (str) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "string", str));
    } else if (atRule) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "keyword", atRule));
    } else if (important) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "decorator", important));
    } else if (prop || cssVar) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "property", prop || cssVar));
    } else if (hex || num) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "number", hex || num));
    } else if (fn) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "declaration", fn));
    } else {
      tokens.push(full);
    }

    lastIndex = CSS_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < segment.length) {
    tokens.push(segment.slice(lastIndex));
  }
  return tokens;
}

const SQL_PRIMARY_KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "ALTER",
  "DROP",
  "TABLE",
  "INDEX",
  "VIEW",
  "RETURNING",
  "WITH",
]);

const SQL_SECONDARY_KEYWORDS = new Set([
  "AS",
  "AND",
  "OR",
  "NOT",
  "IN",
  "IS",
  "NULL",
  "TRUE",
  "FALSE",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "OUTER",
  "FULL",
  "CROSS",
  "ON",
  "GROUP",
  "BY",
  "ORDER",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "DISTINCT",
  "UNION",
  "ALL",
  "PRIMARY",
  "FOREIGN",
  "KEY",
  "REFERENCES",
  "DEFAULT",
  "UNIQUE",
  "CHECK",
  "CONSTRAINT",
  "CASCADE",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "ASC",
  "DESC",
  "LIKE",
  "ILIKE",
  "BETWEEN",
  "EXISTS",
  "BEGIN",
  "COMMIT",
  "ROLLBACK",
]);

const SQL_TYPES_AND_FUNCS = new Set([
  "INT",
  "INTEGER",
  "BIGINT",
  "SMALLINT",
  "SERIAL",
  "BIGSERIAL",
  "VARCHAR",
  "CHAR",
  "TEXT",
  "BOOLEAN",
  "BOOL",
  "TIMESTAMP",
  "TIMESTAMPTZ",
  "DATE",
  "JSON",
  "JSONB",
  "UUID",
  "NUMERIC",
  "DECIMAL",
  "FLOAT",
  "DOUBLE",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "COALESCE",
  "NOW",
  "LOWER",
  "UPPER",
  "CONCAT",
  "CAST",
]);

const SQL_TOKEN_REGEX =
  /(--.*$)|('(?:[^'\\]|\\.|'')*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;

function highlightSqlSegment(segment: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  SQL_TOKEN_REGEX.lastIndex = 0;
  while ((match = SQL_TOKEN_REGEX.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(segment.slice(lastIndex, match.index));
    }

    const [full, comment, str, num, word] = match;
    if (comment) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "comment", comment));
    } else if (str) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "string", str));
    } else if (num) {
      tokens.push(renderToken(`${keyPrefix}${match.index}`, "number", num));
    } else if (word) {
      const upper = word.toUpperCase();
      if (SQL_PRIMARY_KEYWORDS.has(upper)) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "declaration", word));
      } else if (SQL_SECONDARY_KEYWORDS.has(upper)) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "keyword", word));
      } else if (SQL_TYPES_AND_FUNCS.has(upper)) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "type", word));
      } else {
        tokens.push(word);
      }
    } else {
      tokens.push(full);
    }

    lastIndex = SQL_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < segment.length) {
    tokens.push(segment.slice(lastIndex));
  }
  return tokens;
}

const CONFIG_VALUE_REGEX =
  /((?:^|\s)#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b(?:true|false|null|yes|no|on|off)\b)|(-?\b\d+(?:\.\d+)?\b)/gi;

function highlightConfigLines(lines: string[]): React.ReactNode[] {
  return lines.map((line, lineIndex) => {
    if (!line) return renderEmptyLine(lineIndex);

    const trimmed = line.trim();
    if (trimmed.startsWith("#")) {
      return wrapLine(lineIndex, renderToken(0, "comment", line));
    }

    if (/^\[[^\]]+\]$/.test(trimmed)) {
      return wrapLine(lineIndex, renderToken(0, "declaration", line));
    }

    const kvMatch = line.match(/^(\s*(?:-\s+)?)([A-Za-z0-9_.-]+)(\s*[:=])(.*)$/);
    if (!kvMatch) {
      return wrapLine(lineIndex, line);
    }

    const [, indent, key, sep, rest] = kvMatch;
    const nodes: React.ReactNode[] = [
      indent,
      renderToken("k", "property", key),
      sep,
    ];

    let lastIndex = 0;
    let match: RegExpExecArray | null;
    CONFIG_VALUE_REGEX.lastIndex = 0;
    while ((match = CONFIG_VALUE_REGEX.exec(rest)) !== null) {
      if (match.index > lastIndex) {
        nodes.push(rest.slice(lastIndex, match.index));
      }
      const [full, comment, str, boolLit, num] = match;
      if (comment) {
        const leadingSpace = comment.match(/^\s+/)?.[0] ?? "";
        if (leadingSpace) nodes.push(leadingSpace);
        nodes.push(renderToken(`v-${match.index}`, "comment", comment.slice(leadingSpace.length)));
      } else if (str) {
        nodes.push(renderToken(`v-${match.index}`, "string", str));
      } else if (boolLit) {
        nodes.push(renderToken(`v-${match.index}`, "keyword", boolLit));
      } else if (num) {
        nodes.push(renderToken(`v-${match.index}`, "number", num));
      } else {
        nodes.push(full);
      }
      lastIndex = CONFIG_VALUE_REGEX.lastIndex;
    }

    if (lastIndex < rest.length) {
      nodes.push(rest.slice(lastIndex));
    }

    return wrapLine(lineIndex, nodes);
  });
}

function highlightHttpLines(lines: string[]): React.ReactNode[] {
  let inBody = false;
  return lines.map((line, lineIndex) => {
    if (!line.trim()) {
      inBody = true;
      return renderEmptyLine(lineIndex);
    }

    if (!inBody) {
      const reqMatch = line.match(
        /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)(\s+)(\S+)(\s+)(HTTP\/[\d.]+)$/,
      );
      if (reqMatch) {
        const [, method, s1, target, s2, proto] = reqMatch;
        return wrapLine(lineIndex, [
          renderToken("m", "declaration", method),
          s1,
          renderToken("u", "string", target),
          s2,
          renderToken("p", "keyword", proto),
        ]);
      }

      const resMatch = line.match(/^(HTTP\/[\d.]+)(\s+)(\d{3})(.*)$/);
      if (resMatch) {
        const [, proto, s1, status, reason] = resMatch;
        return wrapLine(lineIndex, [
          renderToken("p", "keyword", proto),
          s1,
          renderToken("s", "number", status),
          renderToken("r", "type", reason),
        ]);
      }

      const headerMatch = line.match(/^([A-Za-z0-9-]+)(:)(.*)$/);
      if (headerMatch) {
        const [, headerName, colon, value] = headerMatch;
        return wrapLine(lineIndex, [
          renderToken("h", "property", headerName),
          colon,
          renderToken("v", "string", value),
        ]);
      }
    }

    return wrapLine(lineIndex, highlightJsonSegment(line, `http-${lineIndex}-`));
  });
}

interface ProgrammingLangSpec {
  declarations: Set<string>;
  keywords: Set<string>;
  hashComments?: boolean;
  dollarVars?: boolean;
}

const JS_TS_SPEC: ProgrammingLangSpec = {
  declarations: new Set([
    "function",
    "async",
    "await",
    "class",
    "interface",
    "type",
    "enum",
    "const",
    "let",
    "var",
  ]),
  keywords: new Set([
    "import",
    "export",
    "from",
    "default",
    "return",
    "if",
    "else",
    "for",
    "while",
    "do",
    "switch",
    "case",
    "break",
    "continue",
    "try",
    "catch",
    "finally",
    "throw",
    "new",
    "typeof",
    "instanceof",
    "in",
    "of",
    "as",
    "extends",
    "implements",
    "readonly",
    "private",
    "public",
    "protected",
    "static",
    "true",
    "false",
    "null",
    "undefined",
    "void",
    "this",
    "super",
    "yield",
  ]),
};

const C_FAMILY_SPEC: ProgrammingLangSpec = {
  declarations: new Set([
    "class",
    "struct",
    "enum",
    "interface",
    "trait",
    "impl",
    "fn",
    "func",
    "function",
    "def",
    "async",
    "await",
    "void",
    "public",
    "private",
    "protected",
    "pub",
    "static",
    "final",
    "const",
    "let",
    "var",
    "mut",
    "type",
    "namespace",
    "package",
    "module",
  ]),
  keywords: new Set([
    "import",
    "using",
    "use",
    "mod",
    "include",
    "require",
    "require_once",
    "from",
    "return",
    "if",
    "else",
    "elsif",
    "elif",
    "for",
    "foreach",
    "while",
    "loop",
    "do",
    "switch",
    "case",
    "match",
    "default",
    "break",
    "continue",
    "try",
    "catch",
    "finally",
    "throw",
    "throws",
    "new",
    "extends",
    "implements",
    "where",
    "in",
    "as",
    "is",
    "go",
    "defer",
    "chan",
    "select",
    "echo",
    "print",
    "true",
    "false",
    "null",
    "nil",
    "nullptr",
    "None",
    "this",
    "self",
    "Self",
    "super",
    "end",
    "sizeof",
    "typedef",
    "auto",
    "int",
    "float",
    "double",
    "bool",
    "boolean",
    "char",
    "string",
    "str",
    "usize",
    "i32",
    "i64",
    "u32",
    "u64",
    "f64",
  ]),
};

const PROGRAMMING_TOKEN_REGEX =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(@[A-Za-z_][\w.]*|#\[[^\]]+\])|(\$[A-Za-z_]\w*)|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;

const HASH_COMMENT_TOKEN_REGEX =
  /(\/\/.*$|#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(@[A-Za-z_][\w.]*)|(\$[A-Za-z_]\w*)|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;

const DECLARATION_PRECEDERS = new Set([
  "function",
  "fn",
  "func",
  "def",
  "class",
  "struct",
  "interface",
  "type",
  "enum",
  "trait",
  "impl",
]);

function highlightProgrammingLines(
  lines: string[],
  spec: ProgrammingLangSpec,
): React.ReactNode[] {
  const regex = spec.hashComments ? HASH_COMMENT_TOKEN_REGEX : PROGRAMMING_TOKEN_REGEX;

  return renderWithBlockComments(lines, "/*", "*/", (segment, keyPrefix) => {
    const tokens: React.ReactNode[] = [];
    let lastIndex = 0;
    let prevIdentifier: string | null = null;
    let match: RegExpExecArray | null;

    regex.lastIndex = 0;
    while ((match = regex.exec(segment)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(segment.slice(lastIndex, match.index));
      }

      const [full, comment, str, decorator, dollarVar, num, word] = match;
      if (comment) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "comment", comment));
      } else if (str) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "string", str));
      } else if (decorator) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "decorator", decorator));
      } else if (dollarVar) {
        tokens.push(
          renderToken(
            `${keyPrefix}${match.index}`,
            spec.dollarVars ? "variable" : "plain",
            dollarVar,
          ),
        );
      } else if (num) {
        tokens.push(renderToken(`${keyPrefix}${match.index}`, "number", num));
      } else if (word) {
        let tokenKind: TokenKind = "plain";
        if (spec.declarations.has(word)) {
          tokenKind = "declaration";
        } else if (spec.keywords.has(word)) {
          tokenKind = "keyword";
        } else if (
          (prevIdentifier && DECLARATION_PRECEDERS.has(prevIdentifier)) ||
          /^[A-Z][A-Za-z0-9_]*$/.test(word)
        ) {
          tokenKind = "type";
        }
        tokens.push(renderToken(`${keyPrefix}${match.index}`, tokenKind, word));
        prevIdentifier = word;
      } else {
        tokens.push(full);
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < segment.length) {
      tokens.push(segment.slice(lastIndex));
    }
    return tokens;
  });
}

function highlightPlainLines(lines: string[]): React.ReactNode[] {
  return lines.map((line, idx) => (
    <div key={idx} className="whitespace-pre">
      {line.startsWith("#") ? (
        <span className={TOKEN_CLASS.comment}>{line}</span>
      ) : (
        line || " "
      )}
    </div>
  ));
}

/**
 * Highlights code lines for all Docs-supported languages using the unified
 * Docs color palette while keeping Python highlighting behavior identical.
 */
export function renderHighlightedCodeLines(
  code: string,
  language: string,
): React.ReactNode[] {
  const lines = code.split("\n");
  const lang = language.trim().toLowerCase();

  if (lang === "python" || lang === "py") {
    return lines.map((line, idx) => renderHighlightedPythonLine(line, idx));
  }

  if (lang === "json" || lang === "jsonc") {
    return renderWithBlockComments(lines, "/*", "*/", highlightJsonSegment);
  }

  if (
    lang === "bash" ||
    lang === "sh" ||
    lang === "shell" ||
    lang === "zsh" ||
    lang === "console" ||
    lang === "terminal"
  ) {
    return highlightShellLines(lines);
  }

  if (lang === "html" || lang === "xml" || lang === "svg") {
    return renderWithBlockComments(lines, "<!--", "-->", highlightMarkupSegment);
  }

  if (lang === "css" || lang === "scss" || lang === "less") {
    return renderWithBlockComments(lines, "/*", "*/", highlightCssSegment);
  }

  if (lang === "sql") {
    return renderWithBlockComments(lines, "/*", "*/", highlightSqlSegment);
  }

  if (
    lang === "yaml" ||
    lang === "yml" ||
    lang === "toml" ||
    lang === "ini" ||
    lang === "env" ||
    lang === "dotenv"
  ) {
    return highlightConfigLines(lines);
  }

  if (lang === "http") {
    return highlightHttpLines(lines);
  }

  if (
    lang === "javascript" ||
    lang === "js" ||
    lang === "typescript" ||
    lang === "ts" ||
    lang === "jsx" ||
    lang === "tsx"
  ) {
    return highlightProgrammingLines(lines, JS_TS_SPEC);
  }

  if (lang === "php") {
    return highlightProgrammingLines(lines, {
      ...C_FAMILY_SPEC,
      hashComments: true,
      dollarVars: true,
    });
  }

  if (lang === "ruby" || lang === "rb") {
    return highlightProgrammingLines(lines, {
      ...C_FAMILY_SPEC,
      hashComments: true,
    });
  }

  if (
    lang === "java" ||
    lang === "go" ||
    lang === "rust" ||
    lang === "rs" ||
    lang === "c" ||
    lang === "cpp" ||
    lang === "c++" ||
    lang === "csharp" ||
    lang === "cs" ||
    lang === "c#" ||
    lang === "swift" ||
    lang === "kotlin"
  ) {
    return highlightProgrammingLines(lines, C_FAMILY_SPEC);
  }

  return highlightPlainLines(lines);
}
