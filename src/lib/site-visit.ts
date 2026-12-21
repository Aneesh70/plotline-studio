/** Site visit add-on (VISIT-1 to VISIT-3). The database function place_order() enforces the same fee and window. */
export const SITE_VISIT_FEE = 999;
export const VISIT_WINDOW_DAYS = 90;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Earliest and latest bookable dates. UTC days, matching the database's current_date. */
export function visitBounds(now = new Date()) {
  const max = new Date(now.getTime() + VISIT_WINDOW_DAYS * 86_400_000);
  return { min: iso(now), max: iso(max) };
}

export type VisitCheck = { ok: true; date: string } | { ok: false; message: string };

export function checkVisitDate(raw: string, now = new Date()): VisitCheck {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { ok: false, message: "Pick a date for the visit." };
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || iso(d) !== raw) return { ok: false, message: "That is not a real date." };
  const { min, max } = visitBounds(now);
  if (raw < min) return { ok: false, message: "That date has already passed. Pick today or a later date." };
  if (raw > max) return { ok: false, message: `We book visits up to ${VISIT_WINDOW_DAYS} days ahead. Pick an earlier date.` };
  return { ok: true, date: raw };
}
