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
const before = await page.evaluate(() => { const c = document.querySelector('[role="dialog"] canvas'); const r = c.getBoundingClientRect(); return { cssH: +r.height.toFixed(1), bufH: c.height } })
// the experiment: stop the stage shrinking, and see what it becomes
const after = await page.evaluate(() => {
  const c = document.querySelector('[role="dialog"] canvas')
  let el = c
  const touched = []
  for (let i = 0; i < 5 && el; i++) { const cs = getComputedStyle(el); if (cs.flexShrink !== "0") { el.style.flexShrink = "0"; touched.push(el.tagName.toLowerCase() + "." + (el.className || "").toString().split(" ")[0]) } el = el.parentElement }
  return new Promise((r) => setTimeout(() => { const rr = c.getBoundingClientRect(); r({ cssH: +rr.height.toFixed(1), bufH: c.height, touched }) }, 600))
})
console.log("canvas before:", JSON.stringify(before), "| with flex-shrink:0 on the chain:", JSON.stringify(after))
await page.evaluate(() => { const c = document.querySelector('[role="dialog"] canvas'); c.scrollIntoView({ block: "center" }) })
await sleep(600)
const el = await page.$('[role="dialog"] canvas')
await el.screenshot({ path: "/downloads/app-sheet-shrink0.png" })
// and the wheel zoom on top of that
const box = await el.boundingBox()
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
for (let i = 0; i < 16; i++) { await page.mouse.wheel({ deltaY: -240 }); await sleep(80) }
await sleep(800)
await el.screenshot({ path: "/downloads/app-sheet-zoom2.png" })
console.log("shots written")
await browser.close(); srv.kill()
