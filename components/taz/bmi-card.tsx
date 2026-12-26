"use client"

import React, { useMemo } from "react"
import { useTaz } from "@/contexts/taz-context"
import { computeBmi, readingFor, type ReadingKey } from "@/lib/taz/bmi"
import { loadInputFrom, weeksTraining } from "@/lib/taz/data"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { can } from "@/lib/taz/entitlements"
import { Card, Pill } from "@/components/taz/ui"

/**
 * BMI, with the two gates the design asks for: the number is free and always visible, the
 * reading against the shape band is the paid surface. The card never prints a body-fat figure
 * and never calls a band a diagnosis.
 */
export function BmiCard() {
  const { lang, profile } = useTaz()
  const ls = loadStringsFor(lang)
  const input = useMemo(() => loadInputFrom(profile, weeksTraining(profile)), [profile])
  const bmi = useMemo(() => computeBmi(input), [input])
  const readingAllowed = can(profile, "bmi_reading")

  const readingText: Record<ReadingKey, string> = {
    normal_lean: ls.bmiNormalLean,
    normal_average: ls.bmiNormalAverage,
    normal_heavier: ls.bmiNormalHeavier,
    over_average: ls.bmiOverAverage,
    over_heavier: ls.bmiOverHeavier,
    over_lean: ls.bmiOverLean,
    obese_heavier: ls.bmiObeseHeavier,
    obese_lean: ls.bmiObeseLean,
    under_lean: ls.bmiUnderLean,
    under_heavier: ls.bmiUnderHeavier,
  }

  return (
    <Card className="p-4 mb-4">
      <div className="flex items-center justify-between mb-1">
        <p className="font-bold text-sm">{ls.bmiTitle}</p>
        {bmi.value !== null ? (
          <span className="text-2xl font-black tz-nums" dir="ltr">{bmi.value}</span>
        ) : null}
      </div>
      <p className="text-[11px] text-muted-foreground text-pretty mb-3">{ls.bmiBody}</p>

      {bmi.value === null || bmi.terms === null ? (
        <p className="text-xs text-muted-foreground">{ls.bmiNeedsBody}</p>
      ) : (
        <>
          <details className="rounded-xl bg-background/40 border border-border/50 p-3">
            <summary className="cursor-pointer text-[11px] font-semibold">{ls.bmiTerms}</summary>
            <p className="mt-2 text-[11px] text-muted-foreground tz-nums" dir="ltr">
              {bmi.terms.weightKg} {ls.unitKg} / ({bmi.terms.heightM} {ls.unitMeters})² = {bmi.value}
            </p>
          </details>

          <div className="mt-3 border-t border-border/50 pt-3">
            <div className="flex items-center gap-2 mb-1">
              <p className="text-xs font-semibold">{ls.bmiReadingTitle}</p>
              {!readingAllowed ? <Pill tone="neutral">{ls.notIncluded}</Pill> : null}
            </div>
            {readingAllowed ? (
              <>
                <p className="text-[11px] text-muted-foreground text-pretty">
                  {readingText[readingFor(bmi.band!, profile.bodyShape)]}
                </p>
                {/* The reading rests on an answer the user gave, so it names that answer - the
                    same way the load card names bodyweight - and says so plainly when the answer
                    was never given. */}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {profile.bodyShape ? ls.bmiBasedOn : ls.bmiNoShape}
                </p>
              </>
            ) : null}
          </div>
        </>
      )}
    </Card>
  )
}
