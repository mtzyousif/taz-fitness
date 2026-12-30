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
const info = await page.evaluate(() => {
  const c = document.querySelector('[role="dialog"] canvas')
  const r = c.getBoundingClientRect()
  const chain = []
  let el = c
  for (let i = 0; i < 6 && el; i++) {
    const cs = getComputedStyle(el)
    const rr = el.getBoundingClientRect()
    chain.push({ tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 90), cssW: +rr.width.toFixed(1), cssH: +rr.height.toFixed(1), styleH: cs.height, aspect: cs.aspectRatio, flex: cs.flex, position: cs.position, minH: cs.minHeight })
    el = el.parentElement
  }
  return {
    dpr: window.devicePixelRatio,
    canvasCss: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
    buffer: { w: c.width, h: c.height },
    viewport: { w: innerWidth, h: innerHeight },
    dialog: (() => { const d = document.querySelector('[role="dialog"]'); if (!d) return null; const rr = d.getBoundingClientRect(); return { w: +rr.width.toFixed(1), h: +rr.height.toFixed(1), scrollH: d.scrollHeight } })(),
    chain,
  }
})
console.log(JSON.stringify(info, null, 1))
await browser.close(); srv.kill()
