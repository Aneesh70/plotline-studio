import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import Link from "next/link";
import { deletePortfolio, setPortfolioActive } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: portfolio" };
const btn = "rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:border-foreground";

export default async function AdminPortfolio({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const sp = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("portfolio_projects").select("id, title, location, year, is_active").order("created_at", { ascending: false });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-semibold">Portfolio</h1>
        <Link href="/admin/portfolio/new" className="rounded-md bg-cta px-5 py-2.5 font-semibold text-cta-foreground hover:opacity-90">Add a project</Link>
      </div>
      {sp.saved && <p role="status" className="mb-4 rounded-md bg-muted p-3 font-semibold">{sp.saved === "deleted" ? "Project deleted." : "Saved."}</p>}
      {error ? <p role="alert" className="text-destructive">We could not load the portfolio. Please refresh.</p>
        : !data?.length ? <p className="text-muted-foreground">No projects yet. Add the first one.</p> : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">{p.title} {!p.is_active && <span className="ml-1 rounded bg-muted px-2 py-0.5 text-xs">Hidden</span>}</p>
                <p className="text-sm text-muted-foreground">{p.location}{p.year ? ` · ${p.year}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/portfolio/${p.id}`} className={btn}>Edit</Link>
                <form action={setPortfolioActive}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="active" value={p.is_active ? "0" : "1"} />
                  <button type="submit" className={btn}>{p.is_active ? "Hide" : "Show"}</button>
                </form>
                <form action={deletePortfolio}>
                  <input type="hidden" name="id" value={p.id} />
                  <ConfirmButton message={`Delete "${p.title}" for good?`} className={`${btn} text-destructive`}>Delete</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
