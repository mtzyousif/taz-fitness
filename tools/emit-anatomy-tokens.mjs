#!/usr/bin/env node
/**
 * Writes public/anatomy-tokens.json from app/anatomy-tokens.css.
 *
 * A renderer that cannot read CSS custom properties (offscreen canvas, a 3D scene built at
 * build time, a native view) consumes this JSON. It is generated from the tokens file, so the
 * CSS stays the single source and the JSON is never edited by hand.
 *
 *   node tools/emit-anatomy-tokens.mjs
 */
import { readFileSync, writeFileSync } from "node:fs"

const css = readFileSync(new URL("../app/anatomy-tokens.css", import.meta.url), "utf8")
const tokens = {}
for (const [, name, value] of css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
  tokens[name] = value.trim()
}
// resolve var() aliases so a consumer gets a usable value
const resolve = (v, depth = 0) => {
  const m = v.match(/^var\(--([a-z0-9-]+)\)$/)
  if (!m || depth > 8) return v
  return resolve(tokens[m[1]] ?? v, depth + 1)
}
const resolved = Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, resolve(v)]))
const out = new URL("../public/anatomy-tokens.json", import.meta.url)
writeFileSync(out, JSON.stringify(resolved, null, 2) + "\n")
console.log(`wrote public/anatomy-tokens.json (${Object.keys(resolved).length} tokens)`)
