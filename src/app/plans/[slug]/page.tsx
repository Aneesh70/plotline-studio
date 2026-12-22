import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addToCart } from "@/app/actions/cart";
import { RatingLine, ReviewsSection } from "@/components/reviews-section";
import { SuitabilityChecker } from "@/components/suitability-checker";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { getCurrentUser } from "@/lib/auth/dal";
import { getCart } from "@/lib/data/cart";
import { getReviewData, hasBooked } from "@/lib/data/reviews";
import { getPlotSizes, getProjectTypes } from "@/lib/data/catalog";
import { getFitSource } from "@/lib/data/fit-context";
import { getBundleParts, getPlan } from "@/lib/data/plans";
import { rupees, sqft } from "@/lib/format";
import { parsePlanFilters } from "@/lib/plan-params";
import { suitsProject } from "@/lib/suit";

// Saving a review writes the AI summary after the response; give that room to finish.
export const maxDuration = 60;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getPlan((await params).slug);
  return item ? { title: item.name, description: item.description } : { title: "Not found" };
}

const KIND = { plan: "House plan", package: "Package", consultation: "Consultation", bundle: "Bundle" } as const;

export default async function PlanPage({ params, searchParams }: Props) {
  const item = await getPlan((await params).slug);
  if (!item) notFound();

  const [plots, types] = await Promise.all([getPlotSizes(), getProjectTypes()]);
  const source = await getFitSource(parsePlanFilters(await searchParams), plots.map((p) => p.label), types.map((t) => t.slug));
  const ctx = source?.ctx ?? null;
  const suits = ctx ? suitsProject(item.suits, ctx) : false;
  const typeLabel = (slug: string) => types.find((t) => t.slug === slug)?.label ?? slug;
  const parts = item.kind === "bundle" ? await getBundleParts(item.id) : [];
  const partsTotal = parts.reduce((s, p) => s + Number(p.price), 0);
  const soldOut = item.slots_available === 0;
  const user = await getCurrentUser();
  const reviewData = await getReviewData(item.id);
  const booked = user ? await hasBooked(user.id, item.id) : false;
  const inCart = user ? (await getCart()).lines.some((l) => l.item.id === item.id) : false;
  const specs = [
    ["Built-up area", sqft(item.area_sqft)],
    ["Bedrooms", item.bedrooms ? `${item.bedrooms} BHK` : null],
    ["Floors", item.floors ? String(item.floors) : null],
  ].filter((s): s is [string, string] => !!s[1]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="mb-6 text-sm text-muted-foreground">
        <Link href="/plans" className="underline">Plans</Link> / <Link href={`/plans?category=${item.categories.slug}`} className="underline">{item.categories.label}</Link> / {item.name}
      </p>

      <div className="flex flex-wrap items-start gap-10">
        <div className="min-w-0 flex-[1_1_26rem]">
          <Image src={item.image_url ?? ""} alt={`${item.name}, illustration`} width={720} height={440} unoptimized priority className="h-auto w-full rounded-lg border border-border" />
        </div>

        <div className="flex min-w-0 flex-[1_1_24rem] flex-col gap-5">
          {suits && (
            <span className="self-start rounded-full bg-tag px-3 py-1 text-sm font-semibold text-tag-foreground">✓ Suits your plot</span>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{KIND[item.kind]} · {item.categories.label}</p>
            <h1 className="mt-1 text-4xl font-semibold leading-tight">{item.name}</h1>
          </div>
          <p className="max-w-xl text-lg text-muted-foreground">{item.description}</p>

          {specs.length > 0 && (
            <dl className="grid grid-cols-3 gap-3">
              {specs.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border bg-card p-3">
                  <dt className="text-[13px] text-muted-foreground">{k}</dt>
                  <dd className="font-mono text-lg">{v}</dd>
                </div>
              ))}
            </dl>
          )}

          <section aria-labelledby="suits-heading">
            <h2 id="suits-heading" className="mb-2 text-[13px] font-semibold">Designed for these plots and projects</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {item.suits.plots.map((p) => (
                <li key={p} className={`rounded-md px-3 py-1 font-mono ${ctx?.plot === p ? "bg-foreground text-background" : "border border-border"}`}>{p}</li>
              ))}
              {item.suits.types.map((t) => (
                <li key={t} className={`rounded-md px-3 py-1 ${ctx?.type === t ? "bg-foreground text-background" : "border border-border"}`}>{typeLabel(t)}</li>
              ))}
            </ul>
            {ctx && !suits && (
              <p className="mt-3 rounded-md bg-muted p-3 text-[15px]">
                This is not drawn for your plot ({source?.label}). <Link href={`/plans?plot=${ctx.plot}&type=${ctx.type}&fit=1`} className="font-semibold underline">See what does fit</Link>, or{" "}
                <Link href="/plans?category=consultation" className="font-semibold underline">book a consultation</Link> for a custom design.
              </p>
            )}
            {!ctx && (
              <p className="mt-3 text-[15px] text-muted-foreground">
                <Link href="/login?next=/profile" className="font-semibold underline">Log in and save your project</Link> to see whether this suits your plot.
              </p>
            )}
          </section>

          {item.suits.plots.length > 0 && <SuitabilityChecker slug={item.slug} />}

          {parts.length > 0 && (
            <section aria-labelledby="parts-heading">
              <h2 id="parts-heading" className="mb-2 text-[13px] font-semibold">Included in this bundle</h2>
              <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                {parts.map((p) => (
                  <li key={p.slug} className="flex justify-between gap-3 px-4 py-2.5 text-[15px]">
                    <Link href={`/plans/${p.slug}`} className="underline">{p.name}</Link>
                    <span className="text-muted-foreground">{rupees(p.price)}</span>
                  </li>
                ))}
              </ul>
              {partsTotal > Number(item.price) && (
                <p className="mt-2 text-[15px] font-semibold text-tag-foreground">You save {rupees(partsTotal - Number(item.price))} compared with buying each separately.</p>
              )}
            </section>
          )}

          <RatingLine data={reviewData} />
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="font-heading text-3xl font-semibold">{rupees(item.price)}</p>
            <p className={`text-[15px] ${soldOut ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
              {soldOut ? "Fully booked" : `${item.slots_available} ${item.slots_available === 1 ? "slot" : "slots"} left`}
            </p>
          </div>
          {soldOut ? (
            <p className="rounded-md border border-border p-3 text-[15px]">This one is fully booked. <Link href="/contact" className="font-semibold underline">Ask us about the next opening</Link>.</p>
          ) : inCart ? (
            <Link href="/cart" className="inline-block w-fit rounded-md border border-foreground px-6 py-3 font-semibold hover:bg-foreground hover:text-background">In your cart. View cart</Link>
          ) : (
            <form action={addToCart}>
              <input type="hidden" name="slug" value={item.slug} />
              <button type="submit" className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">{user ? "Add to cart" : "Log in to book"}</button>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <WhatsAppButton message={`Hello Plotline Studio, I am interested in "${item.name}" (${item.slug}). Could you tell me more?`} />
            <a href={`/plans/${item.slug}/brochure`} className="text-[15px] font-semibold underline">Download brochure (PDF)</a>
            <Link href={`/compare?i=${item.slug}`} className="text-[15px] font-semibold underline">Compare with other plans</Link>
          </div>
        </div>
      </div>
      <ReviewsSection slug={item.slug} data={reviewData} user={user} booked={booked} />
    </div>
  );
}
