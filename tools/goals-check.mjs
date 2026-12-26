#!/usr/bin/env node
/**
 * The goals rollup's assertions. Small on purpose: two numbers, one of them an estimate, and
 * the arithmetic that produces them.
 *
 * Usage: node tools/goals-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "goalscheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

function eq(what, got, want) {
  checks++
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++
    console.log(`  FAIL ${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`)
  }
}

try {
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: join(out, "g"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [join(process.cwd(), "lib/taz/goals.ts")],
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  const Module = require("node:module")
  const origResolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === "string" && request.startsWith("@/")) {
      return origResolve.call(this, join(out, "g", request.slice(2)) + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const g = require(join(out, "g", "lib/taz/goals.js"))

  const entry = (over) => ({ id: "x", at: Date.now(), exerciseId: "squat", sets: 3, reps: 12, unit: "reps", energy: 40, ...over })

  // minutes come from sets and reps, never from a clock the app does not have
  eq("3x12 costs 3 sets of (12 reps x 3 s + 45 s)", Math.round(g.entryMinutes(entry({})) * 100) / 100, 4.05)
  eq("3x30 s hold costs 3 x (30 + 45)", Math.round(g.entryMinutes(entry({ unit: "seconds", reps: 30 })) * 100) / 100, 3.75)

  // the rollup only counts the day it is asked about
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86400000)
  const progress = {
    logs: [
      entry({ at: today.getTime(), energy: 40 }),
      entry({ at: today.getTime(), energy: 25 }),
      entry({ at: yesterday.getTime(), energy: 99 }),
    ],
  }
  const r = g.rollupForDay(progress, g.localDayKey(today.getTime()))
  eq("kcal sums the day's entries", r.kcal, 65)
  eq("entries counts the day's entries", r.entries, 2)
  eq("sets sums the day's sets", r.sets, 6)
  eq("minutes are the sum of the day's estimates", r.minutes, 8)
  eq("and yesterday is not in it", g.rollupForDay(progress, g.localDayKey(yesterday.getTime())).kcal, 99)

  // a goal line is a comparison, and it cannot exceed 100%
  eq("under the goal", g.goalLine(20, 30).met, false)
  eq("at the goal", g.goalLine(30, 30).met, true)
  eq("over the goal does not exceed 100%", g.goalLine(60, 30).pct, 1)

  // the user's numbers are clamped into the range the app will print
  eq("a wild kcal is clamped", g.clampGoal({ kcal: 99999, minutes: 30 }).kcal, g.GOAL_MAX.kcal)
  eq("a missing goal falls back", g.clampGoal({}, { kcal: 2400, minutes: 25 }).kcal, 2400)

  // the minutes are labelled as an estimate wherever they appear
  eq("the basis names what the minutes were computed from", g.minutesBasis(r), "6 sets, 2 logged entries")

  // ---- the goal and the tracked number are the same kind of quantity ------------------
  // The defect: a bar showing 28 of 2739, exercise energy against a day of food. It could never
  // fill. The goal is now the planned session, computed the same way as the logged number.
  const session = [
    { met: 8, unit: "reps", sets: 4, reps: 8 },
    { met: 6, unit: "reps", sets: 4, reps: 12 },
    { met: 6, unit: "reps", sets: 4, reps: 12 },
    { met: 6, unit: "reps", sets: 4, reps: 12 },
  ]
  const planned = g.plannedSessionEnergy(session, 78)
  eq("a planned session is a plausible exercise number, not a food target", planned > 50 && planned < 1500, true)
  const logged = session.map((it, i) => ({
    id: `p${i}`, at: today.getTime(), exerciseId: "x", sets: it.sets, reps: it.reps, unit: it.unit,
    energy: Math.round((it.met * 3.5 * 78) / 200 * ((it.sets * (it.reps * 3 + 45)) / 60)),
  }))
  const fullDay = g.rollupForDay({ logs: logged }, g.localDayKey(today.getTime()))
  eq("logging the planned session reaches the goal", g.goalLine(fullDay.kcal, planned).pct >= 0.95, true)
  eq("the default goal is exercise-sized, not intake-sized", g.DEFAULT_GOAL.kcal < 1000, true)

  // ---- one quantity, one source -------------------------------------------------------
  // The defect this guards: the home screen's ring and its goals card both reported "energy
  // today" and disagreed, because one read a stored running total and the other summed the log.
  const drifted = { logs: [entry({ at: today.getTime(), energy: 28 })], energyToday: 92 }
  eq("the derived value ignores a drifted stored total", g.energyTodayOf(drifted), 28)
  eq("and the stored total is still visible to prove it drifted", drifted.energyToday, 92)

  // and nothing outside the context may read the stored total directly
  const files = []
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, name.name)
      if (name.isDirectory()) { if (name.name !== "node_modules") walk(full); continue }
      if (/\.(ts|tsx)$/.test(name.name)) files.push(full)
    }
  }
  walk(join(process.cwd(), "components"))
  walk(join(process.cwd(), "lib"))
  const readers = files.filter((f) => {
    const src = readFileSync(f, "utf8")
    return /progress\.energyToday/.test(src) && !f.endsWith("goals.ts") && !f.endsWith("data.ts")
  })
  eq("no screen or component reads the stored energy total", readers.map((f) => f.replace(process.cwd() + "/", "")), [])

  console.log(`\nGOALS: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
