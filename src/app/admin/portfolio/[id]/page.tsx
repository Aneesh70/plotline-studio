import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as z from "zod";
import { PortfolioForm } from "@/components/admin/portfolio-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: edit project" };

export default async function EditPortfolio({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [{ data: p }, { data: types }] = await Promise.all([
    supabase.from("portfolio_projects").select("id, title, slug, location, project_type_id, area_sqft, year, description, is_active, cover_image, before_image, after_image").eq("id", id).maybeSingle(),
    supabase.from("project_types").select("id, label").order("label"),
  ]);
  if (!p) notFound();
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Edit {p.title}</h1>
      <PortfolioForm types={types ?? []} editing={p} />
    </>
  );
}
