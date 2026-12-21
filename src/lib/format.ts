/** Indian rupee formatting, e.g. 120000 -> "Rs 1,20,000". */
export const rupees = (n: number | string) => `Rs ${Number(n).toLocaleString("en-IN")}`;

export const sqft = (n: number | null | undefined) => (n ? `${Number(n).toLocaleString("en-IN")} sq ft` : null);
