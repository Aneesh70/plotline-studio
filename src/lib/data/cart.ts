import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { SITE_VISIT_FEE, visitBounds } from "@/lib/site-visit";

export type CartLine = {
  id: string;
  quantity: number;
  item: {
    id: string;
    slug: string;
    name: string;
    kind: string;
    price: number;
    image_url: string | null;
    slots_available: number;
    is_active: boolean;
  };
  /** Price x quantity, worked out here on the server from the database price. */
  lineTotal: number;
  /** False when the item was archived or has no slots left. */
  available: boolean;
  /** Date of the site visit attached to this line, or null. */
  siteVisitDate: string | null;
  visitFee: number;
};

export type Cart = {
  lines: CartLine[];
  /** Items plus any site visit fee, worked out on the server. */
  total: number;
  blocked: boolean;
  siteVisit: { date: string; fee: number; expired: boolean } | null;
};

/** The signed-in user's cart. Prices always come from the items table, never from the browser (CART-3). */
export const getCart = cache(async (): Promise<Cart> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select("id, quantity, site_visit_date, items(id, slug, name, kind, price, image_url, slots_available, is_active)")
    .order("created_at", { ascending: true });

  if (error) throw new Error("Could not load your cart");

  const lines: CartLine[] = (data ?? [])
    .map((r) => {
      const item = r.items as unknown as CartLine["item"] | null;
      if (!item) return null;
      const price = Number(item.price);
      return {
        id: r.id,
        quantity: r.quantity,
        item: { ...item, price },
        lineTotal: price * r.quantity,
        available: item.is_active && item.slots_available >= r.quantity,
        siteVisitDate: r.site_visit_date as string | null,
        visitFee: r.site_visit_date ? SITE_VISIT_FEE : 0,
      };
    })
    .filter((l): l is CartLine => l !== null);

  const visitLine = lines.find((l) => l.siteVisitDate);
  // A saved date can pass while the item sits in the cart; checkout is held until it is changed.
  const siteVisit = visitLine ? { date: visitLine.siteVisitDate!, fee: visitLine.visitFee, expired: visitLine.siteVisitDate! < visitBounds().min } : null;
  return {
    lines,
    total: lines.reduce((s, l) => s + l.lineTotal + l.visitFee, 0),
    blocked: lines.some((l) => !l.available) || !!siteVisit?.expired,
    siteVisit,
  };
});

/** Number of lines in the cart, for the header. Returns 0 for visitors. */
export const getCartCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { count } = await supabase.from("cart_items").select("id", { count: "exact", head: true });
  return count ?? 0;
});
