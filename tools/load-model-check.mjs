#!/usr/bin/env node
/**
 * Run the real TypeScript load model against the spec's own reference rows, plus the cases
 * that must refuse or cap. Compiles lib/taz/load.ts and its tables to plain CommonJS in a
 * temp dir, then calls them; nothing here re-implements the model, so a disagreement means
 * the model is wrong, not the harness.
 *
 * Usage: node tools/load-model-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "loadcheck-"))
const require = createRequire(import.meta.url)
let failures = 0
let checks = 0

function fail(msg) {
  failures++
  console.log("  FAIL " + msg)
}

function eq(what, got, want) {
  checks++
  const ok = typeof want === "number" && typeof got === "number"
    ? Math.abs(got - want) < 0.051
    : JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fail(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`)
}

try {
  execFileSync("npx", [
    "tsc", "lib/taz/load.ts", "lib/taz/load-tables.ts",
    "--outDir", out, "--module", "commonjs", "--target", "es2020",
    "--moduleResolution", "node", "--strict", "--skipLibCheck",
  ], { stdio: "pipe" })

  const load = require(join(out, "load.js"))
  const { prescribeLoad, priorOneRm, oneRmFromSet, clearanceOf, priorTier, bmi, platesFor } = load

  const base = (over) => ({
    weightKg: 80,
    body: { age: 30, sex: "male", heightCm: 180 },
    shape: "average",
    level: "beginner",
    trainingWeeks: 12,
    ...over,
  })

  // ---- §7.3 and §7.4: every published row, through the model -------------------------
  const REF = {
    male: { bw: 80, heightCm: 180, rows: [
      ["squat", "beginner", 100, 65], ["squat", "intermediate", 140, 90], ["squat", "advanced", 180, 145],
      ["bench", "beginner", 80, 50], ["bench", "intermediate", 100, 65], ["bench", "advanced", 120, 95],
      ["deadlift", "beginner", 120, 80], ["deadlift", "intermediate", 160, 105], ["deadlift", "advanced", 200, 160],
      ["row", "beginner", 60, 40], ["row", "intermediate", 80, 50], ["row", "advanced", 120, 95],
      ["curl", "beginner", 33, 20], ["curl", "intermediate", 46, 30], ["curl", "advanced", 62, 50],
      ["skullcrusher", "beginner", 28, 20], ["skullcrusher", "intermediate", 44, 30], ["skullcrusher", "advanced", 60, 50],
    ] },
    female: { bw: 60, heightCm: 165, rows: [
      ["squat", "beginner", 45, 30], ["squat", "intermediate", 75, 50], ["squat", "advanced", 105, 85],
      ["bench", "beginner", 30, 20], ["bench", "intermediate", 45, 30], ["bench", "advanced", 66, 55],
      ["deadlift", "beginner", 60, 40], ["deadlift", "intermediate", 90, 60], ["deadlift", "advanced", 120, 95],
      ["row", "beginner", 27, 20], ["row", "intermediate", 42, 25], ["row", "advanced", 57, 45],
      ["curl", "beginner", 14, null], ["curl", "intermediate", 23, null], ["curl", "advanced", 35, 30],
      ["skullcrusher", "beginner", 12, null], ["skullcrusher", "intermediate", 18, null], ["skullcrusher", "advanced", 30, 25],
    ] },
  }
  const FAMILY_EXERCISE = {
    squat: "barbellsquat", bench: "benchpress", deadlift: "barbelldeadlift",
    row: "barbellrow", curl: "barbellcurl", skullcrusher: "skullcrusher",
  }

  for (const sex of ["male", "female"]) {
    const { bw, heightCm, rows } = REF[sex]
    for (const [family, level, e1rm, working] of rows) {
      const input = base({ weightKg: bw, body: { age: 30, sex, heightCm }, level })
      const prior = priorOneRm(family, input)
      eq(`§7 reference ${sex} ${family} ${level} e1RM`, Math.round(prior), e1rm)
      const r = prescribeLoad(FAMILY_EXERCISE[family], { ...input, calibratedOneRm: prior })
      if (r.kind !== "load") {
        fail(`${sex} ${family} ${level}: expected a load, got ${r.kind}`)
        continue
      }
      if (working === null) {
        checks++
        if (r.kg >= 20) fail(`${sex} ${family} ${level}: should sit below the 20 kg bar, got ${r.kg}`)
      } else {
        eq(`§7 reference ${sex} ${family} ${level} working`, r.kg, working)
      }
    }
  }

  // ---- the shape band cancels the BMI downgrade (§4.2, §4.5) --------------------------
  const heavy = base({ weightKg: 100, body: { age: 30, sex: "male", heightCm: 175 }, level: "intermediate" })
  eq("BMI of the heavy case", Math.round(bmi(heavy) * 10) / 10, 32.7)
  eq("BMI 30+ drops the tier", priorTier(heavy).tier, "beginner")
  eq("BMI 30+ drops it whatever the shape band says", priorTier({ ...heavy, shape: "lean" }).tier, "beginner")
  const noShape = prescribeLoad("benchpress", { ...heavy, calibratedOneRm: 120 })
  eq("a lean shape cannot restore a tier", noShape.kind === "load" ? noShape.kg : null, 80)

  // ---- age -----------------------------------------------------------------------------
  eq("age 30 plateau", load.ageFactor(30), 1)
  eq("age 65 factor", load.ageFactor(65), 0.67)
  const older = base({ body: { age: 65, sex: "male", heightCm: 175 }, trainingWeeks: 0 })
  eq("older beginner first phase band", load.bandFor(older).band, 0.45)
  eq("older beginner after four weeks", load.bandFor({ ...older, trainingWeeks: 6 }).band, 0.6)
  eq("older beginner reps", load.repRangeFor(older), [10, 15])
  const teen = base({ body: { age: 16, sex: "male", heightCm: 175 } })
  eq("youth cap", load.bandFor(teen).band, 0.6)

  // ---- screening -----------------------------------------------------------------------
  eq("chest pain refers", clearanceOf(base({ screening: { symptoms: "yes" } })).status, "refer")
  eq("180/110 refers", clearanceOf(base({ screening: { bp: "very_high" } })).status, "refer")
  eq("clinician 'avoid' refers", clearanceOf(base({ screening: { restriction: "avoid" } })).status, "refer")
  const cardiac = prescribeLoad("benchpress", base({ screening: { heart: "yes" }, calibratedOneRm: 100 }))
  checks++
  if (cardiac.kind !== "load" || Math.abs(cardiac.band - 0.6) > 1e-9) fail(`cardiac cap: ${JSON.stringify(cardiac)}`)
  const declined = prescribeLoad("benchpress", base({ screening: { symptoms: "declined" } }))
  checks++
  if (declined.kind !== "load") fail("a declined screening must still produce a conservative number")
  else if (!declined.notes.includes("unscreened")) fail("a declined screening must be marked unscreened")
  const ceiling = prescribeLoad("benchpress", base({
    screening: { restriction: "ceiling", ceilingKg: 30 }, calibratedOneRm: 120,
  }))
  eq("clinician ceiling holds the load", ceiling.kind === "load" ? ceiling.kg : null, 30)
  eq("ceiling is flagged", ceiling.kind === "load" ? ceiling.capped : null, true)

  // ---- calibration ---------------------------------------------------------------------
  eq("calibration needs 3 reps", oneRmFromSet(60, 2), null)
  eq("calibration refuses 9 reps", oneRmFromSet(60, 9), null)
  eq("60 kg x 5 reps", oneRmFromSet(60, 5), 69)
  const before = prescribeLoad("benchpress", base())
  const after = prescribeLoad("benchpress", base({ calibratedOneRm: 71 }))
  eq("before calibration the card is provisional", before.kind === "load" ? before.provisional : null, true)
  eq("after calibration it is the user's number", after.kind === "load" ? after.basis : null, "calibrated")

  // ---- missing body facts ---------------------------------------------------------------
  const missing = prescribeLoad("benchpress", base({ body: { sex: "male" } }))
  eq("missing age and height are named", missing.kind === "missing_body" ? missing.missing : null, ["age", "height"])

  // ---- a movement with no published ratio ----------------------------------------------
  eq("flys get start-light, not an invented ratio", prescribeLoad("dbfly", base()).kind, "start_light")
  eq("dumbbell row has no published ratio: start light", prescribeLoad("dbrow", base()).kind, "start_light")
  eq("dumbbell curl has no published ratio: start light", prescribeLoad("dbcurl", base()).kind, "start_light")
  eq("machine chest press has no source: start light", prescribeLoad("machinechestpress", base()).kind, "start_light")

  // ---- the plan's reps come from the module, not from the goal alone -----------------
  // The defect this asserts against: a strength goal used to hand a beginner 4-6 reps at
  // 65% of an estimated maximum, which is a warm-up wearing a strength label.
  // The engine imports through the "@/" alias, so it needs the project config to compile.
  const engineOut = join(out, "engine")
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: engineOut, module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [join(process.cwd(), "lib/coach/plan.ts"), join(process.cwd(), "lib/coach/engine.ts"), join(process.cwd(), "lib/taz/load.ts")],
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  // tsc does not rewrite the "@/" alias, so resolve it here to the compiled output.
  const Module = require("node:module")
  const origResolve = Module._resolveFilename
  Module._resolveFilename = function (request, ...rest) {
    if (typeof request === "string" && request.startsWith("@/")) {
      // A JSON import stays JSON. muscles.ts imports @/data/catalogue/muscle-map.json, and
      // appending .js to that asks for a file that never exists. Same rule as segmental-check.
      const base = join(engineOut, request.slice(2))
      return origResolve.call(this, request.endsWith(".json") ? base : base + ".js", ...rest)
    }
    return origResolve.call(this, request, ...rest)
  }
  const engine = require(join(engineOut, "lib/coach/plan.js"))
  const strengthBeginner = {
    onboarded: true, injuries: [], equipment: "gym",
    equipmentItems: ["bodyweight", "machine", "bench", "barbell", "dumbbell", "pullup_bar"],
    weight: 80, body: { age: 30, sex: "male", heightCm: 178 }, level: "beginner",
    goal: "strength", targetDate: "2027-03-01", plan: { setDelta: 0, cardio: false }, createdAt: Date.now(),
  }
  const prog = engine.programFor(strengthBeginner)
  const allReps = []
  for (const day of prog.days) {
    for (const x of [...day.exercises, ...(day.finishers ?? [])]) {
      if (x.unit === "reps") allReps.push(x.reps)
    }
  }
  const below = allReps.filter((r) => r < 8)
  eq("a strength-goal beginner is never prescribed fewer than 8 reps", below, [])
  eq("and the plan is not empty", allReps.length > 0, true)

  // ---- the sentence follows the tier, never the card ------------------------------
  const untrainedCard = prescribeLoad("benchpress", base({ trainingWeeks: 2 }))
  eq("a first-month card says the lift is new", untrainedCard.kind === "load" ? untrainedCard.sentence : null, "first_session")
  const trainedCard = prescribeLoad("benchpress", base({ level: "intermediate" }))
  eq("an intermediate card never says the lift is new", trainedCard.kind === "load" ? trainedCard.sentence : null, "first_session_trained")
  const advCard = prescribeLoad("benchpress", base({ level: "advanced" }))
  eq("advanced gets the trained provisional sentence too", advCard.kind === "load" ? advCard.sentence : null, "first_session_trained")
  const advCal = prescribeLoad("benchpress", base({ level: "advanced", calibratedOneRm: 120 }))
  eq("and the trained working sentence once calibrated", advCal.kind === "load" ? advCal.sentence : null, "working_trained")

  // ---- §7.7: the ratio applies to the 1RM prior, not to the opening set --------------
  // The named case: an 80 kg male beginner's dumbbell bench press is 16 kg PER HAND.
  // 32 is the total across both hands; reading the ratio as per hand would double it to 32,
  // and applying it after the opening would give the old 20 kg convention number.
  const dbBench = prescribeLoad("dbbenchpress", base()) // 80 kg, beginner tier, the specialist's worked example
  eq("dumbbell bench is a per-hand number", dbBench.kind === "load" ? dbBench.perHand : null, true)
  eq("80 kg male beginner dumbbell bench: 16 kg per hand before the rack step", dbBench.kind === "load" ? dbBench.exactKg : null, 16)
  eq("and 15 kg on a 2.5 kg rack", dbBench.kind === "load" ? dbBench.kg : null, 15)
  eq("the dumbbell prior is 0.80 of the barbell prior, as a total", dbBench.kind === "load" ? dbBench.chain.prior : null, 64)
  eq("the opening set is half of the adjusted prior, as a total", dbBench.kind === "load" ? dbBench.chain.openingKg : null, 32)
  eq("the ratio is not applied per hand", dbBench.kind === "load" ? dbBench.exactKg * 2 : null, 32)
  const dbPress = prescribeLoad("shoulderpress", base({ trainingWeeks: 4 }))
  eq("dumbbell press uses its own 0.93 ratio", dbPress.kind === "load" ? dbPress.chain.ratio : null, 0.35)
  eq("press prior is the 0.93 of the barbell prior", dbPress.kind === "load" ? dbPress.chain.prior : null, 26)

  // ---- the rack tile is not the progression -----------------------------------------
  // The card shows two different "nexts": the next dumbbell on the rack (what to pick up if
  // this one is wrong) and the working weight the band produces (what the progression moves
  // to). They must come from different fields, or the card contradicts itself.
  const rack = prescribeLoad("dbbenchpress", base())
  eq("the rack tile is one step above the prescribed weight", rack.kind === "load" ? rack.rackNext - rack.kg : null, 2.5)
  eq("and it is a different field from the progression", rack.kind === "load" ? rack.rackNext !== rack.nextKg : null, true)
  // On a 2.5 kg rack the band's working weight can round onto the same rung as the opening
  // set, which is why the card only claims a move when the number actually changes.
  eq("the progression is the band's number, not the rack's", rack.kind === "load" ? rack.nextKg : null, 20)
  eq("the progression is above the opening set here", rack.kind === "load" ? rack.nextKg > rack.kg : null, true)

  // ---- plates ---------------------------------------------------------------------------
  eq("65 kg on a 20 kg bar", platesFor(65), [20, 2.5])
  eq("95 kg on a 20 kg bar", platesFor(95), [25, 10, 2.5])
  eq("the bar alone", platesFor(20), [])

  // ---- the question the owner asked: 30, average, first month, dumbbells only ----------
  console.log("\n30 years old, average build, first month of training, dumbbells only")
  for (const [sex, bw] of [["male", 80], ["female", 60], ["unspecified", 70]]) {
    const input = {
      weightKg: bw,
      body: { age: 30, sex, heightCm: sex === "female" ? 165 : 178 },
      shape: "average",
      level: "beginner",
      trainingWeeks: 4,
    }
    const first = prescribeLoad("dbbenchpress", input)
    const barbell = prescribeLoad("benchpress", input)
    console.log(
      `  ${sex.padEnd(12)} ${String(bw).padStart(3)} kg  ` +
      `dumbbells: ${first.kind === "load" ? first.kg + " kg/hand" : first.kind}` +
      `  |  barbell opening ${barbell.kind === "load" ? barbell.kg + " kg" : barbell.kind}`,
    )
  }

  if (failures > 0) {
    console.log(`\nLOAD MODEL: FAIL (${failures} of ${checks} checks)`)
    process.exitCode = 1
  } else {
    console.log(`\nLOAD MODEL: OK (${checks} checks, including all 36 published reference rows)`)
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}
