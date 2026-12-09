export const MAX_IMAGE_DIMENSION = 16384;

export interface ImageDimensionsValues {
  width: number | null;
  height: number | null;
}

export interface ImageDimensionsValidationResult {
  width: number | null;
  height: number | null;
  widthError?: string;
  heightError?: string;
  hasError: boolean;
}

/**
 * Parse a single optional pixel dimension string into a positive integer (1..16384).
 */
export function parseOptionalDimensionInput(
  raw: string,
  label = "Dimension"
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      value: null,
      error: `${label} must be a whole number between 1 and ${MAX_IMAGE_DIMENSION}.`,
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_IMAGE_DIMENSION) {
    return {
      value: null,
      error: `${label} must be between 1 and ${MAX_IMAGE_DIMENSION} pixels.`,
    };
  }
  return { value: parsed };
}

/**
 * Validate optional width and height input strings together.
 */
export function validateImageDimensions(
  widthRaw: string,
  heightRaw: string,
  labels?: { width?: string; height?: string }
): ImageDimensionsValidationResult {
  const widthResult = parseOptionalDimensionInput(widthRaw, labels?.width ?? "Width");
  const heightResult = parseOptionalDimensionInput(heightRaw, labels?.height ?? "Height");
  return {
    width: widthResult.value,
    height: heightResult.value,
    widthError: widthResult.error,
    heightError: heightResult.error,
    hasError: Boolean(widthResult.error || heightResult.error),
  };
}

/**
 * Describe how uploaded images will be sized and converted to WebP.
 */
export function describeImageResizeBehavior(widthRaw: string, heightRaw: string): string {
  const widthTrimmed = widthRaw.trim();
  const heightTrimmed = heightRaw.trim();
  if (!widthTrimmed && !heightTrimmed) {
    return "Keeps original dimensions · Converted to WebP";
  }

  const result = validateImageDimensions(widthRaw, heightRaw);
  if (result.hasError) {
    return `Enter positive whole pixel dimensions (1–${MAX_IMAGE_DIMENSION}) · Converted to WebP`;
  }
  if (result.width !== null && result.height !== null) {
    return `Resizes to ${result.width} x ${result.height}px · Converted to WebP`;
  }
  if (result.width !== null) {
    return `Resizes width to ${result.width}px (proportional height) · Converted to WebP`;
  }
  return `Resizes height to ${result.height}px (proportional width) · Converted to WebP`;
}

/**
 * Append optional positive integer dimensions to FormData when present.
 */
export function appendOptionalImageDimensions(
  formData: FormData,
  dimensions: { width?: number | null; height?: number | null },
  prefix?: string
): void {
  const widthKey = prefix ? `${prefix}_width` : "width";
  const heightKey = prefix ? `${prefix}_height` : "height";
  if (typeof dimensions.width === "number" && dimensions.width > 0) {
    formData.append(widthKey, String(dimensions.width));
  }
  if (typeof dimensions.height === "number" && dimensions.height > 0) {
    formData.append(heightKey, String(dimensions.height));
  }
}
