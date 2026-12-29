import * as React from "react"
import { createRoot } from "react-dom/client"
import { OrbitControls as StdOrbitControls } from "three-stdlib"
import { AnatomyViewer } from "@/components/taz/anatomy-viewer"
import { CLIPS, clipForExercise } from "@/lib/taz/anatomy-rig"
import { EXERCISES } from "@/lib/taz/data"
import { musclesByIntensity } from "@/lib/taz/muscles"

/* A stand-in for the exported /anatomy/ page, so the real AnatomyViewer can be rendered without
 * the Next build. The page is not in the loop; the component and its data are exactly the shipped
 * ones. Every render flag lives in the hash, which is never dropped by a redirect.
 *
 * Two camera flags:
 *   cam=x,y,z,tx,ty,tz  the viewer's own pin. NOTE: it sets the camera position but leaves the
 *                       orbit target at the origin, so the camera actually looks at (0,0,0). Kept
 *                       exactly as shipped so a frame is comparable with earlier renders.
 *   tgt=x,y,z          harness-only. Makes the orbit target the point the pin names, which is what
 *                       a shoulder close-up needs. Absent, the shipped behaviour is untouched.
 */

const params = new Map(
  window.location.hash
    .replace(/^#/, "")
    .split("&")
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf("=")
      return at < 0 ? [pair, ""] : [pair.slice(0, at), decodeURIComponent(pair.slice(at + 1))]
    }),
)

const exerciseId = params.get("ex") || "gobletsquat"
const frac = Number(params.get("frac") || "0.46")
const width = Number(params.get("w") || "390")
const view = params.get("view") || "quarter"

// The shipped pin sets the camera position but leaves the orbit target at the origin, so a pinned
// render looks at (0,0,0). #tgt makes the target the point the pin names; without it the shipped
// behaviour is untouched. Either way the camera actually in force is published on window.__cam.
const target = params.get("tgt")
const point = target ? target.split(",").map(Number) : null
const original = StdOrbitControls.prototype.update
StdOrbitControls.prototype.update = function patchedUpdate(...rest) {
  if (point) this.target.set(point[0], point[1], point[2])
  const out = original.apply(this, rest)
  const camera = this.object
  window.__cam = {
    position: [camera.position.x, camera.position.y, camera.position.z].map((v) => +v.toFixed(4)),
    target: [this.target.x, this.target.y, this.target.z].map((v) => +v.toFixed(4)),
    fov: camera.fov,
    distance: +camera.position.distanceTo(this.target).toFixed(4),
  }
  return out
}

const clip = clipForExercise(exerciseId)
const slug = clip ? clip.slug : exerciseId
const duration = CLIPS[slug]?.duration ?? 1
const startAt = Math.max(0, Math.min(0.999, frac)) * duration

const exercise = EXERCISES.find((item) => item.id === exerciseId) ?? null
const muscles = exercise?.muscles ? musclesByIntensity(exercise.muscles) : []
const primary = muscles.filter((layer) => (exercise?.muscles?.[layer] ?? 0) >= 0.6)
const secondary = muscles.filter((layer) => {
  const value = exercise?.muscles?.[layer] ?? 0
  return value < 0.6 && value >= 0.4
})

window.__clipInfo = null
window.__error = null
window.__config = { exerciseId, slug, duration, startAt, width, view, primary, secondary }

createRoot(document.getElementById("root")).render(
  React.createElement(
    "div",
    {
      id: "stage",
      style: { position: "relative", width: `${width}px`, height: `${Math.round((width * 378) / 356)}px` },
    },
    React.createElement(AnatomyViewer, {
      exerciseId,
      view,
      primary,
      secondary,
      playing: false,
      startAt,
      skinOpacity: 0.55,
      className: "h-full w-full",
      onClip: (info) => { window.__clipInfo = info },
      onError: (message) => { window.__error = message },
    }),
  ),
)
