import type { Metadata } from "next";
import Link from "next/link";
import { ItemCard } from "@/components/item-card";
import { getFitSource } from "@/lib/data/fit-context";
import { getPlotSizes, getProjectTypes } from "@/lib/data/catalog";
import { fitsFirst, getCategories, listPlans } from "@/lib/data/plans";
import { parsePlanFilters } from "@/lib/plan-params";
import { suitsProject } from "@/lib/suit";

export const metadata: Metadata = {
  title: "Plans and packages",
  description: "Browse house plans, interiors, landscape packages and consultations, and see which ones suit your plot.",
};

const input = "h-10 w-full rounded-md border border-border bg-background px-3 text-[15px] text-foreground focus-visible:outline-2 focus-visible:outline-ring";
const label = "mb-1 block text-[13px] font-semibold";

export default async function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = parsePlanFilters(await searchParams);
  const [categories, plots, types] = await Promise.all([getCategories(), getPlotSizes(), getProjectTypes()]);
  const source = await getFitSource(f, plots.map((p) => p.label), types.map((t) => t.slug));
  const ctx = source?.ctx ?? null;

  const found = await listPlans(f);
  const fits = (i: (typeof found)[number]) => (ctx ? suitsProject(i.suits, ctx) : false);
  const shown = f.fit && ctx ? found.filter(fits) : f.sort === "recommended" ? fitsFirst(found, ctx) : found;
  const needsProject = f.fit && !ctx;
  const filtered = !!(f.q || f.category || f.min !== undefined || f.max !== undefined || f.beds !== undefined);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-semibold sm:text-5xl">Plans and packages</h1>

      {source ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-foreground px-5 py-3.5 text-background">
          <p className="text-[15px]">
            <span className="font-semibold">{source.kind === "saved" ? "Your project" : "Checking for"}</span>{" "}
            <span className="font-mono">{source.label}</span>
          </p>
          <Link href="/profile" className="text-sm font-semibold underline">
            {source.kind === "saved" ? "Edit project" : "Save as my project"}
          </Link>
        </div>
      ) : (
        <form action="/plans" method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
          <p className="w-full text-[15px] font-semibold">
            {needsProject ? "Tell us your plot to filter by what fits." : "See what suits your plot."}{" "}
            <span className="font-normal text-muted-foreground">
              Or <Link href="/login?next=/profile" className="underline">log in</Link> to use your saved project.
            </span>
          </p>
          <div className="min-w-32 flex-1">
            <label htmlFor="plot" className={label}>Plot size (ft)</label>
            <select id="plot" name="plot" defaultValue="30x40" className={`${input} font-mono`}>
              {plots.map((p) => <option key={p.id} value={p.label}>{p.label}</option>)}
            </select>
          </div>
          <div className="min-w-32 flex-1">
            <label htmlFor="ptype" className={label}>Project</label>
            <select id="ptype" name="type" defaultValue="residential" className={input}>
              {types.map((t) => <option key={t.id} value={t.slug}>{t.label}</option>)}
            </select>
          </div>
          <input type="hidden" name="fit" value="1" />
          <button type="submit" className="h-10 flex-1 rounded-md bg-cta px-5 font-semibold text-cta-foreground hover:opacity-90">Show what fits</button>
        </form>
      )}

      <div className="mt-8 flex flex-wrap items-start gap-8">
        <form action="/plans" method="get" className="flex w-full min-w-0 flex-col gap-5 rounded-lg border border-border bg-card p-5 md:w-72">
          {f.plot && <input type="hidden" name="plot" value={f.plot} />}
          {f.type && <input type="hidden" name="type" value={f.type} />}
          <div>
            <label htmlFor="q" className={label}>Search by name</label>
            <input id="q" name="q" type="search" defaultValue={f.q} maxLength={80} className={input} placeholder="e.g. villa" />
          </div>
          {ctx && (
            <div className="flex items-start gap-2.5 rounded-md bg-tag p-3">
              <input id="fit" name="fit" type="checkbox" value="1" defaultChecked={f.fit} className="mt-0.5 h-5 w-5 accent-[#B5552F]" />
              <label htmlFor="fit" className="text-[15px] font-semibold text-tag-foreground">Show only what suits my plot</label>
            </div>
          )}
          <div>
            <label htmlFor="category" className={label}>Category</label>
            <select id="category" name="category" defaultValue={f.category ?? ""} className={input}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
            </select>
          </div>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className={label}>Price (Rs)</legend>
            <div>
              <label htmlFor="min" className="sr-only">Minimum price</label>
              <input id="min" name="min" type="number" min={0} step={1000} inputMode="numeric" defaultValue={f.min} placeholder="Min" className={input} />
            </div>
            <div>
              <label htmlFor="max" className="sr-only">Maximum price</label>
              <input id="max" name="max" type="number" min={0} step={1000} inputMode="numeric" defaultValue={f.max} placeholder="Max" className={input} />
            </div>
          </fieldset>
          <div>
            <label htmlFor="beds" className={label}>Bedrooms</label>
            <select id="beds" name="beds" defaultValue={f.beds?.toString() ?? ""} className={input}>
              <option value="">Any</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} BHK</option>)}
              <option value="5">5 BHK or more</option>
            </select>
          </div>
          <div>
            <label htmlFor="sort" className={label}>Sort by</label>
            <select id="sort" name="sort" defaultValue={f.sort} className={input}>
              <option value="recommended">{ctx ? "Best fit first" : "Newest"}</option>
              <option value="price_asc">Price, low to high</option>
              <option value="price_desc">Price, high to low</option>
              <option value="name">Name, A to Z</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="h-10 flex-1 rounded-md bg-primary px-4 font-semibold text-primary-foreground hover:opacity-90">Apply</button>
            <Link href={f.plot && f.type ? `/plans?plot=${f.plot}&type=${f.type}` : "/plans"} className="text-sm font-semibold underline">Clear</Link>
          </div>
        </form>

        <div className="min-w-0 flex-[3_1_32rem]">
          <p className="mb-4 text-[15px] text-muted-foreground" aria-live="polite">
            {shown.length === 0
              ? "No items found."
              : `Showing ${shown.length} ${shown.length === 1 ? "item" : "items"}${f.fit && ctx ? " that suit your plot" : ""}${
                  ctx && !f.fit ? ` · ${shown.filter(fits).length} suit your plot` : ""}`}
          </p>
          {shown.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-card p-8">
              <h2 className="font-heading text-2xl font-semibold">Nothing matches yet</h2>
              <p className="mt-2 max-w-md text-muted-foreground">
                {f.fit && ctx
                  ? "We have no ready-made plan for this exact plot and project. An architect can design one for you."
                  : filtered ? "Try removing a filter or searching for something else." : "There are no items to show."}
              </p>
              <div className="mt-5 flex flex-wrap gap-4">
                <Link href="/plans?category=consultation" className="rounded-md bg-cta px-5 py-2.5 font-semibold text-cta-foreground">Book a consultation</Link>
                <Link href={f.plot && f.type ? `/plans?plot=${f.plot}&type=${f.type}` : "/plans"} className="py-2.5 font-semibold underline">Clear filters</Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((item) => <ItemCard key={item.id} item={item} suits={fits(item)} saving={item.saving} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
