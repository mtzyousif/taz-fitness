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
import { clipForExercise, type CameraPreset } from "@/lib/taz/anatomy-rig"
import type { MuscleLayer } from "@/lib/taz/muscles"
import type { RegionId } from "@/lib/taz/data"

const AnatomyViewer = dynamic(
  () => import("@/components/taz/anatomy-viewer").then((module) => module.AnatomyViewer),
  { ssr: false, loading: () => null },
)

const MhViewer = dynamic(
  () => import("@/components/taz/mh-viewer").then((module) => module.MhViewer),
  { ssr: false, loading: () => null },
)

/** clips the MakeHuman viewer plays; every other clip stays on AnatomyViewer */
const MH_SLUGS = new Set(["goblet-squat"])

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
  /** localised sentence shown when the movement has no clip */
  noClipNote?: string
  /** the stand-in movement's name in the reader's language, for the chip on the canvas */
  substituteLabel?: string
  onClip?: (info: { slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null) => void
}

export function AnatomyStage({
  exerciseId, view, primary, secondary, heat, injured, playing, slow, zoom = 1, startAt, skinOpacity = 0.55, className, onMode, onClip, noClipNote, substituteLabel,
}: AnatomyStageProps) {
  const [mode, setMode] = React.useState<StageMode>("svg")
  const [reason, setReason] = React.useState<string | null>(null)
  const [mhFailed, setMhFailed] = React.useState(false)
  // A repeated identical clip report must not reach parent state: MhViewer reports on every load,
  // and a state write there re-renders the stage and reloads the model.
  const clipProp = React.useRef(onClip)
  clipProp.current = onClip
  const lastClip = React.useRef("")
  const mhClip = React.useCallback((info: Parameters<NonNullable<AnatomyStageProps["onClip"]>>[0]) => {
    const key = info
      ? [info.slug, info.duration, info.approximate, info.substitute ?? "", info.substituteId ?? ""].join("|")
      : "none"
    if (key === lastClip.current) return
    lastClip.current = key
    clipProp.current?.(info)
  }, [])

  React.useEffect(() => {
    if (webglAvailable()) {
      setMode("3d")
      setReason(null)
    } else {
      setReason("This browser has no WebGL, so the figure is drawn instead of the 3D model.")
    }
  }, [])

  // A movement with no clip has nothing to play. Mounting the viewer anyway leaves the body in its
  // rest pose, which looks like the exercise and is not: a still man labelled Superman. The SVG
  // figure is the honest surface for those movements, so the 3D stage does not mount at all.
  const hasClip = React.useMemo(() => clipForExercise(exerciseId) !== null, [exerciseId])

  React.useEffect(() => {
    // A movement with no clip is drawn, so the sheet must not name a camera for it.
    onMode?.(hasClip ? mode : "svg", hasClip ? reason ?? undefined : noClipNote)
  }, [mode, reason, onMode, hasClip, noClipNote])

  const fallBack = React.useCallback((message: string) => {
    setReason(`The 3D model could not load (${message}), so the figure is drawn instead.`)
    setMode("svg")
  }, [])

  if (!hasClip || mode === "svg") {
    const why = hasClip ? reason : (noClipNote ?? "This movement has no 3D clip, so the figure is drawn instead.")
    return (
      <div className={`relative flex h-full w-full items-center justify-center overflow-hidden [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full ${className ?? ""}`}>
        <BodyFigure
          view={view === "back" ? "back" : "front"}
          heat={heat}
          injured={injured}
          zoom={zoom}
          primary={primary}
          secondary={secondary}
        />
        {/* The card clips whatever sits below the figure, so the reason rides on the figure itself. */}
        {why ? (
          <p className="pointer-events-none absolute inset-x-2 top-1 rounded-lg border border-border/60 bg-background/95 px-2 py-1 text-center text-[10px] font-semibold leading-snug text-foreground/80">
            {why}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      {!mhFailed && MH_SLUGS.has(clipForExercise(exerciseId)?.slug ?? "") ? (
        <MhViewer
          exerciseId={exerciseId} view={view} primary={primary} secondary={secondary} playing={playing} slow={slow}
          zoom={zoom} startAt={startAt} onClip={mhClip} className="h-full w-full"
          onError={(message: string) => { console.warn("MakeHuman viewer failed, using AnatomyViewer:", message); setMhFailed(true) }}
        />
      ) : (
      <AnatomyViewer
        exerciseId={exerciseId}
        view={view}
        primary={primary}
        secondary={secondary}
        playing={playing}
        slow={slow}
        zoom={zoom}
        startAt={startAt}
        substituteLabel={substituteLabel}
        skinOpacity={skinOpacity}
        onError={fallBack}
        onClip={onClip}
        className="h-full w-full"
      />
      )}
    </div>
  )
}
