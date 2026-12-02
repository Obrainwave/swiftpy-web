import axios from "axios";

export interface ParsedApiError {
  message: string;
  messages: string[];
  fieldErrors: Record<string, string>;
  fieldErrorLists: Record<string, string[]>;
  status?: number;
}

const GENERIC_ERROR_CODES = new Set([
  "validation_error",
  "internal_error",
  "conflict",
  "bad_request",
  "unauthorized",
  "forbidden",
  "not_found",
]);

function pushUnique(target: string[], value: string): void {
  const trimmed = value.trim();
  if (trimmed && !target.includes(trimmed)) {
    target.push(trimmed);
  }
}

function toStringList(value: unknown): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (const entry of value) {
      if (typeof entry === "string") {
        pushUnique(items, entry);
      } else if (
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as { msg?: unknown }).msg === "string"
      ) {
        pushUnique(items, (entry as { msg: string }).msg);
      }
    }
    return items;
  }
  return [];
}

function parseErrorsField(
  rawErrors: unknown,
  fieldErrors: Record<string, string>,
  fieldErrorLists: Record<string, string[]>,
  messages: string[]
): void {
  if (Array.isArray(rawErrors)) {
    for (const msg of toStringList(rawErrors)) {
      pushUnique(messages, msg);
    }
    return;
  }

  if (typeof rawErrors !== "object" || rawErrors === null) {
    return;
  }

  for (const [field, rawValue] of Object.entries(
    rawErrors as Record<string, unknown>
  )) {
    const list = toStringList(rawValue);
    if (list.length === 0) continue;

    fieldErrorLists[field] = list;
    if (!fieldErrors[field]) {
      fieldErrors[field] = list[0];
    }
    for (const msg of list) {
      pushUnique(messages, msg);
    }
  }
}

function parseDetailField(
  rawDetail: unknown,
  fieldErrors: Record<string, string>,
  fieldErrorLists: Record<string, string[]>,
  messages: string[]
): string | null {
  if (typeof rawDetail === "string") {
    const trimmed = rawDetail.trim();
    return trimmed || null;
  }

  if (Array.isArray(rawDetail)) {
    for (const item of rawDetail) {
      if (typeof item === "string") {
        pushUnique(messages, item);
        continue;
      }
      if (typeof item !== "object" || item === null) continue;
      const entry = item as { msg?: unknown; loc?: unknown };
      if (typeof entry.msg !== "string") continue;

      const msg = entry.msg.trim();
      if (!msg) continue;
      pushUnique(messages, msg);

      if (Array.isArray(entry.loc) && entry.loc.length > 0) {
        const lastKey = entry.loc[entry.loc.length - 1];
        if (typeof lastKey === "string" && lastKey) {
          fieldErrorLists[lastKey] = [...(fieldErrorLists[lastKey] ?? []), msg];
          if (!fieldErrors[lastKey]) {
            fieldErrors[lastKey] = msg;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Extract structured field errors and human-readable message(s) from any
 * backend Axios response or runtime error.
 */
export function parseApiError(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): ParsedApiError {
  const messages: string[] = [];
  const fieldErrors: Record<string, string> = {};
  const fieldErrorLists: Record<string, string[]> = {};

  if (!error) {
    return { message: fallback, messages: [], fieldErrors, fieldErrorLists };
  }

  const isAxios = axios.isAxiosError(error);
  const status = isAxios ? error.response?.status : undefined;
  const responseData: unknown = isAxios
    ? error.response?.data
    : typeof error === "object" && "response" in error
      ? (error as { response?: { data?: unknown } }).response?.data
      : undefined;

  if (typeof responseData === "string" && responseData.trim()) {
    pushUnique(messages, responseData);
  } else if (typeof responseData === "object" && responseData !== null) {
    const payload = responseData as Record<string, unknown>;
    parseErrorsField(payload.errors, fieldErrors, fieldErrorLists, messages);
    const detailText = parseDetailField(
      payload.detail,
      fieldErrors,
      fieldErrorLists,
      messages
    );
    const messageText =
      typeof payload.message === "string" && payload.message.trim()
        ? payload.message.trim()
        : null;
    const rawErrorText =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error.trim()
        : null;

    if (messages.length === 0) {
      if (detailText) {
        pushUnique(messages, detailText);
      } else if (messageText) {
        pushUnique(messages, messageText);
      } else if (rawErrorText && !GENERIC_ERROR_CODES.has(rawErrorText.toLowerCase())) {
        pushUnique(messages, rawErrorText);
      }
    }
  }

  if (messages.length > 0) {
    return {
      message: messages.join(" "),
      messages,
      fieldErrors,
      fieldErrorLists,
      status,
    };
  }

  if (error instanceof Error && error.message.trim()) {
    const rawMsg = error.message.trim();
    const isGenericAxiosStatus = /^Request failed with status code \d+$/i.test(rawMsg);
    const resolved = isGenericAxiosStatus ? fallback : rawMsg;
    return {
      message: resolved,
      messages: [resolved],
      fieldErrors,
      fieldErrorLists,
      status,
    };
  }

  return {
    message: fallback,
    messages: fallback ? [fallback] : [],
    fieldErrors,
    fieldErrorLists,
    status,
  };
}

/** Return the single human-readable error message for an API or runtime error. */
export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  return parseApiError(error, fallback).message;
}

/**
 * Mutate an AxiosError's `message` in place using the parsed backend error so
 * callers reading `error.message` directly display the real server reason.
 */
export function enrichAxiosError<T>(error: T): T {
  if (axios.isAxiosError(error) && error.response) {
    const parsed = parseApiError(error, error.message);
    if (parsed.message) {
      error.message = parsed.message;
    }
  }
  return error;
}
