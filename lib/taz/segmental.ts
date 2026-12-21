/**
 * The segmental reading: what the training record says about each of the 22 muscle layers.
 *
 * This is the flagship premium surface, and the first thing it has to be is honest about what it
 * is not. It cannot estimate regional muscle mass or body fat: the app holds no circumference, no
 * skinfold, no scan, and a per-region composition number built from height, weight and a
 * self-reported build band would be invented, not estimated. So there is no body-fat percentage
 * here, no muscle-mass figure, and no left/right claim - the log does not record which side worked,
 * so a "your left arm is behind" sentence would be a guess wearing a measurement's clothes.
 *
 * What it does instead is the thing the data can support: for each layer, how much direct work the
 * record holds this week, against what the plan asked for and against the level's target band.
 * That answers "which region am I behind on" in the only sense the app can defend - behind on work
 * done - and it is the question a user acts on anyway.
 *
 * Three states print no number at all, which is the rule this file exists to keep:
 *
 *   no_movement  the library for this profile has no movement that leads with this layer, so the
 *                app cannot say anything about it. `hip-flexors` and `shins` are in this state for
 *                every profile today. Printing 0 would blame the user for the catalogue's gap.
 *   not_in_plan  the library can train it but this plan does not ask for it. Nothing to measure
 *                against, so nothing to print.
 *   no_log       the log holds nothing in the window. One message, not 22 zeros: a wall of zeros
 *                reads as 22 findings and is really one absence.
 *
 * Units and ownership:
 *  - a set counts toward the layers a movement LEADS with (its strongest layer or layers, read
 *    from the record's own map). Work a movement only assists is reported separately and never
 *    added, so a push-up cannot make the triceps look trained to the plan's standard.
 *  - "what the plan asked for" is counted from the program the app built, per layer. The plan owns
 *    its prescription; this file only adds it up per layer instead of per session.
 *  - "the level's target band" is the knowledge base's landmark, passed in. Not a second copy.
 */
import { getExercise, type Exercise, type WorkoutLogEntry } from "./data"
import { MUSCLE_LAYERS, type MuscleLayer } from "./muscles"

/** One week, because every number this compares against is a weekly number. */
export const WINDOW_DAYS = 7

export type CoverageBand = "none" | "short" | "met" | "over"

/**
 * How much the number is worth. There is no "high": the log stores sets and reps, not load, so the
 * intensity of a set is unknown and a confident claim would be a lie about the record.
 */
export type Confidence = "none" | "low" | "moderate"

export type RefusalKey = "no_movement" | "not_in_plan" | "no_log"

export interface SegmentalRegion {
  layer: MuscleLayer
  /** sets the current plan asks for this layer this week, from the program the app built */
  plannedSets: number
  /** sets logged in the window on movements that lead with this layer */
  sets: number
  /** sets logged in the window on movements that only assist it */
  assistSets: number
  /** logged entries behind `sets` */
  entries: number
  band: CoverageBand | null
  confidence: Confidence
  /** why there is no band, when there is none */
  refusal: RefusalKey | null
}

export interface SegmentalReport {
  window: {
    days: number
    from: number
    to: number
    /** entries inside the window that name a known movement and a positive number of sets */
    entries: number
    /** entries naming a movement the catalogue does not hold; counted, never attributed */
    unknownEntries: number
    /** entries with no sets to count */
    ignoredEntries: number
    /** how many of the window's days the log can actually see: the log may be younger than the window */
    coveredDays: number
  }
  regions: SegmentalRegion[]
  /** the layers the plan asked for and the record did not deliver, most behind first */
  behind: MuscleLayer[]
  /**
   * The level's target band for direct sets per muscle per week: a band with a minimum, not a
   * floor. Carried so the card can print the comparison; owned by the knowledge base.
   */
  targetBand: [number, number]
  /**
   * Layers the plan asks for, but asks less of than the bottom of the level's target band. A
   * statement about the plan, never about the person: following the plan exactly still leaves these
   * layers under the band. Reported, and never used to turn a met week into a short one.
   */
  planBelowBand: MuscleLayer[]
  /** what the numbers are about. Never a body segment, never a side. */
  unit: "muscle_layer"
  laterality: false
  /**
   * The claim this report does not make. A regional composition estimate needs a measurement the
   * app does not collect; naming what is missing is the honest alternative to printing a guess.
   */
  composition: { supported: false; needs: "measurement"; reason: "no_measurement" }
  confidenceCeiling: "moderate"
}

export interface SegmentalInput {
  /** the program the app built for this profile */
  program: { days: Array<{ exercises: Array<{ id: string; sets: number }> }> }
  /** the movements this profile can actually do - the coach's own pool, not a second filter */
  pool: Exercise[]
  /** the log the app holds, oldest first or not */
  logs: WorkoutLogEntry[]
  /** the level's target band for direct sets per muscle per week, from the knowledge base */
  targetBand: [number, number]
  now?: number
  windowDays?: number
}

/** The layers a movement leads with: every layer tied at its own highest intensity. */
export function leadingLayers(e: Exercise): MuscleLayer[] {
  const map = e.muscles ?? {}
  const values = Object.values(map)
  if (values.length === 0) return []
  const max = Math.max(...values)
  return (Object.entries(map) as Array<[MuscleLayer, number]>)
    .filter(([, v]) => v === max)
    .map(([layer]) => layer)
}

/**
 * The plan's direct sets per muscle layer, for one week. One owner: the segmental reading and the
 * plan's own constraints both read this, so the card and the check cannot disagree about what the
 * plan asked for.
 */
export function plannedLayerSets(program: SegmentalInput["program"]): Map<MuscleLayer, number> {
  const planned = new Map<MuscleLayer, number>()
  for (const day of program.days ?? []) {
    for (const rx of day.exercises ?? []) {
      const ex = getExercise(rx.id)
      if (!ex) continue
      const sets = Math.max(0, Math.floor(Number(rx.sets) || 0))
      if (sets === 0) continue
      for (const layer of leadingLayers(ex)) planned.set(layer, (planned.get(layer) ?? 0) + sets)
    }
  }
  return planned
}

/**
 * The plan's INDIRECT sets per layer: work a movement does on a layer it does not lead with.
 * Counted separately and never added to the direct number - the convention is no credit, chosen
 * once here and shared with the plan's own constraints (see docs/decisions/2026-12-21-level-band-ruling.md).
 */
export function plannedAssistSets(program: SegmentalInput["program"]): Map<MuscleLayer, number> {
  const assist = new Map<MuscleLayer, number>()
  for (const day of program.days ?? []) {
    for (const rx of day.exercises ?? []) {
      const ex = getExercise(rx.id)
      if (!ex) continue
      const sets = Math.max(0, Math.floor(Number(rx.sets) || 0))
      if (sets === 0) continue
      const lead = new Set(leadingLayers(ex))
      for (const layer of workedLayers(ex)) {
        if (lead.has(layer)) continue
        assist.set(layer, (assist.get(layer) ?? 0) + sets)
      }
    }
  }
  return assist
}

/** Every layer a movement works at all, for the assist column. */
function workedLayers(e: Exercise): MuscleLayer[] {
  return Object.entries(e.muscles ?? {})
    .filter(([, v]) => v > 0)
    .map(([layer]) => layer as MuscleLayer)
}

const DAY_MS = 86400000

/**
 * The reading. Pure: it takes the plan, the pool and the log and returns numbers with their
 * reasons. It does not read a profile, a tier or a clock of its own.
 */
export function segmentalReport(input: SegmentalInput): SegmentalReport {
  const now = input.now ?? Date.now()
  const days = Math.max(1, input.windowDays ?? WINDOW_DAYS)
  const from = now - days * DAY_MS

  // ---- the plan's ask, per layer -------------------------------------------------------
  const planned = plannedLayerSets(input.program)

  // ---- what the library can lead with, for this profile --------------------------------
  const ledByPool = new Set<MuscleLayer>()
  for (const ex of input.pool ?? []) for (const layer of leadingLayers(ex)) ledByPool.add(layer)

  // ---- the window ----------------------------------------------------------------------
  let entries = 0
  let unknownEntries = 0
  let ignoredEntries = 0
  const direct = new Map<MuscleLayer, { sets: number; entries: number }>()
  const assist = new Map<MuscleLayer, number>()
  let oldest = Infinity
  for (const log of input.logs ?? []) {
    if (typeof log.at === "number" && log.at < oldest) oldest = log.at
    if (!(typeof log.at === "number" && log.at >= from && log.at <= now)) continue
    const sets = Math.max(0, Math.floor(Number(log.sets) || 0))
    if (sets === 0) { ignoredEntries++; continue }
    const ex = getExercise(log.exerciseId)
    if (!ex) { unknownEntries++; continue }
    entries++
    const lead = new Set(leadingLayers(ex))
    for (const layer of lead) {
      const cur = direct.get(layer) ?? { sets: 0, entries: 0 }
      direct.set(layer, { sets: cur.sets + sets, entries: cur.entries + 1 })
    }
    for (const layer of workedLayers(ex)) {
      if (lead.has(layer)) continue
      assist.set(layer, (assist.get(layer) ?? 0) + sets)
    }
  }

  // How much of the window the log can see at all. A three-day-old log inside a seven-day window
  // has three days of evidence behind it, and the confidence has to say so.
  const coveredDays = input.logs?.length ? Math.min(days, Math.max(0, Math.floor((now - oldest) / DAY_MS))) : 0

  // ---- the readings --------------------------------------------------------------------
  const regions: SegmentalRegion[] = MUSCLE_LAYERS.map((layer) => {
    const plan = planned.get(layer) ?? 0
    const got = direct.get(layer) ?? { sets: 0, entries: 0 }
    const assistSets = assist.get(layer) ?? 0
    const base = { layer, plannedSets: plan, sets: got.sets, assistSets, entries: got.entries }

    if (!ledByPool.has(layer)) {
      return { ...base, band: null, confidence: "none", refusal: "no_movement" as const }
    }
    if (plan === 0) {
      return { ...base, band: null, confidence: "none", refusal: "not_in_plan" as const }
    }
    if (entries === 0) {
      return { ...base, band: null, confidence: "none", refusal: "no_log" as const }
    }

    let band: CoverageBand
    if (got.sets === 0) band = "none"
    else if (got.sets < plan) band = "short"
    else if (got.sets > input.targetBand[1]) band = "over"
    else band = "met"

    // CONVENTION: three logged sessions across the whole window is the least that can be called a
    // week's pattern; anything thinner is one session and a hope. The knowledge base has no
    // sample-size rule for a log, so this one is the app's own and is labelled as such.
    const confidence: Confidence = got.entries >= 3 && coveredDays >= days ? "moderate" : "low"
    return { ...base, band, confidence, refusal: null }
  })

  // ---- what is behind ------------------------------------------------------------------
  // Short of the plan, or the plan asked and nothing was logged: the same finding, sorted by the
  // size of the gap. A layer that is over is not "behind", and a layer with no number is not either.
  const behind = regions
    .filter((r) => r.refusal === null && (r.band === "short" || r.band === "none"))
    .sort((a, b) => (b.plannedSets - b.sets) - (a.plannedSets - a.sets))
    .map((r) => r.layer)

  const planBelowBand = regions
    .filter((r) => r.refusal === null && r.plannedSets > 0 && r.plannedSets < input.targetBand[0])
    .map((r) => r.layer)

  return {
    window: { days, from, to: now, entries, unknownEntries, ignoredEntries, coveredDays },
    regions,
    behind,
    targetBand: input.targetBand,
    planBelowBand,
    unit: "muscle_layer",
    laterality: false,
    composition: { supported: false, needs: "measurement", reason: "no_measurement" },
    confidenceCeiling: "moderate",
  }
}

/** The one region a card would lead with, or null when nothing is behind. */
export function mostBehind(report: SegmentalReport): SegmentalRegion | null {
  const layer = report.behind[0]
  return layer ? report.regions.find((r) => r.layer === layer) ?? null : null
}
