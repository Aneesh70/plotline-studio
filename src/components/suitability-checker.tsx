"use client";

import { useActionState } from "react";
import { askSuitability } from "@/app/actions/suitability";

export function SuitabilityChecker({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(askSuitability, undefined);
  return (
    <section aria-labelledby="checker-heading" className="rounded-lg border border-border bg-card p-4">
      <h2 id="checker-heading" className="mb-1 text-[15px] font-semibold">Will this work on my plot?</h2>
      <p className="mb-3 text-sm text-muted-foreground">Type your plot size, for example 25x50.</p>
      <form action={action} className="flex flex-wrap gap-2" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <label htmlFor="question" className="sr-only">Your plot size</label>
        <input id="question" name="question" defaultValue={state?.question ?? ""} maxLength={120} autoComplete="off" placeholder="e.g. Will this work on a 25x50 plot?"
          className="h-11 min-w-0 flex-1 basis-56 rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-describedby="checker-result" />
        <button type="submit" disabled={pending} className="h-11 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">{pending ? "Checking..." : "Check"}</button>
      </form>
      <div id="checker-result" aria-live="polite" className="mt-3">
        {state && !state.ok && <p role="alert" className="text-sm font-semibold text-destructive">{state.message}</p>}
        {state?.ok && (
          <div className="rounded-md bg-muted p-3">
            <p className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-0.5 text-sm font-bold ${state.answer === "yes" ? "bg-tag text-tag-foreground" : "bg-foreground text-background"}`}>
                {state.answer === "yes" ? "Yes" : "No"} <span className="font-mono">({state.plot})</span>
              </span>
              <span className="text-xs text-muted-foreground">{state.source === "ai" ? "AI answer" : "Checked against this plan's list"}</span>
            </p>
            <p className="mt-2 text-[15px]">{state.reason}</p>
          </div>
        )}
      </div>
    </section>
  );
}
