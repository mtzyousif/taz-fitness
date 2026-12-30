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
 *   assets/anatomy/body.rig.glb       muscle.fyi's rigged model: a build input, never shipped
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

/**
 * The model itself, as it ships. The manifest describes the muscles, the bones and the head; it
 * does not describe everything the file contains. This reads the glTF JSON chunk so the index can
 * name the meshes the manifest leaves out, instead of letting them reach the viewer unlabelled.
 */
async function readModel(file) {
  const glb = await readFile(path.join(root, file))
  if (glb.length < 12 || glb.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a GLB`)
  for (let offset = 12; offset + 8 <= glb.length;) {
    const length = glb.readUInt32LE(offset)
    const type = glb.readUInt32LE(offset + 4)
    if (type === 0x4e4f534a) return JSON.parse(glb.subarray(offset + 8, offset + 8 + length).toString("utf8"))
    offset += 8 + length
  }
  throw new Error(`${file} carries no glTF JSON chunk`)
}

const manifest = await read("public/anatomy/manifest.json")
const map = await read("lib/taz/anatomy-layer-map.json")
// The model the manifest describes is a build input, not a shipped file: it carries the 191 muscle
// meshes the mask is baked from, and 12.9 MB of it has no business in the app bundle. It lives under
// assets/, next to the note that says so.
const model = await readModel("assets/anatomy/body.rig.glb")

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

/**
 * Everything in the model that is neither a muscle, a bone nor the head. Today that is one node:
 * the shorts garment this project added to muscle.fyi's file. It is listed so the app can draw it
 * and never highlight it, and the check below makes a garment that could reach the muscle index a
 * build error rather than a red garment in the browser.
 */
const manifestNodes = new Set(manifest.nodes.map((record) => record.node))
const garments = []
for (const node of model.nodes ?? []) {
  const kind = node.extras?.kind
  if (typeof node.mesh !== "number" || !kind) continue
  if (kind === "muscle" || kind === "bone" || kind === "head") continue
  const primitives = model.meshes?.[node.mesh]?.primitives ?? []
  const material = primitives.map((p) => model.materials?.[p.material]?.name).find(Boolean) ?? null
  garments.push({ node: node.name, kind, id: node.extras?.id ?? node.name, material })
  if (manifestNodes.has(node.name) || node.name in nodes) {
    throw new Error(
      `the model's ${kind} node "${node.name}" is also in the manifest's muscle list. ` +
      `A garment must never reach the muscle index: rename the node or fix the manifest.`,
    )
  }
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
    garments: garments.length,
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
  /** meshes in the model the manifest does not describe: drawn as they are, never highlighted */
  garments,
  /** muscle ids with no layer, kept so the app can say so instead of guessing */
  unlayered,
  /** clip slug -> duration, phases and equipment props */
  clips,
}

await writeFile(path.join(root, "lib/taz/anatomy-rig-index.json"), `${JSON.stringify(index, null, 1)}\n`)

const s = index.stats
console.log(
  `anatomy rig index: ${s.muscleNodes} muscle nodes over ${s.muscles} muscles -> ` +
  `${s.layered} mapped to ${s.layers} layers, ${s.unlayered} left neutral; ${s.clips} clips; ` +
  `${s.garments} garment mesh(es) outside the manifest.`,
)
