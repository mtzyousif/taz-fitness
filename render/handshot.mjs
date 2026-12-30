import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 2 })
for (const grip of ["0", "1"]) {
  const errs = []
  page.on("pageerror", (e) => errs.push(String(e.message)))
  await page.goto(`http://127.0.0.1:${port}/render/hand.html?clip=romanian-deadlift&grip=${grip}`, { waitUntil: "load", timeout: 30000 })
  const ready = await page.waitForFunction("window.__ready === true", { timeout: 30000 }).then(() => true).catch(() => false)
  console.log(`grip=${grip} ready=${ready}`, JSON.stringify(await page.evaluate(() => window.__diag).catch(() => null)), errs.slice(0, 2))
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: `/downloads/hand-grip-${grip}.png` })
}
await browser.close(); srv.kill()
