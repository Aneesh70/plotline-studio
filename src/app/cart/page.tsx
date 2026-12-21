import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  await requireUser("/cart");
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <h1 className="mb-3 text-4xl font-semibold">Your cart</h1>
      <p className="text-muted-foreground">The cart is built in Phase 5. Your items will be saved here.</p>
    </div>
  );
}
