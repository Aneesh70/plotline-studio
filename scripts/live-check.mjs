// Phase 10 live check. Runs the main flows against the deployed site, then removes its own order and
// restores the slot count. Run:  npm run live:check            (default https://space-designers.vercel.app)
//                                LIVE_URL=https://... npm run live:check
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const BASE = (process.env.LIVE_URL ?? "https://space-designers.vercel.app").replace(/\/$/, "");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const creds = Object.fromEntries(readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const [, e, p] = l.split("\t"); return [e, p]; }));
let fails = 0;
const check = (n, ok, d = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${n}${d ? "  (" + d + ")" : ""}`); };

const SLUG = "design-brief-workshop";
const sana = (await svc.from("profiles").select("id").eq("email", "plotline-sana@example.com").single()).data.id;
const slotsNow = async () => (await svc.from("items").select("slots_available").eq("slug", SLUG).single()).data.slots_available;
const before = await slotsNow();
const ordersBefore = new Set((await svc.from("orders").select("id").eq("user_id", sana)).data.map((o) => o.id));

const browser = await chromium.launch();
const newPage = async (w = 1280) => { const p = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage(); p.setDefaultTimeout(30000); return p; };
const login = async (p, email) => {
  await p.goto(BASE + "/login"); await p.fill("#email", email); await p.fill("#password", creds[email]); await p.click("button[type=submit]");
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
};
try {
  // Visitor, in a fresh private context
  const v = await newPage();
  for (const path of ["/", "/plans", "/portfolio", "/services", "/about", "/contact", "/estimate", `/plans/${SLUG}`]) {
    const r = await v.goto(BASE + path); check(`Visitor: ${path} loads`, r.status() === 200, String(r.status()));
  }
  check("Visitor: the plans list shows items from the database", (await v.goto(BASE + "/plans") && (await v.locator("a[href^='/plans/']").count())) > 5);
  for (const path of ["/cart", "/orders", "/admin"]) {
    await v.goto(BASE + path); check(`Visitor: ${path} sends them to log in`, /\/login/.test(v.url()), v.url().replace(BASE, ""));
  }
  const nf = await v.goto(BASE + "/no-such-page"); check("Visitor: unknown page gives a real 404", nf.status() === 404);

  // Client: filter, AI checker, book, history
  const c = await newPage();
  await login(c, "plotline-sana@example.com");
  await c.goto(BASE + "/plans?w=30&l=40&type=residential");
  const tags = await c.locator("text=Suits your plot").count();
  check("Client: the plot filter shows 'Suits your plot' tags", tags > 0, `${tags} tags`);
  await c.goto(BASE + "/plans/verandah-3bhk-duplex");
  await c.fill("#question", "Will this work on a 30x40 plot?"); await c.click("button:has-text('Check')");
  await c.locator("#checker-result >> *").first().waitFor();
  const ans = (await c.locator("#checker-result").textContent()).replace(/\s+/g, " ");
  check("Client: the checker answers Yes for a 30x40 plot", ans.startsWith("Yes"), ans.slice(0, 120));
  check("Client: the live site used the AI (labelled)", /AI/i.test(ans), /AI/i.test(ans) ? "labelled as an AI answer" : "no AI label: key missing or call failed");

  await c.goto(BASE + `/plans/${SLUG}`); await c.click("button:has-text('Add to cart')"); await c.waitForURL(/\/cart/);
  await c.goto(BASE + "/checkout");
  await c.fill("#full_name", "Sana Shaikh"); await c.fill("#phone", "9876543210"); await c.fill("#city", "Mumbai");
  await c.fill("#card_name", "Sana Shaikh"); await c.fill("#card_number", "4242 4242 4242 4242"); await c.fill("#card_expiry", "08/30"); await c.fill("#card_cvv", "737");
  await c.click("button:has-text('Pay')");
  await c.waitForURL(/\/orders\/[0-9a-f-]{36}\?placed=1/);
  check("Client: paying with the test card confirms the booking", (await c.textContent("body")).includes("Your booking is confirmed"));
  check("Client: the booking took one slot", (await slotsNow()) === before - 1, `${before} -> ${await slotsNow()}`);
  await c.goto(BASE + "/orders");
  check("Client: the order shows in history", (await c.locator("a[href^='/orders/']").count()) > ordersBefore.size);

  // Admin and client against /admin
  const r403 = await c.goto(BASE + "/admin"); check("Client opening /admin gets 403", r403.status() === 403, String(r403.status()));
  const a = await newPage();
  await login(a, "plotline-admin@example.com");
  const ra = await a.goto(BASE + "/admin"); check("Admin: /admin opens", ra.status() === 200);
  for (const p of ["/admin/items", "/admin/orders", "/admin/messages", "/admin/portfolio", "/admin/lists"]) {
    const r = await a.goto(BASE + p); check(`Admin: ${p} opens`, r.status() === 200);
  }
  await a.goto(BASE + "/admin/orders");
  check("Admin: the new booking shows in the orders list", (await a.textContent("body")).includes("Sana"));
} catch (e) {
  fails++; console.log("FAIL  The run stopped early:", e.message.split("\n")[0]);
} finally {
  const mine = (await svc.from("orders").select("id").eq("user_id", sana)).data.filter((o) => !ordersBefore.has(o.id));
  for (const o of mine) { await svc.from("order_items").delete().eq("order_id", o.id); await svc.from("orders").delete().eq("id", o.id); }
  await svc.from("cart_items").delete().eq("user_id", sana);
  await svc.from("items").update({ slots_available: before }).eq("slug", SLUG);
  console.log(`cleanup: ${mine.length} test order(s) removed, slots restored to ${await slotsNow()}`);
  await browser.close();
}
console.log(fails ? `\n${fails} FAILED` : "\nAll live checks passed");
process.exit(fails ? 1 : 0);
