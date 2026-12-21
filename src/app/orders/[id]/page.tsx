import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import * as z from "zod";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Order details" };

const rupees = (n: number) => `Rs ${Number(n).toLocaleString("en-IN")}`;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/orders/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  // Checked twice on purpose: the user_id filter here, and row level security in the database.
  const { data: order } = await supabase
    .from("orders")
    .select("id, ref, total, status, payment_status, created_at, full_name, city, order_items(id, item_name, price_at_purchase, quantity, site_visit_date, site_visit_fee)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  // Another person's order looks exactly like one that does not exist.
  if (!order) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <Link href="/orders" className="text-sm text-muted-foreground underline">All orders</Link>
      <h1 className="mb-1 mt-3 text-4xl font-semibold">Order {order.ref}</h1>
      <p className="mb-8 text-sm capitalize text-muted-foreground">
        {order.status} &middot; {order.payment_status} &middot; {new Date(order.created_at).toLocaleDateString("en-IN")}
      </p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex flex-wrap justify-between gap-2 p-4">
            <span>
              {i.item_name}
              {i.site_visit_date && (
                <span className="block text-sm text-muted-foreground">Site visit on {i.site_visit_date} ({rupees(i.site_visit_fee)})</span>
              )}
            </span>
            <span className="font-semibold">{rupees(i.price_at_purchase * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-right text-xl font-semibold">Total {rupees(order.total)}</p>
    </div>
  );
}
