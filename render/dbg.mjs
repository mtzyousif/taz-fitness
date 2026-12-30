import puppeteer from "puppeteer-core"
import { spawn } from "node:child_process"
const srv = spawn("node", ["/tmp/tf/render/serve.mjs"])
const port = await new Promise((r) => srv.stdout.on("data", (d) => r(String(d).trim())))
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] })
const page = await browser.newPage()
await page.setViewport({ width: 900, height: 900 })
const errs = []
page.on("pageerror", (e) => errs.push(String(e.message)))
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 160)) })
await page.goto(`http://127.0.0.1:${port}/taz-fitness/`, { waitUntil: "networkidle2", timeout: 45000 })
await new Promise((r) => setTimeout(r, 2500))
console.log("TEXT:", (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 400))
console.log("BUTTONS:", await page.evaluate(() => Array.from(document.querySelectorAll("button")).map((b) => (b.innerText || "").trim()).slice(0, 12)))
console.log("errors:", errs.slice(0, 4))
await page.screenshot({ path: "/downloads/app-start.png" })
await browser.close(); srv.kill()
