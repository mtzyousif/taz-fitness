"use client"

import React, { useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import { exName, getExercise } from "@/lib/taz/data"
import { equipmentLabel } from "@/lib/taz/equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import type { ExclusionReport } from "@/lib/taz/equipment-exclusions"
import { Button, Card, Pill } from "@/components/taz/ui"
import { IconBolt, IconLock } from "@/components/taz/icons"

/**
 * What the user's kit rules out, said out loud.
 *
 * A movement the equipment cannot do is not in the library and not in the plan, which is right.
 * Leaving it at that is what made the omission silent: a person who ticked nothing, or ticked half
 * their gym, had no way to tell a deliberate omission from a missing feature. This card names the
 * count, the movements, and the one item that would bring the most of them back.
 */
export function ExclusionLog({ report, todayCount, onEdit }: {
  report: ExclusionReport
  /** how many of the excluded movements bear on today's session */
  todayCount?: number
  onEdit: () => void
}) {
  const { lang } = useTaz()
  const eq = equipFor(lang)
  const [open, setOpen] = useState(false)

  if (report.total === 0) {
    return (
      <Card className="p-3 mb-4">
        <p className="text-[11px] text-muted-foreground">{eq.excludedEmpty}</p>
      </Card>
    )
  }

  return (
    <Card gold className="p-4 mb-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold flex items-center gap-1.5">
            <IconLock width={14} height={14} className="text-primary" />
            {eq.excludedTitle.replace("{n}", String(report.total))}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground text-pretty">{eq.excludedBody}</p>
          {todayCount ? (
            <p className="mt-1 text-[11px] leading-relaxed text-accent text-pretty">
              {eq.excludedToday.replace("{n}", String(todayCount))}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {report.unlocks.slice(0, 3).map((u) => (
          <Pill key={u.item} tone="accent">
            {eq.excludedUnlock.replace("{item}", equipmentLabel(u.item, lang)).replace("{n}", String(u.unlocks))}
          </Pill>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Button variant="ghost" onClick={() => setOpen((v) => !v)}>
          {open ? eq.excludedHide : eq.excludedShow}
        </Button>
        <Button onClick={onEdit}><IconBolt width={16} height={16} /> {eq.review}</Button>
      </div>

      {open && (
        <ul className="mt-3 space-y-1.5">
          {report.excluded.map((ex) => {
            const exercise = getExercise(ex.exerciseId)
            return (
              <li key={ex.exerciseId} className="flex items-start justify-between gap-3 text-[11px]">
                <span className="text-muted-foreground">{exercise ? exName(exercise, lang) : ex.exerciseId}</span>
                <span className="shrink-0 text-end text-muted-foreground/80">
                  {ex.missing.map((m) => equipmentLabel(m, lang)).join(" · ")}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** The same log, one line, for the plan screen where a session's omissions are what is noticed. */
export function ExclusionNotice({ report, todayCount, onEdit }: {
  report: ExclusionReport
  todayCount: number
  onEdit: () => void
}) {
  const { lang } = useTaz()
  const eq = equipFor(lang)
  if (report.total === 0) return null
  const top = report.unlocks[0]
  return (
    <Card className="p-3 mb-4">
      <p className="text-[11px] font-semibold flex items-center gap-1.5">
        <IconLock width={12} height={12} className="text-accent" />
        {eq.excludedTitle.replace("{n}", String(report.total))}
        {todayCount > 0 ? <span className="font-normal text-muted-foreground"> · {eq.excludedToday.replace("{n}", String(todayCount))}</span> : null}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground text-pretty">
          {top ? eq.excludedUnlock.replace("{item}", equipmentLabel(top.item, lang)).replace("{n}", String(top.unlocks)) : eq.excludedBody}
        </span>
        <Button variant="ghost" onClick={onEdit}>{eq.review}</Button>
      </div>
    </Card>
  )
}
