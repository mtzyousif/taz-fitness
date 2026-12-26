"use client"

import React, { useEffect, useRef, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, regionLabel, difficultyLabel, adaptExercise, bodyViewFor, injuredRegions, setupFor,
  ownedEquipment, type Exercise,
} from "@/lib/taz/data"
import { cableStationFor, carriesLoad, formatLoad, startingLoadKg, toDisplay, toKg } from "@/lib/taz/equipment"
import { equipmentNeedsFor, loadModelFor } from "@/lib/taz/exercise-equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import { EquipmentNeeds } from "@/components/taz/equipment-picker"
import { BodyFigure, HeatLegend } from "@/components/taz/body-figure"
import { layerNoteForMuscles, muscleLabel, musclesByIntensity, WHOLE_BODY_NOTE } from "@/lib/taz/muscles"
import { Button, Card, Field, Pill, Stepper, TextInput, cx } from "@/components/taz/ui"
import { Overlay } from "@/components/taz/feedback"
import {
  IconRotate, IconPlay, IconPause, IconSlow, IconCamera, IconCheck, IconCheckCircle, IconBolt,
} from "@/components/taz/icons"

export function ExerciseViewer({ exercise, open, onClose }: {
  exercise: Exercise | null
  open: boolean
  onClose: () => void
}) {
  const {
    dict, lang, profile, logExercise, lastLoadFor, isCompletedToday, setsFor, repsFor, pushToast,
    equipmentItems, unitSystem,
  } = useTaz()
  const eq = equipFor(lang)
  const [view, setView] = useState<"front" | "back">("front")
  const [playing, setPlaying] = useState(true)
  const [slow, setSlow] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [angle, setAngle] = useState(0)
  const [sets, setSets] = useState(3)
  const [reps, setReps] = useState(10)
  // the load, in the unit the user's gym reads; the stored value is always kilograms
  const [weight, setWeight] = useState("")
  const dragRef = useRef<{ x: number; a: number } | null>(null)

  const injuries = injuredRegions(profile)
  const shown = exercise ? adaptExercise(exercise, profile) : null
  const ex = shown?.exercise ?? exercise

  useEffect(() => {
    if (exercise) {
      setSets(setsFor(exercise))
      setReps(repsFor(exercise))
      // start where the last set left off; otherwise at the lightest load this equipment can be
      // set to, which is the only load guaranteed to be available and safe to learn the pattern on
      const last = lastLoadFor(exercise.id)
      const start = startingLoadKg(loadModelFor(exercise.id), ownedEquipment(profile), setupFor(profile), cableStationFor(equipmentNeedsFor(exercise.id)))
      const shown = last ? toDisplay(last.kg, unitSystem) : start !== null ? toDisplay(start, unitSystem) : null
      setWeight(shown === null ? "" : String(Math.round(shown * 10) / 10))
      // open on the side that shows the muscle this exercise actually works
      setView(bodyViewFor(exercise))
      setAngle(0); setZoom(1); setPlaying(true); setSlow(false)
    }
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

  if (!ex) return null

  const done = isCompletedToday(ex.id)
  // canonical layers when the movement has them, so the screen names the muscle it really works
  const muscles = ex.muscles ? musclesByIntensity(ex.muscles) : []
  // The exact layers behind the drawing: strongest work is primary, the rest assist. Taken from
  // this movement's own data, so a chest press never lights a forearm.
  // A whole-body movement (running, cardio) has no single working muscle to point at, so the
  // figure stays neutral and the note says so instead of lighting everything faintly.
  const systemic = ex.target === "cardiovascular system"
  const primaryLayers = systemic ? [] : muscles.filter((m) => (ex.muscles?.[m] ?? 0) >= 0.6)
  const secondaryLayers = systemic ? [] : muscles.filter((m) => {
    const v = ex.muscles?.[m] ?? 0
    return v >= 0.4 && v < 0.6
  })
  const layerNote = systemic
    ? WHOLE_BODY_NOTE[lang] ?? WHOLE_BODY_NOTE.en
    : ex.muscles ? layerNoteForMuscles(ex.muscles, lang) : null
  const sway = Math.sin((angle * Math.PI) / 180) * 10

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

  const model = loadModelFor(ex.id)
  const loaded = carriesLoad(model)
  const typedWeight = parseFloat(weight.replace(/[^0-9.]/g, "")) || 0
  const weightKg = toKg(typedWeight, unitSystem)
  const startKg = startingLoadKg(model, equipmentItems, setupFor(profile), cableStationFor(equipmentNeedsFor(ex.id)))
  const lastLoad = lastLoadFor(ex.id)
  const loadWord = model === "dumbbell_per_hand" ? eq.perHand
    : model === "machine_stack" ? eq.onThePin
    : model === "cable_effective" ? eq.atTheHandle
    : eq.total
  const unitWord = unitSystem === "metric" ? eq.unitKg : eq.unitLb

  const complete = () => {
    const logged = logExercise(ex, sets, reps, loaded && weightKg > 0
      ? { kg: weightKg, entered: typedWeight, unit: unitSystem }
      : undefined)
    if (logged) {
      pushToast(loaded && weightKg > 0 ? `${dict.wSetLogged} · ${formatLoad(weightKg, unitSystem).text}` : dict.wSetLogged, "success")
    }
  }

  return (
    <Overlay open={open} onClose={onClose} title={exName(ex, lang)}>
      <div className="px-4 pb-28 pt-3">
        <Card gold className="relative overflow-hidden">
          <div
            className="relative h-80 tz-hero-grad grid place-items-center touch-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          >
            <div className="h-full max-w-[210px] w-full py-4" style={{ transform: `perspective(700px) rotateY(${sway}deg)` }}>
              <BodyFigure
                view={view}
                heat={ex.heat}
                injured={injuries}
                zoom={zoom}
                primary={primaryLayers}
                secondary={secondaryLayers}
              />
            </div>
            {shown?.adapted && (
              <div className="absolute top-2 left-2">
                <Pill tone="warning"><IconBolt width={11} height={11} /> {dict.wAdaptedNote}</Pill>
              </div>
            )}
            <div className="absolute top-2 right-2">
              <Pill tone={done ? "success" : "neutral"}>
                {done ? <><IconCheckCircle width={11} height={11} /> {dict.wExerciseDone}</> : (view === "front" ? dict.wFront : dict.wBack)}
              </Pill>
            </div>
            <p className="absolute bottom-2 inset-x-0 text-center text-[11px] text-muted-foreground">{dict.wRotate}</p>
          </div>

          <div className="flex items-center justify-center gap-2 p-3 border-t border-border/60">
            <CtrlBtn label={dict.wPlay} active={playing} onClick={() => setPlaying((p) => !p)}>
              {playing ? <IconPause width={18} height={18} /> : <IconPlay width={18} height={18} />}
            </CtrlBtn>
            <CtrlBtn label={dict.wSlowMo} active={slow} onClick={() => setSlow((s) => !s)}>
              <IconSlow width={18} height={18} />
            </CtrlBtn>
            <CtrlBtn label={view === "front" ? dict.wBack : dict.wFront} onClick={flipView}>
              <IconCamera width={18} height={18} />
            </CtrlBtn>
            <CtrlBtn label={dict.wRotate} onClick={() => { setAngle(0); setView(bodyViewFor(ex)) }}>
              <IconRotate width={18} height={18} />
            </CtrlBtn>
            <div className="mx-1 h-6 w-px bg-border" />
            <CtrlBtn label={`${dict.wZoom} -`} onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))}>
              <span className="text-lg leading-none">−</span>
            </CtrlBtn>
            <CtrlBtn label={`${dict.wZoom} +`} onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}>
              <span className="text-lg leading-none">+</span>
            </CtrlBtn>
          </div>
        </Card>

        <div className="mt-3 px-1">
          <p className="mb-1.5 text-xs font-bold text-primary">{dict.wHeatmap}</p>
          <HeatLegend labels={{ low: dict.wLow, high: dict.wHigh }} />
          {layerNote && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground text-pretty">{layerNote}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground me-1 self-center">{dict.wMuscles}:</span>
          {ex.muscles
            ? muscles.map((m) => <Pill key={m} tone="accent">{muscleLabel(m, lang)}</Pill>)
            : ex.regions.map((r) => <Pill key={r} tone="accent">{regionLabel(r, dict)}</Pill>)}
          <Pill tone="neutral">{difficultyLabel(ex.difficulty, dict)}</Pill>
        </div>

        <div className="mt-3">
          <EquipmentNeeds needs={equipmentNeedsFor(ex.id)} />
        </div>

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

        <Card gold className="mt-4 p-4">
          <p className="text-xs font-bold text-primary mb-3">{dict.wLogSet}</p>
          {loaded && (
            <div className="mb-3">
              <Field label={`${eq.weight} (${unitWord})`}>
                <TextInput inputMode="decimal" value={weight} maxLength={6}
                  onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} />
              </Field>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {loadWord}
                {model === "cable_effective" ? ` · ${eq.pulleyRatio} ${setupFor(profile).cableRatio.cable_high ?? 2}:1` : ""}
              </p>
              {lastLoad ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {eq.lastTime}: <span dir="ltr" className="tz-nums">{formatLoad(lastLoad.kg, unitSystem).text}</span>
                </p>
              ) : startKg !== null ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {eq.startWith}: <span dir="ltr" className="tz-nums">{formatLoad(startKg, unitSystem).text}</span>
                </p>
              ) : null}
            </div>
          )}
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground">{dict.wSets}</span>
            <Stepper value={sets} onChange={setSets} min={1} max={20} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {ex.unit === "seconds" ? `${dict.wReps} (s)` : dict.wReps}
            </span>
            <Stepper value={reps} onChange={setReps} min={1} max={ex.unit === "seconds" ? 300 : 100} />
          </div>
          {done && <p className="mt-3 text-[11px] text-muted-foreground">{dict.wExerciseDone} · {dict.hTodayPlan}</p>}
        </Card>
      </div>

      <div className="fixed bottom-0 inset-x-0 z-[62] border-t border-border/60 bg-background/95 backdrop-blur px-4 py-3 tz-safe-bottom">
        <div className="mx-auto max-w-md">
          <Button full variant={done ? "success" : "primary"} onClick={complete} disabled={done}>
            {done
              ? <><IconCheckCircle width={18} height={18} /> {dict.wExerciseDone}</>
              : <><IconCheck width={18} height={18} /> {dict.wCompleteExercise}</>}
          </Button>
        </div>
      </div>
    </Overlay>
  )
}

function CtrlBtn({ children, label, onClick, active }: {
  children: React.ReactNode; label: string; onClick: () => void; active?: boolean
}) {
  return (
    <button aria-label={label} onClick={onClick}
      className={cx("tz-press h-11 w-11 rounded-full grid place-items-center",
        active ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-foreground")}>
      {children}
    </button>
  )
}
