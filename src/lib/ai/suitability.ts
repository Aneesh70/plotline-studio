import "server-only";
import { geminiJson } from "@/lib/gemini";
import { parsePlotSize } from "@/lib/plot-size";

export type SuitabilityResult =
  | { ok: true; answer: "yes" | "no"; reason: string; plot: string; source: "ai" | "rule" }
  | { ok: false; message: string };

/** A size like 35x45 appearing in the reason that is not one we told the model about. */
const SIZE_IN_TEXT = /(\d{1,3})\s*(?:x|×|\*|by)\s*(\d{1,3})/gi;

function sizesIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(SIZE_IN_TEXT)) {
    const a = Number(m[1]); const b = Number(m[2]);
    out.add(a <= b ? `${a}x${b}` : `${b}x${a}`);
  }
  return out;
}

/** The sentence used when there is no model, or its answer was rejected. Built from the facts only. */
export function ruleReason(answer: "yes" | "no", plot: string, itemName: string, suits: string[]): string {
  const area = (s: string) => s.split("x").reduce((a, n) => a * Number(n), 1);
  const list = suits.length ? [...suits].sort((a, b) => area(a) - area(b)).join(", ") : "no listed plot sizes";
  return answer === "yes"
    ? `${itemName} is drawn for ${plot} plots (it suits ${list}).`
    : `${itemName} is not drawn for ${plot} plots. It suits ${list}.`;
}

/**
 * AI-1 to AI-6. Code reads the plot size and decides yes or no from the item's suits list.
 * The model only writes the one-line reason, and its text is thrown away if it names a plot
 * size that was not given to it.
 */
export async function checkSuitability(item: { name: string; plots: string[] }, question: string): Promise<SuitabilityResult> {
  const q = question.trim();
  if (!q || q.length > 120) return { ok: false, message: "Please enter a plot size like 30x40." };
  const plot = parsePlotSize(q);
  if (!plot) return { ok: false, message: "Please enter a plot size like 30x40." };

  const suits = item.plots;
  const answer: "yes" | "no" = suits.includes(plot.label) ? "yes" : "no";
  const allowed = new Set([plot.label, ...suits]);

  const reason = await geminiJson<string>({
    system:
      "You write one short, plain sentence for an architecture firm's website. You are given a verified decision. " +
      "State only whether the client's plot size is on the list of sizes the plan is drawn for. Say the client's size and the listed sizes. " +
      "At most 25 words. Never change the decision. Use only the plot sizes provided. " +
      "Do not explain why, do not mention minimums, requirements, dimensions, prices or any other fact.",
    prompt:
      `Plan: ${item.name}\nPlot sizes this plan is drawn for: ${suits.join(", ") || "none"}\n` +
      `Client's plot: ${plot.label} feet\nVerified decision: ${answer === "yes" ? "it suits this plot" : "it does not suit this plot"}\n` +
      `Write the one-sentence reason.`,
    schema: { type: "OBJECT", properties: { reason: { type: "STRING" } }, required: ["reason"] },
    timeoutMs: 12000,
    validate: (raw) => {
      const r = (raw as { reason?: unknown })?.reason;
      if (typeof r !== "string") return null;
      const s = r.replace(/\s+/g, " ").trim();
      if (s.length < 10 || s.length > 220) return null;
      for (const size of sizesIn(s)) if (!allowed.has(size)) return null; // an invented plot size
      return s;
    },
  });

  return reason
    ? { ok: true, answer, reason, plot: plot.label, source: "ai" }
    : { ok: true, answer, reason: ruleReason(answer, plot.label, item.name, suits), plot: plot.label, source: "rule" };
}
