import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Your profile" };

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-semibold">Your profile</h1>
      <dl className="grid grid-cols-[8rem_1fr] gap-y-3 rounded-lg border border-border bg-card p-5">
        <dt className="text-muted-foreground">Name</dt><dd>{user.fullName}</dd>
        <dt className="text-muted-foreground">Email</dt><dd>{user.email}</dd>
        <dt className="text-muted-foreground">Account type</dt><dd className="capitalize">{user.role}</dd>
      </dl>
      <p className="mt-6 text-muted-foreground">Saving your project (plot size, city, budget) is added in Phase 4.</p>
    </div>
  );
}
