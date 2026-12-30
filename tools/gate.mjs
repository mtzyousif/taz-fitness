#!/usr/bin/env node
/**
 * gate.mjs - walks the judge's path through the built app and fails loudly when any step of the
 * loop we sell does not actually run.
 *
 * What it proves: the interview produces a plan, an exercise sheet opens with its canvas and its
 * clip, the first-session card is there, a 3 x 12 log at 12 kg is accepted, the next-session card
 * reacts to it, the log survives a reload, an Arabic browser gets a right-to-left document, and no
 * page throws while all of that happens.
 *
 * What it does not prove: that the differentiator is present or good. It cannot tell a good muscle
 * map from a wrong one, a readable figure from a blurry one, or a fair plan from a bad one. It only
 * proves the loop runs.
 *
 * Usage:
 *   node tools/gate.mjs --base-path /taz-fitness   # walk the build that ships
 *   node tools/gate.mjs --out dir                  # serve another build directory
 *   node tools/gate.mjs --chrome /path             # point at a browser (or set CHROME_PATH)
 *   node tools/gate.mjs --keep                     # keep the server up and print its URL
 *
 * The base path is required, and it is the point of the walk. Production is served from
 * /taz-fitness, so an absolute URL that forgets the prefix works at the root and 404s in
 * production. Walking a root build proves the wrong app: it is how the raw anchor in
 * app/terms/page.tsx shipped green.
 *
 * Requires a browser. puppeteer-core is resolved from the repo's node_modules; the browser is
 * CHROME_PATH, --chrome, or one of the usual system locations.
 */
import { createServer } from "node:http"
import { readFile, readdir, stat } from "node:fs/promises"
import { existsSync } from "node:fs"
import { extname, join, normalize, relative, resolve } from "node:path"

const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const flag = (name) => args.includes(`--${name}`)

const OUT = resolve(argOf("out", "out"))
// The export's base path: "" for a local build, "/taz-fitness" for the Pages build, which is the
// one that ships. Required, because a walk at the root cannot see the defect it exists to catch.
const BASE_PATH = (argOf("base-path", process.env.NEXT_PUBLIC_BASE_PATH || "") || "").replace(/\/+$/, "")
const KEEP = flag("keep")
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  argOf("chrome", ""),
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean)

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
}

/**
 * A static server for the export, mounted at the prefix it is served from in production.
 * Sets content-length, so the gate can measure a clip's weight.
 */
function serve(root, prefix = "") {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1")
      let path = decodeURIComponent(url.pathname)
      if (prefix) {
        // every URL the app asks for has to arrive under the prefix; anything else is a 404 in
        // production, so it is a 404 here too rather than a file served from the wrong root
        if (path === prefix) {
          res.writeHead(301, { location: `${prefix}/` })
          res.end()
          return
        }
        if (!path.startsWith(`${prefix}/`)) {
          res.writeHead(404, { "content-type": "text/plain" })
          res.end(`not under ${prefix}: ${path}`)
          return
        }
        path = path.slice(prefix.length)
      }
      if (path.endsWith("/")) path += "index.html"
      let file = join(root, normalize(path).replace(/^(\.\.[/\\])+/, ""))
      let info = await stat(file).catch(() => null)
      if (info && info.isDirectory()) {
        file = join(file, "index.html")
        info = await stat(file).catch(() => null)
      }
      if (!info) {
        const html = `${file}.html`
        if (existsSync(html)) {
          file = html
          info = await stat(html)
        }
      }
      if (!info) {
        res.writeHead(404, { "content-type": "text/plain" })
        res.end("not found")
        return
      }
      const body = await readFile(file)
      res.writeHead(200, {
        "content-type": TYPES[extname(file)] || "application/octet-stream",
        "content-length": String(body.length),
        "cache-control": "no-store",
      })
      res.end(body)
    } catch (error) {
      res.writeHead(500, { "content-type": "text/plain" })
      res.end(String(error))
    }
  })
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () => done({ server, port: server.address().port }))
  })
}

const results = []
const record = (name, ok, detail) => {
  results.push({ name, ok, detail })
  const mark = ok ? "PASS" : "FAIL"
  console.log(`${mark}  ${name}${detail ? `  -  ${detail}` : ""}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Every root-absolute URL in the built HTML has to carry the base path. A raw `<a href="/privacy/">`
 * escapes it: the page is served from /taz-fitness, so the link points at the site root and 404s.
 * This is the check that would have caught app/terms/page.tsx:35, which the root walk could not see.
 * rel=canonical and rel=alternate are metadata, not fetches, and are left out.
 */
async function auditAbsolutePaths(root, prefix) {
  const files = []
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.name.endsWith(".html")) files.push(full)
    }
  }
  await walk(root)
  const offenders = []
  for (const file of files) {
    const html = (await readFile(file, "utf8")).replace(/<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>/gi, "")
    for (const match of html.matchAll(/\b(href|src)="(\/[^"]*)"/gi)) {
      const url = match[2]
      if (url.startsWith("//")) continue
      if (url === prefix || url.startsWith(`${prefix}/`)) continue
      offenders.push(`${relative(root, file)} ${match[1]}="${url}"`)
    }
  }
  return { files: files.length, offenders }
}

async function main() {
  if (!existsSync(join(OUT, "index.html"))) {
    console.error(`gate: no build at ${OUT}. Run npm run build first.`)
    process.exit(1)
  }
  let puppeteer
  try {
    puppeteer = (await import("puppeteer-core")).default
  } catch {
    console.error("gate: puppeteer-core is not installed. npm ci should provide it as a devDependency.")
    process.exit(1)
  }
  const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p))
  if (!executablePath) {
    console.error(`gate: no browser found. Set CHROME_PATH or pass --chrome. Tried: ${CHROME_CANDIDATES.join(", ")}`)
    process.exit(1)
  }

  if (!BASE_PATH) {
    console.error("gate: no base path. Production serves this app from /taz-fitness, and a walk at the root cannot see a URL that forgets the prefix. Build with NEXT_PUBLIC_BASE_PATH=/taz-fitness and pass --base-path /taz-fitness.")
    process.exit(1)
  }
  const { server, port } = await serve(OUT, BASE_PATH)
  const base = `http://127.0.0.1:${port}${BASE_PATH}/`
  console.log(`gate: serving ${OUT} at ${base} with ${executablePath}`)
  if (KEEP) {
    console.log("gate: --keep, server left running. Ctrl-C to stop.")
    await new Promise(() => {})
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      // the exercise sheet renders the rig through WebGL; without these the page falls back to the
      // flat figure and the canvas assertion would pass on a canvas that never had the model in it
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--lang=en-US",
    ],
  })
  const page = await browser.newPage()
  const pageErrors = []
  const glbSizes = []
  page.on("pageerror", (error) => pageErrors.push(`pageerror: ${error.message}`))
  page.on("console", (message) => {
    if (message.type() !== "error") return
    const text = message.text()
    // a missing favicon is not a broken app
    if (/favicon/.test(text)) return
    if (/Failed to load resource/.test(text)) return
    pageErrors.push(`console: ${text.slice(0, 200)}`)
  })
  page.on("response", (response) => {
    const url = response.url()
    if (!/\.glb(\?|$)/.test(url)) return
    const length = Number(response.headers()["content-length"] || 0)
    if (length) glbSizes.push({ url, bytes: length })
  })

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })

  // ---- 0. the build's own links stay inside the path it is served from ------------------------
  const audit = await auditAbsolutePaths(OUT, BASE_PATH)
  record(
    `every absolute URL in the export starts with ${BASE_PATH}`,
    audit.offenders.length === 0,
    audit.offenders.length ? `${audit.offenders.length} in ${audit.files} pages: ${audit.offenders.slice(0, 3).join(" | ")}` : `${audit.files} pages`,
  )

  const click = async (label, exact = true) => {
    const ok = await page.evaluate(
      (l, ex) => {
        const nodes = Array.from(document.querySelectorAll("button,a"))
        const hit = nodes.find((n) => {
          const text = (n.innerText || "").trim()
          return ex ? text === l : text.startsWith(l)
        })
        if (!hit) return false
        hit.click()
        return true
      },
      label,
      exact,
    )
    if (ok) await sleep(600)
    return ok
  }
  const bodyText = async (selector) =>
    page.evaluate((sel) => {
      const node = sel ? document.querySelector(sel) : document.body
      return node ? node.innerText.replace(/\s+/g, " ").trim() : ""
    }, selector)
  const dialogText = () => bodyText('[role="dialog"]')
  const setInput = (label, value) =>
    page.evaluate(
      (l, v) => {
        const input = Array.from(document.querySelectorAll("input")).find((i) => i.getAttribute("aria-label") === l)
        if (!input) return false
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set
        setter.call(input, v)
        input.dispatchEvent(new Event("input", { bubbles: true }))
        input.dispatchEvent(new Event("change", { bubbles: true }))
        return true
      },
      label,
      value,
    )
  // one click per round trip: the stepper re-renders its value between clicks, so two clicks in one
  // evaluate land on a stale button and only one of them counts
  const stepStepper = async (name, times) => {
    for (let i = 0; i < times; i += 1) {
      const ok = await page.evaluate((n) => {
        const plus = Array.from(document.querySelectorAll("button")).find(
          (b) => (b.innerText || "").trim() === "+" && b.parentElement && b.parentElement.innerText.includes(n),
        )
        if (!plus) return false
        plus.click()
        return true
      }, name)
      if (!ok) return false
      await sleep(350)
    }
    return true
  }

  // ---- 1. the interview produces a plan -------------------------------------------------------
  await page.goto(base, { waitUntil: "networkidle2", timeout: 45000 })
  await sleep(800)
  const localInstall = /Welcome to Taz Fitness|Get started/i.test(await bodyText())
  record("app opens on a local install without the Pi gate", localInstall, localInstall ? "" : (await bodyText()).slice(0, 120))
  await click("Get started")
  await click("Next") // injuries
  await click("Dumbbells") // equipment items, so a weighted movement exists
  await click("Next") // equipment -> about you
  await click("Next") // about you -> goal
  await click("Generate my week 1")
  await sleep(1200)
  const homeText = await bodyText()
  record("interview produces a plan", /Let's move|Today's goals|View all/i.test(homeText), homeText.slice(0, 100))

  // ---- 2. the exercise sheet: canvas, clip weight, first-session card --------------------------
  await click("Workouts", false)
  await sleep(600)
  const opened = await click("Dumbbell row", false)
  await sleep(2200)
  const sheet = await dialogText()
  record("exercise sheet opens", opened && sheet.length > 0, sheet.slice(0, 90))
  const canvasCount = await page.evaluate(() => document.querySelectorAll('[role="dialog"] canvas').length)
  record("sheet renders a canvas", canvasCount > 0, `canvases: ${canvasCount}`)
  const clip = glbSizes.filter((g) => /\/clips\//.test(g.url)).sort((a, b) => b.bytes - a.bytes)[0]
  record(
    "per-exercise clip is under 400 KB",
    Boolean(clip) && clip.bytes < 400 * 1024,
    clip ? `${(clip.bytes / 1024).toFixed(1)} KB ${clip.url.split("/").pop()}` : "no clip requested",
  )
  const rig = glbSizes.filter((g) => !/\/clips\//.test(g.url)).sort((a, b) => b.bytes - a.bytes)[0]
  record("rig model loads", Boolean(rig), rig ? `${(rig.bytes / 1024 / 1024).toFixed(1)} MB` : "no rig requested")
  record("first-session card is shown", /FIRST SESSION|First session on this movement/i.test(sheet), "")

  // ---- 3. log 3 x 12 at 12 kg, then read the next-session card --------------------------------
  await setInput("Weight", "12")
  await setInput("Reps", "12")
  await stepStepper("SETS", 2)
  await sleep(400)
  const logLabel = await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll("button")).find((b) => /^Log /.test((b.innerText || "").trim()))
    return hit ? hit.innerText.trim() : ""
  })
  const logged = await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll("button")).find((b) => /^Log /.test((b.innerText || "").trim()))
    if (!hit) return false
    hit.click()
    return true
  })
  await sleep(1400)
  const afterLog = await dialogText()
  record("logs 3 x 12 at 12 kg", logged && /3 × 12|3 x 12/.test(logLabel), logLabel || "no log button")
  record(
    "log is recorded at 12 kg",
    /12 kg/.test(afterLog) && /(Last time|logged)/i.test(afterLog),
    afterLog.slice(0, 140),
  )
  record(
    "next-session card reacts to the log",
    /Next session/i.test(afterLog) && /12 kg/.test(afterLog),
    afterLog.slice(0, 140),
  )

  // ---- 4. the log survives a reload -----------------------------------------------------------
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith("taz.progress"))
    return key ? String(localStorage.getItem(key)).length : 0
  })
  await page.reload({ waitUntil: "networkidle2" })
  await sleep(1500)
  await click("Workouts", false)
  await sleep(600)
  await click("Dumbbell row", false)
  await sleep(1800)
  const afterReload = await dialogText()
  record(
    "log survives a reload",
    /12 kg/.test(afterReload) && /(Last time|logged)/i.test(afterReload),
    `${stored} bytes of progress in localStorage`,
  )

  // ---- 5. Arabic gets a right-to-left document ------------------------------------------------
  const arabic = await browser.newPage()
  await arabic.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "language", { get: () => "ar-EG" })
    Object.defineProperty(navigator, "languages", { get: () => ["ar-EG", "ar"] })
  })
  await arabic.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  await arabic.goto(base, { waitUntil: "networkidle2" })
  await sleep(1500)
  const arabicState = await arabic.evaluate(() => ({
    dir: document.documentElement.dir,
    lang: document.documentElement.lang,
    text: document.body.innerText.slice(0, 80).replace(/\s+/g, " "),
  }))
  record("Arabic browser gets dir=rtl", arabicState.dir === "rtl", `lang=${arabicState.lang} dir=${arabicState.dir} "${arabicState.text}"`)
  await arabic.close()

  // ---- 6. nothing threw ------------------------------------------------------------------------
  record("no page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "))

  await browser.close()
  server.close()

  const failed = results.filter((r) => !r.ok)
  console.log("")
  console.log(`gate: ${results.length - failed.length}/${results.length} checks passed`)
  if (failed.length) {
    console.log(`gate: FAILED - ${failed.map((f) => f.name).join(", ")}`)
    process.exit(1)
  }
  console.log("gate: PASS")
}

main().catch((error) => {
  console.error("gate: crashed -", error && error.message ? error.message : error)
  process.exit(1)
})
