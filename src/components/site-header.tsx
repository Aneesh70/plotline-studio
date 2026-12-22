import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth/dal";
import { getCartCount } from "@/lib/data/cart";

const nav = [
  { href: "/plans", label: "Plans" },
  { href: "/services", label: "Services" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/estimate", label: "Estimate" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const cartCount = user ? await getCartCount() : 0;
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <svg width="28" height="28" viewBox="0 0 30 30" fill="none" aria-hidden="true">
            <rect x="4" y="8" width="18" height="18" stroke="#1F2A27" strokeWidth="2" />
            <path d="M22 8 L28 2" stroke="#C4623A" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <span className="font-heading text-xl font-semibold">Plotline Studio</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-medium">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:underline">{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-4 text-[15px] font-medium">
          {user ? (
            <>
              {user.role === "admin" && <Link href="/admin" className="hover:underline">Admin</Link>}
              <Link href="/cart" className="hover:underline">Cart{cartCount > 0 && <span className="ml-1 rounded-full bg-cta px-1.5 py-0.5 text-xs text-cta-foreground" aria-label={`${cartCount} in cart`}>{cartCount}</span>}</Link>
              <Link href="/orders" className="hover:underline">Orders</Link>
              <Link href="/profile" className="hover:underline">{user.fullName.split(" ")[0]}</Link>
              <form action={logout}>
                <button type="submit" className="rounded-md border border-foreground px-3 py-1.5 hover:bg-foreground hover:text-background">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:underline">Log in</Link>
              <Link href="/signup" className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
