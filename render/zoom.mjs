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
const box = await page.evaluate(() => { const c = document.querySelector('[role="dialog"] canvas'); if (!c) return null; c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
await sleep(600)
if (!box) { console.log("no canvas"); process.exit(1) }
const cx = box.x + box.w / 2, cy = box.y + box.h / 2
await page.mouse.move(cx, cy)
for (let i = 0; i < 14; i++) { await page.mouse.wheel({ deltaY: -240 }); await sleep(90) }
await sleep(900)
const box2 = await page.evaluate(() => { const c = document.querySelector('[role="dialog"] canvas'); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
await page.screenshot({ path: "/downloads/app-sheet-zoomed.png", clip: { x: Math.max(0, box2.x), y: Math.max(0, box2.y), width: box2.w, height: box2.h } })
console.log("zoomed canvas", JSON.stringify(box2))
await browser.close(); srv.kill()
