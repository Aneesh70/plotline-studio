import Link from "next/link";
import { ItemCard } from "@/components/item-card";
import { ProjectCard } from "@/components/project-card";
import { getItemsBySlugs, getPlotSizes, getPortfolio, getProjectTypes } from "@/lib/data/catalog";

const FEATURED = ["aangan-2bhk-courtyard", "verandah-3bhk-duplex", "warm-minimal-interiors"];
const select =
  "h-11 w-full rounded-md border border-border bg-background px-3 text-[15px] text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export default async function Home() {
  const [plots, types, featured, projects] = await Promise.all([
    getPlotSizes(),
    getProjectTypes(),
    getItemsBySlugs(FEATURED),
    getPortfolio(undefined, 3),
  ]);

  return (
    <>
      <section className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-12 px-4 py-14">
        <div className="flex min-w-0 flex-1 basis-[28rem] flex-col gap-6">
          <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">HOUSE PLANS MATCHED TO YOUR LAND</p>
          <h1 className="text-balance text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Designed to fit your plot.</h1>
          <p className="max-w-lg text-lg text-muted-foreground">
            Tell us your plot size and project. We show the plans, interiors and landscape packages that actually fit, and say so honestly when one does not.
          </p>
          <form action="/plans" method="get" className="flex max-w-xl flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex min-w-32 flex-1 flex-col gap-1">
              <label htmlFor="plot" className="text-[13px] font-semibold">Plot size (ft)</label>
              <select id="plot" name="plot" defaultValue="30x40" className={`${select} font-mono`}>
                {plots.map((p) => <option key={p.id} value={p.label}>{p.label}</option>)}
              </select>
            </div>
            <div className="flex min-w-32 flex-1 flex-col gap-1">
              <label htmlFor="type" className="text-[13px] font-semibold">Project</label>
              <select id="type" name="type" defaultValue="residential" className={select}>
                {types.map((t) => <option key={t.id} value={t.slug}>{t.label}</option>)}
              </select>
            </div>
            <input type="hidden" name="fit" value="1" />
            <button type="submit" className="h-11 min-w-36 flex-1 rounded-md bg-cta px-4 font-semibold text-cta-foreground hover:opacity-90">
              Show what fits
            </button>
          </form>
        </div>
        <div className="min-w-0 flex-1 basis-[24rem]">
          <svg viewBox="0 0 520 440" role="img" aria-label="A 30 by 40 foot plot with a house plan drawn inside it" className="block w-full rounded-xl">
            <rect width="520" height="440" rx="12" fill="#ECE6DA" />
            <rect x="70" y="50" width="380" height="290" fill="#F6F2EA" stroke="#1F2A27" strokeWidth="2" strokeDasharray="8 6" />
            <rect x="110" y="90" width="250" height="170" fill="#D9D2C5" stroke="#1F2A27" strokeWidth="2.5" />
            <path d="M235 90 V180 M110 180 H360 M290 180 V260" stroke="#1F2A27" strokeWidth="2" fill="none" />
            <g fontFamily="Inter, sans-serif" fontSize="14" fill="#1F2A27">
              <text x="140" y="140">Living</text><text x="262" y="140">Bed 1</text>
              <text x="140" y="228">Kitchen</text><text x="304" y="228">Bed 2</text>
            </g>
            <circle cx="405" cy="295" r="22" fill="#8DA399" /><circle cx="370" cy="310" r="15" fill="#8DA399" />
            <path d="M70 375 H450 M70 367 V383 M450 367 V383" stroke="#1F2A27" strokeWidth="1.5" />
            <text x="260" y="400" textAnchor="middle" fontFamily="monospace" fontSize="15" fill="#1F2A27">30 ft</text>
            <path d="M35 50 V340 M27 50 H43 M27 340 H43" stroke="#1F2A27" strokeWidth="1.5" />
            <text x="24" y="200" textAnchor="middle" transform="rotate(-90 24 200)" fontFamily="monospace" fontSize="15" fill="#1F2A27">40 ft</text>
            <path d="M450 50 L500 8" stroke="#C4623A" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto w-full max-w-6xl px-4 py-14">
          <h2 className="mb-8 text-3xl font-semibold">How it works</h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {[
              ["Step 1", "Save your project", "Project type, city, plot size, floors and budget. It takes a minute."],
              ["Step 2", "See what suits your plot", "Matching plans carry a tag. Switch on one filter to hide the rest."],
              ["Step 3", "Book and build", "Book a plan or package, add a site visit, and track it in your history."],
            ].map(([n, t, d]) => (
              <li key={n} className="flex flex-col gap-2">
                <span className="font-mono text-sm text-cta">{n.toUpperCase()}</span>
                <h3 className="font-heading text-2xl font-semibold">{t}</h3>
                <p className="text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-semibold">Popular for a 30x40 plot</h2>
          <Link href="/plans" className="font-semibold text-cta underline">See all plans</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      </section>

      <section className="bg-foreground text-background">
        <div className="mx-auto w-full max-w-6xl px-4 py-14">
          <h2 className="mb-8 text-3xl font-semibold">One team for the whole home</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["House plans", "Ready-made plans for common plot sizes, with drawings you can build from."],
              ["Interiors", "Layouts, materials and joinery for the rooms you actually live in."],
              ["Landscape", "Gardens, courtyards and terraces that fit the space left on your plot."],
              ["Consultation", "Talk to an architect, or book a Rs 999 site visit to your plot."],
            ].map(([t, d]) => (
              <div key={t} className="border-t-2 border-terracotta pt-4">
                <h3 className="mb-1.5 font-heading text-xl font-semibold">{t}</h3>
                <p className="text-[15px] text-stone">{d}</p>
              </div>
            ))}
          </div>
          <Link href="/services" className="mt-8 inline-block font-semibold underline">All services</Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-semibold">Recent work</h2>
          <Link href="/portfolio" className="font-semibold text-cta underline">Full portfolio</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-12">
          <div>
            <h2 className="text-3xl font-semibold">Got a plot and an idea?</h2>
            <p className="mt-1 text-muted-foreground">Tell us about it. An architect will reply within two working days.</p>
          </div>
          <Link href="/contact" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Get in touch</Link>
        </div>
      </section>
    </>
  );
}
