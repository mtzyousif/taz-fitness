"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, formatDate, forecastMilestones, bodyViewFor, type Exercise,
} from "@/lib/taz/data"
import { extrasFor } from "@/lib/taz/i18n"
import { GoalsCard } from "@/components/taz/goals-card"
import { uiFor } from "@/lib/taz/strings"
import { Ring } from "@/components/taz/ring"
import { BodyFigure } from "@/components/taz/body-figure"
import { ExerciseViewer } from "@/components/taz/exercise-viewer"
import { Card, Pill, SectionTitle, cx } from "@/components/taz/ui"
import {
  IconFlame, IconBolt, IconTarget, IconCheckCircle, IconChevronRight, IconTrophy, IconCoach,
} from "@/components/taz/icons"

export function HomeScreen({ onTab }: { onTab: (t: string) => void }) {
  const { dict, lang, profile, progress, streak, planToday, isCompletedToday, setsFor, repsFor, unitFor, isFinisher, energyToday } = useTaz()
  const ex = extrasFor(lang)
  const ui = uiFor(lang)
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [open, setOpen] = useState(false)

  const today = planToday.exercises
  const completedCount = today.filter((e) => isCompletedToday(e.id)).length
  const pct = today.length > 0 ? completedCount / today.length : 0
  const milestones = useMemo(
    () => forecastMilestones(profile.targetDate, profile.goal, dict),
    [profile.targetDate, profile.goal, dict],
  )

  const openEx = (e: Exercise) => { setSelected(e); setOpen(true) }

  return (
    <div className="px-4 pb-28 pt-3">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{dict.hiGreeting}</p>
          <h1 className="text-2xl font-black tracking-tight tz-gold-text">{dict.appName}</h1>
        </div>
        <Pill tone="warning"><IconFlame width={13} height={13} /> {streak} {dict.hDays}</Pill>
      </header>

      <Card gold className="tz-hero-grad p-5 mb-4">
        <div className="flex items-center gap-5">
          <Ring pct={pct} size={132} stroke={13}>
            <div className="text-center">
              <p className="text-2xl font-black tz-nums leading-none">{completedCount}/{today.length}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{ui.doneToday}</p>
            </div>
          </Ring>
          <div className="flex-1 space-y-3">
            <StatMini icon={<IconFlame width={16} height={16} />} label={dict.hStreak} value={`${streak}`} tone="warning" />
            <StatMini icon={<IconBolt width={16} height={16} />} label={ui.energyEstimate} value={`≈${energyToday}`} tone="accent" />
            <StatMini icon={<IconCheckCircle width={16} height={16} />} label={dict.hTotalReps} value={`${progress.totalReps}`} tone="success" />
          </div>
        </div>
      </Card>

      <GoalsCard />

      <section className="mb-5">
        <SectionTitle action={
          <button onClick={() => onTab("workouts")} className="tz-press text-xs font-semibold text-accent inline-flex items-center gap-1">
            {ex.viewAll} <IconChevronRight width={14} height={14} />
          </button>
        }>{dict.hTodayPlan}</SectionTitle>

        {today.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-sm text-muted-foreground">{dict.hRestDay}</p>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {today.map((e) => {
              const isDone = isCompletedToday(e.id)
              return (
                <button key={e.id} onClick={() => openEx(e)} className="tz-press w-full text-left">
                  <Card className={cx("p-3 flex items-center gap-3", isDone && "opacity-70")}>
                    <div className="h-14 w-14 shrink-0 rounded-xl tz-hero-grad grid place-items-center overflow-hidden">
                      <div className="h-full max-w-9 py-1"><BodyFigure view={bodyViewFor(e)} heat={e.heat} muscles={e.muscles} variant="thumb" bodyShape={profile.bodyShape} /></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm tz-clamp-1">
                        {isFinisher(e) && <span className="text-accent">{ui.finisher} · </span>}
                        {exName(e, lang)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {setsFor(e)} {dict.wSets} · {repsFor(e)} {unitFor(e) === "seconds" ? "s" : dict.wReps}
                      </p>
                    </div>
                    {isDone
                      ? <IconCheckCircle width={22} height={22} className="text-success shrink-0" />
                      : <IconChevronRight width={20} height={20} className="text-muted-foreground shrink-0" />}
                  </Card>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <QuickLink icon={<IconTrophy width={20} height={20} />} label={dict.cmTitle} onClick={() => onTab("community")} />
        <QuickLink icon={<IconCoach width={20} height={20} />} label={ui.assistantTitle} onClick={() => onTab("coach")} />
      </div>

      <section className="mb-2">
        <SectionTitle>{dict.hMilestones}</SectionTitle>
        <Card gold className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <IconTarget width={16} height={16} className="text-primary" />
            <span className="text-sm font-semibold">{dict.obTargetDate}: {formatDate(profile.targetDate, lang)}</span>
          </div>
          <div className="space-y-2.5">
            {milestones.map((m) => (
              <div key={m.pct} className="flex items-center justify-between">
                <span className="text-xs font-bold tz-nums text-accent">{m.pct}%</span>
                <span className="text-[11px] text-muted-foreground tz-nums">{formatDate(m.date, lang)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground text-pretty">{ui.milestoneNote}</p>
        </Card>
      </section>

      <ExerciseViewer exercise={selected} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}

function StatMini({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "warning" | "success" | "accent" }) {
  const toneClass = tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-accent"
  return (
    <div className="flex items-center gap-2.5">
      <div className={cx("h-8 w-8 rounded-lg bg-secondary/70 grid place-items-center", toneClass)}>{icon}</div>
      <div className="min-w-0">
        <p className="text-lg font-black leading-none tz-nums">{value}</p>
        <p className="text-[10px] text-muted-foreground tz-clamp-1">{label}</p>
      </div>
    </div>
  )
}

function QuickLink({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tz-press">
      <Card className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-accent-soft/50 text-accent grid place-items-center">{icon}</div>
        <span className="font-semibold text-sm">{label}</span>
      </Card>
    </button>
  )
}
