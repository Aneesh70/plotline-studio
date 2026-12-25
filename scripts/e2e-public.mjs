// Browser test of the public site: pages, portfolio filter, contact form, mobile layout.
// Run:  npm run build && npm run e2e:public
// Starts the production server on port 3058, drives a real browser, then stops both.
// The contact tests add messages to the database and delete them afterwards.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:3058";
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const TEST_EMAIL = "e2e-contact-test@example.com";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3058"], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/about")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const shot = async (n, full = true) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png`, fullPage: full }); };
  const count = (sel) => page.locator(sel).count();

  // Every public page loads, has one h1 and a real title --------------------------------
  const pages = [
    ["/", "Designed to fit your plot"], ["/about", "We start where your home starts"],
    ["/services", "Everything your plot needs"], ["/portfolio", "Work we have built"],
    ["/portfolio/lakeview-residence-pune", "Lakeview Residence"], ["/contact", "Got a plot and an idea"],
  ];
  for (const [path, h1] of pages) {
    const r = await page.goto(BASE + path);
    const heads = await page.locator("h1").allTextContents();
    check(`${path} loads with its heading`, r.status() === 200 && heads.length === 1 && heads[0].includes(h1), `status ${r.status()}, h1 x${heads.length}`);
    const missingAlt = await page.locator("img:not([alt])").count();
    check(`${path} has no image without an alt attribute`, missingAlt === 0, `${missingAlt} missing`);
  }
  check("Page titles use the site name", (await (async () => { await page.goto(BASE + "/about"); return page.title(); })()).includes("Space Designers"));

  // Home ------------------------------------------------------------------------------
  await page.goto(BASE + "/");
  await shot("home");
  check("Home shows 3 featured plans", (await count("a[href^='/plans/'] h3")) === 3);
  check("Home plot finder lists 10 plot sizes", (await count("#plot option")) === 10);
  check("Home shows 3 recent projects", (await count("a[href^='/portfolio/'] h3")) === 3);
  await page.selectOption("#plot", "25x50");
  await page.selectOption("#type", "residential");
  await page.click("text=Show what fits");
  await page.waitForURL(/\/plans\?/);
  check("Plot finder sends the plot and project to /plans", page.url().includes("plot=25x50") && page.url().includes("type=residential"), page.url());

  // Services --------------------------------------------------------------------------
  await page.goto(BASE + "/services");
  await shot("services");
  const svcText = await page.textContent("body");
  check("Services lists both bundles with the saving", svcText.includes("Full Home Bundle") && svcText.includes("save Rs 22,500") && svcText.includes("save Rs 13,500"));
  check("Services mentions the Rs 999 site visit", svcText.includes("Rs 999"));

  // Portfolio and filter --------------------------------------------------------------
  await page.goto(BASE + "/portfolio");
  check("Portfolio shows all 10 projects", (await count("a[href^='/portfolio/'] h3")) === 10);
  await page.click("nav[aria-label='Filter by project type'] >> text=Commercial");
  await page.waitForURL(/type=commercial/);
  check("Commercial filter shows only 2 projects", (await count("a[href^='/portfolio/'] h3")) === 2, `${await count("a[href^='/portfolio/'] h3")} shown`);
  await page.goto(BASE + "/portfolio?type=nonsense");
  check("An unknown filter falls back to all projects", (await count("a[href^='/portfolio/'] h3")) === 10);

  // Portfolio detail ------------------------------------------------------------------
  await page.goto(BASE + "/portfolio/lakeview-residence-pune");
  await shot("project");
  check("Project with before/after images shows the slider", (await count("input[type=range]")) === 1);
  const slider = page.locator("input[type=range]");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  check("The slider moves with the keyboard", Number(await slider.inputValue()) === 51);
  await page.goto(BASE + "/portfolio/stone-villa-jaipur");
  check("Project without before/after has no slider", (await count("input[type=range]")) === 0);
  const missing = await page.goto(BASE + "/portfolio/does-not-exist");
  check("Unknown project gives a 404", missing.status() === 404, `status ${missing.status()}`);
  const unknown = await page.goto(BASE + "/no-such-page");
  check("Unknown page gives a 404 page", unknown.status() === 404 && (await page.textContent("body")).includes("could not find"));

  // Contact form ----------------------------------------------------------------------
  await svc.from("contact_messages").delete().eq("email", TEST_EMAIL);
  await page.goto(BASE + "/contact");
  await shot("contact");
  const msgsBefore = (await svc.from("contact_messages").select("id", { count: "exact", head: true })).count;
  await page.click("button[type=submit]");
  await page.locator("#name-error").waitFor();
  const msgsAfter = (await svc.from("contact_messages").select("id", { count: "exact", head: true })).count;
  check("Empty contact form shows errors and saves nothing (T13)",
    (await count("#name-error")) === 1 && (await count("#email-error")) === 1 && (await count("#message-error")) === 1 && msgsAfter === msgsBefore, `${msgsBefore} -> ${msgsAfter}`);

  await page.fill("#name", "E2E Tester");
  await page.fill("#email", "not-an-email");
  await page.fill("#message", "Too short");
  await page.click("button[type=submit]");
  await page.locator("#email-error", { hasText: "valid email" }).waitFor();
  check("Bad email and short message are rejected", (await count("#message-error")) === 1);
  check("Typed values are kept after an error", (await page.inputValue("#name")) === "E2E Tester");

  await page.fill("#phone", "abc");
  await page.fill("#email", TEST_EMAIL);
  await page.fill("#message", "A proper message about a 30x40 plot in Pune.");
  await page.click("button[type=submit]");
  await page.locator("#phone-error").waitFor();
  check("A phone number with letters is rejected", true);

  await page.fill("#phone", "98765 43210");
  await page.click("button[type=submit]");
  await page.locator("[role=status]", { hasText: "Message sent" }).waitFor();
  const saved = (await svc.from("contact_messages").select("name,email,phone,message,is_read").eq("email", TEST_EMAIL)).data;
  check("A valid message is saved to the database", saved.length === 1 && saved[0].name === "E2E Tester" && saved[0].is_read === false, `rows=${saved.length}`);

  // Honeypot: fake success, nothing stored
  await page.goto(BASE + "/contact");
  await page.evaluate(() => { document.querySelector("#website").value = "http://spam.example"; });
  await page.fill("#name", "Bot");
  await page.fill("#email", "e2e-bot-test@example.com");
  await page.fill("#message", "Buy cheap watches now please");
  await page.click("button[type=submit]");
  await page.locator("[role=status]").waitFor();
  const bot = (await svc.from("contact_messages").select("id").eq("email", "e2e-bot-test@example.com")).data;
  check("A bot filling the hidden field is not saved", bot.length === 0, `rows=${bot.length}`);

  // Rate limit: the limit is 5 per 10 minutes per visitor. Four counted so far in this server
  // (empty, bad email, bad phone, valid; the bot attempt is dropped before the limiter).
  const send = async () => {
    await page.goto(BASE + "/contact");
    await page.fill("#name", "E2E Tester");
    await page.fill("#email", TEST_EMAIL);
    await page.fill("#message", "Another proper message about a plot.");
    await page.click("button[type=submit]");
  };
  await send();
  await page.locator("[role=status]", { hasText: "Message sent" }).waitFor();
  check("The fifth message in the window is still accepted", true);
  await send();
  await page.locator("form [role=alert]", { hasText: "several messages" }).waitFor();
  check("The sixth message in a short time is slowed down", true);
  const after = (await svc.from("contact_messages").select("id").eq("email", TEST_EMAIL)).data;
  check("The blocked message was not saved", after.length === 2, `rows=${after.length}`);

  // Mobile layout ---------------------------------------------------------------------
  const mobile = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
  for (const path of ["/", "/about", "/services", "/portfolio", "/portfolio/lakeview-residence-pune", "/contact", "/login"]) {
    await mobile.goto(BASE + path);
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`No sideways scrolling at 360px on ${path}`, overflow <= 0, `overflow ${overflow}px`);
  }
  if (shots) { await mobile.goto(BASE + "/"); await mobile.screenshot({ path: `${shots}/home-mobile.png`, fullPage: true }); }
} catch (e) {
  results.push(false);
  console.log("FAIL  unexpected error: " + e.message.split("\n")[0]);
} finally {
  await svc.from("contact_messages").delete().in("email", [TEST_EMAIL, "e2e-bot-test@example.com"]);
  await browser.close();
  server.kill();
  console.log("test messages removed, browser closed, server stopped");
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
