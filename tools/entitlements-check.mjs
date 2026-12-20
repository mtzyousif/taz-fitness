#!/usr/bin/env node
/**
 * Entitlements: the gates are live while every profile resolves to entitled, and no screen is
 * allowed to ask about a tier directly.
 *
 * Usage: node tools/entitlements-check.mjs
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRequire } from "node:module"

const out = mkdtempSync(join(tmpdir(), "entcheck-"))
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
      noEmit: false, outDir: join(out, "e"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [join(process.cwd(), "lib/taz/entitlements.ts"), join(process.cwd(), "lib/taz/bmi.ts")],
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
  const e = require(join(out, "e", "lib/taz/entitlements.js"))

  const premium = { entitlement: "premium" }
  const free = { entitlement: "free" }
  const unset = {}

  // every declared surface resolves for an entitled profile, so the gates are live but open
  for (const s of Object.keys(e.SURFACES)) {
    eq(`a premium profile can use ${s}`, e.can(premium, s), true)
    eq(`a profile with no tier field resolves as the default for ${s}`, e.can(unset, s), true)
  }

  // the two splits, which are the reason this is a surface layer and not a feature flag
  eq("a free profile keeps the injury swap", e.can(free, "injury_swap"), true)
  eq("a free profile does not get the rebuilt plan", e.can(free, "injury_plan"), false)
  eq("a free profile keeps the BMI number", e.can(free, "bmi_number"), true)
  eq("a free profile does not get the reading against shape", e.can(free, "bmi_reading"), false)
  eq("a free profile does not get the load calculator", e.can(free, "load_calculator"), false)

  // safety is never behind the gate: the free surface of the injury feature is free in both tiers
  eq("the injury swap is free in both tiers",
     e.can(premium, "injury_swap") && e.can(free, "injury_swap"), true)

  // the default is entitled, so the live app behaves exactly as it did before the layer existed
  eq("the default tier is premium", e.DEFAULT_TIER, "premium")
  eq("an unknown tier string resolves to the default", e.tierOf({ entitlement: "gold" }), "premium")

  // the feature list is one declaration, and every surface belongs to a declared feature
  const features = Object.keys(e.FEATURE_LABELS)
  const bad = Object.keys(e.SURFACES).filter((s) => !features.includes(e.SURFACES[s].feature))
  eq("every surface belongs to a declared feature", bad, [])
  eq("every feature has at least one surface", features.filter((f) => e.surfacesOf(f).length === 0), [])

  // no screen reads the tier directly: they ask the layer
  const files = []
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, name.name)
      if (name.isDirectory()) { if (name.name !== "node_modules") walk(full); continue }
      if (/\.(ts|tsx)$/.test(name.name)) files.push(full)
    }
  }
  walk(join(process.cwd(), "components"))
  const offenders = files.filter((f) => /\.entitlement\b/.test(readFileSync(f, "utf8")))
  eq("no component reads profile.entitlement directly", offenders.map((f) => f.replace(process.cwd() + "/", "")), [])

  // ---- BMI: the number is free, the reading is the paid surface ----------------------
  const bmiMod = require(join(out, "e", "lib/taz/bmi.js"))
  eq("BMI of 80 kg at 1.78 m", bmiMod.computeBmi({ weightKg: 80, body: { heightCm: 178, age: 30, sex: "male" }, level: "beginner" }).value, 25.2)
  eq("a missing height gives no number", bmiMod.computeBmi({ weightKg: 80, body: {}, level: "beginner" }).value, null)
  eq("the band comes from the number", bmiMod.bmiBand(24.9), "normal")
  eq("and the cut-offs are the published ones", [bmiMod.bmiBand(18.4), bmiMod.bmiBand(25), bmiMod.bmiBand(30)], ["under", "over", "obese"])
  eq("a normal BMI on a lean build", bmiMod.readingFor("normal", "lean"), "normal_lean")
  eq("the same normal BMI on a heavier build", bmiMod.readingFor("normal", "heavier"), "normal_heavier")
  eq("a BMI over 30 on a lean build is not read as fat", bmiMod.readingFor("obese", "lean"), "obese_lean")
  eq("and an unanswered shape defaults to average", bmiMod.readingFor("over", undefined), "over_average")

  console.log(`\nENTITLEMENTS: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks)`)
  if (failures > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
