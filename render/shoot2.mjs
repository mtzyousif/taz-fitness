import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 800, height: 620 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
await page.goto(`http://127.0.0.1:${port}/render/index.html`, { waitUntil: "load", timeout: 30000 })
const ready = await page.waitForFunction("window.__ready === true", { timeout: 40000 }).then(() => true).catch(() => false)
console.log("ready:", ready, errs.slice(0, 2))
if (ready) {
  for (const i of [5, 6]) { await page.evaluate((n) => window.__setView(n), i); await new Promise((r) => setTimeout(r, 200)); await page.screenshot({ path: `/downloads/v3-${i}.png` }) }
}
await browser.close(); srv.kill()
