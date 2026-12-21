// Checks login protection, roles and ownership against the real built app.
// Run:  npm run build && npm run verify:auth
// Starts the production server on port 3056, calls it as a visitor, a client and an
// admin, then stops it. Uses the demo accounts in seed-credentials.local.txt.
// Creates one throwaway account to test sign-up, and deletes it afterwards.

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { LoginSchema, SignupSchema, safeNext } from "../src/lib/auth/schemas.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const BASE = "http://localhost:3056";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);

async function sessionCookie(email) {
  const jar = new Map();
  const c = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { data, error } = await c.auth.signInWithPassword({ email, password: creds[email] });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  return { id: data.user.id, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
}

const get = (path, cookie) =>
  fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });
const loc = (r) => r.headers.get("location") ?? "";

// Unit checks on the pure helpers ------------------------------------------------
check("safeNext allows a site path", safeNext("/orders/5") === "/orders/5");
check("safeNext blocks an external URL", safeNext("https://evil.example") === "/");
check("safeNext blocks a protocol-relative URL", safeNext("//evil.example") === "/");
check("safeNext blocks a backslash trick", safeNext("/\\evil.example") === "/");
check("safeNext falls back to home when empty", safeNext(undefined) === "/");
check("Login form rejects a bad email", !LoginSchema.safeParse({ email: "nope", password: "x" }).success);
check("Sign-up rejects a short password", !SignupSchema.safeParse({ name: "Ann", email: "a@b.co", password: "a1" }).success);
check("Sign-up rejects a password with no number", !SignupSchema.safeParse({ name: "Ann", email: "a@b.co", password: "abcdefgh" }).success);
check("Sign-up accepts a valid form", SignupSchema.safeParse({ name: "Ann Lee", email: "a@b.co", password: "abcdefg1" }).success);

// Start the app --------------------------------------------------------------------
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3056"], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/login")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

let throwawayId = null;
try {
  const meera = await sessionCookie("plotline-meera@example.com");
  const admin = await sessionCookie("plotline-admin@example.com");
  const rahulOrder = (await svc.from("orders").select("id").eq("ref", "PL-SEED0002").single()).data;
  const meeraOrder = (await svc.from("orders").select("id,ref").eq("user_id", meera.id).limit(1).single()).data;

  // Visitors -------------------------------------------------------------------
  for (const p of ["/", "/login", "/signup"]) {
    const r = await get(p);
    check(`Visitor can open ${p}`, r.status === 200, `status ${r.status}`);
  }
  for (const p of ["/cart", "/checkout", "/orders", "/profile", "/admin", `/orders/${rahulOrder.id}`]) {
    const r = await get(p);
    check(`Visitor is sent to login from ${p === `/orders/${rahulOrder.id}` ? "/orders/[id]" : p}`,
      r.status === 307 && loc(r).includes("/login?next="), `status ${r.status} -> ${loc(r)}`);
  }
  const back = await get("/orders?x=1");
  check("Login redirect remembers the page (next=)", decodeURIComponent(loc(back)).includes("next=/orders?x=1"), loc(back));

  // Client ---------------------------------------------------------------------
  const clientAdmin = await get("/admin", meera.cookie);
  check("Client opening /admin gets 403", clientAdmin.status === 403, `status ${clientAdmin.status}`);
  const clientAdminSub = await get("/admin/anything", meera.cookie);
  check("Client opening /admin/anything is blocked", [403, 404].includes(clientAdminSub.status), `status ${clientAdminSub.status}`);
  const own = await get(`/orders/${meeraOrder.id}`, meera.cookie);
  check("Client can open their own order", own.status === 200 && (await own.text()).includes(meeraOrder.ref), `status ${own.status}`);
  const other = await get(`/orders/${rahulOrder.id}`, meera.cookie);
  check("Client opening another client's order gets 404", other.status === 404, `status ${other.status}`);
  const junk = await get("/orders/not-a-uuid", meera.cookie);
  check("Order id that is not a UUID gets 404", junk.status === 404, `status ${junk.status}`);
  const list = await get("/orders", meera.cookie);
  const listHtml = await list.text();
  check("Client's order list shows only their orders", list.status === 200 && !listHtml.includes("PL-SEED0002"), `status ${list.status}`);
  const cart = await get("/cart", meera.cookie);
  check("Client can open /cart", cart.status === 200, `status ${cart.status}`);
  const clientHome = await (await get("/", meera.cookie)).text();
  check("Client does not see the Admin link", !/href="\/admin"/.test(clientHome));
  check("Client sees Log out", clientHome.includes("Log out"));
  const loginAgain = await get("/login", meera.cookie);
  check("A logged-in user opening /login is sent on", loginAgain.status === 307, `status ${loginAgain.status}`);

  // Admin ----------------------------------------------------------------------
  const adminPage = await get("/admin", admin.cookie);
  const adminHtml = await adminPage.text();
  check("Admin can open /admin", adminPage.status === 200 && adminHtml.includes("Catalogue items"), `status ${adminPage.status}`);
  check("Admin sees the Admin link", /href="\/admin"/.test(adminHtml));
  const adminOrder = await get(`/orders/${rahulOrder.id}`, admin.cookie);
  check("Admin's own order page still follows ownership (404 for others' orders)", adminOrder.status === 404, `status ${adminOrder.status}`);

  // Sign-up --------------------------------------------------------------------
  // Supabase refuses example.com addresses at sign-up, so the trigger is tested through
  // the admin API with a role hidden in the metadata, which is what a hostile form would send.
  const email = `plotline-throwaway-${Date.now()}@example.com`;
  const { data: created, error: createErr } = await svc.auth.admin.createUser({
    email, password: "Throwaway1pass", email_confirm: true,
    user_metadata: { full_name: "Throwaway Test", role: "admin" },
  });
  throwawayId = created?.user?.id ?? null;
  check("A new account is created", !createErr && !!throwawayId, createErr?.message);
  if (throwawayId) {
    const prof = (await svc.from("profiles").select("role,full_name").eq("id", throwawayId).single()).data;
    check("A profile is created automatically", !!prof, JSON.stringify(prof));
    check("A role hidden in sign-up data is ignored (stays client)", prof?.role === "client", `role=${prof?.role}`);
  }
  const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })).json();
  check("Email confirmation is off, so sign-up logs the user straight in", settings.mailer_autoconfirm === true,
    `mailer_autoconfirm=${settings.mailer_autoconfirm}${settings.mailer_autoconfirm ? "" : " (turn off Confirm email in Supabase > Authentication > Providers > Email)"}`);
  const anon = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: dupErr, data: dup } = await anon.auth.signUp({ email: "plotline-meera@example.com", password: "Whatever123pass" });
  check("Sign-up with an existing email does not create a second account",
    !!dupErr || dup?.user?.identities?.length === 0, dupErr?.message ?? "obfuscated duplicate");
  const bad = await anon.auth.signInWithPassword({ email: "plotline-meera@example.com", password: "wrong-password-1" });
  check("Wrong password is rejected", !!bad.error, bad.error?.message);
} finally {
  if (throwawayId) await svc.auth.admin.deleteUser(throwawayId);
  server.kill();
  console.log("server stopped, throwaway account removed");
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
