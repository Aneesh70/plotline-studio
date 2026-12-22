// Phase 9 quality pass: accessibility (axe, WCAG 2 A and AA), keyboard use, picture alt text, and speed.
// Run:  npm run build && npm run e2e:quality     (starts the app on port 3070)
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const BASE = "http://localhost:3070";
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const creds = Object.fromEntries(readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const [, e, p] = l.split("\t"); return [e, p]; }));
let fails = 0;
const check = (name, ok, detail = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`); };

const meeraId = (await svc.from("profiles").select("id").eq("email", "plotline-meera@example.com").single()).data.id;
const order = (await svc.from("orders").select("id").eq("user_id", meeraId).limit(1).single()).data;
const portfolio = (await svc.from("portfolio_projects").select("slug").eq("is_active", true).limit(1).single()).data;
const item = "verandah-3bhk-duplex";

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3070"], { stdio: "ignore", env: { ...process.env, WHATSAPP_NUMBER: "919876543210" } });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) { await new Promise((r) => setTimeout(r, 500)); try { ready = (await fetch(BASE + "/plans")).ok; } catch { /* starting */ } }
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }
const browser = await chromium.launch();
const settle = (p) => p.waitForSelector("[role=status]:has-text('Loading')", { state: "detached", timeout: 8000 }).catch(() => {});

async function login(page, email) {
  await page.goto(BASE + "/login");
  await page.fill("#email", email); await page.fill("#password", creds[email]);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
}
async function audit(page, label, path) {
  const t0 = Date.now();
  await page.goto(BASE + path); await settle(page);
  const ms = Date.now() - t0;
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = r.violations.map((v) => `${v.id} x${v.nodes.length}`);
  check(`Accessibility: ${label} (${path})`, bad.length === 0, bad.join("; "));
  const noAlt = await page.$$eval("img", (imgs) => imgs.filter((i) => !i.hasAttribute("alt")).length);
  check(`Every picture has alt text: ${label}`, noAlt === 0, `${noAlt} missing`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check(`No sideways scroll: ${label}`, !overflow);
  return ms;
}

try {
  const times = {};
  const v = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  for (const [label, p] of [["Home", "/"], ["Plans", "/plans"], ["Plan with tags", "/plans?w=30&l=40&type=residential"], ["Plan page", "/plans/" + item], ["Portfolio", "/portfolio"], ["Portfolio project", "/portfolio/" + portfolio.slug], ["Services", "/services"], ["About", "/about"], ["Contact", "/contact"], ["Estimate", "/estimate?w=30&l=40&floors=2&finish=standard"], ["Compare", `/compare?i=${item}`], ["Login", "/login"], ["Sign up", "/signup"], ["Not found", "/nope"]]) {
    times[label] = await audit(v, label, p);
  }
  const m = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await login(m, "plotline-meera@example.com");
  for (const [label, p] of [["Orders", "/orders"], ["Order detail", "/orders/" + order.id], ["Profile", "/profile"], ["Cart", "/cart"], ["Forbidden (admin as client)", "/admin"]]) await audit(m, label, p);
  const a = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await login(a, "plotline-admin@example.com");
  for (const [label, p] of [["Admin home", "/admin"], ["Admin items", "/admin/items"], ["Admin new item", "/admin/items/new"], ["Admin orders", "/admin/orders"], ["Admin messages", "/admin/messages"], ["Admin lists", "/admin/lists"], ["Admin portfolio", "/admin/portfolio"]]) await audit(a, label, p);

  // Phone width: no sideways scroll on the main pages
  const ph = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  let wide = [];
  for (const p of ["/", "/plans", "/plans/" + item, "/portfolio", "/contact", "/estimate", "/login"]) {
    await ph.goto(BASE + p); await settle(ph);
    if (await ph.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) wide.push(p);
  }
  check("360 px wide: no sideways scroll on the main pages", wide.length === 0, wide.join(","));

  // Keyboard: Tab reaches the skip link or nav, and a focus ring is visible on the first stops
  const k = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await k.goto(BASE + "/"); await settle(k);
  const stops = [];
  for (let i = 0; i < 6; i++) { await k.keyboard.press("Tab"); stops.push(await k.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, text: (e.textContent || "").trim().slice(0, 20), ring: s.outlineStyle !== "none" || s.boxShadow !== "none" }; })); }
  check("Keyboard: Tab moves through links and buttons", stops.every((s) => s.tag === "A" || s.tag === "BUTTON"), stops.map((s) => s.text).join(" | "));
  check("Keyboard: the focused item shows a visible focus style", stops.every((s) => s.ring));
  // Estimate form can be completed and sent with the keyboard alone
  await k.goto(BASE + "/estimate"); await settle(k);
  await k.focus("#w"); await k.keyboard.type("30"); await k.keyboard.press("Tab"); await k.keyboard.type("40"); await k.keyboard.press("Enter");
  await k.waitForSelector("#estimate-range", { timeout: 8000 }).then(() => check("Keyboard: the estimate form works without a mouse", true), () => check("Keyboard: the estimate form works without a mouse", false));

  // Speed: pages served by the production build
  console.log("\nLoad times (production build, local):", Object.entries(times).map(([k2, ms]) => `${k2} ${ms} ms`).join(", "));
  check("Every public page is ready in under 3 seconds (local)", Object.values(times).every((ms) => ms < 3000), `slowest ${Math.max(...Object.values(times))} ms`);
  const p2 = await (await browser.newContext()).newPage();
  const sizes = [];
  p2.on("response", async (r) => { try { const b = await r.body(); sizes.push({ url: r.url(), type: r.headers()["content-type"] ?? "", bytes: b.length }); } catch { /* redirects */ } });
  for (const p of ["/", "/plans", "/plans/" + item, "/portfolio"]) { sizes.length = 0; await p2.goto(BASE + p, { waitUntil: "networkidle" }); const total = sizes.reduce((s, x) => s + x.bytes, 0); const bigImg = sizes.filter((x) => x.type.startsWith("image/") && x.bytes > 300_000);
    check(`Page weight: ${p} under 1.5 MB, no picture over 300 KB`, total < 1_500_000 && bigImg.length === 0, `${Math.round(total / 1024)} KB, ${sizes.length} files${bigImg.length ? ", big: " + bigImg.map((x) => Math.round(x.bytes / 1024) + "KB").join(",") : ""}`); }
} finally {
  await browser.close();
  server.kill();
}
console.log(`\n${fails ? fails + " failed" : "All checks passed"}`);
process.exit(fails ? 1 : 0);
