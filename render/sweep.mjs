import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 640, height: 500 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)) })
await page.goto(`http://127.0.0.1:${port}/render/index.html`, { waitUntil: "load", timeout: 30000 })
const ready = await page.waitForFunction("window.__ready === true", { timeout: 40000 }).then(() => true).catch(() => false)
console.log("ready:", ready, "errors:", errs.slice(0, 3))
if (ready) {
  for (let i = 0; i < 5; i++) {
    await page.evaluate((n) => window.__setView(n), i)
    await new Promise((r) => setTimeout(r, 200))
    await page.screenshot({ path: `/downloads/view-${i}.png` })
  }
  console.log("shot 5 views")
}
await browser.close()
srv.kill()
