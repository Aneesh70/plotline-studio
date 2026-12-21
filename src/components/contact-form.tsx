"use client";

import { useActionState } from "react";
import { sendContact } from "@/app/actions/contact";

const field =
  "w-full rounded-md border border-border bg-background px-3 py-2.5 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Err({ id, m }: { id: string; m?: string[] }) {
  return m?.length ? <p id={id} role="alert" className="mt-1 text-sm text-destructive">{m.join(" ")}</p> : null;
}

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContact, undefined);

  if (state?.ok) {
    return (
      <div role="status" className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-1 font-heading text-2xl font-semibold">Message sent</h2>
        <p className="text-muted-foreground">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {/* Honeypot: hidden from people and screen readers, bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-semibold">Name</label>
        <input id="name" name="name" autoComplete="name" required defaultValue={state?.values?.name} className={field} aria-describedby="name-error" aria-invalid={!!state?.errors?.name} />
        <Err id="name-error" m={state?.errors?.name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} className={field} aria-describedby="email-error" aria-invalid={!!state?.errors?.email} />
          <Err id="email-error" m={state?.errors?.email} />
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-semibold">Phone <span className="font-normal text-muted-foreground">(optional)</span></label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={state?.values?.phone} className={field} aria-describedby="phone-error" aria-invalid={!!state?.errors?.phone} />
          <Err id="phone-error" m={state?.errors?.phone} />
        </div>
      </div>
      <div>
        <label htmlFor="message" className="mb-1 block text-sm font-semibold">Your message</label>
        <textarea id="message" name="message" rows={6} required defaultValue={state?.values?.message} className={field} aria-describedby="message-error" aria-invalid={!!state?.errors?.message}
          placeholder="Plot size, city, what you would like to build..." />
        <Err id="message-error" m={state?.errors?.message} />
      </div>
      {state?.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
      <button type="submit" disabled={pending} className="h-11 self-start rounded-md bg-cta px-6 font-semibold text-cta-foreground hover:opacity-90 disabled:opacity-60">
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
