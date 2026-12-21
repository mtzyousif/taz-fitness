/**
 * The two premium surfaces that had a declaration and nothing behind it, and the registry that
 * makes that state impossible to ship again.
 *
 * `injury_plan` and `adaptive_plan` were declared in the entitlement layer while the app only
 * implemented the free half of the injury feature (`injury_swap`, one movement replaced). A
 * declared surface with no implementation is worse than an undeclared one: `can()` answers yes,
 * a screen draws a card, and the card has nothing to say. So each surface here is a function that
 * returns the thing the surface is about, and `SURFACE_IMPL` names the module and export behind
 * every declared surface. `npm run check:premium` fails if a surface has no entry, if an entry
 * names a function that does not exist, or if a view comes back empty for a profile that should
 * have one.
 *
 * Nothing here invents a number. The injury view is the difference between the plan the engine
 * builds for this profile and the plan it would build with no injuries recorded - the same engine,
 * run twice, diffed. The adaptive view reports what the engine and the profile already decided:
 * the deload week, and the two adjustments the plan buttons set.
 */
import { buildProgram, type Program, type ProgramDay } from "@/lib/coach/engine"
import { DEFAULT_KNOWLEDGE, type CoachKnowledge } from "@/lib/coach/knowledge"
import { getExercise, injuryMap, type PlanAnswers, type Profile, type RegionId } from "@/lib/taz/data"
import type { SurfaceKey } from "@/lib/taz/entitlements"

/**
 * The registry. Every surface the entitlement layer declares names the export that produces it.
 * A screen still asks `can(profile, surface)` and nothing else; this table is for the build, not
 * for the screen.
 */
export const SURFACE_IMPL: Record<SurfaceKey, { module: string; export: string }> = {
  load_calculator: { module: "lib/taz/load", export: "prescribeLoad" },
  bmi_number: { module: "lib/taz/bmi", export: "computeBmi" },
  bmi_reading: { module: "lib/taz/bmi", export: "readingFor" },
  segmental_map: { module: "lib/taz/segmental", export: "segmentalReport" },
  adaptive_plan: { module: "lib/taz/premium", export: "adaptivePlanView" },
  injury_swap: { module: "lib/taz/data", export: "adaptExercise" },
  injury_plan: { module: "lib/taz/premium", export: "injuryPlanView" },
}

/** A movement the injury took out of the plan, and the injured regions it touches. */
export interface RemovedMovement {
  id: string
  /** the injured regions this movement works, from its own map - not a guess at causation */
  regions: RegionId[]
}

export interface InjuryDayChange {
  day: number
  label: string
  removed: RemovedMovement[]
  added: string[]
}

export interface InjuryPlanView {
  /** true when the injury actually changed the plan: the free swap is not this surface */
  applied: boolean
  /** every injured region the plan was rebuilt around */
  regions: RegionId[]
  days: InjuryDayChange[]
}

function idsOf(day: ProgramDay): string[] {
  return [...day.exercises, ...day.finishers].map((e) => e.id)
}

/**
 * The plan rebuilt around the injury, as a difference from the plan without it.
 *
 * `buildProgram` already avoids a blocked joint load and tries each movement's declared
 * alternatives, so this is the engine's own answer; the view only says what changed. When the two
 * plans are identical the surface has nothing to sell and says so (`applied: false`) rather than
 * showing an empty card that looks broken.
 */
export function injuryPlanView(
  profile: Profile,
  answers: PlanAnswers,
  knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE,
): InjuryPlanView {
  const regions = [...new Set(profile.injuries.map((i) => i.region))]
  if (regions.length === 0) return { applied: false, regions: [], days: [] }

  const withInjury = buildProgram(answers, profile, knowledge)
  const without = buildProgram(answers, { ...profile, injuries: [] }, knowledge)
  const injuries = injuryMap(profile)

  const days: InjuryDayChange[] = []
  for (let i = 0; i < Math.max(withInjury.days.length, without.days.length); i++) {
    const a = withInjury.days[i]
    const b = without.days[i]
    const now = new Set(a ? idsOf(a) : [])
    const before = new Set(b ? idsOf(b) : [])
    const removed = [...before].filter((id) => !now.has(id)).map((id) => ({
      id,
      regions: (getExercise(id)?.regions ?? []).filter((r) => injuries.has(r)),
    }))
    const added = [...now].filter((id) => !before.has(id))
    if (removed.length === 0 && added.length === 0) continue
    days.push({ day: i, label: a?.label ?? b?.label ?? "", removed, added })
  }

  return { applied: days.length > 0, regions, days }
}

export type PlanChangeKind = "deload" | "easier" | "harder" | "cardio"

export interface PlanChange {
  kind: PlanChangeKind
  /** what it did, in numbers the plan already holds */
  detail: string
}

export interface AdaptivePlanView {
  /** 1-based week inside the block */
  weekIndex: number
  deload: boolean
  deloadEveryWeeks: number
  /** every departure from the template the current plan actually carries, with its cause */
  changes: PlanChange[]
}

/**
 * The plan that changes, as the change record it already is: the deload week the engine computes
 * from the block position, and the two adjustments the profile holds. It does not predict a change
 * and does not invent a progression rule - a data-driven progression would need a rule the
 * specification does not have, and inventing one is the failure mode this project keeps paying for.
 */
export function adaptivePlanView(program: Program, profile: Profile): AdaptivePlanView {
  const changes: PlanChange[] = []
  if (program.deload) {
    changes.push({
      kind: "deload",
      detail: `week ${program.weekIndex} of ${program.deloadEveryWeeks}: sets cut, technique unchanged`,
    })
  }
  const setDelta = profile.plan?.setDelta ?? 0
  if (setDelta !== 0) {
    changes.push({ kind: setDelta < 0 ? "easier" : "harder", detail: `${setDelta > 0 ? "+" : ""}${setDelta} set per movement` })
  }
  if (profile.plan?.cardio) changes.push({ kind: "cardio", detail: "a second conditioning piece on every training day" })
  return {
    weekIndex: program.weekIndex,
    deload: program.deload,
    deloadEveryWeeks: program.deloadEveryWeeks,
    changes,
  }
}
