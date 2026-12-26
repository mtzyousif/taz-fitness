#!/usr/bin/env node
/**
 * The first-session assertions: a calibration, never a prescription.
 *
 * The rules this file exists to defend, in the order they were broken and fixed:
 *   1. no blanket starting kilogram for any implement, at any level;
 *   2. no bar selected from sex;
 *   3. no age cutoff deciding a weight or a target;
 *   4. no unguarded increase ("add 5 kg", "take the next pair") in first-session guidance;
 *   5. a machine is never given a bar's or a dumbbell's number;
 *   6. every calibration says "leave two or three in reserve, no failure";
 *   7. a number appears only from the person's own measured set, and a ceiling still caps it;
 *   8. every rule cites a source that exists in the registry.
 *
 * Same approach as the other checks: the real TypeScript is compiled to CommonJS in a temp
 * directory and called, so nothing here re-implements the rules.
 *
 * Usage: node tools/starting-load-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "startcheck-"))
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

const LANGS = ["en", "ar", "zh", "es", "hi", "fr"]

try {
  execFileSync("npx", [
    "tsc", "lib/coach/starting-load.ts",
    "--outDir", out, "--module", "commonjs", "--target", "es2020",
    "--moduleResolution", "node", "--strict", "--skipLibCheck",
  ], { stdio: "pipe" })

  const SL = require(join(out, "coach/starting-load.js"))
  const { startingLoad, implementFor, muscleClass, isLoaded, stepFor, FALLBACK_REPS, personalizedNumberAllowed } = SL
  const { STARTING_SOURCES, sourceLabels } = require(join(out, "coach/starting-load-sources.js"))
  const { STARTING_KEYS, startingLabel, LANGS: STR_LANGS } = require(join(out, "coach/starting-load-strings.js"))

  const ALL_EQUIP = ["bodyweight", "dumbbell", "barbell", "bench", "machine", "pullup_bar", "band"]

  const person = (over = {}) => ({
    input: {
      weightKg: 80,
      body: { age: 30, sex: "male", heightCm: 178 },
      level: "beginner",
      trainingWeeks: 0,
      ...(over.input ?? {}),
    },
    equipment: ALL_EQUIP,
    blockedJoints: [],
    ...(over.person ?? {}),
  })

  const movement = (over = {}) => ({
    id: "benchpress",
    unit: "reps",
    needs: ["barbell", "bench"],
    jointLoad: ["shoulder"],
    compound: true,
    primary: "chest",
    ...over,
  })

  const BARBELL = movement({ planReps: 8 })
  const DUMBBELL = movement({ id: "dbbenchpress", needs: ["dumbbell", "bench"], planReps: 10 })
  const MACHINE = movement({ id: "machinechestpress", needs: ["machine"], planReps: 12 })
  const CURL = movement({ id: "dbcurl", needs: ["dumbbell"], jointLoad: [], compound: false, primary: "arms", planReps: 12 })

  /* ---------------------------- the source registry ---------------------------- */
  section("sources")
  const ids = Object.keys(STARTING_SOURCES)
  ok("the registry is not empty", ids.length >= 6)
  for (const id of ids) {
    const s = STARTING_SOURCES[id]
    eq(`${id}: id matches its key`, s.id, id)
    ok(`${id}: has a publisher`, typeof s.publisher === "string" && s.publisher.length > 3)
    ok(`${id}: has a title`, typeof s.title === "string" && s.title.length > 8)
    ok(`${id}: has an https url`, /^https:\/\//.test(s.url))
    ok(`${id}: states the claim it supports`, typeof s.claim === "string" && s.claim.length > 40)
    ok(`${id}: has a short label`, typeof s.label === "string" && s.label.length > 1)
    ok(`${id}: has a year`, Number.isInteger(s.year) && s.year >= 1990 && s.year <= 2030)
  }
  ok("labels dedupe in the card line", sourceLabels(["acsm_2009", "acsm_2009"]).split(" · ").length === 1)
  ok("the machine source no longer claims a pulley ratio for all machines",
    !/pulley/i.test(STARTING_SOURCES.machine_stack.claim))

  /* ------------------------------ implement mapping ------------------------------ */
  section("implement")
  eq("a barbell movement is a barbell", implementFor(["barbell", "bench"]), "barbell")
  eq("a dumbbell movement is a dumbbell", implementFor(["dumbbell", "bench"]), "dumbbell")
  eq("a machine movement is a machine", implementFor(["machine"]), "machine")
  eq("a band movement is a band", implementFor(["band", "bodyweight"]), "band")
  eq("a pull-up bar movement is a pull-up bar", implementFor(["pullup_bar"]), "pullup_bar")
  eq("bodyweight alone is bodyweight", implementFor(["bodyweight"]), "bodyweight")
  ok("barbell, dumbbell and machine are the loaded ones", isLoaded(["barbell"]) && isLoaded(["dumbbell"]) && isLoaded(["machine"]))
  ok("bodyweight and band are not", !isLoaded(["bodyweight"]) && !isLoaded(["band"]))
  eq("the barbell step is the plate step", stepFor("barbell"), 5)
  eq("the dumbbell step is the rack step", stepFor("dumbbell"), 2.5)
  eq("a machine's step is its own, so none is invented", stepFor("machine"), undefined)

  /* ----------------------- 1. no blanket starting kilogram ----------------------- */
  section("no blanket kilogram")
  for (const [name, mv] of [["barbell", BARBELL], ["dumbbell", DUMBBELL], ["machine", MACHINE], ["curl", CURL]]) {
    const r = startingLoad(mv, person())
    eq(`${name}: a beginner with no history gets a calibration`, r.kind, "calibration")
    eq(`${name}: with no number`, r.kg, undefined)
    eq(`${name}: marked technique-first`, r.techniqueFirst, true)
    eq(`${name}: and no own-set claim`, r.provisional, true)
  }
  for (const level of ["beginner", "intermediate", "advanced"]) {
    for (const weeks of [0, 4, 8, 60, 400]) {
      for (const [name, mv] of [["barbell", BARBELL], ["dumbbell", DUMBBELL], ["machine", MACHINE]]) {
        const r = startingLoad(mv, person({ input: { level, trainingWeeks: weeks } }))
        eq(`${name}/${level}/${weeks}w: no first-session kilogram`, r.kg, undefined)
        eq(`${name}/${level}/${weeks}w: a calibration`, r.kind, "calibration")
      }
    }
  }

  /* ----------------------------- 2. sex picks nothing ----------------------------- */
  section("sex")
  const male = startingLoad(BARBELL, person())
  const female = startingLoad(BARBELL, person({ input: { body: { age: 30, sex: "female", heightCm: 165 } } }))
  const unsaid = startingLoad(BARBELL, person({ input: { body: { age: 30, heightCm: 170 } } }))
  eq("a man and a woman get the same guidance", male.text.en, female.text.en)
  eq("an unanswered sex gets the same guidance", male.text.en, unsaid.text.en)
  ok("no bar weight is named anywhere", ![male, female, unsaid].some((r) => /20|15/.test(r.text.en)))

  /* --------------------------- 3. no age cutoff in a weight --------------------------- */
  section("age")
  const ages = [16, 30, 45, 65, 80]
  const byAge = ages.map((age) => startingLoad(BARBELL, person({ input: { body: { age, sex: "male", heightCm: 175 } } })))
  eq("every age gets the same guidance", new Set(byAge.map((r) => r.text.en)).size, 1)
  eq("and the same target, from the plan", byAge.map((r) => r.reps), ages.map(() => [8, 8]))
  const noPlan = startingLoad(movement(), person())
  eq("with no plan number the range is the fallback", noPlan.reps, FALLBACK_REPS)
  ok("and the sentence says the range", noPlan.text.en.includes("8-12"))

  /* ----------------------- 4. no unguarded increase in guidance ----------------------- */
  section("no unguarded increase")
  for (const [name, mv] of [["barbell", BARBELL], ["dumbbell", DUMBBELL], ["machine", MACHINE]]) {
    const r = startingLoad(mv, person())
    ok(`${name}: no kilogram figure in the sentence`, !/\d+\s*(kg|كجم)/.test(r.text.en) && !/\d+\s*كجم/.test(r.text.ar))
    ok(`${name}: no "add 5 kg" instruction`, !/add 5|زوّد 5|زوّد ٢/.test(r.text.en + r.text.ar))
  }
  ok("the barbell guidance is a rehearsal with the bar alone", /bar alone/i.test(BARBELL && startingLoad(BARBELL, person()).text.en))
  ok("and offers a lighter bar", /lighter bar/i.test(startingLoad(BARBELL, person()).text.en))
  ok("the dumbbell guidance starts from the lightest controllable pair", /lightest pair/i.test(startingLoad(DUMBBELL, person()).text.en))
  ok("and says a pair is not a fixed number", /not a fixed number/i.test(startingLoad(DUMBBELL, person()).text.en))
  ok("the machine guidance starts at the lowest setting", /lowest setting/i.test(startingLoad(MACHINE, person()).text.en))

  /* ------------------- 5. a machine is never a bar or a dumbbell ------------------- */
  section("machine separation")
  const m = startingLoad(MACHINE, person())
  ok("the machine sentence says machines differ", /machines differ/i.test(m.text.en))
  ok("and that its number is not a bar's or a dumbbell's", /not a bar's or a dumbbell's/i.test(m.text.en))
  ok("no pulley claim in the machine sentence", !/pulley/i.test(m.text.en + m.text.ar))
  ok("a machine result carries no per-hand flag", m.perHand === undefined)

  /* -------------------------- 6. reserve and no failure -------------------------- */
  section("reserve")
  for (const [name, mv] of [["barbell", BARBELL], ["dumbbell", DUMBBELL], ["machine", MACHINE], ["curl", CURL]]) {
    const r = startingLoad(mv, person())
    ok(`${name}: carries the reserve line`, r.reserve && r.reserve.en.length > 20)
    ok(`${name}: says no failure`, /do not push to failure/i.test(r.reserve.en))
    ok(`${name}: Arabic reserve names failure`, /فشل/.test(r.reserve.ar))
  }
  const bw = startingLoad(movement({ id: "pushup", needs: ["bodyweight"], jointLoad: ["shoulder", "wrist"], primary: "chest" }), person())
  eq("a push-up has no weight to set", bw.kind, "bodyweight")
  eq("and no number", bw.kg, undefined)
  const hold = startingLoad(movement({ id: "cycling", unit: "seconds", needs: ["machine"], jointLoad: [], compound: false, primary: "quads" }), person())
  eq("a timed movement is seconds", hold.kind, "seconds")

  /* ------------------------------ the guards stay ------------------------------ */
  section("guards")
  eq("a red flag refers", startingLoad(BARBELL, person({ input: { screening: { symptoms: "yes" } } })).kind, "refer")
  eq("a marked knee blocks the squat",
    startingLoad(movement({ id: "barbellsquat", needs: ["barbell"], jointLoad: ["knee", "low_back"], primary: "quads" }),
      person({ person: { blockedJoints: ["knee"] } })).kind, "blocked")
  eq("a missing barbell is unavailable, not a dumbbell answer",
    startingLoad(movement({ needs: ["barbell"] }), person({ person: { equipment: ["bodyweight", "dumbbell"] } })).kind, "unavailable")

  /* ------------------- 7. a number only from the person's own set ------------------- */
  section("own set")
  const own = startingLoad(BARBELL, person({ input: { calibratedOneRm: 90 } }))
  eq("a measured set may carry a number", own.kind, "own_number")
  ok("and the number is positive", own.kg > 0)
  eq("labelled as the person's own", own.provisional, false)
  ok("not technique-first", own.techniqueFirst === false)
  const ownCapped = startingLoad(BARBELL, person({ input: { calibratedOneRm: 90 }, person: { ceilingKg: 30 } }))
  eq("a clinician ceiling still caps it", ownCapped.kg, 30)
  eq("and says so", ownCapped.sentence, "capped")
  const ceilingOnly = startingLoad(BARBELL, person({ person: { ceilingKg: 30 } }))
  eq("a ceiling alone never becomes a start", ceilingOnly.kg, undefined)
  eq("it stays a calibration", ceilingOnly.kind, "calibration")

  /* ------------------------- who may be shown a number at all ------------------------- */
  section("the number gate")
  ok("a population estimate is never shown as a personal number", !personalizedNumberAllowed("first_set", true))
  ok("even when the equipment is available", !personalizedNumberAllowed("first_set", true))
  ok("a measured set with the equipment available may be shown", personalizedNumberAllowed("calibrated", true))
  ok("a measured set without the equipment may not", !personalizedNumberAllowed("calibrated", false))
  ok("no basis means no number", !personalizedNumberAllowed(undefined, true))

  /* --------------------------------- the plan's number --------------------------------- */
  section("the plan's number")
  eq("the barbell sentence aims at the plan's 8", startingLoad(BARBELL, person()).text.ar.includes("8"), true)
  eq("the dumbbell sentence aims at the plan's 10", startingLoad(DUMBBELL, person()).text.ar.includes("10"), true)
  eq("the machine sentence aims at the plan's 12", startingLoad(MACHINE, person()).text.ar.includes("12"), true)

  /* --------------------------------- muscle class --------------------------------- */
  section("muscle class")
  eq("chest is a large group", muscleClass("chest"), "large")
  eq("arms are small", muscleClass("arms"), "small")
  eq("the muscle group does not produce a number", startingLoad(CURL, person()).kg, undefined)

  /* --------------------------------- the six languages --------------------------------- */
  section("languages")
  eq("the string module ships the same six languages", STR_LANGS, LANGS)
  for (const key of STARTING_KEYS) {
    for (const lang of LANGS) {
      const s = startingLabel(key, lang)
      ok(`${key}/${lang}: present`, typeof s === "string" && s.trim().length > 0)
    }
    ok(`${key}: Arabic is not the English string`, startingLabel(key, "ar") !== startingLabel(key, "en"))
  }
  for (const [name, mv] of [["barbell", BARBELL], ["dumbbell", DUMBBELL], ["machine", MACHINE]]) {
    const r = startingLoad(mv, person())
    ok(`${name}: no unfilled placeholder in any language`, LANGS.every((l) => !r.text[l].includes("{")))
    ok(`${name}: Arabic uses كجم nowhere in a calibration`, !r.text.ar.includes("كجم"))
  }
  ok("the Arabic dumbbell sentence says the rack differs", startingLoad(DUMBBELL, person()).text.ar.includes("الرَّف"))
  ok("the Arabic machine sentence says machines differ", startingLoad(MACHINE, person()).text.ar.includes("الأجهزة بتختلف"))

  /* --------------------------------- provenance --------------------------------- */
  section("provenance")
  for (const [name, r] of [["barbell", startingLoad(BARBELL, person())], ["dumbbell", startingLoad(DUMBBELL, person())], ["machine", m]]) {
    ok(`${name}: cites at least one source`, r.sources.length > 0)
    ok(`${name}: every cited id exists in the registry`, r.sources.every((s) => STARTING_SOURCES[s]))
  }
  ok("the barbell calibration cites the programme and the RM range",
    ["stronglifts_start", "acsm_2009"].every((s) => startingLoad(BARBELL, person()).sources.includes(s)))
  ok("the machine calibration cites the stack survey", m.sources.includes("machine_stack"))
  ok("every calibration cites the current ACSM stand", [BARBELL, DUMBBELL, MACHINE].every((mv) => startingLoad(mv, person()).sources.includes("acsm_2026")))

  console.log(`\n${checks - failures}/${checks} assertions passed`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
