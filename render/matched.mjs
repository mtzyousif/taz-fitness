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
const client = await page.createCDPSession()
await client.send("DOM.enable"); await client.send("CSS.enable")
const { root } = await client.send("DOM.getDocument", { depth: -1 })
const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector: "[class*=\"45dvh\"]" })
const matched = await client.send("CSS.getMatchedStylesForNode", { nodeId })
const out = []
for (const m of matched.matchedCSSRules || []) {
  const props = (m.rule.style.cssProperties || []).filter((p) => /^(height|display|max-height|min-height)$/.test(p.name)).map((p) => `${p.name}:${p.value}${p.important ? " !important" : ""}`)
  if (!props.length) continue
  out.push({ selector: m.rule.selectorList.text.slice(0, 90), origin: m.rule.origin, layer: m.rule.layer, props })
}
console.log(JSON.stringify(out, null, 1))
const inline = matched.inlineStyle ? (matched.inlineStyle.cssProperties || []).filter((p) => p.name === "height").map((p) => p.value) : []
console.log("inline height:", JSON.stringify(inline))
await browser.close(); srv.kill()
