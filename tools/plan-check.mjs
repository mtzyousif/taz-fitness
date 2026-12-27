#!/usr/bin/env node
/**
 * The plan's assertions, written before the plan module exists so the failing list is the
 * record of what is wrong today.
 *
 * These are constraints, not tuning: pulling at least matches pressing, pressing is capped by
 * count as well as by sets, volume falls inside a bound for the level, effort varies by role
 * and position, and a finisher is actually a finisher.
 *
 * The movement-pattern map lives here for now. It belongs in the generated data next to the
 * load tables, and it moves there when the selection loop reads it.
 *
 * Usage: node tools/plan-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "plancheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

function eq(what, got, want) {
  checks++
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++
    console.log(`  FAIL ${what}\n        got ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)
  }
}

// ---------- movement patterns ----------
// press = the arm drives the load away from the body; pull = the arm draws it in.
const PRESS = new Set([
  "pushup", "inclinpushup", "declinepushup", "diamondpushup", "closegrippushup", "pikepushup",
  "benchpress", "dbbenchpress", "machinechestpress", "bandbenchpress", "shoulderpress",
  "machineshoulderpress", "bandshoulderpress", "chairdip", "benchdip",
])
const PULL = new Set([
  "dbrow", "barbellrow", "bandrow", "invertedrow", "latpulldown", "machinerow", "cablerow",
  "pullup", "chinup", "bandpulldown",
])
// a warm-up move is not conditioning, whatever the catalogue says
const WARMUP_ONLY = new Set(["jumpingjack"])

const PROFILES = []
for (const level of ["beginner", "intermediate", "advanced"]) {
  for (const goal of ["strength", "general", "fat_loss", "endurance"]) {
    PROFILES.push({
      onboarded: true, injuries: [], equipment: "gym",
      equipmentItems: ["bodyweight", "machine", "bench", "barbell", "dumbbell", "pullup_bar"],
      weight: 80, body: { age: 30, sex: "male", heightCm: 178 }, level, goal,
      targetDate: "2027-03-01", plan: { setDelta: 0, cardio: false }, createdAt: Date.now(),
    })
  }
}

// the preview demo's shape too: a home setup with bands, dumbbells, a bar and a bench
PROFILES.push({
  onboarded: true, injuries: [{ region: "back", severity: "moderate" }], equipment: "home",
  equipmentItems: ["bodyweight", "band", "dumbbell", "barbell", "bench"],
  weight: 78, body: { age: 34, sex: "male", heightCm: 178 }, level: "intermediate", goal: "strength",
  targetDate: "2027-03-01", plan: { setDelta: 0, cardio: false }, createdAt: Date.now(),
  answers: { goal: "strength", daysPerWeek: 4, sessionMinutes: 50, experience: "intermediate", sleepHours: 7.5, activity: "moderate", diet: "none" },
})

/**
 * Sets per exercise, from TRAINING-LOAD-SPEC §2.1 ([S1] A, [S3] A): untrained 1-3, beginner
 * 2-4, intermediate 2-4, advanced 2-4. Sourced, unlike the bound this replaces, which was
 * derived from the plan's own landmark numbers and could therefore never fail.
 *
 * TOTAL volume per session is deliberately NOT asserted: nothing in the repo supports a
 * per-session total from the literature, and inventing one would be the same circular move.
 * The weekly totals are printed below as information, not as a pass.
 */

try {
  const engineOut = join(out, "engine")
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: engineOut, module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [
      join(process.cwd(), "lib/coach/plan.ts"),
      join(process.cwd(), "lib/coach/engine.ts"),
      join(process.cwd(), "lib/taz/segmental.ts"),
    ],
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  const Module = require("node:module")
  const origResolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === "string" && request.startsWith("@/")) {
      const base = join(engineOut, request.slice(2))
      return origResolve.call(this, request.endsWith(".json") ? base : base + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const { programFor } = require(join(engineOut, "lib/coach/plan.js"))
  const seg = require(join(engineOut, "lib/taz/segmental.js"))
  const KNOWLEDGE = require(join(engineOut, "lib/coach/knowledge.js")).DEFAULT_KNOWLEDGE

  function warn(msg) { warnings.push(msg) }

  const warnings = []
  const pressSessions = []
  const unbalanced = []
  const overCount = []
  const outOfBounds = []
  const flatRpe = []
  const badFinishers = []

  const SETS_PER_EXERCISE = { beginner: [1, 4], intermediate: [2, 4], advanced: [2, 4] }

  /**
   * Documented exceptions to the general ceiling. An entry may only raise the ceiling for a
   * named role, goal and level, and it must carry the citation that supports it - the check
   * fails on an exception with no citation, so "5 sets because the code multiplied" and
   * "5 sets on a primary compound in a strength block, cited" can never be the same fact.
   *
   * Empty on purpose: nothing in the repo supports five sets on a primary compound. If a
   * source arrives, it goes here with its name and the ceiling moves for exactly that case.
   */
  const SET_EXCEPTIONS = []
  const weeklyVolume = []

  for (const profile of PROFILES) {
    const prog = programFor(profile)
    const tag = `${profile.level}/${profile.goal}`
    for (const day of prog.days) {
      const work = day.exercises ?? []
      const finishers = day.finishers ?? []
      const press = work.filter((x) => PRESS.has(x.id))
      const pull = work.filter((x) => PULL.has(x.id))
      const pressSets = press.reduce((n, x) => n + x.sets, 0)
      const pullSets = pull.reduce((n, x) => n + x.sets, 0)
      const totalSets = work.reduce((n, x) => n + x.sets, 0)

      if (press.length > 2) overCount.push(`${tag} day ${day.weekday}: ${press.length} presses (${press.map((x) => x.id).join(", ")})`)
      if (pullSets < pressSets) unbalanced.push(`${tag} day ${day.weekday}: press ${pressSets} sets vs pull ${pullSets}`)
      if (pressSets > 0) pressSessions.push(`${tag} day ${day.weekday}: press ${pressSets} sets`)

      const [lo, hi] = SETS_PER_EXERCISE[profile.level]
      for (const x of work) {
        const ex = SET_EXCEPTIONS.find(
          (e) => e.role === x.role && e.goal === profile.goal && e.level === profile.level,
        )
        if (ex && !ex.citation) {
          outOfBounds.push(`${tag} day ${day.weekday}: ${x.id} has an exception with no citation`)
        }
        const ceiling = ex ? Math.max(hi, ex.maxSets) : hi
        if (x.sets < lo || x.sets > ceiling) {
          outOfBounds.push(`${tag} day ${day.weekday}: ${x.id} at ${x.sets} sets, guideline ${lo}-${ceiling}`)
        }
      }
      if (finishers.length > 0 && work.length < 2) {
        outOfBounds.push(`${tag} day ${day.weekday}: conditioning is the session (${work.length} work movements)`)
      }
      if (finishers.some((f) => work.some((x) => x.id === f.id))) {
        outOfBounds.push(`${tag} day ${day.weekday}: a finisher also appears in the work list`)
      }

      const rpes = work.map((x) => x.rpe)
      if (new Set(rpes).size < 2) flatRpe.push(`${tag} day ${day.weekday}: every movement at RPE ${rpes[0]}`)

      for (const f of finishers) {
        if (WARMUP_ONLY.has(f.id)) badFinishers.push(`${tag} day ${day.weekday}: ${f.id} is a warm-up, not a finisher`)
      }
    }
  }

  // 0. the plan buttons do something, and the message cannot lie
  const base = PROFILES[1]
  const normal = programFor({ ...base, plan: { setDelta: 0, cardio: false } })
  const easier = programFor({ ...base, plan: { setDelta: -1, cardio: false } })
  const harder = programFor({ ...base, plan: { setDelta: 1, cardio: false } })
  const cardio = programFor({ ...base, plan: { setDelta: 0, cardio: true } })
  const sum = (p, f) => p.days.reduce((n, d) => n + (d.exercises ?? []).reduce((m, x) => m + f(x), 0), 0)
  const finCount = (p) => p.days.reduce((n, d) => n + (d.finishers ?? []).length, 0)
  eq("'make it easier' takes sets off the plan", sum(easier, (x) => x.sets) < sum(normal, (x) => x.sets), true)
  eq("'make it easier' leaves the reps where the module put them", sum(easier, (x) => x.reps), sum(normal, (x) => x.reps))
  eq("'make it harder' adds sets", sum(harder, (x) => x.sets) > sum(normal, (x) => x.sets), true)
  eq("'add cardio' adds conditioning to every day", finCount(cardio) > finCount(normal), true)
  eq("and the message is only claimed when a second conditioning movement exists", finCount(cardio) === cardio.days.length * 2, true)

  // 0b. the rep range has one owner: every rep-counted movement sits inside the module's range
  const REP_RANGE = { beginner: [8, 12], intermediate: [8, 12], advanced: [8, 12] }
  const outsideRange = []
  for (const profile of PROFILES) {
    const prog = programFor(profile)
    const [lo, hi] = REP_RANGE[profile.level]
    for (const day of prog.days) {
      for (const x of [...(day.exercises ?? []), ...(day.finishers ?? [])]) {
        if (x.unit !== "reps") continue
        if (x.reps < lo || x.reps > hi) {
          outsideRange.push(`${profile.level}/${profile.goal} day ${day.weekday}: ${x.id} at ${x.reps} reps, range ${lo}-${hi}`)
        }
      }
    }
  }
  eq("no movement is prescribed outside the module's rep range", outsideRange.slice(0, 6), [])
  // and a duration is never rendered as a rep count
  const badHolds = []
  for (const profile of PROFILES) {
    for (const day of programFor(profile).days) {
      for (const x of [...(day.exercises ?? []), ...(day.finishers ?? [])]) {
        if (x.unit === "seconds" && (x.reps < 10 || x.reps > 600)) {
          badHolds.push(`${profile.level}/${profile.goal} day ${day.weekday}: ${x.id} at ${x.reps}s`)
        }
      }
    }
  }
  eq("every hold is a plausible duration", badHolds.slice(0, 6), [])

  // 1. pulling at least matches pressing, every session
  eq("every session pulls at least as much as it presses", unbalanced.slice(0, 6), [])
  // 2. pressing is capped by count, not only by sets
  eq("no session has more than two pressing movements", overCount.slice(0, 6), [])
  // 3. volume falls inside a bound for the level
  eq("sets per exercise stay inside the guideline range, and a finisher is never the session",
     outOfBounds.slice(0, 6), [])
  // 4. effort varies by movement and position
  eq("effort varies within a session", flatRpe.slice(0, 6), [])
  // 5. a finisher is a finisher
  eq("no warm-up move is prescribed as a finisher", badFinishers.slice(0, 6), [])

  // 6-9. weekly volume per muscle: TRAINING-LOAD-SPEC §6.6, the four checks in its own order.
  // The band and the coverage come from the knowledge base, the direct and indirect sets from the
  // segmental module's own functions, so the plan suite and the card cannot disagree about what the
  // plan asked for. Asserted on the case §6.6 names - a three-day beginner plan - and printed for
  // every other profile, because the intermediate and advanced plans do not meet it yet.
  const LAYER_REGION = {
    lats: "back", rhomboids: "back", "lower-back": "back",
    traps: "neck_shoulders", neck: "neck_shoulders", "anterior-deltoid": "neck_shoulders",
    "lateral-deltoid": "neck_shoulders", "posterior-deltoid": "neck_shoulders",
  }
  const MAJORS = ["quads", "glutes", "back", "chest"]
  const coverageFails = []
  const bandFails = []
  const distributionFails = []
  const weeklyLines = []
  for (const profile of PROFILES) {
    const prog = programFor(profile)
    const direct = seg.plannedLayerSets(prog)
    const assist = seg.plannedAssistSets(prog)
    const lm = KNOWLEDGE.volume.find((v) => v.level === profile.level)
    const days = prog.answers?.daysPerWeek ?? 3
    const byRegion = {}
    for (const [layer, n] of direct) {
      const r = LAYER_REGION[layer] ?? layer
      byRegion[r] = (byRegion[r] ?? 0) + n
    }
    const trained = [...direct.values()].sort((a, b) => a - b)
    const median = trained.length === 0 ? 0
      : trained.length % 2 ? trained[(trained.length - 1) / 2]
      : (trained[trained.length / 2 - 1] + trained[trained.length / 2]) / 2
    const max = trained.length ? trained[trained.length - 1] : 0
    const tag = `${profile.level}/${profile.goal}`
    const indirect = [...assist.values()].reduce((n, x) => n + x, 0)
    weeklyLines.push(
      `${tag}: ${direct.size} layers direct, ${MAJORS.map((m) => `${m} ${byRegion[m] ?? 0}`).join(", ")}, ` +
      `max ${max} vs median ${median}, ${indirect} indirect sets not counted`,
    )
    const specCase = days === 3 && profile.level === "beginner"
    if (specCase) {
      if (direct.size < lm.coverageLayers) coverageFails.push(`${tag}: ${direct.size} layers, band wants ${lm.coverageLayers}`)
      for (const m of MAJORS) {
        const n = byRegion[m] ?? 0
        if (n < lm.setsPerWeek[0]) bandFails.push(`${tag}: ${m} at ${n} direct sets, band starts at ${lm.setsPerWeek[0]}`)
        else if (n < lm.majorGroupSets[0]) bandFails.push(`${tag}: ${m} at ${n} direct sets, below the major-group minimum ${lm.majorGroupSets[0]}`)
        else if (n > lm.majorGroupSets[1]) bandFails.push(`${tag}: ${m} at ${n} direct sets, above the band top ${lm.majorGroupSets[1]}`)
      }
      if (max > 2 * median) distributionFails.push(`${tag}: ${max} sets against a median of ${median}`)
    } else {
      warn(`${tag}: ${days}-day plan, ${direct.size} layers (band wants ${lm.coverageLayers}), max ${max} vs median ${median} - printed, not asserted`)
    }
  }
  // 1. coverage
  eq("coverage: a three-day beginner plan gives direct work to at least 8 muscle layers", coverageFails, [])
  // 2. the band, both ends of it. The top was a printed warning until now, so a beginner plan
  // prescribing 15 direct back sets against a band top of 9 passed this suite.
  eq("band: every major group sits inside the level band in direct sets, top as well as bottom", bandFails, [])
  // 3. distribution
  eq("distribution: no trained muscle carries more than twice the median", distributionFails, [])
  // 4. indirect volume is a separate number, at no credit
  const pushOnly = { days: [{ exercises: [{ id: "pushup", sets: 3 }] }] }
  eq("indirect work is counted apart and never added to the direct number",
     [seg.plannedLayerSets(pushOnly).get("chest"), seg.plannedLayerSets(pushOnly).get("triceps") ?? 0, seg.plannedAssistSets(pushOnly).get("triceps")],
     [3, 0, 3])

  console.log("\nWeekly volume per muscle (spec §6.6), printed for every profile:")
  for (const line of weeklyLines) console.log(`  ${line}`)
  if (warnings.length) {
    console.log("\nWarnings (printed, not failing):")
    for (const w of warnings) console.log(`  ${w}`)
  }

  console.log(`\nPLAN: ${failures === 0 ? "OK" : "FAIL"} (${checks} constraints, ${failures} failing, ${PROFILES.length} profiles)`)
  if (failures > 0) {
    console.log("\nThe failing list is the record of what is wrong today. It is meant to fail until the")
    console.log("selection module owns patterns, sets, effort and finishers.")
    process.exitCode = 1
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}
