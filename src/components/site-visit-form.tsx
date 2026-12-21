"use client";

import { useActionState } from "react";
import { setSiteVisit } from "@/app/actions/cart";

export function SiteVisitForm({ current, fee, min, max, expired }: { current: string | null; fee: string; min: string; max: string; expired: boolean }) {
  const [state, action, pending] = useActionState(setSiteVisit, undefined);
  return (
    <section aria-labelledby="visit-heading" className="mt-6 rounded-lg border border-border bg-card p-5">
      <h2 id="visit-heading" className="text-xl font-semibold">Add a site visit <span className="font-mono text-base">{fee}</span></h2>
      <p className="mb-3 text-[15px] text-muted-foreground">We come to your plot, measure it and take photographs, so the design starts from facts. Pick a date within the next 90 days.</p>
      <form action={action} className="flex flex-wrap items-end gap-3" noValidate>
        <div>
          <label htmlFor="visit-date" className="mb-1 block text-sm font-semibold">Visit date</label>
          <input id="visit-date" name="date" type="date" min={min} max={max} defaultValue={state?.value ?? current ?? ""} aria-describedby="visit-msg"
            className="h-11 rounded-md border border-border bg-background px-3 text-base" />
        </div>
        <button type="submit" disabled={pending} className="h-11 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">{current ? "Change date" : "Add visit"}</button>
        {current && (
          <button type="submit" name="remove" value="1" disabled={pending} className="h-11 rounded-md border border-border px-4 font-semibold hover:border-foreground">Remove visit</button>
        )}
      </form>
      <div id="visit-msg" aria-live="polite">
        {state?.message && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{state.message}</p>}
        {expired && !state?.message && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">The visit date you chose has passed. Pick a new one or remove the visit.</p>}
        {current && !expired && !state?.message && <p className="mt-2 text-sm font-semibold">Visit booked for {current}.</p>}
      </div>
    </section>
  );
}
