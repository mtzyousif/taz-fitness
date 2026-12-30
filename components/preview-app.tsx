"use client"

import { useMemo } from "react"
import { TazApp } from "@/components/taz/taz-app"
import { MemoryStore } from "@/lib/taz/storage"
import { dayOffsetKey, type Profile, type Progress } from "@/lib/taz/data"

/**
 * /preview renders the app with no Pi provider and no persistence, so reviewers, judges
 * and the owner can see every screen in a normal browser. The demo data below never
 * touches a real account: MemoryStore keeps it in this tab only.
 */
const DEMO_PROFILE: Profile = {
  onboarded: true,
  injuries: [{ region: "back", severity: "moderate" }],
  equipment: "home",
  weight: 78,
  body: { age: 34, sex: "male", heightCm: 178 },
  level: "intermediate",
  goal: "strength",
  targetDate: dayOffsetKey(56),
  plan: { setDelta: 0, cardio: false },
  equipmentItems: ["band", "band_anchor", "dumbbells_fixed", "bench_flat"],
  equipmentSetup: { unitSystem: "metric", cableRatio: { cable_high: 2, cable_low: 2, cable_functional: 2 }, barWeightKg: 5 },
  answers: { goal: "strength", daysPerWeek: 4, sessionMinutes: 50, experience: "intermediate", sleepHours: 7.5, activity: "moderate", diet: "none" },
  createdAt: 1766000000000,
}

/** A few days of history so the demo shows a real streak instead of an empty log. */
const DEMO_LOGS = [1, 2, 4, 5].map((daysAgo) => ({
  id: `demo-${daysAgo}`,
  at: Date.now() - daysAgo * 86400000,
  exerciseId: "dbcurl",
  sets: 3,
  reps: 12,
  unit: "reps" as const,
  energy: 34,
  weightKg: 10,
  weightEntered: 10,
  weightUnit: "metric" as const,
}))

const DEMO_PROGRESS: Partial<Progress> = {
  streak: 4,
  totalReps: 620,
  totalHoldSeconds: 240,
  totalWorkouts: 11,
  energyToday: 28,
  completedToday: ["pushup"],
  logs: [
    ...DEMO_LOGS,
    { id: "demo-today", at: Date.now(), exerciseId: "pushup", sets: 3, reps: 12, unit: "reps" as const, energy: 28 },
  ],
}

const DEMO_SEED = { profile: DEMO_PROFILE, progress: DEMO_PROGRESS }

export function PreviewApp() {
  const store = useMemo(() => new MemoryStore(), [])
  return <TazApp store={store} mode="preview" seed={DEMO_SEED} />
}
