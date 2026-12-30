#!/usr/bin/env node
/**
 * Every surface the entitlement layer declares must have something behind it.
 *
 * This exists because two did not: `injury_plan` and `adaptive_plan` were declared, `can()`
 * answered yes for them, and no code produced them. The first assertion is therefore the guard:
 * a declared surface with no implementation fails here, by name.
 *
 * Then the two views are exercised on real profiles - a knee-area injury for the rebuilt plan, a
 * deload week and the plan buttons for the change record - because a function that returns an
 * empty object satisfies "it exists" and not "it works".
 *
 * Usage: node tools/premium-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "premcheck-"))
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

try {
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: join(out, "e"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [
      join(process.cwd(), "lib/taz/premium.ts"),
      join(process.cwd(), "lib/taz/entitlements.ts"),
      join(process.cwd(), "lib/taz/load.ts"),
      join(process.cwd(), "lib/taz/bmi.ts"),
      join(process.cwd(), "lib/taz/segmental.ts"),
    ],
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
  const mod = (p) => require(join(out, "e", p + ".js"))
  const ent = mod("lib/taz/entitlements")
  const prem = mod("lib/taz/premium")
  const eng = mod("lib/coach/engine")
  const know = mod("lib/coach/knowledge")
  const data = mod("lib/taz/data")

  // ---- the guard: a declared surface with nothing behind it fails here -------------------
  const declared = Object.keys(ent.SURFACES).sort()
  const implemented = Object.keys(prem.SURFACE_IMPL).sort()
  eq("every declared surface has an implementation named", declared.filter((s) => !implemented.includes(s)), [])
  eq("and no implementation names a surface that is not declared", implemented.filter((s) => !declared.includes(s)), [])

  const missing = []
  for (const [surface, impl] of Object.entries(prem.SURFACE_IMPL)) {
    let target = null
    try { target = mod(impl.module)[impl.export] } catch { missing.push(`${surface}: ${impl.module} does not load`) }
    if (!target) missing.push(`${surface}: ${impl.module}#${impl.export} is not exported`)
    else if (typeof target !== "function") missing.push(`${surface}: ${impl.module}#${impl.export} is not a function`)
  }
  eq("every named implementation resolves to a real function", missing, [])

  // ---- injury_plan: the plan rebuilt around the injury ----------------------------------
  // The clock the code under test reads, not a date the check was written on. With a fixed
  // fixture date, "a first week" stopped being week 1 on 28 December and this check failed
  // from then on - which is what a check nobody runs looks like from the inside.
  const now = Date.now()
  const answers = {
    goal: "general", daysPerWeek: 3, sessionMinutes: 45,
    experience: "beginner", sleepHours: 7, activity: "moderate", diet: "none",
  }
  const base = {
    onboarded: true, injuries: [], equipment: "gym",
    equipmentItems: ["bodyweight", "machine", "bench", "barbell", "dumbbell", "pullup_bar"],
    weight: 80, body: { age: 30, sex: "male", heightCm: 178 },
    level: "beginner", goal: "general", targetDate: "2027-03-01",
    plan: { setDelta: 0, cardio: false }, createdAt: now,
  }
  const healthy = prem.injuryPlanView(base, answers)
  eq("a profile with no injury gets no rebuilt plan", [healthy.applied, healthy.days.length], [false, 0])

  // a knee-area injury: the contraindication maps the quads region to the knee joint load
  const hurt = { ...base, injuries: [{ region: "quads", severity: "moderate" }] }
  const view = prem.injuryPlanView(hurt, answers)
  eq("an injury that blocks a joint load rebuilds the plan", view.applied, true)
  eq("and the view names the region", view.regions, ["quads"])
  ok("and it says what left and what replaced it", view.days.some((d) => d.removed.length > 0), JSON.stringify(view.days))
  const kneeLoad = know.DEFAULT_KNOWLEDGE.contraindications.find((c) => c.jointLoad === "knee")
  ok("the rebuilt plan carries no knee loading", view.days.length > 0 &&
     eng.buildProgram(answers, hurt, know.DEFAULT_KNOWLEDGE).days.every((d) =>
       [...d.exercises, ...d.finishers].every((e) => {
         const ke = know.DEFAULT_KNOWLEDGE.exercises.find((x) => x.id === e.id)
         return !ke || !ke.jointLoad.includes("knee")
       })), JSON.stringify(kneeLoad))
  const everyRemovedKnown = view.days.every((d) => d.removed.every((r) => Boolean(data.getExercise(r.id))))
  eq("every removed movement is a real catalogue id", everyRemovedKnown, true)
  const overlap = view.days.filter((d) => d.added.some((id) => d.removed.some((r) => r.id === id)))
  eq("nothing is reported as both removed and added", overlap, [])

  // ---- adaptive_plan: the change record the plan already holds --------------------------
  const program = eng.buildProgram(answers, base, know.DEFAULT_KNOWLEDGE)
  const quiet = prem.adaptivePlanView(program, base)
  eq("a first week with no adjustments has no changes", quiet.changes, [])
  eq("and it reports the week it is", [quiet.weekIndex, quiet.deload], [1, false])
  eq("and the block length", quiet.deloadEveryWeeks, program.deloadEveryWeeks)

  const adjusted = { ...base, plan: { setDelta: -1, cardio: true } }
  const adjustedView = prem.adaptivePlanView(eng.buildProgram(answers, adjusted, know.DEFAULT_KNOWLEDGE), adjusted)
  eq("the two plan buttons are reported as changes", adjustedView.changes.map((c) => c.kind), ["easier", "cardio"])

  // a profile four weeks into its block lands on the deload week
  const old = { ...base, createdAt: now - 3 * 7 * DAY }
  const deloadProgram = eng.buildProgram(answers, old, know.DEFAULT_KNOWLEDGE)
  const deloadView = prem.adaptivePlanView(deloadProgram, old)
  eq("the deload week is reported as the change it is", [deloadView.deload, deloadView.changes[0]?.kind], [true, "deload"])

  console.log(`\nPREMIUM SURFACES: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks, ${declared.length} declared surfaces, all implemented)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
