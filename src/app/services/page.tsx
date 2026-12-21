import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getBundles } from "@/lib/data/catalog";
import { rupees } from "@/lib/format";

export const metadata: Metadata = {
  title: "Services",
  description: "House plans, interiors, landscape design, consultations, site visits and bundles from Plotline Studio.",
};

const services = [
  ["House plans", "Ready-made plans drawn for common plot sizes, with floor plans, elevations and structural notes.", "/plans?category=house-plans"],
  ["Interiors", "Layouts, joinery, lighting and finishes, from compact flats to full villas.", "/plans?category=interiors"],
  ["Landscape", "Courtyards, terraces, lawns and entries designed around the space your building leaves.", "/plans?category=landscape"],
  ["Commercial", "Shopfronts, showrooms and clinics planned for how customers and staff move.", "/plans?category=commercial"],
  ["Consultation", "An hour with an architect, a plot feasibility review, or a half-day design workshop.", "/plans?category=consultation"],
] as const;

export default async function Services() {
  const bundles = await getBundles();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14">
      <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">SERVICES</p>
      <h1 className="mt-3 max-w-3xl text-balance text-5xl font-semibold leading-tight">Everything your plot needs, from one team.</h1>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {services.map(([t, d, href]) => (
          <Link key={t} href={href} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-6 hover:shadow-md">
            <h2 className="font-heading text-2xl font-semibold">{t}</h2>
            <p className="text-muted-foreground">{d}</p>
            <span className="mt-auto pt-2 font-semibold text-cta underline">View {t.toLowerCase()}</span>
          </Link>
        ))}
        <div className="flex flex-col gap-2 rounded-lg border border-terracotta bg-tag p-6">
          <h2 className="font-heading text-2xl font-semibold text-tag-foreground">Site visit, Rs 999</h2>
          <p className="text-tag-foreground">Add a visit to your plot to any booking. We check access, levels and surroundings and note anything that affects the design.</p>
        </div>
      </div>

      <h2 className="mb-2 mt-16 text-3xl font-semibold">Bundles</h2>
      <p className="mb-6 max-w-2xl text-muted-foreground">Architecture, interiors and landscape together, at a lower total than buying each separately.</p>
      <div className="grid gap-6 md:grid-cols-2">
        {bundles.map((b) => {
          const sum = b.parts.reduce((s, p) => s + Number(p.price), 0);
          return (
            <Link key={b.id} href={`/plans/${b.slug}`} className="flex flex-col overflow-hidden rounded-lg border border-border bg-card hover:shadow-md sm:flex-row">
              <Image src={b.image_url ?? ""} alt="" width={720} height={440} unoptimized className="h-auto w-full sm:w-2/5 sm:object-cover" />
              <div className="flex flex-col gap-2 p-5">
                <h3 className="font-heading text-xl font-semibold">{b.name}</h3>
                <ul className="list-inside list-disc text-sm text-muted-foreground">
                  {b.parts.map((p) => <li key={p.name}>{p.name}</li>)}
                </ul>
                <p className="mt-auto pt-2">
                  <span className="text-lg font-semibold">{rupees(b.price)}</span>{" "}
                  {sum > Number(b.price) && <span className="text-sm text-muted-foreground">save {rupees(sum - Number(b.price))}</span>}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
