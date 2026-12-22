// Browser test of cart, checkout and bookings. Covers AC-3 and tests T3, T5, T9, plus the
// "no card data stored or logged" rule. Run:  npm run build && npm run e2e:checkout
// Starts the production server on port 3060 and captures its output to look for card data.
// Uses the Sana and Meera demo accounts; it restores slot counts and removes its orders afterwards.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://localhost:3060";
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

const OK_CARD = "4242 4242 4242 4242";
const NO_CARD = "4000 0000 0000 0002";
const CVV = "737";

const id = async (email) => (await svc.from("profiles").select("id").eq("email", email).single()).data.id;
const [sana, meera] = [await id("plotline-sana@example.com"), await id("plotline-meera@example.com")];
const slugs = ["verandah-3bhk-duplex", "design-brief-workshop", "haveli-4bhk-villa", "front-yard-entry-design"];
const itemId = async (slug) => (await svc.from("items").select("id").eq("slug", slug).single()).data.id;
const slots = async (slug) => (await svc.from("items").select("slots_available").eq("slug", slug).single()).data.slots_available;
const original = {};
for (const s of slugs) original[s] = await slots(s);
const orders = async (uid) => (await svc.from("orders").select("*, order_items(*)").eq("user_id", uid)).data.filter((o) => !keep.has(o.id));
const cartRows = async (uid) => (await svc.from("cart_items").select("id").eq("user_id", uid)).data.length;

// Orders that existed before the test (the seeded demo orders) must survive it.
const keep = new Set((await svc.from("orders").select("id")).data.map((o) => o.id));
async function cleanup() {
  for (const uid of [sana, meera]) {
    await svc.from("cart_items").delete().eq("user_id", uid);
    const mine = (await svc.from("orders").select("id").eq("user_id", uid)).data.filter((o) => !keep.has(o.id));
    if (mine.length) await svc.from("orders").delete().in("id", mine.map((o) => o.id));
  }
  for (const s of slugs) await svc.from("items").update({ slots_available: original[s] }).eq("slug", s);
}
await cleanup();

let out = "";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3060"], { stdio: ["ignore", "pipe", "pipe"] });
server.stdout.on("data", (d) => (out += d));
server.stderr.on("data", (d) => (out += d));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/plans")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
// Pages show a loading skeleton first; wait for it to go before reading anything.
const settle = (page) => page.waitForSelector("[role=status]", { state: "detached", timeout: 10000 }).catch(() => {});
const newPage = async (w = 1280) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
  const goto = page.goto.bind(page);
  page.goto = async (...a) => { const r = await goto(...a); await settle(page); return r; };
  return page;
};
async function login(page, email) {
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", creds[email]);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
const addItem = async (page, slug) => {
  await page.goto(`${BASE}/plans/${slug}`);
  await page.click("button:has-text('Add to cart')");
  await page.waitForURL(/\/cart/);
  await settle(page);
};
async function fillCheckout(page, { card = OK_CARD, phone = "9876543210", name = "Sana Shaikh", expiry = "08/30", cvv = CVV } = {}) {
  await page.fill("#full_name", name);
  await page.fill("#phone", phone);
  await page.fill("#city", "Mumbai");
  await page.fill("#card_name", name);
  await page.fill("#card_number", card);
  await page.fill("#card_expiry", expiry);
  await page.fill("#card_cvv", cvv);
}
const shot = async (page, n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };

try {
  // Visitors ---------------------------------------------------------------------------
  const v = await newPage();
  await v.goto(`${BASE}/plans/verandah-3bhk-duplex`);
  check("A visitor sees 'Log in to book' instead of 'Add to cart'", await v.locator("button:has-text('Log in to book')").isVisible());
  await v.click("button:has-text('Log in to book')");
  await v.waitForURL(/\/login\?next=/);
  check("...and is sent to log in, then back to the item", decodeURIComponent(v.url()).includes("next=/plans/verandah-3bhk-duplex"));
  for (const p of ["/cart", "/checkout"]) {
    await v.goto(BASE + p);
    check(`A visitor opening ${p} is sent to log in`, v.url().includes("/login?next="));
  }

  // Empty cart (T5) ----------------------------------------------------------------------
  const s = await newPage();
  await login(s, "plotline-sana@example.com");
  await s.goto(BASE + "/cart");
  check("An empty cart says so and offers the catalogue", await s.locator("text=Your cart is empty").isVisible() && await s.locator("a:has-text('Browse plans')").isVisible());
  await s.goto(BASE + "/checkout");
  check("Checkout with an empty cart is blocked with a clear message (T5)", await s.locator("text=nothing to check out yet").isVisible() && (await s.locator("#card_number").count()) === 0);

  // Sold out (T9) --------------------------------------------------------------------------
  await s.goto(BASE + "/plans/front-yard-entry-design");
  check("A fully booked item has no Add to cart button (T9)", (await s.locator("button:has-text('Add to cart')").count()) === 0 && (await s.textContent("body")).includes("Fully booked"));
  // Even if a sold-out row is forced into the cart, the cart and checkout refuse it, and so does the database.
  await svc.from("cart_items").insert({ user_id: sana, item_id: await itemId("front-yard-entry-design"), quantity: 1 });
  await s.goto(BASE + "/cart");
  check("A fully booked line in the cart is flagged and checkout is withheld", await s.locator("text=Fully booked. Remove it").isVisible() && (await s.locator("a:has-text('Go to checkout')").count()) === 0);
  await s.goto(BASE + "/checkout");
  check("Checkout page warns and disables paying", await s.locator("text=fully booked or no longer available").isVisible() && await s.locator("button:has-text('Pay')").isDisabled());
  const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  await anon.auth.signInWithPassword({ email: "plotline-sana@example.com", password: creds["plotline-sana@example.com"] });
  const forced = await anon.rpc("place_order", { p_full_name: "Sana", p_phone: "9876543210", p_city: "Mumbai", p_pincode: "" });
  check("The database itself rejects a sold-out item (T9)", !!forced.error && forced.error.message.includes("SOLD_OUT"), forced.error?.message);
  check("...and no order was created", (await orders(sana)).length === 0);
  await s.goto(BASE + "/cart");
  await s.locator("li:has-text('Front Yard Entry Design') button:has-text('Remove')").click();
  await s.locator("text=Your cart is empty").waitFor();
  check("Removing the unavailable line clears the block", await s.locator("text=Your cart is empty").isVisible());

  // Cart ----------------------------------------------------------------------------------------
  await addItem(s, "verandah-3bhk-duplex");
  check("Adding an item opens the cart with the right price", (await s.textContent("body")).includes("Verandah 3BHK Duplex") && (await s.textContent("body")).includes("Total Rs 26,500"));
  check("The header shows the cart count", (await s.locator("header a:has-text('Cart') span").textContent()) === "1");
  await s.goto(BASE + "/plans/verandah-3bhk-duplex");
  check("The item page now says it is in your cart", await s.locator("a:has-text('In your cart')").isVisible());
  await addItem(s, "design-brief-workshop");
  check("A second item adds to the server-computed total (26,500 + 6,000)", (await s.textContent("body")).includes("Total Rs 32,500"));
  check("The cart is stored in the database", (await cartRows(sana)) === 2);
  const s2 = await newPage();
  await login(s2, "plotline-sana@example.com");
  await s2.goto(BASE + "/cart");
  check("The cart follows the account to another browser (CART-2)", (await s2.textContent("body")).includes("Total Rs 32,500"));
  await shot(s, "cart");
  await s.locator("li:has-text('Design Brief Workshop') button:has-text('Remove')").click();
  await s.waitForFunction(() => document.body.textContent.includes("Total Rs 26,500"));
  check("Removing an item updates the total", (await cartRows(sana)) === 1);

  // Checkout checks -------------------------------------------------------------------------------
  await s.goto(BASE + "/checkout");
  await shot(s, "checkout");
  await s.fill("#full_name", "");
  await s.click("button:has-text('Pay')");
  await s.locator("#phone-error").waitFor();
  check("An empty checkout form is rejected with a message per field", (await s.locator("[id$='-error']").count()) >= 6);
  await fillCheckout(s, { card: "4242 4242 4242 4241", phone: "12345", expiry: "01/20", cvv: "1" });
  await s.click("button:has-text('Pay')");
  await s.locator("#card_number-error:has-text('does not look right')").waitFor();
  const msgs = (await s.locator("[id$='-error']").allTextContents()).join(" | ");
  check("A bad phone, a mistyped card number, an expired card and a short CVV are all rejected", msgs.includes("10-digit") && msgs.includes("does not look right") && msgs.includes("expired") && msgs.includes("3 or 4 digits"), msgs);
  check("Details typed are kept; card details are not sent back", (await s.inputValue("#phone")) === "12345" && (await s.inputValue("#card_number")) === "" && (await s.inputValue("#card_cvv")) === "");
  check("Nothing was ordered by the rejected attempts", (await orders(sana)).length === 0 && (await slots("verandah-3bhk-duplex")) === original["verandah-3bhk-duplex"]);

  // Declined payment ---------------------------------------------------------------------------------
  await fillCheckout(s, { card: NO_CARD });
  await s.click("button:has-text('Pay')");
  await s.locator("text=Your card was declined").waitFor();
  check("The declined test card fails with a clear message", true);
  check("A declined payment creates no order, keeps the cart and keeps the slot", (await orders(sana)).length === 0 && (await cartRows(sana)) === 1 && (await slots("verandah-3bhk-duplex")) === original["verandah-3bhk-duplex"]);

  // Success (AC-3, T3) ---------------------------------------------------------------------------------
  await fillCheckout(s);
  // Try to sneak a price into the form. The server must ignore it.
  await s.evaluate(() => {
    const f = document.querySelector("form");
    for (const [n, val] of [["price", "1"], ["total", "1"], ["user_id", "00000000-0000-0000-0000-000000000000"]]) {
      const i = document.createElement("input"); i.type = "hidden"; i.name = n; i.value = val; f.appendChild(i);
    }
  });
  await s.click("button:has-text('Pay')");
  await s.waitForURL(/\/orders\/[0-9a-f-]{36}\?placed=1/);
  await shot(s, "confirmation");
  const body = await s.textContent("body");
  const mine = await orders(sana);
  check("Paying with the test card creates the order and shows a confirmation with a reference (CHK-7)", mine.length === 1 && body.includes("Your booking is confirmed") && body.includes(mine[0].ref) && /PL-[0-9A-F]{8}/.test(mine[0].ref), mine[0]?.ref);
  check("The total is the server's price, ignoring tampered fields", Number(mine[0].total) === 26500 && mine[0].user_id === sana && mine[0].order_items[0].price_at_purchase == 26500);
  check("Booking decreased the slots by one (AC-3, T3)", (await slots("verandah-3bhk-duplex")) === original["verandah-3bhk-duplex"] - 1, `${original["verandah-3bhk-duplex"]} -> ${await slots("verandah-3bhk-duplex")}`);
  check("The cart was cleared by the order (CHK-3)", (await cartRows(sana)) === 0);
  check("The order's status and payment are confirmed and paid", mine[0].status === "confirmed" && mine[0].payment_status === "paid");

  // No card data anywhere --------------------------------------------------------------------------------
  const stored = JSON.stringify(mine) + JSON.stringify((await svc.from("profiles").select("*").eq("id", sana)).data);
  check("No card number, CVV or card name is stored in the database", !stored.includes("4242") && !stored.includes(CVV) && !/card/i.test(stored.replace(/payment_status/g, "")));
  await new Promise((r) => setTimeout(r, 500));
  check("No card number or CVV appears in the server logs", !out.includes("4242") && !out.includes("4000") && !out.replace(/\d{4,}/g, (m) => m).includes(CVV), `${out.length} chars of log checked`);

  // Order history --------------------------------------------------------------------------------------------
  await s.goto(BASE + "/orders");
  check("Order history lists the order", (await s.textContent("body")).includes(mine[0].ref) && (await s.textContent("body")).includes("Rs 26,500"));
  await s.click(`a:has-text('${mine[0].ref}')`);
  await s.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
  check("The order's detail page shows its items and total", (await s.textContent("body")).includes("Verandah 3BHK Duplex") && (await s.textContent("body")).includes("Total Rs 26,500"));
  const m = await newPage();
  await login(m, "plotline-meera@example.com");
  const other = await m.goto(`${BASE}/orders/${mine[0].id}`);
  check("Another client cannot open this order (404) (T8)", other.status() === 404);
  await m.goto(BASE + "/orders");
  check("...and does not see it in their history", !(await m.textContent("body")).includes(mine[0].ref));

  // Last slot, two buyers (T3, overselling impossible) --------------------------------------------------------
  await svc.from("items").update({ slots_available: 1 }).eq("slug", "haveli-4bhk-villa");
  await addItem(s, "haveli-4bhk-villa");
  await addItem(m, "haveli-4bhk-villa");
  await s.goto(BASE + "/checkout");
  await m.goto(BASE + "/checkout");
  await fillCheckout(s);
  await fillCheckout(m, { name: "Meera Kulkarni" });
  await Promise.all([s.click("button:has-text('Pay')"), m.click("button:has-text('Pay')")]);
  await Promise.race([s.waitForURL(/placed=1/, { timeout: 15000 }).catch(() => {}), m.waitForURL(/placed=1/, { timeout: 15000 }).catch(() => {})]);
  await new Promise((r) => setTimeout(r, 2500));
  const havSold = (await svc.from("order_items").select("id, orders!inner(user_id)").eq("item_id", await itemId("haveli-4bhk-villa")).in("orders.user_id", [sana, meera])).data;
  check("Two people paying for the last slot at once: exactly one order is made", havSold.length === 1, `${havSold.length} orders`);
  check("The last slot is 0, never negative", (await slots("haveli-4bhk-villa")) === 0);
  const loserPage = [s, m].find((p) => !/placed=1/.test(p.url()));
  check("The other person sees that it was just fully booked and was not charged", !!loserPage && (await loserPage.locator("text=fully booked").first().isVisible()) , loserPage ? "" : "both succeeded");

  // Phone ------------------------------------------------------------------------------------------------------------
  const phone = await newPage(360);
  await login(phone, "plotline-sana@example.com");
  await addItem(phone, "design-brief-workshop");
  for (const p of ["/cart", "/checkout", "/orders"]) {
    await phone.goto(BASE + p);
    const over = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`No sideways scrolling at 360px on ${p}`, over <= 0, `overflow ${over}px`);
  }
  if (shots) { await phone.goto(BASE + "/checkout"); await phone.screenshot({ path: `${shots}/checkout-mobile.png`, fullPage: true }); }
} catch (e) {
  results.push(false);
  console.log("FAIL  unexpected error: " + e.message.split("\n")[0] + " @ " + (e.stack.match(/e2e-checkout.mjs:(\d+)/) ?? [])[1]);
} finally {
  await cleanup();
  await browser.close();
  server.kill();
  console.log("test orders removed, slots restored, browser closed, server stopped");
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
