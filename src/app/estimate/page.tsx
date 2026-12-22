import type { Metadata } from "next";
import Link from "next/link";
import { activeProject, getMyProjects } from "@/lib/data/projects";
import { ESTIMATE, FINISHES, estimate, parseEstimate } from "@/lib/estimate";
import { rupees, rupeesShort } from "@/lib/format";
import { parsePlotSize } from "@/lib/plot-size";

export const metadata: Metadata = {
  title: "Cost estimator",
  description: "A planning range for building on your plot, from plot size, floors and finish level.",
};

const field = "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function EstimatePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const raw = { w: one(sp.w), l: one(sp.l), floors: one(sp.floors), finish: one(sp.finish) };
  const submitted = Object.values(raw).some((v) => v !== undefined);
  const parsed = parseEstimate(raw);

  // With nothing typed yet, start from the client's saved project, if they have one.
  const project = submitted ? null : activeProject(await getMyProjects());
  const plot = project ? parsePlotSize(project.plot_sizes.label) : null;
  const val = (k: "w" | "l" | "floors" | "finish", fallback: string) => raw[k] ?? fallback;
  const result = parsed.ok ? estimate(parsed.input) : null;
  const errors = submitted && !parsed.ok ? parsed.errors : {};

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">COST ESTIMATOR</p>
      <h1 className="mb-2 mt-3 text-4xl font-semibold">What might it cost to build?</h1>
      <p className="mb-8 max-w-2xl text-muted-foreground">Tell us your plot, how many floors, and the finish you have in mind. You get a planning range in seconds.</p>

      <form method="get" action="/estimate" className="grid gap-4 sm:grid-cols-2" noValidate>
        <div>
          <label htmlFor="w" className="mb-1 block text-sm font-semibold">Plot width (ft)</label>
          <input id="w" name="w" inputMode="numeric" defaultValue={val("w", plot ? String(plot.width) : "")} className={`${field} font-mono`} aria-invalid={!!errors.w} aria-describedby="w-error" />
          {errors.w && <p id="w-error" role="alert" className="mt-1 text-sm text-destructive">{errors.w}</p>}
        </div>
        <div>
          <label htmlFor="l" className="mb-1 block text-sm font-semibold">Plot length (ft)</label>
          <input id="l" name="l" inputMode="numeric" defaultValue={val("l", plot ? String(plot.length) : "")} className={`${field} font-mono`} aria-invalid={!!errors.l} aria-describedby="l-error" />
          {errors.l && <p id="l-error" role="alert" className="mt-1 text-sm text-destructive">{errors.l}</p>}
        </div>
        <div>
          <label htmlFor="floors" className="mb-1 block text-sm font-semibold">Floors</label>
          <input id="floors" name="floors" inputMode="numeric" defaultValue={val("floors", project ? String(project.floors) : "2")} className={field} aria-invalid={!!errors.floors} aria-describedby="floors-error" />
          {errors.floors && <p id="floors-error" role="alert" className="mt-1 text-sm text-destructive">{errors.floors}</p>}
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Finish level</legend>
          <div className="flex flex-col gap-1.5">
            {FINISHES.map((f) => (
              <label key={f.value} className="flex items-start gap-2 text-[15px]">
                <input type="radio" name="finish" value={f.value} defaultChecked={val("finish", "standard") === f.value} className="mt-1" />
                <span><span className="font-semibold">{f.label}</span> <span className="text-muted-foreground">· {rupees(ESTIMATE.ratePerSqft[f.value])} per sq ft. {f.blurb}</span></span>
              </label>
            ))}
          </div>
          {errors.finish && <p role="alert" className="mt-1 text-sm text-destructive">{errors.finish}</p>}
        </fieldset>
        <div className="sm:col-span-2">
          <button type="submit" className="h-12 rounded-md bg-cta px-8 text-lg font-semibold text-cta-foreground hover:opacity-90">Estimate</button>
          {project && <p className="mt-2 text-sm text-muted-foreground">Started from your saved project, {project.name} ({project.plot_sizes.label}, {project.floors} {project.floors === 1 ? "floor" : "floors"}).</p>}
        </div>
      </form>

      {result && parsed.ok && (
        <section aria-labelledby="result-heading" className="mt-10 rounded-lg border border-border bg-card p-6">
          <h2 id="result-heading" className="text-sm font-semibold text-muted-foreground">Planning range for a {parsed.input.width}x{parsed.input.length} ft plot, {parsed.input.floors} {parsed.input.floors === 1 ? "floor" : "floors"}, {parsed.input.finish} finish</h2>
          <p id="estimate-range" className="mt-2 font-heading text-4xl font-semibold">{rupeesShort(result.low)} to {rupeesShort(result.high)}</p>
          <p className="mt-1 text-muted-foreground">Middle figure about {rupeesShort(result.mid)}.</p>
          <dl className="mt-5 grid gap-3 text-[15px] sm:grid-cols-3">
            <div><dt className="text-muted-foreground">Plot area</dt><dd className="font-mono">{result.plotArea.toLocaleString("en-IN")} sq ft</dd></div>
            <div><dt className="text-muted-foreground">Built-up area</dt><dd className="font-mono">{result.builtUp.toLocaleString("en-IN")} sq ft</dd></div>
            <div><dt className="text-muted-foreground">Rate used</dt><dd className="font-mono">{rupees(result.rate)} per sq ft</dd></div>
          </dl>
          <p className="mt-5 text-sm text-muted-foreground">
            How we work it out: plot area x {Math.round(ESTIMATE.groundCoverage * 100)}% (what a building covers after setbacks) x floors gives the built-up area.
            That is multiplied by the rate for your finish, then shown as {Math.round(ESTIMATE.low * 100)}% to {Math.round(ESTIMATE.high * 100)}% of that figure.
            This covers construction only. It is a planning range, not a quote: soil, site access, structure and fittings change the real cost.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href="/plans?category=consultation" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Book a consultation to firm this up</Link>
            <Link href={`/plans?plot=${Math.min(parsed.input.width, parsed.input.length)}x${Math.max(parsed.input.width, parsed.input.length)}&type=residential&fit=1`} className="font-semibold underline">See plans for this plot</Link>
          </div>
        </section>
      )}
    </div>
  );
}
