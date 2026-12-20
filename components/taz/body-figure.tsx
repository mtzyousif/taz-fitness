"use client"

import React, { useMemo } from "react"
import type { RegionId } from "@/lib/taz/data"

// Smooth green -> yellow -> orange -> red fatigue gradient. value 0..1
export function heatColor(v: number): string {
  const t = Math.max(0, Math.min(1, v))
  // hue 140 (green) -> 0 (red)
  const hue = 140 - 140 * t
  const light = 52 - 6 * t
  return `hsl(${hue} 85% ${light}%)`
}

type Heat = Partial<Record<RegionId, number>>

// Region -> which SVG shape ids belong to it, per view
const FRONT_REGIONS: Record<string, RegionId> = {
  f_neck: "neck_shoulders",
  f_shoulderL: "neck_shoulders",
  f_shoulderR: "neck_shoulders",
  f_chest: "chest",
  f_armL: "arms",
  f_armR: "arms",
  f_core: "core",
  f_quadL: "quads",
  f_quadR: "quads",
  f_calfL: "calves",
  f_calfR: "calves",
  f_footL: "feet",
  f_footR: "feet",
}
const BACK_REGIONS: Record<string, RegionId> = {
  b_neck: "neck_shoulders",
  b_shoulderL: "neck_shoulders",
  b_shoulderR: "neck_shoulders",
  b_back: "back",
  b_armL: "arms",
  b_armR: "arms",
  b_glutes: "glutes",
  b_hamL: "hamstrings",
  b_hamR: "hamstrings",
  b_calfL: "calves",
  b_calfR: "calves",
}

function fill(region: RegionId | undefined, heat: Heat, injured: Set<RegionId>): { fill: string; stroke: string } {
  if (!region) return { fill: "oklch(0.42 0.01 70)", stroke: "oklch(0.5 0.02 80)" }
  const v = heat[region]
  if (v != null && v > 0) {
    return { fill: heatColor(v), stroke: "oklch(0.28 0.02 80)" }
  }
  if (injured.has(region)) {
    return { fill: "oklch(0.55 0.19 22)", stroke: "oklch(0.7 0.2 22)" }
  }
  return { fill: "oklch(0.42 0.01 70)", stroke: "oklch(0.52 0.02 80)" }
}

export function BodyFigure({
  view, heat = {}, injured = new Set(), onRegion, zoom = 1,
}: {
  view: "front" | "back"
  heat?: Heat
  injured?: Set<RegionId>
  onRegion?: (r: RegionId) => void
  zoom?: number
}) {
  const map = view === "front" ? FRONT_REGIONS : BACK_REGIONS
  const P = (id: string, d: string, extra?: React.SVGProps<SVGPathElement>) => {
    const region = map[id]
    const c = fill(region, heat, injured)
    return (
      <path
        key={id} d={d} fill={c.fill} stroke={c.stroke} strokeWidth={0.8}
        onClick={onRegion && region ? () => onRegion(region) : undefined}
        style={{ cursor: onRegion && region ? "pointer" : "default", transition: "fill 0.35s ease" }}
        {...extra}
      />
    )
  }

  const content = useMemo(() => {
    if (view === "front") {
      return (
        <>
          {/* head */}
          <ellipse cx="50" cy="12" rx="7.5" ry="8.5" fill="oklch(0.4 0.01 70)" stroke="oklch(0.5 0.02 80)" strokeWidth={0.8} />
          {P("f_neck", "M45 19h10v5h-10z")}
          {P("f_shoulderL", "M33 25c4-3 9-3 11-1l-2 6-11-1z")}
          {P("f_shoulderR", "M67 25c-4-3-9-3-11-1l2 6 11-1z")}
          {P("f_chest", "M41 27h18v12c0 3-4 5-9 5s-9-2-9-5z")}
          {P("f_armL", "M31 29l-4 18 4 1 5-17z")}
          {P("f_armR", "M69 29l4 18-4 1-5-17z")}
          {P("f_core", "M42 44h16v14c0 2-3 3-8 3s-8-1-8-3z")}
          {P("f_quadL", "M42 62h7l-1 18-6 0z")}
          {P("f_quadR", "M58 62h-7l1 18 6 0z")}
          {P("f_calfL", "M42 81h6l-1 15-5 0z")}
          {P("f_calfR", "M58 81h-6l1 15 5 0z")}
          {P("f_footL", "M42 97h6v4h-7z")}
          {P("f_footR", "M58 97h-6v4h7z")}
        </>
      )
    }
    return (
      <>
        <ellipse cx="50" cy="12" rx="7.5" ry="8.5" fill="oklch(0.4 0.01 70)" stroke="oklch(0.5 0.02 80)" strokeWidth={0.8} />
        {P("b_neck", "M45 19h10v5h-10z")}
        {P("b_shoulderL", "M33 25c4-3 9-3 11-1l-2 6-11-1z")}
        {P("b_shoulderR", "M67 25c-4-3-9-3-11-1l2 6 11-1z")}
        {P("b_back", "M41 27h18v18c0 2-4 3-9 3s-9-1-9-3z")}
        {P("b_armL", "M31 29l-4 18 4 1 5-17z")}
        {P("b_armR", "M69 29l4 18-4 1-5-17z")}
        {P("b_glutes", "M42 48h16v9c0 2-3 4-8 4s-8-2-8-4z")}
        {P("b_hamL", "M42 62h7l-1 18-6 0z")}
        {P("b_hamR", "M58 62h-7l1 18 6 0z")}
        {P("b_calfL", "M42 81h6l-1 15-5 0z")}
        {P("b_calfR", "M58 81h-6l1 15 5 0z")}
      </>
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, heat, injured, onRegion])

  return (
    <svg viewBox="0 0 100 104" className="h-full w-full select-none" style={{ transform: `scale(${zoom})`, transition: "transform 0.2s ease" }}>
      {content}
    </svg>
  )
}

export function HeatLegend({ labels }: { labels: { low: string; high: string } }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-muted-foreground">{labels.low}</span>
      <span className="h-2 flex-1 rounded-full" style={{ background: "linear-gradient(90deg, hsl(140 85% 50%), hsl(70 85% 50%), hsl(35 85% 50%), hsl(0 85% 48%))" }} />
      <span className="text-[10px] text-muted-foreground">{labels.high}</span>
    </div>
  )
}
