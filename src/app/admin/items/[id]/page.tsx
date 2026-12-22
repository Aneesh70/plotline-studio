import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as z from "zod";
import { ItemForm, type ItemDraft } from "@/components/admin/item-form";
import { getFormLookups } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: edit item" };

export default async function EditItem({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: i } = await supabase
    .from("items")
    .select("id, name, slug, category_id, kind, price, area_sqft, bedrooms, floors, description, slots_total, slots_available, is_active, image_url, item_suits_plot(plot_size_id), item_suits_type(project_type_id), bundle_items!bundle_items_bundle_id_fkey(item_id)")
    .eq("id", id)
    .maybeSingle();
  if (!i) notFound();

  const editing: ItemDraft = {
    ...i,
    price: Number(i.price),
    plots: i.item_suits_plot.map((r) => r.plot_size_id),
    types: i.item_suits_type.map((r) => r.project_type_id),
    parts: (i.bundle_items as { item_id: string }[]).map((r) => r.item_id),
  };
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Edit {i.name}</h1>
      <ItemForm {...(await getFormLookups())} editing={editing} />
    </>
  );
}
