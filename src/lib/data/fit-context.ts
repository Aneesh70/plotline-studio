import "server-only";
import { getCurrentUser } from "@/lib/auth/dal";
import { activeProject, contextOf, getMyProjects } from "@/lib/data/projects";
import type { PlanFilters } from "@/lib/plan-params";
import type { FitContext } from "@/lib/suit";

export type FitSource =
  | { kind: "saved"; ctx: FitContext; label: string }     // from the user's active saved project
  | { kind: "search"; ctx: FitContext; label: string };   // from ?plot=&type= in the address

/** Which plot and project to check items against, or null when we do not know yet.
 *  A plot and type typed into the address win over the saved project, so a visitor can
 *  try the finder without an account. */
export async function getFitSource(filters: Pick<PlanFilters, "plot" | "type">, validPlots: string[], validTypes: string[]): Promise<FitSource | null> {
  if (filters.plot && filters.type && validPlots.includes(filters.plot) && validTypes.includes(filters.type)) {
    return { kind: "search", ctx: { plot: filters.plot, type: filters.type }, label: `${filters.plot} ft · ${filters.type}` };
  }
  const user = await getCurrentUser();
  if (!user) return null;
  const project = activeProject(await getMyProjects());
  if (!project) return null;
  return { kind: "saved", ctx: contextOf(project), label: `${project.project_types.label} · ${project.city} · ${project.plot_sizes.label} ft` };
}
