"use server";

import { redirect } from "next/navigation";
import * as z from "zod";
import { requireUser } from "@/lib/auth/dal";
import { MAX_PROJECTS, ProjectSchema, type ProjectFormState } from "@/lib/project-schema";
import { createClient } from "@/lib/supabase/server";

const FIELDS = ["name", "project_type_id", "plot_size_id", "city", "pincode", "floors", "budget"] as const;
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.slice(0, 200) : "");

export async function saveProject(_prev: ProjectFormState, formData: FormData): Promise<ProjectFormState> {
  const user = await requireUser("/profile");
  const values = Object.fromEntries(FIELDS.map((k) => [k, text(formData.get(k))]));
  const id = text(formData.get("id"));

  const parsed = ProjectSchema.safeParse(values);
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (errors[String(i.path[0] ?? "form")] ??= []).push(i.message);
    return { errors, values };
  }

  const supabase = await createClient();
  if (id) {
    if (!z.uuid().safeParse(id).success) return { message: "We could not find that project.", values };
    // user_id filter plus row level security: only the owner can change a project.
    const { data, error } = await supabase.from("projects").update(parsed.data).eq("id", id).eq("user_id", user.id).select("id");
    if (error || !data?.length) return { message: "We could not save that project. Please try again.", values };
    redirect("/profile?saved=updated");
  }

  const { count } = await supabase.from("projects").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= MAX_PROJECTS) {
    return { message: `You can save up to ${MAX_PROJECTS} projects. Delete one to add another.`, values };
  }
  // The first project becomes the active one; later ones are switched on with "Make active".
  const { error } = await supabase.from("projects").insert({ ...parsed.data, user_id: user.id, is_active: (count ?? 0) === 0 });
  if (error) return { message: "We could not save your project. Please try again.", values };
  redirect("/profile?saved=created");
}

export async function setActiveProject(formData: FormData) {
  const user = await requireUser("/profile");
  const id = z.uuid().safeParse(text(formData.get("id")));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("projects").update({ is_active: true }).eq("id", id.data).eq("user_id", user.id);
  }
  redirect("/profile?saved=active");
}

export async function deleteProject(formData: FormData) {
  const user = await requireUser("/profile");
  const id = z.uuid().safeParse(text(formData.get("id")));
  if (id.success) {
    const supabase = await createClient();
    const { data: gone } = await supabase.from("projects").delete().eq("id", id.data).eq("user_id", user.id).select("is_active");
    // If the active project was deleted, make the newest remaining one active.
    if (gone?.[0]?.is_active) {
      const { data: next } = await supabase.from("projects").select("id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1);
      if (next?.[0]) await supabase.from("projects").update({ is_active: true }).eq("id", next[0].id).eq("user_id", user.id);
    }
  }
  redirect("/profile?saved=deleted");
}
