"use client"

import React, { useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  REGIONS, regionLabel, clampNum, cleanStr, dayOffsetKey, forecastMilestones, formatDate, isValidDayKey,
  type Injury, type RegionId, type Severity, type EquipMode, type Goal, type Level, type Profile,
} from "@/lib/taz/data"
import { extrasFor, HOME_EQUIPMENT, HOME_EQUIPMENT_TITLE, HOME_EQUIPMENT_HINT } from "@/lib/taz/i18n"
import { uiFor } from "@/lib/taz/strings"
import { BodyFigure } from "@/components/taz/body-figure"
import { ShapePicker } from "@/components/taz/shape-picker"
import { DEFAULT_BODY_SHAPE, type BodyShape } from "@/lib/taz/shape"
import type { Sex } from "@/lib/taz/load"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { Button, Card, Pill, Field, TextInput, Select, cx, Segmented } from "@/components/taz/ui"
import {
  IconLogo, IconChevronRight, IconChevronLeft, IconHome, IconDumbbell, IconTarget,
  IconCheck, IconClose, IconCalendar, IconSparkle, IconHeart, IconCoach, IconTrophy,
} from "@/components/taz/icons"

const SEVERITIES: Severity[] = ["mild", "moderate", "severe"]

export function Onboarding() {
  const { dict, lang, profile, completeOnboarding } = useTaz()
  const ui = uiFor(lang)
  const ex = extrasFor(lang)
  const [step, setStep] = useState(0)

  const [injuries, setInjuries] = useState<Injury[]>(profile.injuries ?? [])
  const [view, setView] = useState<"front" | "back">("front")
  const [equipment, setEquipment] = useState<EquipMode>(profile.equipment)
  const [homeItems, setHomeItems] = useState<string[]>(
    (profile.equipmentItems ?? []).filter((i) => i !== "bodyweight"),
  )
  const [weight, setWeight] = useState(String(profile.weight || 70))
  // The three facts the load model cannot size a weight without. Optional here: the card in
  // the coach screen asks again, and a user who skips gets a start-light prescription.
  const [age, setAge] = useState(profile.body?.age ? String(profile.body.age) : "")
  const [height, setHeight] = useState(profile.body?.heightCm ? String(profile.body.heightCm) : "")
  const [sex, setSex] = useState<Sex>(profile.body?.sex ?? "unspecified")
  const [bodyShape, setBodyShape] = useState<BodyShape>(profile.bodyShape ?? DEFAULT_BODY_SHAPE)
  const [level, setLevel] = useState<Level>(profile.level)
  const [goal, setGoal] = useState<Goal>(profile.goal)
  const [targetDate, setTargetDate] = useState(
    isValidDayKey(profile.targetDate) ? profile.targetDate : dayOffsetKey(60),
  )
  const [injuryNote, setInjuryNote] = useState("")
  const [activeRegion, setActiveRegion] = useState<RegionId | null>(null)

  const injuredSet = new Set(injuries.map((i) => i.region))

  const toggleRegion = (r: RegionId) => {
    if (injuredSet.has(r)) {
      setInjuries((list) => list.filter((i) => i.region !== r))
      setActiveRegion(null)
    } else {
      setInjuries((list) => [...list, { region: r, severity: "moderate" }])
      setActiveRegion(r)
    }
  }
  const setSeverity = (r: RegionId, sev: Severity) =>
    setInjuries((list) => list.map((i) => (i.region === r ? { ...i, severity: sev } : i)))
  const addNote = (r: RegionId) => {
    const note = cleanStr(injuryNote, 80).trim()
    setInjuries((list) => list.map((i) => (i.region === r ? { ...i, note } : i)))
    setInjuryNote("")
  }
  const finish = () => {
    const p: Omit<Profile, "onboarded" | "createdAt"> = {
      injuries: injuries.slice(0, 12),
      equipment,
      weight: clampNum(parseFloat(weight) || 0, 25, 350, 70),
      bodyShape,
      body: {
        age: parseInt(age, 10) > 0 ? clampNum(parseInt(age, 10), 13, 100, 30) : undefined,
        sex,
        heightCm: parseInt(height, 10) > 0 ? clampNum(parseInt(height, 10), 120, 230, 170) : undefined,
      },
      screening: profile.screening,
      level, goal, targetDate,
      plan: profile.plan ?? { setDelta: 0, cardio: false },
      equipmentItems: equipment === "gym"
        ? ["bodyweight", "machine", "bench", "barbell", "dumbbell", "pullup_bar"]
        : ["bodyweight", ...homeItems],
      answers: profile.answers ?? {
        goal, experience: level, daysPerWeek: 3, sessionMinutes: 45,
        sleepHours: 7, activity: "moderate", diet: "none",
      },
    }
    completeOnboarding(p)
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="tz-safe-top" />
      <header className="px-5 pt-4 pb-3">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-9 w-9 rounded-xl tz-hero-grad border border-border-gold/40 grid place-items-center text-primary">
            <IconLogo width={20} height={20} />
          </div>
          <span className="font-bold tz-gold-text">{dict.appName}</span>
        </div>
        {step > 0 && (
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={cx("h-1.5 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-secondary")} />
            ))}
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto tz-no-scrollbar px-5 pb-6">
        {step === 0 && (
          <div className="tz-fade-up flex flex-col items-center text-center pt-8">
            <div className="h-24 w-24 rounded-3xl tz-hero-grad border border-border-gold/40 grid place-items-center text-primary mb-6">
              <IconLogo width={52} height={52} />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-balance">{dict.obWelcomeTitle}</h1>
            <p className="mt-3 text-muted-foreground text-pretty max-w-sm">{dict.obWelcomeBody}</p>
            <div className="mt-8 grid gap-3 w-full max-w-sm">
              <FeatureRow icon={<IconHeart width={18} height={18} />} title={dict.wHeatmap} text={dict.wHubBody} />
              <FeatureRow icon={<IconCoach width={18} height={18} />} title={dict.cTitle} text={dict.cSubtitle} />
              <FeatureRow icon={<IconTrophy width={18} height={18} />} title={dict.cmTitle} text={dict.cmSubtitle} />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="tz-fade-up">
            <StepHead title={dict.obInjuryTitle} text={dict.obInjuryBody} />
            <div className="flex items-center justify-center mb-2">
              <Segmented value={view} onChange={(v) => setView(v as "front" | "back")}
                options={[{ id: "front", label: dict.wFront }, { id: "back", label: dict.wBack }]} />
            </div>
            <Card gold className="p-3 mb-4">
              <div className="h-72 mx-auto max-w-[220px]">
                <BodyFigure view={view} injured={injuredSet} onRegion={toggleRegion} />
              </div>
              <p className="text-center text-[11px] text-muted-foreground">{dict.obTapBody}</p>
            </Card>

            <div className="mb-2">
              <span className="text-xs font-semibold text-muted-foreground">{dict.pInjuries} ({injuries.length})</span>
            </div>

            {injuries.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">{dict.obNoInjuries}</p>
            ) : (
              <div className="space-y-2">
                {injuries.map((inj) => (
                  <Card key={inj.region} className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{regionLabel(inj.region, dict)}</span>
                      <button onClick={() => toggleRegion(inj.region)} aria-label={ex.remove}
                        className="tz-press h-7 w-7 rounded-full bg-secondary/70 grid place-items-center text-destructive">
                        <IconClose width={14} height={14} />
                      </button>
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      {SEVERITIES.map((s) => (
                        <button key={s} onClick={() => setSeverity(inj.region, s)}
                          className={cx("flex-1 rounded-lg py-1.5 text-[11px] font-semibold",
                            inj.severity === s ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
                          {s === "mild" ? dict.obMild : s === "moderate" ? dict.obModerate : dict.obSevere}
                        </button>
                      ))}
                    </div>
                    {activeRegion === inj.region && (
                      <div className="mt-2 flex gap-2">
                        <TextInput value={injuryNote} onChange={(e) => setInjuryNote(e.target.value)}
                          placeholder={dict.obInjuryNotePh} maxLength={80} className="py-2 text-xs" />
                        <button onClick={() => addNote(inj.region)} aria-label={dict.save}
                          className="tz-press shrink-0 rounded-xl bg-accent text-accent-foreground px-3 grid place-items-center">
                          <IconCheck width={16} height={16} />
                        </button>
                      </div>
                    )}
                    {inj.note ? <p className="mt-1.5 text-[11px] text-muted-foreground">{inj.note}</p> : null}
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="tz-fade-up">
            <StepHead title={dict.obEquipTitle} text={dict.obEquipBody} />
            <div className="grid grid-cols-1 gap-3">
              <EquipCard active={equipment === "home"} onClick={() => setEquipment("home")}
                icon={<IconHome width={26} height={26} />} title={dict.obHome} text={dict.obHomeDesc} />
              <EquipCard active={equipment === "gym"} onClick={() => setEquipment("gym")}
                icon={<IconDumbbell width={26} height={26} />} title={dict.obGym} text={dict.obGymDesc} />
            </div>

            {equipment === "home" && (
              <Card className="mt-3 p-4">
                <p className="text-sm font-bold">{HOME_EQUIPMENT_TITLE[lang]}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground text-pretty">{HOME_EQUIPMENT_HINT[lang]}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {HOME_EQUIPMENT.map((item) => {
                    const on = homeItems.includes(item.id)
                    return (
                      <button key={item.id} aria-pressed={on}
                        onClick={() => setHomeItems((list) => on ? list.filter((i) => i !== item.id) : [...list, item.id])}
                        className={cx("tz-press rounded-full px-3.5 py-2 text-xs font-semibold",
                          on ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
                        {item.label[lang]}
                      </button>
                    )
                  })}
                </div>
              </Card>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="tz-fade-up space-y-4">
            <StepHead title={dict.obBioTitle} text={dict.obBioBody} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={dict.obWeight}>
                <TextInput inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} maxLength={5} />
              </Field>
              <Field label={loadStringsFor(lang).heightLabel}>
                <TextInput inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value.replace(/[^0-9]/g, ""))} maxLength={3} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={loadStringsFor(lang).ageLabel}>
                <TextInput inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ""))} maxLength={3} />
              </Field>
              <Field label={loadStringsFor(lang).sexLabel}>
                <Select value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
                  <option value="male">{loadStringsFor(lang).sexMale}</option>
                  <option value="female">{loadStringsFor(lang).sexFemale}</option>
                  <option value="unspecified">{loadStringsFor(lang).sexPrivate}</option>
                </Select>
              </Field>
            </div>
            <ShapePicker value={bodyShape} onChange={setBodyShape} lang={lang} />
            <Field label={dict.obLevel}>
              <Segmented value={level} onChange={(v) => setLevel(v as Level)} options={[
                { id: "beginner", label: dict.obBeginner },
                { id: "intermediate", label: dict.obIntermediate },
                { id: "advanced", label: dict.obAdvanced },
              ]} />
            </Field>
          </div>
        )}

        {step === 4 && (
          <div className="tz-fade-up space-y-4">
            <StepHead title={dict.obGoalTitle} text={dict.obGoalBody} />
            <div className="grid grid-cols-2 gap-3">
              {([
                ["strength", dict.obStrength],
                ["fat_loss", dict.obFatLoss],
                ["endurance", dict.obEndurance],
                ["general", dict.obGeneral],
              ] as Array<[Goal, string]>).map(([g, label]) => (
                <button key={g} onClick={() => setGoal(g)}
                  className={cx("tz-press rounded-2xl border p-4 text-left",
                    goal === g ? "border-border-gold bg-primary-soft/30" : "border-border bg-card")}>
                  <span className={cx("font-bold text-sm", goal === g && "text-primary")}>{label}</span>
                </button>
              ))}
            </div>
            <Field label={dict.obTargetDate}>
              <div className="relative">
                <TextInput type="date" value={targetDate} min={dayOffsetKey(7)} max={dayOffsetKey(730)}
                  onChange={(e) => setTargetDate(e.target.value)} className="pe-10" />
                <IconCalendar width={16} height={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              </div>
            </Field>
            {!isValidDayKey(targetDate) ? (
              <p className="text-xs font-semibold text-destructive">{ui.invalidDate}</p>
            ) : null}
            <Card gold className="p-4">
              <p className="text-xs font-semibold text-primary mb-2 flex items-center gap-1.5"><IconTarget width={14} height={14} /> {dict.obForecast}</p>
              <div className="space-y-2">
                {forecastMilestones(targetDate, goal, dict).map((m) => (
                  <div key={m.pct} className="flex items-center justify-between">
                    <span className="text-xs font-bold tz-nums text-accent">{m.pct}%</span>
                    <span className="text-[11px] text-muted-foreground tz-nums">{formatDate(m.date, lang)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground text-pretty">{ui.milestoneNote}</p>
            </Card>
          </div>
        )}
      </div>

      <footer className="px-5 py-4 border-t border-border/60 tz-safe-bottom flex items-center gap-3">
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
            <IconChevronLeft width={18} height={18} /> {dict.back}
          </Button>
        )}
        {step < 4 ? (
          <Button full onClick={() => setStep((s) => s + 1)}>
            {step === 0 ? dict.obGetStarted : dict.next} <IconChevronRight width={18} height={18} />
          </Button>
        ) : (
          <Button full onClick={finish} disabled={!isValidDayKey(targetDate)}>
            <IconSparkle width={18} height={18} /> {dict.obGenerate}
          </Button>
        )}
      </footer>
    </div>
  )
}

function StepHead({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-2xl font-black tracking-tight text-balance">{title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{text}</p>
    </div>
  )
}

function FeatureRow({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <Card className="p-3 flex items-start gap-3 text-left">
      <div className="h-9 w-9 shrink-0 rounded-xl bg-accent-soft/50 text-accent grid place-items-center">{icon}</div>
      <div>
        <p className="font-semibold text-sm">{title}</p>
        <p className="text-xs text-muted-foreground text-pretty">{text}</p>
      </div>
    </Card>
  )
}

function EquipCard({ active, onClick, icon, title, text }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string
}) {
  return (
    <button onClick={onClick}
      className={cx("tz-press rounded-2xl border p-5 flex items-center gap-4 text-left",
        active ? "border-border-gold bg-primary-soft/25" : "border-border bg-card")}>
      <div className={cx("h-14 w-14 shrink-0 rounded-2xl grid place-items-center",
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>{icon}</div>
      <div className="flex-1">
        <p className={cx("font-bold", active && "text-primary")}>{title}</p>
        <p className="text-xs text-muted-foreground text-pretty">{text}</p>
      </div>
      {active ? <Pill tone="primary"><IconCheck width={12} height={12} /></Pill> : null}
    </button>
  )
}
