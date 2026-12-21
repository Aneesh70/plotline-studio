"use server";

import { headers } from "next/headers";
import * as z from "zod";
import { rateLimited } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const ContactSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your name." }).max(100),
  email: z.email({ error: "Enter a valid email address." }).trim(),
  phone: z.string().trim().max(20).regex(/^[0-9+\-\s()]*$/, { error: "Use digits, spaces, + or - only." }).optional(),
  message: z.string().trim().min(10, { error: "Tell us a little more (at least 10 characters)." }).max(2000, { error: "Keep it under 2000 characters." }),
});

export type ContactState =
  | { ok?: boolean; message?: string; errors?: Record<string, string[] | undefined>; values?: Record<string, string> }
  | undefined;

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.slice(0, 2100) : "");

export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values = { name: text(formData.get("name")), email: text(formData.get("email")), phone: text(formData.get("phone")), message: text(formData.get("message")) };

  // Hidden field that real people leave empty. Bots fill it. Pretend it worked.
  if (text(formData.get("website"))) return { ok: true, message: "Thank you. We will be in touch soon." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(`contact:${ip}`)) {
    return { message: "You have sent several messages in a short time. Please try again in a few minutes.", values };
  }

  const parsed = ContactSchema.safeParse({ ...values, phone: values.phone || undefined });
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (errors[String(i.path[0] ?? "form")] ??= []).push(i.message);
    return { errors, values };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("contact_messages").insert({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone ?? null,
    message: parsed.data.message,
  });
  if (error) return { message: "We could not send your message. Please try again, or email us directly.", values };

  return { ok: true, message: "Thank you. We have your message and will reply within two working days." };
}
