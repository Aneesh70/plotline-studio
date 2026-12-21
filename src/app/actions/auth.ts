"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginSchema, SignupSchema, safeNext, type FormState } from "@/lib/auth/schemas";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.slice(0, 200) : "");

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData.get("email")) };
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { errors: z_fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // One message for wrong email and wrong password, so accounts cannot be probed.
    return { message: "Email or password is incorrect.", values };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { name: text(formData.get("name")), email: text(formData.get("email")) };
  const parsed = SignupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { errors: z_fieldErrors(parsed.error), values };

  const { name, email, password } = parsed.data;
  const supabase = await createClient();
  // The role is never taken from the form. The database trigger always creates a client.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });

  if (error) {
    if (/already|registered|exists/i.test(error.message)) {
      return { errors: { email: ["An account with this email already exists. Try logging in."] }, values };
    }
    return { message: "We could not create your account. Please try again.", values };
  }
  // With email confirmation on, an existing address returns a user with no identities.
  if (data.user && data.user.identities?.length === 0) {
    return { errors: { email: ["An account with this email already exists. Try logging in."] }, values };
  }
  if (!data.session) {
    return { ok: true, message: "Check your email to confirm your account, then log in.", values };
  }
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

function z_fieldErrors(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
