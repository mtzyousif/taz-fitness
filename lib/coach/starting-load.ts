/**
 * The weight for a first session, and nothing more.
 *
 * The rule this module exists to enforce is the one the user asked for in their own words: a
 * beginner does not open a dumbbell movement at 10 or 20 kg, and a machine's number is not a
 * barbell's number. But the same message is easy to over-read into a universal kilogram table,
 * and that would be the opposite of what they asked for ("take the standard information from
 * training references, not personal estimates"). So this module never invents a kilogram. It
 * returns one of exactly four things:
 *
 *   1. the equipment's own lightest setting, when the equipment has a standard weight
 *      (an Olympic bar is 20 kg, a women's bar 15 kg, the lightest dumbbell on a standard rack
 *      is 2.5 kg, a machine's stack starts at its own lowest plate);
 *   2. the load model's own published estimate, for a trained lifter on a movement the model
 *      has a ratio for - unchanged, still provisional, still explained by the load card;
 *   3. a calibration: a rep target and "go up until this is hard but clean", with no number,
 *      when no published starting load exists for the movement;
 *   4. a refusal: the screening refers, the injury blocks the joint, the equipment is missing.
 *
 * What deliberately does NOT vary the number:
 *   - sex does not multiply anything. The published ratio rows are already per sex, and the
 *     only place sex appears here is which competition bar exists (20 kg men's, 15 kg women's).
 *   - age does not multiply the floor. It changes the rep target (10-15 for a beginner over 60,
 *     from the NSCA position statement) and, on the ratio path, the load model's own age factor.
 *   - the target muscle does not scale a start either. It changes the published ratio family
 *     where one exists (a curl's norm is not a squat's), and it changes the size of the next
 *     step (ACSM: 2-10%, smaller for small muscles), not the first weight.
 *   - equipment DOES change the number, because the equipment is what has a standard weight.
 *     That is the whole point of the split: bar, dumbbell, machine.
 *
 * Every rule above cites a source in ./starting-load-sources, and
 * `tools/starting-load-check.mjs` proves the four outcomes, the guards, and the six languages.
 */
import { prescribeLoad, roundToStep, tierFor, type LoadInput, type Sex } from "../taz/load"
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
  /** the plan's own rep prescription for today, when the caller has it. The sentences aim at
   *  the plan's number, not at the level's range, so the card cannot say 12 while the plan
   *  above it says 10. */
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
  /** a clinician's ceiling, when the screening recorded one */
  ceilingKg?: number
}

export type StartingBasis = "published_ratio" | "own_set" | "implement_floor" | "no_number"

export interface StartingLoad {
  kind: "load" | "calibration" | "bodyweight" | "seconds" | "blocked" | "unavailable" | "refer"
  /** the number to start at, when the app can defend one. Dumbbell: per hand. Barbell: total. */
  kg?: number
  perHand?: boolean
  implement?: StartingImplement
  /** the smallest weight change this implement can express. Undefined when it is machine-specific. */
  stepKg?: number
  barKg?: number
  /** the plan's own estimate sits under the bar: a lighter bar or dumbbells are the answer */
  belowBar?: boolean
  reps: [number, number]
  basis: StartingBasis
  /** true while the number is a floor or a population estimate, never the user's own set */
  provisional: boolean
  sources: StartingSourceId[]
  sentence: StartingKey
  text: Record<Lang, string>
}

/** IWF: the men's competition bar weighs 20 kg, the women's 15 kg. */
export const BAR_KG_MEN = 20
export const BAR_KG_WOMEN = 15
/** The lightest dumbbell on a standard commercial rack: 5 lb, the industry-standard 5 lb step. */
export const DUMBBELL_FLOOR_KG = 2.5
export const DUMBBELL_STEP_KG = 2.5
/** A barbell moves in 2.5 kg plates a side, so the smallest change in the total is 5 kg. */
export const PLATE_STEP_KG = 5
/** Rep targets. ACSM: a novice trains at an 8-12 RM. NSCA: a beginner over 60 at 10-15. */
export const NOVICE_REPS: [number, number] = [8, 12]
export const OLDER_NOVICE_REPS: [number, number] = [10, 15]
export const YOUTH_REPS: [number, number] = [6, 12]

/** The regions whose movements carry the large-muscle ratios and the larger jump allowance. */
export const LARGE_REGIONS: readonly string[] = ["chest", "back", "quads", "glutes", "hamstrings"]

/** Which implement a movement actually uses, first match wins, the same order the pill uses. */
export function implementFor(needs: readonly string[]): StartingImplement {
  const set = new Set(needs)
  if (set.has("barbell")) return "barbell"
  if (set.has("dumbbell")) return "dumbbell"
  if (set.has("machine")) return "machine"
  if (set.has("pullup_bar")) return "pullup_bar"
  if (set.has("band")) return "band"
  return "bodyweight"
}

/**
 * The bar this lifter's floor is. A woman's bar is 15 kg; everyone else, including a lifter who
 * did not answer, gets 15 kg as the floor, because a floor that is too light is a session the
 * user can fix in one set and a floor that is too heavy is not.
 */
export function barFor(sex: Sex | undefined): number {
  return sex === "male" ? BAR_KG_MEN : BAR_KG_WOMEN
}

/** Large muscle group or small one, from the movement's primary region. */
export function muscleClass(primary: string): "large" | "small" {
  return LARGE_REGIONS.includes(primary) ? "large" : "small"
}

/** The rep target the first set is sized for. Age changes this; it does not change a kilogram. */
export function repTargetFor(input: LoadInput): [number, number] {
  const tier = tierFor(input)
  const age = input.body.age
  if (age !== undefined && age >= 60 && (tier === "untrained" || tier === "beginner")) {
    return OLDER_NOVICE_REPS
  }
  if (age !== undefined && age < 18) return YOUTH_REPS
  return NOVICE_REPS
}

/** Does this movement take an external load at all? */
export function isLoaded(needs: readonly string[]): boolean {
  return needs.some((n) => n === "barbell" || n === "dumbbell" || n === "machine")
}

/** The smallest change the implement can express, when it has one. Machines differ by machine. */
export function stepFor(implement: StartingImplement): number | undefined {
  if (implement === "barbell") return PLATE_STEP_KG
  if (implement === "dumbbell") return DUMBBELL_STEP_KG
  return undefined
}

/** The sources behind each rule, so the card can print them and the test can check them. */
function sourcesFor(implement: StartingImplement, older: boolean): StartingSourceId[] {
  const out: StartingSourceId[] = []
  if (implement === "barbell") out.push("stronglifts_start", "iwf_bar", "acsm_2009")
  else if (implement === "dumbbell") out.push("dumbbell_rack", "acsm_2009")
  else if (implement === "machine") out.push("machine_stack", "acsm_2026", "nsca_older_2019")
  else out.push("acsm_2026")
  if (older && !out.includes("nsca_older_2019")) out.push("nsca_older_2019")
  return out
}

/**
 * The one call. Returns the weight a first session should open at, with the sentence and the
 * sources, or the reason there is no weight.
 */
export function startingLoad(movement: StartingMovement, person: StartingPerson): StartingLoad {
  const say = (
    kind: StartingLoad["kind"],
    sentence: StartingKey,
    vars: Record<string, string | number> = {},
  ) => ({ kind, sentence, text: startingTextAll(sentence, vars) })

  const implement = implementFor(movement.needs)
  const reps = repTargetFor(person.input)
  /** the number the sentence aims at: the plan's own reps when the caller passed them */
  const target = movement.planReps !== undefined && movement.planReps > 0
    ? Math.round(movement.planReps)
    : reps[1]
  const older = person.input.body.age !== undefined && person.input.body.age >= 60

  // 1. Equipment the user does not own: there is no first session to size.
  const missing = movement.needs.filter((n) => n !== "bodyweight" && !person.equipment.includes(n))
  if (missing.length > 0) {
    return { ...say("unavailable", "unavailable"), reps, basis: "no_number", provisional: true, sources: [] }
  }

  // 2. A marked area the movement loads: the plan has already swapped it, so a number is a lie.
  if (movement.jointLoad.some((l) => person.blockedJoints.includes(l))) {
    return { ...say("blocked", "blocked"), reps, basis: "no_number", provisional: true, sources: [] }
  }

  // 3. The screening decides first, exactly as the load model does.
  const estimate = prescribeLoad(movement.id, person.input)
  if (estimate.kind === "refer") {
    return { ...say("refer", "refer"), reps, basis: "no_number", provisional: true, sources: [] }
  }

  // 4. Bodyweight and holds have no load to set.
  if (movement.unit === "seconds") {
    return { ...say("seconds", "hold_seconds", { reps: target }), reps, implement, basis: "no_number", provisional: true, sources: [] }
  }
  if (!isLoaded(movement.needs)) {
    return { ...say("bodyweight", "bodyweight", { reps: target }), reps, implement, basis: "no_number", provisional: true, sources: [] }
  }

  // 5. A lifter who has measured their own set: their number, not a floor and not a prior.
  if (estimate.kind === "load" && estimate.basis === "calibrated") {
    const kg = capTo(estimate.kg, person.ceilingKg, estimate.step)
    const sentence: StartingKey = kg.capped ? "capped" : "own_number"
    return {
      ...say("load", sentence, {
        kg: format(kg.kg), ceiling: person.ceilingKg ?? "", reps: estimate.reps[1],
      }),
      kg: kg.kg, perHand: estimate.perHand, implement: estimate.implement as StartingImplement,
      stepKg: estimate.step, reps: estimate.reps, basis: "own_set", provisional: false,
      sources: ["acsm_2009"], sentence,
    }
  }

  const tier = tierFor(person.input)
  const trained = tier === "intermediate" || tier === "advanced"

  // 6. A trained lifter on a movement the load model has a published ratio for: its number.
  //    This is the only path that returns an estimate rather than an equipment weight, and the
  //    load card is where its arithmetic is shown.
  if (trained && estimate.kind === "load") {
    const kg = capTo(estimate.kg, person.ceilingKg, estimate.step)
    const sentence: StartingKey = kg.capped ? "capped" : "estimate_number"
    return {
      ...say("load", sentence, {
        kg: format(kg.kg), ceiling: person.ceilingKg ?? "", reps: estimate.reps[1],
      }),
      kg: kg.kg, perHand: estimate.perHand, implement: estimate.implement as StartingImplement,
      stepKg: estimate.step, reps: estimate.reps, basis: "published_ratio", provisional: true,
      sources: ["acsm_2009"], sentence,
    }
  }

  // 7. A machine: its stack is its own. No kilogram from a bar or a dumbbell ratio, ever.
  if (implement === "machine") {
    return {
      ...say("calibration", "calibrate_machine", { reps: target }),
      implement, reps, basis: "no_number", provisional: true,
      sources: sourcesFor(implement, older),
    }
  }

  // 8. A beginner on a barbell: the empty bar, which is what standard novice programmes use.
  //    Only a beginner: a trained lifter gets a calibration below, not the empty bar again.
  if (implement === "barbell" && !trained) {
    const bar = barFor(person.input.body.sex)
    const belowBar = estimate.kind === "load" && estimate.belowBar
    const kg = capTo(bar, person.ceilingKg, PLATE_STEP_KG)
    const sentence: StartingKey = kg.capped
      ? "capped"
      : belowBar ? "start_below_bar" : "start_bar"
    return {
      ...say("load", sentence, {
        bar: format(bar), step: format(PLATE_STEP_KG), reps: target,
        ceiling: person.ceilingKg ?? "", kg: format(kg.kg),
      }),
      kg: kg.kg, implement, stepKg: PLATE_STEP_KG, barKg: bar, belowBar,
      reps, basis: "implement_floor", provisional: true,
      sources: sourcesFor(implement, older),
    }
  }

  // 9. A beginner on dumbbells: the lightest pair on a standard rack, per hand.
  if (implement === "dumbbell" && !trained) {
    const kg = capTo(DUMBBELL_FLOOR_KG, person.ceilingKg, DUMBBELL_STEP_KG)
    const sentence: StartingKey = kg.capped ? "capped" : "start_dumbbell"
    return {
      ...say("load", sentence, {
        kg: format(kg.kg), reps: target, ceiling: person.ceilingKg ?? "",
      }),
      kg: kg.kg, perHand: true, implement, stepKg: DUMBBELL_STEP_KG,
      reps, basis: "implement_floor", provisional: true,
      sources: sourcesFor(implement, older),
    }
  }

  // 10. Anything else loaded (band-assisted, a machine substitute with no stack standard):
  //     a calibration, with the rep target and no invented number.
  return {
    ...say("calibration", "calibrate_free", { reps: target }),
    implement, reps, basis: "no_number", provisional: true,
    sources: sourcesFor(implement, older),
  }
}

/** A clinician's ceiling caps any number, and a ceiling under the bar means the bar is out. */
function capTo(kg: number, ceiling: number | undefined, step: number): { kg: number; capped: boolean } {
  if (ceiling === undefined || !(ceiling > 0)) return { kg, capped: false }
  if (kg <= ceiling) return { kg, capped: false }
  return { kg: Math.max(step, roundToStep(ceiling, step)), capped: true }
}

function format(kg: number): string {
  const r = Math.round(kg * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
