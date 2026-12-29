import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const cfgPath = process.argv[2];
const outDir = process.argv[3] || '/workspace/work/shots';
const shots = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--disable-lcd-text',
  ],
});

const results = [];
for (const s of shots) {
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const W = s.w || 378, H = s.h || 320, DPR = s.dpr || 3;
  await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR });
  let stats = null, ok = true;
  try {
    await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction('window.__ready === true', { timeout: 180000, polling: 200 });
    stats = await page.evaluate('window.__stats');
    const el = await page.$(s.selector || '#stage');
    await el.screenshot({ path: `${outDir}/${s.name}.png`, omitBackground: true });
  } catch (e) {
    ok = false;
    stats = { error: String(e).slice(0, 400) };
  }
  results.push({ name: s.name, ok, stats, errors: errors.slice(0, 6) });
  await page.close();
}
await browser.close();
fs.writeFileSync(`${outDir}/stats.json`, JSON.stringify(results, null, 2));
for (const r of results) console.log(r.name, r.ok ? 'OK' : 'FAIL', JSON.stringify(r.stats), r.errors.length ? JSON.stringify(r.errors) : '');
