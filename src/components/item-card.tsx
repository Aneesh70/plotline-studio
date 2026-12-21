import Image from "next/image";
import Link from "next/link";
import type { CatalogItem } from "@/lib/data/catalog";
import { rupees, sqft } from "@/lib/format";

const KIND: Record<CatalogItem["kind"], string> = { plan: "House plan", package: "Package", consultation: "Consultation", bundle: "Bundle" };

/** Card used on the home page and the catalogue. `suits` adds the "Suits your plot" tag. */
export function ItemCard({ item, suits = false, saving }: { item: CatalogItem; suits?: boolean; saving?: number }) {
  const meta = [item.bedrooms ? `${item.bedrooms} BHK` : null, sqft(item.area_sqft)].filter(Boolean).join(" · ");
  const soldOut = item.slots_available === 0;
  return (
    <Link
      href={`/plans/${item.slug}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md"
    >
      <div className="relative">
        <Image src={item.image_url ?? ""} alt="" width={720} height={440} unoptimized className="h-auto w-full" />
        {soldOut && (
          <span className="absolute right-3 top-3 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-background">Fully booked</span>
        )}
      </div>
      <div className="flex flex-col gap-2 p-4">
        {suits && (
          <span className="self-start rounded-full bg-tag px-2.5 py-0.5 text-[13px] font-semibold text-tag-foreground">
            ✓ Suits your plot
          </span>
        )}
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{KIND[item.kind]}</p>
        <h3 className="font-heading text-xl font-semibold">{item.name}</h3>
        {meta && <p className="font-mono text-[13px] text-muted-foreground">{meta}</p>}
        <p className="font-semibold">{rupees(item.price)}{saving ? <span className="ml-2 text-sm font-semibold text-tag-foreground">Save {rupees(saving)}</span> : null}</p>
      </div>
    </Link>
  );
}
