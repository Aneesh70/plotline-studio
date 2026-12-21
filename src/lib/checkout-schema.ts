import * as z from "zod";

/** Luhn check, so a mistyped card number is caught. */
export function luhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Test card that always succeeds and the one that is always declined (CHK-2). */
export const TEST_CARD_OK = "4242424242424242";
export const TEST_CARD_DECLINED = "4000000000000002";

const digitsOnly = (v: unknown) => (typeof v === "string" ? v.replace(/[\s-]/g, "") : v);

export const DetailsSchema = z.object({
  full_name: z.string().trim().min(2, { error: "Enter your full name." }).max(80),
  phone: z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "") : v),
    z.string().regex(/^[6-9][0-9]{9}$/, { error: "Enter a 10-digit mobile number." }),
  ),
  city: z.string().trim().min(2, { error: "Enter your city." }).max(60),
  pincode: z.string().trim().regex(/^([0-9]{6})?$/, { error: "A pincode has 6 digits." }),
});

export const CardSchema = z.object({
  card_name: z.string().trim().min(2, { error: "Enter the name on the card." }).max(60),
  card_number: z.preprocess(
    digitsOnly,
    z.string().regex(/^[0-9]{13,19}$/, { error: "Enter the card number (13 to 19 digits)." }).refine(luhnValid, { error: "That card number does not look right." }),
  ),
  card_expiry: z.string().trim().regex(/^(0[1-9]|1[0-2])\s?\/\s?[0-9]{2}$/, { error: "Use MM/YY." }),
  card_cvv: z.string().trim().regex(/^[0-9]{3,4}$/, { error: "3 or 4 digits." }),
});

/** True when MM/YY is still valid this month or later. */
export function expiryInFuture(mmyy: string, now = new Date()): boolean {
  const [m, y] = mmyy.replace(/\s/g, "").split("/").map(Number);
  const year = 2000 + y;
  return year > now.getFullYear() || (year === now.getFullYear() && m >= now.getMonth() + 1);
}

export type CheckoutState =
  | { errors?: Record<string, string[] | undefined>; message?: string; values?: Record<string, string> }
  | undefined;
