/**
 * The training-load model: what the bar should weigh, for this person, on this lift.
 *
 * Implements TRAINING-LOAD-SPEC-taz-fitness.md §6.2. Every table it reads comes from
 * ./load-tables, which is generated and checked against the spec's own reference rows by
 * `npm run tables:check`. Nothing here is a medical prescription: the screening gates the
 * number and sends the user to a clinician when a red flag is present, and every card built
 * from this module says where its number came from.
 *
 * The chain, exactly as the spec writes it:
 *
 *   prior    = bodyweight x ratio(sex, lift, tier) x ageFactor(age)   §7.2b, §3.4
 *   tier     is downgraded one step if BMI >= 30 and the shape band is not lean   §4.2
 *   opening  = 0.50 x prior (0.45 if age >= 60)                       §2.3, §6.2
 *   working  = band(level) x calibrated 1RM                           §6.2
 *   load     = round_to_equipment(working)                            §7.2
 *
 * Two states matter more than anything else in this file. Before the user has logged a set,
 * the app has a population prior and must say so. After one set of 3 to 8 reps, the user's
 * own number replaces it and the prior is gone. That is the mechanism the whole model is
 * built around, and the copy on every card follows from which state it is in.
 */
import {
  AGE_FACTORS, BANDS, BAR_KG, IMPLEMENT_FACTOR, INCREMENT_KG, MOVEMENTS, PLATE_LADDER_KG,
  RATIOS, REP_RANGE, TIERS,
  type Implement, type LiftFamily, type Tier,
} from "./load-tables"

export type Sex = "male" | "female" | "unspecified"
export type LoadLevel = "beginner" | "intermediate" | "advanced"

/** The three body facts the prior cannot be computed without. All optional: the app asks for
 *  them, and a user who declines gets a start-light prescription instead of a wrong number. */
export interface BodyBasics {
  age?: number
  sex?: Sex
  heightCm?: number
}

export type ScreeningAnswer = "yes" | "no" | "unsure" | "declined"

/**
 * §5.1. Six questions, each one there because it changes the number or stops it.
 * Every field is optional and every field accepts "declined": a screening that blocks the
 * app is worse than no screening, so declining produces a conservative prescription and a
 * note, not a wall.
 */
export interface Screening {
  /** chest pain, dizziness, breathlessness, or a diagnosed heart/metabolic/renal condition */
  symptoms?: ScreeningAnswer
  /** a clinician has diagnosed high blood pressure or a heart condition */
  heart?: ScreeningAnswer
  bp?: "normal" | "high" | "very_high" | "unknown" | "declined"
  diabetes?: "none" | "type1" | "type2" | "declined"
  pregnancy?: "na" | "pregnant" | "postpartum" | "declined"
  jointPain?: ScreeningAnswer
  /** a clinician gave a weight ceiling, or told the user to avoid something */
  restriction?: "none" | "ceiling" | "avoid" | "declined"
  ceilingKg?: number
}

export type ReferReason = "symptoms" | "blood_pressure" | "clinician_restriction"

export type NoteKey =
  | "cardiac_cap" | "pregnancy" | "pain_rule" | "diabetes" | "bp_controlled"
  | "unscreened" | "bmi_downgrade" | "older_beginner" | "youth_cap" | "ceiling_applied"
  | "below_bar" | "machine_stack" | "dumbbell_pair" | "return_after_break"

export type SentenceKey =
  | "first_session" | "first_session_trained" | "working_beginner" | "working_trained"
  | "older_beginner" | "start_light" | "capped_health" | "bodyweight"

export interface LoadInput {
  /** kg. The app's only body measurement today. */
  weightKg: number
  body: BodyBasics
  level: LoadLevel
  /** weeks of consistent training. Absent means unknown, which is treated as untrained. */
  trainingWeeks?: number
  screening?: Screening
  /** the user's own measured 1RM for this exercise, from a calibration set */
  calibratedOneRm?: number
}

export type LoadBasis = "first_set" | "calibrated"

/**
 * Every step of the arithmetic for one card, so the number can be followed rather than
 * trusted. The card shows this behind a disclosure; the tests assert it.
 */
export interface LoadChain {
  bodyweight: number
  sex: Sex
  tier: Tier
  ratio: number
  ageFactor: number
  prior: number
  /** the fraction of the 1RM the opening set uses, or 0 when the user's own number is in use */
  openingFraction: number
  openingKg: number
  band: number
  workingFromPriorKg: number
  implementFactor: number
  calibratedOneRm?: number
  step: number
  roundedKg: number
}

export type LoadResult =
  | { kind: "refer"; reason: ReferReason; notes: NoteKey[] }
  | { kind: "missing_body"; missing: ("age" | "sex" | "height")[]; notes: NoteKey[] }
  | { kind: "bodyweight"; reps: [number, number]; sentence: SentenceKey; notes: NoteKey[] }
  | {
      kind: "start_light"
      implement: Implement
      /** the smallest step the equipment can express */
      step: number
      reps: [number, number]
      sentence: SentenceKey
      notes: NoteKey[]
    }
  | {
      kind: "load"
      /** what to lift today, kg. For a dumbbell movement this is one hand. */
      kg: number
      /** the smallest step this equipment can express, for the ramp and the progression */
      step: number
      /** the figure before the rack step was applied: the chain's own answer */
      exactKg: number
      perHand: boolean
      implement: Implement
      /** barbell only: plates per side, inner to outer */
      plates?: number[]
      barKg?: number
      /** true when the load falls below the bar and needs a lighter bar or dumbbells */
      belowBar: boolean
      reps: [number, number]
      /** the estimated 1RM this load was sized from */
      oneRm: number
      basis: LoadBasis
      /** the fraction of the 1RM this load represents */
      band: number
      /** true while the number still comes from a population prior, not from the user */
      provisional: boolean
      /** the working load the number becomes once the user logs a calibration set */
      nextKg?: number
      /** dumbbells only: the next weight up on the rack, which is what to pick up if this one
       *  is wrong. It is not the progression, and it is a separate field so the card cannot
       *  present one as the other. */
      rackNext?: number
      capped: boolean
      sentence: SentenceKey
      notes: NoteKey[]
      chain: LoadChain
    }

const NOTE_ORDER: NoteKey[] = [
  "cardiac_cap", "pregnancy", "pain_rule", "diabetes", "bp_controlled", "unscreened",
  "bmi_downgrade", "older_beginner", "youth_cap", "ceiling_applied", "return_after_break",
  "below_bar",
]

function sortedNotes(set: Set<NoteKey>): NoteKey[] {
  return NOTE_ORDER.filter((n) => set.has(n))
}

export function roundToStep(kg: number, step: number): number {
  if (!isFinite(kg) || step <= 0) return 0
  return Math.round(kg / step) * step
}

/**
 * The step at or below `kg`. A clinician's ceiling is a limit, not a target: rounding it to the
 * nearest step puts the prescription above the number the screening recorded - a 43 kg ceiling on a
 * 5 kg ladder became 45 kg, and 45 kg is over the ceiling.
 */
export function roundDownToStep(kg: number, step: number): number {
  if (!isFinite(kg) || step <= 0) return 0
  // the epsilon keeps a weight already on the step from being pushed a whole step down by float error
  return Math.floor(kg / step + 1e-9) * step
}

/** §3.4. Interpolated between the published knots, clamped at both ends, never extrapolated. */
export function ageFactor(age: number | undefined): number {
  if (age === undefined || !isFinite(age)) return 1
  const knots = AGE_FACTORS
  if (age <= knots[0][0]) return knots[0][1]
  const last = knots[knots.length - 1]
  if (age >= last[0]) return last[1]
  for (let i = 0; i < knots.length - 1; i++) {
    const a1 = knots[i][0]
    const v1 = knots[i][1]
    const a2 = knots[i + 1][0]
    const v2 = knots[i + 1][1]
    if (age >= a1 && age <= a2) return a2 === a1 ? v1 : v1 + ((v2 - v1) * (age - a1)) / (a2 - a1)
  }
  return 1
}

/** kg / m^2, or null when height is missing. Never shown as a number to the user. */
export function bmi(input: LoadInput): number | null {
  const h = input.body.heightCm
  if (!h || !isFinite(h) || h < 100 || h > 250) return null
  const m = h / 100
  return input.weightKg / (m * m)
}

/**
 * Which ratio row the prior comes from. The app's beginner level spans 0 to 6 months, and
 * the table's untrained row is for someone with no training behind them, so the first eight
 * weeks use the untrained row: at one month of training there is no strength adaptation for
 * a ratio to describe yet. Eight weeks is CONVENTION; the spec gives no cut-off.
 */
export function tierFor(input: LoadInput): Tier {
  const weeks = input.trainingWeeks
  if (weeks === undefined || !isFinite(weeks) || weeks < 8) return "untrained"
  if (input.level === "advanced") return "advanced"
  if (input.level === "intermediate") return "intermediate"
  return "beginner"
}

function ratioFor(family: LiftFamily, sex: Sex, tier: Tier): number {
  const row = RATIOS[family]
  if (sex === "male") return row.male[tier]
  if (sex === "female") return row.female[tier]
  // "prefer not to say": the midpoint of the two published rows. Not a third table.
  return (row.male[tier] + row.female[tier]) / 2
}

/**
 * §4.2, as the load specialist narrowed it on 20 December. BMI >= 30 drops the prior one tier
 * and nothing else does. The body-shape band used to cancel that drop for a lean answer, and
 * on one path it doubled a beginner's opening bench; no guideline in the spec contains a
 * body-shape-to-load formula, the BMI rule is itself CONVENTION, and the muscular case the
 * lean override was written for is already answered by the training-history question. The
 * band keeps its real job - exercise selection, the plan and the figure - and does not move
 * weight. Its only remaining influence here is the BMI it can no longer argue with.
 */
export function priorTier(input: LoadInput): { tier: Tier; downgraded: boolean } {
  const tier = tierFor(input)
  const b = bmi(input)
  const heavy = b !== null && b >= 30
  if (!heavy) return { tier, downgraded: false }
  const i = TIERS.indexOf(tier)
  if (i <= 0) return { tier, downgraded: false }
  return { tier: TIERS[i - 1], downgraded: true }
}

/** The population prior for one lift, §7.2b x §3.4. */
export function priorOneRm(family: LiftFamily, input: LoadInput): number {
  const tier = priorTier(input).tier
  const sex = input.body.sex ?? "unspecified"
  return input.weightKg * ratioFor(family, sex, tier) * ageFactor(input.body.age)
}

/** §6.4. The fraction of the 1RM the working set sits at. */
export function bandFor(input: LoadInput, capped?: number): { band: number; notes: NoteKey[] } {
  const tier = priorTier(input).tier
  const notes = new Set<NoteKey>()
  const age = input.body.age
  let band: number = BANDS[tier]
  const weeks = input.trainingWeeks ?? 0
  const newToTraining = tier === "untrained" || tier === "beginner"
  if (age !== undefined && age >= 60 && newToTraining) {
    band = weeks < 4 ? BANDS.olderBeginner : BANDS.olderBeginnerLater
    notes.add("older_beginner")
  }
  if (age !== undefined && age < 18) {
    band = Math.min(band, BANDS.youthCap)
    notes.add("youth_cap")
  }
  if (capped !== undefined) band = Math.min(band, capped)
  return { band, notes: sortedNotes(notes) }
}

/** §6.4. Which red flags stop the number, and which merely cap or annotate it. */
export function clearanceOf(
  input: LoadInput,
):
  | { status: "clear"; cap: number; notes: NoteKey[] }
  | { status: "refer"; reason: ReferReason; notes: NoteKey[] } {
  const s = input.screening
  const notes = new Set<NoteKey>()
  if (!s) {
    notes.add("unscreened")
    return { status: "clear", cap: 1, notes: sortedNotes(notes) }
  }
  if (s.symptoms === "yes") return { status: "refer", reason: "symptoms", notes: [] }
  if (s.bp === "very_high") return { status: "refer", reason: "blood_pressure", notes: [] }
  if (s.restriction === "avoid") return { status: "refer", reason: "clinician_restriction", notes: [] }

  let cap = 1
  if (s.heart === "yes") {
    cap = Math.min(cap, BANDS.cardiacCap)
    notes.add("cardiac_cap")
  }
  if (s.bp === "high") notes.add("bp_controlled")
  if (s.diabetes === "type1" || s.diabetes === "type2") notes.add("diabetes")
  if (s.pregnancy === "pregnant" || s.pregnancy === "postpartum") notes.add("pregnancy")
  if (s.jointPain === "yes") notes.add("pain_rule")
  if (s.restriction === "ceiling" && s.ceilingKg !== undefined && s.ceilingKg > 0) {
    notes.add("ceiling_applied")
  }
  if (
    s.symptoms === "unsure" || s.symptoms === "declined" ||
    s.bp === "declined" || s.bp === "unknown" ||
    s.heart === "unsure" || s.heart === "declined" ||
    s.restriction === "declined" ||
    s.jointPain === "declined" || s.jointPain === "unsure"
  ) {
    notes.add("unscreened")
  }
  return { status: "clear", cap, notes: sortedNotes(notes) }
}

/** §2.3 step 3. One set of 3 to 8 reps, both published equations, averaged. */
export function oneRmFromSet(loadKg: number, reps: number): number | null {
  if (!isFinite(loadKg) || loadKg <= 0) return null
  if (!isFinite(reps) || reps < 3 || reps > 8) return null
  const epley = loadKg * (1 + reps / 30)
  const brzycki = loadKg * (36 / (37 - reps))
  return Math.round((epley + brzycki) / 2)
}

/** §7.2. Plates per side, largest first, on a 20 kg bar. */
export function platesFor(totalKg: number): number[] {
  let perSide = (totalKg - BAR_KG) / 2
  if (perSide <= 0) return []
  const out: number[] = []
  for (const p of PLATE_LADDER_KG) {
    while (perSide >= p - 1e-9) {
      out.push(p)
      perSide -= p
    }
  }
  return out
}

export function repRangeFor(input: LoadInput): [number, number] {
  const tier = priorTier(input).tier
  const age = input.body.age
  if (age !== undefined && age < 18) return REP_RANGE.youth as [number, number]
  if (age !== undefined && age >= 60 && (tier === "untrained" || tier === "beginner")) {
    return REP_RANGE.olderBeginner as [number, number]
  }
  return (REP_RANGE[tier] ?? REP_RANGE.beginner) as [number, number]
}

/**
 * The rep range the plan prescribes, which the load module owns. A strength goal used to hand
 * a beginner 4-6 reps at 65% of an estimated maximum: a warm-up wearing a strength label. The
 * level decides the range, and the goal only narrows it where the level can carry it, which
 * is the advanced tier's heavy block and its volume block.
 */
export function planRepRange(
  input: LoadInput,
  goal: "strength" | "fat_loss" | "endurance" | "general",
): [number, number] {
  const tier = priorTier(input).tier
  if (tier === "advanced") {
    if (goal === "strength") return [4, 6]
    if (goal === "endurance") return [12, 20]
  }
  return repRangeFor(input)
}

/**
 * The one function the app calls. Returns a number only when it can defend it: a red flag
 * returns a referral, missing body facts return what is missing, and a movement with no
 * published ratio returns "start light" rather than an invented one.
 */
export function prescribeLoad(exerciseId: string, input: LoadInput): LoadResult {
  const clear = clearanceOf(input)
  if (clear.status === "refer") return { kind: "refer", reason: clear.reason, notes: clear.notes }

  const notes = new Set<NoteKey>(clear.notes)
  const reps = repRangeFor(input)

  const movement = MOVEMENTS[exerciseId]
  // A number exists only where a published ratio exists: the barbell table, plus the two
  // dumbbell movements that have a measured 1RM comparison (§7.7). Everything else - dumbbell
  // squat, row, curl, machine work, flys, raises - takes the no-table path rather than an
  // invented factor.
  if (!movement) {
    // No published ratio for this movement (flys, raises, calves, hip work, leg press, ...).
    // The spec's own mechanism replaces a prior with the user's number within one session,
    // so the honest prescription is a light first set and a calibration, not a guess.
    return {
      kind: "start_light",
      implement: "dumbbell",
      step: 2.5,
      reps,
      sentence: "start_light",
      notes: sortedNotes(notes),
    }
  }

  const missing: ("age" | "sex" | "height")[] = []
  if (input.body.age === undefined) missing.push("age")
  if (input.body.sex === undefined) missing.push("sex")
  if (input.body.heightCm === undefined) missing.push("height")
  if (missing.length > 0) return { kind: "missing_body", missing, notes: sortedNotes(notes) }

  const family = movement.family
  const implement = movement.implement
  const downgraded = priorTier(input).downgraded
  if (downgraded) notes.add("bmi_downgrade")

  const bandResult = bandFor(input, clear.cap)
  for (const n of bandResult.notes) notes.add(n)
  const band = bandResult.band

  // The movement's own ratio: 1.0 for a barbell, the published §7.7 figure for a dumbbell.
  const factor = movement.factor
  const perHand = implement === "dumbbell"
  const step = perHand ? 2.5 : INCREMENT_KG[implement]

  const age = input.body.age ?? 30
  const opening = age >= 60 ? BANDS.firstSetOlder : BANDS.firstSet

  const prior = priorOneRm(family, input)
  const calibrated =
    input.calibratedOneRm !== undefined && input.calibratedOneRm > 0 ? input.calibratedOneRm : null

  // Order matters, and this is the line the specialist's test names: the ratio is applied to
  // the 1RM prior FIRST, and the opening set is taken from the adjusted prior. The dumbbell
  // figure is a total across both hands, so the number the card shows is half of it.
  const adjustedOneRm = prior * factor
  const raw = calibrated !== null ? calibrated * band * factor : adjustedOneRm * opening
  const oneRm = calibrated !== null ? calibrated : adjustedOneRm
  // A barbell rounds as a total on the 5 kg ladder. A dumbbell rounds per hand on a 2.5 kg
  // rack step, and exactKg keeps the unrounded figure so the chain can be followed exactly.
  const exactKg = perHand ? raw / 2 : raw
  const totalKg = perHand ? roundToStep(raw, 5) : roundToStep(raw, step)
  let kg = roundToStep(exactKg, step)

  const ceiling =
    input.screening?.restriction === "ceiling" ? input.screening.ceilingKg : undefined
  let capped = false
  if (ceiling !== undefined && ceiling > 0 && kg > ceiling) {
    kg = roundDownToStep(ceiling, step)
    capped = true
  }
  // A load of nothing is not a prescription: the smallest expressible weight is the floor.
  if (kg < step) kg = step

  const belowBar = implement === "barbell" && kg < BAR_KG
  if (belowBar) notes.add("below_bar")

  const provisional = calibrated === null
  const thisTier = tierFor(input)
  const trained = thisTier === "intermediate" || thisTier === "advanced"
  let sentence: SentenceKey
  if (capped) sentence = "capped_health"
  // The provisional sentence follows the tier: telling an intermediate they are "new to this
  // lift" is a claim the app has no business making, and the number is the same either way.
  else if (provisional) sentence = trained ? "first_session_trained" : "first_session"
  else if (age >= 60 && (tierFor(input) === "untrained" || tierFor(input) === "beginner")) {
    sentence = "older_beginner"
  } else if (tierFor(input) === "intermediate" || tierFor(input) === "advanced") {
    sentence = "working_trained"
  } else sentence = "working_beginner"

  const nextKg = provisional
    ? Math.max(step, roundToStep(adjustedOneRm * band / (perHand ? 2 : 1), step))
    : undefined

  const chain: LoadChain = {
    bodyweight: input.weightKg,
    sex: input.body.sex ?? "unspecified",
    tier: tierFor(input),
    ratio: ratioFor(family, input.body.sex ?? "unspecified", priorTier(input).tier),
    ageFactor: Math.round(ageFactor(input.body.age) * 1000) / 1000,
    prior: Math.round(adjustedOneRm * 10) / 10,
    openingFraction: calibrated !== null ? 0 : opening,
    openingKg: Math.round(adjustedOneRm * opening * 10) / 10,
    band,
    workingFromPriorKg: Math.round(adjustedOneRm * band * 10) / 10,
    implementFactor: factor,
    step,
    roundedKg: totalKg,
  }
  if (calibrated !== null) chain.calibratedOneRm = calibrated

  const out: LoadResult = {
    kind: "load",
    kg,
    step,
    exactKg: Math.round(exactKg * 10) / 10,
    chain,
    perHand,
    implement,
    belowBar,
    reps,
    oneRm: Math.round(oneRm),
    basis: provisional ? "first_set" : "calibrated",
    band,
    provisional,
    capped,
    sentence,
    notes: sortedNotes(notes),
  }
  out.plates = platesFor(kg)
  out.barKg = BAR_KG
  if (nextKg !== undefined) out.nextKg = nextKg
  if (perHand) out.rackNext = kg + step
  return out
}

/** Human-readable load, in the app's unit. Dumbbells read as one hand, never as a pair. */
export function formatLoad(kg: number): string {
  const r = Math.round(kg * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
