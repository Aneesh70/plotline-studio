import { requireAdmin } from "@/lib/auth/dal";

// Every page under /admin passes through here. Logged-out visitors go to login,
// clients get a 403. Admin server actions must also call requireAdmin() themselves.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="mx-auto w-full max-w-6xl px-4 py-12">{children}</div>;
}
