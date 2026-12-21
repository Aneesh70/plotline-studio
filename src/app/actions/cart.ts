"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { requireUser } from "@/lib/auth/dal";
import { checkVisitDate } from "@/lib/site-visit";
import { createClient } from "@/lib/supabase/server";

const Slug = z.string().regex(/^[a-z0-9-]{1,80}$/);

/** CART-1. The item is found by slug on the server; the browser never sends a price or an id. */
export async function addToCart(formData: FormData) {
  const slug = Slug.safeParse(formData.get("slug"));
  if (!slug.success) redirect("/plans");
  const user = await requireUser(`/plans/${slug.data}`);

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, slots_available, is_active")
    .eq("slug", slug.data)
    .maybeSingle();
  if (!item || !item.is_active) redirect("/plans");
  // CHK-5: a fully booked item cannot be added.
  if (item.slots_available < 1) redirect(`/plans/${slug.data}?cart=full`);

  // One line per item (unique user_id + item_id); adding it twice changes nothing.
  await supabase
    .from("cart_items")
    .upsert({ user_id: user.id, item_id: item.id, quantity: 1 }, { onConflict: "user_id,item_id", ignoreDuplicates: true });
  revalidatePath("/", "layout");
  redirect("/cart?added=1");
}

export async function removeFromCart(formData: FormData) {
  const id = z.uuid().safeParse(formData.get("id"));
  const user = await requireUser("/cart");
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("cart_items").delete().eq("id", id.data).eq("user_id", user.id);
  }
  revalidatePath("/", "layout");
  redirect("/cart");
}

export type VisitState = { ok?: boolean; message?: string; value?: string } | undefined;

/** VISIT-1, VISIT-2. One visit per order, kept on the first cart line. An empty date removes it. */
export async function setSiteVisit(_prev: VisitState, formData: FormData): Promise<VisitState> {
  const user = await requireUser("/cart");
  const raw = typeof formData.get("date") === "string" ? String(formData.get("date")).trim() : "";
  const supabase = await createClient();

  const { data: lines } = await supabase.from("cart_items").select("id").eq("user_id", user.id).order("created_at", { ascending: true }).order("id");
  if (!lines?.length) return { message: "Add a plan or package first, then add a site visit.", value: raw };

  if (raw === "" || formData.get("remove") === "1") {
    await supabase.from("cart_items").update({ site_visit_date: null }).eq("user_id", user.id);
    revalidatePath("/cart");
    return { ok: true, value: "" };
  }
  const v = checkVisitDate(raw);
  if (!v.ok) return { message: v.message, value: raw };

  await supabase.from("cart_items").update({ site_visit_date: null }).eq("user_id", user.id);
  const { error } = await supabase.from("cart_items").update({ site_visit_date: v.date }).eq("id", lines[0].id).eq("user_id", user.id);
  if (error) return { message: "We could not save the visit date. Please try again.", value: raw };
  revalidatePath("/cart");
  return { ok: true, value: v.date };
}
