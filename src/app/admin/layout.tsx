import Link from "next/link";
import { requireAdmin } from "@/lib/auth/dal";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/items", label: "Plans and packages" },
  { href: "/admin/portfolio", label: "Portfolio" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/lists", label: "Plot sizes and types" },
];

// Every page under /admin passes through here. Logged-out visitors go to login,
// clients get a 403. Admin server actions must also call requireAdmin() themselves.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <nav aria-label="Admin" className="mb-8 flex flex-wrap gap-x-5 gap-y-2 border-b border-border pb-3 text-[15px] font-semibold">
        {links.map((l) => <Link key={l.href} href={l.href} className="hover:underline">{l.label}</Link>)}
      </nav>
      {children}
    </div>
  );
}
