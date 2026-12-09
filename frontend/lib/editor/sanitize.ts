import sanitizeHtmlLib from "sanitize-html";
import { normalizeCalloutLabel, normalizeCalloutType } from "./callout";

const safeUrlProtocols = ["http", "https", "mailto", "tel"];

export function sanitizeHtml(html: string): string {
  return sanitizeHtmlLib(html, {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "del", "code",
      "pre", "h1", "h2", "h3", "h4", "h5", "h6",
      "ul", "ol", "li", "blockquote", "hr", "a", "img",
      "table", "thead", "tbody", "tr", "th", "td",
      "div", "span",
    ],
    allowedAttributes: {
      "*": ["class", "style"],
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      pre: ["data-language"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
      div: [
        "data-callout",
        "data-callout-type",
        "data-callout-label",
        "data-callout-header",
        "data-callout-body",
        "role",
      ],
      span: ["data-callout-icon", "data-callout-label-text", "aria-hidden"],
    },
    allowedStyles: {},
    allowedSchemes: safeUrlProtocols,
    allowedSchemesByTag: {
      img: ["http", "https", "data"],
    },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: "noopener noreferrer",
        },
      }),
      div: (tagName, attribs) => {
        if ("data-callout" in attribs) {
          const safeType = normalizeCalloutType(attribs["data-callout-type"]);
          const safeLabel = normalizeCalloutLabel(
            attribs["data-callout-label"],
            safeType,
          );
          return {
            tagName,
            attribs: {
              "data-callout": "",
              "data-callout-type": safeType,
              "data-callout-label": safeLabel,
              class: `swiftpy-callout swiftpy-callout-${safeType}`,
              role: "note",
            },
          };
        }

        if ("data-callout-header" in attribs) {
          return {
            tagName,
            attribs: {
              "data-callout-header": "",
              class: "swiftpy-callout-header",
            },
          };
        }

        if ("data-callout-body" in attribs) {
          return {
            tagName,
            attribs: {
              "data-callout-body": "",
              class: "swiftpy-callout-body",
            },
          };
        }

        return { tagName, attribs };
      },
      span: (tagName, attribs) => {
        if ("data-callout-icon" in attribs) {
          const safeType = normalizeCalloutType(attribs["data-callout-icon"]);
          return {
            tagName,
            attribs: {
              "data-callout-icon": safeType,
              class: "swiftpy-callout-icon",
              "aria-hidden": "true",
            },
          };
        }

        if ("data-callout-label-text" in attribs) {
          return {
            tagName,
            attribs: {
              "data-callout-label-text": "",
              class: "swiftpy-callout-label",
            },
          };
        }

        return { tagName, attribs };
      },
    },
  });
}

export function isSafeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;

  try {
    const url = new URL(trimmed);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
  } catch {
    return false;
  }
}
