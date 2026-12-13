const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GHS: "GH₵",
  KES: "KSh",
  ZAR: "R",
};

export function formatMinorCurrency(
  amountMinor: number | null | undefined,
  currency = "NGN",
): string {
  const safeMinor = typeof amountMinor === "number" && Number.isFinite(amountMinor)
    ? amountMinor
    : 0;
  const code = (currency || "NGN").toUpperCase();
  const major = safeMinor / 100;
  const fractionDigits = safeMinor % 100 === 0 ? 0 : 2;
  const symbol = CURRENCY_SYMBOLS[code];

  try {
    if (symbol) {
      const formattedNumber = new Intl.NumberFormat("en-US", {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }).format(major);
      return `${symbol}${formattedNumber}`;
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(major);
  } catch {
    return `${code} ${major.toFixed(fractionDigits)}`;
  }
}

export function toMinorUnits(majorValue: string | number): number | null {
  const cleaned = String(majorValue ?? "")
    .replace(/,/g, "")
    .trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100);
}

export function toMajorInputValue(minorAmount: number | null | undefined): string {
  if (typeof minorAmount !== "number" || !Number.isFinite(minorAmount)) {
    return "";
  }
  const major = minorAmount / 100;
  return Number.isInteger(major) ? String(major) : major.toFixed(2);
}
