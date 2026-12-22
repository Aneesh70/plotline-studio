import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { addPlotSize, addProjectType, deletePlotSize, deleteProjectType, renameProjectType } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: plot sizes and project types" };
const field = "h-10 rounded-md border border-border bg-background px-3 text-base";
const btn = "rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:border-foreground";

export default async function AdminLists({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const sp = await searchParams;
  const supabase = await createClient();
  const [plots, types] = await Promise.all([
    supabase.from("plot_sizes").select("id, label, area_sqft").order("area_sqft"),
    supabase.from("project_types").select("id, slug, label").order("label"),
  ]);

  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Plot sizes and project types</h1>
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-muted p-3 font-semibold">{sp.ok}</p>}
      {sp.error && <p role="alert" className="mb-4 rounded-md border border-destructive p-3 font-semibold text-destructive">{sp.error}</p>}
      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="plots-h">
          <h2 id="plots-h" className="mb-3 text-2xl font-semibold">Plot sizes</h2>
          <form action={addPlotSize} className="mb-4 flex flex-wrap items-end gap-3">
            <label className="text-sm font-semibold">Width (ft)<br /><input name="width_ft" inputMode="numeric" className={`${field} w-24 font-mono`} /></label>
            <label className="text-sm font-semibold">Length (ft)<br /><input name="length_ft" inputMode="numeric" className={`${field} w-24 font-mono`} /></label>
            <button type="submit" className="h-10 rounded-md bg-primary px-5 font-semibold text-primary-foreground">Add</button>
          </form>
          {plots.error ? <p role="alert" className="text-destructive">We could not load plot sizes.</p> : !plots.data?.length ? <p className="text-muted-foreground">No plot sizes yet.</p> : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {plots.data.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 p-3">
                  <span><span className="font-mono">{p.label} ft</span> <span className="text-sm text-muted-foreground">{p.area_sqft.toLocaleString("en-IN")} sq ft</span></span>
                  <form action={deletePlotSize}><input type="hidden" name="id" value={p.id} />
                    <ConfirmButton message={`Delete the ${p.label} plot size?`} className={`${btn} text-destructive`}>Delete</ConfirmButton></form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="types-h">
          <h2 id="types-h" className="mb-3 text-2xl font-semibold">Project types</h2>
          <form action={addProjectType} className="mb-4 flex flex-wrap items-end gap-3">
            <label className="text-sm font-semibold">Name<br /><input name="label" className={`${field} w-48`} /></label>
            <button type="submit" className="h-10 rounded-md bg-primary px-5 font-semibold text-primary-foreground">Add</button>
          </form>
          {types.error ? <p role="alert" className="text-destructive">We could not load project types.</p> : !types.data?.length ? <p className="text-muted-foreground">No project types yet.</p> : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {types.data.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <form action={renameProjectType} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={t.id} />
                    <input name="label" defaultValue={t.label} aria-label={`Name of ${t.label}`} className={`${field} w-40`} />
                    <button type="submit" className={btn}>Rename</button>
                  </form>
                  <form action={deleteProjectType}><input type="hidden" name="id" value={t.id} />
                    <ConfirmButton message={`Delete the ${t.label} project type?`} className={`${btn} text-destructive`}>Delete</ConfirmButton></form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
