import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { PortfolioForm } from "@/components/admin/portfolio-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: add a project" };

export default async function NewPortfolio() {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const supabase = await createClient();
  const { data } = await supabase.from("project_types").select("id, label").order("label");
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Add a project</h1>
      <PortfolioForm types={data ?? []} />
    </>
  );
}
