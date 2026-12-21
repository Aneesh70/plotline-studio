"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import {
  CardSchema, DetailsSchema, expiryInFuture, TEST_CARD_DECLINED, type CheckoutState,
} from "@/lib/checkout-schema";
import { createClient } from "@/lib/supabase/server";

const DETAIL_FIELDS = ["full_name", "phone", "city", "pincode"] as const;
const CARD_FIELDS = ["card_name", "card_number", "card_expiry", "card_cvv"] as const;
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.slice(0, 100) : "");

function collect(issues: { path: PropertyKey[]; message: string }[], into: Record<string, string[]>) {
  for (const i of issues) (into[String(i.path[0] ?? "form")] ??= []).push(i.message);
}

/**
 * CHK-1 to CHK-5. Card details are read, checked and thrown away: they are never stored,
 * logged or sent back to the page. Only the shipping-style details are returned on error.
 * Money and stock are handled by the place_order() database function in one transaction.
 */
export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  await requireUser("/checkout");

  const values = Object.fromEntries(DETAIL_FIELDS.map((k) => [k, text(formData.get(k))]));
  const errors: Record<string, string[]> = {};
  const details = DetailsSchema.safeParse(values);
  if (!details.success) collect(details.error.issues, errors);

  const card = CardSchema.safeParse(Object.fromEntries(CARD_FIELDS.map((k) => [k, text(formData.get(k))])));
  if (!card.success) collect(card.error.issues, errors);
  // Checked on its own, so an expired card is reported even when another card field is also wrong.
  const expiry = text(formData.get("card_expiry"));
  if (!errors.card_expiry && /^(0[1-9]|1[0-2])\s?\/\s?[0-9]{2}$/.test(expiry.trim()) && !expiryInFuture(expiry.trim())) {
    (errors.card_expiry ??= []).push("That card has expired.");
  }

  if (Object.keys(errors).length || !details.success || !card.success) return { errors, values };

  // Fake payment gateway. The only thing it looks at is whether this is the "declined" test card.
  // It runs before the order exists, so a declined payment creates nothing and keeps the cart.
  if (card.data.card_number === TEST_CARD_DECLINED) {
    return { message: "Your card was declined. No money was taken and your cart is unchanged. Try another card.", values };
  }

  const supabase = await createClient();
  const { data: orderId, error } = await supabase.rpc("place_order", {
    p_full_name: details.data.full_name,
    p_phone: details.data.phone,
    p_city: details.data.city,
    p_pincode: details.data.pincode,
  });

  if (error || !orderId) {
    const m = error?.message ?? "";
    if (m.includes("EMPTY_CART")) return { message: "Your cart is empty. Add a plan or package first.", values };
    if (m.includes("SOLD_OUT")) {
      const name = m.split("SOLD_OUT:")[1]?.trim();
      return { message: `${name ? `"${name}" has` : "An item has"} just been fully booked. Nothing was charged. Remove it from your cart to continue.`, values };
    }
    if (m.includes("ITEM_UNAVAILABLE")) return { message: "An item in your cart is no longer available. Remove it to continue.", values };
    if (m.includes("INVALID_VISIT_DATE")) return { message: "A site visit date in your cart is not valid. Remove that line and add it again.", values };
    return { message: "We could not place your order. Nothing was charged. Please try again.", values };
  }

  revalidatePath("/", "layout");
  redirect(`/orders/${orderId}?placed=1`);
}
