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
 *   node tools/gate.mjs                 # serves ./out and walks it
 *   node tools/gate.mjs --out dir       # serve another build directory
 *   node tools/gate.mjs --chrome /path  # point at a browser (or set CHROME_PATH)
 *   node tools/gate.mjs --keep          # keep the server up and print its URL
 *
 * Requires a browser. puppeteer-core is resolved from the repo's node_modules; the browser is
 * CHROME_PATH, --chrome, or one of the usual system locations.
 */
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { existsSync } from "node:fs"
import { extname, join, normalize, resolve } from "node:path"

const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const flag = (name) => args.includes(`--${name}`)

const OUT = resolve(argOf("out", "out"))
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

/** A static server for the export. Sets content-length, so the gate can measure a clip's weight. */
function serve(root) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1")
      let path = decodeURIComponent(url.pathname)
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

  const { server, port } = await serve(OUT)
  const base = `http://127.0.0.1:${port}/`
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
  // The equipment step lists canonical items, not the old seven names: "Dumbbells" became
  // "Fixed dumbbells" when the model gained one identity per item. A miss here used to be silent -
  // the interview carried on with nothing ticked, the library held no weighted movement, and the
  // sheet never opened - so it is recorded as its own check now.
  const pickedEquipment = await click("Fixed dumbbells")
  record("equipment step ticks a canonical item", pickedEquipment, pickedEquipment ? "Fixed dumbbells" : "no such item on the step")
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

  // What was actually written, read before anything is asserted about what is shown. "the sheet
  // does not say 12 kg" and "12 kg was never stored" are different defects, and a gate that only
  // reads the screen cannot tell them apart - which is how a missing weight field hid behind a
  // failing text match.
  const dump = await page.evaluate(() => {
    const out = {}
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k) } } catch {}
    return out
  })
  console.log("STORAGE:", JSON.stringify(dump).slice(0, 1500))
  const logLine = (() => {
    for (const [key, value] of Object.entries(dump)) {
      if (!/progress|log/i.test(key)) continue
      try {
        const parsed = JSON.parse(String(value))
        const rows = Array.isArray(parsed) ? parsed : parsed.log ?? parsed.logs ?? parsed.entries ?? []
        const hit = (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === "object").pop()
        if (hit) return { key, hit }
      } catch {}
    }
    return null
  })()
  record(
    "the log line stores its weight",
    Boolean(logLine) && [logLine.hit.weightKg, logLine.hit.loadKg].some((v) => typeof v === "number" && v > 0),
    logLine ? `${logLine.key}: ${JSON.stringify(logLine.hit).slice(0, 160)}` : "no log line in localStorage",
  )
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
