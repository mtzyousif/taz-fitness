import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 1600, deviceScaleFactor: 3 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = async (label, exact = true) => { const ok = await page.evaluate((l, ex) => { const n = Array.from(document.querySelectorAll("button,a")).find((x) => { const t = (x.innerText || "").trim(); return ex ? t === l : t.startsWith(l) }); if (!n) return false; n.click(); return true }, label, exact); if (ok) await sleep(700); return ok }
await page.goto(`http://127.0.0.1:${port}/taz-fitness/`, { waitUntil: "networkidle2", timeout: 45000 })
await sleep(1200)
await click("Get started"); await click("Next")
for (const i of ["Barbell", "Dumbbells", "Bench"]) await click(i, false)
await click("Next"); await click("Next"); await click("Generate my week 1"); await sleep(1500)
await click("Workouts", false); await sleep(900)
await click("Romanian deadlift", false); await sleep(2500)
const el = await page.$('[role="dialog"] canvas')
await page.evaluate(() => { document.querySelector('[role="dialog"] canvas').scrollIntoView({ block: "center" }) })
await sleep(500)
const box = await el.boundingBox()
const cx = box.x + box.width / 2, cy = box.y + box.height / 2
await page.mouse.move(cx, cy)
for (let i = 0; i < 16; i++) { await page.mouse.wheel({ deltaY: -240 }); await sleep(70) }
await sleep(600)
for (const [i, dy] of [[0, 0], [1, -60], [2, -120]].entries()) {
  if (dy[1] !== 0) {
    await page.mouse.move(cx, cy)
    await page.mouse.down({ button: "right" })
    await page.mouse.move(cx, cy + dy[1], { steps: 12 })
    await page.mouse.up({ button: "right" })
    await sleep(500)
  }
  await el.screenshot({ path: `/downloads/app-zoom-pan-${dy[0]}.png` })
}
console.log("written")
await browser.close(); srv.kill()
