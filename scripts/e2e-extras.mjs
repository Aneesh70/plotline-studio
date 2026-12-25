// Tests for the own-idea features: cost estimator (X-1), WhatsApp button (X-3), PDF brochure (X-4),
// compare (X-5). The before/after slider (X-2) is covered by e2e-public.mjs.
// Run:  npm run build && npm run e2e:extras
// Starts the app on port 3066 with a WhatsApp number set. Nothing is written to the database.

import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { estimate, parseEstimate } from "../src/lib/estimate.ts";
import { rupeesShort } from "../src/lib/format.ts";
import { whatsappLink } from "../src/lib/whatsapp.ts";

const BASE = "http://localhost:3066";
const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

// Estimator arithmetic, worked out by hand -----------------------------------------------------------------------
// 30x40, 2 floors, standard: 1200 x 0.7 x 2 = 1680 sq ft; x 2300 = 38,64,000; 90% = 34,77,600; 115% = 44,43,600.
let e = estimate({ width: 30, length: 40, floors: 2, finish: "standard" });
check("Estimator: 30x40, 2 floors, standard gives 1,680 sq ft built-up and Rs 34.8 to 44.4 lakh",
  e.plotArea === 1200 && e.builtUp === 1680 && e.rate === 2300 && e.low === 3_480_000 && e.mid === 3_860_000 && e.high === 4_440_000, JSON.stringify(e));
e = estimate({ width: 20, length: 30, floors: 1, finish: "basic" });
check("Estimator: 20x30, 1 floor, basic gives 420 sq ft and Rs 6.8 to 8.7 lakh", e.builtUp === 420 && e.low === 680_000 && e.high === 870_000, JSON.stringify(e));
e = estimate({ width: 60, length: 90, floors: 3, finish: "premium" });
check("Estimator: 60x90, 3 floors, premium gives 11,340 sq ft and Rs 3.27 to 4.17 crore", e.builtUp === 11_340 && e.low === 32_660_000 && e.high === 41_730_000, JSON.stringify(e));
check("Estimator: more floors or a better finish never lowers the figure",
  estimate({ width: 30, length: 40, floors: 3, finish: "standard" }).mid > estimate({ width: 30, length: 40, floors: 2, finish: "standard" }).mid &&
  estimate({ width: 30, length: 40, floors: 2, finish: "premium" }).mid > estimate({ width: 30, length: 40, floors: 2, finish: "standard" }).mid);
check("Lakh and crore formatting", rupeesShort(3_480_000) === "Rs 34.8 lakh" && rupeesShort(36_290_000) === "Rs 3.63 crore" && rupeesShort(760_000) === "Rs 7.6 lakh" && rupeesShort(50_000) === "Rs 50,000");

const bad = (raw) => { const r = parseEstimate(raw); return r.ok ? null : r.errors; };
const good = { w: "30", l: "40", floors: "2", finish: "standard" };
check("Estimator input: good values are accepted, with stray spaces tolerated", parseEstimate(good).ok && parseEstimate({ ...good, w: " 3 0 " }).ok);
check("Estimator input: blank, text, decimals and out-of-range values are rejected with a message each",
  !!bad({ ...good, w: "" })?.w && !!bad({ ...good, w: "abc" })?.w && !!bad({ ...good, l: "30.5" })?.l && !!bad({ ...good, w: "9" })?.w && !!bad({ ...good, l: "501" })?.l &&
  !!bad({ ...good, floors: "0" })?.floors && !!bad({ ...good, floors: "11" })?.floors && !!bad({ ...good, finish: "gold" })?.finish && !!bad({})?.finish);
check("Estimator input: 10 and 500 feet are the allowed edges", parseEstimate({ ...good, w: "10", l: "500" }).ok && !parseEstimate({ ...good, w: "10", l: "501" }).ok);

// WhatsApp link ------------------------------------------------------------------------------------------------------------
const link = whatsappLink('Hello, I want "Verandah 3BHK" & more?', "+91 98765-43210");
check("WhatsApp link: digits only, message encoded", link === "https://wa.me/919876543210?text=Hello%2C%20I%20want%20%22Verandah%203BHK%22%20%26%20more%3F", link);
check("WhatsApp link: no number, or a number that is too short, gives no link", whatsappLink("x", "") === null && whatsappLink("x", undefined) === null && whatsappLink("x", "12345") === null && whatsappLink("x", "abcdefghijkl") === null);

// Browser ----------------------------------------------------------------------------------------------------------------------
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3066"], {
  stdio: "ignore", env: { ...process.env, WHATSAPP_NUMBER: "919876543210" },
});
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/estimate")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
const settle = (page) => page.waitForSelector("[role=status]:has-text('Loading')", { state: "detached", timeout: 8000 }).catch(() => {});
async function newPage(width = 1280) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true })).newPage();
  const goto = page.goto.bind(page);
  page.goto = async (...a) => { const r = await goto(...a); await settle(page); return r; };
  return page;
}
const body = async (p) => (await p.innerText("body")).replace(/\s+/g, " ");

try {
  // Estimator page --------------------------------------------------------------------------------------------------------------
  const v = await newPage();
  await v.goto(BASE + "/estimate");
  check("Estimator page loads with a standard finish and 2 floors preselected", (await v.inputValue("#floors")) === "2" && (await v.isChecked("input[name=finish][value=standard]")));
  check("Estimator page: nothing is shown before the form is sent", (await v.locator("#estimate-range").count()) === 0);
  await v.fill("#w", "30"); await v.fill("#l", "40");
  await v.click("button:has-text('Estimate')");
  await v.locator("#estimate-range").waitFor();
  let b = await body(v);
  check("Estimator page: 30x40, 2 floors, standard shows Rs 34.8 lakh to Rs 44.4 lakh", (await v.locator("#estimate-range").innerText()) === "Rs 34.8 lakh to Rs 44.4 lakh");
  check("...with plot area, built-up area, rate and how it was worked out", b.includes("1,200 sq ft") && b.includes("1,680 sq ft") && b.includes("Rs 2,300 per sq ft") && b.includes("How we work it out") && b.includes("not a quote"));
  check("...and a consultation call to action and a link to plans for the plot",
    (await v.locator("a:has-text('Book a consultation')").getAttribute("href")) === "/plans?category=consultation" &&
    (await v.locator("a:has-text('See plans for this plot')").getAttribute("href")).includes("plot=30x40"));
  await v.screenshot({ path: process.env.E2E_SHOTS ? `${process.env.E2E_SHOTS}/estimate.png` : undefined, fullPage: true }).catch(() => {});
  await v.check("input[name=finish][value=premium]");
  await v.click("button:has-text('Estimate')");
  await v.waitForFunction(() => document.querySelector("#estimate-range")?.textContent?.includes("lakh") && !document.querySelector("#estimate-range").textContent.includes("34.8"));
  check("Choosing premium changes the figure (and keeps the plot typed in)", (await v.locator("#estimate-range").innerText()) === "Rs 48.4 lakh to Rs 61.8 lakh", await v.locator("#estimate-range").innerText());
  check("The address holds the inputs, so it can be shared", v.url().includes("w=30") && v.url().includes("finish=premium"));

  await v.goto(BASE + "/estimate?w=abc&l=5&floors=0&finish=gold");
  const alerts = await v.locator("[role=alert]").allInnerTexts();
  check("Wrong input shows a message for each field and no figure", alerts.length >= 4 && (await v.locator("#estimate-range").count()) === 0, alerts.join(" | "));
  check("...and the typed values stay in the form", (await v.inputValue("#w")) === "abc" && (await v.inputValue("#l")) === "5");
  await v.goto(BASE + "/estimate?w=%3Cscript%3Ewindow.__x=1%3C%2Fscript%3E&l=40&floors=2&finish=standard");
  check("Script text in the address is shown as text and does not run", !(await v.evaluate(() => window.__x)));
  await v.goto(BASE + "/estimate?w=30&w=99&l=40&floors=2&finish=standard");
  check("A repeated field uses the first value", (await v.locator("#estimate-range").innerText()) === "Rs 34.8 lakh to Rs 44.4 lakh");

  const m = await newPage();
  await m.goto(BASE + "/login");
  await m.fill("#email", "plotline-meera@example.com"); await m.fill("#password", creds["plotline-meera@example.com"]);
  await m.click("button[type=submit]");
  await m.waitForURL((u) => !u.pathname.startsWith("/login"));
  await m.goto(BASE + "/estimate");
  check("A logged-in client with a saved project starts from it (30x40)", (await m.inputValue("#w")) === "30" && (await m.inputValue("#l")) === "40" && (await body(m)).includes("Started from your saved project"));

  // Compare -----------------------------------------------------------------------------------------------------------------------
  await v.goto(BASE + "/compare");
  check("Compare with nothing chosen asks for at least two items", (await body(v)).includes("Pick at least two items") && (await v.locator("select").count()) === 3);
  await v.goto(BASE + "/compare?i=verandah-3bhk-duplex");
  check("Compare with one item asks for one more", (await body(v)).includes("Pick one more item") && (await v.locator("#pick-0").inputValue()) === "verandah-3bhk-duplex");
  await v.goto(BASE + "/compare?i=verandah-3bhk-duplex&i=haveli-4bhk-villa&i=nook-2bhk-compact");
  b = await body(v);
  check("Compare shows three items in a table with names, prices, areas and plot sizes",
    (await v.locator("thead th").count()) === 4 && b.includes("Verandah 3BHK Duplex") && b.includes("Haveli 4BHK Villa") && b.includes("Nook 2BHK Compact") && b.includes("Rs 26,500") && b.includes("Rs 42,000") && b.includes("Rs 14,000") && b.includes("1,850 sq ft"));
  check("...and marks the lowest price", b.includes("Rs 14,000 (lowest)") && !b.includes("Rs 26,500 (lowest)"));
  check("...with accessible table headers", (await v.locator("table caption").count()) === 1 && (await v.locator("tbody th[scope=row]").count()) >= 7);
  await v.goto(BASE + "/compare?i=verandah-3bhk-duplex&i=haveli-4bhk-villa&i=nook-2bhk-compact&i=cornerstone-3bhk-40x40-40x40");
  check("A fourth item is left out with a note", (await v.locator("thead th").count()) === 4 && (await body(v)).includes("only the first 3"));
  await v.goto(BASE + "/compare?i=verandah-3bhk-duplex&i=verandah-3bhk-duplex&i=haveli-4bhk-villa");
  check("The same item twice is shown once", (await v.locator("thead th").count()) === 3);
  await v.goto(BASE + "/compare?i=verandah-3bhk-duplex&i=no-such-plan&i=..%2F..%2Fetc&i=haveli-4bhk-villa");
  check("Unknown and junk items are left out with a message, the rest still compare", (await v.locator("thead th").count()) === 3 && (await body(v)).includes("was not found"));
  await v.goto(BASE + "/compare");
  await v.selectOption("#pick-0", "verandah-3bhk-duplex");
  await v.selectOption("#pick-1", "cornerstone-3bhk-40x40");
  await v.click("button:has-text('Compare')");
  await v.waitForURL(/i=verandah-3bhk-duplex&i=cornerstone-3bhk-40x40/);
  check("Using the pickers builds the comparison", (await v.locator("thead th").count()) === 3);

  // Item page: WhatsApp, brochure, compare link ---------------------------------------------------------------------------------------
  await v.goto(BASE + "/plans/verandah-3bhk-duplex");
  const wa = v.locator("a:has-text('Ask on WhatsApp')");
  const href = await wa.getAttribute("href");
  check("The item page has a WhatsApp button with a prefilled message naming the item", href.startsWith("https://wa.me/919876543210?text=") && decodeURIComponent(href).includes('"Verandah 3BHK Duplex"'), decodeURIComponent(href).slice(0, 90));
  check("...that opens in a new tab safely", (await wa.getAttribute("target")) === "_blank" && (await wa.getAttribute("rel")).includes("noopener"));
  await v.goto(BASE + "/contact");
  check("The contact page has a WhatsApp button too", (await v.locator("a[href^='https://wa.me/919876543210']").count()) === 1);
  await v.goto(BASE + "/plans/verandah-3bhk-duplex");
  check("The item page links to compare, with the item already chosen", (await v.locator("a:has-text('Compare with other plans')").getAttribute("href")) === "/compare?i=verandah-3bhk-duplex");

  const dl = v.waitForEvent("download");
  await v.click("a:has-text('Download brochure')");
  const d = await dl;
  check("Clicking Download brochure downloads a PDF with a sensible file name", d.suggestedFilename() === "verandah-3bhk-duplex-brochure.pdf", d.suggestedFilename());

  // Brochure route ---------------------------------------------------------------------------------------------------------------------------
  const res = await fetch(BASE + "/plans/verandah-3bhk-duplex/brochure");
  const bytes = new Uint8Array(await res.arrayBuffer());
  check("The brochure is a real PDF (right type, %PDF header, attachment)", res.status === 200 && res.headers.get("content-type") === "application/pdf" && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-" && res.headers.get("content-disposition").includes("attachment"), `${bytes.length} bytes`);
  const doc = await PDFDocument.load(bytes);
  check("...with one page, the item's name in its title, and Space Designers as author", doc.getPageCount() === 1 && doc.getTitle().includes("Verandah 3BHK Duplex") && doc.getAuthor() === "Space Designers", doc.getTitle());
  const bundle = await fetch(BASE + "/plans/full-home-bundle-30x40/brochure");
  check("A bundle has a brochure too", bundle.status === 200 && (await PDFDocument.load(new Uint8Array(await bundle.arrayBuffer()))).getPageCount() === 1);
  const sold = await fetch(BASE + "/plans/front-yard-entry-design/brochure");
  check("A fully booked item still has a brochure", sold.status === 200);
  for (const bad of ["no-such-plan", "..%2F..%2Fpackage.json", "UPPER", "a".repeat(200)]) {
    const r = await fetch(`${BASE}/plans/${bad}/brochure`);
    if (r.status !== 404) check(`Brochure for '${bad.slice(0, 20)}' is a 404`, false, String(r.status));
  }
  check("Brochures for unknown, path-like, upper-case and very long names are all 404", true);

  // Header and phone -------------------------------------------------------------------------------------------------------------------------
  await v.goto(BASE + "/");
  check("The header links to the estimator", (await v.locator("header nav a:has-text('Estimate')").count()) === 1);
  const phone = await newPage(360);
  for (const p of ["/estimate?w=30&l=40&floors=2&finish=standard", "/compare?i=verandah-3bhk-duplex&i=haveli-4bhk-villa&i=nook-2bhk-compact", "/plans/verandah-3bhk-duplex", "/contact"]) {
    await phone.goto(BASE + p);
    const over = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`No sideways scrolling at 360px on ${p.split("?")[0]}`, over <= 0, `overflow ${over}px`);
  }
} catch (err) {
  results.push(false);
  console.log("FAIL  unexpected error: " + err.message.split("\n")[0] + " @ " + (err.stack.match(/e2e-extras.mjs:(\d+)/) ?? [])[1]);
} finally {
  await browser.close();
  server.kill();
  console.log("browser closed, server stopped");
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
