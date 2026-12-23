/**
 * Builds lib/taz/anatomy-rig-index.json from muscle.fyi's manifest.
 *
 * The manifest describes the rigged model node by node: 739 records, one per named mesh,
 * carrying the model's own muscle id, the side, the tissue layer and, for muscles, the muscle
 * it belongs to. The app does not speak that vocabulary: it speaks the 22 muscle layers in
 * lib/taz/muscles.ts. This script joins the two, once, at build time, so the browser never
 * parses the 343 KB manifest and can never disagree with itself about which node is which
 * layer.
 *
 * Inputs
 *   public/anatomy/manifest.json      muscle.fyi/model/manifest.json, verbatim (CC BY-SA 4.0)
 *   lib/taz/anatomy-layer-map.json    the authored join: model muscle id -> app layer
 *
 * Output
 *   lib/taz/anatomy-rig-index.json    node name -> layer, plus every clip's duration, phases
 *                                     and equipment props
 *
 * Regenerate with: npm run build:anatomy
 */
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import path from "node:path"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const read = async (p) => JSON.parse(await readFile(path.join(root, p), "utf8"))

const manifest = await read("public/anatomy/manifest.json")
const map = await read("lib/taz/anatomy-layer-map.json")

const LAYERS = [
  "neck", "traps", "chest",
  "anterior-deltoid", "lateral-deltoid", "posterior-deltoid",
  "biceps", "triceps", "forearms", "serratus",
  "abs", "obliques",
  "lats", "rhomboids", "lower-back",
  "hip-flexors", "glutes", "quads", "adductors", "hamstrings", "calves", "shins",
]

/** A muscle id the map has never seen is a build error, not a silent neutral. */
const unknown = new Set()
const layerFor = (id, part) => {
  const key = part ? `${id}--${part}` : id
  if (key in map.parts) return map.parts[key]
  if (id in map.muscles) return map.muscles[id]
  unknown.add(key)
  return null
}

const nodes = {}
const kinds = {}
const counts = {}
const unlayered = []
let muscleNodes = 0

for (const record of manifest.nodes) {
  if (record.kind !== "muscle") {
    // bones and the procedural head: named, so the viewer can show or hide them by kind
    kinds[record.node] = record.kind
    continue
  }
  muscleNodes += 1
  const layer = layerFor(record.id, record.part)
  if (layer && !LAYERS.includes(layer)) throw new Error(`map names an unknown layer "${layer}" for ${record.node}`)
  nodes[record.node] = layer
  if (layer) counts[layer] = (counts[layer] ?? 0) + 1
  else unlayered.push(record.node)
}

if (unknown.size) {
  throw new Error(
    `anatomy-layer-map.json has no entry for ${unknown.size} muscle id(s): ${[...unknown].join(", ")}. ` +
    `Add them (a layer, or null when the figure has no layer for them) and run again.`,
  )
}

const clips = {}
for (const [slug, clip] of Object.entries(manifest.rig.clips)) {
  clips[slug] = {
    duration: clip.duration,
    ...(clip.phases ? { phases: clip.phases } : {}),
    ...(clip.props ? { props: clip.props } : {}),
  }
}

const index = {
  source: {
    model: "body.rig.glb",
    manifest: "manifest.json",
    licence: manifest.source.licence,
    licenceUrl: manifest.source.licence_url,
    notice: manifest.source.notice,
    upstream: manifest.source.repo,
    upstreamCommit: manifest.source.commit,
    adaptation: "https://muscle.fyi",
  },
  stats: {
    muscles: manifest.muscles.length,
    muscleNodes,
    layered: muscleNodes - unlayered.length,
    unlayered: unlayered.length,
    layers: Object.keys(counts).length,
    clips: Object.keys(clips).length,
  },
  /** node name -> app muscle layer, or null when the figure has no shape for it */
  nodes,
  /**
   * The same join by the model's own labels, which every node carries in glTF extras
   * (kind/id/part). three rewrites node names on load but never extras, so this is what the
   * viewer matches on: a model update that renames nodes cannot silently drop the highlight.
   */
  byMuscle: Object.fromEntries(Object.entries(map.muscles)),
  byPart: Object.fromEntries(Object.entries(map.parts)),
  /** node name -> "bone" | "head", for the nodes that are not muscles */
  kinds,
  /** muscle ids with no layer, kept so the app can say so instead of guessing */
  unlayered,
  /** clip slug -> duration, phases and equipment props */
  clips,
}

await writeFile(path.join(root, "lib/taz/anatomy-rig-index.json"), `${JSON.stringify(index, null, 1)}\n`)

const s = index.stats
console.log(
  `anatomy rig index: ${s.muscleNodes} muscle nodes over ${s.muscles} muscles -> ` +
  `${s.layered} mapped to ${s.layers} layers, ${s.unlayered} left neutral; ${s.clips} clips.`,
)
