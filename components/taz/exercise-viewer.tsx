"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, regionLabel, difficultyLabel, adaptationFor, bodyViewFor, injuredRegions,
  loadInputFrom, weeksTraining, type Exercise,
} from "@/lib/taz/data"
import { BodyFigure } from "@/components/taz/body-figure"
import { layerNoteForMuscles, muscleLabel, musclesByIntensity, WHOLE_BODY_NOTE } from "@/lib/taz/muscles"
import { equipmentPill } from "@/lib/taz/equipment"
import { Button, Card, Pill, cx } from "@/components/taz/ui"
import { uiFor } from "@/lib/taz/strings"
import {
  blockedJointsFrom, describeLast, equipmentFor, isLoaded, lastLogFor, nextSession, stepFor,
  type ProgressionExercise,
} from "@/lib/coach/progression"
import { progressionLabel } from "@/lib/coach/progression-strings"
import { startingLoad } from "@/lib/coach/starting-load"
import { startingLabel } from "@/lib/coach/starting-load-strings"
import { sourceLabels } from "@/lib/coach/starting-load-sources"
import type { Lang } from "@/lib/taz/i18n"
import { Overlay } from "@/components/taz/feedback"
import {
  IconRotate, IconPlay, IconPause, IconSlow, IconCamera, IconCheck, IconCheckCircle, IconBolt,
} from "@/components/taz/icons"

const OTHER: Record<Lang, Lang> = { en: "ar", ar: "en", zh: "en", es: "en", hi: "en", fr: "en" }

/**
 * The exercise screen, built as software rather than as a picture on an empty page: what the
 * movement is called in both languages, what it needs, which muscles are lit and in which state,
 * what to do, and one bar that logs the set and drives the figure.
 */
export function ExerciseViewer({ exercise, open, onClose }: {
  exercise: Exercise | null
  open: boolean
  onClose: () => void
}) {
  const { dict, lang, profile, knowledge, progress, logExercise, isCompletedToday, setsFor, repsFor, pushToast } = useTaz()
  const ui = uiFor(lang)
  const [view, setView] = useState<"front" | "back">("front")
  const [playing, setPlaying] = useState(true)
  const [slow, setSlow] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [angle, setAngle] = useState(0)
  const [sets, setSets] = useState(1)
  /** reps are an ACTUAL, so 0 means "not entered yet"; the plan's number is only a placeholder. */
  const [reps, setReps] = useState(0)
  /** the weight actually used, kg. 0 means "not recorded", never "lift nothing". */
  const [load, setLoad] = useState(0)
  /** what is typed in the field. Kept as text so a half-typed "2." is not rewritten to "2" and
   *  a decimal weight can actually be entered: 2.5 kg is a real dumbbell. */
  const [loadText, setLoadText] = useState("")
  const dragRef = useRef<{ x: number; a: number } | null>(null)

  const injuries = injuredRegions(profile)
  // The movement the user clicked, and the one this screen shows for it. When an injury takes the
  // clicked movement out and a substitute leads with the same region, the header names both, so the
  // screen never looks like it opened the wrong exercise - which is exactly how it was reported.
  const adaptation = exercise ? adaptationFor(exercise, profile) : null
  const shown = adaptation ? { exercise: adaptation.shown, adapted: adaptation.adapted } : null
  const ex = shown?.exercise ?? exercise

  useEffect(() => {
    if (exercise) {
      // The log records what was done, so it opens at one set: the plan's four sets are the
      // target shown on the card, not a claim about the session. One tap can never record four.
      setSets(1)
      setReps(0)
      // open on the side that shows the muscle this exercise actually works
      setView(bodyViewFor(exercise))
      setAngle(0); setZoom(1); setPlaying(true); setSlow(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise])

  useEffect(() => {
    if (!playing || !open) return
    let raf = 0
    let last = performance.now()
    const speed = slow ? 8 : 22
    const loop = (t: number) => {
      const dt = (t - last) / 1000
      last = t
      setAngle((a) => (a + speed * dt) % 360)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, slow, open])

  // The catalogue's own equipment list, the same one the plan is built from.
  const needs = useMemo(
    () => knowledge.exercises.find((k) => k.id === ex?.id)?.needs,
    [knowledge, ex?.id],
  )
  const knowledgeRow = useMemo(
    () => knowledge.exercises.find((k) => k.id === ex?.id),
    [knowledge, ex?.id],
  )
  // The closed loop: the movement's own facts, the person's own limits, the plan's numbers and
  // the last thing they logged. Everything below is that one pure call, not a second engine.
  const progressionExercise = useMemo<ProgressionExercise | null>(
    () => (knowledgeRow && ex ? {
      id: ex.id, unit: ex.unit, needs: knowledgeRow.needs, jointLoad: knowledgeRow.jointLoad,
    } : null),
    [knowledgeRow, ex],
  )
  const blockedJoints = useMemo(
    () => blockedJointsFrom(profile.injuries ?? [], knowledge.contraindications),
    [profile.injuries, knowledge.contraindications],
  )
  const equipment = useMemo(
    () => equipmentFor(profile.equipment, profile.equipmentItems ?? []),
    [profile.equipment, profile.equipmentItems],
  )
  const lastLog = useMemo(
    () => (ex ? lastLogFor(progress.logs, ex.id) : undefined),
    [progress.logs, ex],
  )
  const suggestion = useMemo(() => {
    if (!progressionExercise || !ex) return null
    return nextSession(
      progressionExercise,
      {
        equipment,
        blockedJoints,
        ceilingKg: profile.screening?.restriction === "ceiling" ? profile.screening.ceilingKg : undefined,
      },
      { sets: setsFor(ex), reps: repsFor(ex) },
      lastLog,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressionExercise, ex?.id, equipment, blockedJoints, profile.screening, lastLog])

  // The first session's weight, before anything is logged: the equipment's own lightest setting
  // (the bar, the lightest dumbbell, the lowest machine plate) or a calibration when no published
  // starting load exists. It is a suggestion on the card, never a recorded value.
  const start = useMemo(() => {
    if (!progressionExercise || !knowledgeRow || !ex || lastLog) return null
    return startingLoad(
      {
        id: ex.id, unit: ex.unit, needs: knowledgeRow.needs, jointLoad: knowledgeRow.jointLoad,
        compound: knowledgeRow.compound, primary: knowledgeRow.primary, planReps: repsFor(ex),
      },
      {
        input: loadInputFrom(profile, weeksTraining(profile)),
        equipment,
        blockedJoints,
        ceilingKg: profile.screening?.restriction === "ceiling" ? profile.screening.ceilingKg : undefined,
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressionExercise, knowledgeRow, ex?.id, equipment, blockedJoints, profile, lastLog])

  // Opening a movement starts the weight at the number the loop suggests, or at the weight that
  // was actually used last time. Never at an invented number. This is a hook, so it sits above
  // the null return with the others.
  useEffect(() => {
    // A suggestion is not a confirmation: the field opens empty, the suggestion shows as a
    // placeholder, and only what the user enters is stored as the weight that was used.
    setLoad(0)
    setLoadText("")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex?.id])

  if (!ex) return null

  const done = isCompletedToday(ex.id)
  const muscles = ex.muscles ? musclesByIntensity(ex.muscles) : []
  const systemic = ex.target === "cardiovascular system"
  const intensity = (m: string) => ex.muscles?.[m as keyof typeof ex.muscles] ?? 0
  const primaryLayers = systemic ? [] : muscles.filter((m) => intensity(m) >= 0.6)
  const secondaryLayers = systemic ? [] : muscles.filter((m) => {
    const v = intensity(m)
    return v >= 0.4 && v < 0.6
  })
  const litLayers = [...primaryLayers, ...secondaryLayers]
  const layerNote = systemic
    ? WHOLE_BODY_NOTE[lang] ?? WHOLE_BODY_NOTE.en
    : ex.muscles ? layerNoteForMuscles(ex.muscles, lang) : null
  const sway = Math.sin((angle * Math.PI) / 180) * 10
  const gear = equipmentPill(needs, lang)

  const onPointerDown = (e: React.PointerEvent) => { dragRef.current = { x: e.clientX, a: angle }; setPlaying(false) }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const norm = ((dragRef.current.a + dx) % 360 + 360) % 360
    setAngle(norm)
    setView(norm > 90 && norm < 270 ? "back" : "front")
  }
  const onPointerUp = () => { dragRef.current = null }
  const flipView = () => setView((v) => (v === "front" ? "back" : "front"))

  const loaded = progressionExercise ? isLoaded(progressionExercise) : false
  const step = progressionExercise ? stepFor(progressionExercise) : 2.5

  const complete = () => {
    // Nothing is recorded until the actual reps are entered: a placeholder is not a claim.
    if (reps <= 0 || sets <= 0) return
    const logged = logExercise(ex, sets, reps, loaded && load > 0 ? load : undefined)
    if (logged) pushToast(dict.wSetLogged, "success")
  }

  return (
    <Overlay open={open} onClose={onClose} title={exName(ex, lang)}>
      <div className="px-4 pb-44 pt-3">
        {/* ---- header: what this is ---- */}
        <header className="mb-3">
          {adaptation?.adapted && (
            <p className="text-xs font-semibold text-muted-foreground line-through">
              {exName(adaptation.clicked, lang)}
            </p>
          )}
          {/* the sticky bar carries the name in the app's language; this line carries the other
              one, so the screen is bilingual without saying the same thing twice */}
          <p className="text-sm font-semibold text-muted-foreground" dir={lang === "ar" ? "ltr" : "rtl"}>
            {exName(ex, OTHER[lang])}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {gear && <Pill tone="neutral"><IconBolt width={11} height={11} /> {gear}</Pill>}
            <Pill tone="neutral">{difficultyLabel(ex.difficulty, dict)}</Pill>
            {done && <Pill tone="success"><IconCheckCircle width={11} height={11} /> {dict.wExerciseDone}</Pill>}
          </div>
        </header>

        {/* ---- the loop: what the log says about the next session ---- */}
        {suggestion && suggestion.action !== "unavailable" && (
          <Card className="mb-3 p-4">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-primary">{progressionLabel("title", lang)}</p>
              {suggestion.loadKg !== undefined && (
                <Pill tone="neutral"><span dir="ltr">{suggestion.loadKg} {progressionLabel("kg", lang)}</span></Pill>
              )}
            </div>
            <p className="text-sm leading-relaxed text-pretty">{suggestion.reason[lang]}</p>
            {start && (start.kind === "load" || start.kind === "calibration") && (
              <div className="mt-2 rounded-xl bg-secondary/40 p-2.5">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {startingLabel("title", lang)}
                  </p>
                  {start.kg !== undefined && (
                    <Pill tone={start.provisional ? "neutral" : "success"}>
                      <span dir="ltr">
                        {start.kg} {progressionLabel("kg", lang)}
                        {start.perHand ? ` · ${startingLabel("each_hand", lang)}` : ""}
                      </span>
                    </Pill>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-pretty">{start.text[lang]}</p>
                {start.sources.length > 0 && (
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {startingLabel("source_prefix", lang)}{" "}
                    <span dir="ltr">{sourceLabels(start.sources)}</span>
                  </p>
                )}
              </div>
            )}
            {lastLog && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {progressionLabel("last", lang)}: <span dir="ltr">{describeLast(lastLog, (u) => (u === "seconds" ? "s" : ""), progressionLabel("kg", lang))}</span>
              </p>
            )}
          </Card>
        )}

        {/* ---- the figure ---- */}
        <Card gold className="relative overflow-hidden">
          <div
            className="relative h-72 tz-hero-grad grid place-items-center touch-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          >
            <div className="h-full max-w-[200px] w-full py-3" style={{ transform: `perspective(700px) rotateY(${sway}deg)` }}>
              <BodyFigure
                view={view}
                heat={ex.heat}
                injured={injuries}
                zoom={zoom}
                primary={primaryLayers}
                secondary={secondaryLayers}
                variant="viewer"
                bodyShape={profile.bodyShape}
              />
            </div>
            {(shown?.adapted || adaptation?.conflicted) && (
              <div className="absolute top-2 start-2 end-2 flex flex-wrap gap-1.5">
                <Pill tone="warning"><IconBolt width={11} height={11} /> {dict.wAdaptedNote}</Pill>
                {[...injuries].slice(0, 2).map((r) => (
                  <span key={r} className="rounded-full bg-secondary/70 px-2 py-0.5 text-[10px] text-muted-foreground line-through">
                    {regionLabel(r, dict)}
                  </span>
                ))}
              </div>
            )}
            <div className="absolute top-2 end-2">
              <Pill tone={done ? "success" : "neutral"}>{view === "front" ? dict.wFront : dict.wBack}</Pill>
            </div>
          </div>
          <p className="border-t border-border/40 py-1.5 text-center text-[10px] text-muted-foreground">{dict.wRotate}</p>
        </Card>

        {/* ---- what is lit, and in which state ---- */}
        <div className="mt-3 px-1">

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {litLayers.length > 0 ? (
              litLayers.map((m) => (
                <span key={m} className="inline-flex items-center rounded-full bg-secondary/60 px-2.5 py-1 text-[11px] font-semibold">
                  {muscleLabel(m, lang)}
                </span>
              ))
            ) : (
              <span className="inline-flex items-center rounded-full bg-secondary/60 px-2.5 py-1 text-[11px] font-semibold">
                {ui.muscleInactive}
              </span>
            )}
          </div>
          {layerNote && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground text-pretty">{layerNote}</p>
          )}
        </div>

        {/* ---- how to do it ---- */}
        <Card className="mt-4 p-4">
          <p className="text-xs font-bold text-primary mb-1.5">{dict.wInstructions}</p>
          <p className="text-sm leading-relaxed text-pretty">{ex.instructions[lang]}</p>
          {ex.voiceCue && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-accent-soft/30 p-3">
              <IconBolt width={16} height={16} className="mt-0.5 shrink-0 text-accent" />
              <p className="text-xs text-accent leading-relaxed">{ex.voiceCue[lang]}</p>
            </div>
          )}
        </Card>
      </div>

      {/* ---- action bar: the set, and the figure's controls, in one place ---- */}
      <div className="fixed bottom-0 inset-x-0 z-[62] border-t border-border/60 bg-background/95 backdrop-blur px-3 py-2 tz-safe-bottom">
        <div className="mx-auto max-w-md space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {loaded && (
              <div className="flex items-center gap-1 rounded-xl bg-secondary/60 px-2 py-1">
                <button
                  aria-label={`${progressionLabel("weight", lang)} -`}
                  onClick={() => { const v = Math.max(0, +(load - step).toFixed(1)); setLoad(v); setLoadText(v > 0 ? String(v) : "") }}
                  className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
                >−</button>
                <div className="min-w-12 text-center">
                  <p className="text-[9px] uppercase leading-none text-muted-foreground">
                    {progressionLabel("weight", lang)} ({progressionLabel("kg", lang)})
                  </p>
                  <input
                    value={loadText}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9.]/g, "")
                      const oneDot = raw.indexOf(".") === -1 ? raw : raw.slice(0, raw.indexOf(".") + 1) + raw.slice(raw.indexOf(".") + 1).replace(/\./g, "")
                      const v = parseFloat(oneDot)
                      setLoadText(oneDot)
                      setLoad(Number.isFinite(v) ? Math.min(400, Math.max(0, v)) : 0)
                    }}
                    inputMode="decimal"
                    placeholder={suggestion?.loadKg !== undefined ? String(suggestion.loadKg) : start?.kg !== undefined ? String(start.kg) : "-"}
                    aria-label={progressionLabel("weight", lang)}
                    className="w-12 bg-transparent text-center text-sm font-bold tz-nums outline-none"
                  />
                </div>
                <button
                  aria-label={`${progressionLabel("weight", lang)} +`}
                  onClick={() => { const v = Math.min(400, +(load + step).toFixed(1)); setLoad(v); setLoadText(String(v)) }}
                  className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
                >+</button>
              </div>
            )}
            <MiniStepper label={dict.wSets} value={sets} onChange={setSets} min={1} max={20} />
            <div className="flex items-center gap-1 rounded-xl bg-secondary/60 px-2 py-1">
              <button
                aria-label={`${dict.wReps} -`}
                onClick={() => setReps((v) => Math.max(0, v - 1))}
                className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
              >−</button>
              <div className="min-w-12 text-center">
                <p className="text-[9px] uppercase leading-none text-muted-foreground">
                  {ex.unit === "seconds" ? `${dict.wReps} (s)` : dict.wReps}
                </p>
                <input
                  value={reps > 0 ? String(reps) : ""}
                  onChange={(e) => {
                    const v = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10)
                    setReps(Number.isFinite(v) ? Math.min(ex.unit === "seconds" ? 300 : 100, Math.max(0, v)) : 0)
                  }}
                  inputMode="numeric"
                  placeholder={String(repsFor(ex))}
                  aria-label={dict.wReps}
                  className="w-12 bg-transparent text-center text-sm font-bold tz-nums outline-none"
                />
              </div>
              <button
                aria-label={`${dict.wReps} +`}
                onClick={() => setReps((v) => Math.min(ex.unit === "seconds" ? 300 : 100, v + 1))}
                className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
              >+</button>
            </div>
            <div className="flex-1">
              <Button full variant={done ? "success" : "primary"} onClick={complete} disabled={done || reps <= 0}>
                {done
                  ? <><IconCheckCircle width={16} height={16} /> {dict.wExerciseDone}</>
                  : reps > 0
                    ? <><IconCheck width={16} height={16} /> {progressionLabel("logAction", lang).replace("{sets}", String(sets)).replace("{reps}", String(reps))}</>
                    : <><IconCheck width={16} height={16} /> {dict.wLogSet}</>}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-1">
            <CtrlBtn label={dict.wPlay} active={playing} onClick={() => setPlaying((p) => !p)}>
              {playing ? <IconPause width={16} height={16} /> : <IconPlay width={16} height={16} />}
            </CtrlBtn>
            <CtrlBtn label={dict.wSlowMo} active={slow} onClick={() => setSlow((s) => !s)}>
              <IconSlow width={16} height={16} />
            </CtrlBtn>
            <CtrlBtn label={view === "front" ? dict.wBack : dict.wFront} onClick={flipView}>
              <IconCamera width={16} height={16} />
            </CtrlBtn>
            <CtrlBtn label={dict.wRotate} onClick={() => { setAngle(0); setView(bodyViewFor(ex)) }}>
              <IconRotate width={16} height={16} />
            </CtrlBtn>
            <CtrlBtn label={`${dict.wZoom} -`} onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))}>
              <span className="text-base leading-none">−</span>
            </CtrlBtn>
            <CtrlBtn label={`${dict.wZoom} +`} onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}>
              <span className="text-base leading-none">+</span>
            </CtrlBtn>
          </div>
        </div>
      </div>
    </Overlay>
  )
}

function MiniStepper({ label, value, onChange, min, max }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number
}) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-secondary/60 px-2 py-1">
      <button
        aria-label={`${label} -`}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
      >−</button>
      <div className="min-w-11 text-center">
        <p className="text-[9px] uppercase leading-none text-muted-foreground">{label}</p>
        <p className="text-sm font-bold leading-tight tz-nums">{value}</p>
      </div>
      <button
        aria-label={`${label} +`}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="tz-press h-6 w-6 rounded-md bg-background/60 text-sm leading-none"
      >+</button>
    </div>
  )
}

function CtrlBtn({ children, label, onClick, active }: {
  children: React.ReactNode; label: string; onClick: () => void; active?: boolean
}) {
  return (
    <button aria-label={label} onClick={onClick}
      className={cx("tz-press h-9 w-9 rounded-full grid place-items-center",
        active ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-foreground")}>
      {children}
    </button>
  )
}
