import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/checkout-form";
import { requireUser } from "@/lib/auth/dal";
import { getCart } from "@/lib/data/cart";
import { activeProject, getMyProjects } from "@/lib/data/projects";
import { rupees } from "@/lib/format";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const cart = await getCart();

  // CHK-1: nothing to pay for.
  if (!cart.lines.length) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <h1 className="mb-3 text-4xl font-semibold">Checkout</h1>
        <p className="mb-4 text-lg">Your cart is empty, so there is nothing to check out yet.</p>
        <Link href="/plans" className="inline-block rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Browse plans and packages</Link>
      </div>
    );
  }

  const project = activeProject(await getMyProjects());
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-12 lg:grid-cols-[1fr_320px]">
      <div>
        <h1 className="mb-6 text-4xl font-semibold">Checkout</h1>
        {cart.blocked && (
          <p role="alert" className="mb-6 rounded-md border border-destructive p-3 font-semibold text-destructive">
            An item in your cart is fully booked or no longer available, or your site visit date has passed. <Link href="/cart" className="underline">Go to your cart</Link> and remove it.
          </p>
        )}
        <CheckoutForm
          defaults={{ full_name: user.fullName === user.email ? "" : user.fullName, city: project?.city ?? "", pincode: project?.pincode ?? "" }}
          total={rupees(cart.total)}
          disabled={cart.blocked}
        />
      </div>
      <aside className="h-fit rounded-lg border border-border bg-card p-5 lg:order-last">
        <h2 className="mb-3 text-xl font-semibold">Your order</h2>
        <ul className="divide-y divide-border text-[15px]">
          {cart.lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-2"><span>{l.item.name}</span><span className="font-semibold">{rupees(l.lineTotal)}</span></li>
          ))}
          {cart.siteVisit && <li className="flex justify-between gap-3 py-2"><span>Site visit, {cart.siteVisit.date}</span><span className="font-semibold">{rupees(cart.siteVisit.fee)}</span></li>}
        </ul>
        <p className="mt-3 flex justify-between text-lg font-semibold"><span>Total</span><span>{rupees(cart.total)}</span></p>
        <p className="mt-2 text-sm text-muted-foreground">Final prices are confirmed by our server when you pay.</p>
      </aside>
    </div>
  );
}
