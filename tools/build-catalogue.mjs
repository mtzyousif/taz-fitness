#!/usr/bin/env node
/**
 * Build the coach catalogue from the authored source files.
 *
 *   data/catalogue/source/*.json      what a person wrote: names and cues in six languages,
 *                                     difficulty, role, sets/reps, load, equipment, alternatives
 *   data/catalogue/dataset-extract.json  the licence-clean slice of hasaneyldrm/exercises-dataset
 *                                     used here (id, name, target, synergist muscles, equipment)
 *   data/catalogue/muscle-map.json    dataset target -> the figure's muscle layers
 *
 * Emits two generated TypeScript files. Both are committed, so a build never needs this script;
 * run it when the catalogue changes:  node tools/build-catalogue.mjs
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"))

const LANGS = ["en", "ar", "zh", "es", "hi", "fr"]
const ROLES = ["primary", "accessory", "core", "conditioning"]
const JOINTS = ["knee", "shoulder", "low_back", "wrist", "impact", "ankle"]
const ITEMS = ["bodyweight", "band", "dumbbell", "barbell", "bench", "machine", "pullup_bar"]
const REGIONS = ["neck_shoulders", "arms", "chest", "back", "core", "glutes", "quads", "hamstrings", "calves", "feet"]

const map = read("data/catalogue/muscle-map.json")
const FIGURE = map.figure
const LAYERS = Object.keys(FIGURE)
const extract = new Map(read("data/catalogue/dataset-extract.json").map((x) => [x.id, x]))
const sourceDir = "data/catalogue/source"
const source = readdirSync(join(root, sourceDir))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .flatMap((f) => read(join(sourceDir, f)))

// ids already in the hand-written knowledge base, so an alternative may point at them
const coreIds = new Set(
  [...readFileSync(join(root, "lib/coach/knowledge.ts"), "utf8").matchAll(/\{ id: "([a-z0-9]+)", primary:/g)].map((m) => m[1]),
)
const newIds = new Set(source.map((x) => x.id))
const knownId = (id) => newIds.has(id) || coreIds.has(id)

const problems = []
const seen = new Set()
const q = (s) => JSON.stringify(s)

const rows = source.map((x) => {
  const where = `catalogue entry ${x.id}`
  if (seen.has(x.id)) problems.push(`${where}: duplicate id`)
  seen.add(x.id)
  for (const lang of LANGS) {
    if (!x.name?.[lang]?.trim()) problems.push(`${where}: missing name.${lang}`)
    if (!x.steps?.[lang]?.trim()) problems.push(`${where}: missing steps.${lang}`)
  }
  if (!ROLES.includes(x.role)) problems.push(`${where}: bad role ${x.role}`)
  if (!["reps", "seconds"].includes(x.unit)) problems.push(`${where}: bad unit ${x.unit}`)
  if (!["home", "gym", "both"].includes(x.equipment)) problems.push(`${where}: bad equipment mode ${x.equipment}`)
  for (const j of x.jointLoad ?? []) if (!JOINTS.includes(j)) problems.push(`${where}: bad jointLoad ${j}`)
  for (const n of x.needs ?? []) if (!ITEMS.includes(n)) problems.push(`${where}: bad need ${n}`)
  for (const a of x.alternatives ?? []) if (!knownId(a)) problems.push(`${where}: alternative ${a} is not an exercise id`)
  const d = extract.get(x.source)
  if (!d) { problems.push(`${where}: source id ${x.source} not in dataset-extract`); return null }
  const layer = map.targets[d.target]
  if (!layer) { problems.push(`${where}: target "${d.target}" has no muscle layer mapping`); return null }
  if (layer.needsHeads && !x.layers) {
    problems.push(`${where}: target "${d.target}" is not precise enough to colour - name the layers in the source entry`)
    return null
  }

  // canonical muscle layers: the target's own layers first, then each synergist at its lower
  // intensity. A target with no layer at all (cardio) colours nothing, not even its synergists:
  // lighting up the legs for a run would be a plausible, wrong answer.
  //
  // A record may state its own `muscles` map instead, and then nothing is derived or merged on
  // top of it. The dataset's target and its synergist list cannot express what some cues
  // describe - a barbell row that pulls with the lats, a deadlift off the floor that is leg
  // drive, a floor back extension whose legs never leave the ground - and a half-merged map is
  // how the row family came to disagree with itself. The authored map is the record's answer;
  // see docs/decisions/2026-12-21-muscle-map-corrections.md.
  const muscles = x.muscles ? { ...x.muscles } : { ...(x.layers ?? layer.layers) }
  const secondary = []
  if (!x.muscles) for (const m of d.secondary_muscles) {
    if (!(m in map.secondary)) { problems.push(`${where}: secondary muscle "${m}" is not in the map`); continue }
    const hit = map.secondary[m]
    if (!hit) continue // deliberately dropped: no honest layer
    for (const [lid, v] of Object.entries(hit)) {
      if (!LAYERS.includes(lid)) { problems.push(`${where}: "${lid}" is not a canonical muscle layer`); continue }
      muscles[lid] = Math.max(muscles[lid] ?? 0, v)
    }
  }
  for (const lid of Object.keys(muscles)) {
    if (!LAYERS.includes(lid)) problems.push(`${where}: "${lid}" is not a canonical muscle layer`)
    const v = muscles[lid]
    if (!(typeof v === "number" && v > 0 && v <= 1)) problems.push(`${where}: "${lid}" intensity ${v} is not in (0, 1]`)
  }
  if (x.muscles && Object.keys(x.muscles).length === 0) problems.push(`${where}: muscles is empty`)
  // the drawing on screen today is coarser: collapse, and keep the regions the coach plans with
  const heat = {}
  const regions = [...layer.regions]
  for (const [lid, v] of Object.entries(muscles)) {
    const region = FIGURE[lid]
    if (!region) continue
    if (!REGIONS.includes(region)) problems.push(`${where}: ${region} is not a planning region`)
    heat[region] = Math.max(heat[region] ?? 0, v)
    if (!regions.includes(region)) regions.push(region)
  }
  return { x, d, layer, muscles, heat, regions, secondary }
}).filter(Boolean)

if (problems.length) {
  console.error(problems.join("\n"))
  console.error(`\n${problems.length} problem(s) - nothing written.`)
  process.exit(1)
}

const heatObj = (h) => `{ ${Object.entries(h).map(([k, v]) => `${q(k)}: ${v}`).join(", ")} }`
const arr = (a) => `[${a.map((s) => q(s)).join(", ")}]`

const exerciseRows = rows.map(({ x, d, muscles, heat, regions }) =>
  `  {\n` +
  `    id: ${q(x.id)},\n` +
  `    name: L(${LANGS.map((l) => q(x.name[l])).join(", ")}),\n` +
  `    regions: ${arr(regions)},\n` +
  `    muscles: ${heatObj(muscles)},\n` +
  `    heat: ${heatObj(heat)},\n` +
  `    equipment: ${q(x.equipment)}, difficulty: ${q(x.difficulty)},\n` +
  `    defaultSets: ${x.sets}, defaultReps: ${x.reps}, unit: ${q(x.unit)}, met: ${x.met},\n` +
  `    target: ${q(d.target)},\n` +
  `    instructions: L(${LANGS.map((l) => q(x.steps[l])).join(", ")}),\n` +
  `  },`).join("\n")

const knowledgeRows = rows.map(({ x, layer, secondary }) =>
  `  { id: ${q(x.id)}, primary: ${q(layer.regions[0])}, secondary: ${arr(secondary)}, role: ${q(x.role)}, ` +
  `jointLoad: ${arr(x.jointLoad ?? [])}, needs: ${arr(x.needs ?? ["bodyweight"])}, compound: ${x.compound}, ` +
  `met: ${x.met}, alternatives: ${arr(x.alternatives ?? [])} },`).join("\n")

writeFileSync(join(root, "lib/taz/exercises-catalogue.ts"),
`/**
 * Exercise records for the movements added from hasaneyldrm/exercises-dataset.
 *
 * GENERATED FILE - do not edit by hand. Regenerate with: node tools/build-catalogue.mjs
 * Authored source: data/catalogue/source/*.json (names and cues in six languages, difficulty,
 * role, sets/reps, joint load, equipment, alternatives). The dataset supplies what the movement
 * targets and which muscles assist, joined through data/catalogue/muscle-map.json.
 *
 * The dataset's DATA is MIT (see NOTICE). Its images and GIFs are not, and none is used,
 * referenced or shipped here: every record below is text only.
 */
import type { Exercise } from "./data"
import type { Lang } from "./i18n"

const L = (en: string, ar: string, zh: string, es: string, hi: string, fr: string): Record<Lang, string> =>
  ({ en, ar, zh, es, hi, fr })

export const CATALOGUE_EXERCISES: Exercise[] = [
${exerciseRows}
]
`)

writeFileSync(join(root, "lib/coach/catalogue.ts"),
`/**
 * Coach metadata for the catalogue movements.
 *
 * GENERATED FILE - do not edit by hand. Regenerate with: node tools/build-catalogue.mjs
 * Primary region and synergists are derived from the dataset's target and secondary muscles
 * through data/catalogue/muscle-map.json, so the figure and the plan can never disagree.
 */
import type { KnowledgeExercise } from "./knowledge"

export const CATALOGUE_KNOWLEDGE: KnowledgeExercise[] = [
${knowledgeRows}
]
`)

const byRole = {}
const byEquipment = {}
const byTarget = {}
for (const { x, d } of rows) {
  byRole[x.role] = (byRole[x.role] ?? 0) + 1
  byEquipment[x.needs.join("+")] = (byEquipment[x.needs.join("+")] ?? 0) + 1
  byTarget[d.target] = (byTarget[d.target] ?? 0) + 1
}
console.log(`${rows.length} catalogue movements written.`)
console.log("by role:", byRole)
console.log("by equipment:", byEquipment)
console.log("by target:", byTarget)
