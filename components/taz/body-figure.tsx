"use client"

import React, { useId, useMemo } from "react"
import "@/app/anatomy-tokens.css"
import "@/app/anatomy.css"
import { TazFigure } from "@/lib/taz/anatomy-figure"
import { LAYER_REGION, MUSCLE_LAYERS, type MuscleLayer } from "@/lib/taz/muscles"
import type { RegionId } from "@/lib/taz/data"
import { FIGURE_COVERAGE, type FigureCoverage, type FigureVariant } from "@/lib/taz/figure-config"
import type { BodyShape } from "@/lib/taz/shape"

type Heat = Partial<Record<RegionId, number>>

/** Intensity thresholds for the figure's three states. */
const PRIMARY_AT = 0.6
const SECONDARY_AT = 0.4

/**
 * The figure contract.
 *
 * Props are the contract, not the drawing: view, primary, secondary, coverage, variant, zoom.
 * The SVG inside is a placeholder until the 3D pipeline lands its renders; whatever replaces it
 * must accept the same props and keep the same three states, so the viewer, the chips and the
 * legend do not change with it.
 *
 * The 22-layer figure.
 *
 * Every layer is drawn and named by the anatomy library, so a muscle id colours the shape
 * that actually depicts it. Pass `primary`/`secondary` when the exact layers are known (the
 * exercise viewer does); otherwise the region `heat` is read back through the same table the
 * catalogue uses, so a thumbnail cannot disagree with the viewer.
 */
export function BodyFigure({
  view, heat = {}, injured = new Set(), onRegion, zoom = 1, primary, secondary, muscles,
  variant = "viewer", coverage = FIGURE_COVERAGE, bodyShape,
}: {
  view: "front" | "back"
  heat?: Heat
  /** Exact per-layer work for this movement. Preferred over region heat: a region is coarser
   *  than the drawing, so only layers that actually work may be lit. */
  muscles?: Partial<Record<MuscleLayer, number>>
  injured?: Set<RegionId>
  onRegion?: (r: RegionId) => void
  zoom?: number
  /** viewer: the three-quarter stage. thumb: the flatter, closer framing a grid needs. */
  variant?: FigureVariant
  /** one switch for the whole catalogue; see lib/taz/figure-config.ts */
  coverage?: FigureCoverage
  /**
   * The user's self-reported build, one of three bands (lib/taz/shape.ts). The drawn figure has
   * no body variants yet, so it reads the value and does nothing with it; when the pipeline
   * ships three bodies this prop is where they arrive. Declared now so nobody retrofits it.
   */
  bodyShape?: BodyShape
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

  const onClick = onRegion
    ? (e: React.MouseEvent<HTMLDivElement>) => {
        const el = (e.target as Element).closest?.("[data-muscle]")
        const layer = el?.getAttribute("data-muscle")
        if (!layer) return
        const region = LAYER_REGION[layer as MuscleLayer]
        if (region) onRegion(region)
      }
    : undefined

  return (
    <div
      className={`tz-anatomy tz-figure-${variant} tz-coverage-${coverage} h-full w-full`}
      data-body-shape={bodyShape ?? "average"}
      onClick={onClick}
      style={{
        cursor: onRegion ? "pointer" : "default",
        transform: zoom !== 1 ? `scale(${zoom})` : undefined,
        transformOrigin: "center",
      }}
      dangerouslySetInnerHTML={{ __html: marked }}
    />
  )
}

/**
 * The figure's legend: three states, not a gradient. The swatches read the same custom
 * properties the layers do, so the key cannot drift from the drawing.
 */
export function StateLegend({ labels }: { labels: { primary: string; secondary: string; neutral: string } }) {
  const items = [
    { label: labels.primary, color: "var(--muscle-primary)", ring: "var(--muscle-primary)" },
    { label: labels.secondary, color: "var(--muscle-secondary)", ring: "var(--muscle-secondary)" },
    { label: labels.neutral, color: "var(--muscle-idle)", ring: "var(--muscle-line)" },
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: it.color, boxShadow: `inset 0 0 0 1px ${it.ring}` }}
          />
          <span className="text-[10px] text-muted-foreground">{it.label}</span>
        </span>
      ))}
    </div>
  )
}
