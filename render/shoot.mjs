import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()) })
await page.goto(`http://127.0.0.1:${port}/render/index.html`, { waitUntil: "networkidle2", timeout: 60000 })
await page.waitForFunction("window.__ready === true", { timeout: 60000 }).catch((e) => errs.push("not ready: " + e.message))
await new Promise((r) => setTimeout(r, 600))
for (const which of ["A", "B"]) {
  await page.evaluate((w) => window.__shot(w), which)
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: `/downloads/grip-anchor-${which}.png` })
}
console.log("diag:", JSON.stringify(await page.evaluate(() => window.__diag)))
console.log("errors:", errs.length ? errs.slice(0, 5) : "none")
await browser.close(); srv.kill()
