import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 1600, deviceScaleFactor: 1 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = async (label, exact = true) => { const ok = await page.evaluate((l, ex) => { const n = Array.from(document.querySelectorAll("button,a")).find((x) => { const t = (x.innerText || "").trim(); return ex ? t === l : t.startsWith(l) }); if (!n) return false; n.click(); return true }, label, exact); if (ok) await sleep(700); return ok }
await page.goto(`http://127.0.0.1:${port}/taz-fitness/`, { waitUntil: "networkidle2", timeout: 45000 })
await sleep(1200)
await click("Get started"); await click("Next")
for (const i of ["Barbell", "Dumbbells", "Bench"]) await click(i, false)
await click("Next"); await click("Next"); await click("Generate my week 1"); await sleep(1500)
await click("Workouts", false); await sleep(900)
await click("Romanian deadlift", false); await sleep(2500)
const chain = await page.evaluate(() => {
  const out = []
  let el = document.querySelector('[role="dialog"] canvas')
  let depth = 0
  while (el && depth < 10) {
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const nonAuto = {}
    for (const prop of ["display", "height", "minHeight", "maxHeight", "flex", "flexBasis", "flexGrow", "flexShrink", "alignSelf", "overflowY", "position", "paddingTop", "paddingBottom", "gridTemplateRows", "aspectRatio"]) {
      const v = cs[prop]
      if (v && !["auto", "normal", "none", "0px", "static", "visible", "0", "1"].includes(v)) nonAuto[prop] = v
    }
    out.push({ depth, tag: el.tagName.toLowerCase(), cls: (el.className || "").toString(), rect: [+r.width.toFixed(0), +r.height.toFixed(0)], nonAuto })
    el = el.parentElement; depth++
  }
  const probe = document.createElement("div")
  probe.style.cssText = "position:absolute;height:45dvh;width:1px"
  document.body.appendChild(probe)
  const dvh = probe.getBoundingClientRect().height
  probe.style.height = "min(20rem,45dvh)"
  const minv = probe.getBoundingClientRect().height
  probe.remove()
  const stage = document.querySelector(".tz-hero-grad")
  const scs = stage ? getComputedStyle(stage) : null
  return { out, units: { clientHeight: document.documentElement.clientHeight, innerHeight: innerHeight, visual: window.visualViewport ? window.visualViewport.height : null, dvh45: +dvh.toFixed(1), minValue: +minv.toFixed(1) }, stageClass: stage ? stage.className : null, stagePad: scs ? [scs.paddingTop, scs.paddingBottom, scs.height, scs.maxHeight] : null }
})
for (const row of chain.out) console.log(JSON.stringify(row))
console.log("UNITS:", JSON.stringify(chain.units))

await browser.close(); srv.kill()
