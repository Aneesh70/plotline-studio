import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { ItemForm } from "@/components/admin/item-form";
import { getFormLookups } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Admin: add an item" };

export default async function NewItem() {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const lookups = await getFormLookups();
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Add an item</h1>
      <ItemForm {...lookups} />
    </>
  );
}
