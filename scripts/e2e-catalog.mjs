// Browser test of the catalogue: filters, search, sorting, item pages, "Suits your plot",
// and the saved-project form. Covers acceptance checks AC-1 and AC-2 (tests T1 and T2).
// Run:  npm run build && npm run e2e:catalog
// Starts the production server on port 3059. Uses the demo accounts and removes the
// projects it creates for the Sana account afterwards.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://localhost:3059";
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

// Answer key, worked out by hand from the seed data (see verify-catalog.mjs).
const CONSULT = ["architect-consultation-1h", "plot-feasibility-review", "design-brief-workshop"];
const S_30x40 = ["aangan-2bhk-courtyard", "verandah-3bhk-duplex", "warm-minimal-interiors", "modern-kitchen-wardrobe", "courtyard-garden-pack", "front-yard-entry-design", "full-home-bundle-30x40", ...CONSULT];
const S_25x40C = ["clinic-layout-plan", "office-fitout-essentials", ...CONSULT];
const S_25x50 = ["prakash-3bhk-north-light", "sadan-3bhk-single-floor", "modern-kitchen-wardrobe", "front-yard-entry-design", ...CONSULT];
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3059"], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/plans")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
const sanaId = (await svc.from("profiles").select("id").eq("email", "plotline-sana@example.com").single()).data.id;
const clearSana = () => svc.from("projects").delete().eq("user_id", sanaId);

async function newPage(width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  return ctx.newPage();
}
async function login(page, email) {
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", creds[email]);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
const cardSlugs = (page) => page.$$eval("a[href^='/plans/']", (as) => as.map((a) => a.getAttribute("href").replace("/plans/", "")));
const taggedSlugs = (page) => page.$$eval("a[href^='/plans/']", (as) => as.filter((a) => a.textContent.includes("Suits your plot")).map((a) => a.getAttribute("href").replace("/plans/", "")));
const cardPrices = (page) => page.$$eval("a[href^='/plans/']", (as) => as.map((a) => Number((a.textContent.match(/Rs ([\d,]+)/) ?? [])[1]?.replace(/,/g, ""))));
const cardNames = (page) => page.$$eval("a[href^='/plans/'] h3", (hs) => hs.map((h) => h.textContent));

try {
  const v = await newPage();
  const shot = async (page, n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };

  // Visitor, no plot known --------------------------------------------------------------
  await v.goto(BASE + "/plans");
  await shot(v, "plans-visitor");
  check("Visitor sees all 27 items", (await cardSlugs(v)).length === 27, `${(await cardSlugs(v)).length}`);
  check("No tags when we do not know the plot (T2)", (await taggedSlugs(v)).length === 0);
  check("Visitor is offered the plot finder", await v.locator("text=See what suits your plot").isVisible());
  check("Sold-out item shows Fully booked on its card", (await v.locator("a[href='/plans/front-yard-entry-design']:has-text('Fully booked')").count()) === 1);

  // Visitor with a plot and project in the address ----------------------------------------
  await v.goto(BASE + "/plans?plot=30x40&type=residential");
  await shot(v, "plans-fit-30x40");
  check("30x40 residential tags exactly the 10 items that suit (T1)", same(await taggedSlugs(v), S_30x40), `${(await taggedSlugs(v)).length} tagged`);
  check("Items that do not suit have no tag (T2)", !(await taggedSlugs(v)).includes("prakash-3bhk-north-light") && !(await taggedSlugs(v)).includes("haveli-4bhk-villa"));
  check("Best-fit-first puts the 10 matching items on top", same((await cardSlugs(v)).slice(0, 10), S_30x40));
  check("The page says what it is checking against", await v.locator("text=Checking for").isVisible());

  await v.goto(BASE + "/plans?plot=30x40&type=residential&fit=1");
  check("The filter shows only the 10 that suit", same(await cardSlugs(v), S_30x40) && same(await taggedSlugs(v), S_30x40));

  await v.goto(BASE + "/plans?plot=25x50&type=residential&fit=1");
  check("25x50 residential shows its own 7", same(await cardSlugs(v), S_25x50), `${(await cardSlugs(v)).length}`);
  check("Verandah 3BHK (30x40, 30x50 only) is not shown for 25x50", !(await cardSlugs(v)).includes("verandah-3bhk-duplex"));

  await v.goto(BASE + "/plans?fit=1");
  check("Filter without a plot asks for one and does not hide anything", (await cardSlugs(v)).length === 27 && (await v.locator("text=Tell us your plot").count()) === 1);
  await v.goto(BASE + "/plans?plot=99x99&type=residential&fit=1");
  check("An unknown plot size is ignored safely", (await cardSlugs(v)).length === 27 && (await taggedSlugs(v)).length === 0);
  await v.goto(BASE + "/plans?plot=%27%3Bdrop&type=%3Cscript%3E");
  check("Junk in the address does not break the page", (await cardSlugs(v)).length === 27);

  // Search, category, price, bedrooms, sort -------------------------------------------------
  await v.goto(BASE + "/plans?q=villa");
  const villa = await cardNames(v);
  check("Search finds only names containing the word", villa.length >= 3 && villa.every((n) => /villa/i.test(n)), villa.join(" | "));
  await v.goto(BASE + "/plans?q=%25");
  check("A % in the search is treated as plain text", (await cardSlugs(v)).length === 0);
  await v.goto(BASE + "/plans?q=zzzz");
  check("No match shows a helpful empty state with next steps", await v.locator("text=Nothing matches yet").isVisible() && await v.locator("a:has-text('Book a consultation')").isVisible());
  await v.goto(BASE + "/plans?category=landscape");
  check("Category filter shows the 4 landscape packages", (await cardSlugs(v)).length === 4);
  await v.goto(BASE + "/plans?category=nonsense");
  check("An unknown category shows the empty state", (await cardSlugs(v)).length === 0);
  await v.goto(BASE + "/plans?max=20000");
  const cheap = await cardPrices(v);
  check("Max price 20,000 shows only items at or under it", cheap.length >= 5 && cheap.every((p) => p <= 20000), `${cheap.length} items`);
  await v.goto(BASE + "/plans?min=100000");
  const dear = await cardPrices(v);
  check("Min price 1,00,000 shows only items at or over it", dear.length >= 4 && dear.every((p) => p >= 100000), `${dear.length} items`);
  await v.goto(BASE + "/plans?min=50000&max=10000");
  check("Min higher than max gives the empty state", (await cardSlugs(v)).length === 0);
  await v.goto(BASE + "/plans?min=-5");
  check("A negative price is ignored", (await cardSlugs(v)).length === 27);
  await v.goto(BASE + "/plans?beds=3");
  check("3 BHK filter shows the 4 three-bedroom plans", (await cardSlugs(v)).length === 4 && (await v.$$eval("a[href^='/plans/']", (as) => as.every((a) => a.textContent.includes("3 BHK")))));
  await v.goto(BASE + "/plans?beds=5");
  check("5 BHK or more shows 2 plans", (await cardSlugs(v)).length === 2);
  await v.goto(BASE + "/plans?sort=price_asc");
  const asc = await cardPrices(v);
  check("Sort by price, low to high", asc.every((p, i) => i === 0 || asc[i - 1] <= p) && asc[0] === 1500, `first ${asc[0]}`);
  await v.goto(BASE + "/plans?sort=price_desc");
  const desc = await cardPrices(v);
  check("Sort by price, high to low", desc.every((p, i) => i === 0 || desc[i - 1] >= p) && desc[0] === 280000, `first ${desc[0]}`);
  await v.goto(BASE + "/plans?category=house-plans&max=30000&beds=3&q=duplex");
  check("Filters combine (house plans, under 30,000, 3 BHK, 'duplex')", same(await cardSlugs(v), ["verandah-3bhk-duplex"]));

  // Using the form in the browser ------------------------------------------------------------
  await v.goto(BASE + "/plans");
  await v.selectOption("#plot", "30x40");
  await v.selectOption("#ptype", "residential");
  await v.click("button:has-text('Show what fits')");
  await v.waitForURL(/fit=1/);
  check("The finder form on /plans filters the list", same(await cardSlugs(v), S_30x40));
  await v.fill("#q", "interiors");
  await v.click("button:has-text('Apply')");
  await v.waitForURL(/q=interiors/);
  check("The sidebar keeps the plot while searching", v.url().includes("plot=30x40") && (await cardSlugs(v)).every((s) => /interiors/.test(s)) && (await cardSlugs(v)).length >= 1, v.url());

  // Item page ------------------------------------------------------------------------------
  await v.goto(BASE + "/plans/verandah-3bhk-duplex");
  await shot(v, "detail-visitor");
  const body = await v.textContent("body");
  check("Item page shows name, price, area, bedrooms and slots", body.includes("Verandah 3BHK Duplex") && body.includes("Rs 26,500") && body.includes("1,850 sq ft") && body.includes("3 BHK") && body.includes("3 slots left"));
  check("Item page lists the plots and project types it suits", body.includes("30x40") && body.includes("30x50") && body.includes("Residential"));
  check("No tag on the item page when the plot is unknown", !body.includes("✓ Suits your plot"));
  check("Item page has one h1 and its image has alt text", (await v.locator("h1").count()) === 1 && (await v.locator("img:not([alt])").count()) === 0);
  await v.goto(BASE + "/plans/verandah-3bhk-duplex?plot=30x40&type=residential");
  check("Item page shows the tag for a plot it suits", (await v.textContent("body")).includes("✓ Suits your plot"));
  await v.goto(BASE + "/plans/verandah-3bhk-duplex?plot=25x50&type=residential");
  const noFit = await v.textContent("body");
  check("Item page shows no tag and explains when it does not suit", !noFit.includes("✓ Suits your plot") && noFit.includes("not drawn for your plot"));
  await v.goto(BASE + "/plans/front-yard-entry-design");
  check("A sold-out item says Fully booked", (await v.textContent("body")).includes("Fully booked"));
  await v.goto(BASE + "/plans/full-home-bundle-30x40");
  const bundle = await v.textContent("body");
  check("A bundle lists what it includes and the saving", bundle.includes("Included in this bundle") && bundle.includes("Verandah 3BHK Duplex") && bundle.includes("You save Rs 22,500"));
  const nf = await v.goto(BASE + "/plans/does-not-exist");
  check("Unknown item gives a 404", nf.status() === 404);

  // Logged-in client with a saved project (Meera: 30x40 residential, Pune) ---------------------------
  const m = await newPage();
  await login(m, "plotline-meera@example.com");
  await m.goto(BASE + "/plans");
  await shot(m, "plans-meera");
  check("A client's saved project tags the 10 items that suit it, with no address options", same(await taggedSlugs(m), S_30x40));
  check("The page shows the saved project", (await m.textContent("body")).includes("Your project") && (await m.textContent("body")).includes("Pune"));
  await m.check("#fit");
  await m.click("button:has-text('Apply')");
  await m.waitForURL(/fit=1/);
  check("'Show only what suits my plot' keeps just those 10", same(await cardSlugs(m), S_30x40));
  await m.goto(BASE + "/plans/aangan-2bhk-courtyard");
  check("The item page shows the tag from the saved project", (await m.textContent("body")).includes("✓ Suits your plot"));
  await m.goto(BASE + "/plans/prakash-3bhk-north-light");
  check("...and none for an item that does not suit it", !(await m.textContent("body")).includes("✓ Suits your plot"));

  // Different project, different result (Rahul: 25x40 commercial) ------------------------------------
  const r = await newPage();
  await login(r, "plotline-rahul@example.com");
  await r.goto(BASE + "/plans");
  check("A different client's project gives a different set (25x40 commercial)", same(await taggedSlugs(r), S_25x40C), `${(await taggedSlugs(r)).length} tagged`);

  // New client with no project (Sana) --------------------------------------------------------------
  await clearSana();
  const s = await newPage();
  await login(s, "plotline-sana@example.com");
  await s.goto(BASE + "/plans");
  check("A client with no project sees no tags", (await taggedSlugs(s)).length === 0);
  await s.goto(BASE + "/plans?fit=1");
  check("...and is asked to tell us their plot when they ask to filter", (await cardSlugs(s)).length === 27 && (await s.locator("text=Tell us your plot").count()) === 1);

  await s.goto(BASE + "/profile");
  await shot(s, "profile-empty");
  check("Profile explains there are no projects yet", await s.locator("text=You have not saved a project yet").isVisible());

  // Form validation
  await s.fill("#name", "");
  await s.fill("#city", "");
  await s.fill("#floors", "0");
  await s.fill("#budget", "abc");
  await s.fill("#pincode", "123");
  await s.click("button:has-text('Save project')");
  await s.locator("#budget-error").waitFor();
  const errs = await s.locator("[id$='-error']").count();
  check("Bad project details are rejected with a message for each field", errs >= 5, `${errs} messages`);
  check("What was typed is kept after errors", (await s.inputValue("#budget")) === "abc" && (await s.inputValue("#pincode")) === "123");
  await s.fill("#name", "Mumbai plot");
  await s.fill("#city", "Mumbai");
  await s.fill("#floors", "11");
  await s.fill("#budget", "50");
  await s.fill("#pincode", "400001");
  await s.click("button:has-text('Save project')");
  await s.locator("#floors-error:has-text('At most 10')").waitFor();
  check("Floors above 10 and a tiny budget are rejected", (await s.locator("#floors-error").textContent()).includes("At most 10") && (await s.locator("#budget-error").textContent()).includes("at least"));
  check("Nothing was saved by the bad attempts", ((await svc.from("projects").select("id").eq("user_id", sanaId)).data ?? []).length === 0);

  // Valid project: 25x50 residential
  await s.fill("#floors", "2");
  await s.fill("#budget", "35,00,000");
  await s.selectOption("#plot_size_id", { label: "25x50" });
  await s.selectOption("#project_type_id", { label: "Residential" });
  await s.click("button:has-text('Save project')");
  await s.waitForURL(/saved=created/);
  const body1 = await s.textContent("body");
  check("A valid project is saved and becomes the active one", body1.includes("Project saved") && body1.includes("Mumbai plot") && body1.includes("Active") && body1.includes("Rs 35,00,000"));
  const saved = (await svc.from("projects").select("city,floors,budget,is_active,pincode").eq("user_id", sanaId)).data;
  check("It is stored correctly in the database", saved.length === 1 && saved[0].city === "Mumbai" && saved[0].budget === 3500000 && saved[0].is_active === true && saved[0].pincode === "400001", JSON.stringify(saved));
  await s.goto(BASE + "/plans");
  check("Right after saving, matching items get the tag (25x50 residential: 7)", same(await taggedSlugs(s), S_25x50), `${(await taggedSlugs(s)).length} tagged`);

  // Second project becomes active on request
  await s.goto(BASE + "/profile");
  await s.fill("#name", "Clinic");
  await s.fill("#city", "Nagpur");
  await s.fill("#budget", "2500000");
  await s.fill("#floors", "1");
  await s.selectOption("#plot_size_id", { label: "25x40" });
  await s.selectOption("#project_type_id", { label: "Commercial" });
  await s.click("button:has-text('Save project')");
  await s.waitForURL(/saved=created/);
  await s.goto(BASE + "/plans");
  check("A second project does not change the active one", same(await taggedSlugs(s), S_25x50));
  await s.goto(BASE + "/profile");
  await s.locator("li:has-text('Clinic') button:has-text('Make active')").click();
  await s.waitForURL(/saved=active/);
  await s.goto(BASE + "/plans");
  check("'Make active' switches the tags to the other project (25x40 commercial: 5)", same(await taggedSlugs(s), S_25x40C));

  // Edit
  await s.goto(BASE + "/profile");
  await s.locator("li:has-text('Clinic') >> text=Edit").click();
  await s.waitForURL(/edit=/);
  check("Editing opens the form filled with that project", (await s.inputValue("#city")) === "Nagpur" && (await s.locator("h2:has-text('Edit project')").count()) === 1);
  await s.fill("#city", "Pune");
  await s.click("button:has-text('Save changes')");
  await s.waitForURL(/saved=updated/);
  check("Editing saves the change", (await s.textContent("body")).includes("Project updated") && (await s.textContent("body")).includes("Pune"));

  // Someone else's project id in the address
  const rahulProject = (await svc.from("projects").select("id").eq("city", "Nagpur").neq("user_id", sanaId).single()).data;
  await s.goto(BASE + `/profile?edit=${rahulProject.id}`);
  check("Another client's project id in the address does not open their project", (await s.locator("h2:has-text('Add a project')").count()) === 1 && !(await s.textContent("body")).includes("Rahul"));

  // Delete the active one: the other becomes active
  await s.goto(BASE + "/profile");
  await s.locator("li:has-text('Clinic') button:has-text('Delete')").click();
  await s.waitForURL(/saved=deleted/);
  check("Deleting the active project makes the remaining one active", (await s.locator("li:has-text('Mumbai plot'):has-text('Active')").count()) === 1);
  await s.goto(BASE + "/plans");
  check("...and the tags follow it", same(await taggedSlugs(s), S_25x50));
  await s.goto(BASE + "/profile");
  await s.locator("li:has-text('Mumbai plot') button:has-text('Delete')").click();
  await s.waitForURL(/saved=deleted/);
  await s.goto(BASE + "/plans");
  check("With no project left, the tags disappear", (await taggedSlugs(s)).length === 0);

  // Phone layout -----------------------------------------------------------------------------------
  const phone = await newPage(360);
  for (const p of ["/plans", "/plans?plot=30x40&type=residential&fit=1", "/plans/verandah-3bhk-duplex", "/plans/full-home-bundle-30x40"]) {
    await phone.goto(BASE + p);
    const over = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`No sideways scrolling at 360px on ${p}`, over <= 0, `overflow ${over}px`);
  }
  await login(phone, "plotline-sana@example.com");
  await phone.goto(BASE + "/profile");
  const overP = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("No sideways scrolling at 360px on /profile", overP <= 0, `overflow ${overP}px`);
  if (shots) { await phone.goto(BASE + "/plans?plot=30x40&type=residential"); await phone.screenshot({ path: `${shots}/plans-mobile.png`, fullPage: true }); }
} catch (e) {
  results.push(false);
  console.log("FAIL  unexpected error: " + e.message.split("\n")[0]);
} finally {
  await clearSana();
  await browser.close();
  server.kill();
  console.log("test projects removed, browser closed, server stopped");
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
