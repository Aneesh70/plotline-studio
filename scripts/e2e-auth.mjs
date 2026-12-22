// Browser test of the sign-up, login and logout forms against the built app.
// Run:  npm run build && npm run e2e:auth
// Starts the production server on port 3057, drives a real browser, then stops both.
// Screenshots go to the scratch folder named in E2E_SHOTS (optional).

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://localhost:3057";
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);
const MEERA = "plotline-meera@example.com";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3057"], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  try { ready = (await fetch(BASE + "/login")).ok; } catch { /* not up yet */ }
}
if (!ready) { server.kill(); console.error("Server did not start. Run npm run build first."); process.exit(1); }

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };

  // Logged-out visitor is sent to login, and brought back after logging in --------
  await page.goto(BASE + "/cart");
  check("Visitor opening /cart lands on the login page", page.url().includes("/login?next=%2Fcart"), page.url());
  for (const p of ["/checkout", "/orders"]) {
    await page.goto(BASE + p);
    check(`Visitor opening ${p} lands on the login page (T6)`, page.url().includes("/login?next=" + encodeURIComponent(p)), page.url());
  }
  await page.goto(BASE + "/cart");
  await shot("login");

  // Wrong password ---------------------------------------------------------------
  await page.fill("#email", MEERA);
  await page.fill("#password", "wrong-password-1");
  await page.click("button[type=submit]");
  await page.locator("form [role=alert]", { hasText: "incorrect" }).waitFor();
  check("Wrong password shows an error and stays on login", page.url().includes("/login"));
  check("Email is kept after a failed login", (await page.inputValue("#email")) === MEERA);
  check("Password is cleared after a failed login", (await page.inputValue("#password")) === "");
  await shot("login-error");

  // Empty / bad input ------------------------------------------------------------
  await page.fill("#email", "not-an-email");
  await page.fill("#password", "");
  await page.click("button[type=submit]");
  await page.locator("#email-error", { hasText: "valid email" }).waitFor();
  check("Bad email is rejected with a message", true);

  // Correct login ----------------------------------------------------------------
  await page.fill("#email", MEERA);
  await page.fill("#password", creds[MEERA]);
  await page.click("button[type=submit]");
  await page.waitForURL(BASE + "/cart");
  check("Login returns the user to the page they wanted (/cart)", page.url() === BASE + "/cart");
  check("Header shows the user's name and Log out", (await page.textContent("header")).includes("Meera") && (await page.textContent("header")).includes("Log out"));
  check("Client does not see an Admin link", !(await page.textContent("header")).includes("Admin"));
  await shot("cart-logged-in");

  // Client cannot open admin -----------------------------------------------------
  const resp = await page.goto(BASE + "/admin");
  check("Client typing /admin sees the 403 page", resp.status() === 403 && (await page.textContent("body")).includes("do not have access"), `status ${resp.status()}`);
  await shot("forbidden");

  // Session survives a reload ---------------------------------------------------
  await page.goto(BASE + "/orders");
  check("Session persists across pages", page.url() === BASE + "/orders" && (await page.textContent("body")).includes("PL-"));

  // Logout -----------------------------------------------------------------------
  await page.click("text=Log out");
  await page.waitForURL(BASE + "/");
  check("Log out returns to home and shows Log in", (await page.textContent("header")).includes("Log in"));
  await page.goto(BASE + "/orders");
  check("After logout, /orders needs a login again", page.url().includes("/login"));

  // Sign-up form validation ------------------------------------------------------
  await page.goto(BASE + "/signup");
  await shot("signup");
  await page.fill("#name", "A");
  await page.fill("#email", "bad");
  await page.fill("#password", "short");
  await page.click("button[type=submit]");
  await page.locator("#password-error").waitFor();
  check("Sign-up shows errors for name, email and password",
    (await page.locator("#name-error, #email-error, #password-error").count()) === 3);
  check("Sign-up keeps the typed name and email after errors",
    (await page.inputValue("#name")) === "A" && (await page.inputValue("#email")) === "bad");
  await shot("signup-errors");

  // Sign-up with an address that already has an account -------------------------
  await page.fill("#name", "Meera Again");
  await page.fill("#email", MEERA);
  await page.fill("#password", "Another1pass");
  await page.click("button[type=submit]");
  await page.locator("#email-error", { hasText: "already exists" }).waitFor({ timeout: 15000 });
  check("Sign-up with an existing email says the account exists", true);

  // Open-redirect attempt --------------------------------------------------------
  await page.goto(BASE + "/login?next=https://evil.example");
  await page.fill("#email", MEERA);
  await page.fill("#password", creds[MEERA]);
  await page.click("button[type=submit]");
  await page.waitForURL(BASE + "/");
  check("Login ignores an external next= address", page.url() === BASE + "/");
} catch (e) {
  results.push(false);
  console.log("FAIL  unexpected error: " + e.message.split("\n")[0]);
} finally {
  await browser.close();
  server.kill();
  console.log("browser closed, server stopped");
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
