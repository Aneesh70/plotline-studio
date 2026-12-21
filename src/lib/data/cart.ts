import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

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
};

export type Cart = { lines: CartLine[]; total: number; blocked: boolean };

/** The signed-in user's cart. Prices always come from the items table, never from the browser (CART-3). */
export const getCart = cache(async (): Promise<Cart> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cart_items")
    .select("id, quantity, items(id, slug, name, kind, price, image_url, slots_available, is_active)")
    .order("created_at", { ascending: true });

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
      };
    })
    .filter((l): l is CartLine => l !== null);

  return { lines, total: lines.reduce((s, l) => s + l.lineTotal, 0), blocked: lines.some((l) => !l.available) };
});

/** Number of lines in the cart, for the header. Returns 0 for visitors. */
export const getCartCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { count } = await supabase.from("cart_items").select("id", { count: "exact", head: true });
  return count ?? 0;
});
