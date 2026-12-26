/**
 * Daily goals: two numbers the user sets, and what today has actually done against them.
 *
 * The rule from the load spec that shapes this file: a number the app prints carries its own
 * arithmetic. So the rollup does not just return "1,240 of 2,600"; it returns the sum and the
 * terms that produced it, and the card shows both.
 *
 * Minutes are an ESTIMATE and are labelled as one everywhere. The app does not time a session:
 * it derives minutes from the sets and reps it recorded, using the same 3 seconds a rep and
 * 45 seconds between sets the energy estimate uses (lib/taz/data.ts estimateEnergyKcal). It is
 * never called time trained.
 */
import type { Progress, WorkoutLogEntry } from "./data"

/**
 * The energy a planned session is worth, from the same per-exercise estimate the app uses when a
 * set is logged. This is what the daily goal defaults to, so the bar measures one kind of
 * quantity: exercise energy against the exercise the plan asked for. It is deliberately NOT the
 * nutrition target - 2739 kcal of food and 28 kcal of lifting share the word "energy" and nothing
 * else, and comparing them made a bar that could never fill.
 */
export function plannedSessionEnergy(
  items: Array<{ met: number; unit: "reps" | "seconds"; sets: number; reps: number }>,
  weightKg: number,
): number {
  let kcal = 0
  for (const it of items) {
    const minutes = it.unit === "seconds" ? (it.sets * (it.reps + 45)) / 60 : (it.sets * (it.reps * 3 + 45)) / 60
    kcal += (it.met * 3.5 * weightKg) / 200 * minutes
  }
  return Math.round(kcal)
}

export interface DailyGoal {
  /** kcal for the day. Defaults to the nutrition target the plan already computes. */
  kcal: number
  /** estimated active minutes for the day */
  minutes: number
}

/** Fallback only: the real default is the planned session (plannedSessionEnergy). Kept small on
 *  purpose - a fallback must never be an intake target wearing an exercise label. */
export const DEFAULT_GOAL: DailyGoal = { kcal: 250, minutes: 30 }
export const GOAL_MIN = { kcal: 800, minutes: 5 }
export const GOAL_MAX = { kcal: 6000, minutes: 240 }

/** Seconds of work plus rest for one logged entry, using the app's own convention. */
export function entryMinutes(entry: WorkoutLogEntry): number {
  const sets = Math.max(0, entry.sets)
  const reps = Math.max(0, entry.reps)
  const seconds = entry.unit === "seconds" ? sets * (reps + 45) : sets * (reps * 3 + 45)
  return seconds / 60
}

export interface DayRollup {
  date: string
  /** kcal, summed from the entries the app already stored */
  kcal: number
  /** estimated active minutes, from sets and reps */
  minutes: number
  entries: number
  sets: number
}

/**
 * One day's totals from the log. `date` is a local YYYY-MM-DD key; entries are matched on their
 * own local day so a session either side of midnight lands where the user experienced it.
 */
export function rollupForDay(progress: Progress, date: string): DayRollup {
  const dayEntries = progress.logs.filter((l) => localDayKey(l.at) === date)
  let kcal = 0
  let minutes = 0
  let sets = 0
  for (const e of dayEntries) {
    kcal += e.energy
    minutes += entryMinutes(e)
    sets += e.sets
  }
  return { date, kcal: Math.round(kcal), minutes: Math.round(minutes), entries: dayEntries.length, sets }
}

/** The same local-day rule the rest of the app uses, kept here so the rollup cannot drift. */
export function localDayKey(at: number): string {
  const d = new Date(at)
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${m}-${day}`
}

/**
 * Today's energy, from the log. `progress.energyToday` is a stored running total that can drift
 * from the entries it was accumulated from - a trimmed log, a seeded demo, an interrupted write -
 * and two places on the same screen reporting the same quantity was exactly the defect this
 * function exists to end. The log is the record; this is the only reader of "energy today".
 */
export function energyTodayOf(progress: Progress, now = Date.now()): number {
  return rollupForDay(progress, localDayKey(now)).kcal
}

export interface GoalLine {
  /** what has been done */
  done: number
  /** what was asked */
  goal: number
  /** 0 to 1, for a ring or a bar */
  pct: number
  met: boolean
}

export function goalLine(done: number, goal: number): GoalLine {
  const g = Math.max(1, goal)
  return { done, goal: g, pct: Math.min(1, done / g), met: done >= g }
}

/** Clamp a goal the user typed into the range the app is willing to print. */
export function clampGoal(goal: Partial<DailyGoal>, fallback: DailyGoal = DEFAULT_GOAL): DailyGoal {
  const k = Number(goal.kcal)
  const m = Number(goal.minutes)
  return {
    kcal: isFinite(k) && k > 0 ? Math.min(GOAL_MAX.kcal, Math.max(GOAL_MIN.kcal, Math.round(k))) : fallback.kcal,
    minutes: isFinite(m) && m > 0 ? Math.min(GOAL_MAX.minutes, Math.max(GOAL_MIN.minutes, Math.round(m))) : fallback.minutes,
  }
}

/**
 * The sentence that explains the minutes. It says what the number is made of, because the user
 * is entitled to know it was not measured.
 */
export function minutesBasis(rollup: DayRollup, lang: string): string {
  // One entry and several entries are different sentences in most languages, so each language
  // carries both forms instead of a plural suffix bolted onto a noun.
  const forms: Record<string, [string, string]> = {
    en: ["{sets} sets, one logged entry", "{sets} sets, {entries} logged entries"],
    ar: ["{sets} مجموعات، وتسجيل واحد", "{sets} مجموعات، و{entries} تسجيلات"],
    zh: ["{sets} 组，已记录 1 次", "{sets} 组，已记录 {entries} 次"],
    es: ["{sets} series, un registro", "{sets} series, {entries} registros"],
    hi: ["{sets} सेट, एक दर्ज प्रविष्टि", "{sets} सेट, {entries} दर्ज प्रविष्टियाँ"],
    fr: ["{sets} séries, une séance notée", "{sets} séries, {entries} séances notées"],
  }
  const pair = forms[lang] ?? forms.en
  const sentence = rollup.entries === 1 ? pair[0] : pair[1]
  return sentence.replace("{sets}", String(rollup.sets)).replace("{entries}", String(rollup.entries))
}
