"use client"

import React, { useMemo } from "react"
import { useTaz } from "@/contexts/taz-context"
import { goalLine, localDayKey, minutesBasis, rollupForDay, DEFAULT_GOAL } from "@/lib/taz/goals"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { Card, Pill } from "@/components/taz/ui"
import { IconBolt, IconCheck } from "@/components/taz/icons"

/**
 * Today's goals, with their arithmetic underneath. Two numbers, one of them an estimate, and
 * the app says which is which and what it was computed from - the same rule as the load card.
 */
export function GoalsCard() {
  const { lang, progress, profile, program } = useTaz()
  const ls = loadStringsFor(lang)
  // The default energy goal is the nutrition target the plan already computed, so the two
  // numbers on the home screen cannot disagree. Minutes have no such source: 30 is the app's
  // own default and the card says so.
  const goal = profile.goals ?? { kcal: program?.nutrition.kcal ?? DEFAULT_GOAL.kcal, minutes: DEFAULT_GOAL.minutes }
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
        unit="kcal"
      />
      <div className="h-2" />
      <GoalRow
        icon={<IconCheck width={13} height={13} className="text-accent" />}
        label={ls.goalsMinutes}
        line={mins}
        unit="min"
        estimate
      />

      <p className="mt-3 text-[11px] text-muted-foreground text-pretty">
        {ls.goalsEstimate} {minutesBasis(rollup)}.
      </p>
      {isDefault ? (
        <p className="mt-1 text-[11px] text-muted-foreground text-pretty">{ls.goalsDefault}</p>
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
        <span className="tz-nums font-semibold" dir="ltr">
          {line.done} / {line.goal} {unit}
          {line.met ? <span className="ms-1 text-accent">{ls.goalsMet}</span> : null}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-secondary/70 overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(line.pct * 100)}%` }} />
      </div>
    </div>
  )
}
