import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import Link from "next/link";
import { rupees } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: orders" };

const STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
const field = "h-10 rounded-md border border-border bg-background px-3 text-base";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const status = STATUSES.find((s) => s === one("status")) ?? "";
  // Only letters, digits and dashes can reach the query: a reference looks like PL-1A2B3C4D.
  const q = one("q").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(one("from")) ? one("from") : "";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(one("to")) ? one("to") : "";

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, ref, total, status, created_at, full_name, phone, city, order_items(item_name, site_visit_date)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("ref", `%${q}%`);
  if (from) query = query.gte("created_at", `${from}T00:00:00+05:30`);
  if (to) query = query.lte("created_at", `${to}T23:59:59+05:30`);
  const { data: orders, error } = await query;

  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Orders and bookings</h1>
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">Reference<br /><input name="q" defaultValue={q} placeholder="PL-" className={`${field} w-36 font-mono`} /></label>
        <label className="text-sm font-semibold">Status<br />
          <select name="status" defaultValue={status} className={field}>
            <option value="">Any</option>{STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">From<br /><input type="date" name="from" defaultValue={from} className={field} /></label>
        <label className="text-sm font-semibold">To<br /><input type="date" name="to" defaultValue={to} className={field} /></label>
        <button type="submit" className="h-10 rounded-md bg-primary px-5 font-semibold text-primary-foreground">Filter</button>
        <Link href="/admin/orders" className="h-10 py-2 text-sm font-semibold underline">Clear</Link>
      </form>
      {error ? <p role="alert" className="text-destructive">We could not load orders. Please refresh.</p>
        : !orders?.length ? <p className="text-muted-foreground">No orders match.</p> : (
        <>
          <p className="mb-2 text-sm text-muted-foreground">{orders.length} {orders.length === 1 ? "order" : "orders"}</p>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 p-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p><span className="font-mono text-sm font-semibold">{o.ref}</span> <span className="text-sm capitalize text-muted-foreground">&middot; {o.status}</span></p>
                  <p className="text-sm">{o.full_name} &middot; {o.phone ?? "no phone"} &middot; {o.city}</p>
                  <p className="text-sm text-muted-foreground">{o.order_items.map((i) => i.item_name + (i.site_visit_date ? ` (visit ${i.site_visit_date})` : "")).join(", ")}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{rupees(o.total)}</p>
                  <p className="text-sm text-muted-foreground">{new Date(o.created_at).toLocaleDateString("en-IN")}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
