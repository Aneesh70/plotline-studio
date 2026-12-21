import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const supabase = await createClient();
  const count = async (table: string) =>
    (await supabase.from(table).select("*", { count: "exact", head: true })).count ?? 0;
  const [items, orders, messages] = await Promise.all([count("items"), count("orders"), count("contact_messages")]);
  const stats = [["Catalogue items", items], ["Orders", orders], ["Contact messages", messages]] as const;

  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Admin</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(([label, n]) => (
          <div key={label} className="rounded-lg border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="font-mono text-3xl">{n}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-muted-foreground">Adding and editing plans, packages and portfolio projects arrives in Phase 6.</p>
    </>
  );
}
