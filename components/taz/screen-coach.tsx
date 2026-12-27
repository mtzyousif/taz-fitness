"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, exercisesForEquipment, estimate1rm, ONERM_MAX_REPS, regionLabel, REGIONS, getExercise,
  unitSystemFor, type PlanAnswers, type RegionId, type Severity, type Goal, type Level,
} from "@/lib/taz/data"
import { carriesLoad, formatLoad, roundToStep, toDisplay, toKg } from "@/lib/taz/equipment"
import { loadModelFor } from "@/lib/taz/exercise-equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import { ExclusionNotice } from "@/components/taz/equipment-exclusions"
import { exclusionReport, exclusionsForRegions } from "@/lib/taz/equipment-exclusions"
import { EquipmentPicker } from "@/components/taz/equipment-picker"
import { extrasFor } from "@/lib/taz/i18n"
import { uiFor } from "@/lib/taz/strings"
import type { InterviewQuestion } from "@/lib/coach/knowledge"
import type { ProgramDay } from "@/lib/coach/engine"
import { MiniTrend } from "@/components/taz/ring"
import { Button, Card, Pill, Segmented, SectionTitle, TextInput, Select, cx } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import {
  IconCoach, IconTrend, IconBolt, IconTarget, IconHeart, IconCheck, IconSparkle, IconChevronRight, IconChevronLeft,
} from "@/components/taz/icons"

type Tab = "plan" | "tools"
const SEVERITIES: Severity[] = ["mild", "moderate", "severe"]

export function CoachScreen() {
  const { dict, lang } = useTaz()
  const ex = extrasFor(lang)
  const ui = uiFor(lang)
  const [tab, setTab] = useState<Tab>("plan")
  return (
    <div className="flex flex-col h-full">
      <header className="px-4 pt-3 pb-2">
        <h1 className="text-2xl font-black tracking-tight">{ui.assistantTitle}</h1>
        <p className="text-sm text-muted-foreground text-pretty">{ui.interviewIntro}</p>
      </header>
      <div className="px-4 pb-3">
        <Segmented value={tab} onChange={(v) => setTab(v as Tab)}
          options={[{ id: "plan", label: ui.assistantTitle }, { id: "tools", label: ex.tools }]} />
      </div>
      {tab === "plan" ? <PlanCoach /> : <OneRmTools />}
    </div>
  )
}

/* ------------------------------ interview ------------------------------ */

function Interview({ onDone }: { onDone: (a: PlanAnswers) => void }) {
  const { dict, lang, profile, knowledge } = useTaz()
  const ui = uiFor(lang)
  const questions = knowledge.interview
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<PlanAnswers>(() => ({
    goal: profile.goal,
    daysPerWeek: profile.answers?.daysPerWeek ?? 3,
    sessionMinutes: profile.answers?.sessionMinutes ?? 45,
    experience: profile.level,
    sleepHours: profile.answers?.sleepHours ?? 7,
    activity: profile.answers?.activity ?? "moderate",
    diet: profile.answers?.diet ?? "none",
  }))

  const q = questions[step]
  const set = (patch: Partial<PlanAnswers>) => setAnswers((a) => ({ ...a, ...patch }))
  const last = step === questions.length - 1

  if (!q) return null

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-3">
        <p className="mb-3 text-[11px] font-semibold text-muted-foreground">
          {ui.questionOf.replace("{n}", String(step + 1)).replace("{total}", String(questions.length))}
        </p>
        <Card gold className="p-4">
          <p className="text-base font-bold text-pretty">{q.label[lang]}</p>
          <p className="mt-1 text-xs text-muted-foreground text-pretty">{q.help[lang]}</p>

          <div className="mt-4">
            {q.kind === "choice" ? (
              <div className={cx("grid gap-2", (q.options?.length ?? 0) > 3 ? "grid-cols-1" : "grid-cols-2")}>
                {q.options?.map((o) => {
                  const active = String(answers[q.id as keyof PlanAnswers]) === o.value
                  return (
                    <button key={o.value} onClick={() => set({ [q.id]: o.value } as Partial<PlanAnswers>)}
                      aria-pressed={active}
                      className={cx("tz-press rounded-xl px-3 py-3 text-sm font-semibold text-start",
                        active ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground")}>
                      {o.label[lang]}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Stepper2
                  value={Number(answers[q.id as keyof PlanAnswers])}
                  min={q.min ?? 1}
                  max={q.max ?? 10}
                  onChange={(v) => set({ [q.id]: v } as Partial<PlanAnswers>)}
                />
                <span className="text-2xl font-black tz-nums">{Number(answers[q.id as keyof PlanAnswers])}</span>
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="border-t border-border/60 bg-background px-4 py-3 tz-safe-bottom flex items-center gap-2">
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
            <IconChevronLeft width={18} height={18} /> {dict.back}
          </Button>
        )}
        {last ? (
          <Button full onClick={() => onDone(answers)}>
            <IconSparkle width={18} height={18} /> {ui.buildPlan}
          </Button>
        ) : (
          <Button full onClick={() => setStep((s) => s + 1)}>
            {dict.next} <IconChevronRight width={18} height={18} />
          </Button>
        )}
      </div>
    </div>
  )
}

function Stepper2({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button aria-label="minus" onClick={() => onChange(Math.max(min, value - 1))}
        className="tz-press h-10 w-10 rounded-full bg-secondary/70 grid place-items-center text-lg">−</button>
      <button aria-label="plus" onClick={() => onChange(Math.min(max, value + 1))}
        className="tz-press h-10 w-10 rounded-full bg-secondary/70 grid place-items-center text-lg">+</button>
    </div>
  )
}

/* ------------------------------ plan + reasons ------------------------------ */

function PlanCoach() {
  const {
    dict, lang, profile, program, knowledge, assistant, adjustPlan, addInjury, saveAnswers,
    equipmentItems, equipmentSetup, updateEquipment,
  } = useTaz()
  const ui = uiFor(lang)
  const [painOpen, setPainOpen] = useState(false)
  const [region, setRegion] = useState<RegionId | null>(null)
  const [severity, setSeverity] = useState<Severity>("moderate")
  const [answersOpen, setAnswersOpen] = useState(false)
  const [equipOpen, setEquipOpen] = useState(false)
  // the log of what the kit keeps out, computed once per kit change
  const exclusions = useMemo(() => exclusionReport(equipmentItems), [equipmentItems])

  const confirmPain = () => {
    if (!region) return
    addInjury(region, severity)
    setPainOpen(false)
    setRegion(null)
    setSeverity("moderate")
  }

  if (!profile.answers || answersOpen) {
    return (
      <Interview
        onDone={(a) => {
          saveAnswers(a)
          setAnswersOpen(false)
        }}
      />
    )
  }

  const dayLabel = (label: string) =>
    label === "upper" ? ui.dayUpper
    : label === "lower" ? ui.dayLower
    : label === "push" ? ui.dayPush
    : label === "pull" ? ui.dayPull
    : label === "legs" ? ui.dayLegs
    : ui.dayFull

  return (
    <div className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-28">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[11px] text-muted-foreground">
          {ui.knowledgeVersion.replace("{v}", String(knowledge.version))}
        </p>
        <button onClick={() => setAnswersOpen(true)} className="tz-press text-[11px] font-semibold text-accent underline underline-offset-4">
          {ui.changeAnswers}
        </button>
      </div>

      {program && (
        <>
          <SectionTitle>{ui.yourWeek}</SectionTitle>
          <div className="space-y-2 mb-4">
            {program.days.map((d: ProgramDay) => (
              <Card key={d.index} className="p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{dayLabel(d.label)}</span>
                  <Pill tone="neutral">{d.exercises.reduce((n, e) => n + e.sets, 0)} {ui.setsShort}</Pill>
                </div>
                <div className="mt-2 space-y-1">
                  {d.exercises.map((e) => {
                    const ex = getExercise(e.id)
                    return (
                      <div key={e.id} className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{ex ? exName(ex, lang) : e.id}</span>
                        <span className="tz-nums">{e.sets} × {e.reps}{e.unit === "seconds" ? "s" : ""} · RPE {e.rpe}</span>
                      </div>
                    )
                  })}
                  {d.finishers.map((e) => {
                    const ex = getExercise(e.id)
                    return (
                      <div key={`f-${e.id}`} className="flex items-center justify-between text-[11px]">
                        <span className="text-accent">
                          {ui.finisher} · {ex ? exName(ex, lang) : e.id}
                        </span>
                        <span className="tz-nums text-accent">{e.sets} × {e.reps}{e.unit === "seconds" ? "s" : ""} · RPE {e.rpe}</span>
                      </div>
                    )
                  })}
                </div>
              </Card>
            ))}
          </div>

          <ExclusionNotice report={exclusions}
            todayCount={exclusionsForRegions(exclusions, program.days.find((d) => d.weekday === new Date().getDay())?.focus ?? []).length}
            onEdit={() => setEquipOpen(true)} />

          <SectionTitle>{ui.nutritionTitle}</SectionTitle>
          <Card gold className="p-4 mb-4">
            <div className="grid grid-cols-2 gap-3 text-center">
              <Macro label={ui.kcal} value={program.nutrition.kcal} />
              <Macro label={ui.protein} value={`${program.nutrition.proteinG} g`} />
              <Macro label={ui.fat} value={`${program.nutrition.fatG} g`} />
              <Macro label={ui.carbs} value={`${program.nutrition.carbsG} g`} />
            </div>
          </Card>

          <SectionTitle>{ui.whyThisPlan}</SectionTitle>
          <Card className="p-4 mb-4">
            <ul className="space-y-2">
              {program.reasons.map((r) => (
                <li key={r.key} className="text-[11px] leading-relaxed text-muted-foreground">
                  <span className="text-primary me-1">•</span>
                  {r.text[lang]}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <ActionBtn icon={<IconSparkle width={15} height={15} />} label={ui.easier} onClick={() => adjustPlan("easier")} />
        <ActionBtn icon={<IconBolt width={15} height={15} />} label={ui.harder} onClick={() => adjustPlan("harder")} />
        <ActionBtn icon={<IconTrend width={15} height={15} />} label={ui.moreCardio} onClick={() => adjustPlan("cardio")} />
        <ActionBtn icon={<IconHeart width={15} height={15} />} label={ui.painIn} onClick={() => setPainOpen(true)} />
      </div>
      <button onClick={() => adjustPlan("reset")}
        className="tz-press mt-2 w-full rounded-full bg-secondary/60 py-2.5 text-xs font-semibold text-muted-foreground">
        {ui.resetPlan}
      </button>

      {assistant.length > 0 && (
        <div className="mt-4 space-y-2">
          {assistant.slice(-4).map((m) => (
            <p key={m.id} className="rounded-xl bg-card border border-border/70 p-3 text-[11px] leading-relaxed text-muted-foreground">
              {m.text}
            </p>
          ))}
        </div>
      )}

      <Sheet open={painOpen} onClose={() => setPainOpen(false)} title={ui.painIn}>
        <div className="pt-2 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {REGIONS.map((r) => (
              <button key={r.id} onClick={() => setRegion(r.id)} aria-pressed={region === r.id}
                className={cx("tz-press rounded-xl px-3 py-2.5 text-xs font-semibold",
                  region === r.id ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground")}>
                {regionLabel(r.id, dict)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {SEVERITIES.map((s) => (
              <button key={s} onClick={() => setSeverity(s)} aria-pressed={severity === s}
                className={cx("tz-press flex-1 rounded-xl py-2.5 text-xs font-semibold",
                  severity === s ? "bg-accent text-accent-foreground" : "bg-secondary/60 text-muted-foreground")}>
                {s === "mild" ? dict.obMild : s === "moderate" ? dict.obModerate : dict.obSevere}
              </button>
            ))}
          </div>
          <Button full onClick={confirmPain} disabled={!region}>
            <IconCheck width={18} height={18} /> {dict.save}
          </Button>
        </div>
      </Sheet>

      <Sheet open={equipOpen} onClose={() => setEquipOpen(false)} title={equipFor(lang).pickTitle}>
        <div className="px-4 pb-10 pt-2">
          <p className="mb-3 text-xs text-muted-foreground text-pretty">{equipFor(lang).pickBody}</p>
          <EquipmentPicker items={equipmentItems} setup={equipmentSetup}
            onChange={(next, nextSetup) => updateEquipment(next, nextSetup)} />
        </div>
      </Sheet>
    </div>
  )
}

function Macro({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-background/40 border border-border/50 p-3">
      <p className="text-lg font-black tz-nums">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  )
}

function ActionBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="tz-press rounded-xl border border-border-gold/40 bg-primary-soft/15 px-3 py-3 text-xs font-semibold inline-flex items-center gap-2 text-start">
      <span className="text-primary">{icon}</span>
      <span className="tz-clamp-1">{label}</span>
    </button>
  )
}

/* ------------------------------ 1RM tools ------------------------------ */

function OneRmTools() {
  const { dict, lang, profile, oneRm, addOneRm, pushToast, equipmentItems } = useTaz()
  const eq = equipFor(lang)
  const unitSystem = unitSystemFor(profile)
  const unitWord = unitSystem === "metric" ? eq.unitKg : eq.unitLb
  // Only movements the user's own equipment can load, and only ones that carry kilograms at all:
  // a 1RM for a band or a push-up is a number with no meaning.
  const pool = useMemo(
    () => exercisesForEquipment(equipmentItems).filter((e) => carriesLoad(loadModelFor(e.id))),
    [equipmentItems],
  )
  const [exId, setExId] = useState<string>(pool[0]?.id ?? "")
  const [weight, setWeight] = useState("40")
  const [reps, setReps] = useState("5")

  const typedWeight = parseFloat(weight) || 0
  const typedReps = parseInt(reps, 10) || 0
  const repsValid = typedReps >= 1 && typedReps <= ONERM_MAX_REPS

  const estimate = () => {
    if (!repsValid || !exId) return
    const val = addOneRm(exId, toKg(typedWeight, unitSystem), typedReps)
    pushToast(`${dict.wYour1rm}: ${formatLoad(val, unitSystem).text}`, "success")
  }

  const series = useMemo(() => oneRm.filter((o) => o.exerciseId === exId).map((o) => o.value), [oneRm, exId])
  // The estimate is rounded to a load the equipment can actually be set to, in the user's unit.
  const preview = exId
    ? roundToStep(estimate1rm(toKg(typedWeight, unitSystem), typedReps), loadModelFor(exId), unitSystem)
    : 0

  return (
    <div className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-28">
      <Card gold className="p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <IconTarget width={16} height={16} className="text-primary" />
          <span className="font-bold text-sm">{dict.w1rm}</span>
        </div>
        <p className="text-xs text-muted-foreground mb-4">{dict.w1rmDesc}</p>

        <label className="block mb-3">
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{extrasFor(lang).exercise}</span>
          <Select value={exId} onChange={(e) => setExId(e.target.value)}>
            {pool.map((e) => <option key={e.id} value={e.id}>{exName(e, lang)}</option>)}
          </Select>
        </label>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{eq.weight} ({unitWord})</span>
            <TextInput inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} maxLength={5} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{dict.wRepsDone}</span>
            <TextInput inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value.replace(/[^0-9]/g, ""))} maxLength={2} />
          </label>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3 mb-4">
          <span className="text-xs text-muted-foreground">{dict.wYour1rm}</span>
          <span className="text-2xl font-black tz-nums tz-gold-text">{Math.round(toDisplay(preview, unitSystem) * 10) / 10} <span className="text-sm">{unitWord}</span></span>
        </div>
        {!repsValid && (
          <p className="mb-3 text-[11px] font-semibold text-destructive">{dict.wRepsDone}: 1-{ONERM_MAX_REPS}</p>
        )}

        <Button full onClick={estimate} disabled={!repsValid || pool.length === 0}><IconBolt width={18} height={18} /> {dict.wEstimate}</Button>
      </Card>

      {series.length > 0 ? (
        <Card className="p-4">
          <SectionTitle action={<Pill tone="accent"><IconTrend width={12} height={12} /> {formatLoad(series[series.length - 1], unitSystem).text}</Pill>}>{dict.wTrend}</SectionTitle>
          <MiniTrend values={series} />
        </Card>
      ) : (
        <p className="text-center text-xs text-muted-foreground py-4">{dict.wNoData}</p>
      )}
    </div>
  )
}
