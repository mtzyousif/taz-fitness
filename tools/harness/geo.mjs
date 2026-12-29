import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.setViewport({ width: 378, height: 320, deviceScaleFactor: 1 });
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForFunction('window.__ready===true', { timeout: 120000, polling: 200 });
console.log(JSON.stringify(await p.evaluate('({geo: window.__gripGeo, film: window.__film, decTris: window.__decTris, shellTris: window.__shellTris})')));
await b.close();
