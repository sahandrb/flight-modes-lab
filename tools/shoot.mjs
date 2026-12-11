// Headless screenshots (playwright-core + system Chrome, software WebGL). Usage: node tools/shoot.mjs <baseUrl>
import { chromium } from 'playwright-core';
const base = process.argv[2] ?? 'http://localhost:4173/';
const shots = (process.argv[3] ? JSON.parse(process.argv[3]) : [
  ['01-menu', '', 0],
  ['02-L1-trim', '#/l/1/s/1?view=room&scene=tunnel&cam=side', 0],
  ['03-L2-splane', '#/l/2/s/2?view=room&scene=tunnel&cam=side', 2.0],
  ['04-L3-pure-sp', '#/l/3/s/2?view=room&scene=tunnel&cam=side', 0.6],
  ['05-L3-phugoid-free', '#/l/3/s/3?view=room&scene=free&cam=side', 12],
  ['06-L4-modal', '#/l/4/s/3?view=room&scene=tunnel&cam=side', 1.5],
  ['07-L5-sas-on', '#/l/5/s/4?view=room&scene=tunnel&cam=side&ctl=1', 1.5],
  ['08-L6-gust-chase', '#/l/6/s/2?view=room&scene=tunnel&cam=chase&ctl=0', 1.2],
]);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
for (const [name, hash, t] of shots) {
  await page.goto(base + hash, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__fml && (window.__fml.useUI.getState().data || window.__fml.useUI.getState().menu), null, { timeout: 60000 });
  await page.waitForFunction(() => !window.__fml.useUI.getState().computing, null, { timeout: 60000 });
  await page.evaluate((t) => { window.__fml.clock.t = t; window.__fml.useUI.getState().set({ playing: false }); }, t);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/screenshots/${name}.png` });
  console.log('shot', name);
}
console.log('errors:', errs.slice(0, 10).join('\n') || 'none');
await browser.close();
