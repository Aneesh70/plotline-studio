import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { removeFromCart } from "@/app/actions/cart";
import { requireUser } from "@/lib/auth/dal";
import { getCart } from "@/lib/data/cart";
import { SiteVisitForm } from "@/components/site-visit-form";
import { rupees } from "@/lib/format";
import { SITE_VISIT_FEE, visitBounds } from "@/lib/site-visit";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  await requireUser("/cart");
  const cart = await getCart();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-semibold">Your cart</h1>

      {!cart.lines.length ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <p className="mb-4 text-lg">Your cart is empty.</p>
          <Link href="/plans" className="inline-block rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Browse plans and packages</Link>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {cart.lines.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-4 p-4">
                <Image src={l.item.image_url ?? ""} alt="" width={96} height={64} unoptimized className="h-16 w-24 rounded-md bg-muted object-cover" />
                <div className="min-w-0 flex-1">
                  <Link href={`/plans/${l.item.slug}`} className="font-semibold underline-offset-2 hover:underline">{l.item.name}</Link>
                  {!l.available && (
                    <p role="alert" className="text-sm font-semibold text-destructive">
                      {l.item.is_active ? "Fully booked" : "No longer available"}. Remove it to check out.
                    </p>
                  )}
                </div>
                <p className="font-semibold">{rupees(l.lineTotal)}</p>
                <form action={removeFromCart}>
                  <input type="hidden" name="id" value={l.id} />
                  <button type="submit" aria-label={`Remove ${l.item.name}`} className="rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:border-foreground">Remove</button>
                </form>
              </li>
            ))}
          </ul>
          <SiteVisitForm current={cart.siteVisit?.date ?? null} fee={rupees(SITE_VISIT_FEE)} {...visitBounds()} expired={!!cart.siteVisit?.expired} />
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              {cart.siteVisit && <p className="text-[15px] text-muted-foreground">Includes site visit on {cart.siteVisit.date}: {rupees(cart.siteVisit.fee)}</p>}
              <p className="text-2xl font-semibold">Total {rupees(cart.total)}</p>
            </div>
            {cart.blocked ? (
              <span className="text-sm text-muted-foreground">Fix the highlighted problem above to continue.</span>
            ) : (
              <Link href="/checkout" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Go to checkout</Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
