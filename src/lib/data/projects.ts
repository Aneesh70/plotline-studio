import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import type { FitContext } from "@/lib/suit";

export type SavedProject = {
  id: string;
  name: string;
  city: string;
  pincode: string | null;
  floors: number;
  budget: number;
  is_active: boolean;
  project_type_id: string;
  plot_size_id: string;
  project_types: { slug: string; label: string };
  plot_sizes: { label: string };
};

/** The signed-in user's saved projects, newest first. Row level security limits this to their own. */
export const getMyProjects = cache(async (): Promise<SavedProject[]> => {
  // Visitors have no projects, and the table is closed to them, so do not ask.
  if (!(await getCurrentUser())) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, city, pincode, floors, budget, is_active, project_type_id, plot_size_id, project_types(slug, label), plot_sizes(label)")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load your projects");
  return (data ?? []) as unknown as SavedProject[];
});

export function activeProject(projects: SavedProject[]): SavedProject | null {
  return projects.find((p) => p.is_active) ?? null;
}

export function contextOf(p: SavedProject): FitContext {
  return { plot: p.plot_sizes.label, type: p.project_types.slug };
}
