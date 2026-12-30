import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 1600 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = async (label, exact = true) => { const ok = await page.evaluate((l, ex) => { const n = Array.from(document.querySelectorAll("button,a")).find((x) => { const t = (x.innerText || "").trim(); return ex ? t === l : t.startsWith(l) }); if (!n) return false; n.click(); return true }, label, exact); if (ok) await sleep(700); return ok }
await page.goto(`http://127.0.0.1:${port}/taz-fitness/`, { waitUntil: "networkidle2", timeout: 45000 })
await sleep(1200)
await click("Get started"); await click("Next")
for (const i of ["Barbell", "Dumbbells", "Bench"]) await click(i, false)
await click("Next"); await click("Next"); await click("Generate my week 1"); await sleep(1500)
await click("Workouts", false); await sleep(900)
await click("Romanian deadlift", false); await sleep(2000)
const res = await page.evaluate(() => {
  const sheets = []
  const hits = []
  for (const s of Array.from(document.styleSheets)) {
    let n = 0, err = null
    try {
      const rules = s.cssRules
      n = rules.length
      for (const r of Array.from(rules)) {
        if (r.selectorText && r.selectorText.includes("45dvh")) hits.push({ href: s.href, sel: r.selectorText, css: r.style.cssText.slice(0, 80) })
        if (r.cssRules) for (const rr of Array.from(r.cssRules)) if (rr.selectorText && rr.selectorText.includes("45dvh")) hits.push({ href: s.href, nested: true, sel: rr.selectorText })
      }
    } catch (e) { err = String(e).slice(0, 60) }
    sheets.push({ href: s.href ? s.href.split("/").pop() : "(inline)", rules: n, err })
  }
  const el = Array.from(document.querySelectorAll("div")).find((d) => (d.className || "").toString().includes("45dvh"))
  const cs = el ? getComputedStyle(el) : null
  const r = el ? el.getBoundingClientRect() : null
  return { sheets, hits, stage: el ? { cls: el.className, h: +r.height.toFixed(1), cssHeight: cs.height, display: cs.display } : null }
})
console.log(JSON.stringify(res, null, 1).slice(0, 1800))
await browser.close(); srv.kill()
