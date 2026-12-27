#!/usr/bin/env node
/**
 * The closed loop's assertions: the progression module against the cases that must hold, the
 * six languages, and the stored-log path.
 *
 * Same approach as the other checks: the real TypeScript is compiled to CommonJS in a temp
 * directory and called, so nothing here re-implements the rules. A disagreement means the
 * module is wrong, not the harness.
 *
 * Usage: node tools/progression-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "progcheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

const fail = (msg) => { failures++; console.log("  FAIL " + msg) }
const eq = (what, got, want) => {
  checks++
  const ok = typeof want === "number" && typeof got === "number"
    ? Math.abs(got - want) < 1e-9
    : JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fail(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`)
}
const ok = (what, cond) => { checks++; if (!cond) fail(what) }
const section = (name) => console.log("\n" + name)

try {
  // data.ts imports through the "@/" alias, so the compile needs the project's path mapping and
  // the harness needs to resolve the same alias at require time. Both are done here rather than
  // changing the app for the test.
  const repo = process.cwd()
  const cfg = join(out, "tsconfig.check.json")
  writeFileSync(cfg, JSON.stringify({
    compilerOptions: {
      outDir: join(out, "build"), rootDir: repo, module: "commonjs", target: "es2020",
      moduleResolution: "node", strict: true, skipLibCheck: true, resolveJsonModule: true,
      esModuleInterop: true, baseUrl: repo, paths: { "@/*": ["./*"] },
    },
    include: [
      join(repo, "lib/coach/progression.ts"),
      join(repo, "lib/coach/progression-strings.ts"),
      join(repo, "lib/taz/load.ts"),
      join(repo, "lib/taz/load-tables.ts"),
      join(repo, "lib/taz/data.ts"),
    ],
  }))
  execFileSync("npx", ["tsc", "-p", cfg], { stdio: "pipe" })

  const built = join(out, "build")
  const Module = require("node:module")
  const resolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (request.startsWith("@/")) return resolve.call(this, join(built, request.slice(2)), ...rest)
    return resolve.call(this, request, ...rest)
  }

  const P = require(join(built, "lib", "coach", "progression.js"))
  const S = require(join(built, "lib", "coach", "progression-strings.js"))
  const D = require(join(built, "lib", "taz", "data.js"))

  const NOW = Date.UTC(2026, 11, 24, 20, 0, 0)
  const DAY = 86400000
  const gym = () => P.equipmentFor("gym")
  const home = (...items) => P.equipmentFor("home", items)
  const person = (over = {}) => ({ equipment: gym(), blockedJoints: [], ...over })
  const rx = { sets: 3, reps: 12 }
  const BARBELL = { id: "benchpress", unit: "reps", needs: ["barbell", "bench"], jointLoad: ["shoulder", "wrist"] }
  const DUMBBELL = { id: "dbbenchpress", unit: "reps", needs: ["dumbbell", "bench"], jointLoad: ["shoulder", "wrist"] }
  const MACHINE = { id: "machinechestpress", unit: "reps", needs: ["machine"], jointLoad: ["shoulder"] }
  const BODY = { id: "pushup", unit: "reps", needs: ["bodyweight"], jointLoad: ["shoulder", "wrist"] }
  const HOLD = { id: "plank", unit: "seconds", needs: ["bodyweight"], jointLoad: ["shoulder", "low_back"] }
  const line = (over = {}) => ({ exerciseId: "benchpress", at: NOW - 2 * DAY, sets: 3, reps: 12, unit: "reps", ...over })

  // ---- 1. no history: the plan stands, nothing invented -----------------------------
  section("no history")
  {
    const r = P.nextSession(BARBELL, person(), rx, undefined, NOW)
    eq("action", r.action, "first_time")
    eq("no weight", r.loadKg, undefined)
    ok("sentence carries the plan's numbers", r.reason.en.includes("3") && r.reason.en.includes("12"))
    ok("no placeholder left", !r.reason.en.includes("{"))
  }

  // ---- 2. old entries have no weight: say so, do not guess --------------------------
  section("storage compatibility: entries written before loadKg existed")
  {
    const old = line() // no loadKg at all
    const r = P.nextSession(BARBELL, person(), rx, old, NOW)
    eq("action", r.action, "no_load_logged")
    eq("no invented weight", r.loadKg, undefined)
    eq("no invented reps", r.reps, 12)
    ok("says there is nothing to build on", /no weight/i.test(r.reason.en))
  }

  // ---- 3. the progression itself, per implement -------------------------------------
  section("one step up, per implement")
  {
    const r = P.nextSession(BARBELL, person(), rx, line({ loadKg: 60 }), NOW)
    eq("barbell action", r.action, "add_load")
    eq("barbell step 5", r.loadKg, 65)
    eq("step exposed", r.stepKg, 5)
    ok("reason names both numbers", r.reason.en.includes("60") && r.reason.en.includes("65"))

    // a rack step is not a progression: 5 kg on 40 kg is 12.5%
    const big = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40 }), NOW)
    eq("a jump over 10% holds", big.action, "hold_jump")
    eq("the weight does not move", big.loadKg, 40)
    eq("the rep target goes up instead", big.reps, 13)
    ok("says why", /10%/.test(big.reason.en) && big.reason.en.includes("40"))

    // the sentence must describe what the user did, not the prescription
    const over = P.nextSession(BARBELL, person(), rx, line({ loadKg: 60, reps: 15 }), NOW)
    eq("over the target still progresses", over.action, "add_load")
    ok("reason quotes the logged reps", over.reason.en.includes("15"))
    ok("reason does not quote the target instead", !over.reason.en.includes("of 12"))
    ok("arabic quotes the logged reps", over.reason.ar.includes("15"))

    const d = P.nextSession(DUMBBELL, person(), rx, line({ exerciseId: "dbbenchpress", loadKg: 30 }), NOW)
    eq("dumbbell action", d.action, "add_load")
    eq("dumbbell step 2.5", d.loadKg, 32.5)

    const m = P.nextSession(MACHINE, person(), rx, line({ exerciseId: "machinechestpress", loadKg: 50 }), NOW)
    eq("machine step 5", m.loadKg, 55)
  }

  // ---- 4. the ceiling a clinician set -----------------------------------------------
  section("clinician ceiling")
  {
    const capped = P.nextSession(BARBELL, person({ ceilingKg: 62 }), rx, line({ loadKg: 60 }), NOW)
    eq("action", capped.action, "capped")
    eq("rounded to the plate ladder", capped.loadKg, 60)
    ok("names the ceiling", capped.reason.en.includes("62"))
    const high = P.nextSession(BARBELL, person({ ceilingKg: 67 }), rx, line({ loadKg: 60 }), NOW)
    eq("ceiling above the next step does not block it", high.action, "add_load")
  }

  // ---- 5. holds, eases and the missing set ------------------------------------------
  section("holds")
  {
    const missing = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, sets: 2 }), NOW)
    eq("missing set action", missing.action, "hold_missing_set")
    eq("weight unchanged", missing.loadKg, 40)
    eq("target sets unchanged", missing.sets, 3)

    const under = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, reps: 8 }), NOW)
    eq("well under: ease", under.action, "ease")
    eq("one set off", under.sets, 2)
    eq("weight unchanged", under.loadKg, 40)

    const near = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, reps: 10 }), NOW)
    eq("near target: hold", near.action, "hold_reps")
    eq("aim at the target", near.reps, 12)
    eq("weight unchanged", near.loadKg, 40)
  }

  // ---- 6. bodyweight and holds never carry a load -----------------------------------
  section("bodyweight and timed movements")
  {
    const bw = P.nextSession(BODY, person(), rx, line({ exerciseId: "pushup", reps: 12 }), NOW)
    eq("bodyweight action", bw.action, "bodyweight_add_rep")
    eq("one rep more", bw.reps, 13)
    eq("no load on a bodyweight movement", bw.loadKg, undefined)

    const bwLow = P.nextSession(BODY, person(), rx, line({ exerciseId: "pushup", reps: 8 }), NOW)
    eq("bodyweight hold", bwLow.action, "bodyweight_hold")
    eq("target reps", bwLow.reps, 12)
    eq("still no load", bwLow.loadKg, undefined)

    const hold = P.nextSession(HOLD, person(), { sets: 3, reps: 30 }, line({ exerciseId: "plank", reps: 30, unit: "seconds" }), NOW)
    eq("hold action", hold.action, "hold_seconds")
    eq("five seconds more", hold.reps, 35)
    eq("no load on a hold", hold.loadKg, undefined)
    const cappedHold = P.nextSession(HOLD, person(), { sets: 3, reps: 60 }, line({ exerciseId: "plank", reps: 60, unit: "seconds" }), NOW)
    eq("holds stop at 60s", cappedHold.reps, 60)
  }

  // ---- 7. a break is a repeat, not a progression ------------------------------------
  section("return after a break")
  {
    const r = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, at: NOW - 30 * DAY }), NOW)
    eq("action", r.action, "return_after_break")
    eq("same weight", r.loadKg, 40)
    eq("days counted", r.daysSince, 30)
    const fresh = P.nextSession(BARBELL, person(), rx, line({ loadKg: 60, at: NOW - 20 * DAY }), NOW)
    eq("twenty days is not a break", fresh.action, "add_load")
  }

  // ---- 8. the two guards -------------------------------------------------------------
  section("guards")
  {
    const blocked = P.nextSession(BARBELL, person({ blockedJoints: ["shoulder"] }), rx, line({ loadKg: 40 }), NOW)
    eq("marked area refuses progression", blocked.action, "blocked")
    eq("no weight offered", blocked.loadKg, undefined)
    eq("no reps offered", blocked.reps, undefined)

    const noKit = P.nextSession(BARBELL, person({ equipment: home("band") }), rx, line({ loadKg: 40 }), NOW)
    eq("missing equipment refuses", noKit.action, "unavailable")
    eq("no weight offered without the bar", noKit.loadKg, undefined)

    const kneeRule = [{ jointLoad: "knee", regions: ["quads", "hamstrings", "calves"] }]
    eq("injury maps to its joint load", P.blockedJointsFrom([{ region: "quads", severity: "moderate" }], kneeRule), ["knee"])
    eq("an unmarked region blocks nothing", P.blockedJointsFrom([{ region: "chest", severity: "severe" }], kneeRule), [])
    eq("gym kit", P.equipmentFor("gym").sort(), ["barbell", "bench", "bodyweight", "dumbbell", "machine", "pullup_bar"])
    eq("home kit", P.equipmentFor("home", ["band"]).sort(), ["band", "bodyweight"])
  }

  // ---- 9. incomplete and mismatched history -----------------------------------------
  section("incomplete or mismatched history")
  {
    const zero = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, sets: 0 }), NOW)
    eq("zero sets", zero.action, "incomplete_log")
    const noReps = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, reps: 0 }), NOW)
    eq("zero reps", noReps.action, "incomplete_log")
    const otherUnit = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, unit: "seconds" }), NOW)
    eq("logged in the other unit", otherUnit.action, "incomplete_log")
    const future = P.nextSession(BARBELL, person(), rx, line({ loadKg: 40, at: NOW + 5 * DAY }), NOW)
    eq("a future timestamp does not crash", future.action, "hold_jump")
    eq("negative days do not appear", future.daysSince, 0)
  }

  // ---- 10. the log lookup -----------------------------------------------------------
  section("log lookup")
  {
    const logs = [
      { exerciseId: "benchpress", at: NOW - 9 * DAY, sets: 3, reps: 8, loadKg: 30 },
      { exerciseId: "pushup", at: NOW - 1 * DAY, sets: 3, reps: 12 },
      { exerciseId: "benchpress", at: NOW - 2 * DAY, sets: 3, reps: 12, loadKg: 40 },
    ]
    eq("newest line wins", P.lastLogFor(logs, "benchpress").loadKg, 40)
    eq("other movements ignored", P.lastLogFor(logs, "squat"), undefined)
    // The work part carries LRI/PDI isolates (U+2066, U+2069) so a pair of numbers does not flip
    // inside an RTL paragraph. That is why these expected strings look odd: keep the isolates.
    eq("describe", P.describeLast(logs[2], (u) => (u === "seconds" ? "s" : "")),
      "\u2066" + "3 × 12" + "\u2069" + " · 40 kg")
    eq("describe in arabic units", P.describeLast(logs[2], (u) => (u === "seconds" ? "s" : ""), "كجم"),
      "\u2066" + "3 × 12" + "\u2069" + " · 40 كجم")
  }

  // ---- 11. every sentence in every language -----------------------------------------
  section("six languages")
  {
    const LANGS = S.LANGS
    const ALLOWED = new Set(["sets", "reps", "load", "next", "done", "days", "ceiling", "target"])
    eq("languages", LANGS, ["en", "ar", "zh", "es", "hi", "fr"])
    for (const key of S.PROGRESSION_KEYS) {
      const row = S.PROGRESSION_TABLE[key]
      ok(`key ${key} exists`, Boolean(row))
      for (const lang of LANGS) {
        const text = row[lang]
        ok(`${key}.${lang} is present`, typeof text === "string" && text.trim().length > 0)
        ok(`${key}.${lang} is not the English sentence`, lang === "en" || text !== row.en)
        for (const token of text.match(/\{(\w+)\}/g) ?? []) {
          ok(`${key}.${lang} uses a known token ${token}`, ALLOWED.has(token.slice(1, -1)))
        }
      }
    }
    const ar = P.nextSession(BARBELL, person(), rx, line({ loadKg: 60 }), NOW).reason.ar
    ok("the Arabic card sentence is Arabic", /[\u0600-\u06FF]/.test(ar))
    ok("and carries the numbers", ar.includes("60") && ar.includes("65"))
  }

  // ---- 12. the stored log path ------------------------------------------------------
  section("stored progress")
  {
    const base = { streak: 0, lastWorkoutDate: "", totalReps: 0, totalHoldSeconds: 0, totalWorkouts: 0, energyDate: "", energyToday: 0, completedToday: [], completedDate: "", logs: [] }
    const oldBlob = { ...base, logs: [{ id: "a1", at: NOW, exerciseId: "pushup", sets: 3, reps: 12, unit: "reps", energy: 5 }] }
    const old = D.sanitizeProgress(oldBlob)
    eq("old entry kept", old.logs.length, 1)
    eq("old entry has no weight", old.logs[0].loadKg, undefined)

    const withLoad = D.sanitizeProgress({ ...base, logs: [{ id: "b1", at: NOW, exerciseId: "benchpress", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: 40.3 }] })
    eq("weight kept and rounded to the rack", withLoad.logs[0].loadKg, 40.5)

    const absurd = D.sanitizeProgress({ ...base, logs: [{ id: "c1", at: NOW, exerciseId: "benchpress", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: 1000 }] })
    eq("an impossible weight is dropped, not clamped", absurd.logs[0].loadKg, undefined)

    const negative = D.sanitizeProgress({ ...base, logs: [{ id: "d1", at: NOW, exerciseId: "benchpress", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: -5 }] })
    eq("a negative weight is dropped", negative.logs[0].loadKg, undefined)

    const stringy = D.sanitizeProgress({ ...base, logs: [{ id: "e1", at: NOW, exerciseId: "benchpress", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: "40" }] })
    eq("a string weight is dropped", stringy.logs[0].loadKg, undefined)

    const nan = D.sanitizeProgress({ ...base, logs: [{ id: "f1", at: NOW, exerciseId: "benchpress", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: NaN }] })
    eq("NaN is dropped", nan.logs[0].loadKg, undefined)

    const unknown = D.sanitizeProgress({ ...base, logs: [{ id: "g1", at: NOW, exerciseId: "not-a-movement", sets: 3, reps: 12, unit: "reps", energy: 5, loadKg: 40 }] })
    eq("an unknown movement is still dropped", unknown.logs.length, 0)
  }

  // ---- 13. nothing can go backwards ------------------------------------------------
  section("conservative by construction")
  {
    const cases = [
      [BARBELL, person(), line({ loadKg: 60 })],
      [DUMBBELL, person(), line({ exerciseId: "dbbenchpress", loadKg: 30 })],
      [MACHINE, person(), line({ exerciseId: "machinechestpress", loadKg: 50 })],
      [BARBELL, person({ ceilingKg: 62 }), line({ loadKg: 60 })],
      [BARBELL, person(), line({ loadKg: 40, at: NOW - 40 * DAY })],
    ]
    for (const [ex, pr, lg] of cases) {
      const r = P.nextSession(ex, pr, rx, lg, NOW)
      ok(`${r.action} never lowers the weight`, r.loadKg === undefined || r.loadKg >= lg.loadKg)
      ok(`${r.action} never jumps more than one step`, r.loadKg === undefined || r.loadKg - lg.loadKg <= P.stepFor(ex) + 1e-9)
      ok(`${r.action} never adds more than 10% at once`, r.loadKg === undefined || r.loadKg - lg.loadKg <= lg.loadKg * 0.1 + 1e-9)
      ok(`${r.action} returns a finite weight`, r.loadKg === undefined || Number.isFinite(r.loadKg))
    }
  }

  console.log(`\n${checks - failures}/${checks} assertions passed`)
  if (failures > 0) { console.log(`${failures} FAILED`); process.exitCode = 1 }
} catch (err) {
  console.error(err.stdout?.toString?.() || "")
  console.error(err.message)
  process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
