#!/usr/bin/env node
/**
 * The muscle map is the feature: it is what the figure colours and it is what the app tells a
 * user a movement works. This check exists because five maps contradicted their own cues and
 * nothing caught it (docs/decisions/2026-12-21-muscle-map-corrections.md). Each rule below is a
 * defect that shipped, not a style preference.
 *
 *   1. Canonical ids only, intensity in (0, 1]. The 22 layers are the whole vocabulary.
 *   2. `heat` is the collapse of `muscles` through the figure table. It is generated; if the two
 *      disagree, something was edited by hand and the plan's injury rules read a different map
 *      from the one the figure paints.
 *   3. No two records share a map unless the group is declared below with its reason. Every one
 *      of the five findings was a copied record, so a copy is the thing to catch: an undeclared
 *      duplicate fails, and a declaration whose members no longer match fails too, so the list
 *      cannot rot into a list of excuses.
 *   4. The five corrections, stated as rules about the movement rather than about one id, so a
 *      new row or hinge inherits the rule instead of the bug.
 *   5. The corrected maps, pinned exactly. Rules can be satisfied by a different set of numbers;
 *      these values are the ones the owner ruled on.
 *
 * Usage: node tools/muscle-map-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "musclecheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

function fail(msg) {
  failures++
  console.log("  FAIL " + msg)
}

function eq(what, got, want) {
  checks++
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fail(`${what}\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)
}

function ok(what, cond, detail) {
  checks++
  if (!cond) fail(`${what}${detail ? `\n        ${detail}` : ""}`)
}

/** sorted [layer, intensity] pairs, so two maps compare by what they say and not by key order */
const canon = (map) => Object.entries(map).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

/**
 * Groups that legitimately share a map, each with the reason it is not a copy. Membership is
 * exact: the members must still be identical, and no other pair may be.
 */
const DECLARED = [
  {
    ids: ["bandbenchpress", "dbbenchpress", "declinepushup", "machinechestpress"],
    why: "a chest press is chest and triceps on four different objects; the decline's extra anterior-deltoid work is arguable, not a copy error",
  },
  {
    ids: ["benchdip", "closegrippushup", "diamondpushup"],
    why: "one joint action - elbow extension from the chest - on the same two muscles",
  },
  {
    ids: ["dbsplitsquat", "splitsquat"],
    why: "the same movement with and without load",
  },
  {
    ids: ["machinehipadduction", "sidehipadduction"],
    why: "the same movement on two objects",
  },
  {
    ids: ["bandpulldown", "chinup", "pullup"],
    why: "lats and biceps at the same intensities; the supinated grip's extra biceps work has no id of its own in the 22-layer contract",
  },
  {
    ids: ["cycling", "run"],
    why: "cardio is a whole-body state with no layer of its own, so the map is a placeholder either way and the figure prints the whole-body note",
  },
  {
    ids: ["bandreversefly", "dbreardeltfly"],
    why: "the same movement on two objects",
  },
  {
    ids: ["bandbicepscurl", "barbellcurl", "dbcurl"],
    why: "one muscle, three grips; the biceps id carries all of it",
  },
  {
    ids: ["bandtricepsext", "dbtricepsext", "skullcrusher"],
    why: "one muscle, three positions",
  },
  {
    ids: ["bandhipabduction", "machinehipabduction"],
    why: "the same movement on two objects; the hamstrings share is the map's only abductor id",
  },
  {
    ids: ["bandshrug", "dbshrug"],
    why: "the same movement on two objects",
  },
  {
    ids: ["dbcalfraise", "seatedcalfraise"],
    why: "the soleus and the gastrocnemius share the calves id, so the map cannot differ",
  },
]

/** The rows, the hinges and the two isolation movements the audit named, by id. */
const ROW_FAMILY = ["barbellrow", "machinerow", "cablerow", "dbrow", "bandrow", "invertedrow"]

/** The five corrections the owner ruled on, with the values he was shown. */
const CORRECTED = {
  barbellrow: { lats: 0.7, rhomboids: 0.5, biceps: 0.4, "posterior-deltoid": 0.3, "lower-back": 0.3 },
  machinerow: { lats: 0.65, rhomboids: 0.5, biceps: 0.4, "posterior-deltoid": 0.3 },
  cablerow: { lats: 0.7, rhomboids: 0.45, biceps: 0.4, "posterior-deltoid": 0.3 },
  barbelldeadlift: { glutes: 0.8, quads: 0.65, "lower-back": 0.6, hamstrings: 0.4, forearms: 0.35, traps: 0.3 },
  dbsldl: { glutes: 0.85, hamstrings: 0.45, "lower-back": 0.35 },
  bandstifflegdeadlift: { hamstrings: 0.85, glutes: 0.6, "lower-back": 0.4 },
  bandpullthrough: { glutes: 0.9, hamstrings: 0.45, "lower-back": 0.3 },
  dbsidebend: { obliques: 0.9, abs: 0.35 },
  russiantwist: { obliques: 0.85, abs: 0.5 },
  hyperextension: { "lower-back": 0.85 },
  backextension: { "lower-back": 0.75, glutes: 0.4, hamstrings: 0.4 },
  dbhammercurl: { forearms: 0.7, biceps: 0.6 },
}

try {
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: join(out, "e"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [join(process.cwd(), "lib/taz/data.ts")],
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  const Module = require("node:module")
  const origResolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === "string" && request.startsWith("@/")) {
      return origResolve.call(this, join(out, "e", request.slice(2)) + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const data = require(join(out, "e", "lib/taz/data.js"))
  const all = data.EXERCISES
  const byId = new Map(all.map((e) => [e.id, e]))

  // The figure table is the source of truth for which layers exist and how they collapse.
  const figure = JSON.parse(readFileSync(join(process.cwd(), "data/catalogue/muscle-map.json"), "utf8")).figure
  const LAYERS = Object.keys(figure)
  const REGIONS = ["neck_shoulders", "arms", "chest", "back", "core", "glutes", "quads", "hamstrings", "calves", "feet"]

  // ---- 1. the contract ----------------------------------------------------------------
  ok("the catalogue loads", all.length === 87, `${all.length} records`)
  const badId = []
  const badValue = []
  const empty = []
  for (const e of all) {
    const map = e.muscles ?? {}
    if (Object.keys(map).length === 0) empty.push(e.id)
    for (const [layer, v] of Object.entries(map)) {
      if (!LAYERS.includes(layer)) badId.push(`${e.id}:${layer}`)
      if (!(typeof v === "number" && v > 0 && v <= 1)) badValue.push(`${e.id}:${layer}=${v}`)
    }
  }
  eq("every layer is one of the 22 in the figure contract", badId, [])
  eq("every intensity is inside (0, 1]", badValue, [])
  eq("every record carries at least one layer", empty, [])

  // ---- 2. heat is the generated collapse of the map -----------------------------------
  const heatDrift = []
  for (const e of all) {
    const want = {}
    for (const [layer, v] of Object.entries(e.muscles ?? {})) {
      const region = figure[layer]
      if (!region || !(v > 0)) continue
      want[region] = Math.max(want[region] ?? 0, v)
    }
    if (JSON.stringify(canon(want)) !== JSON.stringify(canon(e.heat ?? {}))) {
      heatDrift.push(`${e.id}: heat ${JSON.stringify(e.heat)} vs map ${JSON.stringify(want)}`)
    }
  }
  eq("heat is the map collapsed through the figure table", heatDrift, [])

  const badRegion = all.flatMap((e) => (e.regions ?? []).filter((r) => !REGIONS.includes(r)).map((r) => `${e.id}:${r}`))
  eq("every planning region is one of the ten", badRegion, [])

  // ---- 3. no undeclared identical maps -------------------------------------------------
  const groups = new Map()
  for (const e of all) {
    const key = JSON.stringify(canon(e.muscles ?? {}))
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(e.id)
  }
  const declaredKeys = new Set(DECLARED.map((d) => JSON.stringify([...d.ids].sort())))
  const undeclared = []
  const stale = []
  for (const [key, ids] of groups) {
    if (ids.length < 2) continue
    if (!declaredKeys.has(JSON.stringify([...ids].sort()))) undeclared.push(ids.join(", ") + " -> " + key)
  }
  for (const d of DECLARED) {
    const members = d.ids.map((id) => byId.get(id))
    if (members.some((m) => !m)) { stale.push(`${d.ids.join(", ")}: unknown id`); continue }
    const keys = new Set(members.map((m) => JSON.stringify(canon(m.muscles ?? {}))))
    if (keys.size !== 1) stale.push(`${d.ids.join(", ")}: no longer identical (${d.why})`)
  }
  eq("no two records share a map unless the group is declared", undeclared, [])
  eq("every declared group is still identical and still exists", stale, [])

  // ---- 4. the five corrections as rules -------------------------------------------------
  // A1: a row pulls with the lats. Three of the six did not, which is how a barbell row and a
  // dumbbell row came to tell a user opposite things about the same movement.
  const rowWithoutLats = ROW_FAMILY.filter((id) => (byId.get(id)?.muscles?.lats ?? 0) < 0.6)
  eq("every row carries the lats at 0.6 or more", rowWithoutLats, [])

  // A2: a conventional deadlift off the floor is leg drive, and the map has to say so.
  ok("the conventional deadlift carries the quads", (byId.get("barbelldeadlift")?.muscles?.quads ?? 0) >= 0.6,
     `quads ${byId.get("barbelldeadlift")?.muscles?.quads}`)
  const deadliftMap = JSON.stringify(canon(byId.get("barbelldeadlift")?.muscles ?? {}))
  const hingeTwin = ["dbsldl", "bandstifflegdeadlift", "bandpullthrough"]
    .filter((id) => JSON.stringify(canon(byId.get(id)?.muscles ?? {})) === deadliftMap)
  eq("the deadlift does not share its map with a single-leg or band hinge", hingeTwin, [])

  // A3: lateral flexion is the obliques' job, and the side bend is not the twist.
  const sidebend = byId.get("dbsidebend")?.muscles ?? {}
  ok("the side bend is led by the obliques", (sidebend.obliques ?? 0) > (sidebend.abs ?? 0),
     `obliques ${sidebend.obliques}, abs ${sidebend.abs}`)
  eq("the side bend and the twist are no longer the same picture",
     JSON.stringify(canon(sidebend)) === JSON.stringify(canon(byId.get("russiantwist")?.muscles ?? {})), false)

  // A4: on the floor the legs never leave the ground, so there is no hip extension to map.
  const floor = byId.get("hyperextension")?.muscles ?? {}
  eq("the floor back extension carries no glute or hamstring work", [floor.glutes ?? 0, floor.hamstrings ?? 0], [0, 0])
  ok("the bench back extension keeps the hip extension", (byId.get("backextension")?.muscles?.glutes ?? 0) > 0,
     `glutes ${byId.get("backextension")?.muscles?.glutes}`)

  // A5: a neutral grip puts the brachioradialis at the centre of the curl, and the contract
  // carries it as `forearms`.
  const hammer = byId.get("dbhammercurl")?.muscles ?? {}
  ok("the hammer curl is led by the forearms", (hammer.forearms ?? 0) > (hammer.biceps ?? 0),
     `forearms ${hammer.forearms}, biceps ${hammer.biceps}`)
  eq("the hammer curl and the supinated curl are no longer the same picture",
     JSON.stringify(canon(hammer)) === JSON.stringify(canon(byId.get("dbcurl")?.muscles ?? {})), false)

  // ---- 5. the corrected maps, pinned ---------------------------------------------------
  for (const [id, want] of Object.entries(CORRECTED)) {
    const got = byId.get(id)?.muscles
    eq(`${id} carries the corrected map`, got ? canon(got) : null, canon(want))
  }

  console.log(`\nMUSCLE MAP: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks, ${all.length} records, ${DECLARED.length} declared identical groups)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
