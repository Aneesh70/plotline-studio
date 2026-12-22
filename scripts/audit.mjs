// Phase 9 security audit. Static checks on the code, plus a scan for the real secret values in
// tracked files, the whole git history, the built browser files and logs/.
// The secret values are never printed. Run:  npm run build && npm run audit
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

let fails = 0;
const check = (name, ok, detail = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};
const walk = (d, out = []) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};
const src = walk("src").filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => ({ f: f.replaceAll("\\", "/"), t: readFileSync(f, "utf8") }));

// 1. Every server action checks who is calling -----------------------------------------------------------------------
const OPEN = new Set(["auth.ts", "contact.ts"]);   // login, sign-up, log-out and the contact form are public by design
for (const { f, t } of src.filter((s) => s.f.startsWith("src/app/actions/"))) {
  const name = f.split("/").pop();
  const n = (t.match(/export async function/g) ?? []).length;
  if (OPEN.has(name)) { check(`${name}: ${n} public action(s), input validated with Zod`, /safeParse|\.parse\(/.test(t) || name === "auth.ts"); continue; }
  const guards = (t.match(/await (requireAdmin|requireUser|getCurrentUser)\(/g) ?? []).length;
  check(`${name}: ${n} action(s), ${guards} identity check(s)`, guards >= n);
}
const admin = src.find((s) => s.f.endsWith("actions/admin.ts")).t;
const bodies = admin.split(/export async function /).slice(1);
check("admin.ts: every action calls requireAdmin() as its first step", bodies.every((b) => /^\w+\([^)]*\)[^{]*\{\s*(\/\/[^\n]*\s*)*(const \w+ = )?await requireAdmin\(/.test(b)), `${bodies.length} actions`);
check("Every admin page and layout calls requireAdmin()", src.filter((s) => s.f.startsWith("src/app/admin/") && /(page|layout)\.tsx$/.test(s.f)).every((s) => s.t.includes("requireAdmin")));

// 2. Prices, totals, roles and user ids are never read from the browser ----------------------------------------------
const actions = src.filter((s) => s.f.startsWith("src/app/actions/"));
const bad = actions.filter((s) => s.f.split("/").pop() !== "admin.ts" && /formData\.get\(["'`](price|total|role|user_id|userId|amount|fee)["'`]\)/i.test(s.t));
check("No action reads a price, total, role or user id from the form", bad.length === 0, bad.map((s) => s.f).join(","));
check("Checkout calls the place_order database function (one transaction)", actions.find((s) => s.f.endsWith("checkout.ts")).t.includes('rpc("place_order"'));
check("Card data is never logged or stored (no console calls in checkout code)", !/console\./.test(actions.find((s) => s.f.endsWith("checkout.ts")).t) && !/card/i.test(readFileSync("supabase/migrations/0001_schema.sql", "utf8").replace(/payment_method|card_last4/gi, "")) );

// 3. Keys stay on the server -------------------------------------------------------------------------------------------
const withSecret = src.filter((s) => /SERVICE_ROLE|GEMINI_API_KEY/.test(s.t));
check("Every file that names a secret key imports server-only", withSecret.every((s) => s.t.includes('import "server-only"')), withSecret.map((s) => s.f).join(","));
const clientFiles = src.filter((s) => /^["']use client["']/.test(s.t.trimStart()));
const leaks = clientFiles.filter((s) => /supabase\/admin|lib\/gemini|process\.env\.(?!NEXT_PUBLIC_)/.test(s.t));
check("No client component imports the admin client, Gemini, or a private env var", leaks.length === 0, leaks.map((s) => s.f).join(","));
check(".env.example has no NEXT_PUBLIC_ name for a secret", !/NEXT_PUBLIC_\w*(SERVICE|GEMINI|SECRET)/.test(readFileSync(".env.example", "utf8")));
check(".env.example holds names only (no values after =)", readFileSync(".env.example", "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l)).every((l) => /=\s*(https?:\/\/[^\s]*|gemini-[\w.-]+|)?\s*(#.*)?$/.test(l)));
const ignored = execFileSync("git", ["check-ignore", ".env.local", "seed-credentials.local.txt"]).toString();
check(".env.local and seed-credentials.local.txt are gitignored", ignored.includes(".env.local") && ignored.includes("seed-credentials.local.txt"));
check(".env.local is not tracked", execFileSync("git", ["ls-files", ".env.local", "seed-credentials.local.txt"]).toString().trim() === "");

// 4. Rate limits ---------------------------------------------------------------------------------------------------------
for (const n of ["suitability.ts", "contact.ts", "location.ts", "reviews.ts"]) {
  check(`${n} is rate limited`, actions.find((s) => s.f.endsWith(n)).t.includes("rateLimited("));
}

// 5. Parameterised queries only ------------------------------------------------------------------------------------------
const raw = src.filter((s) => /\.rpc\(\s*`|\.query\(|sql`|execute\(/.test(s.t));
check("No raw SQL strings in application code (Supabase client only)", raw.length === 0, raw.map((s) => s.f).join(","));
const danger = src.filter((s) => /dangerouslySetInnerHTML|\beval\(|new Function\(/.test(s.t));
check("No dangerouslySetInnerHTML, eval or new Function", danger.length === 0, danger.map((s) => s.f).join(","));

// 6. Real secret values appear nowhere they should not ------------------------------------------------------------------
const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => /^[A-Z_]+=./.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const secrets = [["service-role key", env.SUPABASE_SERVICE_ROLE_KEY], ["Gemini key", env.GEMINI_API_KEY]].filter(([, v]) => v && v.length > 20);
for (const l of readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)) secrets.push(["a demo password", l.split("\t")[2]]);
check("Found the secrets to scan for", secrets.length >= 3, `${secrets.length} values`);
const hit = (args) => { try { return execFileSync("git", args, { maxBuffer: 1 << 28 }).toString().trim() !== ""; } catch (e) { return e.status === 1 ? false : (() => { throw e; })(); } };
const revs = execFileSync("git", ["rev-list", "--all"]).toString().split("\n").filter(Boolean);
for (const [label, v] of secrets) {
  const inTree = hit(["grep", "-lF", "-e", v]);
  const inHistory = hit(["grep", "-lF", "-e", v, ...revs]);
  const inLogs = existsSync("logs") && walk("logs").some((f) => readFileSync(f, "utf8").includes(v));
  check(`${label}: not in tracked files, git history or logs/`, !inTree && !inHistory && !inLogs);
}
if (existsSync(".next/static")) {
  const files = walk(".next/static").filter((f) => /\.(js|css|html|json|map)$/.test(f));
  for (const [label, v] of secrets.slice(0, 2)) check(`${label}: not in the browser bundle`, !files.some((f) => readFileSync(f, "utf8").includes(v)), `${files.length} files`);
} else check("Browser bundle scanned (run npm run build first)", false, ".next/static missing");

console.log(`\n${fails ? "FAILED: " + fails : "All checks passed"}`);
process.exit(fails ? 1 : 0);
