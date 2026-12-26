"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import { exName, loadInputFrom, weeksTraining } from "@/lib/taz/data"
import { exercisesForProfile } from "@/lib/coach/engine"
import { equipmentFor } from "@/lib/coach/progression"
import { personalizedNumberAllowed } from "@/lib/coach/starting-load"
import { extrasFor } from "@/lib/taz/i18n"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { can } from "@/lib/taz/entitlements"
import { BmiCard } from "@/components/taz/bmi-card"
import { StartingCard } from "@/components/taz/starting-card"
import { formatLoad, prescribeLoad, type LoadResult, type Sex } from "@/lib/taz/load"
import { MiniTrend } from "@/components/taz/ring"
import { Button, Card, Field, Pill, Segmented, SectionTitle, Select, TextInput, cx } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import { IconBolt, IconTarget, IconTrend, IconShield } from "@/components/taz/icons"

/* ------------------------------ the load card ------------------------------ */

/**
 * The load tool: what to lift on one exercise, where the number came from, and the one field
 * that replaces the estimate with the user's own number. The card never shows a load it
 * cannot defend, and every state it can be in has its own copy: a referral, a missing body
 * fact, a movement with no published table, a provisional number, and a calibrated one.
 */
export function LoadTool() {
  const { lang, profile, oneRm, knowledge, setsFor, repsFor } = useTaz()
  const ls = loadStringsFor(lang)
  const ex = extrasFor(lang)
  const pool = useMemo(() => exercisesForProfile(profile, knowledge), [profile, knowledge])
  const [exId, setExId] = useState<string>(pool[0]?.id ?? "")
  const [setupOpen, setSetupOpen] = useState(false)

  const calibrated = useMemo(() => {
    const rows = oneRm.filter((o) => o.exerciseId === exId)
    return rows.length ? rows[rows.length - 1].value : undefined
  }, [oneRm, exId])

  const result: LoadResult = useMemo(
    () => prescribeLoad(exId, { ...loadInputFrom(profile, weeksTraining(profile)), calibratedOneRm: calibrated }),
    [exId, profile, calibrated],
  )

  const series = useMemo(
    () => oneRm.filter((o) => o.exerciseId === exId).map((o) => o.value),
    [oneRm, exId],
  )

  // A number is shown only when it is the person's own measured set AND the movement's equipment
  // is actually available. Everything else - including the load model's population estimate -
  // gets the same calibration the exercise screen shows, because a provisional estimate is still
  // read as "what to lift".
  const selected = pool.find((e) => e.id === exId)
  const row = useMemo(() => knowledge.exercises.find((k) => k.id === exId), [knowledge, exId])
  const equipmentOwned = useMemo(() => {
    if (!row) return false
    const kit = equipmentFor(profile.equipment, profile.equipmentItems ?? [])
    return row.needs.every((n) => n === "bodyweight" || kit.includes(n))
  }, [row, profile])
  const planSets = selected ? setsFor(selected) : undefined
  const planReps = selected ? repsFor(selected) : undefined

  // The screen asks the layer one question and does not know what a subscription is. The gates
  // are live while every profile resolves to entitled, so this branch is the seam, not a wall.
  if (!can(profile, "load_calculator")) {
    return (
      <div className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-28">
        <Card gold className="p-4 mb-4">
          <p className="font-bold text-sm mb-1">{ls.notIncluded}</p>
          <p className="text-xs text-muted-foreground text-pretty">{ls.notIncludedBody}</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-28">
      <BmiCard />
      <Card gold className="p-4 mb-4">
        <div className="flex items-center gap-2 mb-1">
          <IconBolt width={16} height={16} className="text-primary" />
          <span className="font-bold text-sm">{ls.title}</span>
        </div>
        <p className="text-xs text-muted-foreground mb-4">{ls.subtitle}</p>

        <label className="block mb-4">
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{ex.exercise}</span>
          <Select value={exId} onChange={(e) => setExId(e.target.value)}>
            {pool.map((e) => <option key={e.id} value={e.id}>{exName(e, lang)}</option>)}
          </Select>
        </label>

        <LoadBody
          result={result}
          onSetup={() => setSetupOpen(true)}
          exId={exId}
          unit={selected?.unit ?? "reps"}
          owned={equipmentOwned}
          planSets={planSets}
          planReps={planReps}
        />
      </Card>

      {(result.kind === "load" || result.kind === "start_light") && <CalibrateCard exerciseId={exId} />}

      {series.length > 0 ? (
        <Card className="p-4">
          <SectionTitle action={<Pill tone="accent"><IconTrend width={12} height={12} /> <span dir="ltr" className="tz-nums">{series[series.length - 1]}</span> {ls.unitKg}</Pill>}>
            {ls.historyTitle}
          </SectionTitle>
          <MiniTrend values={series} />
          <p className="mt-3 text-[11px] text-muted-foreground">{ls.oneRmNote}</p>
        </Card>
      ) : (
        <p className="text-center text-xs text-muted-foreground py-4">{ls.noHistory}</p>
      )}

      <LoadSetupSheet open={setupOpen} onClose={() => setSetupOpen(false)} />
    </div>
  )
}

function LoadBody({ result, onSetup, exId, unit, owned, planSets, planReps }: {
  result: LoadResult; onSetup: () => void; exId: string; unit: "reps" | "seconds"
  owned: boolean; planSets?: number; planReps?: number
}) {
  const { lang } = useTaz()
  const ls = loadStringsFor(lang)

  if (result.kind === "refer") {
    return (
      <div className="rounded-xl border border-primary/50 bg-primary-soft/20 p-4">
        <p className="font-bold text-sm mb-1">{ls.referTitle}</p>
        <p className="text-xs text-muted-foreground text-pretty">{ls.referBody}</p>
      </div>
    )
  }

  if (result.kind === "missing_body") {
    return (
      <div className="rounded-xl bg-secondary/50 p-4">
        <p className="text-xs text-muted-foreground text-pretty mb-3">{ls.needBody}</p>
        <Button full onClick={onSetup}>{ls.needBodyCta}</Button>
      </div>
    )
  }

  if (result.kind === "start_light") {
    // The same card the exercise screen shows, from the same module: a calibration on the
    // equipment in front of the person, not a "start light" line that says nothing.
    return (
      <div className="rounded-xl bg-secondary/50 p-4">
        <p className="font-bold text-sm mb-1">{ls.startLightTitle}</p>
        <StartingCard exerciseId={exId} unit={unit} planReps={planReps} />
      </div>
    )
  }

  if (result.kind === "load" && !personalizedNumberAllowed(result.basis, owned)) {
    // The load model can size a population estimate, and it can size the person's own measured
    // set. Only the second is theirs. The estimate is not printed as a weight anywhere.
    return (
      <div className="rounded-xl bg-secondary/50 p-4">
        <p className="font-bold text-sm mb-1">{ls.startLightTitle}</p>
        <p className="text-xs text-muted-foreground text-pretty mb-1">{ls.estimateNotYours}</p>
        <StartingCard exerciseId={exId} unit={unit} planReps={planReps} />
      </div>
    )
  }

  if (result.kind === "bodyweight") {
    return (
      <div className="rounded-xl bg-secondary/50 p-4">
        <p className="text-sm font-bold"><span dir="ltr" className="inline-block tz-nums">{result.reps[0]}–{result.reps[1]}</span> {ls.repsDone.toLowerCase()}</p>
        <p className="text-xs text-muted-foreground">{ls.sentenceStartLight}</p>
      </div>
    )
  }

  const sentence =
    result.sentence === "first_session" ? ls.sentenceFirstSession
    : result.sentence === "first_session_trained" ? ls.sentenceFirstSessionTrained
    : result.sentence === "older_beginner" ? ls.sentenceOlderBeginner
    : result.sentence === "working_trained" ? ls.sentenceWorkingTrained
    : result.sentence === "capped_health" ? ls.sentenceCapped
    : ls.sentenceWorkingBeginner

  const noteText: Record<string, string> = {
    cardiac_cap: ls.noteCardiac,
    pregnancy: ls.notePregnancy,
    pain_rule: ls.notePain,
    diabetes: ls.noteDiabetes,
    bp_controlled: ls.noteBp,
    unscreened: ls.noteUnscreened,
    bmi_downgrade: ls.noteBmi,
    ceiling_applied: ls.noteCeiling,
    below_bar: ls.noteBelowBar,
    machine_stack: ls.noteMachine,
    dumbbell_pair: ls.noteDumbbell,
  }

  // The implement notes are carried by the two tiles above, so they are not repeated below.
  const visibleNotes = result.notes.filter((n) => n !== "dumbbell_pair" && n !== "machine_stack")

  return (
    <>
      <div className="rounded-xl bg-secondary/60 px-4 py-4 mb-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {result.provisional ? ls.firstSet : ls.workingFor}
          </span>
          <Pill tone={result.provisional ? "neutral" : "accent"}>
            {result.provisional ? ls.provisional : ls.yourNumber}
          </Pill>
        </div>
        <p className="mt-1 text-3xl font-black tz-nums tz-gold-text">
          <span className="inline-block"><span dir="ltr" className="tz-nums">{formatLoad(result.kg)}</span> <span className="text-base">{ls.unitKg}</span></span>
          {result.perHand ? <span className="ms-2 text-xs font-semibold text-muted-foreground">{ls.eachHand}</span> : null}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          <span dir="ltr" className="inline-block tz-nums">{result.reps[0]}–{result.reps[1]}</span> {ls.repsTarget}
        </p>
        {planSets !== undefined && planReps !== undefined && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {ls.planTarget}: <span dir="ltr" className="inline-block tz-nums">{planSets} × {planReps}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xl bg-background/40 border border-border/50 p-3">
          <p className="text-[10px] text-muted-foreground mb-1">
            {result.implement === "barbell" ? ls.plates : result.implement === "dumbbell" ? ls.pairLabel : ls.stackNumber}
          </p>
          <p className="text-xs font-bold tz-nums" dir="ltr">
            {result.implement === "barbell"
              ? (result.plates && result.plates.length ? `${result.plates.join(" + ")} ${ls.unitKg}` : ls.bareBar)
              : result.implement === "dumbbell"
                ? `${formatLoad(result.kg * 2)} ${ls.unitKg}`
                : `${formatLoad(result.kg)} ${ls.unitKg}`}
          </p>
        </div>
        <div className="rounded-xl bg-background/40 border border-border/50 p-3">
          <p className="text-[10px] text-muted-foreground mb-1">
            {result.implement === "dumbbell" ? ls.nextDumbbell : ls.oneRmLabel}
          </p>
          <p className="text-xs font-bold tz-nums" dir="ltr">
            {result.implement === "dumbbell"
              ? `${formatLoad(result.rackNext ?? result.kg + result.step)} ${ls.unitKg} ${ls.eachHand}`
              : `${result.oneRm} ${ls.unitKg}`}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground text-pretty mb-2">{sentence}</p>
      {result.provisional && result.nextKg !== undefined && result.nextKg > result.kg ? (
        <p className="text-xs text-muted-foreground mb-2">
          {ls.nextLine} <span dir="ltr" className="font-bold tz-nums text-foreground inline-block">{formatLoad(result.nextKg)} {ls.unitKg}</span>
        </p>
      ) : null}


      <details className="mt-3 rounded-xl bg-background/40 border border-border/50 p-3">
        <summary className="cursor-pointer text-[11px] font-semibold">{ls.chainTitle}</summary>
        <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground tz-nums">
          <li dir="ltr">
            {result.chain.bodyweight} {ls.unitKg} × {result.chain.ratio} × {result.chain.ageFactor} ={" "}
            <span className="font-semibold text-foreground">{result.chain.prior} {ls.unitKg}</span> {ls.chainMax} ({result.chain.tier})
          </li>
          {result.chain.calibratedOneRm !== undefined ? (
            <li dir="ltr">
              {ls.chainCalibrated}: {result.chain.calibratedOneRm} {ls.unitKg} × {result.chain.band} ={" "}
              <span className="font-semibold text-foreground">{result.chain.roundedKg} {ls.unitKg}</span>
            </li>
          ) : (
            <>
              <li dir="ltr">
                {ls.chainOpening}: {result.chain.openingFraction} × {result.chain.prior} = {result.chain.openingKg} {ls.unitKg}
              </li>
              <li dir="ltr">
                {ls.chainWorking}: {result.chain.band} × {result.chain.prior} = {result.chain.workingFromPriorKg} {ls.unitKg}
              </li>
              <li dir="ltr">
                × {result.chain.implementFactor} {ls.chainFactor} = {result.chain.roundedKg} {ls.unitKg}
              </li>
            </>
          )}
          {result.perHand ? (
            <li dir="ltr">
              {ls.chainFactor}: {result.chain.roundedKg} {ls.unitKg} ÷ 2 = {result.exactKg} {ls.unitKg} {ls.eachHand}
            </li>
          ) : null}
          <li dir="ltr">
            {ls.chainRounded}: {result.chain.step} {ls.unitKg} ={" "}
            <span className="font-semibold text-foreground">{formatLoad(result.kg)} {ls.unitKg}</span>
          </li>
        </ul>
      </details>

      {visibleNotes.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {visibleNotes.map((n) => (
            <li key={n} className="text-[11px] text-muted-foreground flex gap-1.5">
              <IconShield width={12} height={12} className="mt-0.5 shrink-0 text-primary/70" />
              <span>{noteText[n] ?? ""}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}

/* ------------------------------ calibration ------------------------------ */

function CalibrateCard({ exerciseId }: { exerciseId: string }) {
  const { lang, dict, oneRm, addOneRm, pushToast } = useTaz()
  const ls = loadStringsFor(lang)
  const [weight, setWeight] = useState("")
  const [reps, setReps] = useState("")
  const [bad, setBad] = useState(false)

  const last = useMemo(() => {
    const rows = oneRm.filter((o) => o.exerciseId === exerciseId)
    return rows.length ? rows[rows.length - 1].value : undefined
  }, [oneRm, exerciseId])

  const save = () => {
    const w = parseFloat(weight)
    const r = parseInt(reps, 10)
    if (!isFinite(w) || w <= 0 || !isFinite(r) || r < 3 || r > 8) {
      setBad(true)
      return
    }
    setBad(false)
    const value = addOneRm(exerciseId, w, r)
    setWeight("")
    setReps("")
    pushToast(`${ls.oneRmLabel}: ${value} kg`, "success")
  }

  return (
    <Card className="p-4 mb-4">
      <div className="flex items-center gap-2 mb-1">
        <IconTarget width={16} height={16} className="text-primary" />
        <span className="font-bold text-sm">{ls.calibrateTitle}</span>
      </div>
      <p className="text-xs text-muted-foreground mb-2">{ls.calibrateBody}</p>
      <p className="text-[11px] text-muted-foreground mb-3">{ls.rampHint}</p>
      {last !== undefined ? (
        <p className="text-xs mb-3">
          <span className="text-muted-foreground">{ls.oneRmLabel}: </span>
          <span dir="ltr" className="font-bold tz-nums inline-block">{last} kg</span>
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <Field label={ls.weightLifted}>
          <TextInput inputMode="decimal" value={weight} placeholder={ls.unitKg}
            onChange={(e) => { setWeight(e.target.value.replace(/[^0-9.]/g, "")); setBad(false) }} maxLength={5} />
        </Field>
        <Field label={ls.repsDone}>
          <TextInput inputMode="numeric" value={reps} placeholder="3–8"
            onChange={(e) => { setReps(e.target.value.replace(/[^0-9]/g, "")); setBad(false) }} maxLength={2} />
        </Field>
      </div>
      {bad ? <p className={cx("text-xs mb-3 text-primary")}>{ls.calibrateInvalid}</p> : null}
      <Button full onClick={save}><IconBolt width={18} height={18} /> {ls.calibrate}</Button>
      <span className="sr-only">{dict.wYour1rm}</span>
    </Card>
  )
}

/* ------------------------------ setup sheet ------------------------------ */

const YES_NO = ["yes", "no", "unsure", "declined"] as const

/**
 * Age, sex, height, then the six screening questions. Each question states why it is being
 * asked, and every one can be left alone: an unanswered question produces the cautious
 * prescription and a note, never a locked screen.
 */
export function LoadSetupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, profile, updateProfile } = useTaz()
  const ls = loadStringsFor(lang)

  const [age, setAge] = useState(profile.body?.age ? String(profile.body.age) : "")
  const [sex, setSex] = useState<Sex>(profile.body?.sex ?? "unspecified")
  const [height, setHeight] = useState(profile.body?.heightCm ? String(profile.body.heightCm) : "")
  const [symptoms, setSymptoms] = useState<string>(profile.screening?.symptoms ?? "")
  const [heart, setHeart] = useState<string>(profile.screening?.heart ?? "")
  const [bp, setBp] = useState<string>(profile.screening?.bp ?? "")
  const [diabetes, setDiabetes] = useState<string>(profile.screening?.diabetes ?? "")
  const [pregnancy, setPregnancy] = useState<string>(profile.screening?.pregnancy ?? "")
  const [joint, setJoint] = useState<string>(profile.screening?.jointPain ?? "")
  const [restriction, setRestriction] = useState<string>(profile.screening?.restriction ?? "")
  const [ceiling, setCeiling] = useState(profile.screening?.ceilingKg ? String(profile.screening.ceilingKg) : "")

  const save = () => {
    const a = parseInt(age, 10)
    const h = parseInt(height, 10)
    const c = parseFloat(ceiling)
    updateProfile({
      body: {
        age: isFinite(a) && a > 0 ? a : undefined,
        sex,
        heightCm: isFinite(h) && h > 0 ? h : undefined,
      },
      screening: {
        symptoms: symptoms ? (symptoms as "yes") : undefined,
        heart: heart ? (heart as "yes") : undefined,
        bp: bp ? (bp as "normal") : undefined,
        diabetes: diabetes ? (diabetes as "none") : undefined,
        pregnancy: pregnancy ? (pregnancy as "na") : undefined,
        jointPain: joint ? (joint as "yes") : undefined,
        restriction: restriction ? (restriction as "none") : undefined,
        ceilingKg: restriction === "ceiling" && isFinite(c) && c > 0 ? c : undefined,
      },
    })
    onClose()
  }

  const ynOptions = [
    { id: "yes", label: ls.yes },
    { id: "no", label: ls.no },
    { id: "unsure", label: ls.notSure },
    { id: "declined", label: ls.preferNot },
  ]

  return (
    <Sheet open={open} onClose={onClose} title={ls.setupTitle}>
      <p className="text-xs text-muted-foreground mb-4 text-pretty">{ls.setupBody}</p>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <Field label={ls.ageLabel}>
          <TextInput inputMode="numeric" value={age} placeholder="30"
            onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ""))} maxLength={3} />
        </Field>
        <Field label={ls.heightLabel}>
          <TextInput inputMode="numeric" value={height} placeholder="175"
            onChange={(e) => setHeight(e.target.value.replace(/[^0-9]/g, ""))} maxLength={3} />
        </Field>
      </div>
      <div className="mb-5">
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{ls.sexLabel}</p>
        <Segmented value={sex} onChange={(v) => setSex(v as Sex)} options={[
          { id: "male", label: ls.sexMale },
          { id: "female", label: ls.sexFemale },
          { id: "unspecified", label: ls.sexPrivate },
        ]} />
      </div>

      <div className="mb-2">
        <p className="font-bold text-sm">{ls.screenTitle}</p>
        <p className="text-xs text-muted-foreground text-pretty mt-1">{ls.screenBody}</p>
      </div>

      <Question label={ls.qSymptoms} why={ls.whySymptoms}>
        <Segmented value={symptoms} onChange={setSymptoms} options={ynOptions} />
      </Question>

      <Question label={ls.qBp} why={ls.whyBp}>
        <Segmented value={bp} onChange={setBp} options={[
          { id: "normal", label: ls.bpNormal },
          { id: "high", label: ls.bpHigh },
          { id: "very_high", label: ls.bpVeryHigh },
          { id: "unknown", label: ls.bpUnknown },
        ]} />
      </Question>

      <Question label={ls.qDiabetes} why={ls.whyDiabetes}>
        <Segmented value={diabetes} onChange={setDiabetes} options={[
          { id: "none", label: ls.dNone },
          { id: "type2", label: ls.dType2 },
          { id: "type1", label: ls.dType1 },
        ]} />
      </Question>

      <Question label={ls.qPregnancy} why={ls.whyPregnancy}>
        <Segmented value={pregnancy} onChange={setPregnancy} options={[
          { id: "na", label: ls.pNo },
          { id: "pregnant", label: ls.pPregnant },
          { id: "postpartum", label: ls.pPostpartum },
        ]} />
      </Question>

      <Question label={ls.qJoint} why={ls.whyJoint}>
        <Segmented value={joint} onChange={setJoint} options={ynOptions} />
      </Question>

      <Question label={ls.qRestriction} why={ls.whyRestriction}>
        <Segmented value={restriction} onChange={setRestriction} options={[
          { id: "none", label: ls.rNone },
          { id: "ceiling", label: ls.rCeiling },
          { id: "avoid", label: ls.rAvoid },
        ]} />
        {restriction === "ceiling" ? (
          <div className="mt-3">
            <Field label={ls.ceilingLabel}>
              <TextInput inputMode="decimal" value={ceiling}
                onChange={(e) => setCeiling(e.target.value.replace(/[^0-9.]/g, ""))} maxLength={5} />
            </Field>
          </div>
        ) : null}
      </Question>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onClose}>{ls.screenSkip}</Button>
        <Button onClick={save}>{ls.save}</Button>
      </div>
    </Sheet>
  )
}

function Question({ label, why, children }: { label: string; why: string; children: React.ReactNode }) {
  const { lang } = useTaz()
  const ls = loadStringsFor(lang)
  return (
    <div className="border-t border-border/60 py-3">
      <p className="text-xs font-semibold mb-1 text-pretty">{label}</p>
      <p className="text-[11px] text-muted-foreground mb-2 text-pretty">
        <span className="font-semibold">{ls.why}</span> {why}
      </p>
      {children}
    </div>
  )
}
