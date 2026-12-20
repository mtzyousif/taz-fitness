"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import { exName, exercisesForMode, estimate1rm } from "@/lib/taz/data"
import { extrasFor } from "@/lib/taz/i18n"
import { MiniTrend } from "@/components/taz/ring"
import { Button, Card, Pill, Segmented, SectionTitle, TextInput, Select, cx } from "@/components/taz/ui"
import { IconSend, IconMic, IconCoach, IconTrend, IconSparkle, IconBolt, IconTarget } from "@/components/taz/icons"

type Tab = "chat" | "tools"

export function CoachScreen() {
  const { dict, lang } = useTaz()
  const ex = extrasFor(lang)
  const [tab, setTab] = useState<Tab>("chat")
  return (
    <div className="flex flex-col h-full">
      <header className="px-4 pt-3 pb-2">
        <h1 className="text-2xl font-black tracking-tight">{dict.cTitle}</h1>
        <p className="text-sm text-muted-foreground">{dict.cSubtitle}</p>
      </header>
      <div className="px-4 pb-3">
        <Segmented value={tab} onChange={(v) => setTab(v as Tab)}
          options={[{ id: "chat", label: dict.navCoach }, { id: "tools", label: ex.tools }]} />
      </div>
      {tab === "chat" ? <CoachChat /> : <OneRmTools />}
    </div>
  )
}

const SUGGESTIONS = ["cQuick1", "cQuick2", "cQuick3"] as const

function CoachChat() {
  const { dict, coach, sendCoach } = useTaz()
  const [text, setText] = useState("")
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
  }, [coach.length])

  const submit = () => {
    const t = text.trim()
    if (!t) return
    sendCoach(t)
    setText("")
  }
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      submit()
    }
  }
  const voice = () => sendCoach(dict.cQuick1)

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto tz-no-scrollbar px-4 pb-3 space-y-3">
        <div className="tz-msg-in flex gap-2.5">
          <CoachAvatar />
          <div className="rounded-2xl rounded-tl-sm bg-card border border-border/70 p-3 max-w-[80%]">
            <p className="text-sm leading-relaxed">{dict.cGreeting}</p>
          </div>
        </div>

        {coach.length === 0 && (
          <div className="grid grid-cols-1 gap-2 pt-1">
            {SUGGESTIONS.map((k) => (
              <button key={k} onClick={() => sendCoach(dict[k])}
                className="tz-press text-left rounded-xl border border-border-gold/40 bg-primary-soft/15 px-3.5 py-2.5 text-sm">
                <IconSparkle width={14} height={14} className="inline text-primary mr-1.5" />
                {dict[k]}
              </button>
            ))}
          </div>
        )}

        {coach.map((m) => (
          <div key={m.id} className={cx("tz-msg-in flex gap-2.5", m.role === "user" && "flex-row-reverse")}>
            {m.role === "coach" ? <CoachAvatar /> : null}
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
        <div className="flex items-center gap-2">
          <button onClick={voice} aria-label={dict.cVoice}
            className="tz-press h-11 w-11 shrink-0 rounded-full bg-accent-soft/50 text-accent grid place-items-center">
            <IconMic width={20} height={20} />
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            placeholder={dict.cPlaceholder}
            maxLength={400}
            className="flex-1 rounded-full bg-input border border-border/70 px-4 py-3 text-sm focus:outline-none focus:border-accent/70"
          />
          <button onClick={submit} disabled={!text.trim()} aria-label={dict.cSend}
            className="tz-press h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground grid place-items-center disabled:opacity-40">
            <IconSend width={20} height={20} />
          </button>
        </div>
      </div>
    </div>
  )
}

function CoachAvatar() {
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
