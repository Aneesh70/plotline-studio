import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { getPlan } from "@/lib/data/plans";
import { rupees, sqft } from "@/lib/format";

const KIND = { plan: "House plan", package: "Package", consultation: "Consultation", bundle: "Bundle" } as const;
const INK = rgb(0.122, 0.165, 0.153);
const TERRA = rgb(0.769, 0.384, 0.227);
const MUTED = rgb(0.38, 0.4, 0.39);

/** The standard PDF fonts only draw Latin-1, so anything else (an admin might paste curly quotes) is swapped for a safe character. */
const safe = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const para of safe(text).split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** X-4. A one-page specification sheet for an item. Public items only; the item is read with the visitor's own access. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = /^[a-z0-9-]{1,80}$/.test(slug) ? await getPlan(slug) : null;
  if (!item) return new Response("Not found", { status: 404 });

  const pdf = await PDFDocument.create();
  pdf.setTitle(safe(`${item.name} | Plotline Studio`));
  pdf.setAuthor("Plotline Studio");
  pdf.setSubject("Specification sheet");
  const page = pdf.addPage([595, 842]);
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const M = 56, W = 595 - M * 2;
  let y = 842 - M;

  page.drawRectangle({ x: M, y: y - 26, width: 22, height: 22, borderColor: INK, borderWidth: 2 });
  page.drawLine({ start: { x: M + 22, y: y - 4 }, end: { x: M + 30, y: y + 4 }, thickness: 2.5, color: TERRA });
  page.drawText("Plotline Studio", { x: M + 38, y: y - 20, size: 18, font: serif, color: INK });
  page.drawText("Designed to fit your plot.", { x: 595 - M - sans.widthOfTextAtSize("Designed to fit your plot.", 10), y: y - 18, size: 10, font: sans, color: MUTED });
  y -= 70;

  page.drawText(safe(`${KIND[item.kind]}  |  ${item.categories.label}`).toUpperCase(), { x: M, y, size: 9, font: bold, color: MUTED });
  y -= 30;
  for (const line of wrap(item.name, serif, 26, W)) { page.drawText(line, { x: M, y, size: 26, font: serif, color: INK }); y -= 30; }
  y -= 6;
  page.drawText(rupees(item.price).replace("Rs ", "Rs. "), { x: M, y, size: 20, font: bold, color: TERRA });
  y -= 34;

  for (const line of wrap(item.description, sans, 11.5, W)) { page.drawText(line, { x: M, y, size: 11.5, font: sans, color: INK }); y -= 16; }
  y -= 14;

  const specs: [string, string][] = [
    ["Built-up area", sqft(item.area_sqft) ?? "-"],
    ["Bedrooms", item.bedrooms ? `${item.bedrooms} BHK` : "-"],
    ["Floors", item.floors ? String(item.floors) : "-"],
    ["Availability", item.slots_available === 0 ? "Fully booked" : `${item.slots_available} ${item.slots_available === 1 ? "slot" : "slots"} open`],
  ];
  page.drawText("SPECIFICATIONS", { x: M, y, size: 9, font: bold, color: MUTED });
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.6, color: MUTED });
  y -= 20;
  for (const [k, v] of specs) {
    page.drawText(safe(k), { x: M, y, size: 11, font: sans, color: MUTED });
    page.drawText(safe(v), { x: M + 160, y, size: 11, font: bold, color: INK });
    y -= 20;
  }
  y -= 14;

  page.drawText("DRAWN FOR", { x: M, y, size: 9, font: bold, color: MUTED });
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.6, color: MUTED });
  y -= 20;
  const plots = item.suits.plots.length ? item.suits.plots.join(", ") : "-";
  const types = item.suits.types.length ? item.suits.types.map((t) => t[0].toUpperCase() + t.slice(1)).join(", ") : "-";
  for (const [k, v] of [["Plot sizes (ft)", plots], ["Project types", types]] as const) {
    page.drawText(k, { x: M, y, size: 11, font: sans, color: MUTED });
    for (const [i, line] of wrap(v, bold, 11, W - 160).entries()) page.drawText(line, { x: M + 160, y: y - i * 15, size: 11, font: bold, color: INK });
    y -= 20;
  }

  page.drawLine({ start: { x: M, y: 90 }, end: { x: M + W, y: 90 }, thickness: 0.6, color: MUTED });
  page.drawText("Prices are in Indian rupees. Availability and prices may change. Book at plotline-studio.vercel.app", { x: M, y: 70, size: 9, font: sans, color: MUTED });
  page.drawText(safe(`plotline-studio.vercel.app/plans/${item.slug}`), { x: M, y: 56, size: 9, font: sans, color: MUTED });

  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${item.slug}-brochure.pdf"`,
      "cache-control": "public, max-age=300",
    },
  });
}
