#!/usr/bin/env node
/**
 * The knowledge base ships twice: compiled into the app as the offline default, and as
 * public/coach/knowledge.json, which a newer version can replace on a phone without a rebuild.
 * The two must be identical, and nothing was checking it. The 2026-12-21 level-band change was
 * made in lib/coach/knowledge.ts and left the static file on the old numbers until it was caught
 * by hand, which is the defect this file exists to prevent.
 *
 * Usage: node tools/knowledge-file-check.mjs
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

const root = process.cwd()
const bundled = JSON.parse(readFileSync(join(root, "public/coach/knowledge.json"), "utf8"))

// the TS module, read as text: importing it would need a compile step for one comparison
const src = readFileSync(join(root, "lib/coach/knowledge.ts"), "utf8")
const version = Number((src.match(/^\s*version:\s*(\d+),/m) ?? [])[1])
const bands = [...src.matchAll(/setsPerWeek:\s*\[(\d+),\s*(\d+)\]/g)].map((m) => [Number(m[1]), Number(m[2])])

let failures = 0
const eq = (what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++
    console.log(`  FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)
  }
}

eq("the static file carries the bundled version", bundled.version, version)
eq("the static file carries the bundled level bands", bundled.volume.map((v) => v.setsPerWeek), bands)
eq("the static file holds every exercise", bundled.exercises.length, 87)

console.log(`\nKNOWLEDGE FILE: ${failures === 0 ? "OK" : "FAIL"} (version ${bundled.version}, ${bundled.exercises.length} exercises)`)
if (failures > 0) process.exitCode = 1
