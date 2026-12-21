/**
 * Reads a plot size such as "30x40", "30 X 40 ft", "30 by 40" or "30×40" out of free text.
 * Code, not the AI model, decides what the size is (AI-2, AI-3). Returns the smaller side first,
 * so 40x30 is read as the same plot as 30x40 turned round.
 */
const PATTERN = /(\d{1,3})\s*(?:x|×|\*|by)\s*(\d{1,3})/i;

export type ParsedPlot = { width: number; length: number; label: string };

export function parsePlotSize(text: string): ParsedPlot | null {
  const m = PATTERN.exec(text);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  // Real residential and commercial plots in this range. Anything else is a typo or nonsense.
  if (a < 10 || b < 10 || a > 500 || b > 500) return null;
  const [width, length] = a <= b ? [a, b] : [b, a];
  return { width, length, label: `${width}x${length}` };
}
