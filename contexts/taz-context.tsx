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
  sanitizeBadges, badgesToBlob,
  KEY_PROFILE, KEY_SETTINGS, KEY_PROGRESS, KEY_COACH, KEY_CHALLENGES, KEY_ONERM, KEY_BADGES,
  calorieGoalFor, todayKey, daysBetween, estimate1rm, uid, cleanStr, clampNum,
  coachRespond, earnedBadgeIds,
  type Profile, type Settings, type Progress, type CoachMsg, type ChallengeState,
  type OneRmRecord, type BadgeId, type Injury, type Exercise,
} from "@/lib/taz/data"
import {
  dictFor, detectLang, langDir, type Dict, type Lang,
} from "@/lib/taz/i18n"
import { LANG_KEY, type StorageAdapter } from "@/lib/taz/storage"

/**
 * How this app instance is running.
 *  - "pi"      : inside Pi, signed in, data synced to Pi user state.
 *  - "preview" : /preview, demo data in memory only. Nothing is written anywhere.
 */
export type AppMode = "pi" | "preview"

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
    // global rate limit spacing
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
      // keep the last good state and retry with backoff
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

// ---------- toast ----------
export interface Toast { id: string; text: string; kind: "info" | "success" | "warn" }

// ---------- context shape ----------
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
  resetOnboarding: () => void
  setInjuries: (inj: Injury[]) => void
  hasPlan: boolean
  // progress
  progress: Progress
  logExercise: (ex: Exercise, sets: number, reps: number) => void
  isCompletedToday: (id: string) => boolean
  todayCaloriePct: number
  // 1RM
  oneRm: OneRmRecord[]
  addOneRm: (exerciseId: string, weight: number, reps: number) => number
  // coach
  coach: CoachMsg[]
  sendCoach: (text: string) => void
  // challenges
  challenges: ChallengeState[]
  joinTemplate: (id: string) => void
  leaveChallenge: (id: string) => void
  createChallenge: (name: string, durationDays: number, goalReps: number) => void
  logChallengeProgress: (id: string, reps: number) => void
  // badges & web3
  settings: Settings
  toggleWeb3: (on: boolean) => void
  connectWallet: (kind: "metamask" | "walletconnect") => void
  disconnectWallet: () => void
  mintedBadges: BadgeId[]
  earnedBadges: Set<BadgeId>
  mintBadge: (id: BadgeId) => void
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
  const [coach, setCoach] = useState<CoachMsg[]>([])
  const [challenges, setChallenges] = useState<ChallengeState[]>([])
  const [oneRm, setOneRm] = useState<OneRmRecord[]>([])
  const [mintedBadges, setMintedBadges] = useState<BadgeId[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])

  // authoritative refs
  const profileRef = useRef(profile)
  const settingsRef = useRef(settings)
  const progressRef = useRef(progress)
  const coachRef = useRef(coach)
  const challengesRef = useRef(challenges)
  const oneRmRef = useRef(oneRm)
  const badgesRef = useRef(mintedBadges)
  const writerRef = useRef<KeyWriter | null>(null)

  useEffect(() => { profileRef.current = profile }, [profile])
  useEffect(() => { settingsRef.current = settings }, [settings])
  useEffect(() => { progressRef.current = progress }, [progress])
  useEffect(() => { coachRef.current = coach }, [coach])
  useEffect(() => { challengesRef.current = challenges }, [challenges])
  useEffect(() => { oneRmRef.current = oneRm }, [oneRm])
  useEffect(() => { badgesRef.current = mintedBadges }, [mintedBadges])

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
      const keys = [KEY_PROFILE, KEY_SETTINGS, KEY_PROGRESS, KEY_COACH, KEY_CHALLENGES, KEY_ONERM, KEY_BADGES]
      const results = await Promise.allSettled(keys.map((k) => store.get(k)))
      if (cancelled) return

      // A read that failed is not an empty account. Stop here and offer a retry
      // instead of showing onboarding over data that may still be there.
      if (results.some((r) => r.status === "rejected")) {
        setBootError(true)
        return
      }
      const rec = (i: number) => {
        const r = results[i]
        return r.status === "fulfilled" ? r.value : null
      }
      const [pRec, sRec, prRec, cRec, chRec, orRec, bRec] = keys.map((_, i) => rec(i))

      try {
        const loadedSettings = sRec ? sanitizeSettings(sRec.blob, device) : defaultSettings(device)
        const loadedProfile = pRec ? sanitizeProfile(pRec.blob) : (seed?.profile ?? DEFAULT_PROFILE)
        let loadedProgress = prRec
          ? sanitizeProgress(prRec.blob)
          : sanitizeProgress({ ...defaultProgress(), ...(seed?.progress ?? {}) })
        const loadedCoach = cRec ? sanitizeCoach(cRec.blob) : []
        const loadedChallenges = chRec ? sanitizeChallenges(chRec.blob) : []
        const loadedOneRm = orRec ? sanitizeOneRm(orRec.blob) : []
        const loadedBadges = bRec ? sanitizeBadges(bRec.blob) : []

        // reset daily calories/completed if a new local day started
        const tk = todayKey()
        if (loadedProgress.caloriesDate !== tk) {
          loadedProgress = { ...loadedProgress, caloriesDate: tk, caloriesToday: 0 }
        }
        if (loadedProgress.completedDate !== tk) {
          loadedProgress = { ...loadedProgress, completedDate: tk, completedToday: [] }
        }
        // break the streak if more than one day was missed
        if (loadedProgress.lastWorkoutDate) {
          const gap = daysBetween(loadedProgress.lastWorkoutDate, tk)
          if (gap > 1) loadedProgress = { ...loadedProgress, streak: 0 }
        }

        setSettings(loadedSettings)
        setProfile(loadedProfile)
        setProgress(loadedProgress)
        setCoach(loadedCoach)
        setChallenges(loadedChallenges)
        setOneRm(loadedOneRm)
        setMintedBadges(loadedBadges)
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

  // ---------- document lang/dir + the value the pre-hydration script reads ----------
  const dir = langDir(settings.lang)
  useEffect(() => {
    if (typeof document === "undefined") return
    document.documentElement.lang = settings.lang
    document.documentElement.dir = dir
    try { window.localStorage.setItem(LANG_KEY, settings.lang) } catch { /* storage blocked */ }
  }, [settings.lang, dir])

  const dict = useMemo(() => dictFor(settings.lang), [settings.lang])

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
  const saveCoach = (items: CoachMsg[]) => writerRef.current?.schedule(KEY_COACH, coachToBlob(items), 1000)
  const saveChallenges = (items: ChallengeState[], immediate = false) => {
    const blob = challengesToBlob(items)
    if (immediate) writerRef.current?.now(KEY_CHALLENGES, blob)
    else writerRef.current?.schedule(KEY_CHALLENGES, blob, 1000)
  }
  const saveOneRm = (items: OneRmRecord[]) => writerRef.current?.now(KEY_ONERM, oneRmToBlob(items))
  const saveBadges = (items: BadgeId[]) => writerRef.current?.now(KEY_BADGES, badgesToBlob(items))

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
    setProgress((pr) => {
      const next = { ...pr, calorieGoal: calorieGoalFor(p) }
      saveProgress(next, true)
      return next
    })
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

  const logExercise = (ex: Exercise, sets: number, reps: number) => {
    const tk = todayKey()
    const kcal = Math.round(ex.kcalPerSet * clampNum(sets, 0, 50, 1))
    setProgress((pr) => {
      const next: Progress = { ...pr }
      if (next.caloriesDate !== tk) { next.caloriesDate = tk; next.caloriesToday = 0 }
      if (next.completedDate !== tk) { next.completedDate = tk; next.completedToday = [] }
      next.caloriesToday = clampNum(next.caloriesToday + kcal, 0, 20000, 0)
      next.totalReps = next.totalReps + clampNum(sets, 0, 50, 1) * clampNum(reps, 0, 5000, 0)
      if (!next.completedToday.includes(ex.id)) {
        next.completedToday = [...next.completedToday, ex.id]
      }
      if (next.lastWorkoutDate !== tk) {
        const gap = next.lastWorkoutDate ? daysBetween(next.lastWorkoutDate, tk) : 999
        next.streak = gap === 1 ? next.streak + 1 : 1
        next.lastWorkoutDate = tk
        next.totalWorkouts = next.totalWorkouts + 1
      }
      const entry = { id: uid(), at: Date.now(), exerciseId: ex.id, sets: clampNum(sets, 0, 50, 1), reps: clampNum(reps, 0, 5000, 0), kcal }
      next.logs = [...next.logs, entry].slice(-60)
      saveProgress(next, true)
      return next
    })
    const addReps = clampNum(sets, 0, 50, 1) * clampNum(reps, 0, 5000, 0)
    if (addReps > 0 && challengesRef.current.length > 0) {
      const updated = challengesRef.current.map((c) => ({ ...c, progressReps: c.progressReps + addReps }))
      setChallenges(updated)
      saveChallenges(updated)
    }
  }

  const isCompletedToday = (id: string) => {
    if (progress.completedDate !== todayKey()) return false
    return progress.completedToday.includes(id)
  }

  const todayCaloriePct = useMemo(() => {
    const goal = progress.calorieGoal || 1
    const val = progress.caloriesDate === todayKey() ? progress.caloriesToday : 0
    return Math.min(1, val / goal)
  }, [progress.calorieGoal, progress.caloriesToday, progress.caloriesDate])

  const addOneRm = (exerciseId: string, weight: number, reps: number): number => {
    const value = estimate1rm(weight, reps)
    const rec: OneRmRecord = { id: uid(), exerciseId, value, at: Date.now() }
    const next = [...oneRmRef.current, rec].slice(-40)
    setOneRm(next)
    saveOneRm(next)
    return value
  }

  const sendCoach = (text: string) => {
    const clean = cleanStr(text, 400).trim()
    if (!clean) return
    const userMsg: CoachMsg = { id: uid(), role: "user", text: clean, at: Date.now() }
    const reply = coachRespond(clean, dict)
    const coachMsg: CoachMsg = { id: uid(), role: "coach", text: reply.text, at: Date.now() + 1 }
    const next = [...coachRef.current, userMsg, coachMsg].slice(-60)
    setCoach(next)
    saveCoach(next)
    if (reply.swapRegion) {
      const existing = profileRef.current.injuries
      if (!existing.some((i) => i.region === reply.swapRegion)) {
        const inj: Injury = { region: reply.swapRegion, severity: "moderate" }
        const nextInj = [...existing, inj].slice(0, 12)
        setProfile((p) => {
          const np = { ...p, injuries: nextInj }
          saveProfile(np, true)
          return np
        })
      }
      pushToast(dict.cAdjusted, "success")
    } else if (reply.adjust) {
      pushToast(dict.cAdjusted, "success")
    }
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
      joinedAt: Date.now(),
      progressReps: 0,
    }
    const next = [c, ...challengesRef.current].slice(0, 40)
    setChallenges(next)
    saveChallenges(next, true)
  }
  const logChallengeProgress = (id: string, reps: number) => {
    const add = clampNum(reps, 0, 1e6, 0)
    const next = challengesRef.current.map((c) => c.id === id ? { ...c, progressReps: c.progressReps + add } : c)
    setChallenges(next)
    saveChallenges(next, true)
  }

  const toggleWeb3 = (on: boolean) => {
    setSettings((s) => {
      const next: Settings = on ? { ...s, web3Enabled: true } : { ...s, web3Enabled: false, walletAddress: "", walletKind: "" }
      saveSettings(next, true)
      return next
    })
  }
  const connectWallet = (kind: "metamask" | "walletconnect") => {
    const hex = "0x" + Array.from({ length: 40 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("")
    setSettings((s) => {
      const next: Settings = { ...s, web3Enabled: true, walletAddress: hex, walletKind: kind }
      saveSettings(next, true)
      return next
    })
  }
  const disconnectWallet = () => {
    setSettings((s) => {
      const next: Settings = { ...s, walletAddress: "", walletKind: "" }
      saveSettings(next, true)
      return next
    })
  }

  const earnedBadges = useMemo(
    () => earnedBadgeIds(progress, challenges, hasPlan),
    [progress, challenges, hasPlan],
  )
  const mintBadge = (id: BadgeId) => {
    if (!settingsRef.current.web3Enabled) return
    if (!earnedBadges.has(id)) return
    if (badgesRef.current.includes(id)) return
    const next = [...badgesRef.current, id]
    setMintedBadges(next)
    saveBadges(next)
    pushToast(dict.badgeReady, "success")
  }

  const value: TazContextValue = {
    mode, ready, bootError, retryBoot, storageTrouble, dict, lang: settings.lang, dir, setLang,
    profile, completeOnboarding, resetOnboarding, setInjuries, hasPlan,
    progress, logExercise, isCompletedToday, todayCaloriePct,
    oneRm, addOneRm,
    coach, sendCoach,
    challenges, joinTemplate, leaveChallenge, createChallenge, logChallengeProgress,
    settings, toggleWeb3, connectWallet, disconnectWallet,
    mintedBadges, earnedBadges, mintBadge,
    toasts, pushToast, dismissToast,
  }

  return <TazContext.Provider value={value}>{children}</TazContext.Provider>
}

export function useTaz() {
  const ctx = useContext(TazContext)
  if (!ctx) throw new Error("useTaz must be used within TazProvider")
  return ctx
}
