"use client"

/**
 * The figure in the app: the 3D viewer when the browser can render it, the 22-layer SVG figure
 * when it cannot.
 *
 * The SVG is not a placeholder. It is the submitted figure, kept exactly as it was, and it is
 * what a phone without WebGL, or a model that fails to load, still shows. Nothing about the
 * exercise data changes between the two: both are told the same primary and assisting layers.
 */

import * as React from "react"
import dynamic from "next/dynamic"
import { BodyFigure } from "@/components/taz/body-figure"
import { webglAvailable } from "@/lib/taz/webgl"
import type { CameraPreset } from "@/lib/taz/anatomy-rig"
import type { MuscleLayer } from "@/lib/taz/muscles"
import type { RegionId } from "@/lib/taz/data"

const AnatomyViewer = dynamic(
  () => import("@/components/taz/anatomy-viewer").then((module) => module.AnatomyViewer),
  { ssr: false, loading: () => null },
)

export type StageMode = "3d" | "svg"

export type AnatomyStageProps = {
  exerciseId: string
  view: CameraPreset
  primary: MuscleLayer[]
  secondary: MuscleLayer[]
  heat: Partial<Record<RegionId, number>>
  injured?: Set<RegionId>
  playing: boolean
  slow?: boolean
  zoom?: number
  startAt?: number
  /** the skin shell's alpha; 0.55 is the model's own default */
  skinOpacity?: number
  className?: string
  onMode?: (mode: StageMode, reason?: string) => void
  onClip?: (info: { slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null) => void
}

export function AnatomyStage({
  exerciseId, view, primary, secondary, heat, injured, playing, slow, zoom = 1, startAt, skinOpacity = 0.55, className, onMode, onClip,
}: AnatomyStageProps) {
  const [mode, setMode] = React.useState<StageMode>("svg")
  const [reason, setReason] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (webglAvailable()) {
      setMode("3d")
      setReason(null)
    } else {
      setReason("This browser has no WebGL, so the figure is drawn instead of the 3D model.")
    }
  }, [])

  React.useEffect(() => {
    onMode?.(mode, reason ?? undefined)
  }, [mode, reason, onMode])

  const fallBack = React.useCallback((message: string) => {
    setReason(`The 3D model could not load (${message}), so the figure is drawn instead.`)
    setMode("svg")
  }, [])

  if (mode === "svg") {
    return (
      <div className={className}>
        <BodyFigure
          view={view === "back" ? "back" : "front"}
          heat={heat}
          injured={injured}
          zoom={zoom}
          primary={primary}
          secondary={secondary}
        />
        {reason ? (
          <p className="mt-1 px-2 text-center text-[10px] leading-snug text-muted-foreground">{reason}</p>
        ) : null}
      </div>
    )
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      <AnatomyViewer
        exerciseId={exerciseId}
        view={view}
        primary={primary}
        secondary={secondary}
        playing={playing}
        slow={slow}
        zoom={zoom}
        startAt={startAt}
        skinOpacity={skinOpacity}
        onError={fallBack}
        onClip={onClip}
        className="h-full w-full"
      />
    </div>
  )
}
