import {
  type CalloutType,
  normalizeCalloutLabel,
  normalizeCalloutType,
} from "./callout";
import { decodeHtmlEntities } from "./markdown";

export type PublishedHtmlSegment =
  | { kind: "html"; html: string }
  | { kind: "code"; language: string; label: string; code: string }
  | {
      kind: "callout";
      calloutType: CalloutType;
      label: string;
      segments: PublishedHtmlSegment[];
    };

function findClosingDivEnd(html: string, openTagEnd: number): number {
  const divTagRegex = /<(\/)?div\b[^>]*>/gi;
  divTagRegex.lastIndex = openTagEnd;
  let depth = 1;
  let match: RegExpExecArray | null;

  while ((match = divTagRegex.exec(html)) !== null) {
    if (match[1]) {
      depth -= 1;
      if (depth === 0) {
        return divTagRegex.lastIndex;
      }
    } else if (!match[0].endsWith("/>")) {
      depth += 1;
    }
  }

  return -1;
}

function readTagAttribute(tagAttrs: string, attrName: string): string | null {
  const escapedName = attrName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = tagAttrs.match(
    new RegExp(`\\b${escapedName}=(?:"([^"]*)"|'([^']*)')`, "i"),
  );
  if (!match) return null;
  return decodeHtmlEntities(match[1] ?? match[2] ?? "");
}

function extractCalloutInnerHtml(calloutInnerHtml: string): string {
  const bodyOpenMatch = calloutInnerHtml.match(
    /<div\b[^>]*\bdata-callout-body\b[^>]*>/i,
  );
  if (!bodyOpenMatch || bodyOpenMatch.index === undefined) {
    const headerOpenMatch = calloutInnerHtml.match(
      /<div\b[^>]*\bdata-callout-header\b[^>]*>/i,
    );
    if (headerOpenMatch && headerOpenMatch.index !== undefined) {
      const headerEnd = findClosingDivEnd(
        calloutInnerHtml,
        headerOpenMatch.index + headerOpenMatch[0].length,
      );
      if (headerEnd !== -1) {
        return (
          calloutInnerHtml.slice(0, headerOpenMatch.index) +
          calloutInnerHtml.slice(headerEnd)
        );
      }
    }
    return calloutInnerHtml;
  }

  const bodyStart = bodyOpenMatch.index + bodyOpenMatch[0].length;
  const bodyBlockEnd = findClosingDivEnd(calloutInnerHtml, bodyStart);
  if (bodyBlockEnd === -1) {
    return calloutInnerHtml.slice(bodyStart);
  }

  return calloutInnerHtml.slice(bodyStart, bodyBlockEnd - "</div>".length);
}

/**
 * Split sanitized HTML into top-level HTML chunks, code block segments, and
 * callout segments (recursively splitting code blocks inside callout bodies).
 */
export function splitPublishedHtmlBlocks(html: string): PublishedHtmlSegment[] {
  const segments: PublishedHtmlSegment[] = [];
  const calloutOpenRegex = /<div\b([^>]*\bdata-callout\b[^>]*)>/gi;
  const codeBlockRegex =
    /<pre([^>]*)><code([^>]*)>([\s\S]*?)<\/code><\/pre>/gi;

  let cursor = 0;

  while (cursor < html.length) {
    calloutOpenRegex.lastIndex = cursor;
    codeBlockRegex.lastIndex = cursor;

    const nextCallout = calloutOpenRegex.exec(html);
    const nextCode = codeBlockRegex.exec(html);

    if (!nextCallout && !nextCode) {
      break;
    }

    const useCallout =
      nextCallout !== null &&
      (nextCode === null || nextCallout.index <= nextCode.index);

    if (useCallout && nextCallout) {
      if (nextCallout.index > cursor) {
        const before = html.slice(cursor, nextCallout.index).trim();
        if (before) {
          segments.push({ kind: "html", html: before });
        }
      }

      const openTagEnd = nextCallout.index + nextCallout[0].length;
      const closeTagEnd = findClosingDivEnd(html, openTagEnd);
      if (closeTagEnd === -1) {
        const rest = html.slice(nextCallout.index).trim();
        if (rest) {
          segments.push({ kind: "html", html: rest });
        }
        cursor = html.length;
        break;
      }

      const attrs = nextCallout[1] ?? "";
      const calloutType = normalizeCalloutType(
        readTagAttribute(attrs, "data-callout-type"),
      );
      const label = normalizeCalloutLabel(
        readTagAttribute(attrs, "data-callout-label"),
        calloutType,
      );
      const calloutInner = html.slice(
        openTagEnd,
        closeTagEnd - "</div>".length,
      );
      const bodyHtml = extractCalloutInnerHtml(calloutInner);

      segments.push({
        kind: "callout",
        calloutType,
        label,
        segments: splitPublishedHtmlBlocks(bodyHtml),
      });

      cursor = closeTagEnd;
      continue;
    }

    if (nextCode) {
      if (nextCode.index > cursor) {
        const before = html.slice(cursor, nextCode.index).trim();
        if (before) {
          segments.push({ kind: "html", html: before });
        }
      }

      const preAttrs = nextCode[1] ?? "";
      const codeAttrs = nextCode[2] ?? "";
      const classAttr = readTagAttribute(codeAttrs, "class") ?? "";
      const langFromClass = classAttr.match(/\blanguage-([^\s]+)/i)?.[1] ?? "";
      const langFromCodeAttr = readTagAttribute(codeAttrs, "data-language");
      const langFromPreAttr = readTagAttribute(preAttrs, "data-language");
      const rawLang = (
        langFromClass ||
        langFromCodeAttr ||
        langFromPreAttr ||
        "plaintext"
      ).trim();
      const label =
        rawLang === "python"
          ? "Python"
          : rawLang === "plaintext" || rawLang === "text"
            ? "Code"
            : rawLang.toUpperCase();

      segments.push({
        kind: "code",
        language: rawLang,
        label,
        code: decodeHtmlEntities(nextCode[3]).replace(/\n$/, ""),
      });

      cursor = nextCode.index + nextCode[0].length;
    }
  }

  if (cursor < html.length) {
    const remaining = html.slice(cursor).trim();
    if (remaining) {
      segments.push({ kind: "html", html: remaining });
    }
  }

  return segments;
}
