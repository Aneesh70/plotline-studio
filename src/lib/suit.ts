/** What an item is designed for: the plot sizes (e.g. "30x40") and project types (e.g. "residential"). */
export type Suits = { plots: string[]; types: string[] };

/** The plot and project a visitor is checking against. */
export type FitContext = { plot: string; type: string };

/** An item suits a project when its list contains BOTH the plot size AND the project type. */
export function suitsProject(suits: Suits, ctx: FitContext): boolean {
  return suits.plots.includes(ctx.plot) && suits.types.includes(ctx.type);
}
