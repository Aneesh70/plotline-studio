"use client";

import { useActionState } from "react";
import { placeOrder } from "@/app/actions/checkout";

const field = "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Err({ id, m }: { id: string; m?: string[] }) {
  return m?.length ? <p id={id} role="alert" className="mt-1 text-sm text-destructive">{m.join(" ")}</p> : null;
}

export function CheckoutForm({ defaults, total, disabled }: { defaults: { full_name: string; city: string; pincode: string }; total: string; disabled: boolean }) {
  const [state, action, pending] = useActionState(placeOrder, undefined);
  const v = (k: string, fallback = "") => state?.values?.[k] ?? fallback;
  const e = state?.errors;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <h2 className="text-2xl font-semibold sm:col-span-2">Your details</h2>
      <div className="sm:col-span-2">
        <label htmlFor="full_name" className="mb-1 block text-sm font-semibold">Full name</label>
        <input id="full_name" name="full_name" autoComplete="name" defaultValue={v("full_name", defaults.full_name)} className={field} aria-describedby="full_name-error" aria-invalid={!!e?.full_name} />
        <Err id="full_name-error" m={e?.full_name} />
      </div>
      <div>
        <label htmlFor="phone" className="mb-1 block text-sm font-semibold">Mobile number</label>
        <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel" defaultValue={v("phone")} className={field} aria-describedby="phone-error" aria-invalid={!!e?.phone} />
        <Err id="phone-error" m={e?.phone} />
      </div>
      <div>
        <label htmlFor="city" className="mb-1 block text-sm font-semibold">City</label>
        <input id="city" name="city" autoComplete="address-level2" defaultValue={v("city", defaults.city)} className={field} aria-describedby="city-error" aria-invalid={!!e?.city} />
        <Err id="city-error" m={e?.city} />
      </div>
      <div>
        <label htmlFor="pincode" className="mb-1 block text-sm font-semibold">Pincode <span className="font-normal text-muted-foreground">(optional)</span></label>
        <input id="pincode" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} defaultValue={v("pincode", defaults.pincode)} className={field} aria-describedby="pincode-error" aria-invalid={!!e?.pincode} />
        <Err id="pincode-error" m={e?.pincode} />
      </div>

      <h2 className="mt-4 text-2xl font-semibold sm:col-span-2">Payment</h2>
      <p className="rounded-md bg-muted p-3 text-sm sm:col-span-2">
        <strong>Test mode.</strong> No real payment is taken. Use <span className="font-mono">4242 4242 4242 4242</span> to pay,
        or <span className="font-mono">4000 0000 0000 0002</span> to see a declined payment. Any future expiry and any 3 digits work.
        Card details are checked and thrown away. We never store or log them.
      </p>
      <div className="sm:col-span-2">
        <label htmlFor="card_name" className="mb-1 block text-sm font-semibold">Name on card</label>
        <input id="card_name" name="card_name" autoComplete="off" className={field} aria-describedby="card_name-error" aria-invalid={!!e?.card_name} />
        <Err id="card_name-error" m={e?.card_name} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="card_number" className="mb-1 block text-sm font-semibold">Card number</label>
        <input id="card_number" name="card_number" inputMode="numeric" autoComplete="off" maxLength={23} className={`${field} font-mono`} aria-describedby="card_number-error" aria-invalid={!!e?.card_number} />
        <Err id="card_number-error" m={e?.card_number} />
      </div>
      <div>
        <label htmlFor="card_expiry" className="mb-1 block text-sm font-semibold">Expiry (MM/YY)</label>
        <input id="card_expiry" name="card_expiry" inputMode="numeric" autoComplete="off" maxLength={7} placeholder="08/30" className={`${field} font-mono`} aria-describedby="card_expiry-error" aria-invalid={!!e?.card_expiry} />
        <Err id="card_expiry-error" m={e?.card_expiry} />
      </div>
      <div>
        <label htmlFor="card_cvv" className="mb-1 block text-sm font-semibold">CVV</label>
        <input id="card_cvv" name="card_cvv" type="password" inputMode="numeric" autoComplete="off" maxLength={4} className={`${field} font-mono`} aria-describedby="card_cvv-error" aria-invalid={!!e?.card_cvv} />
        <Err id="card_cvv-error" m={e?.card_cvv} />
      </div>

      {state?.message && <p role="alert" className="rounded-md border border-destructive p-3 text-sm font-semibold text-destructive sm:col-span-2">{state.message}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending || disabled} className="h-12 w-full rounded-md bg-cta px-6 text-lg font-semibold text-cta-foreground hover:opacity-90 disabled:opacity-60 sm:w-auto">
          {pending ? "Paying..." : `Pay ${total}`}
        </button>
      </div>
    </form>
  );
}
