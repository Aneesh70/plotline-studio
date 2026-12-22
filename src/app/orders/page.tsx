import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your orders" };

const rupees = (n: number) => `Rs ${Number(n).toLocaleString("en-IN")}`;

export default async function OrdersPage() {
  const user = await requireUser("/orders");
  const supabase = await createClient();
  // Row level security also limits this to the user's own orders.
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, ref, total, status, created_at, order_items(item_name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load your orders");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-semibold">Your orders</h1>
      {!orders?.length ? (
        <p className="text-muted-foreground">You have no bookings yet. <Link href="/plans" className="font-semibold underline">Browse plans</Link></p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-4 hover:border-foreground">
                <span>
                  <span className="font-mono text-sm">{o.ref}</span>
                  <span className="block text-sm text-muted-foreground">
                    {o.order_items.map((i) => i.item_name).join(", ")}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold">{rupees(o.total)}</span>
                  <span className="text-sm capitalize text-muted-foreground">{o.status} &middot; {new Date(o.created_at).toLocaleDateString("en-IN")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
