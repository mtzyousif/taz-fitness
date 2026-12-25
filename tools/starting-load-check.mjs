#!/usr/bin/env node
/**
 * The starting-load assertions: the rules, the equipment split, the guards, the sources and
 * the six languages.
 *
 * Same approach as the other checks in this repo: the real TypeScript is compiled to CommonJS
 * in a temp directory and called, so nothing here re-implements the rules. A disagreement means
 * the module is wrong, not the harness.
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
  const { startingLoad, implementFor, barFor, muscleClass, repTargetFor, isLoaded, stepFor } = SL
  const { STARTING_SOURCES, sourceLabels } = require(join(out, "coach/starting-load-sources.js"))
  const { STARTING_KEYS, startingLabel, LANGS: STR_LANGS } = require(join(out, "coach/starting-load-strings.js"))
  const { prescribeLoad } = require(join(out, "taz/load.js"))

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

  /* ------------------------------ equipment floors ------------------------------ */
  section("equipment floors")
  const barMan = startingLoad(movement(), person())
  eq("a male beginner on a barbell opens at the 20 kg bar", barMan.kg, 20)
  eq("that is a floor, not an estimate", barMan.basis, "implement_floor")
  eq("the barbell step is 5 kg", barMan.stepKg, 5)
  eq("it carries the bar weight", barMan.barKg, 20)
  eq("it is still provisional", barMan.provisional, true)

  const barWoman = startingLoad(movement(), person({ input: { body: { age: 30, sex: "female", heightCm: 165 } } }))
  eq("a female beginner opens at the 15 kg bar", barWoman.kg, 15)
  const barUnsaid = startingLoad(movement(), person({ input: { body: { age: 30, heightCm: 170 } } }))
  eq("an unanswered sex gets the lighter bar, not the heavier one", barUnsaid.kg, 15)
  eq("barFor(male) is 20", barFor("male"), 20)
  eq("barFor(female) is 15", barFor("female"), 15)
  eq("barFor(unspecified) is 15", barFor(undefined), 15)

  const dbBeginner = startingLoad(
    movement({ id: "dbbenchpress", needs: ["dumbbell", "bench"], primary: "chest" }),
    person(),
  )
  eq("a beginner on dumbbells opens at the lightest pair, per hand", dbBeginner.kg, 2.5)
  eq("and it is per hand", dbBeginner.perHand, true)
  eq("the dumbbell step is 2.5 kg", dbBeginner.stepKg, 2.5)
  eq("no bar weight on a dumbbell", dbBeginner.barKg, undefined)

  const machineBeginner = startingLoad(
    movement({ id: "machinechestpress", needs: ["machine"], primary: "chest" }),
    person(),
  )
  eq("a machine gives a calibration, not a kilogram", machineBeginner.kind, "calibration")
  eq("with no number attached", machineBeginner.kg, undefined)
  eq("and the machine sentence", machineBeginner.sentence, "calibrate_machine")
  ok("citing the stack survey", machineBeginner.sources.includes("machine_stack"))
  eq("a machine has no universal step", stepFor("machine"), undefined)

  /* --------------------- the four outcomes, and what they refuse --------------------- */
  section("outcomes")
  const refer = startingLoad(movement(), person({ input: { screening: { symptoms: "yes" } } }))
  eq("a red flag on the screening refers, it does not size", refer.kind, "refer")
  eq("and cites nothing", refer.sources, [])

  const blocked = startingLoad(
    movement({ id: "barbellsquat", needs: ["barbell"], jointLoad: ["knee", "low_back"], primary: "quads" }),
    person({ person: { blockedJoints: ["knee"] } }),
  )
  eq("a marked knee blocks the squat", blocked.kind, "blocked")

  const noGear = startingLoad(
    movement({ needs: ["barbell"] }),
    person({ person: { equipment: ["bodyweight", "dumbbell"] } }),
  )
  eq("a missing barbell is unavailable, not a dumbbell number", noGear.kind, "unavailable")

  const bw = startingLoad(
    movement({ id: "pushup", needs: ["bodyweight"], jointLoad: ["shoulder", "wrist"], primary: "chest" }),
    person(),
  )
  eq("a push-up has no weight to set", bw.kind, "bodyweight")
  eq("and no number", bw.kg, undefined)

  const hold = startingLoad(
    movement({ id: "cycling", unit: "seconds", needs: ["machine"], jointLoad: [], compound: false, primary: "quads" }),
    person(),
  )
  eq("a timed movement is seconds", hold.kind, "seconds")

  /* --------------------------- the level decides the path --------------------------- */
  section("level")
  // An 80 kg untrained male's squat estimate is 30 kg; the floor rule must not use it.
  const squatEstimate = prescribeLoad("barbellsquat", person().input)
  eq("the load model's own squat estimate is above the bar", squatEstimate.kg, 30)
  const squatStart = startingLoad(
    movement({ id: "barbellsquat", needs: ["barbell"], jointLoad: ["knee", "low_back"], primary: "quads" }),
    person(),
  )
  eq("the beginner still opens at the bar, not at the estimate", squatStart.kg, 20)
  eq("which is exactly the floor rule", squatStart.basis, "implement_floor")

  const trainedPerson = person({ input: { level: "intermediate", trainingWeeks: 60 } })
  const trainedEstimate = prescribeLoad("benchpress", trainedPerson.input)
  const trainedStart = startingLoad(movement(), trainedPerson)
  eq("a trained lifter on a published ratio gets the model's number", trainedStart.kg, trainedEstimate.kg)
  eq("on the published-ratio path", trainedStart.basis, "published_ratio")
  eq("and it is still labelled provisional", trainedStart.provisional, true)

  const trainedDbCurl = startingLoad(
    movement({ id: "dbcurl", needs: ["dumbbell"], jointLoad: [], compound: false, primary: "arms" }),
    trainedPerson,
  )
  eq("a trained lifter with no published ratio is not sent back to 2.5 kg", trainedDbCurl.kind, "calibration")
  eq("and gets no number", trainedDbCurl.kg, undefined)

  const trainedMachine = startingLoad(
    movement({ id: "legcurl", needs: ["machine"], jointLoad: [], compound: false, primary: "hamstrings" }),
    trainedPerson,
  )
  eq("a trained lifter on a machine calibrates on the stack too", trainedMachine.kind, "calibration")

  /* ------------------------------ age and the rep target ------------------------------ */
  section("age")
  const older = startingLoad(movement(), person({ input: { body: { age: 65, sex: "male", heightCm: 175 } } }))
  eq("a beginner over 60 gets 10-15 reps", older.reps, [10, 15])
  ok("and the NSCA older-adult statement is cited", older.sources.includes("nsca_older_2019"))
  const young = startingLoad(movement(), person({ input: { body: { age: 16, sex: "male", heightCm: 170 } } }))
  eq("a youth gets 6-12 reps", young.reps, [6, 12])
  const adult = startingLoad(movement(), person())
  eq("an adult beginner gets 8-12 reps", adult.reps, [8, 12])
  eq("repTargetFor does not depend on sex", repTargetFor({ weightKg: 80, body: { age: 30, sex: "female" }, level: "beginner" }), [8, 12])

  /* -------------------------------- the ceiling -------------------------------- */
  section("ceiling")
  const capped = startingLoad(movement(), person({ person: { ceilingKg: 10 } }))
  eq("a clinician ceiling caps the bar", capped.kg, 10)
  eq("and says so", capped.sentence, "capped")
  ok("the capped sentence has its numbers", capped.text.ar.includes("10") && !capped.text.ar.includes("{"))
  const uncapped = startingLoad(movement(), person({ person: { ceilingKg: 100 } }))
  eq("a ceiling above the start changes nothing", uncapped.kg, 20)

  /* ------------------------- the bar may be the wrong tool ------------------------- */
  section("below the bar")
  const lightWoman = startingLoad(
    movement(),
    person({ input: { weightKg: 50, body: { age: 25, sex: "female", heightCm: 160 } } }),
  )
  eq("a light beginner's estimate sits under the bar", lightWoman.belowBar, true)
  eq("so the card says so instead of pretending", lightWoman.sentence, "start_below_bar")
  ok("and it names the alternative", /بار أخف|دمبل/.test(lightWoman.text.ar))

  /* ----------------------------- muscle class, not a multiplier ----------------------------- */
  section("muscle class")
  eq("chest is a large group", muscleClass("chest"), "large")
  eq("quads are large", muscleClass("quads"), "large")
  eq("arms are small", muscleClass("arms"), "small")
  eq("calves are small", muscleClass("calves"), "small")
  const armStart = startingLoad(
    movement({ id: "dbcurl", needs: ["dumbbell"], jointLoad: [], compound: false, primary: "arms" }),
    person(),
  )
  const chestStart = startingLoad(
    movement({ id: "dbbenchpress", needs: ["dumbbell", "bench"], jointLoad: ["shoulder"], primary: "chest" }),
    person(),
  )
  eq("the muscle group does not scale the floor", armStart.kg, chestStart.kg)

  /* ------------------------------- what must never happen ------------------------------- */
  section("no invented kilograms")
  const dbMovements = ["dbbenchpress", "shoulderpress", "dbcurl", "dbfly", "lateralraise"]
  for (const id of dbMovements) {
    const r = startingLoad(
      movement({ id, needs: id === "dbfly" ? ["dumbbell", "bench"] : ["dumbbell"], jointLoad: [], compound: false, primary: "chest" }),
      person(),
    )
    ok(`${id}: a beginner never opens above 5 kg per hand`, r.kg === undefined || r.kg <= 5)
  }
  const machines = ["machinechestpress", "legpress", "machinerow", "cablerow", "machinelateralraise"]
  for (const id of machines) {
    const r = startingLoad(
      movement({ id, needs: ["machine"], jointLoad: [], compound: true, primary: "chest" }),
      person({ input: { level: "advanced", trainingWeeks: 400 } }),
    )
    ok(`${id}: never a kilogram, at any level`, r.kg === undefined)
    eq(`${id}: always a calibration`, r.kind, "calibration")
  }
  for (const level of ["beginner", "intermediate", "advanced"]) {
    for (const weeks of [0, 4, 8, 60, 400]) {
      const p = person({ input: { level, trainingWeeks: weeks } })
      for (const [id, needs, primary] of [
        ["benchpress", ["barbell", "bench"], "chest"],
        ["dbbenchpress", ["dumbbell", "bench"], "chest"],
        ["machinechestpress", ["machine"], "chest"],
      ]) {
        const r = startingLoad(movement({ id, needs, primary }), p)
        ok(`${id}/${level}/${weeks}w: every number is positive and on the step`,
          r.kg === undefined || (r.kg > 0 && Math.abs(Math.round(r.kg / (r.stepKg ?? 2.5)) * (r.stepKg ?? 2.5) - r.kg) < 1e-9))
        ok(`${id}/${level}/${weeks}w: a barbell number is never per hand`, !(needs.includes("barbell") && r.perHand))
      }
    }
  }

  /* ---------------------------- the plan's own rep number ---------------------------- */
  section("the plan's number")
  const planBar = startingLoad(movement({ planReps: 10 }), person())
  ok("the bar sentence aims at the plan's 10 reps", planBar.text.ar.includes("من 10"))
  ok("and not at the range's top", !planBar.text.ar.includes("من 12"))
  const planDb = startingLoad(movement({ id: "dbbenchpress", needs: ["dumbbell"], planReps: 10 }), person())
  ok("the dumbbell sentence aims at the plan's 10 reps", planDb.text.ar.includes("10 تكرار"))
  const noPlan = startingLoad(movement(), person())
  ok("with no plan number the level's range is the fallback", noPlan.text.en.includes("12 reps"))

  /* ---------------------------------- the six languages ---------------------------------- */
  section("languages")
  eq("the string module ships the same six languages", STR_LANGS, LANGS)
  for (const key of STARTING_KEYS) {
    for (const lang of LANGS) {
      const s = startingLabel(key, lang)
      ok(`${key}/${lang}: present`, typeof s === "string" && s.trim().length > 0)
    }
    ok(`${key}: Arabic is not the English string`, startingLabel(key, "ar") !== startingLabel(key, "en"))
  }
  const arBar = startingLoad(movement(), person()).text.ar
  ok("the Arabic bar sentence names the bar and the weight", arBar.includes("البار") && arBar.includes("20"))
  ok("the Arabic bar sentence uses كجم", arBar.includes("كجم"))
  ok("no unfilled placeholder survives in any language", LANGS.every((l) => !startingLoad(movement(), person()).text[l].includes("{")))
  const arDb = startingLoad(movement({ id: "dbbenchpress", needs: ["dumbbell"] }), person()).text.ar
  ok("the Arabic dumbbell sentence carries its weight", arDb.includes("2.5") && arDb.includes("كجم"))
  const arMachine = machineBeginner.text.ar
  ok("the Arabic machine sentence says the stack is not a bar", arMachine.includes("الأجهزة") && arMachine.includes("لوح"))
  ok("the Arabic each-hand label exists", startingLabel("each_hand", "ar") === "لكل إيد")

  /* ---------------------------------- provenance ---------------------------------- */
  section("provenance")
  for (const [name, r] of [
    ["bar", barMan], ["dumbbell", dbBeginner], ["machine", machineBeginner],
    ["trained ratio", trainedStart], ["older", older],
  ]) {
    ok(`${name}: cites at least one source`, r.sources.length > 0)
    ok(`${name}: every cited id exists in the registry`, r.sources.every((s) => STARTING_SOURCES[s]))
  }
  ok("the bar floor cites the programme, the bar spec and the RM range",
    ["stronglifts_start", "iwf_bar", "acsm_2009"].every((s) => barMan.sources.includes(s)))
  ok("the dumbbell floor cites the rack standard", dbBeginner.sources.includes("dumbbell_rack"))
  ok("the calibration cites the current ACSM stand", machineBeginner.sources.includes("acsm_2026"))

  console.log(`\n${checks - failures}/${checks} assertions passed`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
