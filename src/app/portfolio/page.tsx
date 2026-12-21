import type { Metadata } from "next";
import Link from "next/link";
import { ProjectCard } from "@/components/project-card";
import { getPortfolio, getProjectTypes } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Houses, interiors, landscapes and commercial spaces designed by Plotline Studio.",
};

export default async function Portfolio({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const types = await getProjectTypes();
  const active = types.find((t) => t.slug === type)?.slug;
  const projects = await getPortfolio(active);

  const chip = (on: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm font-semibold ${on ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"}`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14">
      <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">PORTFOLIO</p>
      <h1 className="mt-3 text-5xl font-semibold">Work we have built</h1>

      <nav aria-label="Filter by project type" className="my-8 flex flex-wrap gap-2">
        <Link href="/portfolio" className={chip(!active)} aria-current={!active ? "page" : undefined}>All</Link>
        {types.map((t) => (
          <Link key={t.id} href={`/portfolio?type=${t.slug}`} className={chip(active === t.slug)} aria-current={active === t.slug ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {projects.length === 0 ? (
        <p className="text-muted-foreground">No projects in this category yet. <Link href="/portfolio" className="font-semibold underline">See all work</Link></p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}
