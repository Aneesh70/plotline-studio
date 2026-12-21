import type { Metadata } from "next";
import { ProjectForm } from "@/components/project-form";
import { requireUser } from "@/lib/auth/dal";
import { getPlotSizes, getProjectTypes } from "@/lib/data/catalog";
import { getMyProjects } from "@/lib/data/projects";
import { setActiveProject, deleteProject } from "@/app/actions/projects";
import { rupees } from "@/lib/format";
import { MAX_PROJECTS } from "@/lib/project-schema";
import Link from "next/link";

export const metadata: Metadata = { title: "Your profile" };

const SAVED: Record<string, string> = {
  created: "Project saved. We will now show what suits it.",
  updated: "Project updated.",
  active: "Active project changed.",
  deleted: "Project deleted.",
};

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const user = await requireUser("/profile");
  const { edit, saved } = await searchParams;
  const [projects, plots, types] = await Promise.all([getMyProjects(), getPlotSizes(), getProjectTypes()]);
  const editing = projects.find((p) => p.id === edit);
  const atLimit = projects.length >= MAX_PROJECTS && !editing;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-semibold">Your profile</h1>
      <dl className="grid grid-cols-[8rem_1fr] gap-y-3 rounded-lg border border-border bg-card p-5">
        <dt className="text-muted-foreground">Name</dt><dd>{user.fullName}</dd>
        <dt className="text-muted-foreground">Email</dt><dd>{user.email}</dd>
        <dt className="text-muted-foreground">Account type</dt><dd className="capitalize">{user.role}</dd>
      </dl>

      <h2 className="mb-2 mt-12 text-3xl font-semibold">Your projects</h2>
      <p className="mb-5 text-muted-foreground">The active project decides which plans get the “Suits your plot” tag.</p>
      {saved && SAVED[saved] && <p role="status" className="mb-4 rounded-md bg-tag px-4 py-3 font-semibold text-tag-foreground">{SAVED[saved]}</p>}

      {projects.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-card p-6 text-muted-foreground">You have not saved a project yet. Add one below to see which plans fit your plot.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {p.name}
                  {p.is_active && <span className="rounded-full bg-tag px-2.5 py-0.5 text-[13px] text-tag-foreground">Active</span>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {p.project_types.label} · {p.city}{p.pincode ? ` ${p.pincode}` : ""} · <span className="font-mono">{p.plot_sizes.label}</span> · {p.floors} {p.floors === 1 ? "floor" : "floors"} · {rupees(p.budget)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                {!p.is_active && (
                  <form action={setActiveProject}><input type="hidden" name="id" value={p.id} /><button type="submit" className="rounded-md border border-foreground px-3 py-1.5 hover:bg-foreground hover:text-background">Make active</button></form>
                )}
                <Link href={`/profile?edit=${p.id}`} className="underline">Edit</Link>
                <form action={deleteProject}><input type="hidden" name="id" value={p.id} /><button type="submit" className="text-destructive underline">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-4 mt-12 text-3xl font-semibold">{editing ? "Edit project" : "Add a project"}</h2>
      {atLimit ? (
        <p className="text-muted-foreground">You have saved the most projects allowed ({MAX_PROJECTS}). Delete one to add another.</p>
      ) : (
        <ProjectForm key={editing?.id ?? "new"} plots={plots} types={types} editing={editing} />
      )}
    </div>
  );
}
