import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import Link from "next/link";
import { deleteItem, setItemActive } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { rupees } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: plans and packages" };

const btn = "rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:border-foreground";

export default async function AdminItems({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: items, error } = await supabase
    .from("items")
    .select("id, name, kind, price, slots_available, slots_total, is_active, categories(label)")
    .order("created_at", { ascending: false });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-semibold">Plans and packages</h1>
        <Link href="/admin/items/new" className="rounded-md bg-cta px-5 py-2.5 font-semibold text-cta-foreground hover:opacity-90">Add an item</Link>
      </div>
      {sp.saved && <p role="status" className="mb-4 rounded-md bg-muted p-3 font-semibold">{sp.saved === "deleted" ? "Item deleted." : "Saved."}</p>}
      {sp.error && <p role="alert" className="mb-4 rounded-md border border-destructive p-3 font-semibold text-destructive">
        {sp.error === "in-use" ? "That item has been ordered or is part of a bundle, so it cannot be deleted. Archive it instead." : "We could not delete that item."}
      </p>}
      {error ? (
        <p role="alert" className="text-destructive">We could not load the items. Please refresh.</p>
      ) : !items?.length ? (
        <p className="text-muted-foreground">No items yet. Add the first one.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">{i.name} {!i.is_active && <span className="ml-1 rounded bg-muted px-2 py-0.5 text-xs">Archived</span>}</p>
                <p className="text-sm capitalize text-muted-foreground">{i.kind} &middot; {(i.categories as unknown as { label: string } | null)?.label}</p>
              </div>
              <p className="font-mono text-sm">{rupees(i.price)}</p>
              <p className="font-mono text-sm">{i.slots_available}/{i.slots_total} slots</p>
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/items/${i.id}`} className={btn}>Edit</Link>
                <form action={setItemActive}>
                  <input type="hidden" name="id" value={i.id} />
                  <input type="hidden" name="active" value={i.is_active ? "0" : "1"} />
                  <button type="submit" className={btn}>{i.is_active ? "Archive" : "Restore"}</button>
                </form>
                <form action={deleteItem}>
                  <input type="hidden" name="id" value={i.id} />
                  <ConfirmButton message={`Delete "${i.name}" for good? This cannot be undone.`} className={`${btn} text-destructive`}>Delete</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
