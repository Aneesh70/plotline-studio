/** Reads and cleans the filter values in the /plans address. Bad values are dropped, never trusted. */

export type PlanFilters = {
  q?: string;
  category?: string;
  min?: number;
  max?: number;
  beds?: number;
  sort: "recommended" | "price_asc" | "price_desc" | "newest" | "name";
  plot?: string;
  type?: string;
  fit: boolean;
};

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function whole(v: string | undefined, max: number): number | undefined {
  if (v === undefined || v.trim() === "") return undefined;
  const n = Number(v.replace(/[,\s]/g, ""));
  return Number.isInteger(n) && n >= 0 && n <= max ? n : undefined;
}

const SORTS = ["recommended", "price_asc", "price_desc", "newest", "name"] as const;

export function parsePlanFilters(raw: Raw): PlanFilters {
  const q = first(raw.q)?.trim().slice(0, 80) || undefined;
  const sort = SORTS.find((s) => s === first(raw.sort)) ?? "recommended";
  const slug = (v: string | undefined) => (v && /^[a-z0-9-]{1,40}$/.test(v) ? v : undefined);
  const plot = first(raw.plot);
  return {
    q,
    category: slug(first(raw.category)),
    min: whole(first(raw.min), 100_000_000),
    max: whole(first(raw.max), 100_000_000),
    beds: whole(first(raw.beds), 20),
    sort,
    plot: plot && /^[0-9]{1,3}x[0-9]{1,3}$/.test(plot) ? plot : undefined,
    type: slug(first(raw.type)),
    fit: first(raw.fit) === "1",
  };
}
