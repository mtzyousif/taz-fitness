/**
 * One switch for how the figure is dressed, and the two framings the catalogue needs.
 *
 * Coverage is a product decision, not a styling one. DECIDED 2026-12-20: clothed, for every
 * exercise in the catalogue - one standard, no mix. See docs/decisions/2026-12-20-figure-coverage.md.
 * Every figure reads this constant, so changing the answer is one line here and nothing per
 * exercise.
 */
export type FigureCoverage = "clothed" | "bare"
export const FIGURE_COVERAGE: FigureCoverage = "clothed"

export type FigureVariant = "viewer" | "thumb"
