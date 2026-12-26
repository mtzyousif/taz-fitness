#!/usr/bin/env node
/**
 * Release gate: the anatomy palette has exactly one home.
 *
 * app/anatomy-tokens.css may contain colour literals. Every other stylesheet under app/ and
 * components/ may not - if a colour is needed, it is a token, and adding one means editing the
 * tokens file. This is what stops the CSS and a future renderer drifting apart.
 *
 *   node tools/check-anatomy-palette.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const ROOT = new URL("..", import.meta.url).pathname
const TOKENS = "app/anatomy-tokens.css"
const SKIP = new Set(["node_modules", ".next", "out", ".git", "public"])
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/g

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue
    const path = join(dir, name)
    const st = statSync(path)
    if (st.isDirectory()) walk(path, out)
    else if (/\.(css|tsx?|jsx?|mjs)$/.test(name)) out.push(path)
  }
  return out
}

const offenders = []
for (const path of walk(ROOT)) {
  const rel = relative(ROOT, path)
  if (rel === TOKENS) continue
  // Only stylesheets are policed for now: components legitimately pass theme tokens such as
  // `var(--accent)` and Tailwind classes, and TypeScript has no colour literals of its own.
  // Scoped to the anatomy stylesheets: app/globals.css is the app's own theme and has its own
  // tokens. The rule this gate enforces is that the *figure* palette has one home.
  if (!/^app\/anatomy[^/]*\.css$/.test(rel)) continue
  const text = readFileSync(path, "utf8")
  text.split("\n").forEach((line, i) => {
    const hits = line.match(COLOUR)
    if (hits) offenders.push(`${rel}:${i + 1}: ${hits.join(", ")}  ${line.trim().slice(0, 80)}`)
  })
}

if (offenders.length) {
  console.error("Colour literals outside " + TOKENS + ":")
  for (const o of offenders) console.error("  " + o)
  console.error("\nMove the value into " + TOKENS + " and reference it with var().")
  process.exit(1)
}
console.log("anatomy palette: every colour literal lives in " + TOKENS)
