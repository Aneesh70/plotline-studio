import type { Metadata } from "next";
import Link from "next/link";
import { getPlan, listPlans } from "@/lib/data/plans";
import { rupees, sqft } from "@/lib/format";
import { parsePlanFilters } from "@/lib/plan-params";

export const metadata: Metadata = {
  title: "Compare plans",
  description: "Put up to three plans and packages side by side.",
};

const MAX = 3;
const KIND = { plan: "House plan", package: "Package", consultation: "Consultation", bundle: "Bundle" } as const;
const field = "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function ComparePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const asked = [sp.i].flat().filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,80}$/.test(s));
  const slugs = [...new Set(asked)].slice(0, MAX);

  const [all, found] = await Promise.all([listPlans(parsePlanFilters({ sort: "name" })), Promise.all(slugs.map((s) => getPlan(s)))]);
  const items = found.filter((i): i is NonNullable<typeof i> => !!i);
  const missing = slugs.length - items.length;
  const typeLabel = (t: string) => t[0].toUpperCase() + t.slice(1);
  const cheapest = items.length > 1 ? Math.min(...items.map((i) => i.price)) : null;

  const rows: [string, (i: (typeof items)[number]) => React.ReactNode][] = [
    ["Type", (i) => KIND[i.kind]],
    ["Price", (i) => <span className={cheapest === i.price ? "font-semibold text-tag-foreground" : ""}>{rupees(i.price)}{cheapest === i.price ? " (lowest)" : ""}</span>],
    ["Built-up area", (i) => sqft(i.area_sqft) ?? "-"],
    ["Bedrooms", (i) => (i.bedrooms ? `${i.bedrooms} BHK` : "-")],
    ["Floors", (i) => i.floors ?? "-"],
    ["Plot sizes (ft)", (i) => <span className="font-mono">{i.suits.plots.join(", ") || "-"}</span>],
    ["Project types", (i) => i.suits.types.map(typeLabel).join(", ") || "-"],
    ["Availability", (i) => (i.slots_available === 0 ? <span className="font-semibold text-destructive">Fully booked</span> : `${i.slots_available} ${i.slots_available === 1 ? "slot" : "slots"} left`)],
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">COMPARE</p>
      <h1 className="mb-2 mt-3 text-4xl font-semibold">Compare plans side by side</h1>
      <p className="mb-6 max-w-2xl text-muted-foreground">Choose two or three. The page address keeps your choice, so you can share it.</p>

      <form method="get" action="/compare" className="mb-8 grid gap-3 sm:grid-cols-[repeat(3,1fr)_auto] sm:items-end">
        {Array.from({ length: MAX }, (_, n) => (
          <div key={n}>
            <label htmlFor={`pick-${n}`} className="mb-1 block text-sm font-semibold">Item {n + 1}</label>
            <select id={`pick-${n}`} name="i" defaultValue={items[n]?.slug ?? ""} className={field}>
              <option value="">{n < 2 ? "Choose..." : "None"}</option>
              {all.map((a) => <option key={a.id} value={a.slug}>{a.name}</option>)}
            </select>
          </div>
        ))}
        <button type="submit" className="h-11 rounded-md bg-primary px-6 font-semibold text-primary-foreground hover:opacity-90">Compare</button>
      </form>

      {missing > 0 && <p role="alert" className="mb-4 text-sm font-semibold text-destructive">{missing === 1 ? "One item was not found" : `${missing} items were not found`} and has been left out.</p>}
      {asked.length > MAX && <p className="mb-4 text-sm text-muted-foreground">We compare up to {MAX} at a time, so only the first {MAX} are shown.</p>}

      {items.length < 2 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-muted-foreground">{items.length === 0 ? "Pick at least two items above to see them side by side." : "Pick one more item to compare."}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[34rem] border-collapse text-left text-[15px]">
            <caption className="sr-only">Comparison of {items.map((i) => i.name).join(", ")}</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="w-36 p-4 text-sm text-muted-foreground"><span className="sr-only">Feature</span></th>
                {items.map((i) => (
                  <th key={i.id} scope="col" className="p-4 align-top">
                    <Link href={`/plans/${i.slug}`} className="font-heading text-xl font-semibold underline-offset-2 hover:underline">{i.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label} className="border-b border-border last:border-0">
                  <th scope="row" className="p-4 text-sm font-semibold text-muted-foreground">{label}</th>
                  {items.map((i) => <td key={i.id} className="p-4">{cell(i)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
