import Image from "next/image";
import Link from "next/link";

const links = [
  ["/plans", "Plans"], ["/services", "Services"], ["/portfolio", "Portfolio"], ["/about", "About"], ["/contact", "Contact"],
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 text-sm text-muted-foreground">
        <div>
          <Image src="/images/brand/logo.png" alt="Space Designers, Architects & Planners" width={96} height={72} />
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map(([href, label]) => <Link key={href} href={href} className="hover:text-foreground hover:underline">{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
