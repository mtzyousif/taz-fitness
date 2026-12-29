import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--no-sandbox','--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--hide-scrollbars'] })
const p = await b.newPage()
await p.setViewport({ width: 640, height: 640, deviceScaleFactor: 1 })
await p.goto(process.argv[2], { waitUntil: 'networkidle2', timeout: 60000 })
await new Promise(r => setTimeout(r, 9000))
const res = await p.evaluate(() => {
  const ends = window.__bandEnds
  if (!ends) return { err: 'no band' }
  let scene = null
  // find the skin through the band mesh's root
  const rootOf = (o) => { while (o.parent) o = o.parent; return o }
  // walk the whole renderer scene: use any object's root
  const anyRoot = rootOf(window.__rigScene || {})
  return { ends }
})
console.log(JSON.stringify(res))
await b.close()
