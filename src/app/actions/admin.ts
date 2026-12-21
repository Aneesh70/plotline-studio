"use server";

// Every exported action here starts with requireAdmin(). That is the first layer; row level
// security in the database is the second (ADM-1, security rule 1). scripts/e2e-admin.mjs checks both.

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import {
  ALLOWED_IMAGES, MAX_IMAGE_BYTES, ItemSchema, PortfolioSchema, slugify, sniffImage, type AdminFormState,
} from "@/lib/admin-schemas";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const text = (v: FormDataEntryValue | null, max = 3100) => (typeof v === "string" ? v.slice(0, max) : "");
const ids = (formData: FormData, key: string) =>
  formData.getAll(key).filter((v): v is string => typeof v === "string" && z.uuid().safeParse(v).success);
const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string[]> = {};
  for (const i of issues) (errors[String(i.path[0] ?? "form")] ??= []).push(i.message);
  return errors;
};
const done = () => revalidatePath("/", "layout");

/** ADM-8. Returns the public URL, null when no file was chosen, or an error message. */
async function uploadImage(supabase: Supabase, file: FormDataEntryValue | null, folder: string): Promise<{ url: string | null; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return { url: null };
  if (file.size > MAX_IMAGE_BYTES) return { url: null, error: "Images must be under 2 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { url: null, error: "Use a PNG, JPG or WebP image." };
  const path = `${folder}/${randomUUID()}.${ALLOWED_IMAGES[type]}`;
  const { error } = await supabase.storage.from("item-images").upload(path, bytes, { contentType: type });
  if (error) return { url: null, error: "The image could not be uploaded. Please try again." };
  return { url: supabase.storage.from("item-images").getPublicUrl(path).data.publicUrl };
}

const isUnique = (e: { code?: string } | null) => e?.code === "23505";
const isInUse = (e: { code?: string } | null) => e?.code === "23503";

// Items, packages, consultations and bundles ---------------------------------------------------------
export async function saveItem(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/items");
  const id = text(formData.get("id"), 40);
  const values: Record<string, string> = {};
  for (const k of ["name", "slug", "category_id", "kind", "price", "area_sqft", "bedrooms", "floors", "description", "slots_total", "slots_available"]) values[k] = text(formData.get(k));
  const plots = ids(formData, "plots");
  const types = ids(formData, "types");
  const parts = ids(formData, "parts");
  values.plots = plots.join(","); values.types = types.join(","); values.parts = parts.join(",");
  values.is_active = formData.get("is_active") ? "on" : "";

  const parsed = ItemSchema.safeParse(values);
  const errors = parsed.success ? {} : fieldErrors(parsed.error.issues);
  if (!plots.length) errors.plots = ["Choose at least one plot size."];
  if (!types.length) errors.types = ["Choose at least one project type."];
  // Checked on the raw numbers so it shows even when another field is also wrong.
  const total = Number(values.slots_total.replace(/[,\s]/g, "") || NaN);
  const avail = Number(values.slots_available.replace(/[,\s]/g, "") || NaN);
  if (avail > total) (errors.slots_available ??= []).push("Slots available cannot be more than total slots.");
  if (id && !z.uuid().safeParse(id).success) return { message: "We could not find that item.", values };

  const supabase = await createClient();
  if (parsed.success && parsed.data.kind === "bundle") {
    // BUN-1: a bundle needs parts, and must cost less than buying them separately.
    const partIds = parts.filter((p) => p !== id);
    if (partIds.length < 2) errors.parts = ["Choose at least two items for a bundle."];
    else {
      const { data } = await supabase.from("items").select("price, kind").in("id", partIds);
      const sum = (data ?? []).reduce((s, r) => s + Number(r.price), 0);
      if ((data ?? []).some((r) => r.kind === "bundle")) errors.parts = ["A bundle cannot contain another bundle."];
      else if (parsed.data.price >= sum) errors.price = [`A bundle must cost less than its parts (Rs ${sum.toLocaleString("en-IN")} together).`];
    }
  }
  if (Object.keys(errors).length || !parsed.success) return { errors, values };

  const img = await uploadImage(supabase, formData.get("image"), "items");
  if (img.error) return { errors: { image: [img.error] }, values };

  const d = parsed.data;
  const row = {
    name: d.name, slug: d.slug || slugify(d.name), category_id: d.category_id, kind: d.kind, price: d.price,
    area_sqft: d.area_sqft, bedrooms: d.bedrooms, floors: d.floors, description: d.description,
    slots_total: d.slots_total, slots_available: d.slots_available, is_active: !!formData.get("is_active"),
    ...(img.url ? { image_url: img.url } : {}),
  };
  if (!row.slug) return { errors: { slug: ["Enter a web address (letters and numbers)."] }, values };

  let itemId = id;
  if (id) {
    const { data, error } = await supabase.from("items").update(row).eq("id", id).select("id");
    if (isUnique(error)) return { errors: { slug: ["That web address is already used by another item."] }, values };
    if (error || !data?.length) return { message: "We could not save that item. Please try again.", values };
  } else {
    const { data, error } = await supabase.from("items").insert({ ...row, image_url: img.url ?? null }).select("id").single();
    if (isUnique(error)) return { errors: { slug: ["That web address is already used by another item."] }, values };
    if (error || !data) return { message: "We could not save that item. Please try again.", values };
    itemId = data.id;
  }

  // Replace the suits and bundle-part lists by adding what is new and removing what is gone.
  const sync = async (table: string, key: string, other: string, want: string[]) => {
    const { data } = await supabase.from(table).select(other).eq(key, itemId);
    const have = (data ?? []).map((r) => (r as unknown as Record<string, string>)[other]);
    const drop = have.filter((x) => !want.includes(x));
    const add = want.filter((x) => !have.includes(x));
    if (drop.length) await supabase.from(table).delete().eq(key, itemId).in(other, drop);
    if (add.length) await supabase.from(table).insert(add.map((x) => ({ [key]: itemId, [other]: x })));
  };
  await sync("item_suits_plot", "item_id", "plot_size_id", plots);
  await sync("item_suits_type", "item_id", "project_type_id", types);
  await sync("bundle_items", "bundle_id", "item_id", d.kind === "bundle" ? parts.filter((p) => p !== itemId) : []);

  done();
  redirect("/admin/items?saved=1");
}

/** Archive hides an item from the public site without losing its order history. */
export async function setItemActive(formData: FormData) {
  await requireAdmin("/admin/items");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("items").update({ is_active: formData.get("active") === "1" }).eq("id", id.data);
  }
  done();
  redirect("/admin/items?saved=1");
}

export async function deleteItem(formData: FormData) {
  await requireAdmin("/admin/items");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (!id.success) redirect("/admin/items");
  const supabase = await createClient();
  const { error } = await supabase.from("items").delete().eq("id", id.data);
  // Items that were ordered, or are part of a bundle, are kept: archive them instead.
  if (isInUse(error)) redirect("/admin/items?error=in-use");
  if (error) redirect("/admin/items?error=failed");
  done();
  redirect("/admin/items?saved=deleted");
}

// Portfolio -------------------------------------------------------------------------------------------
export async function savePortfolio(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/portfolio");
  const id = text(formData.get("id"), 40);
  const values: Record<string, string> = {};
  for (const k of ["title", "slug", "location", "project_type_id", "area_sqft", "year", "description"]) values[k] = text(formData.get(k));
  values.is_active = formData.get("is_active") ? "on" : "";
  const parsed = PortfolioSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error.issues), values };
  if (id && !z.uuid().safeParse(id).success) return { message: "We could not find that project.", values };

  const supabase = await createClient();
  const files: Record<string, string> = {};
  for (const [field, col] of [["cover", "cover_image"], ["before", "before_image"], ["after", "after_image"]] as const) {
    const up = await uploadImage(supabase, formData.get(field), "portfolio");
    if (up.error) return { errors: { [field]: [up.error] }, values };
    if (up.url) files[col] = up.url;
  }
  const d = parsed.data;
  const row = { ...d, slug: d.slug || slugify(d.title), is_active: !!formData.get("is_active"), ...files };
  if (!row.slug) return { errors: { slug: ["Enter a web address (letters and numbers)."] }, values };

  const q = id
    ? supabase.from("portfolio_projects").update(row).eq("id", id).select("id")
    : supabase.from("portfolio_projects").insert(row).select("id");
  const { data, error } = await q;
  if (isUnique(error)) return { errors: { slug: ["That web address is already used by another project."] }, values };
  if (error || !data?.length) return { message: "We could not save that project. Please try again.", values };
  done();
  redirect("/admin/portfolio?saved=1");
}

export async function setPortfolioActive(formData: FormData) {
  await requireAdmin("/admin/portfolio");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("portfolio_projects").update({ is_active: formData.get("active") === "1" }).eq("id", id.data);
  }
  done();
  redirect("/admin/portfolio?saved=1");
}

export async function deletePortfolio(formData: FormData) {
  await requireAdmin("/admin/portfolio");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("portfolio_projects").delete().eq("id", id.data);
  }
  done();
  redirect("/admin/portfolio?saved=deleted");
}

// Contact messages ------------------------------------------------------------------------------------
export async function setMessageRead(formData: FormData) {
  await requireAdmin("/admin/messages");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("contact_messages").update({ is_read: formData.get("read") === "1" }).eq("id", id.data);
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/messages");
}

// Plot sizes and project types (ADM-7) -----------------------------------------------------------------
const PlotSchema = z.object({
  width_ft: z.coerce.number().int().min(10, { error: "Width must be 10 ft or more." }).max(500, { error: "Width must be 500 ft or less." }),
  length_ft: z.coerce.number().int().min(10, { error: "Length must be 10 ft or more." }).max(500, { error: "Length must be 500 ft or less." }),
});
const TypeSchema = z.object({ label: z.string().trim().min(2, { error: "Enter a name of at least 2 letters." }).max(40, { error: "Keep it under 40 characters." }) });
const back = (kind: "ok" | "error", msg: string): never => redirect(`/admin/lists?${kind}=${encodeURIComponent(msg)}`);

export async function addPlotSize(formData: FormData) {
  await requireAdmin("/admin/lists");
  const p = PlotSchema.safeParse({ width_ft: text(formData.get("width_ft"), 6), length_ft: text(formData.get("length_ft"), 6) });
  if (!p.success) back("error", p.error.issues[0].message);
  const supabase = await createClient();
  const { error } = await supabase.from("plot_sizes").insert({ ...p.data!, label: `${p.data!.width_ft}x${p.data!.length_ft}` });
  if (isUnique(error)) back("error", "That plot size already exists.");
  if (error) back("error", "We could not add that plot size.");
  done();
  back("ok", "Plot size added.");
}

export async function deletePlotSize(formData: FormData) {
  await requireAdmin("/admin/lists");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (!id.success) back("error", "We could not find that plot size.");
  const supabase = await createClient();
  const [{ count: projects }, { count: suits }] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("plot_size_id", id.data!),
    supabase.from("item_suits_plot").select("item_id", { count: "exact", head: true }).eq("plot_size_id", id.data!),
  ]);
  // Deleting it would silently drop saved projects or the "suits" tags, so refuse.
  if ((projects ?? 0) > 0 || (suits ?? 0) > 0) back("error", "That plot size is in use by saved projects or items, so it cannot be deleted.");
  const { error } = await supabase.from("plot_sizes").delete().eq("id", id.data!);
  if (error) back("error", "We could not delete that plot size.");
  done();
  back("ok", "Plot size deleted.");
}

export async function addProjectType(formData: FormData) {
  await requireAdmin("/admin/lists");
  const p = TypeSchema.safeParse({ label: text(formData.get("label"), 60) });
  if (!p.success) back("error", p.error.issues[0].message);
  const supabase = await createClient();
  const slug = slugify(p.data!.label);
  if (!slug) back("error", "Use letters or numbers in the name.");
  const { error } = await supabase.from("project_types").insert({ slug, label: p.data!.label });
  if (isUnique(error)) back("error", "That project type already exists.");
  if (error) back("error", "We could not add that project type.");
  done();
  back("ok", "Project type added.");
}

export async function renameProjectType(formData: FormData) {
  await requireAdmin("/admin/lists");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  const p = TypeSchema.safeParse({ label: text(formData.get("label"), 60) });
  if (!id.success || !p.success) back("error", p.success ? "We could not find that project type." : p.error.issues[0].message);
  const supabase = await createClient();
  // Only the label changes. The slug stays, because "suits" matching and links use it.
  const { error } = await supabase.from("project_types").update({ label: p.data!.label }).eq("id", id.data!);
  if (error) back("error", "We could not rename that project type.");
  done();
  back("ok", "Project type renamed.");
}

export async function deleteProjectType(formData: FormData) {
  await requireAdmin("/admin/lists");
  const id = z.uuid().safeParse(text(formData.get("id"), 40));
  if (!id.success) back("error", "We could not find that project type.");
  const supabase = await createClient();
  const [{ count: projects }, { count: suits }, { count: portfolio }] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("project_type_id", id.data!),
    supabase.from("item_suits_type").select("item_id", { count: "exact", head: true }).eq("project_type_id", id.data!),
    supabase.from("portfolio_projects").select("id", { count: "exact", head: true }).eq("project_type_id", id.data!),
  ]);
  if ((projects ?? 0) + (suits ?? 0) + (portfolio ?? 0) > 0) back("error", "That project type is in use, so it cannot be deleted.");
  const { error } = await supabase.from("project_types").delete().eq("id", id.data!);
  if (error) back("error", "We could not delete that project type.");
  done();
  back("ok", "Project type deleted.");
}
