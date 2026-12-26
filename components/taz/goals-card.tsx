"use client"

import React, { useMemo } from "react"
import { useTaz } from "@/contexts/taz-context"
import { goalLine, localDayKey, minutesBasis, plannedSessionEnergy, rollupForDay, DEFAULT_GOAL } from "@/lib/taz/goals"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { Card, Pill } from "@/components/taz/ui"
import { IconBolt, IconCheck } from "@/components/taz/icons"

/**
 * Today's goals, with their arithmetic underneath. Two numbers, one of them an estimate, and
 * the app says which is which and what it was computed from - the same rule as the load card.
 */
export function GoalsCard() {
  const { lang, progress, profile, planToday, setsFor, repsFor, unitFor } = useTaz()
  const ls = loadStringsFor(lang)
  // The default energy goal is the session the plan asked for today, computed with the same
  // per-exercise estimate the app uses when a set is logged. Not the nutrition target: food
  // energy and exercise energy are different quantities that share a word.
  const planned = useMemo(() => {
    const items = planToday.exercises.map((e) => ({
      met: e.met,
      unit: unitFor(e),
      sets: setsFor(e),
      reps: repsFor(e),
    }))
    return plannedSessionEnergy(items, profile.weight)
  }, [planToday, setsFor, repsFor, unitFor, profile.weight])
  const goal = profile.goals ?? {
    kcal: Math.max(50, planned || DEFAULT_GOAL.kcal),
    minutes: DEFAULT_GOAL.minutes,
  }
  const rollup = useMemo(() => rollupForDay(progress, localDayKey(Date.now())), [progress])
  const kcal = goalLine(rollup.kcal, goal.kcal)
  const mins = goalLine(rollup.minutes, goal.minutes)
  const isDefault = !profile.goals

  return (
    <Card className="p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-bold text-sm">{ls.goalsTitle}</p>
        {isDefault ? <Pill tone="neutral">{ls.goalsDefault.split(".")[0]}</Pill> : null}
      </div>

      <GoalRow
        icon={<IconBolt width={13} height={13} className="text-primary" />}
        label={ls.goalsKcal}
        line={kcal}
        unit={ls.unitKcal}
      />
      <div className="h-2" />
      <GoalRow
        icon={<IconCheck width={13} height={13} className="text-accent" />}
        label={ls.goalsMinutes}
        line={mins}
        unit={ls.unitMinutes}
        estimate
      />

      <p className="mt-3 text-[11px] text-muted-foreground text-pretty">
        {ls.goalsEstimate} {minutesBasis(rollup, lang)}.
      </p>
      {isDefault ? (
        <>
          <p className="mt-1 text-[11px] text-muted-foreground text-pretty">{ls.goalsPlanned}</p>
          <p className="mt-1 text-[11px] text-muted-foreground text-pretty">{ls.goalsDefault}</p>
        </>
      ) : null}
    </Card>
  )
}

function GoalRow({
  icon, label, line, unit, estimate,
}: {
  icon: React.ReactNode
  label: string
  line: { done: number; goal: number; pct: number; met: boolean }
  unit: string
  estimate?: boolean
}) {
  const { lang } = useTaz()
  const ls = loadStringsFor(lang)
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          {icon} {label}
          {estimate ? <span className="text-[10px] opacity-70">≈</span> : null}
        </span>
        <span className="font-semibold">
          {/* the pair of numbers stays LTR; the unit is a word and belongs to the sentence */}
          <span className="tz-nums" dir="ltr">{line.done} / {line.goal}</span>{" "}
          <span className="text-muted-foreground">{unit}</span>
          {line.met ? <span className="ms-1 text-accent">{ls.goalsMet}</span> : null}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-secondary/70 overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(line.pct * 100)}%` }} />
      </div>
    </div>
  )
}
