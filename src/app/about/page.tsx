import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description: "Space Designers starts with your plot. Architecture, planning, municipal approvals and interiors from one team.",
};

const pillars = [
  ["Fit first", "Designs matched to your plot, not the other way round."],
  ["Honest and clear", "Upfront prices, plain language and no jargon."],
  ["One team, whole home", "Architecture, interiors and landscape planned together."],
  ["Built for real lives", "Practical, climate-aware design for Indian homes and streets."],
];
const services = [
  ["Architecture", "Homes, resorts, commercial towers and urban plots, from the first sketch to working drawings."],
  ["Planning", "Layouts and master plans that make the most of your land, light and budget."],
  ["Municipal approvals", "We prepare and follow your drawings through to the final municipal sign-off."],
  ["Interiors", "Kitchens, wardrobes and full interiors planned together with the building."],
];
const process = [
  ["Listen", "You tell us your plot, budget and how you live."],
  ["Design", "We shortlist plans that fit, or sketch a custom concept."],
  ["Approve", "Drawings prepared and taken through municipal approval."],
  ["Build", "A site visit and support while the building goes up."],
];

export default function About() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14">
      <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">ABOUT SPACE DESIGNERS</p>
      <h1 className="mt-3 max-w-3xl text-balance text-5xl font-semibold leading-tight">We start where your home starts: with the plot.</h1>

      <div className="mt-10 grid max-w-3xl gap-5 text-lg text-muted-foreground">
        <p>Every home begins as an empty plot and a question. Too often, families buy beautiful plans that do not fit their land: a 30x40 design squeezed onto a 20x30 plot, with rooms that do not work and a budget that no longer makes sense.</p>
        <p>Space Designers was built around the thing that matters first. Tell us your plot size, your city and your budget. We show only the plans, interiors and landscape packages that fit, and we tell you honestly when something does not.</p>
        <p>We are architects, interior designers and landscape designers working as one team. Start with a ready-made plan, add interiors and landscape as a bundle, or sit down with us for a full custom design.</p>
      </div>

      <h2 className="mb-6 mt-16 text-3xl font-semibold">What we do</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {services.map(([t, d]) => (
          <div key={t} className="rounded-lg border border-border bg-card p-5">
            <h3 className="mb-1.5 font-heading text-xl font-semibold">{t}</h3>
            <p className="text-[15px] text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-6 mt-16 text-3xl font-semibold">What we stand for</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map(([t, d]) => (
          <div key={t} className="rounded-lg border border-border bg-card p-5">
            <h3 className="mb-1.5 font-heading text-xl font-semibold">{t}</h3>
            <p className="text-[15px] text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-6 mt-16 text-3xl font-semibold">How we work</h2>
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {process.map(([t, d], i) => (
          <li key={t} className="border-t-2 border-terracotta pt-4">
            <span className="font-mono text-sm text-cta">STEP {i + 1}</span>
            <h3 className="mb-1 font-heading text-xl font-semibold">{t}</h3>
            <p className="text-[15px] text-muted-foreground">{d}</p>
          </li>
        ))}
      </ol>

      <div className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-foreground p-8 text-background">
        <h2 className="text-2xl font-semibold">Ready to see what fits your plot?</h2>
        <Link href="/plans" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Browse plans</Link>
      </div>
    </div>
  );
}
