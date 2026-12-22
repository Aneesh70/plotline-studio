/**
 * Cost-per-sq-ft estimator (X-1). Every number a firm might want to change lives in this one block.
 * The result is a planning range, not a quote, and the page says so.
 */
export const ESTIMATE = {
  /** Share of the plot a building covers after setbacks and open space. */
  groundCoverage: 0.7,
  /** Construction cost per sq ft of built-up area, in rupees, by finish level. */
  ratePerSqft: { basic: 1800, standard: 2300, premium: 3200 },
  /** The range shown around the middle figure. */
  low: 0.9,
  high: 1.15,
  minSide: 10,
  maxSide: 500,
  maxFloors: 10,
} as const;

export type Finish = keyof typeof ESTIMATE.ratePerSqft;
export const FINISHES: { value: Finish; label: string; blurb: string }[] = [
  { value: "basic", label: "Basic", blurb: "Plain finishes, standard fittings" },
  { value: "standard", label: "Standard", blurb: "Good tiles, modular kitchen, quality fittings" },
  { value: "premium", label: "Premium", blurb: "Designer finishes, custom joinery, imported fittings" },
];

export type EstimateInput = { width: number; length: number; floors: number; finish: Finish };
export type EstimateResult = { plotArea: number; builtUp: number; rate: number; low: number; mid: number; high: number };

export type EstimateParse = { ok: true; input: EstimateInput } | { ok: false; errors: Record<string, string> };

/** Reads the form values from the address. Nothing is trusted; every field is checked. */
export function parseEstimate(raw: Record<string, string | undefined>): EstimateParse {
  const errors: Record<string, string> = {};
  const num = (v: string | undefined) => (v === undefined || v.trim() === "" ? NaN : Number(v.replace(/[,\s]/g, "")));
  const side = (key: "w" | "l", label: string) => {
    const n = num(raw[key]);
    if (!Number.isFinite(n) || !Number.isInteger(n)) errors[key] = `Enter the ${label} in whole feet.`;
    else if (n < ESTIMATE.minSide || n > ESTIMATE.maxSide) errors[key] = `The ${label} should be between ${ESTIMATE.minSide} and ${ESTIMATE.maxSide} feet.`;
    return n;
  };
  const width = side("w", "width");
  const length = side("l", "length");
  const floors = num(raw.floors);
  if (!Number.isFinite(floors) || !Number.isInteger(floors) || floors < 1 || floors > ESTIMATE.maxFloors) errors.floors = `Floors should be a whole number from 1 to ${ESTIMATE.maxFloors}.`;
  const finish = FINISHES.find((f) => f.value === raw.finish)?.value;
  if (!finish) errors.finish = "Choose a finish level.";
  if (Object.keys(errors).length || !finish) return { ok: false, errors };
  return { ok: true, input: { width, length, floors, finish } };
}

const round = (n: number, to: number) => Math.round(n / to) * to;

export function estimate({ width, length, floors, finish }: EstimateInput): EstimateResult {
  const plotArea = width * length;
  const builtUp = Math.round(plotArea * ESTIMATE.groundCoverage * floors);
  const rate = ESTIMATE.ratePerSqft[finish];
  const mid = builtUp * rate;
  // Rounded to the nearest Rs 10,000 so it reads as an estimate, not false precision.
  return { plotArea, builtUp, rate, mid: round(mid, 10_000), low: round(mid * ESTIMATE.low, 10_000), high: round(mid * ESTIMATE.high, 10_000) };
}
