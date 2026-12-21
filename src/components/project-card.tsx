import Image from "next/image";
import Link from "next/link";
import type { PortfolioProject } from "@/lib/data/catalog";

export function ProjectCard({ project }: { project: PortfolioProject }) {
  return (
    <Link
      href={`/portfolio/${project.slug}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md"
    >
      <Image src={project.cover_image ?? ""} alt="" width={720} height={440} unoptimized className="h-auto w-full" />
      <div className="flex flex-col gap-1 p-4">
        <h3 className="font-heading text-xl font-semibold">{project.title}</h3>
        <p className="text-sm text-muted-foreground">
          {project.location}
          {project.project_types ? ` · ${project.project_types.label}` : ""}
          {project.year ? ` · ${project.year}` : ""}
        </p>
      </div>
    </Link>
  );
}
