import * as z from "zod";

export const LoginSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Enter your password." }),
});

export const SignupSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your name (at least 2 characters)." }).max(80),
  email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
  password: z
    .string()
    .min(8, { error: "Use at least 8 characters." })
    .regex(/[a-zA-Z]/, { error: "Include at least one letter." })
    .regex(/[0-9]/, { error: "Include at least one number." }),
});

export type FormState =
  | {
      errors?: Record<string, string[] | undefined>;
      message?: string;
      ok?: boolean;
      /** Submitted values (never the password), so the form can show them again. */
      values?: { name?: string; email?: string };
    }
  | undefined;

/** Only allow redirects to a path on this site. Blocks //evil.com and https://evil.com. */
export function safeNext(value: FormDataEntryValue | string | null | undefined): string {
  const v = typeof value === "string" ? value : "";
  if (v.startsWith("/") && !v.startsWith("//") && !v.includes("\\")) return v;
  return "/";
}
