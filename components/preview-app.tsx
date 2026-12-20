"use client"

import { useMemo } from "react"
import { TazApp } from "@/components/taz/taz-app"
import { MemoryStore } from "@/lib/taz/storage"
import { calorieGoalFor, dayOffsetKey, type Profile, type Progress } from "@/lib/taz/data"

/**
 * /preview renders the app with no Pi provider and no persistence, so reviewers, judges
 * and the owner can see every screen in a normal browser. The demo data below never
 * touches a real account: MemoryStore keeps it in this tab only.
 */
const DEMO_PROFILE: Profile = {
  onboarded: true,
  injuries: [{ region: "back", severity: "moderate" }],
  equipment: "home",
  age: 34,
  weight: 78,
  height: 178,
  level: "intermediate",
  goal: "strength",
  targetDate: dayOffsetKey(56),
  createdAt: 1766000000000,
}

const DEMO_PROGRESS: Partial<Progress> = {
  streak: 4,
  totalReps: 620,
  totalWorkouts: 11,
  calorieGoal: calorieGoalFor(DEMO_PROFILE),
  caloriesToday: 92,
  completedToday: ["pushup"],
}

const DEMO_SEED = { profile: DEMO_PROFILE, progress: DEMO_PROGRESS }

export function PreviewApp() {
  const store = useMemo(() => new MemoryStore(), [])
  return <TazApp store={store} mode="preview" seed={DEMO_SEED} />
}
