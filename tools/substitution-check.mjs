#!/usr/bin/env node
/**
 * The injury substitution, and the defect that made a row open as a push-up.
 *
 * Reported from the preview build: clicking the barbell deadlift, the barbell row, the band row or
 * the lat pulldown opened the Push-up viewer. It was real, and the cause was the fallback in
 * `adaptExercise`: when a movement had no declared swap, it took the first movement in the pool that
 * shared ANY region with it and did not conflict. A row shares `arms` with a push-up, so every pull
 * in the library became a press for a profile with a back injury - 14 of the 87 movements, all of
 * them landing on a movement that trains a different region.
 *
 * The rule this check keeps: a substitution may only ever be a movement that LEADS with the same
 * region, and when there is none the movement is shown as it is with the conflict stated, because a
 * silent swap to the wrong movement is worse than an honest warning.
 *
 * Usage: node tools/substitution-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "subcheck-"))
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
      const base = join(out, "e", request.slice(2))
      return origResolve.call(this, request.endsWith(".json") ? base : base + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const d = require(join(out, "e", "lib/taz/data.js"))

  // the preview's own demo profile: a moderate back injury, which is what the tester was looking at
  const demo = {
    onboarded: true, injuries: [{ region: "back", severity: "moderate" }], equipment: "home",
    weight: 78, body: { age: 34, sex: "male", heightCm: 178 }, level: "intermediate", goal: "strength",
    targetDate: "2027-01-01", plan: { setDelta: 0, cardio: false },
    equipmentItems: ["bodyweight", "band", "dumbbell", "barbell", "bench"], createdAt: 1766000000000,
  }
  const pool = d.exercisesForMode("gym")

  // ---- the four movements the tester named -------------------------------------------------
  const named = ["barbelldeadlift", "barbellrow", "bandrow", "latpulldown"]
  for (const id of named) {
    const a = d.adaptationFor(d.getExercise(id), demo, pool)
    eq(`${id}: the movement the user clicked is still named in the result`, a.clicked.id, id)
    eq(`${id}: it does not open as a push-up`, a.shown.id === "pushup", false)
    eq(`${id}: and it stays in its own region`, d.primaryRegion(a.shown), d.primaryRegion(a.clicked))
  }

  // ---- the rule, over the whole library ---------------------------------------------------
  const crossed = []
  const stillConflicting = []
  for (const e of pool) {
    const a = d.adaptationFor(e, demo, pool)
    if (a.adapted && d.primaryRegion(a.shown) !== d.primaryRegion(e)) {
      crossed.push(`${e.id}->${a.shown.id} (${d.primaryRegion(e)} to ${d.primaryRegion(a.shown)})`)
    }
    if (a.adapted && d.conflicts(a.shown, d.injuryMap(demo))) stillConflicting.push(`${e.id}->${a.shown.id}`)
  }
  eq("no substitution leaves the movement's own region", crossed, [])
  eq("no substitution is itself a conflict", stillConflicting, [])

  // ---- the honest alternative to a substitution -------------------------------------------
  const row = d.adaptationFor(d.getExercise("barbellrow"), demo, pool)
  eq("a back injury leaves nothing in the library to replace a row with", row.adapted, false)
  eq("so the row is shown as it is", row.shown.id, "barbellrow")
  eq("with the conflict stated", row.conflicted, true)
  eq("and the injured region named", row.regions, ["back"])

  // ---- a movement with no conflict is left alone ------------------------------------------
  const curl = d.adaptationFor(d.getExercise("barbellcurl"), demo, pool)
  eq("an arm movement is not touched by a back injury", [curl.adapted, curl.conflicted], [false, false])
  eq("and nothing is reported about it", curl.regions, [])

  // ---- a profile with no injuries ---------------------------------------------------------
  const healthy = { ...demo, injuries: [] }
  const untouched = pool.filter((e) => {
    const a = d.adaptationFor(e, healthy, pool)
    return a.adapted || a.conflicted
  })
  eq("with no injuries nothing is adapted or flagged", untouched.map((e) => e.id), [])

  // ---- the old entry point still answers the same question --------------------------------
  const legacy = d.adaptExercise(d.getExercise("barbellrow"), demo, pool)
  eq("adaptExercise agrees with adaptationFor", [legacy.exercise.id, legacy.adapted], [row.shown.id, row.adapted])

  console.log(`\nSUBSTITUTION: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
