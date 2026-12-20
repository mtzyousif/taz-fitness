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
  level: "intermediate",
  goal: "strength",
  targetDate: dayOffsetKey(56),
  plan: { setDelta: 0, cardio: false },
  createdAt: 1766000000000,
}

const DEMO_PROGRESS: Partial<Progress> = {
  streak: 4,
  totalReps: 620,
  totalHoldSeconds: 240,
  totalWorkouts: 11,
  energyToday: 92,
  completedToday: ["pushup"],
}

const DEMO_SEED = { profile: DEMO_PROFILE, progress: DEMO_PROGRESS }

export function PreviewApp() {
  const store = useMemo(() => new MemoryStore(), [])
  return <TazApp store={store} mode="preview" seed={DEMO_SEED} />
}
