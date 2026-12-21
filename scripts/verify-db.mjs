// Checks the database rules (RLS, grants, checkout function) as real users would hit them.
// Run:  npm run verify:db
// Uses the demo accounts from seed-credentials.local.txt. It changes some data while
// testing (one order, one review, one item) and puts everything back at the end.
// Passwords are read from the local file and are never printed.

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { autoRefreshToken: false, persistSession: false } };

const svc = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);

const creds = Object.fromEntries(
  readFileSync("seed-credentials.local.txt", "utf8").split("\n").slice(1).filter(Boolean)
    .map((l) => { const [, email, pw] = l.split("\t"); return [email, pw]; }),
);
async function login(email) {
  const c = createClient(url, anonKey, opts);
  const { data, error } = await c.auth.signInWithPassword({ email, password: creds[email] });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  return { c, id: data.user.id };
}

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};
const blocked = (r) => !!r.error;                       // an error means the action was refused
const msg = (r) => r.error?.message ?? "no error";

const meera = await login("plotline-meera@example.com");
const rahul = await login("plotline-rahul@example.com");
const sana = await login("plotline-sana@example.com");
const admin = await login("plotline-admin@example.com");

const item = async (slug) => (await svc.from("items").select("id,slug,price,slots_available").eq("slug", slug).single()).data;
const haveli = await item("haveli-4bhk-villa");
const soldOut = await item("front-yard-entry-design");
const shop = await item("shopfront-commercial-plan");
const haveliStart = haveli.slots_available;
const iso = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const clearCart = async (uid) => svc.from("cart_items").delete().eq("user_id", uid);

let testOrderId = null;
let testItemId = null;
try {
  // Public visitor ------------------------------------------------------------
  const pubItems = await anon.from("items").select("id", { count: "exact", head: true });
  check("Visitor can read the catalogue", !pubItems.error && pubItems.count === 27, `items=${pubItems.count}`);
  const pubOrders = await anon.from("orders").select("id");
  check("Visitor cannot read orders", blocked(pubOrders) || pubOrders.data.length === 0, msg(pubOrders));
  const pubProfiles = await anon.from("profiles").select("id");
  check("Visitor cannot read profiles", blocked(pubProfiles) || pubProfiles.data.length === 0, msg(pubProfiles));
  const badContact = await anon.from("contact_messages").insert({ name: "T", email: "not-an-email", message: "hello there" });
  check("Contact form rejects a bad email", blocked(badContact), msg(badContact));
  const emptyContact = await anon.from("contact_messages").insert({ name: " ", email: "a@b.co", message: "hi" });
  check("Contact form rejects empty name and short message", blocked(emptyContact), msg(emptyContact));
  const okContact = await anon.from("contact_messages").insert({ name: "Test", email: "test@example.com", message: "Database check message" });
  check("Contact form accepts a valid message", !okContact.error, msg(okContact));
  const readContact = await anon.from("contact_messages").select("id");
  check("Visitor cannot read contact messages", blocked(readContact) || readContact.data.length === 0, msg(readContact));
  const anonOrder = await anon.rpc("place_order", { p_full_name: "x", p_phone: "", p_city: "x", p_pincode: "" });
  check("Visitor cannot run checkout", blocked(anonOrder), msg(anonOrder));

  // Client isolation ----------------------------------------------------------
  const myProfiles = await meera.c.from("profiles").select("id");
  check("Client sees only their own profile", !myProfiles.error && myProfiles.data.length === 1 && myProfiles.data[0].id === meera.id, `rows=${myProfiles.data?.length}`);
  const myOrders = await meera.c.from("orders").select("id,user_id");
  check("Client sees only their own orders", !myOrders.error && myOrders.data.every((o) => o.user_id === meera.id) && myOrders.data.length >= 1, `rows=${myOrders.data?.length}`);
  const rahulOrder = (await svc.from("orders").select("id").eq("user_id", rahul.id).limit(1).single()).data;
  const peek = await meera.c.from("orders").select("id").eq("id", rahulOrder.id);
  check("Client cannot read another client's order by id", !peek.error && peek.data.length === 0, `rows=${peek.data?.length}`);
  const peekItems = await meera.c.from("order_items").select("id").eq("order_id", rahulOrder.id);
  check("Client cannot read another client's order items", !peekItems.error && peekItems.data.length === 0);
  const promote = await meera.c.from("profiles").update({ role: "admin" }).eq("id", meera.id);
  const roleNow = (await svc.from("profiles").select("role").eq("id", meera.id).single()).data.role;
  check("Client cannot make themselves admin", roleNow === "client", `role=${roleNow}; ${msg(promote)}`);
  const clientWrite = await meera.c.from("items").insert({ slug: "hack", name: "Hack", category_id: haveli.id, kind: "plan", price: 1 });
  check("Client cannot add catalogue items", blocked(clientWrite) || clientWrite.status >= 400, msg(clientWrite));
  const clientPrice = await meera.c.from("items").update({ price: 1 }).eq("id", haveli.id).select();
  check("Client cannot change a price", blocked(clientPrice) || (clientPrice.data ?? []).length === 0, msg(clientPrice));
  const otherCart = await meera.c.from("cart_items").insert({ user_id: rahul.id, item_id: shop.id });
  check("Client cannot add to another user's cart", blocked(otherCart), msg(otherCart));

  // Checkout rules ------------------------------------------------------------
  await clearCart(meera.id);
  const empty = await meera.c.rpc("place_order", { p_full_name: "Meera", p_phone: "", p_city: "Pune", p_pincode: "411001" });
  check("Checkout with an empty cart is blocked", /EMPTY_CART/.test(msg(empty)), msg(empty));

  await meera.c.from("cart_items").insert({ user_id: meera.id, item_id: soldOut.id });
  const orderCountBefore = (await svc.from("orders").select("id", { count: "exact", head: true }).eq("user_id", meera.id)).count;
  const sold = await meera.c.rpc("place_order", { p_full_name: "Meera", p_phone: "", p_city: "Pune", p_pincode: "411001" });
  const orderCountAfter = (await svc.from("orders").select("id", { count: "exact", head: true }).eq("user_id", meera.id)).count;
  check("Booking a sold-out item is blocked", /SOLD_OUT/.test(msg(sold)), msg(sold));
  check("A failed checkout leaves no order behind", orderCountBefore === orderCountAfter, `${orderCountBefore} -> ${orderCountAfter}`);
  await clearCart(meera.id);

  await meera.c.from("cart_items").insert({ user_id: meera.id, item_id: shop.id, site_visit_date: iso(-3) });
  const past = await meera.c.rpc("place_order", { p_full_name: "Meera", p_phone: "", p_city: "Pune", p_pincode: "411001" });
  const shopAfterPast = await item("shopfront-commercial-plan");
  check("Site visit on a past date is rejected", /INVALID_VISIT_DATE/.test(msg(past)), msg(past));
  check("A rejected checkout does not drop slots", shopAfterPast.slots_available === shop.slots_available, `${shop.slots_available} -> ${shopAfterPast.slots_available}`);
  await clearCart(meera.id);

  await meera.c.from("cart_items").insert({ user_id: meera.id, item_id: haveli.id, site_visit_date: iso(10) });
  const ok = await meera.c.rpc("place_order", { p_full_name: "Meera", p_phone: "9999999999", p_city: "Pune", p_pincode: "411001" });
  testOrderId = ok.data;
  check("A valid booking succeeds", !ok.error && !!ok.data, msg(ok));
  const haveliAfter = await item("haveli-4bhk-villa");
  check("Booking drops the available slots", haveliAfter.slots_available === haveliStart - 1, `${haveliStart} -> ${haveliAfter.slots_available}`);
  const placed = (await svc.from("orders").select("total,payment_status").eq("id", testOrderId).single()).data;
  check("Order total is computed on the server (price + Rs 999 visit)", Number(placed?.total) === Number(haveli.price) + 999, `total=${placed?.total}`);
  const cartLeft = (await svc.from("cart_items").select("id", { count: "exact", head: true }).eq("user_id", meera.id)).count;
  check("Cart is cleared after booking", cartLeft === 0, `rows=${cartLeft}`);

  await rahul.c.from("cart_items").delete().eq("user_id", rahul.id);
  await rahul.c.from("cart_items").insert({ user_id: rahul.id, item_id: haveli.id });
  const second = await rahul.c.rpc("place_order", { p_full_name: "Rahul", p_phone: "", p_city: "Nagpur", p_pincode: "440001" });
  check("Last slot cannot be booked twice", /SOLD_OUT/.test(msg(second)), msg(second));
  await rahul.c.from("cart_items").delete().eq("user_id", rahul.id);

  // Reviews -------------------------------------------------------------------
  const nonBooker = await sana.c.from("reviews").insert({ user_id: sana.id, item_id: shop.id, rating: 5, body: "Never booked this" });
  check("Review from a client who did not book is rejected", blocked(nonBooker), msg(nonBooker));
  const badRating = await meera.c.from("reviews").insert({ user_id: meera.id, item_id: haveli.id, rating: 6, body: "Too high" });
  check("Rating of 6 is rejected", blocked(badRating), msg(badRating));
  const zeroRating = await meera.c.from("reviews").insert({ user_id: meera.id, item_id: haveli.id, rating: 0, body: "Too low" });
  check("Rating of 0 is rejected", blocked(zeroRating), msg(zeroRating));
  const emptyReview = await meera.c.from("reviews").insert({ user_id: meera.id, item_id: haveli.id, rating: 4, body: "   " });
  check("Empty review text is rejected", blocked(emptyReview), msg(emptyReview));
  const asOther = await meera.c.from("reviews").insert({ user_id: rahul.id, item_id: haveli.id, rating: 4, body: "Posting as someone else" });
  check("Cannot post a review as another user", blocked(asOther), msg(asOther));
  const goodReview = await meera.c.from("reviews").insert({ user_id: meera.id, item_id: haveli.id, rating: 4, body: "Booked in the test run" });
  check("Review from a client who booked is accepted", !goodReview.error, msg(goodReview));
  const dup = await meera.c.from("reviews").insert({ user_id: meera.id, item_id: haveli.id, rating: 5, body: "Second review" });
  check("A second review of the same item is rejected", blocked(dup), msg(dup));

  // Admin ---------------------------------------------------------------------
  const cat = (await svc.from("categories").select("id").eq("slug", "house-plans").single()).data;
  const adminAdd = await admin.c.from("items").insert({ slug: "zz-test-plan", name: "Test plan", category_id: cat.id, kind: "plan", price: 1000, slots_total: 5, slots_available: 5 }).select("id").single();
  testItemId = adminAdd.data?.id;
  check("Admin can add a plan", !adminAdd.error && !!testItemId, msg(adminAdd));
  const seenByPublic = await anon.from("items").select("id").eq("slug", "zz-test-plan");
  check("A new active plan is visible to visitors", !seenByPublic.error && seenByPublic.data.length === 1);
  const adminSeesOrders = await admin.c.from("orders").select("id", { count: "exact", head: true });
  check("Admin can see all orders", !adminSeesOrders.error && adminSeesOrders.count >= 12, `orders=${adminSeesOrders.count}`);
  const adminSeesMsgs = await admin.c.from("contact_messages").select("id");
  check("Admin can read contact messages", !adminSeesMsgs.error && adminSeesMsgs.data.length >= 1, `rows=${adminSeesMsgs.data?.length}`);
} finally {
  // Put everything back -------------------------------------------------------
  await svc.from("reviews").delete().eq("user_id", meera.id).eq("item_id", haveli.id).eq("body", "Booked in the test run");
  if (testOrderId) await svc.from("orders").delete().eq("id", testOrderId);
  await svc.from("items").update({ slots_available: haveliStart }).eq("id", haveli.id);
  if (testItemId) await svc.from("items").delete().eq("id", testItemId);
  await svc.from("contact_messages").delete().eq("email", "test@example.com");
  await svc.from("cart_items").delete().in("user_id", [meera.id, rahul.id]);
  console.log("test data cleaned up");
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
