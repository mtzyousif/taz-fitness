/**
 * Render one frame of the anatomy viewer, headless, at a fixed width with a pinned camera.
 *
 * The Next export is not in the loop: this serves the repository and loads tools/render/index.html,
 * which mounts the same AnatomyViewer the app ships. The server lives in this process, because a
 * backgrounded server dies when the shell call returns.
 *
 *   node tools/render/shot.mjs --ex goblet-squat --frac 0.46 --w 390 --out /downloads/a.png \
 *        --pin "1.9339,0.8665,3.0384,0.0002,0.8665,-0.0459"
 */
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { extname, join, normalize } from "node:path"
import puppeteer from "puppeteer-core"

const ROOT = "/workspace/taz/repo"
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
  ".png": "image/png",
  ".svg": "image/svg+xml",
}

const argv = process.argv.slice(2)
const arg = (name, fallback = null) => {
  const at = argv.indexOf(`--${name}`)
  return at < 0 ? fallback : argv[at + 1]
}

const ex = arg("ex", "goblet-squat")
const frac = arg("frac", "0.46")
const width = Number(arg("w", "390"))
const view = arg("view", "quarter")
const pin = arg("pin", "")
const tgt = arg("tgt", "")
const out = arg("out", "/downloads/render.png")
const bodyOverride = arg("body", "")
const maskOverride = arg("mask", "")
const reliefOverride = arg("relief", "")
const settle = Number(arg("settle", "900"))

const height = Math.round((width * 378) / 356)
const hash = `ex=${ex}&frac=${frac}&w=${width}&view=${view}` + (pin ? `&cam=${pin}` : "") + (tgt ? `&tgt=${tgt}` : "")
const url = `http://127.0.0.1:PORT/tools/render/index.html#${hash}`

const server = createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent((request.url || "/").split("?")[0].split("#")[0]))
    // the Next export serves public/ at the root, so try the repository root and then public/
    const candidates = path === "/"
      ? [join(ROOT, "/tools/render/index.html")]
      : [join(ROOT, path), join(ROOT, "/public", path)]
    let file = null
    for (const candidate of candidates) {      if (!candidate.startsWith(ROOT)) continue
      const info = await stat(candidate).catch(() => null)
      if (info?.isFile()) { file = candidate; break }
    }
    if (!file) { response.writeHead(404).end(); return }
    // an experiment body is served in place of the shipped one, so the app code is untouched
    const overrides = {
      "/anatomy/body.fitted.glb": bodyOverride,
      "/anatomy/shell-muscles.bin": maskOverride,
      "/anatomy/body-relief.bin": reliefOverride,
    }
    const override = overrides[path]
    if (override) {
      const info = await stat(override).catch(() => null)
      if (!info?.isFile()) { response.writeHead(500).end(`no override at ${override}`); return }
      response.writeHead(200, { "content-type": path.endsWith(".bin") ? "application/octet-stream" : "model/gltf-binary", "cache-control": "no-store" })
      response.end(await readFile(override))
      return
    }
    const body = await readFile(file)
    response.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream", "cache-control": "no-store" })
    response.end(body)
  } catch {
    response.writeHead(404).end()
  }
})

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
const port = server.address().port
const page_url = url.replace("PORT", String(port))

const browser = await puppeteer.launch({
  executablePath: "/opt/google/chrome/chrome",
  headless: true,
  args: [
    "--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--hide-scrollbars", "--force-device-scale-factor=1",
  ],
})

let exitCode = 0
try {
  const page = await browser.newPage()
  const logs = []
  page.on("console", (message) => logs.push(`[console.${message.type()}] ${message.text()}`))
  page.on("response", (response) => { if (response.status() >= 400) logs.push(`[http ${response.status()}] ${response.url()}`) })
  page.on("pageerror", (error) => logs.push(`[pageerror] ${error.message}`))
  await page.setViewport({ width, height, deviceScaleFactor: Number(arg("dsf", "2")) })
  await page.goto(page_url, { waitUntil: "load", timeout: 60000 })
  await page.waitForFunction("document.body.dataset.cam || window.__error !== null", { timeout: 45000 })
  await new Promise((resolve) => setTimeout(resolve, settle))
  const state = await page.evaluate(() => ({
    cam2: window.__cam || null,
    clip: window.__clipInfo,
    error: window.__error,
    cam: document.body.dataset.cam || null,
    time: document.body.dataset.anatomyTime || null,
    config: window.__config,
    canvases: Array.from(document.querySelectorAll("canvas")).map((c) => `${c.width}x${c.height}`),
    stage: (() => { const el = document.getElementById("stage"); const c = document.querySelector("canvas"); const r = el?.getBoundingClientRect(); const cr = c?.getBoundingClientRect(); return { stage: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : null, canvasCss: cr ? `${Math.round(cr.width)}x${Math.round(cr.height)}` : null, parent: c?.parentElement ? `${c.parentElement.tagName}.${c.parentElement.className}` : null } })(),
  }))
  await page.screenshot({ path: out })
  console.log(`OUT ${out}`)
  console.log(`CLIP ${JSON.stringify(state.clip)}`)
  console.log(`ERROR ${state.error}`)
  console.log(`CANVAS ${state.canvases.join(",")}  STAGE ${width}x${height} dsf ${arg("dsf", "2")}`)
  console.log(`PIN ${pin || "(fitted)"}`)
  console.log(`CAM ${state.cam}`)
  console.log(`CAMERA ${JSON.stringify(state.cam2)}`)
  if (logs.length) console.log(logs.slice(-14).join("\n"))
} catch (error) {
  exitCode = 1
  console.log(`FAILED ${error.message}`)
  try {
    const page = (await browser.pages())[0]
    const logs = await page.evaluate(() => [window.__error, document.body.dataset.cam, document.body.innerText.slice(0, 300)])
    console.log(`STATE ${JSON.stringify(logs)}`)
  } catch {}
} finally {
  await browser.close()
  server.close()
}
process.exit(exitCode)
