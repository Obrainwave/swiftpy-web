import { Marked, type Lexer, type Tokens } from "marked";
import TurndownService from "turndown";
import { gfm } from "@joplin/turndown-plugin-gfm";
import {
  type CalloutType,
  normalizeCalloutLabel,
  normalizeCalloutType,
  parseCalloutDirectiveAttributes,
  serializeCalloutOpeningLine,
} from "./callout";
import { sanitizeHtml } from "./sanitize";

const SEMANTIC_HTML_TAG_REGEX =
  /<(?:h[1-6]|ul|ol|li|pre|table|thead|tbody|tr|th|td|blockquote|strong|em|a|img|code|hr)\b/i;

/** Return true when clipboard HTML already contains structured rich-text elements. */
export function hasSemanticHtmlMarkup(html: string): boolean {
  return SEMANTIC_HTML_TAG_REGEX.test(html);
}

/** Detect raw Markdown syntax when pasting plain text or unstyled markup. */
export function isLikelyMarkdown(text: string): boolean {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return false;

  return (
    /^[ ]{0,3}:::callout(?=$|[ \t{])/m.test(normalized) ||
    /^#{1,6}\s+\S/m.test(normalized) ||
    /^(`{3,}|~{3,})[a-zA-Z0-9_+-]*\s*$/m.test(normalized) ||
    /^\s*(?:[-*+]|\d+\.)\s+\S/m.test(normalized) ||
    /^>\s+\S/m.test(normalized) ||
    /^\|?[\s:-]+\|[\s|:-]*$/m.test(normalized) ||
    /^(?:\*{3,}|-{3,}|_{3,})\s*$/m.test(normalized) ||
    /(?:\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|`[^`\n]+`|!?\[[^\]]+\]\([^)]+\))/.test(
      normalized,
    )
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface CalloutToken extends Tokens.Generic {
  type: "callout";
  raw: string;
  calloutType: CalloutType;
  calloutLabel: string;
  tokens: Tokens.Generic[];
}

function findNextLineBounds(
  src: string,
  start: number,
): { line: string; nextStart: number } {
  let idx = start;
  while (idx < src.length && src[idx] !== "\n" && src[idx] !== "\r") {
    idx += 1;
  }
  const line = src.slice(start, idx);
  let nextStart = idx;
  if (src[nextStart] === "\r") nextStart += 1;
  if (src[nextStart] === "\n") nextStart += 1;
  return { line, nextStart };
}

function parseCalloutDirectiveBlock(
  src: string,
  lexer: Lexer,
): CalloutToken | undefined {
  const first = findNextLineBounds(src, 0);
  const openMatch = first.line.match(/^[ ]{0,3}:::callout(?=$|[ \t{])(.*)$/);
  if (!openMatch) {
    return undefined;
  }

  const bodyLines: string[] = [];
  let cursor = first.nextStart;
  let activeFence: { char: "`" | "~"; length: number } | null = null;
  let closedEnd = -1;

  while (cursor < src.length) {
    const current = findNextLineBounds(src, cursor);

    if (!activeFence) {
      if (/^[ ]{0,3}:::[ \t]*$/.test(current.line)) {
        closedEnd = current.nextStart;
        break;
      }

      const fenceOpen = current.line.match(/^[ ]{0,3}(`{3,}|~{3,})(.*)$/);
      if (
        fenceOpen &&
        (fenceOpen[1][0] === "~" || !fenceOpen[2].includes("`"))
      ) {
        activeFence = {
          char: fenceOpen[1][0] as "`" | "~",
          length: fenceOpen[1].length,
        };
      }
    } else {
      const fenceClose = current.line.match(/^[ ]{0,3}(`{3,}|~{3,})[ \t]*$/);
      if (
        fenceClose &&
        fenceClose[1][0] === activeFence.char &&
        fenceClose[1].length >= activeFence.length
      ) {
        activeFence = null;
      }
    }

    bodyLines.push(current.line);
    cursor = current.nextStart;
  }

  if (closedEnd === -1) {
    return undefined;
  }

  const { type: calloutType, label: calloutLabel } =
    parseCalloutDirectiveAttributes(openMatch[1] ?? "");

  const bodySource = bodyLines.join("\n");
  const tokens = bodySource.trim()
    ? lexer.blockTokens(bodySource, [])
    : [];

  return {
    type: "callout",
    raw: src.slice(0, closedEnd),
    calloutType,
    calloutLabel,
    tokens,
  };
}

function createMarkdownParser(): Marked {
  const parser = new Marked();
  parser.use({
    gfm: true,
    breaks: false,
    extensions: [
      {
        name: "callout",
        level: "block",
        start(src: string) {
          return src.match(/^[ ]{0,3}:::callout(?=$|[ \t{])/m)?.index;
        },
        tokenizer(src: string) {
          return parseCalloutDirectiveBlock(src, this.lexer);
        },
        renderer(token) {
          const callout = token as CalloutToken;
          const safeType = normalizeCalloutType(callout.calloutType);
          const safeLabel = normalizeCalloutLabel(callout.calloutLabel, safeType);
          const escapedLabel = escapeHtml(safeLabel);
          const innerHtml =
            callout.tokens.length > 0
              ? this.parser.parse(callout.tokens)
              : "<p></p>";

          return (
            `<div class="swiftpy-callout swiftpy-callout-${safeType}" data-callout="" data-callout-type="${safeType}" data-callout-label="${escapedLabel}" role="note">` +
            `<div class="swiftpy-callout-header" data-callout-header="">` +
            `<span class="swiftpy-callout-icon" data-callout-icon="${safeType}" aria-hidden="true"></span>` +
            `<span class="swiftpy-callout-label" data-callout-label-text="">${escapedLabel}</span>` +
            `</div>` +
            `<div class="swiftpy-callout-body" data-callout-body="">${innerHtml}</div>` +
            `</div>\n`
          );
        },
      },
    ],
  });
  return parser;
}

const markdownParser = createMarkdownParser();

/** Restore block Markdown syntax when legacy content was saved with escaped line prefixes or fences. */
export function normalizeEscapedMarkdownBlocks(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const normalized: string[] = [];
  let inRealFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (/^(?:`{3,}|~{3,})/.test(line.trim())) {
      inRealFence = !inRealFence;
      normalized.push(line);
      continue;
    }

    if (inRealFence) {
      normalized.push(line);
      continue;
    }

    const escapedFenceOpen = line.match(/^\\`\\`\\`([a-zA-Z0-9_+-]*)\s*$/);
    if (escapedFenceOpen) {
      let closingIndex = -1;
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^\\`\\`\\`\s*$/.test(lines[j])) {
          closingIndex = j;
          break;
        }
      }

      if (closingIndex !== -1) {
        const innerRaw = lines.slice(i + 1, closingIndex);
        while (innerRaw.length > 0 && innerRaw[0].trim() === "") {
          innerRaw.shift();
        }
        while (
          innerRaw.length > 0 &&
          innerRaw[innerRaw.length - 1].trim() === ""
        ) {
          innerRaw.pop();
        }
        const nonEmpty = innerRaw.filter((entry) => entry.trim().length > 0);
        const isTurndownParagraphSpaced =
          nonEmpty.length > 1 &&
          innerRaw.length === nonEmpty.length * 2 - 1 &&
          innerRaw.every((entry, idx) =>
            idx % 2 === 1 ? entry.trim() === "" : true,
          );
        const innerLines = (
          isTurndownParagraphSpaced
            ? innerRaw.filter((_, idx) => idx % 2 === 0)
            : innerRaw
        ).map((entry) => entry.replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1"));

        normalized.push(`\`\`\`${escapedFenceOpen[1] || ""}`);
        normalized.push(...innerLines);
        normalized.push("```");
        i = closingIndex;
        continue;
      }
    }

    const boldEscapedHeading = line.match(/^\*\*\\(#{1,6})\s+(.+?)\*\*$/);
    if (boldEscapedHeading) {
      normalized.push(`${boldEscapedHeading[1]} ${boldEscapedHeading[2]}`);
      continue;
    }

    const escapedHeading = line.match(/^\\(#{1,6})\s+(.+)$/);
    if (escapedHeading) {
      normalized.push(`${escapedHeading[1]} ${escapedHeading[2]}`);
      continue;
    }

    const escapedBullet = line.match(/^\\([-+*])\s+(.+)$/);
    if (escapedBullet) {
      normalized.push(`${escapedBullet[1]} ${escapedBullet[2]}`);
      continue;
    }

    const escapedOrdered = line.match(/^(\d+)\\\.\s+(.+)$/);
    if (escapedOrdered) {
      normalized.push(`${escapedOrdered[1]}. ${escapedOrdered[2]}`);
      continue;
    }

    const escapedQuote = line.match(/^\\>\s+(.+)$/);
    if (escapedQuote) {
      normalized.push(`> ${escapedQuote[1]}`);
      continue;
    }

    normalized.push(line);
  }

  return normalized.join("\n");
}

export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";

  const normalized = normalizeEscapedMarkdownBlocks(markdown);
  const rendered = markdownParser.parse(normalized);
  return typeof rendered === "string" ? sanitizeHtml(rendered) : "";
}

export function addHeadingIds(
  html: string,
  options: { prefix?: string; levels?: number[]; decodeLabels?: boolean } = {}
): { html: string; headings: { id: string; label: string; level: number }[] } {
  const usedIds = new Map<string, number>();
  const takenIds = new Set<string>();
  const headings: { id: string; label: string; level: number }[] = [];
  const levels = options.levels ?? [2, 3];
  const rendered = html.replace(
    /<(h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (full, tag: string, attrs: string, inner: string) => {
      const level = Number(tag[1]);
      if (!levels.includes(level)) return full;
      const text = inner.replace(/<[^>]+>/g, "").trim();
      const label = options.decodeLabels ? decodeHtmlEntities(text) : text;
      const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
      let count = usedIds.get(base) ?? 0;
      let id = `${options.prefix ?? ""}${base}${count === 0 ? "" : `-${count}`}`;
      while (takenIds.has(id)) {
        count += 1;
        id = `${options.prefix ?? ""}${base}-${count}`;
      }
      usedIds.set(base, count + 1);
      takenIds.add(id);
      headings.push({ id, label, level });
      const cleanAttrs = attrs.replace(/\s+id=(["']).*?\1/i, "");
      const withClass = /\sclass=(["']).*?\1/i.test(cleanAttrs)
        ? cleanAttrs.replace(/\sclass=(["'])(.*?)\1/i, (_match: string, quote: string, classes: string) => ` class=${quote}${classes} scroll-mt-24${quote}`)
        : `${cleanAttrs} class="scroll-mt-24"`;
      return `<${tag}${withClass} id="${id}">${inner}</${tag}>`;
    }
  );
  return { html: rendered, headings };
}

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function getElementAttr(node: unknown, attrName: string): string | null {
  if (!node || typeof node !== "object") return null;
  const maybeEl = node as { getAttribute?: (name: string) => string | null };
  if (typeof maybeEl.getAttribute !== "function") return null;
  return maybeEl.getAttribute(attrName);
}

export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";

  const turndown = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
  });

  const baseEscape = turndown.escape.bind(turndown);
  turndown.escape = (text: string) =>
    baseEscape(text).replace(
      /^([ ]{0,3}):::(callout(?=$|[ \t{]))/gm,
      "$1\\:::$2",
    );

  turndown.use(gfm);
  turndown.addRule("calloutHeader", {
    filter: (node) =>
      node.nodeName === "DIV" && getElementAttr(node, "data-callout-header") !== null,
    replacement: () => "",
  });

  turndown.addRule("callout", {
    filter: (node) =>
      node.nodeName === "DIV" && getElementAttr(node, "data-callout") !== null,
    replacement: (content, node) => {
      const safeType = normalizeCalloutType(
        getElementAttr(node, "data-callout-type"),
      );
      const safeLabel = normalizeCalloutLabel(
        getElementAttr(node, "data-callout-label"),
        safeType,
      );
      const opening = serializeCalloutOpeningLine(safeType, safeLabel);
      const body = content.replace(/^\s*\n+|\n+\s*$/g, "").trimEnd();
      return body
        ? `\n\n${opening}\n${body}\n:::\n\n`
        : `\n\n${opening}\n:::\n\n`;
    },
  });

  turndown.addRule("fencedCodeBlock", {
    filter: (node) => node.nodeName === "PRE",
    replacement: (_content, node) => {
      const pre = node as HTMLPreElement;
      const code = pre.querySelector("code");
      const rawLanguage =
        code?.getAttribute("class")?.match(/\blanguage-([\w+-]+)/)?.[1] ??
        pre.getAttribute("data-language") ??
        "";
      const languageClass = rawLanguage === "plaintext" ? "" : rawLanguage;
      const source = (code?.textContent ?? pre.textContent ?? "").replace(
        /\n$/,
        "",
      );
      return `\n\n\`\`\`${languageClass}\n${source}\n\`\`\`\n\n`;
    },
  });

  return turndown.turndown(sanitizeHtml(html)).trim();
}
