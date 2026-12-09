export const CALLOUT_TYPES = ["info", "warning", "success", "tip"] as const;

export type CalloutType = (typeof CALLOUT_TYPES)[number];

export const DEFAULT_CALLOUT_TYPE: CalloutType = "info";

export interface CalloutVariantConfig {
  type: CalloutType;
  shortName: string;
  defaultLabel: string;
}

export const CALLOUT_VARIANTS: Record<CalloutType, CalloutVariantConfig> = {
  info: {
    type: "info",
    shortName: "Info",
    defaultLabel: "Information",
  },
  warning: {
    type: "warning",
    shortName: "Warning",
    defaultLabel: "Warning",
  },
  success: {
    type: "success",
    shortName: "Success",
    defaultLabel: "Success",
  },
  tip: {
    type: "tip",
    shortName: "Tip",
    defaultLabel: "Tip",
  },
};

const CALLOUT_TYPE_SET = new Set<string>(CALLOUT_TYPES);

const DEFAULT_LABEL_SET = new Set<string>(
  Object.values(CALLOUT_VARIANTS).map((variant) =>
    variant.defaultLabel.toLowerCase(),
  ),
);

/** Normalize any input into one of the four supported callout types. */
export function normalizeCalloutType(value: unknown): CalloutType {
  if (typeof value !== "string") {
    return DEFAULT_CALLOUT_TYPE;
  }

  const normalized = value.trim().toLowerCase();
  if (CALLOUT_TYPE_SET.has(normalized)) {
    return normalized as CalloutType;
  }

  return DEFAULT_CALLOUT_TYPE;
}

/** Sanitize a label string to single-line text; preserves empty strings when explicitly allowed. */
export function sanitizeCalloutLabelInput(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ");
}

/** Resolve a valid, non-empty display label for the given callout type. */
export function normalizeCalloutLabel(
  value: unknown,
  type: CalloutType = DEFAULT_CALLOUT_TYPE,
): string {
  const safeType = normalizeCalloutType(type);
  const cleaned = sanitizeCalloutLabelInput(value).trim();
  return cleaned || CALLOUT_VARIANTS[safeType].defaultLabel;
}

/** Return true when a label is empty or matches any variant's default label. */
export function isDefaultCalloutLabel(
  value: string | null | undefined,
): boolean {
  const trimmed = (value ?? "").trim().toLowerCase();
  return trimmed === "" || DEFAULT_LABEL_SET.has(trimmed);
}

/** Escape attribute text for safe `:::callout{type="..." label="..."}` serialization. */
export function escapeCalloutDirectiveValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Format the canonical opening Markdown directive line for a callout. */
export function serializeCalloutOpeningLine(
  type: unknown,
  label: unknown,
): string {
  const safeType = normalizeCalloutType(type);
  const safeLabel = normalizeCalloutLabel(label, safeType);
  return `:::callout{type="${safeType}" label="${escapeCalloutDirectiveValue(safeLabel)}"}`;
}

/**
 * Parse `{type="..." label="..."}` attributes from a `:::callout` opening line.
 * Unrecognized, malformed, or unsafe attributes are ignored without throwing.
 */
export function parseCalloutDirectiveAttributes(rawAttrPart: string): {
  type: CalloutType;
  label: string;
} {
  const trimmed = rawAttrPart.trim();
  if (!trimmed.startsWith("{")) {
    return {
      type: DEFAULT_CALLOUT_TYPE,
      label: CALLOUT_VARIANTS[DEFAULT_CALLOUT_TYPE].defaultLabel,
    };
  }

  const endBraceIndex = findClosingBraceIndex(trimmed);
  const inner =
    endBraceIndex !== -1 ? trimmed.slice(1, endBraceIndex) : trimmed.slice(1);

  const parsed = parseAttributePairs(inner);
  const safeType = normalizeCalloutType(parsed.type);
  const safeLabel = normalizeCalloutLabel(parsed.label, safeType);

  return { type: safeType, label: safeLabel };
}

function findClosingBraceIndex(input: string): number {
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 1; i < input.length; i += 1) {
    const ch = input[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && quote !== null) {
      escaped = true;
      continue;
    }
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "}") {
      return i;
    }
  }

  return -1;
}

function parseAttributePairs(input: string): Record<string, string> {
  const result: Record<string, string> = {};
  let index = 0;

  while (index < input.length) {
    while (index < input.length && /[\s,]/.test(input[index])) {
      index += 1;
    }
    if (index >= input.length) break;

    const keyStart = index;
    while (index < input.length && /[A-Za-z0-9_-]/.test(input[index])) {
      index += 1;
    }
    const key = input.slice(keyStart, index).toLowerCase();

    if (!key) {
      index += 1;
      continue;
    }

    while (index < input.length && /\s/.test(input[index])) {
      index += 1;
    }

    if (input[index] !== "=") {
      continue;
    }
    index += 1;

    while (index < input.length && /\s/.test(input[index])) {
      index += 1;
    }
    if (index >= input.length) break;

    let value = "";
    const quote = input[index];
    if (quote === '"' || quote === "'") {
      index += 1;
      let escaped = false;
      while (index < input.length) {
        const ch = input[index];
        if (escaped) {
          value += ch;
          escaped = false;
          index += 1;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          index += 1;
          continue;
        }
        if (ch === quote) {
          index += 1;
          break;
        }
        value += ch;
        index += 1;
      }
    } else {
      const valStart = index;
      while (index < input.length && !/[\s}]/.test(input[index])) {
        index += 1;
      }
      value = input.slice(valStart, index);
    }

    if (key === "type" || key === "label") {
      result[key] = value;
    }
  }

  return result;
}
