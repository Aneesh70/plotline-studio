import * as z from "zod";

export type AdminFormState =
  | { errors?: Record<string, string[] | undefined>; message?: string; values?: Record<string, string> }
  | undefined;

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** A whole number typed in a form. Commas and spaces are ignored. Blank gives null when optional, an error when required. */
function intField(label: string, min: number, max: number, optional: boolean) {
  return z.string().transform((raw, ctx): number | null => {
    const s = raw.replace(/[,\s]/g, "");
    const fail = (message: string) => { ctx.addIssue({ code: "custom", message }); return z.NEVER; };
    if (s === "") return optional ? null : fail(`Enter ${label.toLowerCase()}.`);
    const n = Number(s);
    if (!Number.isFinite(n)) return fail(`${label} must be a number.`);
    if (!Number.isInteger(n)) return fail(`${label} must be a whole number.`);
    if (n < min) return fail(`${label} must be at least ${min}.`);
    if (n > max) return fail(`${label} must be at most ${max}.`);
    return n;
  });
}
const optionalInt = (label: string, min: number, max: number) => intField(label, min, max, true);
// Blank is an error for required fields, so the result is never null; the cast tells TypeScript so.
const requiredInt = (label: string, min: number, max: number) => intField(label, min, max, false).transform((n) => n as number);
const slug = z.string().trim().max(80).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, { error: "Use lowercase letters, numbers and single dashes." });

export const KINDS = ["plan", "package", "consultation", "bundle"] as const;

export const ItemSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter a name." }).max(100, { error: "Keep the name under 100 characters." }),
  slug,
  category_id: z.uuid({ error: "Choose a category." }),
  kind: z.enum(KINDS, { error: "Choose a type." }),
  price: requiredInt("Price", 0, 100_000_000),
  area_sqft: optionalInt("Area", 1, 100_000),
  bedrooms: optionalInt("Bedrooms", 0, 20),
  floors: optionalInt("Floors", 1, 10),
  description: z.string().trim().max(2000, { error: "Keep the description under 2000 characters." }),
  slots_total: requiredInt("Total slots", 0, 1000),
  slots_available: requiredInt("Slots available", 0, 1000),
});

export const PortfolioSchema = z.object({
  title: z.string().trim().min(2, { error: "Enter a title." }).max(100),
  slug,
  location: z.string().trim().min(2, { error: "Enter a location." }).max(100),
  project_type_id: z.union([z.literal("").transform(() => null), z.uuid({ error: "Choose a project type." })]),
  area_sqft: optionalInt("Area", 1, 1_000_000),
  year: optionalInt("Year", 1990, 2100),
  description: z.string().trim().max(3000, { error: "Keep the description under 3000 characters." }),
});

export const ALLOWED_IMAGES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Checks the first bytes so a renamed file of another type is refused. */
export function sniffImage(b: Uint8Array): keyof typeof ALLOWED_IMAGES | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}
