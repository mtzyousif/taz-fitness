"use client"

import React from "react"
import { BODY_SHAPES, shapeBand, type BodyShape, type ShapeBand } from "@/lib/taz/shape"
import { uiFor } from "@/lib/taz/strings"
import type { Lang } from "@/lib/taz/i18n"
import { cx } from "@/components/taz/ui"

/**
 * Three bands, each with a picture. The picture is a diagram of a build - shoulders, waist,
 * hips - not a render and not a measurement: the body variants are the pipeline's to supply.
 * The middle band is preselected and is drawn exactly as prominently as the others, because
 * defaulting is a decision the app made, not a lesser choice for the user.
 */
function Silhouette({ band }: { band: ShapeBand }) {
  // Proportions differ by band on purpose: a control whose picture does not change reads as
  // broken. These are diagrams, not anatomy - the body variants are the pipeline's to supply.
  const { shoulder, waist, hip, limb, head, arm, leg } = band
  const cx = 40
  return (
    <svg viewBox="0 0 80 96" className="h-full w-full" aria-hidden>
      <g fill="var(--muscle-idle)" stroke="var(--muscle-line)" strokeWidth="1.2" opacity="0.85">
        <circle cx={cx} cy="11" r={head} />
        <path
          d={`M${cx - shoulder / 2} 22
              C${cx - shoulder / 2 - 2} 32 ${cx - waist / 2 - 2} 42 ${cx - waist / 2} 55
              L${cx - hip / 2} 64
              L${cx + hip / 2} 64
              L${cx + waist / 2} 55
              C${cx + waist / 2 + 2} 42 ${cx + shoulder / 2 + 2} 32 ${cx + shoulder / 2} 22
              Z`}
        />
        <rect x={cx - shoulder / 2 - limb - 1} y="24" width={limb} height={arm} rx={limb / 2} />
        <rect x={cx + shoulder / 2 + 1} y="24" width={limb} height={arm} rx={limb / 2} />
        <rect x={cx - hip / 2 + 1} y="66" width={leg} height={26} rx={leg / 2} />
        <rect x={cx + hip / 2 - leg - 1} y="66" width={leg} height={26} rx={leg / 2} />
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
                active ? "border-primary bg-primary/15" : "border-border/60 bg-secondary/40",
              )}
            >
              <div className="mx-auto h-20 w-14">
                <Silhouette band={b} />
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
