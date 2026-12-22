import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CatalogItem = {
  id: string;
  slug: string;
  name: string;
  kind: "plan" | "package" | "consultation" | "bundle";
  price: number;
  area_sqft: number | null;
  bedrooms: number | null;
  image_url: string | null;
  slots_available: number;
  categories: { slug: string; label: string } | null;
};

export type PortfolioProject = {
  id: string;
  slug: string;
  title: string;
  location: string;
  area_sqft: number | null;
  year: number | null;
  description: string;
  cover_image: string | null;
  before_image: string | null;
  after_image: string | null;
  project_types: { slug: string; label: string } | null;
};

const ITEM_COLUMNS = "id, slug, name, kind, price, area_sqft, bedrooms, image_url, slots_available, categories(slug, label)";
const PORTFOLIO_COLUMNS =
  "id, slug, title, location, area_sqft, year, description, cover_image, before_image, after_image, project_types(slug, label)";

/** Items by slug, returned in the order of the slugs given. */
export async function getItemsBySlugs(slugs: string[]): Promise<CatalogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").select(ITEM_COLUMNS).in("slug", slugs).eq("is_active", true);
  if (error) throw new Error("Could not load plans");
  const rows = (data ?? []) as unknown as CatalogItem[];
  return slugs.map((s) => rows.find((r) => r.slug === s)).filter((r): r is CatalogItem => !!r);
}

type BundleRow = CatalogItem & {
  description: string;
  bundle_items: { items: { name: string; price: number } | null }[] | null;
};

export async function getBundles(): Promise<(CatalogItem & { description: string; parts: { name: string; price: number }[] })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select(`${ITEM_COLUMNS}, description, bundle_items!bundle_items_bundle_id_fkey(items!bundle_items_item_id_fkey(name, price))`)
    .eq("kind", "bundle")
    .eq("is_active", true)
    .order("price");
  if (error) throw new Error("Could not load bundles");
  return ((data ?? []) as unknown as BundleRow[]).map(({ bundle_items, ...b }) => ({
    ...b,
    parts: (bundle_items ?? []).map((x) => x.items).filter((p): p is { name: string; price: number } => !!p),
  }));
}

export async function getProjectTypes() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("project_types").select("id, slug, label").order("label");
  if (error) throw new Error("Could not load project types");
  return (data ?? []) as { id: string; slug: string; label: string }[];
}

export async function getPlotSizes() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("plot_sizes").select("id, label, area_sqft").order("area_sqft");
  if (error) throw new Error("Could not load plot sizes");
  return (data ?? []) as { id: string; label: string; area_sqft: number }[];
}

export async function getPortfolio(typeSlug?: string, limit?: number): Promise<PortfolioProject[]> {
  const supabase = await createClient();
  let q = supabase.from("portfolio_projects").select(PORTFOLIO_COLUMNS).eq("is_active", true).order("year", { ascending: false });
  if (typeSlug) {
    const { data: t } = await supabase.from("project_types").select("id").eq("slug", typeSlug).maybeSingle();
    if (!t) return [];
    q = q.eq("project_type_id", t.id);
  }
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw new Error("Could not load the portfolio");
  return (data ?? []) as unknown as PortfolioProject[];
}

export async function getPortfolioProject(slug: string): Promise<PortfolioProject | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("portfolio_projects").select(PORTFOLIO_COLUMNS).eq("slug", slug).eq("is_active", true).maybeSingle();
  if (error) throw new Error("Could not load this project");
  return (data as unknown as PortfolioProject) ?? null;
}
