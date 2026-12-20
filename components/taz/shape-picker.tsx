"use client"

import React from "react"
import { BODY_SHAPES, shapeBand, type BodyShape } from "@/lib/taz/shape"
import { uiFor } from "@/lib/taz/strings"
import type { Lang } from "@/lib/taz/i18n"
import { cx } from "@/components/taz/ui"

/**
 * Three bands, each with a picture. The picture is a diagram of a build - shoulders, waist,
 * hips - not a render and not a measurement: the body variants are the pipeline's to supply.
 * The middle band is preselected and is drawn exactly as prominently as the others, because
 * defaulting is a decision the app made, not a lesser choice for the user.
 */
function Silhouette({ waist, active }: { waist: number; active: boolean }) {
  const shoulder = 34
  const hip = waist + 6
  return (
    <svg viewBox="0 0 80 96" className="h-full w-full" aria-hidden>
      <g
        fill={active ? "var(--muscle-primary)" : "var(--muscle-idle)"}
        opacity={active ? 0.9 : 0.55}
        stroke={active ? "var(--muscle-primary)" : "var(--muscle-line)"}
        strokeWidth="1.2"
      >
        {/* head */}
        <circle cx="40" cy="12" r="8" />
        {/* torso: shoulders -> waist -> hips */}
        <path
          d={`M${40 - shoulder / 2} 24
              C${40 - shoulder / 2 - 4} 34 ${40 - waist / 2 - 3} 44 ${40 - waist / 2} 56
              L${40 - hip / 2} 66
              L${40 + hip / 2} 66
              L${40 + waist / 2} 56
              C${40 + waist / 2 + 3} 44 ${40 + shoulder / 2 + 4} 34 ${40 + shoulder / 2} 24
              Z`}
        />
        {/* arms */}
        <rect x={40 - shoulder / 2 - 7} y="26" width="6" height="34" rx="3" />
        <rect x={40 + shoulder / 2 + 1} y="26" width="6" height="34" rx="3" />
        {/* legs */}
        <rect x={40 - hip / 2 + 2} y="68" width="11" height="26" rx="5" />
        <rect x={40 + hip / 2 - 13} y="68" width="11" height="26" rx="5" />
      </g>
    </svg>
  )
}

export function ShapePicker({
  value, onChange, lang, heading = true,
}: {
  value: BodyShape | undefined
  onChange: (v: BodyShape) => void
  lang: Lang
  /** off inside a sheet that already carries the title */
  heading?: boolean
}) {
  const ui = uiFor(lang)
  const current = shapeBand(value).id
  return (
    <div>
      {heading && <p className="mb-1.5 text-xs font-bold text-primary">{ui.shapeTitle}</p>}
      <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground text-pretty">{ui.shapeBody}</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={ui.shapeTitle}>
        {BODY_SHAPES.map((b) => {
          const active = b.id === current
          return (
            <button
              key={b.id}
              role="radio"
              aria-checked={active}
              onClick={() => onChange(b.id)}
              className={cx(
                "tz-press rounded-2xl border p-2 text-center transition-colors",
                active ? "border-primary bg-primary/10" : "border-border/60 bg-secondary/40",
              )}
            >
              <div className="mx-auto h-20 w-14">
                <Silhouette waist={b.diagram * 40} active={active} />
              </div>
              <p className={cx("mt-1 text-[11px] font-semibold", active ? "text-primary" : "text-muted-foreground")}>
                {b.label[lang] ?? b.label.en}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
