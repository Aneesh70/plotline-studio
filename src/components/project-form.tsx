"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveProject } from "@/app/actions/projects";
import { LocationButton } from "@/components/location-button";
import type { SavedProject } from "@/lib/data/projects";

const field = "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Err({ id, m }: { id: string; m?: string[] }) {
  return m?.length ? <p id={id} role="alert" className="mt-1 text-sm text-destructive">{m.join(" ")}</p> : null;
}

type Option = { id: string; label: string };

export function ProjectForm({ plots, types, editing }: { plots: Option[]; types: Option[]; editing?: SavedProject }) {
  const [state, action, pending] = useActionState(saveProject, undefined);
  // After an error show what was typed; otherwise show the project being edited.
  const v = (k: string, fallback = "") => state?.values?.[k] ?? fallback;
  const e = state?.errors;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <div className="sm:col-span-2">
        <label htmlFor="name" className="mb-1 block text-sm font-semibold">Project name</label>
        <input id="name" name="name" defaultValue={v("name", editing?.name ?? "My project")} className={field} aria-describedby="name-error" aria-invalid={!!e?.name} />
        <Err id="name-error" m={e?.name} />
      </div>
      <div>
        <label htmlFor="project_type_id" className="mb-1 block text-sm font-semibold">Project type</label>
        <select key={`t-${state?.values?.project_type_id ?? ""}`} id="project_type_id" name="project_type_id" defaultValue={v("project_type_id", editing?.project_type_id ?? types.find((t) => t.label === "Residential")?.id ?? "")} className={field} aria-describedby="project_type_id-error">
          {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <Err id="project_type_id-error" m={e?.project_type_id} />
      </div>
      <div>
        <label htmlFor="plot_size_id" className="mb-1 block text-sm font-semibold">Plot size (feet)</label>
        <select key={`p-${state?.values?.plot_size_id ?? ""}`} id="plot_size_id" name="plot_size_id" defaultValue={v("plot_size_id", editing?.plot_size_id ?? plots.find((p) => p.label === "30x40")?.id ?? "")} className={`${field} font-mono`} aria-describedby="plot_size_id-error">
          {plots.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <Err id="plot_size_id-error" m={e?.plot_size_id} />
      </div>
      <LocationButton />
      <div>
        <label htmlFor="city" className="mb-1 block text-sm font-semibold">City</label>
        <input id="city" name="city" autoComplete="address-level2" defaultValue={v("city", editing?.city)} className={field} aria-describedby="city-error" aria-invalid={!!e?.city} />
        <Err id="city-error" m={e?.city} />
      </div>
      <div>
        <label htmlFor="pincode" className="mb-1 block text-sm font-semibold">Pincode <span className="font-normal text-muted-foreground">(optional)</span></label>
        <input id="pincode" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} defaultValue={v("pincode", editing?.pincode ?? "")} className={field} aria-describedby="pincode-error" aria-invalid={!!e?.pincode} />
        <Err id="pincode-error" m={e?.pincode} />
      </div>
      <div>
        <label htmlFor="floors" className="mb-1 block text-sm font-semibold">Floors</label>
        <input id="floors" name="floors" type="number" min={1} max={10} defaultValue={v("floors", String(editing?.floors ?? 2))} className={field} aria-describedby="floors-error" aria-invalid={!!e?.floors} />
        <Err id="floors-error" m={e?.floors} />
      </div>
      <div>
        <label htmlFor="budget" className="mb-1 block text-sm font-semibold">Budget (Rs)</label>
        <input id="budget" name="budget" inputMode="numeric" defaultValue={v("budget", editing ? String(editing.budget) : "")} placeholder="e.g. 4000000" className={field} aria-describedby="budget-hint budget-error" aria-invalid={!!e?.budget} />
        <p id="budget-hint" className="mt-1 text-sm text-muted-foreground">Rs 40 lakh is 4000000.</p>
        <Err id="budget-error" m={e?.budget} />
      </div>
      {state?.message && <p role="alert" className="text-sm text-destructive sm:col-span-2">{state.message}</p>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-md bg-cta px-6 font-semibold text-cta-foreground hover:opacity-90 disabled:opacity-60">
          {pending ? "Saving..." : editing ? "Save changes" : "Save project"}
        </button>
        {editing && <Link href="/profile" className="font-semibold underline">Cancel</Link>}
      </div>
    </form>
  );
}
