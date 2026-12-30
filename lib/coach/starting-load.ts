/**
 * What a first session on a movement should do, when the app has no personal basis for a number.
 *
 * This module exists because of a correction. An earlier version read the equipment's standard
 * weights (a 20 kg bar, the lightest dumbbell on a rack) and printed them as the session's
 * prescription, then told the user to add a step. That was wrong in two ways: an equipment
 * standard describes the equipment, not what a beginner can lift, and "add 5 kg" is a
 * progression handed out before any performance was confirmed.
 *
 * So this module no longer returns a starting kilogram at all. It returns a calibration:
 *
 *   - barbell   : the bar alone, or a lighter bar when the bar is too heavy, rehearsed with no
 *                 added plates, then the smallest pair of plates at a time until the target reps
 *                 are clean
 *   - dumbbell  : the lightest pair the person can control with clean form - not a fixed number,
 *                 because racks differ
 *   - machine   : the lowest setting they can control, one increment at a time; one machine's
 *                 number is not another machine's and is not a bar's or a dumbbell's
 *   - anything else loaded: the lightest resistance they can control
 *   - bodyweight / holds: the movement, no load to set
 *
 * Every calibration says the same two things: leave two or three reps in reserve, and there is no
 * need to reach failure. A number appears in exactly one place - when the person has their own
 * measured set (`calibratedOneRm`), which is confirmed performance rather than a population
 * estimate - and even then a clinician's ceiling caps it.
 *
 * What deliberately does not happen here:
 *   - sex never selects a bar or a weight
 *   - age never changes the target: the plan's own rep number does, and the plan already carries
 *     the age and level rules the rest of the app uses
 *   - a ratio table is never turned into a first-session load. The app's ratio tables have not
 *     been validated per population, exercise and implement for this purpose, so they are not
 *     used here at all; the load tool keeps its own card, where the chain is shown and labelled
 *     an estimate
 *   - nothing is prescribed above what the person has confirmed
 *
 * Sources for every rule are in ./starting-load-sources, and `tools/starting-load-check.mjs`
 * fails the build when a calibration gains a number, loses its no-failure line, or cites a
 * source that is not in the registry.
 */
import { prescribeLoad, roundToStep, type LoadInput } from "../taz/load"
import { EQUIPMENT_MAP, carriesLoad, type LoadModel } from "../taz/equipment"
import type { Lang } from "../taz/i18n"
import { startingTextAll, type StartingKey } from "./starting-load-strings"
import type { StartingSourceId } from "./starting-load-sources"

export type StartingImplement = "barbell" | "dumbbell" | "machine" | "band" | "pullup_bar" | "bodyweight"

/** What the module needs from the knowledge row. A subset, so the caller owns the rest. */
export interface StartingMovement {
  id: string
  unit: "reps" | "seconds"
  needs: readonly string[]
  jointLoad: readonly string[]
  compound: boolean
  /** the primary region, from the knowledge base */
  primary: string
  /** the plan's own rep prescription for today. This is the only target the calibration aims at. */
  planReps?: number
}

/** What it needs to know about the person. */
export interface StartingPerson {
  /** the load model's own input: bodyweight, age, sex, height, level, weeks, screening */
  input: LoadInput
  /** every equipment item they own, including "bodyweight" */
  equipment: readonly string[]
  /** joint loads an injury has blocked, as the engine computes them */
  blockedJoints: readonly string[]
  /** a clinician's ceiling, when the screening recorded one. A limit, never a start. */
  ceilingKg?: number
}

export type StartingBasis = "calibration" | "own_set" | "no_number"

export interface StartingLoad {
  kind: "calibration" | "own_number" | "bodyweight" | "seconds" | "blocked" | "unavailable" | "refer"
  implement?: StartingImplement
  /** the rep target the calibration aims at: the plan's number, never an age band */
  reps: [number, number]
  /** a number appears only for the person's own measured set */
  kg?: number
  perHand?: boolean
  /** the equipment's smallest increment, for the weight stepper. Never a prescription. */
  stepKg?: number
  /** a clinician's cap, when one applies to the person's own number */
  ceilingKg?: number
  /** true when the person has no personal basis and the answer is a calibration */
  techniqueFirst: boolean
  basis: StartingBasis
  provisional: boolean
  sources: StartingSourceId[]
  sentence: StartingKey
  /** the no-failure line, always present on a calibration */
  reserve: Record<Lang, string> | null
  text: Record<Lang, string>
}

/** A barbell moves in 2.5 kg plates a side, so the smallest change in the total is 5 kg. */
export const PLATE_STEP_KG = 5
/** A dumbbell rack's smallest step is commonly 5 lb (about 2.3 kg); the pair itself is not fixed. */
export const DUMBBELL_STEP_KG = 2.5
/** The rep target when the caller has no plan number: the novice range, not a point target. */
export const FALLBACK_REPS: [number, number] = [8, 12]

/** Which implement a movement actually uses, first match wins, the same order the pill uses. */
export function implementFor(needs: readonly string[]): StartingImplement {
  // the needs are canonical equipment ids; the load model says what kind of implement it is, and
  // the old seven names still resolve so a knowledge row written before the model keeps working
  const models = needs.map((n) => EQUIPMENT_MAP[n]?.load ?? LEGACY_IMPLEMENT[n]).filter(Boolean)
  if (models.includes("barbell_total")) return "barbell"
  if (models.includes("dumbbell_per_hand")) return "dumbbell"
  if (models.includes("machine_stack") || models.includes("cable_effective")) return "machine"
  if (needs.includes("pullup_bar")) return "pullup_bar"
  if (models.includes("band") || needs.includes("band")) return "band"
  return "bodyweight"
}

const LEGACY_IMPLEMENT: Record<string, "barbell_total" | "dumbbell_per_hand" | "machine_stack"> = {
  barbell: "barbell_total", dumbbell: "dumbbell_per_hand", machine: "machine_stack",
}

/** Does this movement take an external load at all? */
export function isLoaded(needs: readonly string[]): boolean {
  return needs.some((n) => {
    const model = EQUIPMENT_MAP[n]?.load ?? LEGACY_IMPLEMENT[n]
    return Boolean(model) && carriesLoad(model as LoadModel)
  })
}

/** The equipment's own increment, for the stepper. A machine's increment is its own. */
export function stepFor(implement: StartingImplement): number | undefined {
  if (implement === "barbell") return PLATE_STEP_KG
  if (implement === "dumbbell") return DUMBBELL_STEP_KG
  return undefined
}

/**
 * May the app show this person a personalized number?
 *
 * Only when the number comes from their own measured set AND the equipment the movement needs is
 * actually available. A population estimate, however carefully labelled, is still read as "what to
 * lift", so it is not shown as a number on any surface; those cases get the shared calibration.
 */
export function personalizedNumberAllowed(
  basis: "first_set" | "calibrated" | undefined,
  equipmentOwned: boolean,
): boolean {
  return basis === "calibrated" && equipmentOwned
}

/** Large muscle group or small one, from the movement's primary region. */
export function muscleClass(primary: string): "large" | "small" {
  return ["chest", "back", "quads", "glutes", "hamstrings"].includes(primary) ? "large" : "small"
}

function sourcesFor(implement: StartingImplement): StartingSourceId[] {
  if (implement === "barbell") return ["stronglifts_start", "acsm_2009", "acsm_2026", "nsca_older_2019"]
  if (implement === "dumbbell") return ["dumbbell_rack", "acsm_2009", "acsm_2026", "nsca_older_2019"]
  if (implement === "machine") return ["machine_stack", "acsm_2009", "acsm_2026", "nsca_older_2019"]
  return ["acsm_2009", "acsm_2026"]
}

function calibrationKey(implement: StartingImplement): StartingKey {
  if (implement === "barbell") return "calibrate_barbell"
  if (implement === "dumbbell") return "calibrate_dumbbell"
  if (implement === "machine") return "calibrate_machine"
  return "calibrate_free"
}

/**
 * The one call: a calibration, a guard, or the person's own confirmed number.
 */
export function startingLoad(movement: StartingMovement, person: StartingPerson): StartingLoad {
  const implement = implementFor(movement.needs)
  const planReps = movement.planReps !== undefined && movement.planReps > 0
    ? Math.round(movement.planReps)
    : undefined
  const reps: [number, number] = planReps !== undefined ? [planReps, planReps] : FALLBACK_REPS
  /** the sentence says the plan's number, or the range when the caller has no plan */
  const repsText = planReps !== undefined ? String(planReps) : `${FALLBACK_REPS[0]}-${FALLBACK_REPS[1]}`

  const reserve = startingTextAll("no_failure")
  const base = { reps, reserve, techniqueFirst: true, provisional: true, ceilingKg: person.ceilingKg }

  // 1. Equipment the user does not own: there is no first session to size.
  const missing = movement.needs.filter((n) => n !== "bodyweight" && !person.equipment.includes(n))
  if (missing.length > 0) {
    return { ...base, kind: "unavailable", sentence: "unavailable", text: startingTextAll("unavailable"), basis: "no_number", sources: [], reserve: null }
  }

  // 2. A marked area the movement loads: the plan has already swapped it, so guidance is a lie.
  if (movement.jointLoad.some((l) => person.blockedJoints.includes(l))) {
    return { ...base, kind: "blocked", sentence: "blocked", text: startingTextAll("blocked"), basis: "no_number", sources: [], reserve: null }
  }

  // 3. The screening decides first, exactly as the load model does.
  const estimate = prescribeLoad(movement.id, person.input)
  if (estimate.kind === "refer") {
    return { ...base, kind: "refer", sentence: "refer", text: startingTextAll("refer"), basis: "no_number", sources: [], reserve: null }
  }

  // 4. Bodyweight and holds have no load to set.
  if (movement.unit === "seconds") {
    return { ...base, kind: "seconds", implement, sentence: "hold_seconds", text: startingTextAll("hold_seconds", { reps: repsText }), basis: "no_number", sources: [] }
  }
  if (!isLoaded(movement.needs)) {
    return { ...base, kind: "bodyweight", implement, sentence: "bodyweight", text: startingTextAll("bodyweight", { reps: repsText }), basis: "no_number", sources: [] }
  }

  // 5. The person's own measured set: confirmed performance, so it may carry a number - and a
  //    clinician's ceiling still caps it. This is the only path in this module with a kilogram.
  if (estimate.kind === "load" && estimate.basis === "calibrated") {
    const capped = person.ceilingKg !== undefined && person.ceilingKg > 0 && estimate.kg > person.ceilingKg
    const kg = capped ? Math.max(estimate.step, roundToStep(person.ceilingKg as number, estimate.step)) : estimate.kg
    const sentence: StartingKey = capped ? "capped" : "own_number"
    return {
      ...base,
      kind: "own_number",
      implement: estimate.implement as StartingImplement,
      kg,
      perHand: estimate.perHand,
      stepKg: estimate.step,
      techniqueFirst: false,
      provisional: false,
      basis: "own_set",
      sentence,
      sources: ["acsm_2009"],
      reserve: null,
      text: startingTextAll(sentence, {
        kg: format(kg), reps: estimate.reps[1], ceiling: person.ceilingKg ?? "",
      }),
    }
  }

  // 6. Everything else: a technique-first calibration on the equipment in front of the person.
  const sentence = calibrationKey(implement)
  return {
    ...base,
    kind: "calibration",
    implement,
    stepKg: stepFor(implement),
    basis: "calibration",
    sentence,
    sources: sourcesFor(implement),
    text: startingTextAll(sentence, { reps: repsText }),
  }
}

function format(kg: number): string {
  const r = Math.round(kg * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
