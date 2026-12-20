"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, exercisesForMode, estimate1rm, regionLabel, REGIONS,
  type RegionId, type Severity,
} from "@/lib/taz/data"
import { extrasFor } from "@/lib/taz/i18n"
import { uiFor } from "@/lib/taz/strings"
import { MiniTrend } from "@/components/taz/ring"
import { Button, Card, Pill, Segmented, SectionTitle, TextInput, Select, cx } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import {
  IconCoach, IconTrend, IconBolt, IconTarget, IconHeart, IconClose, IconCheck, IconSparkle,
} from "@/components/taz/icons"

type Tab = "assistant" | "tools"
const SEVERITIES: Severity[] = ["mild", "moderate", "severe"]

export function CoachScreen() {
  const { dict, lang } = useTaz()
  const ex = extrasFor(lang)
  const ui = uiFor(lang)
  const [tab, setTab] = useState<Tab>("assistant")
  return (
    <div className="flex flex-col h-full">
      <header className="px-4 pt-3 pb-2">
        <h1 className="text-2xl font-black tracking-tight">{ui.assistantTitle}</h1>
        <p className="text-sm text-muted-foreground text-pretty">{ui.assistantIntro}</p>
      </header>
      <div className="px-4 pb-3">
        <Segmented value={tab} onChange={(v) => setTab(v as Tab)}
          options={[{ id: "assistant", label: ui.assistantTitle }, { id: "tools", label: ex.tools }]} />
      </div>
      {tab === "assistant" ? <Assistant /> : <OneRmTools />}
    </div>
  )
}

/**
 * The assistant is a set of buttons, not a text box: every button maps to a real change in
 * the plan, and each reply says exactly what changed. There is no language model here, and
 * the screen says so.
 */
function Assistant() {
  const { dict, lang, assistant, adjustPlan, addInjury } = useTaz()
  const ui = uiFor(lang)
  const [painOpen, setPainOpen] = useState(false)
  const [region, setRegion] = useState<RegionId | null>(null)
  const [severity, setSeverity] = useState<Severity>("moderate")
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
  }, [assistant.length])

  const apply = (action: "easier" | "harder" | "cardio" | "reset") => adjustPlan(action)
  const confirmPain = () => {
    if (!region) return
    addInjury(region, severity)
    setPainOpen(false)
    setRegion(null)
    setSeverity("moderate")
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-3 space-y-3">
        {assistant.length === 0 && (
          <div className="tz-msg-in flex gap-2.5">
            <Avatar />
            <div className="rounded-2xl rounded-tl-sm bg-card border border-border/70 p-3 max-w-[80%]">
              <p className="text-sm leading-relaxed">{ui.noChanges}</p>
            </div>
          </div>
        )}

        {assistant.map((m) => (
          <div key={m.id} className={cx("tz-msg-in flex gap-2.5", m.role === "user" && "flex-row-reverse")}>
            {m.role === "coach" ? <Avatar /> : null}
            <div className={cx(
              "rounded-2xl p-3 max-w-[80%] text-sm leading-relaxed",
              m.role === "user" ? "rounded-tr-sm bg-accent text-accent-foreground" : "rounded-tl-sm bg-card border border-border/70",
            )}>
              {m.text}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-border/60 bg-background px-4 py-3 tz-safe-bottom">
        <div className="grid grid-cols-2 gap-2">
          <ActionBtn icon={<IconSparkle width={15} height={15} />} label={ui.easier} onClick={() => apply("easier")} />
          <ActionBtn icon={<IconBolt width={15} height={15} />} label={ui.harder} onClick={() => apply("harder")} />
          <ActionBtn icon={<IconTrend width={15} height={15} />} label={ui.moreCardio} onClick={() => apply("cardio")} />
          <ActionBtn icon={<IconHeart width={15} height={15} />} label={ui.painIn} onClick={() => setPainOpen(true)} />
        </div>
        <button onClick={() => apply("reset")}
          className="tz-press mt-2 w-full rounded-full bg-secondary/60 py-2.5 text-xs font-semibold text-muted-foreground">
          {ui.resetPlan}
        </button>
      </div>

      <Sheet open={painOpen} onClose={() => setPainOpen(false)} title={ui.painIn}>
        <div className="pt-2 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {REGIONS.map((r) => (
              <button key={r.id} onClick={() => setRegion(r.id)}
                className={cx("tz-press rounded-xl px-3 py-2.5 text-xs font-semibold",
                  region === r.id ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground")}>
                {regionLabel(r.id, dict)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {SEVERITIES.map((s) => (
              <button key={s} onClick={() => setSeverity(s)}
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

function Avatar() {
  return (
    <div className="h-9 w-9 shrink-0 rounded-full tz-hero-grad border border-border-gold/40 grid place-items-center text-primary">
      <IconCoach width={18} height={18} />
    </div>
  )
}

function OneRmTools() {
  const { dict, lang, profile, oneRm, addOneRm, pushToast } = useTaz()
  const pool = useMemo(() => exercisesForMode(profile.equipment), [profile.equipment])
  const [exId, setExId] = useState<string>(pool[0]?.id ?? "")
  const [weight, setWeight] = useState("40")
  const [reps, setReps] = useState("5")

  const estimate = () => {
    const w = parseFloat(weight) || 0
    const r = parseInt(reps, 10) || 0
    const val = addOneRm(exId, w, r)
    pushToast(`${dict.wYour1rm}: ${val} kg`, "success")
  }

  const series = useMemo(() => oneRm.filter((o) => o.exerciseId === exId).map((o) => o.value), [oneRm, exId])
  const preview = estimate1rm(parseFloat(weight) || 0, parseInt(reps, 10) || 0)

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
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{dict.wWeightLifted}</span>
            <TextInput inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} maxLength={5} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{dict.wRepsDone}</span>
            <TextInput inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value.replace(/[^0-9]/g, ""))} maxLength={2} />
          </label>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3 mb-4">
          <span className="text-xs text-muted-foreground">{dict.wYour1rm}</span>
          <span className="text-2xl font-black tz-nums tz-gold-text">{preview} <span className="text-sm">kg</span></span>
        </div>

        <Button full onClick={estimate}><IconBolt width={18} height={18} /> {dict.wEstimate}</Button>
      </Card>

      {series.length > 0 ? (
        <Card className="p-4">
          <SectionTitle action={<Pill tone="accent"><IconTrend width={12} height={12} /> {series[series.length - 1]} kg</Pill>}>{dict.wTrend}</SectionTitle>
          <MiniTrend values={series} />
        </Card>
      ) : (
        <p className="text-center text-xs text-muted-foreground py-4">{dict.wNoData}</p>
      )}
    </div>
  )
}
