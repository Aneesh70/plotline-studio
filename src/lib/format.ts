/** Indian rupee formatting, e.g. 120000 -> "Rs 1,20,000". */
export const rupees = (n: number | string) => `Rs ${Number(n).toLocaleString("en-IN")}`;

export const sqft = (n: number | null | undefined) => (n ? `${Number(n).toLocaleString("en-IN")} sq ft` : null);

/** Rupees in lakh and crore for big figures: 3850000 -> "Rs 38.5 lakh", 12000000 -> "Rs 1.2 crore". */
export function rupeesShort(n: number): string {
  const trim = (x: number) => String(Math.round(x * 100) / 100);
  if (n >= 10_000_000) return `Rs ${trim(n / 10_000_000)} crore`;
  if (n >= 100_000) return `Rs ${trim(n / 100_000)} lakh`;
  return rupees(n);
}
