import Link from "next/link";
import { ReviewForm } from "@/components/review-form";
import type { CurrentUser } from "@/lib/auth/dal";
import type { ReviewData } from "@/lib/data/reviews";

export const Stars = ({ value }: { value: number }) => (
  <span aria-label={`${value.toFixed(1)} out of 5`} role="img" className="tracking-wider text-cta">
    {"★".repeat(Math.round(value))}<span className="text-border">{"★".repeat(5 - Math.round(value))}</span>
  </span>
);

export function RatingLine({ data }: { data: ReviewData }) {
  if (!data.count || data.average === null) return <p className="text-[15px] text-muted-foreground">No reviews yet</p>;
  return (
    <a href="#reviews" className="flex items-center gap-2 text-[15px]">
      <Stars value={data.average} /> <span className="font-semibold">{data.average.toFixed(1)}</span>
      <span className="text-muted-foreground">({data.count} {data.count === 1 ? "review" : "reviews"})</span>
    </a>
  );
}

/** Reviews, the "Clients say" summary and the review form. The form only appears for clients who booked the item. */
export function ReviewsSection({ slug, data, user, booked }: { slug: string; data: ReviewData; user: CurrentUser | null; booked: boolean }) {
  const mine = user ? data.reviews.find((r) => r.user_id === user.id) : undefined;
  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-12 max-w-3xl">
      <h2 id="reviews-heading" className="mb-2 text-3xl font-semibold">Reviews</h2>
      <RatingLine data={data} />

      {data.summary && (
        <div className="mt-4 rounded-lg border border-border bg-card p-4">
          <h3 className="text-[15px] font-semibold">Clients say</h3>
          <p className="mt-1 text-[15px]">{data.summary.text}</p>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Themes from reviews">
            {data.summary.tags.map((t) => <li key={t} className="rounded-full bg-tag px-3 py-0.5 text-sm font-semibold text-tag-foreground">{t}</li>)}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">AI-generated from client reviews</p>
        </div>
      )}

      {data.reviews.length > 0 && (
        <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
          {data.reviews.map((r) => (
            <li key={r.id} className="p-4">
              <p className="flex flex-wrap items-center gap-x-3 text-sm"><Stars value={r.rating} /> <span className="font-semibold">{r.reviewer}</span>
                <span className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString("en-IN")}</span></p>
              {/* Plain text: React escapes it, so nothing a client typed can run. */}
              <p className="mt-1 whitespace-pre-wrap text-[15px]">{r.body}</p>
            </li>
          ))}
        </ul>
      )}

      {user && booked ? (
        <ReviewForm slug={slug} existing={mine ? { rating: mine.rating, body: mine.body } : undefined} />
      ) : user ? (
        <p className="mt-4 text-[15px] text-muted-foreground">Clients who have booked this can leave a review.</p>
      ) : (
        <p className="mt-4 text-[15px] text-muted-foreground"><Link href={`/login?next=/plans/${slug}`} className="font-semibold underline">Log in</Link> to review this if you have booked it.</p>
      )}
    </section>
  );
}
