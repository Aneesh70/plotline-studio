import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Lookup lists every admin form needs. Called only from pages under /admin, which require an admin. */
export async function getFormLookups() {
  const supabase = await createClient();
  const [cats, plots, types, parts] = await Promise.all([
    supabase.from("categories").select("id, label").order("label"),
    supabase.from("plot_sizes").select("id, label, area_sqft").order("area_sqft"),
    supabase.from("project_types").select("id, label").order("label"),
    supabase.from("items").select("id, name, price").neq("kind", "bundle").order("name"),
  ]);
  return {
    categories: cats.data ?? [],
    plots: (plots.data ?? []).map((p) => ({ id: p.id, label: p.label })),
    types: types.data ?? [],
    partOptions: (parts.data ?? []).map((p) => ({ id: p.id, label: p.name, price: Number(p.price) })),
  };
}
