import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 620 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)) })
const clip = process.argv[2] || "barbell-row"
await page.goto(`http://127.0.0.1:${port}/render/clip.html?clip=${clip}`, { waitUntil: "load", timeout: 30000 })
const ready = await page.waitForFunction("window.__ready === true", { timeout: 40000 }).then(() => true).catch(() => false)
console.log("ready:", ready, errs.slice(0, 2))
if (ready) {
  console.log("diag:", JSON.stringify(await page.evaluate(() => window.__diag)))
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: `/downloads/grip-clip-${clip}.png` })
}
await browser.close(); srv.kill()
