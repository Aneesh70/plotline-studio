import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth/dal";
import { safeNext } from "@/lib/auth/schemas";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <h1 className="mb-2 text-4xl font-semibold">Create your account</h1>
      <p className="mb-8 text-muted-foreground">Save your plot details and see only the plans that fit.</p>
      <SignupForm next={next} />
    </div>
  );
}
