/**
 * Truncates a string to a specified number of words.
 *
 * @param text - The sentence or paragraph to cut off.
 * @param maxWords - The maximum number of words to keep.
 * @param suffix - The string to append if truncated (defaults to "...").
 * @returns The truncated string.
 */
export function truncateWords(
  text: string,
  maxWords: number,
  suffix: string = "...",
): string {
  const trimmedText = text.trim();

  if (!trimmedText || maxWords <= 0) {
    return "";
  }

  // Split by one or more whitespace characters to handle multiple spaces or newlines
  const words = trimmedText.split(/\s+/);

  if (words.length <= maxWords) {
    return trimmedText;
  }

  return words.slice(0, maxWords).join(" ") + suffix;
}

/**
 * Truncates a string to a specified number of characters.
 *
 * @param text - The string to cut off.
 * @param maxLength - The maximum number of characters to keep.
 * @param suffix - The string to append if truncated (defaults to "...").
 * @returns The truncated string.
 */
export function truncateChars(
  text: string,
  maxLength: number,
  suffix: string = "...",
): string {
  const trimmedText = text.trim();

  if (!trimmedText || maxLength <= 0) {
    return "";
  }

  if (trimmedText.length <= maxLength) {
    return trimmedText;
  }

  return trimmedText.slice(0, maxLength) + suffix;
}

/**
 * Convert a title or name into a URL-safe lowercase hyphenated slug.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
