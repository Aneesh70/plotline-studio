// Checks the matching rule, the filter parsing and the suits data against a hand-written answer key.
// Run:  npm run verify:catalog
// The answer key below was worked out from scripts/seed-data.mjs by hand, so the code is
// not being checked against itself.

import { createClient } from "@supabase/supabase-js";
import { suitsProject } from "../src/lib/suit.ts";
import { parsePlanFilters } from "../src/lib/plan-params.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

// The rule ------------------------------------------------------------------------------
const s = { plots: ["30x40", "30x50"], types: ["residential"] };
check("Suits when plot and type both match", suitsProject(s, { plot: "30x40", type: "residential" }));
check("Does not suit when only the plot matches", !suitsProject(s, { plot: "30x40", type: "commercial" }));
check("Does not suit when only the type matches", !suitsProject(s, { plot: "25x50", type: "residential" }));
check("Does not suit when neither matches", !suitsProject(s, { plot: "20x30", type: "interior" }));
check("An item with an empty suits list suits nothing", !suitsProject({ plots: [], types: [] }, { plot: "30x40", type: "residential" }));
check("Plot sizes are matched exactly (30x4 is not 30x40)", !suitsProject(s, { plot: "30x4", type: "residential" }));

// Address parsing -----------------------------------------------------------------------
const p = parsePlanFilters({ q: "  villa  ", category: "house-plans", min: "1,000", max: "50000", beds: "3", sort: "price_asc", plot: "30x40", type: "residential", fit: "1" });
check("Good filter values are read", p.q === "villa" && p.category === "house-plans" && p.min === 1000 && p.max === 50000 && p.beds === 3 && p.sort === "price_asc" && p.plot === "30x40" && p.type === "residential" && p.fit === true);
const bad = parsePlanFilters({ q: "x".repeat(500), category: "Bad Category!", min: "-5", max: "abc", beds: "99", sort: "drop table", plot: "../etc", type: "<script>", fit: "yes" });
check("Bad values are dropped, not trusted", bad.q.length === 80 && !bad.category && bad.min === undefined && bad.max === undefined && bad.beds === undefined && bad.sort === "recommended" && !bad.plot && !bad.type && bad.fit === false, JSON.stringify(bad).slice(0, 120));
check("Repeated values use the first", parsePlanFilters({ q: ["a", "b"] }).q === "a");
check("Empty values count as not set", parsePlanFilters({ min: "", max: "" }).min === undefined);
check("A decimal price is dropped", parsePlanFilters({ min: "1.5" }).min === undefined);

// Answer key ----------------------------------------------------------------------------
const CONSULT = ["architect-consultation-1h", "plot-feasibility-review", "design-brief-workshop"];
const KEY = {
  "30x40|residential": ["aangan-2bhk-courtyard", "verandah-3bhk-duplex", "warm-minimal-interiors", "modern-kitchen-wardrobe", "courtyard-garden-pack", "front-yard-entry-design", "full-home-bundle-30x40", ...CONSULT],
  "25x40|commercial": ["clinic-layout-plan", "office-fitout-essentials", ...CONSULT],
  "25x50|residential": ["prakash-3bhk-north-light", "sadan-3bhk-single-floor", "modern-kitchen-wardrobe", "front-yard-entry-design", ...CONSULT],
  "20x30|residential": ["terrace-1bhk-compact", "compact-smart-interiors", "terrace-garden-kit", "starter-home-bundle-20x30", ...CONSULT],
  "60x90|landscape": ["villa-landscape-master", ...CONSULT],
  "40x60|commercial": [...CONSULT],
};

const { data: rows, error } = await svc
  .from("items")
  .select("slug, item_suits_plot(plot_sizes(label)), item_suits_type(project_types(slug))")
  .eq("is_active", true);
if (error) { console.error(error.message); process.exit(1); }
const items = rows.map((r) => ({
  slug: r.slug,
  suits: { plots: r.item_suits_plot.map((x) => x.plot_sizes.label), types: r.item_suits_type.map((x) => x.project_types.slug) },
}));
check("Every active item has at least one plot and one project type", items.every((i) => i.suits.plots.length && i.suits.types.length), `${items.length} items`);

for (const [key, expected] of Object.entries(KEY)) {
  const [plot, type] = key.split("|");
  const got = items.filter((i) => suitsProject(i.suits, { plot, type })).map((i) => i.slug).sort();
  const want = [...expected].sort();
  check(`Suits for ${plot} ${type}: exactly the ${want.length} expected items`, JSON.stringify(got) === JSON.stringify(want),
    JSON.stringify(got) === JSON.stringify(want) ? "" : `got ${got.length}: missing ${want.filter((x) => !got.includes(x))}, extra ${got.filter((x) => !want.includes(x))}`);
}
const single = items.find((i) => i.slug === "prakash-3bhk-north-light");
check("One plan is drawn for a single plot size only (25x50)", single.suits.plots.length === 1 && single.suits.plots[0] === "25x50");

// Saved projects are private ---------------------------------------------------------------
const creds = Object.fromEntries(
  (await import("node:fs")).readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);
const meera = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
await meera.auth.signInWithPassword({ email: "plotline-meera@example.com", password: creds["plotline-meera@example.com"] });
const mine = await meera.from("projects").select("id,city");
check("A client can read only their own saved projects", !mine.error && mine.data.length >= 1 && mine.data.every((r) => r.city === "Pune"), `rows=${mine.data?.length}`);
const rahulProject = (await svc.from("projects").select("id,city").eq("city", "Nagpur").single()).data;
const peek = await meera.from("projects").select("id").eq("id", rahulProject.id);
check("A client cannot read another client's project", !peek.error && peek.data.length === 0);
const tamper = await meera.from("projects").update({ city: "Hacked" }).eq("id", rahulProject.id).select("id");
const after = (await svc.from("projects").select("city").eq("id", rahulProject.id).single()).data.city;
check("A client cannot change another client's project", after === "Nagpur", `city=${after}, ${tamper.error?.message ?? "0 rows changed"}`);
const del = await meera.from("projects").delete().eq("id", rahulProject.id).select("id");
const still = (await svc.from("projects").select("id").eq("id", rahulProject.id)).data.length;
check("A client cannot delete another client's project", still === 1, del.error?.message ?? "0 rows deleted");
const second = await meera.from("projects").insert({ user_id: rahulProject.id, project_type_id: (await svc.from("project_types").select("id").limit(1).single()).data.id, city: "X", plot_size_id: (await svc.from("plot_sizes").select("id").limit(1).single()).data.id, floors: 1, budget: 500000 });
check("A client cannot create a project for someone else", !!second.error, second.error?.message);
const badFloors = await meera.from("projects").insert({ user_id: (await svc.from("profiles").select("id").eq("email", "plotline-meera@example.com").single()).data.id, project_type_id: (await svc.from("project_types").select("id").limit(1).single()).data.id, city: "X", plot_size_id: (await svc.from("plot_sizes").select("id").limit(1).single()).data.id, floors: 0, budget: 500000 });
check("The database refuses 0 floors even if the form is bypassed", !!badFloors.error, badFloors.error?.message);

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
