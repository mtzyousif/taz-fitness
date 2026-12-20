/**
 * Bridges the coaching engine to the app's day-to-day plan: the week, today, and the rest days
 * the streak depends on. Falls back to the plain catalogue plan when the interview has not been
 * run yet, so the app is never without a plan.
 */
import {
  buildWeekPlan, getExercise, type Exercise, type Profile,
} from "@/lib/taz/data"
import { buildProgram, DEFAULT_ANSWERS, type Program } from "./engine"
import { DEFAULT_KNOWLEDGE, type CoachKnowledge } from "./knowledge"

export function programFor(profile: Profile, knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE): Program {
  return buildProgram(profile.answers ?? { ...DEFAULT_ANSWERS, goal: profile.goal, experience: profile.level }, profile, knowledge)
}

export function weekFor(profile: Profile, knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE) {
  return programFor(profile, knowledge).week
}

export function restDaysFor(profile: Profile, knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE): Set<number> {
  const week = weekFor(profile, knowledge)
  return new Set(week.map((d, i) => (d.rest ? i : -1)).filter((i) => i >= 0))
}

export function todayFor(
  profile: Profile,
  knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE,
): { rest: boolean; exercises: Exercise[] } {
  if (!profile.answers) {
    // no interview yet: the plain catalogue plan
    const week = buildWeekPlan(profile)
    const day = week[new Date().getDay()]
    if (!day || day.rest) return { rest: true, exercises: [] }
    return {
      rest: false,
      exercises: day.exerciseIds.map((id) => getExercise(id)).filter((e): e is Exercise => Boolean(e)),
    }
  }
  const week = weekFor(profile, knowledge)
  const day = week[new Date().getDay()]
  if (!day || day.rest) return { rest: true, exercises: [] }
  return {
    rest: false,
    exercises: day.ids.map((id) => getExercise(id)).filter((e): e is Exercise => Boolean(e)),
  }
}
