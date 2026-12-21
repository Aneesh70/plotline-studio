import "server-only";
import { createClient } from "@/lib/supabase/server";
import { MIN_REVIEWS_FOR_SUMMARY } from "@/lib/ai/review-summary";

export type Review = { id: string; user_id: string; rating: number; body: string; created_at: string; reviewer: string };

export type ReviewData = {
  reviews: Review[];
  count: number;
  average: number | null;
  /** Shown only when it was written from the current number of reviews. A stale one is hidden. */
  summary: { text: string; tags: string[] } | null;
};

/** REV-2 to REV-4. Reviews come from the item_reviews view, which carries first names only. */
export async function getReviewData(itemId: string): Promise<ReviewData> {
  const supabase = await createClient();
  const [{ data: rows }, { data: sum }] = await Promise.all([
    supabase.from("item_reviews").select("id, user_id, rating, body, created_at, reviewer").eq("item_id", itemId).order("created_at", { ascending: false }),
    supabase.from("review_summaries").select("summary_text, tags, review_count_at_generation").eq("item_id", itemId).maybeSingle(),
  ]);
  const reviews = (rows ?? []) as Review[];
  const count = reviews.length;
  const average = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : null;
  const fresh = sum && count >= MIN_REVIEWS_FOR_SUMMARY && sum.review_count_at_generation === count;
  return { reviews, count, average, summary: fresh ? { text: sum.summary_text, tags: sum.tags } : null };
}

/** True when this user has a paid order containing the item (REV-1). Row level security enforces it again on insert. */
export async function hasBooked(userId: string, itemId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("order_items")
    .select("id, orders!inner(user_id, payment_status)")
    .eq("item_id", itemId)
    .eq("orders.user_id", userId)
    .eq("orders.payment_status", "paid")
    .limit(1);
  return (data ?? []).length > 0;
}
