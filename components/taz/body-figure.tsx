"use client"

import React, { useEffect, useId, useMemo, useRef } from "react"
import "@/app/anatomy.css"
import { TazFigure } from "@/lib/taz/anatomy-figure"
import { LAYER_REGION, MUSCLE_LAYERS, type MuscleLayer } from "@/lib/taz/muscles"
import type { RegionId } from "@/lib/taz/data"

/** Kept for the muscle-map legend: green (light) through orange to red (hard). */
export function heatColor(v: number): string {
  const t = Math.max(0, Math.min(1, v))
  const hue = 140 - 140 * t
  const light = 52 - 6 * t
  return `hsl(${hue} 85% ${light}%)`
}

type Heat = Partial<Record<RegionId, number>>

/** Intensity thresholds for the figure's three states. */
const PRIMARY_AT = 0.6
const SECONDARY_AT = 0.4

/**
 * The 22-layer figure.
 *
 * Every layer is drawn and named by the anatomy library, so a muscle id colours the shape
 * that actually depicts it. Pass `primary`/`secondary` when the exact layers are known (the
 * exercise viewer does); otherwise the region `heat` is read back through the same table the
 * catalogue uses, so a thumbnail cannot disagree with the viewer.
 */
export function BodyFigure({
  view, heat = {}, injured = new Set(), onRegion, zoom = 1, primary, secondary, muscles,
}: {
  view: "front" | "back"
  heat?: Heat
  /** Exact per-layer work for this movement. Preferred over region heat: a region is coarser
   *  than the drawing, so only layers that actually work may be lit. */
  muscles?: Partial<Record<MuscleLayer, number>>
  injured?: Set<RegionId>
  onRegion?: (r: RegionId) => void
  zoom?: number
  primary?: MuscleLayer[]
  secondary?: MuscleLayer[]
}) {
  const raw = useId()
  const prefix = useMemo(() => `fig${raw.replace(/[^a-zA-Z0-9]/g, "")}`, [raw])

  const { primaryLayers, secondaryLayers, injuredLayers } = useMemo(() => {
    if (primary || secondary) {
      return {
        primaryLayers: primary ?? [],
        secondaryLayers: secondary ?? [],
        injuredLayers: [] as MuscleLayer[],
      }
    }
    if (muscles) {
      const p: MuscleLayer[] = []
      const s: MuscleLayer[] = []
      for (const [layer, v] of Object.entries(muscles) as Array<[MuscleLayer, number]>) {
        if (!(v > 0)) continue
        if (v >= PRIMARY_AT) p.push(layer)
        else if (v >= SECONDARY_AT) s.push(layer)
      }
      return { primaryLayers: p, secondaryLayers: s, injuredLayers: [] as MuscleLayer[] }
    }
    const p: MuscleLayer[] = []
    const s: MuscleLayer[] = []
    const inj: MuscleLayer[] = []
    for (const layer of MUSCLE_LAYERS) {
      const region = LAYER_REGION[layer]
      if (!region) continue
      if (injured.has(region)) { inj.push(layer); continue }
      const v = heat[region] ?? 0
      if (v >= PRIMARY_AT) p.push(layer)
      else if (v >= SECONDARY_AT) s.push(layer)
    }
    return { primaryLayers: p, secondaryLayers: s, injuredLayers: inj }
  }, [heat, injured, primary, secondary, muscles])

  const svg = useMemo(() => {
    const opts = { prefix, primary: primaryLayers, secondary: secondaryLayers }
    return view === "front" ? TazFigure.front(opts) : TazFigure.back(opts)
  }, [prefix, primaryLayers, secondaryLayers, view])

  const marked = useMemo(() => {
    if (injuredLayers.length === 0) return svg
    let out = svg
    for (const layer of injuredLayers) {
      out = out.replace(
        new RegExp(`id="${prefix}-${layer}" class="([^"]*)"`),
        (_m, cls) => `id="${prefix}-${layer}" class="${cls} is-injured"`,
      )
    }
    return out
  }, [svg, injuredLayers, prefix])

  const host = useRef<HTMLDivElement | null>(null)

  /* The figure renders in a shadow root: its own stylesheet is part of the drawing (the
     artwork mirrors limbs with <use>, which a page stylesheet cannot reach), and the shadow
     boundary keeps those rules off the rest of the app. Custom properties still inherit in,
     so the palette stays in app/anatomy.css. */
  useEffect(() => {
    const el = host.current
    if (!el) return
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
    root.innerHTML = `<style>${SHADOW_CSS}</style><div class="tz-anatomy">${marked}</div>`
  }, [marked])

  const onClick = onRegion
    ? (e: React.MouseEvent<HTMLDivElement>) => {
        const path = e.nativeEvent.composedPath?.() ?? []
        for (const node of path) {
          const layer = (node as Element).getAttribute?.("data-muscle")
          if (!layer) continue
          const region = LAYER_REGION[layer as MuscleLayer]
          if (region) onRegion(region)
          return
        }
      }
    : undefined

  return (
    <div
      ref={host}
      className="tz-anatomy h-full w-full"
      onClick={onClick}
      style={{
        cursor: onRegion ? "pointer" : "default",
        transform: zoom !== 1 ? `scale(${zoom})` : undefined,
        transformOrigin: "center",
      }}
    />
  )
}

/** Styles for the shadow root: sizing, the injured state, and nothing that belongs to a theme. */
const SHADOW_CSS = `
:host { display: block; }
.tz-anatomy { width: 100%; height: 100%; }
.tz-anatomy > svg { width: 100%; height: 100%; display: block; }
.tz-anatomy .muscle.is-injured path {
  fill: var(--muscle-primary, #e02318) !important;
  opacity: 0.55;
}
`

export function HeatLegend({ labels }: { labels: { low: string; high: string } }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-muted-foreground">{labels.low}</span>
      <span className="h-2 flex-1 rounded-full" style={{ background: "linear-gradient(90deg, hsl(140 85% 50%), hsl(70 85% 50%), hsl(35 85% 50%), hsl(0 85% 48%))" }} />
      <span className="text-[10px] text-muted-foreground">{labels.high}</span>
    </div>
  )
}
