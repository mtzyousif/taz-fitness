#!/usr/bin/env node
/**
 * The segmental calculator's assertions, written before the module exists.
 *
 * The refusals come first on purpose. The value of this surface is not the numbers it prints; it
 * is the ones it declines to print, and a check that only exercises the happy path would let a
 * rounded guess ship. So: no log means no band anywhere, a layer the library cannot lead with
 * gets no number at all, a layer the plan does not ask for gets none either, and there is no
 * body-fat percentage or muscle-mass figure anywhere in the output, ever.
 *
 * After the refusals, the arithmetic: a band compares what was logged against what the plan asked
 * for and against the level's targetBand range, the confidence follows the evidence, and a
 * movement that only assists a layer never adds to that layer's sets.
 *
 * Usage: node tools/segmental-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "segcheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

function eq(what, got, want) {
  checks++
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++
    console.log(`  FAIL ${what}\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)
  }
}

function ok(what, cond, detail) {
  checks++
  if (!cond) {
    failures++
    console.log(`  FAIL ${what}${detail ? `\n        ${detail}` : ""}`)
  }
}

const DAY = 86400000

/** Every module this file requires from the compiled tree, as its TypeScript source. */
function modulesRequired() {
  const source = readFileSync(new URL(import.meta.url), "utf8")
  const found = new Set()
  for (const match of source.matchAll(/join\(out, "e", "([^"]+\.js)"\)/g)) {
    found.add(join(process.cwd(), match[1].replace(/\.js$/, ".ts")))
  }
  return [...found]
}

try {
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: join(out, "e"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    // Compiled from the modules this harness requires, not a hand-written list: the list went
    // stale when the premium removal dropped entitlements from the import graph, and the check
    // then failed with MODULE_NOT_FOUND instead of running its assertions.
    files: modulesRequired(),
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  const Module = require("node:module")
  const origResolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === "string" && request.startsWith("@/")) {
      const base = join(out, "e", request.slice(2))
      return origResolve.call(this, request.endsWith(".json") ? base : base + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const seg = require(join(out, "e", "lib/taz/segmental.js"))
  const data = require(join(out, "e", "lib/taz/data.js"))
  const muscles = require(join(out, "e", "lib/taz/muscles.js"))
  const eng = require(join(out, "e", "lib/coach/engine.js"))
  const know = require(join(out, "e", "lib/coach/knowledge.js"))
  const ent = require(join(out, "e", "lib/taz/entitlements.js"))

  const now = Date.parse("2026-12-21T07:00:00+02:00")
  const base = {
    onboarded: true, injuries: [], equipment: "gym",
    equipmentItems: ["bodyweight", "machine", "bench", "barbell", "dumbbell", "pullup_bar"],
    weight: 80, body: { age: 30, sex: "male", heightCm: 178 },
    level: "beginner", goal: "general", targetDate: "2027-03-01",
    plan: { setDelta: 0, cardio: false }, createdAt: now,
  }
  const answers = {
    goal: "general", daysPerWeek: 3, sessionMinutes: 45,
    experience: "beginner", sleepHours: 7, activity: "moderate", diet: "none",
  }
  const profile = base
  const program = eng.buildProgram(answers, profile, know.DEFAULT_KNOWLEDGE)
  const pool = eng.exercisesForProfile(profile, know.DEFAULT_KNOWLEDGE)
  const landmark = know.DEFAULT_KNOWLEDGE.volume.find((v) => v.level === profile.level)
  const targetBand = landmark.setsPerWeek

  const report = (logs, opts = {}) =>
    seg.segmentalReport({
      program: opts.program ?? program,
      pool,
      logs,
      targetBand,
      now,
      ...opts.extra,
    })

  const entry = (exerciseId, sets, daysAgo, unit = "reps") => ({
    id: `${exerciseId}-${daysAgo}-${sets}`, at: now - daysAgo * DAY, exerciseId, sets, reps: 10, unit, energy: 10,
  })
  const region = (r, layer) => r.regions.find((x) => x.layer === layer)

  // ===== the refusals, first =============================================================
  const empty = report([])
  eq("an empty log produces no band anywhere", empty.regions.filter((r) => r.band !== null), [])
  eq("and every layer the library and the plan do cover says the log is what is missing",
     [...new Set(empty.regions.filter((r) => r.refusal === "no_log" || r.refusal === null).map((r) => r.refusal))], ["no_log"])
  ok("with the empty log, the only other refusals are the structural ones",
     empty.regions.every((r) => ["no_log", "no_movement", "not_in_plan"].includes(r.refusal)), JSON.stringify([...new Set(empty.regions.map((r) => r.refusal))]))
  eq("an empty log reports no entries", [empty.window.entries, empty.window.coveredDays], [0, 0])

  const noMovement = empty.regions.filter((r) => r.refusal === "no_movement").map((r) => r.layer)
  ok("the two layers no movement in the library leads are named", ["hip-flexors", "shins"].every((l) => noMovement.includes(l)),
     `no_movement: ${JSON.stringify(noMovement)}`)
  const noMoveRegions = empty.regions.filter((r) => r.refusal === "no_movement")
  eq("and they print no target at all", noMoveRegions.map((r) => r.plannedSets), noMoveRegions.map(() => 0))

  const squatOnly = { days: [{ exercises: [{ id: "squat", sets: 3 }] }] }
  const oneMove = report([entry("squat", 3, 1)], { program: squatOnly })
  const notPlanned = oneMove.regions.filter((r) => r.refusal === "not_in_plan").map((r) => r.layer)
  const squatLeads = data.getExercise("squat").muscles
  const ledBySquat = Object.entries(squatLeads).filter(([, v]) => v === Math.max(...Object.values(squatLeads))).map(([k]) => k)
  const noMoveCount = oneMove.regions.filter((r) => r.refusal === "no_movement").length
  eq("a plan that asks for one movement gives every other layer no number",
     notPlanned.length, 22 - noMoveCount - ledBySquat.length)
  eq("and the layer that movement leads is not among them", notPlanned.filter((l) => ledBySquat.includes(l)), [])

  const keys = []
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { keys.push(k); walk(x) }
  }
  walk(oneMove)
  eq("no key in the report offers a fat percentage or a muscle mass", keys.filter((k) => /fat|percent|mass|kilo|weight/i.test(k)), [])
  eq("and the report says the composition claim is not supported", oneMove.composition.supported, false)
  eq("with the reason being the measurement the app does not hold", oneMove.composition.needs, "measurement")

  // ===== the arithmetic =================================================================
  const quadPlan = region(oneMove, "quads").plannedSets
  eq("the plan's sets for the quads are the squat's three", quadPlan, 3)
  eq("a logged three sets meets a plan of three", region(oneMove, "quads").band, "met")
  const short = report([entry("squat", 2, 1)])
  eq("two sets against a plan of three is short", region(short, "quads").band, "short")
  const over = report([entry("squat", targetBand[1] + 1, 1)], { program: squatOnly })
  eq("more sets than the level's targetBand ceiling is over", region(over, "quads").band, "over")
  const none = report([entry("squat", 3, 1)])
  eq("a layer with no logged work while other work was logged is none, not a refusal",
     region(none, "lats").band, "none")
  eq("and it carries no refusal", region(none, "lats").refusal, null)

  // assist work never becomes direct work
  const pushup = data.getExercise("pushup")
  const pushupStrong = Object.entries(pushup.muscles).filter(([, v]) => v === Math.max(...Object.values(pushup.muscles))).map(([k]) => k)
  const assistLayer = Object.keys(pushup.muscles).find((l) => !pushupStrong.includes(l))
  const assist = report([entry("pushup", 3, 1)])
  eq("the push-up's own layer gets the sets", region(assist, pushupStrong[0]).sets, 3)
  eq("a layer it only assists gets them as assist, not as sets", region(assist, assistLayer).sets, 0)
  eq("but the assist work is still reported", region(assist, assistLayer).assistSets, 3)

  // the window
  eq("an entry outside the window is not counted", report([entry("squat", 3, 8)]).window.entries, 0)
  eq("an entry exactly on the boundary is counted", report([entry("squat", 3, 7)]).window.entries, 1)
  eq("a future-dated entry is not counted", report([{ ...entry("squat", 3, 0), at: now + DAY }]).window.entries, 0)
  eq("an unknown exercise id is counted as unknown, not attributed",
     [report([entry("not-a-movement", 3, 1)]).window.unknownEntries, report([entry("not-a-movement", 3, 1)]).window.entries], [1, 0])
  eq("a zero-set entry is not evidence", report([entry("squat", 0, 1)]).window.entries, 0)
  eq("a hold counts as a set", region(report([entry("squat", 3, 1, "seconds")]), "quads").sets, 3)

  // the invariant: nothing is invented between the log and the regions
  const mixed = report([
    entry("squat", 3, 1), entry("pushup", 4, 2), entry("dbrow", 3, 3), entry("plank", 2, 4, "seconds"),
  ])
  const logged = 3 + 4 + 3 + 2
  const claimed = mixed.regions.reduce((n, r) => n + r.sets, 0)
  eq("the regions claim exactly the sets the log holds", claimed, logged)
  ok("and no region claims more than the log holds", mixed.regions.every((r) => r.sets <= logged), `max ${Math.max(...mixed.regions.map((r) => r.sets))}`)

  // ===== confidence =====================================================================
  eq("one entry is low confidence", region(report([entry("squat", 3, 1)]), "quads").confidence, "low")
  const week = report([entry("squat", 3, 7), entry("squat", 3, 3), entry("squat", 3, 1)])
  eq("three sessions across a full week is moderate", region(week, "quads").confidence, "moderate")
  eq("seven days of history is what a full week means", week.window.coveredDays, 7)
  const thin = report([entry("squat", 3, 2), entry("squat", 3, 1), entry("squat", 3, 0)])
  eq("three sessions in two days of history is not a week", [thin.window.coveredDays, region(thin, "quads").confidence], [2, "low"])
  eq("nothing is ever called high", [...new Set([...week.regions, ...thin.regions, ...mixed.regions].map((r) => r.confidence))].includes("high"), false)
  eq("and the ceiling is stated", week.confidenceCeiling, "moderate")

  // ===== the shape of the report ========================================================
  eq("all 22 layers appear, in the canonical order", report([]).regions.map((r) => r.layer), muscles.MUSCLE_LAYERS)
  eq("the unit is the muscle layer", report([]).unit, "muscle_layer")
  eq("there is no left or right in this model", report([]).laterality, false)

  // ===== what is behind =================================================================
  const behind = report([entry("squat", 3, 1)])
  ok("a layer the plan asked for and the log did not deliver is behind", behind.behind.includes("lats"),
     `behind: ${JSON.stringify(behind.behind)}`)
  const metOrOver = behind.regions.filter((r) => r.band === "met" || r.band === "over").map((r) => r.layer)
  eq("and nothing that met or beat the plan is behind", behind.behind.filter((l) => metOrOver.includes(l)), [])
  eq("behind is exactly the short and none regions",
     behind.behind.slice().sort(), behind.regions.filter((r) => r.band === "short" || r.band === "none").map((r) => r.layer).sort())

  // ===== the plan's own gap =============================================================
  // The plan is the target, but it is not the evidence: a plan can ask for less than the level's
  // targetBand floor. That is a fact about the plan and is reported as one.
  const thinPlan = report([entry("squat", 3, 1)])
  eq("the targetBand range is carried in the report", thinPlan.targetBand, targetBand)
  const asks = thinPlan.regions.filter((r) => r.refusal === null && r.plannedSets > 0)
  eq("every layer the plan asks for below the bottom of the band is named",
     thinPlan.planBelowBand.slice().sort(),
     asks.filter((r) => r.plannedSets < targetBand[0]).map((r) => r.layer).sort())
  eq("and nothing else is", thinPlan.planBelowBand.filter((l) => (region(thinPlan, l)?.plannedSets ?? 0) === 0), [])
  eq("a layer the plan does not ask for is never called thin",
     thinPlan.planBelowBand.filter((l) => (region(thinPlan, l)?.refusal ?? null) !== null), [])
  eq("and no layer with a full plan is called thin",
     thinPlan.planBelowBand.filter((l) => (region(thinPlan, l)?.plannedSets ?? 0) >= targetBand[0]), [])

  // ===== the gate =======================================================================
  eq("the surface answers yes: this build has one tier", [ent.can({}, "segmental_map"), ent.can(null, "segmental_map")], [true, true])

  // ===== what the card would print, for one real profile ================================
  const sample = report([
    entry("squat", 3, 6), entry("squat", 3, 3), entry("squat", 3, 1),
    entry("pushup", 3, 5), entry("pushup", 3, 2),
    entry("dbrow", 3, 4),
  ])
  console.log("\nWhat the card would print - 30 y/o, 80 kg, beginner, gym, three days, six entries in a week:")
  console.log("  layer              plan  sets  assist  band      confidence")
  for (const r of sample.regions) {
    console.log(
      `  ${r.layer.padEnd(18)} ${String(r.plannedSets).padStart(4)}  ${String(r.sets).padStart(4)}  ` +
      `${String(r.assistSets).padStart(6)}  ${(r.band ?? "(" + r.refusal + ")").padEnd(9)} ${r.confidence}`,
    )
  }
  console.log(`  behind: ${sample.behind.join(", ") || "nothing"}`)
  console.log(`  window: ${sample.window.entries} entries, ${sample.window.coveredDays}/${sample.window.days} days covered`)

  console.log(`\nSEGMENTAL: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
