"use client"

/**
 * The standalone anatomy screen: pick a movement, watch its clip, move the camera, and read
 * where the figure comes from.
 *
 * The app itself shows the same stage inside the exercise viewer (components/taz/anatomy-stage.tsx);
 * this page is the same component with the controls exposed, and the place the licence lives.
 */

import * as React from "react"
import Link from "next/link"
import { AnatomyStage, type StageMode } from "@/components/taz/anatomy-stage"
import { EXERCISES, exName, getExercise, type Exercise } from "@/lib/taz/data"
import { musclesByIntensity, muscleLabel, type MuscleLayer } from "@/lib/taz/muscles"
import {
  CAMERA_LABELS, CAMERA_PRESETS, RIG_SOURCE, RIG_STATS, SHIPPED_CLIPS, cameraForExercise, clipForExercise, type CameraPreset,
} from "@/lib/taz/anatomy-rig"
import { cx } from "@/components/taz/ui"

/** The same thresholds the SVG figure uses, so the two never disagree about what is primary. */
const PRIMARY_AT = 0.6
const SECONDARY_AT = 0.4

const WITH_CLIPS: Exercise[] = EXERCISES.filter((exercise) => clipForExercise(exercise.id) !== null)

function layersOf(exercise: Exercise | null) {
  const muscles = exercise?.muscles ? musclesByIntensity(exercise.muscles) : []
  const primary = muscles.filter((layer) => (exercise?.muscles?.[layer] ?? 0) >= PRIMARY_AT)
  const secondary = muscles.filter((layer) => {
    const value = exercise?.muscles?.[layer] ?? 0
    return value >= SECONDARY_AT && value < PRIMARY_AT
  })
  return { primary, secondary }
}

export function AnatomyScreen() {
  const [exerciseId, setExerciseId] = React.useState<string>("benchpress")
  // The angle the movement is read from, not a fixed front view: a bench press shot head-on
  // puts the camera on the body's long axis and reads as splayed legs with a bar overhead.
  const [view, setView] = React.useState<CameraPreset>(() => cameraForExercise("benchpress"))
  const [playing, setPlaying] = React.useState(true)
  const [slow, setSlow] = React.useState(false)
  const [startAt, setStartAt] = React.useState<number | undefined>(undefined)
  const [mode, setMode] = React.useState<StageMode>("svg")
  const [modeNote, setModeNote] = React.useState<string | null>(null)
  const [clip, setClip] = React.useState<{ slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null>(null)

  // The screenshot harness (and anyone sharing a link) can open a known state:
  // /anatomy/?exercise=barbellsquat&view=back&t=0.4
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const id = params.get("exercise")
    if (id && clipForExercise(id)) setExerciseId(id)
    const camera = params.get("view")
    // hasOwn, not `in`: `in` walks the prototype chain, so ?view=constructor would pass this
    // check and hand the stage Object's constructor in place of a preset.
    if (camera && Object.hasOwn(CAMERA_PRESETS, camera)) setView(camera as CameraPreset)
    const t = Number(params.get("t"))
    if (Number.isFinite(t) && t > 0) setStartAt(t)
    if (params.get("paused") === "1") setPlaying(false)
  }, [])

  const exercise = React.useMemo(
    () => WITH_CLIPS.find((item) => item.id === exerciseId) ?? WITH_CLIPS[0] ?? null,
    [exerciseId],
  )
  const { primary, secondary } = React.useMemo(() => layersOf(exercise), [exercise])

  React.useEffect(() => {
    document.body.dataset.anatomyClip = clip?.slug ?? ""
    document.body.dataset.anatomyMode = mode
  }, [clip, mode])

  const handleMode = React.useCallback((next: StageMode, reason?: string) => {
    setMode(next)
    setModeNote(reason ?? null)
  }, [])

  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-6">
      <header className="mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Anatomy</p>
        <h1 className="text-xl font-bold">The figure, in 3D</h1>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          A rigged model of the muscular system. Pick a movement: the muscle that does the work is
          red, the ones that help are blue, and the clip plays on the rig.
        </p>
      </header>

      <div className="relative h-[380px] overflow-hidden rounded-2xl border border-border bg-card">
        {exercise ? (
          <AnatomyStage
            exerciseId={exercise.id}
            view={view}
            primary={primary}
            secondary={secondary}
            heat={exercise.heat}
            playing={playing}
            slow={slow}
            zoom={1}
            startAt={startAt}
            className="h-full w-full"
            onMode={handleMode}
            onClip={setClip}
          />
        ) : null}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {/* Duration, and for a stand-in clip the movement it actually shows. The file name is
              internal data and never reaches the UI. */}
          {clip
            ? `${clip.approximate ? `≈ ${clip.substituteId && getExercise(clip.substituteId) ? exName(getExercise(clip.substituteId)!, "en") : clip.substitute ?? clip.slug} · ` : ""}${clip.duration.toFixed(1)}s`
            : mode === "3d" ? "loading clip…" : "2D figure"}
        </span>
        <span>{mode === "3d" ? "3D" : "SVG fallback"}</span>
      </div>
      {modeNote ? <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{modeNote}</p> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="anatomy-exercise">Movement</label>
        <select
          id="anatomy-exercise"
          value={exercise?.id ?? ""}
          onChange={(event) => {
            const next = event.target.value
            setExerciseId(next)
            setView(cameraForExercise(next))
            setStartAt(undefined)
          }}
          className="min-w-0 flex-1 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs"
        >
          {WITH_CLIPS.map((item) => (
            <option key={item.id} value={item.id}>{exName(item, "en")}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setPlaying((value) => !value)}
          className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => setSlow((value) => !value)}
          className={cx("rounded-xl px-3 py-2 text-xs font-semibold", slow ? "bg-accent text-accent-foreground" : "bg-secondary/70")}
        >
          Half speed
        </button>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2">
        {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setView(preset)}
            className={cx(
              "rounded-xl px-3 py-2 text-xs font-semibold",
              view === preset ? "bg-primary text-primary-foreground" : "bg-secondary/70",
            )}
          >
            {CAMERA_LABELS[preset]}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
        Front hides the back, back hides the chest, and the side is the only one that shows the
        spine and the hip hinge. Drag the figure to rotate it.
      </p>

      <div className="mt-4 rounded-2xl border border-border bg-card p-3">
        <p className="text-[11px] font-bold text-primary">Highlighted</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
          {primary.map((layer) => (
            <span key={layer} className="rounded-full bg-destructive-soft px-2 py-0.5 text-destructive-foreground">
              {muscleLabel(layer, "en")}
            </span>
          ))}
          {secondary.map((layer) => (
            <span key={layer} className="rounded-full bg-warning/20 px-2 py-0.5">
              {muscleLabel(layer, "en")}
            </span>
          ))}
          {primary.length === 0 && secondary.length === 0 ? (
            <span className="text-muted-foreground">This movement has no target layer, so the figure stays neutral.</span>
          ) : null}
        </div>
        <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
          {RIG_STATS.muscleNodes} muscle meshes over {RIG_STATS.muscles} muscles are mapped to the
          app&apos;s {RIG_STATS.layers} layers; {RIG_STATS.unlayered} have no layer in this figure
          (face, foot, pelvic floor) and stay neutral rather than lighting a neighbour.
          {" "}{SHIPPED_CLIPS.length} of the {RIG_STATS.clips} clips ship with the app.
        </p>
      </div>

      <section className="mt-4 rounded-2xl border border-border bg-card p-3 text-[11px] leading-relaxed">
        <p className="font-bold text-primary">The 3D model, and its licence</p>
        <p className="mt-1.5">
          3D models: <a className="underline" href="https://muscle.fyi" target="_blank" rel="noreferrer noopener">muscle.fyi</a>{" "}
          (<a className="underline" href={RIG_SOURCE.licenceUrl} target="_blank" rel="noreferrer noopener license">CC BY-SA 4.0</a>),
          derived from{" "}
          <a className="underline" href="https://github.com/Z-Anatomy/Models-of-human-anatomy" target="_blank" rel="noreferrer noopener">Z-Anatomy</a>{" "}
          by Gauthier Kervyn and Marcin Zielinski (CC BY-SA 4.0) and{" "}
          <a className="underline" href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer noopener">BodyParts3D</a>,
          &copy; The Database Center for Life Science (CC BY-SA 2.1 JP). Anatomical terms from
          Terminologia Anatomica 2, as distributed with Z-Anatomy.
        </p>
        <p className="mt-1.5">
          <span className="font-semibold">What we changed.</span> The manifest and the clips are
          unmodified as published by muscle.fyi. The body on screen is our own mesh: the Blender
          Studio Human Base Meshes body, released CC0, wrapped onto muscle.fyi&apos;s surface and
          skinned to its 250-joint rig, so it is an adaptation of the CC BY-SA 4.0 model and is
          released under the same licence. The shorts are the garment from muscle.fyi&apos;s rigged
          file, never highlighted. The rest of our changes are in how the app uses the model: we map its
          named meshes onto this app&apos;s {RIG_STATS.layers} muscle layers, highlight by swapping
          materials on those meshes, draw the equipment as simple primitives from each clip&apos;s
          prop spec, and ship only the clips the app&apos;s movements use. Those changes are released
          under CC BY-SA 4.0, as the licence requires.
        </p>
        <p className="mt-1.5 text-muted-foreground">
          Full provenance, the upstream notice and how to regenerate the index: <code>docs/anatomy-model.md</code> and{" "}
          <code>public/anatomy/LICENSE-model.md</code> in the repository.
        </p>
      </section>

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        <Link className="underline" href="/">Back to Taz Fitness</Link>
      </p>
    </main>
  )
}
