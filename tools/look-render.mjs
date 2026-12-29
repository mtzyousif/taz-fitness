#!/usr/bin/env node
/**
 * Render the app's own looks to PNG, at one camera, so frames can be compared and so nobody
 * invents a palette again.
 *
 * Why this exists: on 29 Dec a look the user approved was rendered by a scratch script whose
 * skin albedo and exposure (#F6EAD0 at 3.4) appear in no branch, no commit and no doc. The app's
 * looks live in LOOK_TONES in components/taz/anatomy-viewer.tsx and nowhere else. A frame rendered
 * from re-typed numbers is not evidence of what the app draws, and two agents spent an afternoon
 * rendering with their own rasterisers because they could not find a pipeline.
 *
 * So this script reads the tones OUT OF THE SOURCE rather than carrying its own copy, and renders
 * through the built app in a browser. If LOOK_TONES moves or changes shape, this fails loudly
 * instead of drifting.
 *
 * Usage:
 *   node tools/look-render.mjs --dir out --out /tmp/looks            # all three looks
 *   node tools/look-render.mjs --dir out --out /tmp/looks --look 1   # just one
 *   node tools/look-render.mjs --dir out --out /tmp/looks --exercise barbellsquat --view quarter
 *
 * Options:
 *   --dir        directory to serve (a `next build` export, e.g. out)          default: out
 *   --out        where the PNGs go                                              default: ./look-frames
 *   --exercise   app exercise id the anatomy page opens on                      default: benchpress
 *   --view       front | quarter | quarter-right | back | side                   default: quarter
 *   --look       repeatable: 1, 2, 3, or "all"                                   default: all
 *   --port       local port for the static server                               default: 4319
 *   --chrome     chrome binary to drive                                         default: google-chrome
 *
 * The look is chosen through the app's own ?look= parameter (components/taz/anatomy-viewer.tsx
 * resolveLook), which selects one of LOOK_TONES and changes no value. The frame is therefore the
 * app's real output, not a reconstruction.
 */
import { createServer } from "node:http"
import { readFileSync, existsSync, mkdirSync, statSync } from "node:fs"
import { join, extname, resolve } from "node:path"
import { execFileSync } from "node:child_process"

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}
const optAll = (name) => args.reduce((acc, a, i) => (a === `--${name}` ? [...acc, args[i + 1]] : acc), [])

const DIR = resolve(opt("dir", "out"))
const OUT = resolve(opt("out", "look-frames"))
const EXERCISE = opt("exercise", "benchpress")
const VIEW = opt("view", "quarter")
const PORT = Number(opt("port", "4319"))
const CHROME = opt("chrome", "google-chrome")
const requested = optAll("look")
const LOOKS = requested.length === 0 || requested.includes("all") ? ["1", "2", "3"] : requested

/* ---- the tones, read from the source that draws them ---- */

const VIEWER = "components/taz/anatomy-viewer.tsx"
const source = readFileSync(VIEWER, "utf8")
const block = source.match(/const LOOK_TONES: Record<LookVariant, LookTone> = \{([\s\S]*?)\n\}/)
if (!block) {
  console.error(`${VIEWER}: LOOK_TONES not found in the shape this script reads.`)
  console.error("Fix this script rather than typing the colours here: a re-typed palette is how the drift started.")
  process.exit(2)
}
const tones = {}
for (const m of block[1].matchAll(/(\d+):\s*\{([\s\S]*?)\n\s*\},/g)) {
  const [, variant, body] = m
  const field = (name) => {
    const hit = body.match(new RegExp(`\\b${name}:\\s*("(?:[^"]*)"|[0-9.]+)`))
    return hit ? hit[1].replace(/"/g, "") : null
  }
  tones[variant] = { body: field("body"), exposure: field("exposure") }
}
const wanted = LOOKS.filter((l) => tones[l])
if (wanted.length !== LOOKS.length) {
  console.error(`${VIEWER}: asked for looks ${LOOKS.join(", ")}, source has ${Object.keys(tones).join(", ")}`)
  process.exit(2)
}
console.log("looks, read from " + VIEWER + ":")
for (const l of wanted) console.log(`  look ${l}: body ${tones[l].body} exposure ${tones[l].exposure}`)

/* ---- serve the built app ---- */

if (!existsSync(join(DIR, "anatomy"))) {
  console.error(`${DIR} does not look like a built app (no anatomy/ inside). Run next build first.`)
  process.exit(2)
}
mkdirSync(OUT, { recursive: true })

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".woff2": "font/woff2",
  ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain",
}
const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0])
  let path = join(DIR, url)
  try {
    if (statSync(path).isDirectory()) path = join(path, "index.html")
  } catch {
    path = join(DIR, "404.html")
  }
  if (!existsSync(path)) {
    res.statusCode = 404
    return res.end("not found")
  }
  res.setHeader("content-type", TYPES[extname(path)] ?? "application/octet-stream")
  res.end(readFileSync(path))
})

server.listen(PORT, "127.0.0.1", () => {
  const base = `http://127.0.0.1:${PORT}`
  for (const look of wanted) {
    const file = join(OUT, `look-${look}.png`)
    const url = `${base}/anatomy/?exercise=${encodeURIComponent(EXERCISE)}&view=${VIEW}&paused=1&look=${look}`
    try {
      execFileSync(CHROME, [
        "--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--force-device-scale-factor=1", "--window-size=390,844", "--hide-scrollbars",
        "--virtual-time-budget=20000", `--screenshot=${file}`, url,
      ], { stdio: "pipe", timeout: 90_000 })
      console.log(`  wrote ${file}   (look ${look}, ${tones[look].body}, exposure ${tones[look].exposure})`)
    } catch (error) {
      console.error(`  FAILED look ${look}: ${error.message}`)
      console.error("  If this is a headless WebGL failure the frame will show the SVG fallback; check the PNG.")
    }
  }
  server.close()
})
