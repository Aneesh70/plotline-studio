// Seeds the Space Designers database and generates placeholder illustrations.
//
// Run:  npm run seed
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
// Safe to run again: rows are matched by slug, label or ref and updated in place.
// NOTE: re-running resets slot counts on seeded items to their starting values.
// Demo account passwords are generated on first creation and saved to
// seed-credentials.local.txt, which is gitignored. They are never printed.

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { art } from "./svg-art.mjs";
import {
  plotSizes, projectTypes, categories, items, bundles, portfolio,
  portfolioWithBeforeAfter, demoUsers, demoProjects, demoReviews, verandahSummary,
} from "./seed-data.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const must = ({ data, error }, what) => {
  if (error) {
    console.error(`FAILED: ${what}: ${error.message}`);
    if (/relation .* does not exist|schema cache/i.test(error.message)) {
      console.error("The tables are missing. Run supabase/migrations/0001 to 0003 in the Supabase SQL editor first.");
    }
    process.exit(1);
  }
  return data;
};

// 1. Illustrations -------------------------------------------------------------
mkdirSync("public/images/items", { recursive: true });
mkdirSync("public/images/portfolio", { recursive: true });
const write = (path, svg) => writeFileSync(path, svg);

for (const it of items) {
  write(`public/images/items/${it[0]}.svg`, art(it[12], it[0], it[1]));
}
for (const b of bundles) write(`public/images/items/${b.slug}.svg`, art("house", b.slug, b.name));
for (const p of portfolio) {
  write(`public/images/portfolio/${p.slug}.svg`, art(p.art, p.slug, p.title));
  if (portfolioWithBeforeAfter.includes(p.slug)) {
    write(`public/images/portfolio/${p.slug}-before.svg`, art("before", p.slug, `${p.title}, before`));
    write(`public/images/portfolio/${p.slug}-after.svg`, art(p.art, p.slug, `${p.title}, after`));
  }
}
console.log("illustrations written");

// 2. Lookups -------------------------------------------------------------------
must(await sb.from("plot_sizes").upsert(plotSizes, { onConflict: "label" }), "plot_sizes");
must(await sb.from("project_types").upsert(projectTypes, { onConflict: "slug" }), "project_types");
must(await sb.from("categories").upsert(categories, { onConflict: "slug" }), "categories");

const plotId = Object.fromEntries(must(await sb.from("plot_sizes").select("id,label"), "read plot_sizes").map((r) => [r.label, r.id]));
const typeId = Object.fromEntries(must(await sb.from("project_types").select("id,slug"), "read project_types").map((r) => [r.slug, r.id]));
const catId = Object.fromEntries(must(await sb.from("categories").select("id,slug"), "read categories").map((r) => [r.slug, r.id]));

// 3. Items ---------------------------------------------------------------------
const itemRows = items.map(([slug, name, cat, kind, price, area, beds, floors, total, avail, , , , description]) => ({
  slug, name, category_id: catId[cat], kind, price, area_sqft: area, bedrooms: beds, floors,
  description, image_url: `/images/items/${slug}.svg`, slots_total: total, slots_available: avail, is_active: true,
}));
must(await sb.from("items").upsert(itemRows, { onConflict: "slug" }), "items");

// Bundles are items too. Their suits are the plots shared by all parts.
const suitsBySlug = Object.fromEntries(items.map((it) => [it[0], { plots: it[10], types: it[11] }]));
const sumBySlug = Object.fromEntries(items.map((it) => [it[0], it[4]]));
const bundleRows = bundles.map((b) => ({
  slug: b.slug, name: b.name, category_id: catId["house-plans"], kind: "bundle", price: b.price,
  description: b.description, image_url: `/images/items/${b.slug}.svg`, slots_total: b.slots[0], slots_available: b.slots[1], is_active: true,
}));
for (const b of bundles) {
  const sum = b.parts.reduce((s, p) => s + sumBySlug[p], 0);
  if (b.price >= sum) throw new Error(`Bundle ${b.slug} must cost less than its parts (${b.price} vs ${sum})`);
}
must(await sb.from("items").upsert(bundleRows, { onConflict: "slug" }), "bundles");

const itemId = Object.fromEntries(must(await sb.from("items").select("id,slug,price,name"), "read items").map((r) => [r.slug, r]));

// 4. Suits lists ---------------------------------------------------------------
const plotRows = [];
const typeRows = [];
for (const it of items) {
  const slug = it[0];
  const plots = it[10] === "ALL" ? plotSizes.map((p) => p.label) : it[10];
  const types = it[11] === "ALL" ? projectTypes.map((t) => t.slug) : it[11];
  for (const p of plots) plotRows.push({ item_id: itemId[slug].id, plot_size_id: plotId[p] });
  for (const t of types) typeRows.push({ item_id: itemId[slug].id, project_type_id: typeId[t] });
}
const bundleLinkRows = [];
for (const b of bundles) {
  const shared = b.parts
    .map((p) => (suitsBySlug[p].plots === "ALL" ? plotSizes.map((x) => x.label) : suitsBySlug[p].plots))
    .reduce((a, c) => a.filter((x) => c.includes(x)));
  for (const p of shared) plotRows.push({ item_id: itemId[b.slug].id, plot_size_id: plotId[p] });
  for (const t of ["residential", "interior", "landscape"]) typeRows.push({ item_id: itemId[b.slug].id, project_type_id: typeId[t] });
  for (const part of b.parts) bundleLinkRows.push({ bundle_id: itemId[b.slug].id, item_id: itemId[part].id });
}
const allIds = Object.values(itemId).map((r) => r.id);
must(await sb.from("item_suits_plot").delete().in("item_id", allIds), "clear suits_plot");
must(await sb.from("item_suits_type").delete().in("item_id", allIds), "clear suits_type");
must(await sb.from("bundle_items").delete().in("bundle_id", bundles.map((b) => itemId[b.slug].id)), "clear bundle_items");
must(await sb.from("item_suits_plot").insert(plotRows), "item_suits_plot");
must(await sb.from("item_suits_type").insert(typeRows), "item_suits_type");
must(await sb.from("bundle_items").insert(bundleLinkRows), "bundle_items");

// 5. Portfolio -----------------------------------------------------------------
const portfolioType = { house: "residential", interior: "interior", landscape: "landscape", commercial: "commercial" };
must(
  await sb.from("portfolio_projects").upsert(
    portfolio.map((p) => {
      const ba = portfolioWithBeforeAfter.includes(p.slug);
      return {
        slug: p.slug, title: p.title, location: p.location, area_sqft: p.area_sqft, year: p.year,
        project_type_id: typeId[portfolioType[p.art]],
        description: p.description, cover_image: `/images/portfolio/${p.slug}.svg`,
        before_image: ba ? `/images/portfolio/${p.slug}-before.svg` : null,
        after_image: ba ? `/images/portfolio/${p.slug}-after.svg` : null,
        is_active: true,
      };
    }),
    { onConflict: "slug" },
  ),
  "portfolio_projects",
);

// 6. Demo users ----------------------------------------------------------------
const existing = new Map();
for (let page = 1; ; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) { console.error("FAILED: list users:", error.message); process.exit(1); }
  for (const u of data.users) existing.set(u.email, u.id);
  if (data.users.length < 200) break;
}
const userId = {};
const credFile = "seed-credentials.local.txt";
for (const u of demoUsers) {
  if (existing.has(u.email)) { userId[u.key] = existing.get(u.email); continue; }
  const password = randomBytes(9).toString("base64url") + "aA1!";
  const { data, error } = await sb.auth.admin.createUser({
    email: u.email, password, email_confirm: true, user_metadata: { full_name: u.name },
  });
  if (error) { console.error(`FAILED: create ${u.email}: ${error.message}`); process.exit(1); }
  userId[u.key] = data.user.id;
  if (!existsSync(credFile)) writeFileSync(credFile, "Space Designers demo accounts. Local only, never commit.\n");
  appendFileSync(credFile, `${u.role}\t${u.email}\t${password}\n`);
}
for (const u of demoUsers) {
  must(await sb.from("profiles").update({ role: u.role, full_name: u.name }).eq("id", userId[u.key]), `profile ${u.key}`);
}

// 7. Demo projects -------------------------------------------------------------
for (const p of demoProjects) {
  const uid = userId[p.user];
  must(await sb.from("projects").delete().eq("user_id", uid).eq("name", p.name), "clear demo project");
  must(await sb.from("projects").insert({
    user_id: uid, name: p.name, project_type_id: typeId[p.type], city: p.city, pincode: p.pincode,
    plot_size_id: plotId[p.plot], floors: p.floors, budget: p.budget, is_active: p.active,
  }), "demo project");
}

// 8. Demo orders and reviews ---------------------------------------------------
let n = 0;
for (const [who, slug, rating, body] of demoReviews) {
  n += 1;
  const ref = `PL-SEED${String(n).padStart(4, "0")}`;
  const item = itemId[slug];
  const u = demoUsers.find((d) => d.key === who);
  const order = must(await sb.from("orders").upsert({
    ref, user_id: userId[who], total: item.price, status: "completed", payment_status: "paid",
    full_name: u.name, city: "Pune",
  }, { onConflict: "ref" }).select("id").single(), `order ${ref}`);
  must(await sb.from("order_items").delete().eq("order_id", order.id), "clear order_items");
  must(await sb.from("order_items").insert({
    order_id: order.id, item_id: item.id, item_name: item.name, price_at_purchase: item.price, quantity: 1,
  }), "order_items");
  must(await sb.from("reviews").upsert({ user_id: userId[who], item_id: item.id, rating, body }, { onConflict: "user_id,item_id" }), "review");
}
must(await sb.from("review_summaries").upsert({
  item_id: itemId["verandah-3bhk-duplex"].id, ...verandahSummary,
  review_count_at_generation: demoReviews.filter((r) => r[1] === "verandah-3bhk-duplex").length,
}, { onConflict: "item_id" }), "review_summaries");

// 9. Report --------------------------------------------------------------------
const count = async (t) => (await sb.from(t).select("*", { count: "exact", head: true })).count;
console.log("\nSeed complete:");
for (const t of ["plot_sizes", "project_types", "categories", "items", "item_suits_plot", "item_suits_type", "bundle_items", "portfolio_projects", "profiles", "projects", "orders", "reviews", "review_summaries"]) {
  console.log(`  ${t}: ${await count(t)}`);
}
if (existsSync(credFile)) console.log(`\nNew demo logins are in ${credFile} (local file, not committed).`);
