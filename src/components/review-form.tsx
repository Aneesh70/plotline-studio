"use client";

import { useActionState } from "react";
import { saveReview } from "@/app/actions/reviews";

export function ReviewForm({ slug, existing }: { slug: string; existing?: { rating: number; body: string } }) {
  const [state, action, pending] = useActionState(saveReview, undefined);
  const rating = state?.values?.rating ?? (existing ? String(existing.rating) : "");
  const body = state?.values?.body ?? existing?.body ?? "";
  const e = state?.errors;
  return (
    <form action={action} className="mt-4 rounded-lg border border-border bg-card p-4" noValidate>
      <h3 className="mb-2 text-[15px] font-semibold">{existing ? "Your review" : "Write a review"}</h3>
      <input type="hidden" name="slug" value={slug} />
      <fieldset className="mb-3">
        <legend className="mb-1 text-sm font-semibold">Rating</legend>
        <div className="flex flex-wrap gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex items-center gap-1.5 text-[15px]">
              <input type="radio" name="rating" value={n} defaultChecked={rating === String(n)} key={`${n}-${rating}`} /> {n} <span aria-hidden="true">★</span>
            </label>
          ))}
        </div>
        {e?.rating && <p role="alert" className="mt-1 text-sm text-destructive">{e.rating.join(" ")}</p>}
      </fieldset>
      <label htmlFor="review-body" className="mb-1 block text-sm font-semibold">Your words</label>
      <textarea id="review-body" name="body" rows={4} maxLength={1000} defaultValue={body} key={`b-${body}`} aria-describedby="review-body-error"
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      {e?.body && <p id="review-body-error" role="alert" className="mt-1 text-sm text-destructive">{e.body.join(" ")}</p>}
      {state?.message && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{state.message}</p>}
      {state?.ok && <p role="status" className="mt-2 text-sm font-semibold">Thank you. Your review is saved. The &ldquo;Clients say&rdquo; summary may take a moment to refresh.</p>}
      <button type="submit" disabled={pending} className="mt-3 h-11 rounded-md bg-primary px-6 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
        {pending ? "Saving..." : existing ? "Update review" : "Post review"}
      </button>
    </form>
  );
}
