// One-off check against the REAL Gemini API (uses GEMINI_API_KEY from .env.local).
// Run:  npm run build && npm run smoke:ai
// Asks the suitability checker a few questions and creates one real review summary, then cleans up.
// It prints what the model wrote so a person can judge it. It never prints the key.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

if (!process.env.GEMINI_API_KEY) { console.error("GEMINI_API_KEY is empty in .env.local."); process.exit(1); }
const BASE = "http://localhost:3065";
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const creds = Object.fromEntries(readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const [, e, p] = l.split("\t"); return [e, p]; }));
const results = [];
const check = (n, ok, d = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}${d ? "  (" + d + ")" : ""}`); };

const all = (await svc.from("reviews").select("item_id, user_id")).data;
const by = {};
for (const r of all) (by[r.item_id] ??= []).push(r.user_id);
const itemId = Object.keys(by).find((k) => by[k].length === 2);
const item = (await svc.from("items").select("id, slug, name").eq("id", itemId).single()).data;
const email = ["plotline-sana@example.com", "plotline-meera@example.com", "plotline-rahul@example.com"].find(() => true);
const uid = (await svc.from("profiles").select("id").eq("email", email).single()).data.id;
const keep = new Set((await svc.from("orders").select("id")).data.map((o) => o.id));
const origSummary = (await svc.from("review_summaries").select("*").eq("item_id", item.id).maybeSingle()).data;
async function cleanup() {
  const mine = (await svc.from("orders").select("id").eq("user_id", uid)).data.filter((o) => !keep.has(o.id));
  if (mine.length) await svc.from("orders").delete().in("id", mine.map((o) => o.id));
  await svc.from("reviews").delete().eq("item_id", item.id).eq("user_id", uid);
  await svc.from("review_summaries").delete().eq("item_id", item.id);
  if (origSummary) await svc.from("review_summaries").upsert(origSummary);
}
await cleanup();
const o = (await svc.from("orders").insert({ user_id: uid, total: 1, status: "confirmed", payment_status: "paid", full_name: "Test Person", city: "Pune" }).select("id").single()).data;
await svc.from("order_items").insert({ order_id: o.id, item_id: item.id, item_name: item.name, price_at_purchase: 1, quantity: 1 });

let out = "";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3065"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env } });
server.stdout.on("data", (d) => (out += d)); server.stderr.on("data", (d) => (out += d));
for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 500)); try { if ((await fetch(BASE + "/plans")).ok) break; } catch { /* starting */ } }

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const slug = item.slug;
  const plots = (await svc.from("item_suits_plot").select("plot_sizes(label)").eq("item_id", item.id)).data.map((r) => r.plot_sizes.label);
  const yesPlot = plots[0];
  const questions = [[`Will this work on a ${yesPlot} plot?`, "Yes", yesPlot], ["Does this suit my 25x50 plot?", plots.includes("25x50") ? "Yes" : "No", "25x50"], ["we have 12 by 60", "No", "12x60"]];
  for (const [q, want, plot] of questions) {
    await page.goto(`${BASE}/plans/${slug}`);
    const t0 = Date.now();
    await page.fill("#question", q);
    await page.click("button:has-text('Check')");
    await page.locator("#checker-result >> *").first().waitFor({ timeout: 30000 });
    const text = (await page.locator("#checker-result").textContent()).replace(/\s+/g, " ");
    const ai = text.includes("AI answer");
    const invented = [...text.matchAll(/(\d{1,3})\s*[x×]\s*(\d{1,3})/g)].map((m) => `${m[1]}x${m[2]}`).filter((s) => s !== plot && !plots.includes(s));
    console.log(`   "${q}" -> ${text}  [${Date.now() - t0} ms]`);
    check(`Live checker: ${plot} gets ${want}, decided by code`, text.startsWith(want), ai ? "real model wrote the reason" : "model unavailable; rule-based reason used");
    check(`Live checker: the reason names no plot size it was not given`, invented.length === 0, invented.join(","));
    if (!ai) console.log("   NOTE: the real model did not answer this one, so the fallback was used.");
  }

  // One real review -> third review -> live summary
  await page.goto(BASE + "/login");
  await page.fill("#email", email); await page.fill("#password", creds[email]); await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto(`${BASE}/plans/${slug}`);
  await page.check('input[name=rating][value="5"]');
  await page.fill("#review-body", "Clear drawings and quick replies. The plan suited our plot well.");
  const t1 = Date.now();
  await page.click("button:has-text('Post review')");
  await page.locator("[role=status]:has-text('Your review is saved')").waitFor({ timeout: 60000 });
  console.log(`   review saved in ${Date.now() - t1} ms (the summary is written afterwards)`);
  let has = 0;
  for (let i = 0; i < 30 && !has; i++) {   // the summary is written after the response; allow up to ~60 s
    await new Promise((r) => setTimeout(r, 2000));
    await page.goto(`${BASE}/plans/${slug}`);
    has = await page.locator("text=Clients say").count();
  }
  check("Live summary: a third review produces the 'Clients say' box with the AI label", has === 1 && (await page.textContent("body")).includes("AI-generated from client reviews"), has ? "" : "model unavailable or output rejected; page fell back to reviews only");
  if (has) {
    const box = (await page.locator("div:has(> h3:text-is('Clients say'))").first().innerText()).replace(/\s+/g, " ");
    console.log(`   summary: ${box}`);
  }
  check("The key is not in the server log", !out.includes(process.env.GEMINI_API_KEY));
  if (/\[gemini\]/.test(out)) console.log("   server log lines:", out.split("\n").filter((l) => l.includes("[gemini]")).join(" | "));
} catch (e) {
  results.push(false); console.log("FAIL  unexpected error: " + e.message.split("\n")[0]);
} finally {
  await cleanup(); await browser.close(); server.kill();
  console.log("test order, review and summary removed; originals restored");
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
