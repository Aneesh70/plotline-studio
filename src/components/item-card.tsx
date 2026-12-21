import Image from "next/image";
import Link from "next/link";
import type { CatalogItem } from "@/lib/data/catalog";
import { rupees, sqft } from "@/lib/format";

/** Card used on the home page and the catalogue. `suits` adds the "Suits your plot" tag. */
export function ItemCard({ item, suits = false }: { item: CatalogItem; suits?: boolean }) {
  const meta = [item.bedrooms ? `${item.bedrooms} BHK` : null, sqft(item.area_sqft)].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/plans/${item.slug}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md"
    >
      <Image src={item.image_url ?? "/images/items/placeholder.svg"} alt="" width={720} height={440} unoptimized className="h-auto w-full" />
      <div className="flex flex-col gap-2 p-4">
        {suits && (
          <span className="self-start rounded-full bg-tag px-2.5 py-0.5 text-[13px] font-semibold text-tag-foreground">
            ✓ Suits your plot
          </span>
        )}
        <h3 className="font-heading text-xl font-semibold">{item.name}</h3>
        {meta && <p className="font-mono text-[13px] text-muted-foreground">{meta}</p>}
        <p className="font-semibold">{rupees(item.price)}</p>
      </div>
    </Link>
  );
}
