"use client"

import React, { useMemo } from "react"
import { useTaz } from "@/contexts/taz-context"
import { blockedJointsFrom, equipmentFor } from "@/lib/coach/progression"
import { equipmentNeedsFor } from "@/lib/taz/exercise-equipment"
import { startingLoad } from "@/lib/coach/starting-load"
import { startingLabel } from "@/lib/coach/starting-load-strings"
import { sourceLabels } from "@/lib/coach/starting-load-sources"
import { loadInputFrom, weeksTraining } from "@/lib/taz/data"
import { Pill } from "@/components/taz/ui"

/**
 * One card, one story, on every surface that offers a first-session weight.
 *
 * The exercise screen and the load tool both render this, so they cannot drift into two
 * different answers. It shows a calibration, not a prescription: how to find the weight with
 * clean form on the equipment in front of the person, two or three reps in reserve, no failure.
 * The only number it ever shows is the person's own measured set, and a clinician's ceiling caps
 * that.
 */
export function StartingCard({ exerciseId, unit, planReps }: {
  exerciseId: string
  unit: "reps" | "seconds"
  planReps?: number
}) {
  const { lang, profile, knowledge } = useTaz()
  const row = useMemo(() => knowledge.exercises.find((k) => k.id === exerciseId), [knowledge, exerciseId])

  const result = useMemo(() => {
    if (!row) return null
    return startingLoad(
      {
        id: exerciseId, unit, needs: equipmentNeedsFor(exerciseId), jointLoad: row.jointLoad,
        compound: row.compound, primary: row.primary, planReps,
      },
      {
        input: loadInputFrom(profile, weeksTraining(profile)),
        equipment: equipmentFor(profile.equipment, profile.equipmentItems ?? []),
        blockedJoints: blockedJointsFrom(profile.injuries ?? [], knowledge.contraindications),
        ceilingKg: profile.screening?.restriction === "ceiling" ? profile.screening.ceilingKg : undefined,
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, exerciseId, unit, planReps, profile, knowledge])

  if (!result) return null
  if (result.kind === "refer" || result.kind === "unavailable" || result.kind === "blocked") return null

  return (
    <div className="mt-2 rounded-xl bg-secondary/40 p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {startingLabel("title", lang)}
        </p>
        {result.kg !== undefined && (
          <Pill tone="success">
            <span dir="ltr">
              {result.kg} {startingLabel("kg", lang)}
              {result.perHand ? ` · ${startingLabel("each_hand", lang)}` : ""}
            </span>
          </Pill>
        )}
      </div>
      <p className="text-xs leading-relaxed text-pretty">{result.text[lang]}</p>
      {result.reserve && (
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground text-pretty">{result.reserve[lang]}</p>
      )}
      {result.sources.length > 0 && (
        <p className="mt-1 text-[10px] text-muted-foreground">
          {startingLabel("source_prefix", lang)}{" "}
          <span dir="ltr">{sourceLabels(result.sources)}</span>
        </p>
      )}
    </div>
  )
}
