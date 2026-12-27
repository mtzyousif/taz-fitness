#!/usr/bin/env node
/**
 * Entitlements: one tier, so every surface answers yes, no screen reads a tier, and the
 * free/premium machinery is gone from the module rather than left as dead code.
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

  const asked = [{}, null, undefined, { bodyShape: "lean" }, { bodyShape: "heavier" }]

  // one tier: every declared surface answers yes, whoever is asking
  for (const surface of Object.keys(e.SURFACES)) {
    for (const who of asked) {
      eq(`${surface} answers yes for ${JSON.stringify(who) ?? "null"}`, e.can(who, surface), true)
    }
  }

  // the promise is gone from the module, not just disabled
  eq("no feature labels ship", e.FEATURE_LABELS, undefined)
  eq("no default tier ships", e.DEFAULT_TIER, undefined)
  eq("no tier resolver ships", e.tierOf, undefined)
  eq("no surface declares a tier",
     Object.keys(e.SURFACES).filter((surface) => "tier" in e.SURFACES[surface]), [])

  // the feature list is still one declaration, and every surface belongs to a declared feature
  const features = ["load_calculator", "bmi_with_shape", "segmental", "adaptive_plan", "injury_plan"]
  const bad = Object.keys(e.SURFACES).filter((surface) => !features.includes(e.SURFACES[surface].feature))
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
