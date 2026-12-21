import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth/dal";
import { safeNext } from "@/lib/auth/schemas";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <h1 className="mb-2 text-4xl font-semibold">Log in</h1>
      <p className="mb-8 text-muted-foreground">Welcome back. Log in to see your plans, cart and bookings.</p>
      <LoginForm next={next} />
    </div>
  );
}
