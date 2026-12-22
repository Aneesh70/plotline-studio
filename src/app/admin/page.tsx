import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import Link from "next/link";
import { rupees } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const supabase = await createClient();
  const count = async (table: string) => (await supabase.from(table).select("*", { count: "exact", head: true })).count ?? 0;
  const [items, orders, messages, unread, revenue] = await Promise.all([
    count("items"),
    count("orders"),
    count("contact_messages"),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false).then((r) => r.count ?? 0),
    supabase.from("orders").select("total").neq("status", "cancelled").then((r) => (r.data ?? []).reduce((s, o) => s + Number(o.total), 0)),
  ]);
  const stats = [
    ["Catalogue items", String(items), "/admin/items"],
    ["Orders", String(orders), "/admin/orders"],
    ["Revenue", rupees(revenue), "/admin/orders"],
    ["Unread messages", `${unread} of ${messages}`, "/admin/messages"],
  ] as const;

  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Admin</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, n, href]) => (
          <Link key={label} href={href} className="rounded-lg border border-border bg-card p-5 hover:border-foreground">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="font-mono text-2xl">{n}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
