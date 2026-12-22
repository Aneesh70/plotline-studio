import "server-only";
import { createClient } from "@/lib/supabase/server";
import { suitsProject, type FitContext, type Suits } from "@/lib/suit";
import type { PlanFilters } from "@/lib/plan-params";

export type PlanItem = {
  id: string;
  slug: string;
  name: string;
  kind: "plan" | "package" | "consultation" | "bundle";
  price: number;
  area_sqft: number | null;
  bedrooms: number | null;
  floors: number | null;
  description: string;
  image_url: string | null;
  gallery: string[];
  slots_available: number;
  slots_total: number;
  categories: { slug: string; label: string };
  suits: Suits;
  /** For bundles: how much cheaper than buying the parts one by one. */
  saving?: number;
};

type Row = Omit<PlanItem, "suits"> & {
  item_suits_plot: { plot_sizes: { label: string } | null }[];
  item_suits_type: { project_types: { slug: string } | null }[];
};

const COLUMNS =
  "id, slug, name, kind, price, area_sqft, bedrooms, floors, description, image_url, gallery, slots_available, slots_total, " +
  "categories!inner(slug, label), item_suits_plot(plot_sizes(label)), item_suits_type(project_types(slug))";

function toItem({ item_suits_plot, item_suits_type, ...rest }: Row): PlanItem {
  return {
    ...rest,
    suits: {
      plots: item_suits_plot.map((x) => x.plot_sizes?.label).filter((v): v is string => !!v),
      types: item_suits_type.map((x) => x.project_types?.slug).filter((v): v is string => !!v),
    },
  };
}

/** Escape the characters that mean something inside a LIKE pattern. */
const likeSafe = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Active items matching the filters. The "suits my plot" filter is applied by the caller. */
export async function listPlans(f: PlanFilters): Promise<PlanItem[]> {
  const supabase = await createClient();
  let q = supabase.from("items").select(COLUMNS).eq("is_active", true);
  if (f.q) q = q.ilike("name", `%${likeSafe(f.q)}%`);
  if (f.category) q = q.eq("categories.slug", f.category);
  if (f.min !== undefined) q = q.gte("price", f.min);
  if (f.max !== undefined) q = q.lte("price", f.max);
  if (f.beds !== undefined) q = f.beds >= 5 ? q.gte("bedrooms", 5) : q.eq("bedrooms", f.beds);

  switch (f.sort) {
    case "price_asc": q = q.order("price", { ascending: true }); break;
    case "price_desc": q = q.order("price", { ascending: false }); break;
    case "name": q = q.order("name", { ascending: true }); break;
    default: q = q.order("created_at", { ascending: false }).order("name", { ascending: true });
  }
  const { data, error } = await q;
  if (error) throw new Error("Could not load plans");
  const items = ((data ?? []) as unknown as Row[]).map(toItem);
  await addBundleSavings(supabase, items);
  return items;
}

/** BUN-2. One extra query fills in the saving for every bundle in the list. */
async function addBundleSavings(supabase: Awaited<ReturnType<typeof createClient>>, items: PlanItem[]) {
  const bundles = items.filter((i) => i.kind === "bundle");
  if (!bundles.length) return;
  const { data } = await supabase
    .from("bundle_items")
    .select("bundle_id, items!bundle_items_item_id_fkey(price)")
    .in("bundle_id", bundles.map((b) => b.id));
  const sums = new Map<string, number>();
  for (const r of (data ?? []) as unknown as { bundle_id: string; items: { price: number } | null }[]) {
    sums.set(r.bundle_id, (sums.get(r.bundle_id) ?? 0) + Number(r.items?.price ?? 0));
  }
  for (const b of bundles) {
    const saving = (sums.get(b.id) ?? 0) - Number(b.price);
    if (saving > 0) b.saving = saving;
  }
}

/** Put items that suit the project first, keeping the existing order inside each group. */
export function fitsFirst(items: PlanItem[], ctx: FitContext | null): PlanItem[] {
  if (!ctx) return items;
  const yes = items.filter((i) => suitsProject(i.suits, ctx));
  const no = items.filter((i) => !suitsProject(i.suits, ctx));
  return [...yes, ...no];
}

export async function getPlan(slug: string): Promise<PlanItem | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").select(COLUMNS).eq("slug", slug).eq("is_active", true).maybeSingle();
  if (error) throw new Error("Could not load this plan");
  return data ? toItem(data as unknown as Row) : null;
}

export async function getCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("slug, label").order("label");
  if (error) throw new Error("Could not load categories");
  return (data ?? []) as { slug: string; label: string }[];
}

/** The items inside a bundle, with the saving against buying them one by one. */
export async function getBundleParts(bundleId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("bundle_items")
    .select("items!bundle_items_item_id_fkey(slug, name, price)")
    .eq("bundle_id", bundleId);
  type Part = { slug: string; name: string; price: number };
  return ((data ?? []) as unknown as { items: Part | null }[]).map((r) => r.items).filter((p): p is Part => !!p);
}
