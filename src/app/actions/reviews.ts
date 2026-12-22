"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import * as z from "zod";
import { MIN_REVIEWS_FOR_SUMMARY, summariseReviews } from "@/lib/ai/review-summary";
import { requireUser } from "@/lib/auth/dal";
import { hasBooked } from "@/lib/data/reviews";
import { rateLimited } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ReviewState = { ok?: boolean; message?: string; errors?: Record<string, string[] | undefined>; values?: { rating: string; body: string } } | undefined;

const ReviewSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  rating: z.coerce.number({ error: "Choose a rating from 1 to 5." }).int({ error: "Choose a rating from 1 to 5." }).min(1, { error: "Choose a rating from 1 to 5." }).max(5, { error: "Choose a rating from 1 to 5." }),
  body: z.string().trim().min(5, { error: "Write at least a few words." }).max(1000, { error: "Keep it under 1000 characters." }),
});

/** REV-1, REV-5. One review per client per item, and only after booking it. */
export async function saveReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const get = (k: string) => (typeof formData.get(k) === "string" ? String(formData.get(k)).slice(0, 1100) : "");
  const values = { rating: get("rating"), body: get("body") };
  const parsed = ReviewSchema.safeParse({ slug: get("slug"), ...values });
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (errors[String(i.path[0])] ??= []).push(i.message);
    return { errors, values };
  }
  const { slug, rating, body } = parsed.data;
  const user = await requireUser(`/plans/${slug}`);
  if (rateLimited(`review:${user.id}`, 10)) return { message: "You have saved several reviews in a short time. Please try again in a few minutes.", values };

  const supabase = await createClient();
  const { data: item } = await supabase.from("items").select("id, name").eq("slug", slug).eq("is_active", true).maybeSingle();
  if (!item) return { message: "We could not find that item.", values };
  if (!(await hasBooked(user.id, item.id))) return { message: "Only clients who have booked this can review it.", values };

  const { data: mine } = await supabase.from("reviews").select("id").eq("item_id", item.id).eq("user_id", user.id).maybeSingle();
  const { error } = mine
    ? await supabase.from("reviews").update({ rating, body }).eq("id", mine.id).eq("user_id", user.id)
    : await supabase.from("reviews").insert({ item_id: item.id, user_id: user.id, rating, body });
  // Row level security rejects a non-booker here even if the check above were skipped.
  if (error) return { message: "We could not save your review. Please try again.", values };

  // The AI summary can take many seconds, so it is written after the response. Until it is ready the page
  // hides any out-of-date summary and shows the rating and reviews (the fallback).
  after(() => refreshSummary(item.id, item.name));
  revalidatePath(`/plans/${slug}`);
  return { ok: true, values };
}

/**
 * REV-3, REV-4. Runs after a review was saved by a verified booker. Writes with the service-role
 * client because clients cannot write review_summaries. If the AI call fails the old summary stays,
 * but the page hides it because its review count no longer matches (fallback to rating + reviews).
 */
async function refreshSummary(itemId: string, itemName: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("reviews").select("rating, body").eq("item_id", itemId).order("created_at", { ascending: false });
  const reviews = data ?? [];
  if (reviews.length < MIN_REVIEWS_FOR_SUMMARY) {
    await admin.from("review_summaries").delete().eq("item_id", itemId);
    return;
  }
  const s = await summariseReviews(itemName, reviews);
  if (!s) return;
  await admin.from("review_summaries").upsert({
    item_id: itemId, summary_text: s.summary, tags: s.tags, review_count_at_generation: reviews.length, generated_at: new Date().toISOString(),
  });
}
