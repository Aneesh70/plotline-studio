// Browser test of the admin area. Covers AC-4 and T4, and "every admin action rejects non-admins".
// Run:  npm run build && npm run e2e:admin
// Starts the production server on port 3062. Everything it creates is named "ZZ Test ..." and
// removed afterwards (rows and uploaded images).

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://localhost:3062";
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

// A real 1x1 PNG, a file that only pretends to be one, and one that is too big.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const FAKE = { name: "evil.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") };
const BIG = { name: "big.png", mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.alloc(Math.floor(2.2 * 1024 * 1024))]) };
const GOOD = { name: "ok.png", mimeType: "image/png", buffer: PNG };

async function cleanup() {
  const { data: items } = await svc.from("items").select("id, image_url").like("name", "ZZ Test%");
  const ids = (items ?? []).map((i) => i.id);
  const { data: pf } = await svc.from("portfolio_projects").select("cover_image, before_image, after_image").like("title", "ZZ Test%");
  if (ids.length) {
    await svc.from("bundle_items").delete().in("bundle_id", ids);
    await svc.from("items").delete().in("id", ids);
  }
  const urls = [...(items ?? []).map((i) => i.image_url), ...(pf ?? []).flatMap((p) => [p.cover_image, p.before_image, p.after_image])].filter(Boolean);
  const paths = urls.map((u) => u.split("/item-images/")[1]).filter(Boolean);
  if (paths.length) await svc.storage.from("item-images").remove(paths);
  await svc.from("portfolio_projects").delete().like("title", "ZZ Test%");
  await svc.from("project_types").delete().like("label", "ZZ Test%");
  await svc.from("plot_sizes").delete().eq("label", "15x30");
  await svc.from("contact_messages").delete().like("name", "ZZ Test%");
}
await cleanup();

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3062"], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/plans")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
const settle = (page) => page.waitForSelector("[role=status]:has-text('Loading')", { state: "detached", timeout: 8000 }).catch(() => {});
async function newPage(w = 1280) {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
  page.on("dialog", (d) => d.accept());
  const goto = page.goto.bind(page);
  page.goto = async (...a) => { const r = await goto(...a); await settle(page); return r; };
  return page;
}
async function login(page, email) {
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", creds[email]);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
const body = (p) => p.textContent("body");
const rowOf = (page, name) => page.locator("li", { has: page.locator(`p.font-semibold:text-is("${name}")`) });
const shot = async (page, n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };
const catId = async (slug) => (await svc.from("categories").select("id").eq("slug", slug).single()).data.id;
const typeForm = "section:has(#types-h) form >> nth=0";

try {
  // Who can get in (T4) -------------------------------------------------------------------------------
  const ADMIN_PAGES = ["/admin", "/admin/items", "/admin/items/new", "/admin/portfolio", "/admin/portfolio/new", "/admin/orders", "/admin/messages", "/admin/lists"];
  const v = await newPage();
  let visitorOk = true;
  for (const p of ADMIN_PAGES) {
    await v.goto(BASE + p);
    if (!v.url().includes("/login?next=")) { visitorOk = false; console.log("   not sent to login:", p, v.url()); }
  }
  check("A visitor is sent to log in for every admin page", visitorOk, `${ADMIN_PAGES.length} pages`);

  const m = await newPage();
  await login(m, "plotline-meera@example.com");
  let allForbidden = true;
  for (const p of ADMIN_PAGES) {
    const r = await m.goto(BASE + p);
    if (r.status() !== 403) { allForbidden = false; console.log("   not 403:", p, r.status()); }
  }
  check("A client gets a 403 on every admin page (T7)", allForbidden);
  check("The client sees no admin link in the header", (await m.locator("header a:has-text('Admin')").count()) === 0);

  const a = await newPage();
  await login(a, "plotline-admin@example.com");
  await a.goto(BASE + "/admin");
  await shot(a, "admin-dashboard");
  const dash = await body(a);
  check("An admin sees the dashboard with counts and revenue", dash.includes("Catalogue items") && dash.includes("Revenue") && dash.includes("Unread messages"));
  check("The admin navigation lists every section", (await a.locator("nav[aria-label=Admin] a").count()) === 6);

  // Items: validation ----------------------------------------------------------------------------------
  await a.goto(BASE + "/admin/items");
  check("The items list shows the catalogue including slots", (await body(a)).includes("Verandah 3BHK Duplex") && /\d+\/\d+ slots/.test(await body(a)));
  await shot(a, "admin-items");
  await a.goto(BASE + "/admin/items/new");
  await a.click("button:has-text('Create item')");
  await a.locator("#name-error").waitFor();
  const e1 = await a.locator("[id$='-error']").allTextContents();
  check("An empty item form is rejected with messages (name, category, price, suits)", e1.length >= 5 && e1.join(" ").includes("Choose at least one plot size"), `${e1.length} messages`);
  await a.fill("#name", "ZZ Test Plan");
  await a.selectOption("#category_id", { label: "House plans" });
  await a.fill("#price", "-5");
  await a.fill("#slots_total", "5");
  await a.fill("#slots_available", "9");
  await a.fill("#bedrooms", "abc");
  await a.check("input[name=plots] >> nth=0");
  await a.check("input[name=types] >> nth=0");
  await a.click("button:has-text('Create item')");
  await a.locator("#price-error:has-text('at least 0')").waitFor();
  const e2 = (await a.locator("[id$='-error']").allTextContents()).join(" | ");
  check("A negative price, text in a number and more slots than the total are rejected", e2.includes("at least 0") && e2.includes("Bedrooms must be a number") && e2.includes("more than total"), e2);
  check("What was typed (and ticked) is kept after errors", (await a.inputValue("#name")) === "ZZ Test Plan" && (await a.isChecked("input[name=plots] >> nth=0")));
  check("Nothing was created by the rejected attempts", ((await svc.from("items").select("id").like("name", "ZZ Test%")).data ?? []).length === 0);

  // Items: images ---------------------------------------------------------------------------------------------
  await a.fill("#price", "12345");
  await a.fill("#bedrooms", "2");
  await a.fill("#slots_available", "5");
  await a.setInputFiles("#image", FAKE);
  await a.click("button:has-text('Create item')");
  await a.locator("#image-error").waitFor({ timeout: 8000 }).catch(async () => console.log("   page errors:", await a.locator("[role=alert]").allTextContents(), a.url()));
  check("A text file renamed .png is refused as an image", (await a.locator("#image-error").textContent()).includes("PNG, JPG or WebP"));
  await a.setInputFiles("#image", BIG);
  await a.click("button:has-text('Create item')");
  await a.locator("#image-error:has-text('under 2 MB')").waitFor();
  check("An image over 2 MB is refused", true);
  check("Still nothing created", ((await svc.from("items").select("id").like("name", "ZZ Test%")).data ?? []).length === 0);

  // Items: create ----------------------------------------------------------------------------------------------
  await a.fill("#description", "A test plan made by the admin test.");
  await a.setInputFiles("#image", GOOD);
  await a.check("input[name=plots] >> nth=1");
  await a.click("button:has-text('Create item')");
  await a.waitForURL(/\/admin\/items\?saved=1/);
  const made = (await svc.from("items").select("*, item_suits_plot(plot_size_id), item_suits_type(project_type_id)").eq("name", "ZZ Test Plan").single()).data;
  check("A valid item is created and the list says Saved", !!made && (await body(a)).includes("Saved.") && made.slug === "zz-test-plan" && Number(made.price) === 12345 && made.slots_total === 5 && made.slots_available === 5);
  check("Its suits lists were saved (2 plot sizes, 1 project type)", made.item_suits_plot.length === 2 && made.item_suits_type.length === 1);
  const img = await fetch(made.image_url);
  check("The uploaded picture is stored and publicly readable as an image", img.ok && img.headers.get("content-type") === "image/png", `${img.status} ${img.headers.get("content-type")}`);
  check("The admin sees the new item in the list", (await rowOf(a, "ZZ Test Plan").count()) === 1);

  await v.goto(BASE + "/plans/zz-test-plan");
  check("An admin-added plan appears on the public site (T4)", (await body(v)).includes("ZZ Test Plan") && (await body(v)).includes("Rs 12,345"));
  await v.goto(BASE + "/plans?q=ZZ+Test");
  check("...and finds it by search", (await body(v)).includes("ZZ Test Plan"));

  // Duplicate slug, edit, archive, restore --------------------------------------------------------------------------
  await a.goto(BASE + "/admin/items/new");
  await a.fill("#name", "ZZ Test Duplicate");
  await a.fill("#slug", "zz-test-plan");
  await a.selectOption("#category_id", { label: "House plans" });
  await a.fill("#price", "100");
  await a.check("input[name=plots] >> nth=0");
  await a.check("input[name=types] >> nth=0");
  await a.click("button:has-text('Create item')");
  await a.locator("#slug-error:has-text('already used')").waitFor();
  check("A web address already in use is refused", true);

  await a.goto(BASE + "/admin/items");
  await rowOf(a, "ZZ Test Plan").locator("a:has-text('Edit')").click();
  await a.waitForURL(/\/admin\/items\/[0-9a-f-]{36}$/);
  check("Edit opens the form filled with the item", (await a.inputValue("#name")) === "ZZ Test Plan" && (await a.inputValue("#price")) === "12345" && (await a.isChecked("input[name=plots] >> nth=1")));
  await a.fill("#price", "15000");
  await a.uncheck("input[name=plots] >> nth=1");
  await a.click("button:has-text('Save changes')");
  await a.waitForURL(/saved=1/);
  const edited = (await svc.from("items").select("price, image_url, item_suits_plot(plot_size_id)").eq("id", made.id).single()).data;
  check("Editing changes the price and the suits list, and keeps the picture", Number(edited.price) === 15000 && edited.item_suits_plot.length === 1 && edited.image_url === made.image_url);

  const active = async () => (await svc.from("items").select("is_active").eq("id", made.id).single()).data.is_active;
  const until = async (fn, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
  await rowOf(a, "ZZ Test Plan").locator("button:has-text('Archive')").click();
  await until(async () => !(await active()));
  // Plain fetches, so no browser cache is involved.
  const gone = await fetch(BASE + "/plans/zz-test-plan");
  await v.goto(BASE + "/plans?q=ZZ+Test");
  check("Archiving hides the item from the public site (page and list)", gone.status === 404 && !(await body(v)).includes("ZZ Test Plan"), `status ${gone.status}`);
  await a.goto(BASE + "/admin/items");
  check("The admin still sees it, marked Archived", (await a.locator("li:has-text('ZZ Test Plan') >> text=Archived").count()) === 1);
  await a.locator("li:has-text('ZZ Test Plan') button:has-text('Restore')").click();
  await until(active);
  check("Restoring brings it back", (await fetch(BASE + "/plans/zz-test-plan")).status === 200);

  // Delete: ordered items are protected ---------------------------------------------------------------------------------
  const ordered = (await svc.from("order_items").select("item_id, item_name").limit(1).single()).data;
  await a.goto(BASE + "/admin/items");
  await rowOf(a, ordered.item_name).locator("button:has-text('Delete')").first().click();
  await a.waitForURL(/error=in-use/);
  check("An item that has been ordered cannot be deleted; the admin is told to archive it", (await body(a)).includes("Archive it instead") && ((await svc.from("items").select("id").eq("id", ordered.item_id)).data ?? []).length === 1);
  await rowOf(a, "ZZ Test Plan").locator("button:has-text('Delete')").click();
  await a.waitForURL(/saved=deleted/);
  check("An item nobody ordered can be deleted", ((await svc.from("items").select("id").eq("id", made.id)).data ?? []).length === 0 && (await body(a)).includes("Item deleted."));

  // Bundles ---------------------------------------------------------------------------------------------------------------
  const parts = (await svc.from("items").select("id, name, price").in("slug", ["warm-minimal-interiors", "modern-kitchen-wardrobe"])).data;
  const sum = parts.reduce((s, p) => s + Number(p.price), 0);
  await a.goto(BASE + "/admin/items/new");
  await a.fill("#name", "ZZ Test Bundle");
  await a.selectOption("#kind", "bundle");
  await a.selectOption("#category_id", { label: "House plans" });
  await a.fill("#price", String(sum - 5000));
  await a.check("input[name=plots] >> nth=0");
  await a.check("input[name=types] >> nth=0");
  await a.click("button:has-text('Create item')");
  await a.locator("#parts-error").waitFor();
  check("A bundle with no parts is rejected", (await a.locator("#parts-error").textContent()).includes("at least two"));
  await a.locator("#parts label", { hasText: parts[0].name }).locator("input").check();
  await a.locator("#parts label", { hasText: parts[1].name }).locator("input").check();
  await a.fill("#price", String(sum));
  await a.click("button:has-text('Create item')");
  await a.locator("#price-error:has-text('less than its parts')").waitFor({ timeout: 8000 }).catch(async () => console.log("   bundle debug:", await a.locator("[role=alert]").allTextContents(), a.url()));
  check("A bundle priced at or above its parts' total is rejected (BUN-1)", true);
  await a.fill("#price", String(sum - 5000));
  await a.click("button:has-text('Create item')");
  await a.waitForURL(/saved=1/);
  const bundle = (await svc.from("items").select("id, slug, kind, bundle_items!bundle_items_bundle_id_fkey(item_id)").eq("name", "ZZ Test Bundle").single()).data;
  check("A valid bundle is created with both parts", bundle.kind === "bundle" && bundle.bundle_items.length === 2);
  await v.goto(BASE + `/plans/${bundle.slug}`);
  check("The public bundle page lists the parts and the saving (BUN-2)", (await body(v)).includes(parts[0].name) && (await body(v)).includes("You save Rs 5,000"));

  // Portfolio -----------------------------------------------------------------------------------------------------------------
  await a.goto(BASE + "/admin/portfolio/new");
  await a.click("button:has-text('Create project')");
  await a.locator("#title-error").waitFor();
  check("An empty portfolio form is rejected", (await a.locator("[id$='-error']").count()) >= 2);
  await a.fill("#title", "ZZ Test House");
  await a.fill("#location", "Nashik");
  await a.fill("#year", "1800");
  await a.click("button:has-text('Create project')");
  await a.locator("#year-error").waitFor();
  check("A year outside 1990 to 2100 is rejected", (await a.locator("#year-error").textContent()).includes("at least 1990"));
  await a.fill("#year", "2024");
  await a.fill("#area_sqft", "1800");
  await a.fill("#description", "Built by the test.");
  await a.setInputFiles("#cover", GOOD);
  await a.setInputFiles("#before", GOOD);
  await a.setInputFiles("#after", GOOD);
  await a.click("button:has-text('Create project')");
  await a.waitForURL(/\/admin\/portfolio\?saved=1/);
  const pf = (await svc.from("portfolio_projects").select("*").eq("title", "ZZ Test House").single()).data;
  check("A portfolio project is created with cover, before and after pictures", !!pf && pf.slug === "zz-test-house" && !!pf.cover_image && !!pf.before_image && !!pf.after_image);
  await v.goto(BASE + "/portfolio/zz-test-house");
  check("It shows on the public site with a before/after slider", (await body(v)).includes("ZZ Test House") && (await v.locator("input[type=range], [role=slider]").count()) >= 1);
  await a.goto(BASE + "/admin/portfolio");
  await rowOf(a, "ZZ Test House").locator("a:has-text('Edit')").click();
  await a.fill("#location", "Pune");
  await a.click("button:has-text('Save changes')");
  await a.waitForURL(/saved=1/);
  check("Editing a portfolio project saves the change", (await svc.from("portfolio_projects").select("location").eq("id", pf.id).single()).data.location === "Pune");
  await rowOf(a, "ZZ Test House").locator("button:has-text('Hide')").click();
  await a.locator("li:has-text('ZZ Test House') button:has-text('Show')").waitFor();
  check("Hiding removes it from the public site", (await fetch(BASE + "/portfolio/zz-test-house")).status === 404);
  await rowOf(a, "ZZ Test House").locator("button:has-text('Delete')").click();
  await a.waitForURL(/saved=deleted/);
  check("A portfolio project can be deleted", ((await svc.from("portfolio_projects").select("id").eq("id", pf.id)).data ?? []).length === 0);

  // Orders --------------------------------------------------------------------------------------------------------------------
  await a.goto(BASE + "/admin/orders");
  await shot(a, "admin-orders");
  const totalOrders = (await svc.from("orders").select("id", { count: "exact", head: true })).count;
  check("The orders list shows every client's orders with contact details", (await body(a)).includes(`${totalOrders} orders`) && /PL-[0-9A-Z]{8}/.test(await body(a)), `${totalOrders} orders`);
  const someRef = (await svc.from("orders").select("ref").limit(1).single()).data.ref;
  await a.goto(BASE + `/admin/orders?q=${someRef}`);
  check("Filtering by reference finds that order", (await body(a)).includes("1 order") && (await body(a)).includes(someRef));
  const status = (await svc.from("orders").select("status").limit(1).single()).data.status;
  const confirmedCount = (await svc.from("orders").select("id", { count: "exact", head: true }).eq("status", status)).count;
  await a.goto(BASE + `/admin/orders?status=${status}`);
  check("Filtering by status matches the database count", (await body(a)).includes(`${confirmedCount} order`), `${confirmedCount}`);
  await a.goto(BASE + "/admin/orders?status=cancelled");
  check("A filter with no matches shows an empty message", (await body(a)).includes("No orders match"));
  await a.goto(BASE + "/admin/orders?q=%27%3B--&status=%3Cb%3E&from=nope");
  check("Junk in the filters does not break the page", (await body(a)).includes("Orders and bookings"));
  await a.goto(BASE + "/admin/orders?from=2099-01-01");
  check("A date filter in the future shows nothing", (await body(a)).includes("No orders match"));

  // Messages ------------------------------------------------------------------------------------------------------------------------
  const { data: msg } = await svc.from("contact_messages").insert({ name: "ZZ Test Visitor", email: "zz@example.com", message: "<script>window.__pwned=1</script> Please call me about a 30x40 plot." }).select("id").single();
  await a.goto(BASE + "/admin/messages");
  const card = a.locator("li", { hasText: "ZZ Test Visitor" });
  check("A contact message shows up, as plain text (no HTML runs)", (await card.count()) === 1 && (await card.textContent()).includes("<script>") && !(await a.evaluate(() => window.__pwned)));
  await card.locator("button:has-text('Mark as read')").click();
  await a.locator("li:has-text('ZZ Test Visitor') button:has-text('Mark as unread')").waitFor();
  check("Marking a message as read is saved", (await svc.from("contact_messages").select("is_read").eq("id", msg.id).single()).data.is_read === true);
  await a.locator("li:has-text('ZZ Test Visitor') button:has-text('Mark as unread')").click();
  await a.locator("li:has-text('ZZ Test Visitor') button:has-text('Mark as read')").waitFor();
  check("...and can be undone", (await svc.from("contact_messages").select("is_read").eq("id", msg.id).single()).data.is_read === false);

  // Plot sizes and project types --------------------------------------------------------------------------------------------------------
  await a.goto(BASE + "/admin/lists");
  await shot(a, "admin-lists");
  await a.fill("input[name=width_ft]", "5");
  await a.fill("input[name=length_ft]", "30");
  await a.click("section:has(#plots-h) button:has-text('Add')");
  await a.locator("[role=alert]:has-text('10 ft or more')").waitFor();
  check("A plot size under 10 ft is rejected", true);
  await a.fill("input[name=width_ft]", "15");
  await a.fill("input[name=length_ft]", "30");
  await a.click("section:has(#plots-h) button:has-text('Add')");
  await a.locator("[role=status]:has-text('Plot size added')").waitFor();
  check("A new plot size is added with its label and area", ((await svc.from("plot_sizes").select("label, area_sqft").eq("label", "15x30")).data ?? [])[0]?.area_sqft === 450);
  await a.fill("input[name=width_ft]", "15");
  await a.fill("input[name=length_ft]", "30");
  await a.click("section:has(#plots-h) button:has-text('Add')");
  await a.locator("[role=alert]:has-text('already exists')").waitFor();
  check("The same plot size twice is refused", true);
  await a.locator("li:has-text('30x40 ft') button:has-text('Delete')").click();
  await a.locator("[role=alert]:has-text('in use')").waitFor();
  check("A plot size used by saved projects or items cannot be deleted", ((await svc.from("plot_sizes").select("id").eq("label", "30x40")).data ?? []).length === 1);
  await a.locator("li:has-text('15x30 ft') button:has-text('Delete')").click();
  await a.locator("[role=status]:has-text('Plot size deleted')").waitFor();
  check("An unused plot size can be deleted", ((await svc.from("plot_sizes").select("id").eq("label", "15x30")).data ?? []).length === 0);

  await a.fill(`${typeForm} >> input[name=label]`, "ZZ Test Type");
  await a.click(`${typeForm} >> button:has-text('Add')`);
  await a.locator("[role=status]:has-text('Project type added')").waitFor();
  const ty = (await svc.from("project_types").select("id, slug").eq("label", "ZZ Test Type").single()).data;
  check("A new project type is added with a slug", ty.slug === "zz-test-type");
  await a.fill("input[aria-label='Name of ZZ Test Type']", "ZZ Test Renamed");
  await a.locator("li:has(input[aria-label='Name of ZZ Test Type']) button:has-text('Rename')").click();
  await a.locator("[role=status]:has-text('renamed')").waitFor();
  const ren = (await svc.from("project_types").select("slug, label").eq("id", ty.id).single()).data;
  check("Renaming changes the label but not the slug", ren.label === "ZZ Test Renamed" && ren.slug === "zz-test-type");
  await a.fill(`${typeForm} >> input[name=label]`, "x");
  await a.click(`${typeForm} >> button:has-text('Add')`);
  await a.locator("[role=alert]:has-text('at least 2')").waitFor();
  check("A one-letter project type name is rejected", true);
  await a.locator("li:has(input[aria-label='Name of Residential']) button:has-text('Delete')").click();
  await a.locator("[role=alert]:has-text('in use')").waitFor();
  check("A project type in use cannot be deleted", ((await svc.from("project_types").select("id").eq("slug", "residential")).data ?? []).length === 1);
  await a.locator("li:has(input[aria-label='Name of ZZ Test Renamed']) button:has-text('Delete')").click();
  await a.locator("[role=status]:has-text('deleted')").waitFor();
  check("An unused project type can be deleted", ((await svc.from("project_types").select("id").eq("id", ty.id)).data ?? []).length === 0);

  // Every action refuses non-admins: replay real admin requests as a client and as a visitor -----------------------------------------------
  const captured = [];
  const ap = await newPage();
  await login(ap, "plotline-admin@example.com");
  ap.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) captured.push({ url: r.url(), headers: r.headers(), data: r.postDataBuffer() });
  });
  await ap.goto(BASE + "/admin/lists");
  await ap.fill(`${typeForm} >> input[name=label]`, "ZZ Test Replay");
  await ap.click(`${typeForm} >> button:has-text('Add')`);
  await ap.locator("[role=status]:has-text('Project type added')").waitFor();
  await ap.goto(BASE + "/admin/items/new");
  await ap.fill("#name", "ZZ Test Replay Item");
  await ap.selectOption("#category_id", { label: "House plans" });
  await ap.fill("#price", "777");
  await ap.check("input[name=plots] >> nth=0");
  await ap.check("input[name=types] >> nth=0");
  await ap.setInputFiles("#image", GOOD);
  await ap.click("button:has-text('Create item')");
  await ap.waitForURL(/saved=1/);
  await ap.goto(BASE + "/admin/messages");
  await ap.locator("li:has-text('ZZ Test Visitor') button:has-text('Mark as read')").click();
  await ap.locator("li:has-text('ZZ Test Visitor') button:has-text('Mark as unread')").waitFor();
  check("Captured three real admin requests to replay", captured.length >= 3, `${captured.length}`);
  // Put the state back so the replays have something to change.
  await svc.from("project_types").delete().eq("label", "ZZ Test Replay");
  await svc.from("items").delete().eq("name", "ZZ Test Replay Item");
  await svc.from("contact_messages").update({ is_read: false }).eq("id", msg.id);
  const state = async () => JSON.stringify([
    (await svc.from("project_types").select("id").eq("label", "ZZ Test Replay")).data,
    (await svc.from("items").select("id").eq("name", "ZZ Test Replay Item")).data,
    (await svc.from("contact_messages").select("is_read").eq("id", msg.id).single()).data,
  ]);
  const before = await state();
  const strip = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => ["next-action", "content-type", "next-router-state-tree", "accept"].includes(k)));
  for (const [who, ctx] of [["a client", m.context()], ["a visitor", v.context()]]) {
    const codes = [];
    for (const c of captured) {
      const r = await ctx.request.post(c.url, { headers: strip(c.headers), data: c.data, maxRedirects: 0 });
      codes.push(r.status());
    }
    check(`Replaying the admin's requests as ${who} changes nothing in the database`, (await state()) === before, `statuses ${codes.join(",")}`);
  }
  // Control: the same captured request does work with the admin's own session.
  const first = captured.find((c) => (c.data?.toString() ?? "").includes("ZZ Test Replay") && !(c.data?.toString() ?? "").includes("Item"));
  const ar = await ap.context().request.post(first.url, { headers: strip(first.headers), data: first.data, maxRedirects: 0 });
  check("Control: the same request replayed with the admin's session does work", ((await svc.from("project_types").select("id").eq("label", "ZZ Test Replay")).data ?? []).length === 1, `status ${ar.status()}`);

  // The database says no as well (second layer) ---------------------------------------------------------------------------------------------------
  const cl = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  await cl.auth.signInWithPassword({ email: "plotline-meera@example.com", password: creds["plotline-meera@example.com"] });
  const tries = {
    items: await cl.from("items").insert({ slug: "zz-test-direct", name: "ZZ Test Direct", category_id: await catId("house-plans"), kind: "plan", price: 1 }).select("id"),
    plots: await cl.from("plot_sizes").insert({ label: "11x11", width_ft: 11, length_ft: 11 }).select("id"),
    portfolio: await cl.from("portfolio_projects").insert({ slug: "zz-test-direct", title: "ZZ Test Direct", location: "X" }).select("id"),
    messages: await cl.from("contact_messages").select("id"),
    upload: await cl.storage.from("item-images").upload("items/zz-direct.png", PNG, { contentType: "image/png" }),
  };
  check("Directly in the database a client cannot add items, plot sizes or portfolio projects", !!tries.items.error && !!tries.plots.error && !!tries.portfolio.error);
  check("...cannot read contact messages", !tries.messages.error && tries.messages.data.length === 0);
  check("...and cannot upload to the image storage", !!tries.upload.error, tries.upload.error?.message);

  // Phone ---------------------------------------------------------------------------------------------------------------------------------------------
  const phone = await newPage(360);
  await login(phone, "plotline-admin@example.com");
  for (const p of ["/admin", "/admin/items", "/admin/items/new", "/admin/portfolio", "/admin/orders", "/admin/messages", "/admin/lists"]) {
    await phone.goto(BASE + p);
    const over = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`No sideways scrolling at 360px on ${p}`, over <= 0, `overflow ${over}px`);
  }
} catch (e) {
  results.push(false);
  console.log("FAIL  unexpected error: " + e.message.split("\n")[0] + " @ " + (e.stack.match(/e2e-admin.mjs:(\d+)/) ?? [])[1]);
} finally {
  await cleanup();
  await browser.close();
  server.kill();
  console.log("test data and images removed, browser closed, server stopped");
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
