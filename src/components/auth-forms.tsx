"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup } from "@/app/actions/auth";

const field =
  "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const button =
  "h-11 w-full rounded-md bg-cta text-cta-foreground font-semibold hover:opacity-90 disabled:opacity-60";

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm text-destructive">
      {messages.join(" ")}
    </p>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={field}
          defaultValue={state?.values?.email} aria-describedby="email-error" aria-invalid={!!state?.errors?.email} />
        <FieldError id="email-error" messages={state?.errors?.email} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={field}
          aria-describedby="password-error" aria-invalid={!!state?.errors?.password} />
        <FieldError id="password-error" messages={state?.errors?.password} />
      </div>
      {state?.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
      <button type="submit" disabled={pending} className={button}>{pending ? "Logging in..." : "Log in"}</button>
      <p className="text-sm text-muted-foreground">
        New here? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-foreground underline">Create an account</Link>
      </p>
    </form>
  );
}

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-semibold">Full name</label>
        <input id="name" name="name" type="text" autoComplete="name" required className={field}
          defaultValue={state?.values?.name} aria-describedby="name-error" aria-invalid={!!state?.errors?.name} />
        <FieldError id="name-error" messages={state?.errors?.name} />
      </div>
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={field}
          defaultValue={state?.values?.email} aria-describedby="email-error" aria-invalid={!!state?.errors?.email} />
        <FieldError id="email-error" messages={state?.errors?.email} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required className={field}
          aria-describedby="password-hint password-error" aria-invalid={!!state?.errors?.password} />
        <p id="password-hint" className="mt-1 text-sm text-muted-foreground">At least 8 characters, with a letter and a number.</p>
        <FieldError id="password-error" messages={state?.errors?.password} />
      </div>
      {state?.message && (
        <p role="alert" className={`text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}>{state.message}</p>
      )}
      <button type="submit" disabled={pending} className={button}>{pending ? "Creating account..." : "Create account"}</button>
      <p className="text-sm text-muted-foreground">
        Already registered? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-foreground underline">Log in</Link>
      </p>
    </form>
  );
}
