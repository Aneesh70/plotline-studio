import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BeforeAfter } from "@/components/before-after";
import { getPortfolioProject } from "@/lib/data/catalog";
import { sqft } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPortfolioProject((await params).slug);
  return p ? { title: p.title, description: p.description } : { title: "Project not found" };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const project = await getPortfolioProject((await params).slug);
  if (!project) notFound();

  const facts = [
    ["Location", project.location],
    ["Type", project.project_types?.label],
    ["Area", sqft(project.area_sqft)],
    ["Year", project.year ? String(project.year) : null],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12">
      <Link href="/portfolio" className="text-sm text-muted-foreground underline">All projects</Link>
      <h1 className="mb-6 mt-3 text-5xl font-semibold">{project.title}</h1>

      <Image src={project.cover_image ?? ""} alt={`${project.title}, exterior`} width={720} height={440} unoptimized className="h-auto w-full rounded-lg border border-border" priority />

      <dl className="my-8 grid grid-cols-2 gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="max-w-2xl text-lg text-muted-foreground">{project.description}</p>

      {project.before_image && project.after_image && (
        <section className="mt-12">
          <h2 className="mb-4 text-3xl font-semibold">Before and after</h2>
          <BeforeAfter before={project.before_image} after={project.after_image} title={project.title} />
        </section>
      )}

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-foreground p-8 text-background">
        <h2 className="text-2xl font-semibold">Planning something similar?</h2>
        <Link href="/contact" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Talk to us</Link>
      </div>
    </div>
  );
}
