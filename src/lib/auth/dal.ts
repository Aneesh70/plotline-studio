import "server-only";
import { cache } from "react";
import { forbidden, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "client" | "admin";
export type CurrentUser = { id: string; email: string; fullName: string; role: Role };

/** The logged-in user, or null. Verified with the Supabase Auth server and
 *  read once per request. The role always comes from the database. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", data.user.id)
    .single();
  if (!profile) return null;

  return {
    id: data.user.id,
    email: profile.email ?? data.user.email ?? "",
    fullName: profile.full_name || (profile.email ?? ""),
    role: profile.role as Role,
  };
});

/** Page or action needs a login. Sends visitors to /login and back afterwards. */
export async function requireUser(next: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Page or action is for admins only. Logged-out visitors go to login,
 *  logged-in clients get a 403. Call this at the top of every admin action too. */
export async function requireAdmin(next = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(next);
  if (user.role !== "admin") forbidden();
  return user;
}
