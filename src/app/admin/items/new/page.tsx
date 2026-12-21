import type { Metadata } from "next";
import { ItemForm } from "@/components/admin/item-form";
import { getFormLookups } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Admin: add an item" };

export default async function NewItem() {
  const lookups = await getFormLookups();
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Add an item</h1>
      <ItemForm {...lookups} />
    </>
  );
}
