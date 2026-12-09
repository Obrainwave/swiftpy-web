import {
  Node as TipTapNode,
  type Extensions,
  type JSONContent,
  generateHTML,
  generateJSON,
  getSchema,
  mergeAttributes,
} from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { CalloutNode } from "./callout-node";
import {
  normalizeCalloutLabel,
  normalizeCalloutType,
  serializeCalloutOpeningLine,
} from "./callout";
import { htmlToMarkdown, markdownToHtml } from "./markdown";

/** Schema-only CodeBlock matching `CodeBlockExtension` without importing browser CodeMirror views. */
export const CodeBlockSchemaNode = TipTapNode.create({
  name: "codeBlock",
  content: "text*",
  marks: "",
  group: "block",
  code: true,
  defining: true,

  addAttributes() {
    return {
      language: {
        default: "plaintext",
        parseHTML: (element) => {
          const dataLang = element.getAttribute("data-language")?.trim();
          if (dataLang) return dataLang;
          const codeClass =
            element.querySelector("code")?.getAttribute("class") ?? "";
          const match = codeClass.match(/\blanguage-([\w+-]+)/);
          return match?.[1] || "plaintext";
        },
        renderHTML: (attributes) => ({
          "data-language": attributes.language || "plaintext",
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "pre", preserveWhitespace: "full" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const language =
      typeof node.attrs.language === "string" && node.attrs.language.trim()
        ? node.attrs.language.trim()
        : "plaintext";
    return [
      "pre",
      mergeAttributes(HTMLAttributes, { "data-language": language }),
      ["code", { class: `language-${language}` }, 0],
    ];
  },
});

/** Build the isomorphic set of Tiptap extensions matching `RichTextEditor` schema. */
export function createSchemaEditorExtensions(): Extensions {
  return [
    StarterKit.configure({ codeBlock: false, link: false, underline: false }),
    Underline,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
    }),
    Image.configure({ allowBase64: false }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    CodeBlockSchemaNode,
    CalloutNode,
  ];
}

const EMPTY_TIPTAP_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

/**
 * Normalize callout node attributes throughout a Tiptap JSON tree so invalid
 * or missing attributes fall back safely against the schema.
 */
export function normalizeTiptapJson(doc: JSONContent): JSONContent {
  if (!doc || typeof doc !== "object") {
    return EMPTY_TIPTAP_DOC;
  }

  const nextContent = Array.isArray(doc.content)
    ? doc.content.map((child) => normalizeTiptapJson(child))
    : undefined;

  if (doc.type === "callout") {
    const safeType = normalizeCalloutType(doc.attrs?.type);
    const safeLabel = normalizeCalloutLabel(doc.attrs?.label, safeType);
    const bodyContent =
      nextContent && nextContent.length > 0
        ? nextContent
        : [{ type: "paragraph" }];

    return {
      ...doc,
      attrs: {
        type: safeType,
        label: safeLabel,
      },
      content: bodyContent,
    };
  }

  return nextContent !== undefined ? { ...doc, content: nextContent } : doc;
}

/**
 * Convert Markdown into a Tiptap JSON document using the shared Callout-aware schema.
 */
export function markdownToTiptapJson(markdown: string): JSONContent {
  const html = markdownToHtml(markdown);
  if (!html) {
    return EMPTY_TIPTAP_DOC;
  }

  const extensions = createSchemaEditorExtensions();
  if (
    typeof window !== "undefined" &&
    typeof window.DOMParser === "function"
  ) {
    return normalizeTiptapJson(generateJSON(html, extensions));
  }

  throw new Error(
    "markdownToTiptapJson requires a DOMParser environment (browser or jsdom).",
  );
}

function serializeTextWithMarks(node: JSONContent): string {
  let text = node.text ?? "";
  const marks = node.marks ?? [];

  const hasCode = marks.some((mark) => mark.type === "code");
  if (hasCode) {
    const wrapped = text.includes("`") ? `\`\` ${text} \`\`` : `\`${text}\``;
    const linkMark = marks.find((mark) => mark.type === "link");
    return linkMark?.attrs?.href
      ? `[${wrapped}](${String(linkMark.attrs.href)})`
      : wrapped;
  }

  text = text.replace(/^([ ]{0,3}):::(callout(?=$|[ \t{]))/gm, "$1\\:::$2");

  for (const mark of marks) {
    switch (mark.type) {
      case "bold":
        text = `**${text}**`;
        break;
      case "italic":
        text = `*${text}*`;
        break;
      case "strike":
        text = `~~${text}~~`;
        break;
      case "underline":
        text = `<u>${text}</u>`;
        break;
      case "link":
        if (mark.attrs?.href) {
          text = `[${text}](${String(mark.attrs.href)})`;
        }
        break;
      default:
        break;
    }
  }

  return text;
}

function serializeInlineContent(nodes: JSONContent[] | undefined): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((child) => {
      if (child.type === "text") {
        return serializeTextWithMarks(child);
      }
      if (child.type === "hardBreak") {
        return "  \n";
      }
      if (child.type === "image" && child.attrs?.src) {
        const alt = String(child.attrs.alt ?? "");
        const src = String(child.attrs.src);
        return `![${alt}](${src})`;
      }
      return "";
    })
    .join("");
}

function serializeListItem(
  item: JSONContent,
  prefix: string,
  indentLevel: number,
): string {
  const indent = "  ".repeat(indentLevel);
  const children = item.content ?? [];
  if (children.length === 0) {
    return `${indent}${prefix}`;
  }

  const lines: string[] = [];
  children.forEach((child, index) => {
    if (index === 0 && child.type === "paragraph") {
      lines.push(`${indent}${prefix}${serializeInlineContent(child.content)}`);
      return;
    }
    if (child.type === "bulletList" || child.type === "orderedList") {
      lines.push(serializeBlockNode(child, indentLevel + 1));
      return;
    }
    const blockMd = serializeBlockNode(child, indentLevel + 1);
    if (blockMd) {
      lines.push(
        blockMd
          .split("\n")
          .map((line) => (line ? `${indent}  ${line}` : ""))
          .join("\n"),
      );
    }
  });

  return lines.join("\n");
}

function serializeTable(node: JSONContent): string {
  const rows = node.content ?? [];
  if (rows.length === 0) return "";

  const matrix = rows.map((row) =>
    (row.content ?? []).map((cell) =>
      (cell.content ?? [])
        .map((block) => serializeInlineContent(block.content))
        .join(" ")
        .replace(/\|/g, "\\|")
        .trim(),
    ),
  );

  const colCount = Math.max(1, ...matrix.map((row) => row.length));
  const normalizeRow = (cells: string[]) =>
    `| ${Array.from({ length: colCount }, (_, idx) => cells[idx] ?? "").join(" | ")} |`;

  const header = normalizeRow(matrix[0] ?? []);
  const separator = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = matrix.slice(1).map(normalizeRow);

  return [header, separator, ...body].join("\n");
}

function serializeBlockNode(node: JSONContent, listIndent = 0): string {
  switch (node.type) {
    case "paragraph":
      return serializeInlineContent(node.content);

    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `${"#".repeat(level)} ${serializeInlineContent(node.content)}`;
    }

    case "horizontalRule":
      return "---";

    case "image": {
      const src = String(node.attrs?.src ?? "");
      if (!src) return "";
      const alt = String(node.attrs?.alt ?? "");
      return `![${alt}](${src})`;
    }

    case "codeBlock": {
      const rawLang = String(node.attrs?.language ?? "").trim();
      const lang = rawLang === "plaintext" ? "" : rawLang;
      const code = (node.content ?? [])
        .map((child) => child.text ?? "")
        .join("");
      return `\`\`\`${lang}\n${code.replace(/\n$/, "")}\n\`\`\``;
    }

    case "blockquote": {
      const inner = serializeBlockList(node.content);
      return inner
        .split("\n")
        .map((line) => (line.trim() ? `> ${line}` : ">"))
        .join("\n");
    }

    case "bulletList":
      return (node.content ?? [])
        .map((item) => serializeListItem(item, "- ", listIndent))
        .join("\n");

    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, idx) =>
          serializeListItem(item, `${start + idx}. `, listIndent),
        )
        .join("\n");
    }

    case "table":
      return serializeTable(node);

    case "callout": {
      const safeType = normalizeCalloutType(node.attrs?.type);
      const safeLabel = normalizeCalloutLabel(node.attrs?.label, safeType);
      const opening = serializeCalloutOpeningLine(safeType, safeLabel);
      const body = serializeBlockList(node.content).trim();
      return body ? `${opening}\n${body}\n:::` : `${opening}\n:::`;
    }

    default:
      return node.content ? serializeBlockList(node.content) : "";
  }
}

function serializeBlockList(nodes: JSONContent[] | undefined): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((child) => serializeBlockNode(child))
    .filter((block, idx, arr) => block !== "" || arr.length > 1)
    .join("\n\n")
    .trim();
}

/**
 * Convert a Tiptap JSON document into Markdown.
 * Validates the document against the schema (including CalloutNode) when possible
 * and uses HTML/Turndown when a DOM is available, with an isomorphic fallback.
 */
export function tiptapJsonToMarkdown(doc: JSONContent): string {
  const normalized = normalizeTiptapJson(doc);
  const extensions = createSchemaEditorExtensions();
  const schema = getSchema(extensions);

  // Validate against ProseMirror schema so malformed structures are caught/normalized cleanly
  const pmDoc = ProseMirrorNode.fromJSON(schema, normalized);
  const validatedJson = pmDoc.toJSON() as JSONContent;

  if (typeof document !== "undefined") {
    const html = generateHTML(validatedJson, extensions);
    return htmlToMarkdown(html);
  }

  return serializeBlockList(validatedJson.content);
}
