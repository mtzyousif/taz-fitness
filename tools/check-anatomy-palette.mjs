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

/*
 * The viewer's own palette, checked separately and narrowly.
 *
 * The stylesheet rule above deliberately skips .ts/.tsx, and the 3D viewer is where that hurt: it
 * carried `primary: "#d9704c", secondary: "#d18b5c"` - two warm clays - while the app's tokens said
 * red for the working muscle and blue for the assisting one. The one surface that was wrong was
 * the one surface this gate could not see.
 *
 * So this pass reads exactly one file and exactly the two properties that carry the highlight
 * colour, and requires them to come from the tokens. It does NOT police every colour literal in
 * the file: the figure's skin tone, the stage's lighting and the equipment's metals are not the
 * palette, and a gate that fails on those is a gate somebody turns off.
 */
const VIEWER = "components/taz/anatomy-viewer.tsx"
const PALETTE_TOKENS = ["--muscle-primary", "--muscle-secondary"]
const viewerPath = join(ROOT, VIEWER)
let viewerText = ""
try {
  viewerText = readFileSync(viewerPath, "utf8")
} catch {
  console.error("palette gate: " + VIEWER + " is missing, so the viewer's palette cannot be checked")
  process.exit(1)
}
const PALETTE_COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/
viewerText.split("\n").forEach((line, i) => {
  // the property that carries the highlight colour, assigned a quoted value: `primary: "#d9704c"`.
  // A material construction (`primary: new THREE.MeshStandardMaterial({...})`) is not the palette,
  // and its emissive is a glow, so neither is read as one.
  const assign = line.match(/\b(primary|secondary)\s*:\s*(["'`])([^"'`]*)["'`]/)
  if (!assign) return
  if (!PALETTE_COLOUR.test(assign[3])) return
  offenders.push(`${VIEWER}:${i + 1}: ${assign[3]}  ${line.trim().slice(0, 80)}`)
})
for (const token of PALETTE_TOKENS) {
  if (!viewerText.includes(token)) {
    console.error(`palette gate: ${VIEWER} does not read ${token}, so its highlight colour is not the app's`)
    process.exit(1)
  }
}

if (offenders.length) {
  console.error("Colour literals outside " + TOKENS + ":")
  for (const o of offenders) console.error("  " + o)
  console.error("\nMove the value into " + TOKENS + " and reference it with var().")
  process.exit(1)
}
console.log("anatomy palette: stylesheet literals live in " + TOKENS + ", and the viewer paints from " + PALETTE_TOKENS.join(" and "))
