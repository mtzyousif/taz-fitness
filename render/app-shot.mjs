import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 1600, deviceScaleFactor: 3 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = async (label, exact = true) => {
  const ok = await page.evaluate((l, ex) => {
    const nodes = Array.from(document.querySelectorAll("button,a"))
    const hit = nodes.find((n) => { const t = (n.innerText || "").trim(); return ex ? t === l : t.startsWith(l) })
    if (!hit) return false
    hit.click(); return true
  }, label, exact)
  if (ok) await sleep(700)
  return ok
}
await page.goto(`http://127.0.0.1:${port}/taz-fitness/`, { waitUntil: "networkidle2", timeout: 45000 })
await sleep(1200)
await click("Get started")
await click("Next")
// equipment: take the barbell and the dumbbell so a row with a bar exists
for (const item of ["Barbell", "Dumbbells", "Bench"]) { const c = await click(item, false); console.log("equipment", item, c) }
await click("Next")
await click("Next")
await click("Generate my week 1")
await sleep(1500)
await click("Workouts", false)
await sleep(900)
const list = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 600))
console.log("WORKOUTS:", list)
const opened = await click("Romanian deadlift", false) || await click("Dumbbell row", false)
await sleep(2500)
const dlg = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? d.innerText.replace(/\s+/g, " ").slice(0, 200) : "" })
console.log("DIALOG:", dlg)
const canvases = await page.evaluate(() => Array.from(document.querySelectorAll('[role="dialog"] canvas')).length)
console.log("canvases:", canvases, "opened:", opened, "errors:", errs.slice(0, 3))
if (canvases) {
  await new Promise((r) => setTimeout(r, 1500))
  await page.evaluate(() => { const c = document.querySelector('[role="dialog"] canvas'); if (c) c.scrollIntoView({ block: "center" }) })
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: "/downloads/app-sheet-page.png" })
  const box = await page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('canvas')).map((c) => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, area: r.width * r.height } })
    cs.sort((a, b) => b.area - a.area)
    return cs[0] || null
  })
  console.log("canvas box:", JSON.stringify(box))
  if (box) await page.screenshot({ path: "/downloads/app-sheet-canvas.png", clip: { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.w, height: box.h } })
}
await browser.close(); srv.kill()
