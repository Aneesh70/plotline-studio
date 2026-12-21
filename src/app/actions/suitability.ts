"use server";

import { headers } from "next/headers";
import * as z from "zod";
import { checkSuitability } from "@/lib/ai/suitability";
import { getCurrentUser } from "@/lib/auth/dal";
import { getPlan } from "@/lib/data/plans";
import { parsePlotSize } from "@/lib/plot-size";
import { rateLimited } from "@/lib/rate-limit";

export type SuitabilityState =
  | { ok: true; answer: "yes" | "no"; reason: string; plot: string; source: "ai" | "rule"; question: string }
  | { ok: false; message: string; question: string }
  | undefined;

const Input = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,80}$/), question: z.string().max(300) });

/** AI-1, AI-5. Open to visitors too, so it is limited per person (or per address for visitors). */
export async function askSuitability(_prev: SuitabilityState, formData: FormData): Promise<SuitabilityState> {
  const p = Input.safeParse({ slug: formData.get("slug"), question: formData.get("question") ?? "" });
  const question = typeof formData.get("question") === "string" ? String(formData.get("question")).slice(0, 300) : "";
  if (!p.success) return { ok: false, message: "Please enter a plot size like 30x40.", question };

  // Input that is not a plot size gets its friendly prompt without using up the person's allowance.
  if (!parsePlotSize(p.data.question) || p.data.question.trim().length > 120) return { ok: false, message: "Please enter a plot size like 30x40.", question };

  const user = await getCurrentUser();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(`suit:${user?.id ?? ip}`, 10)) {
    return { ok: false, message: "That is a lot of questions in a short time. Please try again in a few minutes.", question };
  }

  const item = await getPlan(p.data.slug);
  if (!item) return { ok: false, message: "We could not find that plan.", question };

  const r = await checkSuitability({ name: item.name, plots: item.suits.plots }, p.data.question);
  return r.ok ? { ...r, question } : { ok: false, message: r.message, question };
}
