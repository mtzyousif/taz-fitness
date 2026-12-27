#!/usr/bin/env node
/**
 * The log bar's opening state, checked against the same function the screen uses.
 *
 * The defect this exists for: the bar opened at zero reps while the plan's number sat in the
 * placeholder, so the log button was disabled on open and a tap did nothing. A source read would
 * not have caught that; running the function the screen runs does.
 *
 * Usage: node tools/log-entry-check.mjs
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { createRequire } from "node:module"

let failures = 0
let checks = 0

function eq(what, got, want) {
  checks++
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++
    console.log(`  FAIL ${what}\n        got ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)
  }
}

const out = mkdtempSync(join(tmpdir(), "logentry-"))
const require = createRequire(import.meta.url)
try {
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    extends: join(process.cwd(), "tsconfig.json"),
    compilerOptions: {
      noEmit: false, outDir: join(out, "js"), module: "commonjs", moduleResolution: "node",
      jsx: "react-jsx", incremental: false, plugins: [], baseUrl: process.cwd(),
    },
    include: [],
    files: [join(process.cwd(), "lib/taz/log-entry.ts")],
  }))
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { stdio: "pipe" })
  const { logEntryDefaults, canLog } = require(join(out, "js", "log-entry.js"))

  // The case that was broken: a movement whose plan asks for ten reps opens recordable.
  const open = logEntryDefaults(10)
  eq("the bar opens at the plan's target, not at zero", open.reps, 10)
  eq("one tap records one set, never the plan's four", open.sets, 1)
  eq("a ten-rep movement can be logged on open", canLog(open), true)

  // A seconds-based movement and a zero target keep the button honest rather than inventing a rep.
  eq("a thirty-second hold opens at thirty", logEntryDefaults(30).reps, 30)
  eq("a zero target is not recordable", canLog(logEntryDefaults(0)), false)
  eq("a fractional target is rounded to whole reps", logEntryDefaults(9.6).reps, 10)
  eq("a NaN target is not recordable", canLog(logEntryDefaults(Number.NaN)), false)
  eq("no sets is not recordable", canLog({ sets: 0, reps: 10 }), false)

  // And the screen has to use it: the defect was a screen that owned its own zero.
  const viewer = readFileSync(join(process.cwd(), "components/taz/exercise-viewer.tsx"), "utf8")
  eq("the exercise screen opens its log bar from logEntryDefaults", /logEntryDefaults\s*\(/.test(viewer), true)
  eq("the exercise screen asks canLog before it offers the log button", /canLog\s*\(/.test(viewer), true)
} finally {
  rmSync(out, { recursive: true, force: true })
}

console.log(`\nLOG ENTRY: ${failures === 0 ? "OK" : "FAIL"} (${checks} checks, ${failures} failing)`)
process.exit(failures === 0 ? 0 : 1)
