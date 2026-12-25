"use server";

import { headers } from "next/headers";
import * as z from "zod";
import { getCurrentUser } from "@/lib/auth/dal";
import { rateLimited } from "@/lib/rate-limit";

export type LocationResult = { ok: true; city: string; pincode: string } | { ok: false; message: string };

const GEOCODE_BASE = process.env.GEOCODE_BASE || "https://nominatim.openstreetmap.org";
const Coords = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });

/**
 * PROF-3. Turns the browser's coordinates into a city and pincode with OpenStreetMap's Nominatim.
 * Only the two numbers are sent, nothing about the person. The result only fills the form;
 * the person can change it before saving, and the saved values go through normal validation.
 */
export async function lookupLocation(lat: number, lon: number): Promise<LocationResult> {
  const c = Coords.safeParse({ lat, lon });
  if (!c.success) return { ok: false, message: "That location did not look right. Please type your city and pincode." };

  const user = await getCurrentUser();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(`geo:${user?.id ?? ip}`, 10)) return { ok: false, message: "Too many location lookups. Please type your city and pincode." };

  try {
    const url = new URL("/reverse", GEOCODE_BASE);
    url.search = new URLSearchParams({ format: "jsonv2", lat: c.data.lat.toFixed(4), lon: c.data.lon.toFixed(4), zoom: "12", addressdetails: "1" }).toString();
    const res = await fetch(url, {
      headers: { "user-agent": "SpaceDesigners/1.0 (location lookup)", "accept-language": "en" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("status");
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    const city = (a.city || a.town || a.village || a.suburb || a.state_district || "").trim().slice(0, 60);
    const pincode = (a.postcode ?? "").replace(/\s/g, "");
    if (!city) return { ok: false, message: "We found you, but could not work out your city. Please type it." };
    return { ok: true, city, pincode: /^[0-9]{6}$/.test(pincode) ? pincode : "" };
  } catch {
    return { ok: false, message: "We could not look up your location just now. Please type your city and pincode." };
  }
}
