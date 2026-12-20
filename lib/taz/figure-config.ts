/**
 * One switch for how the figure is dressed, and the two framings the catalogue needs.
 *
 * Coverage is a product decision, not a styling one: the owner has not ruled yet on one
 * standard across all 87 exercises (the reviewer's recommendation is the clothed figure, for
 * consistency and for this market). Until he does, the whole app reads this constant, so
 * changing the answer is one line here and nothing per exercise.
 */
export type FigureCoverage = "clothed" | "bare"
export const FIGURE_COVERAGE: FigureCoverage = "clothed"

export type FigureVariant = "viewer" | "thumb"
