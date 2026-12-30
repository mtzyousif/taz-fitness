"use client"

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  DEFAULT_PROFILE, defaultSettings, defaultProgress,
  sanitizeProfile, profileToBlob,
  sanitizeSettings, settingsToBlob,
  sanitizeProgress, progressToBlob,
  sanitizeCoach, coachToBlob,
  sanitizeChallenges, challengesToBlob,
  sanitizeOneRm, oneRmToBlob,
  KEY_PROFILE, KEY_SETTINGS, KEY_PROGRESS, KEY_COACH, KEY_CHALLENGES, KEY_ONERM,
  todayKey, planSets, planReps, estimateEnergyKcal, estimate1rm, computeStreak,
  WEIGHT_CAP,
  ownedEquipment, setupFor, unitSystemFor,
  uid, cleanStr, clampNum, regionLabel, creditMatches, challengeCredit, challengeActive,
  challengeGoal, challengeDays,
  earnedBadgeIds,
  type Profile, type Settings, type Progress, type CoachMsg, type ChallengeState,
  type OneRmRecord, type BadgeId, type Injury, type Exercise, type Severity, type RegionId, type PlanAnswers,
} from "@/lib/taz/data"
import { dictFor, detectLang, langDir, type Dict, type Lang } from "@/lib/taz/i18n"
import { DEFAULT_KNOWLEDGE, type CoachKnowledge } from "@/lib/coach/knowledge"
import { loadKnowledge } from "@/lib/coach/loader"
import { programFor, todayFor, restDaysFor } from "@/lib/coach/plan"
import type { Program } from "@/lib/coach/engine"
import { uiFor } from "@/lib/taz/strings"
import { oneRmFromSet } from "@/lib/taz/load"
import { energyTodayOf } from "@/lib/taz/goals"
import {
  formatLoad, roundToStep, sanitizeEquipmentItems, sanitizeSetup, toKg,
  type EquipmentId, type EquipmentSetup, type UnitSystem,
} from "@/lib/taz/equipment"
import { loadModelFor } from "@/lib/taz/exercise-equipment"
import { LANG_KEY, type StorageAdapter } from "@/lib/taz/storage"

/**
 * How this app instance is running.
 *  - "pi"      : inside Pi, signed in, data synced to Pi user state.
 *  - "preview" : /preview, demo data in memory only. Nothing is written anywhere.
 *  - "local"   : a SoloHost install at 127.0.0.1/localhost: the real app, this device's
 *                localStorage only. No Pi sign-in, no demo data, no preview banner.
 */
export type AppMode = "pi" | "preview" | "local"

export interface TazSeed {
  profile?: Profile
  progress?: Partial<Progress>
}

// ---------- debounced writer with backoff + flush ----------
class KeyWriter {
  private store: StorageAdapter
  private timers = new Map<string, ReturnType<typeof setTimeout>>()
  private pending = new Map<string, Record<string, unknown>>()
  private lastWrite = new Map<string, number>()
  private backoff = new Map<string, number>()
  private globalLast = 0
  private onTrouble: (v: boolean) => void

  constructor(store: StorageAdapter, onTrouble: (v: boolean) => void) {
    this.store = store
    this.onTrouble = onTrouble
  }

  schedule(key: string, blob: Record<string, unknown>, minGap = 1000) {
    this.pending.set(key, blob)
    const existing = this.timers.get(key)
    if (existing) clearTimeout(existing)
    const since = Date.now() - (this.lastWrite.get(key) ?? 0)
    const bo = this.backoff.get(key) ?? 0
    const wait = Math.max(minGap - since, bo, 300)
    const t = setTimeout(() => this.flush(key), wait)
    this.timers.set(key, t)
  }

  now(key: string, blob: Record<string, unknown>) {
    this.pending.set(key, blob)
    const existing = this.timers.get(key)
    if (existing) { clearTimeout(existing); this.timers.delete(key) }
    void this.flush(key)
  }

  private async flush(key: string) {
    const blob = this.pending.get(key)
    if (!blob) return
    const gGap = Date.now() - this.globalLast
    if (gGap < 400) {
      const t = setTimeout(() => this.flush(key), 400 - gGap)
      this.timers.set(key, t)
      return
    }
    this.pending.delete(key)
    this.timers.delete(key)
    try {
      this.globalLast = Date.now()
      await this.store.set(key, blob)
      this.lastWrite.set(key, Date.now())
      this.backoff.set(key, 0)
      this.onTrouble(false)
    } catch {
      const prev = this.backoff.get(key) ?? 0
      const next = prev === 0 ? 3000 : Math.min(prev * 1.8, 30000)
      this.backoff.set(key, next)
      this.onTrouble(true)
      this.pending.set(key, blob)
      const t = setTimeout(() => this.flush(key), next)
      this.timers.set(key, t)
    }
  }

  /** Write everything that is still waiting. Awaited when the page is hidden. */
  async flushAll(): Promise<void> {
    const entries = Array.from(this.pending.entries())
    this.pending.clear()
    for (const t of this.timers.values()) clearTimeout(t)
    this.timers.clear()
    for (const [key, blob] of entries) {
      try {
        await this.store.set(key, blob)
      } catch {
        // the adapter keeps the device copy; the banner reports the trouble
      }
    }
    await this.store.flush()
  }
}

export interface Toast { id: string; text: string; kind: "info" | "success" | "warn" }

export type PlanAction = "easier" | "harder" | "cardio" | "reset"

interface TazContextValue {
  mode: AppMode
  ready: boolean
  bootError: boolean
  retryBoot: () => void
  storageTrouble: boolean
  dict: Dict
  lang: Lang
  dir: "ltr" | "rtl"
  setLang: (l: Lang) => void
  // profile
  profile: Profile
  completeOnboarding: (p: Omit<Profile, "onboarded" | "createdAt">) => void
  updateProfile: (patch: Partial<Profile>) => void
  resetOnboarding: () => void
  hasPlan: boolean
  // equipment: the canonical items the user ticked, the unit their gym reads, and the editor
  equipmentItems: EquipmentId[]
  equipmentSetup: EquipmentSetup
  unitSystem: UnitSystem
  updateEquipment: (items: EquipmentId[], setup: EquipmentSetup) => void
  // plan
  planToday: { rest: boolean; exercises: Exercise[] }
  program: Program | null
  knowledge: CoachKnowledge
  saveAnswers: (answers: PlanAnswers) => void
  setsFor: (e: Exercise) => number
  repsFor: (e: Exercise) => number
  unitFor: (e: Exercise) => "reps" | "seconds"
  isFinisher: (e: Exercise) => boolean
  // progress
  progress: Progress
  /** consecutive days followed (trained, or rested as prescribed) */
  streak: number
  /** the load is the number the user typed, in the unit they read; it is stored once in kg */
  logExercise: (ex: Exercise, sets: number, reps: number, load?: { kg: number; entered: number; unit: UnitSystem }) => boolean
  /** the last logged load for a movement, or null when it has never carried one */
  lastLoadFor: (exerciseId: string) => { kg: number; entered: number; unit: UnitSystem } | null
  isCompletedToday: (id: string) => boolean
  doneToday: number
  // 1RM
  oneRm: OneRmRecord[]
  addOneRm: (exerciseId: string, weight: number, reps: number) => number
  /** Records a weight entry. `apply` false keeps the current plan numbers (the entry is still
   *  the record); true moves profile.weight to it, which is what the plan reads. */
  addWeight: (kg: number, apply: boolean) => void
  /** today's energy, derived from the log: the only reader of that quantity in the app */
  energyToday: number
  // plan assistant + injuries
  assistant: CoachMsg[]
  adjustPlan: (action: PlanAction) => void
  addInjury: (region: RegionId, severity: Severity) => void
  setInjurySeverity: (region: RegionId, severity: Severity) => void
  removeInjury: (region: RegionId) => void
  // challenges
  challenges: ChallengeState[]
  joinTemplate: (id: string) => void
  leaveChallenge: (id: string) => void
  createChallenge: (name: string, durationDays: number, goalReps: number) => void
  // achievements
  earnedBadges: Set<BadgeId>
  // toasts
  toasts: Toast[]
  pushToast: (text: string, kind?: Toast["kind"]) => void
  dismissToast: (id: string) => void
}

const TazContext = createContext<TazContextValue | null>(null)

export function TazProvider({ children, store, mode = "pi", seed }: {
  children: ReactNode
  store: StorageAdapter
  mode?: AppMode
  seed?: TazSeed
}) {
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState(false)
  const [bootNonce, setBootNonce] = useState(0)
  const [storageTrouble, setStorageTrouble] = useState(false)

  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE)
  const [settings, setSettings] = useState<Settings>(() => defaultSettings("en"))
  const [progress, setProgress] = useState<Progress>(() => defaultProgress())
  const [assistant, setAssistant] = useState<CoachMsg[]>([])
  const [challenges, setChallenges] = useState<ChallengeState[]>([])
  const [oneRm, setOneRm] = useState<OneRmRecord[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const [knowledge, setKnowledge] = useState<CoachKnowledge>(DEFAULT_KNOWLEDGE)

  const profileRef = useRef(profile)
  const settingsRef = useRef(settings)
  const progressRef = useRef(progress)
  const assistantRef = useRef(assistant)
  const challengesRef = useRef(challenges)
  const oneRmRef = useRef(oneRm)
  const writerRef = useRef<KeyWriter | null>(null)

  useEffect(() => { profileRef.current = profile }, [profile])
  useEffect(() => { settingsRef.current = settings }, [settings])
  useEffect(() => { progressRef.current = progress }, [progress])
  useEffect(() => { assistantRef.current = assistant }, [assistant])
  useEffect(() => { challengesRef.current = challenges }, [challenges])
  useEffect(() => { oneRmRef.current = oneRm }, [oneRm])

  const pushToast = (text: string, kind: Toast["kind"] = "info") => {
    const id = uid()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }
  const dismissToast = (id: string) => setToasts((t) => t.filter((x) => x.id !== id))

  // ---------- boot / load ----------
  useEffect(() => {
    let cancelled = false
    setReady(false)
    setBootError(false)
    writerRef.current = new KeyWriter(store, (v) => { if (!cancelled) setStorageTrouble(v) })
    const unsubscribe = store.subscribe?.((v) => { if (!cancelled) setStorageTrouble(v) })

    const boot = async () => {
      const device = detectLang()
      const keys = [KEY_PROFILE, KEY_SETTINGS, KEY_PROGRESS, KEY_COACH, KEY_CHALLENGES, KEY_ONERM]
      const results = await Promise.allSettled(keys.map((k) => store.get(k)))
      if (cancelled) return

      // A read that failed is not an empty account. Stop here and offer a retry
      // instead of showing onboarding over data that may still be there.
      if (results.some((r) => r.status === "rejected")) {
        setBootError(true)
        return
      }
      const [pRec, sRec, prRec, cRec, chRec, orRec] = results.map(
        (r) => (r.status === "fulfilled" ? r.value : null),
      )

      try {
        const loadedSettings = sRec ? sanitizeSettings(sRec.blob, device) : defaultSettings(device)
        const loadedProfile = pRec ? sanitizeProfile(pRec.blob) : (seed?.profile ?? DEFAULT_PROFILE)
        let loadedProgress = prRec
          ? sanitizeProgress(prRec.blob)
          : sanitizeProgress({ ...defaultProgress(), ...(seed?.progress ?? {}) })
        const loadedAssistant = cRec ? sanitizeCoach(cRec.blob) : []
        const loadedChallenges = chRec ? sanitizeChallenges(chRec.blob) : []
        const loadedOneRm = orRec ? sanitizeOneRm(orRec.blob) : []

        // reset the daily counters if a new local day started
        const tk = todayKey()
        if (loadedProgress.energyDate !== tk) {
          loadedProgress = { ...loadedProgress, energyDate: tk, energyToday: 0 }
        }
        if (loadedProgress.completedDate !== tk) {
          loadedProgress = { ...loadedProgress, completedDate: tk, completedToday: [] }
        }
            loadedProgress = { ...loadedProgress, streak: loadedProgress.streak }

        setSettings(loadedSettings)
        setProfile(loadedProfile)
        setProgress(loadedProgress)
        setAssistant(loadedAssistant)
        setChallenges(loadedChallenges)
        setOneRm(loadedOneRm)
        setReady(true)
      } catch {
        if (!cancelled) setBootError(true)
      }
    }
    void boot()

    const flush = () => { void writerRef.current?.flushAll() }
    const onVis = () => { if (document.visibilityState === "hidden") flush() }
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onVis)
    return () => {
      cancelled = true
      unsubscribe?.()
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onVis)
      flush()
    }
  }, [store, seed, bootNonce])

  const retryBoot = useCallback(() => setBootNonce((n) => n + 1), [])

  // Coaching data is loaded separately: the bundled copy is already usable, a newer published
  // version is adopted in the background and never blocks the app.
  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    void loadKnowledge(controller.signal).then((res) => {
      if (!cancelled) setKnowledge(res.knowledge)
    })
    return () => { cancelled = true; controller.abort() }
  }, [])

  // ---------- document lang/dir + the value the pre-hydration script reads ----------
  const dir = langDir(settings.lang)
  useEffect(() => {
    if (typeof document === "undefined") return
    document.documentElement.lang = settings.lang
    document.documentElement.dir = dir
    try { window.localStorage.setItem(LANG_KEY, settings.lang) } catch { /* storage blocked */ }
  }, [settings.lang, dir])

  const dict = useMemo(() => dictFor(settings.lang), [settings.lang])
  const ui = useMemo(() => uiFor(settings.lang), [settings.lang])

  // ---------- persistence helpers ----------
  const saveProfile = (p: Profile, immediate = false) => {
    const blob = profileToBlob(p)
    if (immediate) writerRef.current?.now(KEY_PROFILE, blob)
    else writerRef.current?.schedule(KEY_PROFILE, blob, 900)
  }
  const saveSettings = (s: Settings, immediate = false) => {
    const blob = settingsToBlob(s)
    if (immediate) writerRef.current?.now(KEY_SETTINGS, blob)
    else writerRef.current?.schedule(KEY_SETTINGS, blob, 900)
  }
  const saveProgress = (p: Progress, immediate = false) => {
    const blob = progressToBlob(p)
    if (immediate) writerRef.current?.now(KEY_PROGRESS, blob)
    else writerRef.current?.schedule(KEY_PROGRESS, blob, 1000)
  }
  const saveAssistant = (items: CoachMsg[]) => writerRef.current?.schedule(KEY_COACH, coachToBlob(items), 1000)
  const saveChallenges = (items: ChallengeState[], immediate = false) => {
    const blob = challengesToBlob(items)
    if (immediate) writerRef.current?.now(KEY_CHALLENGES, blob)
    else writerRef.current?.schedule(KEY_CHALLENGES, blob, 1000)
  }
  const saveOneRm = (items: OneRmRecord[]) => writerRef.current?.now(KEY_ONERM, oneRmToBlob(items))

  // ---------- actions ----------
  const setLang = (l: Lang) => {
    setSettings((s) => {
      const next = { ...s, lang: l }
      saveSettings(next, true)
      return next
    })
  }

  const completeOnboarding = (input: Omit<Profile, "onboarded" | "createdAt">) => {
    const p: Profile = { ...input, onboarded: true, createdAt: Date.now() }
    setProfile(p)
    saveProfile(p, true)
  }

  const updateProfile = (patch: Partial<Profile>) => {
    setProfile((p) => {
      const next = { ...p, ...patch }
      saveProfile(next, true)
      return next
    })
  }

  const saveAnswers = (answers: PlanAnswers) => {
    setProfile((p) => {
      const next = { ...p, answers, goal: answers.goal, level: answers.experience }
      saveProfile(next, true)
      return next
    })
    say(ui.changedReset)
  }

  const resetOnboarding = () => {
    setProfile((p) => {
      const next = { ...p, onboarded: false }
      saveProfile(next, true)
      return next
    })
  }

  const setInjuries = (inj: Injury[]) => {
    setProfile((p) => {
      const next = { ...p, injuries: inj.slice(0, 12) }
      saveProfile(next)
      return next
    })
  }

  const hasPlan = profile.onboarded
  const program: Program | null = useMemo(
    () => (profile.onboarded ? programFor(profile, knowledge) : null),
    [profile, knowledge],
  )
  const planToday = useMemo(
    () => (profile.onboarded ? todayFor(profile, knowledge) : { rest: false, exercises: [] }),
    [profile, knowledge],
  )
  // Today's prescribed numbers come from the coach program so the card on Home matches the plan
  // on the coach screen; the older planSets/planReps stay as the fallback for anything unprescribed.
  const todayRx = useMemo(() => {
    const map = new Map<string, { sets: number; reps: number; unit: "reps" | "seconds" }>()
    const day = program?.days.find((d) => d.weekday === new Date().getDay())
    if (day) for (const x of [...day.exercises, ...day.finishers]) map.set(x.id, x)
    return map
  }, [program])

  const setsFor = useCallback(
    (e: Exercise) => todayRx.get(e.id)?.sets ?? planSets(e, profile),
    [todayRx, profile],
  )
  const repsFor = useCallback(
    (e: Exercise) => todayRx.get(e.id)?.reps ?? planReps(e, profile),
    [todayRx, profile],
  )
  const finisherIds = useMemo(() => {
    const day = program?.days.find((d) => d.weekday === new Date().getDay())
    return new Set((day?.finishers ?? []).map((x) => x.id))
  }, [program])
  const isFinisher = useCallback((e: Exercise) => finisherIds.has(e.id), [finisherIds])
  // A conditioning finisher is prescribed in seconds even when the catalogue entry counts reps.
  const unitFor = useCallback(
    (e: Exercise) => todayRx.get(e.id)?.unit ?? e.unit,
    [todayRx],
  )

  const say = (text: string) => {
    const msg: CoachMsg = { id: uid(), role: "coach", text, at: Date.now() }
    const next = [...assistantRef.current, msg].slice(-60)
    setAssistant(next)
    saveAssistant(next)
  }

  const adjustPlan = (action: PlanAction) => {
    // Only claim what the plan can actually do: "add cardio" needs a second conditioning
    // movement to exist for this profile's equipment, and if it does not, the app says so
    // rather than announcing a change that never happened.
    const conditioningAvailable = knowledge.exercises.filter((e) => e.role === "conditioning").length
    const text =
      action === "easier" ? ui.changedEasier
      : action === "harder" ? ui.changedHarder
      : action === "cardio" ? (conditioningAvailable > 1 ? ui.changedCardio : ui.changedCardioNone)
      : ui.changedReset
    setProfile((p) => {
      const plan = { ...p.plan }
      if (action === "easier") plan.setDelta = Math.max(-1, plan.setDelta - 1)
      else if (action === "harder") plan.setDelta = Math.min(1, plan.setDelta + 1)
      else if (action === "cardio") plan.cardio = true
      else { plan.setDelta = 0; plan.cardio = false }
      const next = { ...p, plan }
      saveProfile(next, true)
      return next
    })
    say(text)
  }

  const upsertInjury = (region: RegionId, severity: Severity) => {
    setProfile((p) => {
      const others = p.injuries.filter((i) => i.region !== region)
      const next = { ...p, injuries: [...others, { region, severity }].slice(0, 12) }
      saveProfile(next, true)
      return next
    })
    say(`${ui.changedInjury} — ${regionLabel(region, dict)}`)
  }

  const addInjury = (region: RegionId, severity: Severity) => upsertInjury(region, severity)
  const setInjurySeverity = (region: RegionId, severity: Severity) => upsertInjury(region, severity)
  const removeInjury = (region: RegionId) => {
    setProfile((p) => {
      const next = { ...p, injuries: p.injuries.filter((i) => i.region !== region) }
      saveProfile(next, true)
      return next
    })
    say(`${ui.changedInjury} — ${regionLabel(region, dict)}`)
  }

  /**
   * Log a completed exercise. Idempotent: the same exercise cannot be logged twice in the
   * same local day, so taps and reloads cannot inflate reps or energy.
   */
  const logExercise = (ex: Exercise, sets: number, reps: number, load?: { kg: number; entered: number; unit: UnitSystem }): boolean => {
    const tk = todayKey()
    const pr = progressRef.current
    const alreadyToday = pr.completedDate === tk && pr.completedToday.includes(ex.id)
    if (alreadyToday) return false

    const s = clampNum(sets, 1, 50, 1)
    const r = clampNum(reps, 1, 5000, ex.defaultReps)
    const energy = estimateEnergyKcal(ex, s, r, profileRef.current.weight)

    let next: Progress = { ...pr }
    if (next.energyDate !== tk) { next.energyDate = tk; next.energyToday = 0 }
    if (next.completedDate !== tk) { next.completedDate = tk; next.completedToday = [] }
    next.energyToday = clampNum(next.energyToday + energy, 0, 20000, 0)
    if (ex.unit === "seconds") {
      next.totalHoldSeconds = next.totalHoldSeconds + s * r
    } else {
      next.totalReps = next.totalReps + s * r
    }
    if (!next.completedToday.includes(ex.id)) next.completedToday = [...next.completedToday, ex.id]
    if (next.lastWorkoutDate !== tk) {
      next.lastWorkoutDate = tk
      next.totalWorkouts = next.totalWorkouts + 1
    }
    // The lifted weight is stored with the set. Without it the coach's second progression step -
    // "add the smallest load you can" once the top of the rep range is reached - had nowhere to
    // read the last load from and nowhere to write the next one.
    const weightKg = load && load.kg > 0 ? Math.round(clampNum(load.kg, 0, 1000, 0) * 100) / 100 : undefined
    const entry = {
      id: uid(), at: Date.now(), exerciseId: ex.id, sets: s, reps: r, unit: ex.unit, energy,
      weightKg,
      weightEntered: weightKg !== undefined ? Math.round(clampNum(load?.entered ?? 0, 0, 2200, 0) * 10) / 10 : undefined,
      weightUnit: weightKg !== undefined ? (load?.unit ?? "metric") : undefined,
    }
    next.logs = [...next.logs, entry].slice(-60)
    next.streak = computeStreak(profileRef.current, next.logs)
    setProgress(next)
    saveProgress(next, true)

    // Solo challenges are credited only by the exercise types they name, and only while
    // the challenge is still running. Holds are not counted as reps.
    if (ex.unit === "reps" && challengesRef.current.length > 0) {
      let touched = false
      const updated = challengesRef.current.map((c) => {
        if (!challengeActive(c)) return c
        if (!creditMatches(challengeCredit(c), ex)) return c
        touched = true
        return { ...c, progressReps: Math.min(challengeGoal(c), c.progressReps + s * r) }
      })
      if (touched) {
        setChallenges(updated)
        saveChallenges(updated)
      }
    }
    return true
  }

  // The streak is derived from the log and the plan's rest days, never a counter that can drift.
  const streak = useMemo(
    () => computeStreak(profile, progress.logs, profile.onboarded ? restDaysFor(profile, knowledge) : undefined),
    [profile, progress.logs, knowledge],
  )

  const isCompletedToday = (id: string) => {
    if (progress.completedDate !== todayKey()) return false
    return progress.completedToday.includes(id)
  }
  const doneToday = progress.completedDate === todayKey() ? progress.completedToday.length : 0
  // One source for today's energy: the log. The stored running total is still written for older
  // records, but nothing reads it any more.
  const energyToday = useMemo(() => energyTodayOf(progress), [progress])

  const addWeight = (kg: number, apply: boolean) => {
    setProfile((p) => {
      const entry = { id: uid(), at: Date.now(), kg: clampNum(kg, 25, 350, p.weight) }
      const weights = [...(p.weights ?? []), entry].slice(-WEIGHT_CAP)
      const next: Profile = { ...p, weights, weight: apply ? entry.kg : p.weight }
      saveProfile(next, true)
      return next
    })
  }

  const addOneRm = (exerciseId: string, weight: number, reps: number): number => {
    // an estimate that cannot be loaded is a wrong answer even when the arithmetic is right, so it
    // is rounded to the smallest step of the equipment the movement is actually done on
    const model = loadModelFor(exerciseId)
    const value = roundToStep(estimate1rm(weight, reps), model, unitSystemFor(profileRef.current))
    const rec: OneRmRecord = { id: uid(), exerciseId, value, at: Date.now() }
    const next = [...oneRmRef.current, rec].slice(-40)
    setOneRm(next)
    saveOneRm(next)
    return value
  }

  const joinTemplate = (id: string) => {
    if (challengesRef.current.some((c) => c.id === id)) return
    const c: ChallengeState = { id, custom: false, joinedAt: Date.now(), progressReps: 0 }
    const next = [...challengesRef.current, c].slice(0, 40)
    setChallenges(next)
    saveChallenges(next, true)
  }
  const leaveChallenge = (id: string) => {
    const next = challengesRef.current.filter((c) => c.id !== id)
    setChallenges(next)
    saveChallenges(next, true)
  }
  const createChallenge = (name: string, durationDays: number, goalReps: number) => {
    const c: ChallengeState = {
      id: "u_" + uid(),
      custom: true,
      name: cleanStr(name, 48) || "Challenge",
      durationDays: clampNum(durationDays, 1, 365, 30),
      goalReps: clampNum(goalReps, 1, 1e7, 500),
      credit: "any",
      joinedAt: Date.now(),
      progressReps: 0,
    }
    const next = [c, ...challengesRef.current].slice(0, 40)
    setChallenges(next)
    saveChallenges(next, true)
  }

  const earnedBadges = useMemo(
    () => earnedBadgeIds({ ...progress, streak }, challenges, hasPlan),
    [progress, streak, challenges, hasPlan],
  )

  const equipmentItems = useMemo(() => ownedEquipment(profile), [profile])
  const equipmentSetup = useMemo(() => setupFor(profile), [profile])
  const updateEquipment = (items: EquipmentId[], setup: EquipmentSetup) => {
    const next = {
      ...profileRef.current,
      equipmentItems: sanitizeEquipmentItems(items),
      equipmentSetup: sanitizeSetup(setup),
      equipmentReviewNeeded: false,
    }
    setProfile(next)
    saveProfile(next, true)
  }

  const lastLoadFor = (exerciseId: string) => {
    const logs = progressRef.current.logs
    for (let i = logs.length - 1; i >= 0; i--) {
      const l = logs[i]
      if (l.exerciseId !== exerciseId || !l.weightKg) continue
      return { kg: l.weightKg, entered: l.weightEntered ?? l.weightKg, unit: l.weightUnit ?? "metric" }
    }
    return null
  }

  const value: TazContextValue = {
    mode, ready, bootError, retryBoot, storageTrouble, dict, lang: settings.lang, dir, setLang,
    profile, completeOnboarding, updateProfile, resetOnboarding, hasPlan,
    equipmentItems, equipmentSetup, unitSystem: equipmentSetup.unitSystem, updateEquipment,
    planToday, program, knowledge, saveAnswers, setsFor, repsFor, unitFor, isFinisher,
  progress, streak, logExercise, lastLoadFor, isCompletedToday, doneToday,
  oneRm, addOneRm, addWeight, energyToday,
    assistant, adjustPlan, addInjury, setInjurySeverity, removeInjury,
    challenges, joinTemplate, leaveChallenge, createChallenge,
    earnedBadges,
    toasts, pushToast, dismissToast,
  }

  return <TazContext.Provider value={value}>{children}</TazContext.Provider>
}

export function useTaz() {
  const ctx = useContext(TazContext)
  if (!ctx) throw new Error("useTaz must be used within TazProvider")
  return ctx
}
