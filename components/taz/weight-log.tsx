"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import { DEFAULT_ANSWERS, nutritionPlan } from "@/lib/coach/engine"
import { latestWeight, todayKey, weightIsAssumed } from "@/lib/taz/data"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { Button, Card, Field, TextInput } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import { IconTrend } from "@/components/taz/icons"

/**
 * The weight log. Entries are the record; profile.weight is derived from the latest one, so
 * the plan, the nutrition numbers and the load model all read a single figure.
 *
 * Two behaviours matter more than the form:
 *  - a new entry that moves a prescription asks first, and keeping the current plan keeps the
 *    entry, because the record and the plan are different things;
 *  - a user who has never logged a weight is told which number the calories assume, rather
 *    than being handed a default dressed up as their own.
 */
export function WeightSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, profile, knowledge, addWeight, dict } = useTaz()
  const ls = loadStringsFor(lang)
  const [value, setValue] = useState("")
  const [pending, setPending] = useState<{ kg: number; from: number; to: number } | null>(null)

  const latest = latestWeight(profile)
  const assumed = weightIsAssumed(profile)
  const answers = profile.answers ?? DEFAULT_ANSWERS
  const currentKcal = useMemo(
    () => nutritionPlan(answers, profile, knowledge).kcal,
    [answers, profile, knowledge],
  )
  const entries = useMemo(() => [...(profile.weights ?? [])].reverse().slice(0, 8), [profile.weights])

  const log = () => {
    const kg = parseFloat(value)
    if (!isFinite(kg) || kg < 25 || kg > 350) return
    const nextKcal = nutritionPlan(answers, { ...profile, weight: kg }, knowledge).kcal
    if (nextKcal !== currentKcal) {
      // The plan moves. Ask before it moves, and keep the entry either way.
      setPending({ kg, from: currentKcal, to: nextKcal })
      return
    }
    addWeight(kg, true)
    setValue("")
  }

  const decide = (apply: boolean) => {
    if (!pending) return
    addWeight(pending.kg, apply)
    setPending(null)
    setValue("")
  }

  return (
    <Sheet open={open} onClose={onClose} title={ls.weightTitle}>
      <p className="text-xs text-muted-foreground mb-4 text-pretty">{ls.weightBody}</p>

      {assumed && !pending ? (
        <div className="rounded-xl border border-primary/40 bg-primary-soft/15 p-3 mb-4">
          <p className="text-[11px] text-muted-foreground text-pretty">{ls.weightAssumed}</p>
        </div>
      ) : (
        <div className="rounded-xl bg-secondary/60 px-4 py-3 mb-4 flex items-baseline justify-between">
          <span className="text-xs text-muted-foreground">{ls.weightTitle}</span>
          <span className="text-xl font-black">
            <span className="tz-nums" dir="ltr">{latest ? latest.kg : profile.weight}</span> {ls.unitKg}
          </span>
        </div>
      )}

      {pending ? (
        <Card gold className="p-4 mb-4">
          <p className="font-bold text-sm mb-1">{ls.weightPromptTitle}</p>
          <p className="text-xs text-muted-foreground text-pretty mb-3">{ls.weightPromptBody}</p>
          <div className="flex items-center justify-center gap-3 mb-3 tz-nums" dir="ltr">
            <span className="text-sm text-muted-foreground line-through">{pending.from}</span>
            <span className="text-lg font-black">{pending.to}</span>
            <span className="text-[10px] text-muted-foreground">{ls.weightKcal}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => decide(false)}>{ls.weightKeep}</Button>
            <Button onClick={() => decide(true)}>{ls.weightApply}</Button>
          </div>
        </Card>
      ) : (
        <div className="mb-4">
          <Field label={ls.weightTitle}>
            <TextInput inputMode="decimal" value={value} placeholder={ls.unitKg}
              onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))} maxLength={5} />
          </Field>
          <div className="mt-3">
            <Button full onClick={log}>{ls.weightAdd}</Button>
          </div>
        </div>
      )}

      <p className="text-xs font-semibold mb-2 flex items-center gap-1.5">
        <IconTrend width={13} height={13} className="text-primary" /> {ls.weightHistory}
      </p>
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">{ls.weightNone}</p>
      ) : (
        <ul className="space-y-1">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between rounded-lg bg-secondary/40 px-3 py-2">
              <span className="text-[11px] text-muted-foreground tz-nums">{todayKey(new Date(e.at))}</span>
              <span className="text-xs font-bold"><span className="tz-nums" dir="ltr">{e.kg}</span> {ls.unitKg}</span>
            </li>
          ))}
        </ul>
      )}
      <span className="sr-only">{dict.wYour1rm}</span>
    </Sheet>
  )
}
