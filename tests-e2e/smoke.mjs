// End-to-end smoke test (Playwright via playwright-core, system Chrome, software WebGL).
// Usage: pnpm build && pnpm preview --port 4173 &  then  node tests-e2e/smoke.mjs [baseUrl]
// Checks: every lesson loads and steps through to its last step; the sandbox refuses a bad condition;
// the EN/FA language toggle switches text, direction and URL state; no console errors or page errors;
// on mobile viewports (Pixel 7 portrait/landscape, DPR 2.625) the 3-D canvas fills its panel, also after rotation.
import { chromium, devices } from 'playwright-core';
const base = process.argv[2] ?? 'http://localhost:4173/';
const chrome = process.env.CHROME ?? '/usr/bin/google-chrome';
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// the lesson brief covers the stage on open; minimise it for the older checks (unless a check sets sessionStorage fml.keepbrief)
const initBrief = () => { if (!sessionStorage.getItem('fml.keepbrief')) for (let i = 1; i <= 12; i++) localStorage.setItem('fml.brief.' + i, '0'); };
{ const np = browser.newPage.bind(browser); browser.newPage = async (o) => { const p = await np(o); await p.addInitScript(initBrief); return p; };
  const nc = browser.newContext.bind(browser); browser.newContext = async (o) => { const c = await nc(o); await c.addInitScript(initBrief); return c; }; }
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [], fails = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };
const S = () => page.evaluate(() => { const s = window.__fml.useUI.getState(); return { lesson: s.lesson, step: s.step, menu: s.menu, data: !!s.data, computing: s.computing, lang: s.lang}; });
const settle = async () => { await page.waitForFunction(() => window.__fml && !window.__fml.useUI.getState().computing && (window.__fml.useUI.getState().data || window.__fml.useUI.getState().menu), null, { timeout: 90000 }); await page.waitForTimeout(150); };
async function open(hash) { await page.goto(base + hash, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await settle(); }

// 1) menu
await open('');
const nLessons = await page.locator('.tile').count();
check(nLessons === 12, `menu shows 12 lesson tiles (got ${nLessons})`);

// 2) every lesson loads and steps through
for (let L = 1; L <= nLessons; L++) {
  await open(`#/l/${L}/s/1`);
  let s = await S(); check(s.lesson === L - 1 && s.data && !s.menu, `lesson ${L} loads`);
  const total = await page.evaluate(() => { const t = document.querySelector('.tb-l')?.textContent ?? ''; const m = t.match(/(\d+)\/(\d+)\s*$/); return m ? +m[2] : 0; });
  let guard = 0;
  while (s.step < total - 1 && guard++ < 40) { await page.keyboard.press('ArrowRight'); await settle(); s = await S(); }
  check(total > 0 && s.step === total - 1 && s.data, `lesson ${L} steps through ${total} step(s)`);
}

// 3) sandbox refuses a bad condition (V = 20 m/s needs > 100 % throttle) and accepts the default
await open('#/l/12/s/1?V=20');
const refused = await page.locator('.sbstatus.refused').count();
const txt = (await page.locator('.sbstatus').textContent()) ?? '';
check(refused === 1 && /REFUSED/.test(txt) && /throttle/.test(txt), 'sandbox refuses V = 20 m/s (throttle out of range)');
await open('#/l/12/s/1');
check((await page.locator('.sbstatus.refused').count()) === 0 && (await page.locator('.sbstatus').count()) === 1, 'sandbox runs the default condition');

// 4) language toggle: K key and button, URL state, RTL prose / LTR plots
await open('');
const h1en = await page.locator('.menu h1').textContent();
await page.keyboard.press('k'); await page.waitForTimeout(200);
const h1fa = await page.locator('.menu h1').textContent();
check(h1en === 'Flight Modes Lab' && h1fa !== h1en && /[\u0600-\u06FF]/.test(h1fa ?? ''), 'K switches the menu to Persian');
check((await page.evaluate(() => location.hash)).includes('lang=fa'), 'language is kept in the URL (menu)');
await open('#/l/2/s/2?lang=fa');
const dirs = await page.evaluate(() => ({ prose: getComputedStyle(document.querySelector('.card.predict, .steptext')).direction, svg: getComputedStyle(document.querySelector('svg.plot, .panel svg')).direction, read: getComputedStyle(document.querySelector('.readouts')).direction, font: getComputedStyle(document.querySelector('.stage')).fontFamily }));
check(dirs.prose === 'rtl' && dirs.svg === 'ltr' && dirs.read === 'ltr' && /Vazirmatn/.test(dirs.font), `fa lesson: prose RTL, plots/readouts LTR, Vazirmatn (${JSON.stringify(dirs)})`);
check((await page.evaluate(() => location.hash)).includes('lang=fa'), 'language is kept in the URL (lesson)');
await page.locator('.langbtn').click(); await page.waitForTimeout(200);
const s4 = await S();
check(s4.lang === 'en' && !(await page.evaluate(() => location.hash)).includes('lang=fa') && /Lesson 2\/12/.test((await page.locator('.tb-l').textContent()) ?? ''), 'toggle button switches back to English');

// 6) mobile viewports: the 3-D canvas must fill its panel (regression: it was drawn at scale² in the top-left corner
//    because R3F measured the container with getBoundingClientRect inside the CSS-scaled stage)
async function canvasFill(p) {
  await p.waitForTimeout(1200);
  return p.evaluate(() => {
    const c = document.querySelector('.monitor canvas'); if (!c) return null;
    const a = c.getBoundingClientRect(), b = c.parentElement.getBoundingClientRect();
    return { cw: a.width, ch: a.height, pw: b.width, ph: b.height, ok: Math.abs(a.width - b.width) <= 1.5 && Math.abs(a.height - b.height) <= 1.5 && a.width > 0 };
  });
}
for (const [name, opts] of [['Pixel 7 portrait', { ...devices['Pixel 7'] }], ['Pixel 7 landscape', { ...devices['Pixel 7 landscape'] }]]) {
  const ctx = await browser.newContext(opts);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`pageerror (${name}): ` + String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(`console (${name}): ` + m.text()); });
  await p.goto(base + '#/l/4/s/1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  let f = await canvasFill(p);
  check(!!f && f.ok, `${name}: 3-D canvas fills its panel (${f ? `${f.cw.toFixed(0)}×${f.ch.toFixed(0)} of ${f.pw.toFixed(0)}×${f.ph.toFixed(0)}` : 'no canvas'})`);
  // rotate
  const vp = p.viewportSize();
  await p.setViewportSize({ width: vp.height, height: vp.width });
  f = await canvasFill(p);
  check(!!f && f.ok, `${name} → rotated: 3-D canvas fills its panel (${f ? `${f.cw.toFixed(0)}×${f.ch.toFixed(0)} of ${f.pw.toFixed(0)}×${f.ph.toFixed(0)}` : 'no canvas'})`);
  await ctx.close();
}


// 6) Lessons dropdown and collapsible in-stage panels
{
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await pg.goto(base + '#/l/11/s/1?view=room&cam=side&fs=0&ctl=0&cg=21.99');
  await pg.waitForSelector('.kfc .foldbtn', { timeout: 90000 });
  await pg.click('.navbtn');
  const items = await pg.$$eval('.navlist button', (b) => b.length);
  check(items === 14, `Lessons menu lists 12 sections + overview + Model & Sources (${items})`);
  await pg.click('.navlist button >> nth=11');
  await pg.waitForTimeout(1500);
  check(pg.url().includes('#/l/12/'), `Lessons menu jumps to the sandbox (${pg.url().split('?')[0]})`);
  await pg.click('.navbtn');
  await pg.click('.navlist button >> text=Model & Sources');
  await pg.waitForTimeout(800);
  check(pg.url().includes('#/sources') && (await pg.$('.sources')) !== null, 'Lessons menu opens Model & Sources');
  await pg.goto(base + '#/l/11/s/1?view=room&cam=side'); await pg.reload();
  await pg.waitForSelector('.kfc .foldbtn', { timeout: 90000 });
  check(!(await pg.$eval('.kfc', (e) => e.classList.contains('folded'))), 'desktop: Sensor model panel starts expanded');
  await pg.click('.kfc .foldbtn');
  await pg.waitForTimeout(300);
  const folded = await pg.$eval('.kfc', (e) => e.classList.contains('folded'));
  await pg.reload(); await pg.waitForSelector('.kfc .foldbtn', { timeout: 90000 }); await pg.waitForTimeout(500);
  check(folded && (await pg.$eval('.kfc', (e) => e.classList.contains('folded'))), 'Sensor model panel collapses and stays collapsed after reload');
  await pg.click('.kfc .foldbtn'); await pg.waitForTimeout(300);
  check(!(await pg.$eval('.kfc', (e) => e.classList.contains('folded'))), 'Sensor model panel expands again');
  await pg.close();
}

// 7) Lesson brief panel: appears on lesson open, minimises (button / Esc), reopens; signature visible
{
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await pg.goto(base + '#/l/1/s/1?view=room&cam=side&fs=0&ctl=0&cg=21.99');
  await pg.evaluate(() => { sessionStorage.setItem('fml.keepbrief', '1'); localStorage.clear(); }); await pg.reload();
  await pg.waitForSelector('.brief', { timeout: 90000 });
  const box = await pg.$eval('.brief', (e) => { const r = e.getBoundingClientRect(); return [r.width / innerWidth, r.height / innerHeight]; });
  check(box[0] > 0.85 && box[1] > 0.85, `lesson brief covers ~90% of the viewport (${box.map((x) => x.toFixed(2)).join(' × ')})`);
  await pg.click('.brief-min');
  check(!(await pg.$('.brief')) && !!(await pg.$('.briefbtn')), 'lesson brief minimises to a button');
  await pg.reload(); await pg.waitForSelector('.briefbtn', { timeout: 90000 });
  check(!(await pg.$('.brief')), 'collapsed state is remembered per lesson after reload');
  await pg.click('.briefbtn');
  check(!!(await pg.$('.brief')), 'lesson brief reopens from the button');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  check(!(await pg.$('.brief')) && !!(await pg.$('.briefbtn')), 'Esc minimises the lesson brief');
  await pg.goto(base + '#/l/2/s/1?view=room&cam=side&fs=0&ctl=0&cg=21.99'); await pg.reload();
  await pg.waitForSelector('.brief, .briefbtn', { timeout: 90000 });
  check(!!(await pg.$('.brief')), 'another lesson opens its own brief (state is per lesson)');
  const sig = await pg.$$eval('.tb-l .byline', (els) => els.map((e) => e.textContent));
  check(sig.length === 1 && /Sahand Ranjbaripour/.test(sig[0] ?? ''), 'author signature is visible in the top bar');
  const fa = await pg.goto(base + '#/l/2/s/1?lang=fa'); await pg.reload(); await pg.waitForSelector('.tb-l .byline', { timeout: 90000 });
  check(/سهند رنجبری‌پور/.test(await pg.$eval('.tb-l .byline', (e) => e.textContent) ?? ''), 'Persian signature is shown in Persian mode');
  await pg.close();
}

// 8) classroom presenter mode, board inspector, plot scrubber
{
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  pg.on('pageerror', (e) => errs.push('pageerror (present): ' + String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console (present): ' + m.text()); });
  await pg.goto(base + '?present=1#/l/2/s/2?view=room&cam=side&fs=0&ctl=0&cg=21.99');
  await pg.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  const presentOn = await pg.evaluate(() => window.__fml.useUI.getState().present);
  check(presentOn && (await pg.$('.stage.present')) !== null, '?present=1 opens classroom presenter mode');
  await pg.waitForSelector('.board', { timeout: 10000 }).catch(() => {});
  check((await pg.$('.board')) !== null, 'presenter mode opens the state-space board');
  const aText = (await pg.locator('.board').textContent().catch(() => '')) ?? '';
  check(/A/.test(aText) && /\d/.test(aText), 'board shows numeric A matrix entries');
  await pg.keyboard.press('p'); await pg.waitForTimeout(200);
  check(!(await pg.evaluate(() => window.__fml.useUI.getState().present)), 'P leaves presenter mode');
  await pg.keyboard.press('p'); await pg.waitForTimeout(200);
  check(await pg.evaluate(() => window.__fml.useUI.getState().present), 'P re-enters presenter mode');
  await pg.keyboard.press('?'); await pg.waitForTimeout(150);
  check((await pg.$('.help')) !== null, '? opens the keyboard shortcut overlay');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await pg.getByTitle(/focus the 3-D flight view|تمرکز روی نمای پرواز/).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().focusView === 'flight'), 'focus view can spotlight the free-flight scene');
  await pg.getByTitle(/focus the plots and s-plane|تمرکز روی نمودارها/).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().focusView === 'plots'), 'focus view can spotlight the plots');
  await pg.goto(base + '#/l/3/s/2?view=room&cam=side'); await pg.reload();
  await pg.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  await pg.keyboard.press('b'); await pg.waitForTimeout(200);
  check((await pg.$('.board')) !== null, 'B opens the board inspector');
  await pg.locator('.board-modes tbody tr').first().hover();
  const hi = await pg.evaluate(() => window.__fml.useUI.getState().highlight);
  check(!!hi, `hovering a modal row highlights a mode (${hi})`);
  await pg.keyboard.press('b'); await pg.waitForTimeout(150);
  const plot = pg.locator('svg.plot.scrub').first();
  const box = await plot.boundingBox();
  if (box) await pg.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.5);
  await pg.waitForTimeout(150);
  const tScrub = await pg.evaluate(() => window.__fml.clock.t);
  check(tScrub > 0.4, `clicking a time-history plot scrubs t (t = ${tScrub.toFixed(2)})`);
  check(await pg.evaluate(() => window.__fml.useUI.getState().playing) === false, 'scrubbing pauses playback');
  await pg.keyboard.press('b'); await pg.waitForTimeout(150);
  await pg.keyboard.press('k'); await pg.waitForTimeout(200);
  check(await pg.evaluate(() => document.documentElement.lang === 'fa' || window.__fml.useUI.getState().lang === 'fa'), 'K still toggles Persian in the lecture UI');
  const boardFa = (await pg.locator('.board-h').textContent().catch(() => '')) ?? '';
  check(/[\u0600-\u06FF]/.test(boardFa), 'board inspector title is translated in Persian');
  await pg.close();
}

// 9) Wave 2: grid, flying qualities, snapshot, notes, CSV/SVG export hooks
{
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  pg.on('pageerror', (e) => errs.push('pageerror (wave2): ' + String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console (wave2): ' + m.text()); });
  await pg.goto(base + '#/l/2/s/2?view=room&cam=side'); await pg.reload();
  await pg.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  await pg.getByTitle(/teaching grid/).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().grid), 'teaching grid toggles on');
  check((await pg.locator('svg.splane').textContent() ?? '').includes('0.707'), 'grid labels the ζ = 0.707 ray');
  await pg.getByTitle(/MIL-F-8785C/).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().fq), 'flying-qualities overlay toggles on');
  check(/Level/.test((await pg.locator('.fqbadge').textContent()) ?? ''), 's-plane shows a live flying-qualities Level badge');
  await pg.getByRole('button', { name: 'snapshot', exact: true }).click();
  check(await pg.evaluate(() => !!window.__fml.useUI.getState().snapshot), 'snapshot freezes the current run');
  await pg.keyboard.press('c'); await pg.waitForFunction(() => !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  check(/Δζ/.test((await pg.locator('.comparebar .delta').textContent()) ?? ''), 'compare strip shows Δζ after SAS toggle');
  await pg.getByRole('button', { name: 'clear snapshot' }).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().snapshot === null), 'clear snapshot removes the overlay');
  await pg.getByRole('button', { name: 'Instructor notes' }).click();
  check((await pg.$('.notes')) !== null, 'instructor notes drawer opens');
  await pg.getByRole('button', { name: 'reveal answer' }).click();
  check(/Answer:/.test((await pg.locator('.notes').textContent()) ?? ''), 'instructor notes reveal the prediction answer');
  const csv = await pg.evaluate(() => { const s = window.__fml.useUI.getState(); return s.data ? true : false; });
  check(csv && (await pg.getByRole('button', { name: 'export CSV' }).count()) === 1, 'CSV export button is present');
  check((await pg.locator('svg.splane').count()) === 1 && (await pg.locator('svg.plot').count()) >= 1, 's-plane and plot SVGs are exportable');
  await pg.keyboard.press('k'); await pg.waitForTimeout(200);
  check(/یادداشت استاد/.test((await pg.locator('.notes-h').textContent()) ?? ''), 'instructor notes title is Persian');
  await pg.close();
}

// 10) free-flight only: no tunnel toggle, cameras, orbit, ghosts, and the vector overlay
{
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  pg.on('pageerror', (e) => errs.push('pageerror (vectors): ' + String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console (vectors): ' + m.text()); });
  await pg.goto(base + '#/l/3/s/2?view=room&cam=side'); await pg.reload();
  await pg.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  check(await pg.evaluate(() => window.__fml.useUI.getState().vectors) === false, 'vector overlay starts off');
  await pg.keyboard.press('v'); await pg.waitForTimeout(200);
  check(await pg.evaluate(() => window.__fml.useUI.getState().vectors) === true, 'V turns the body-axis and velocity overlay on');
  check((await pg.locator('.vecpill').count()) === 1 && /α/.test((await pg.locator('.vecpill').textContent()) ?? ''), 'live α/β legend pill is shown');
  await pg.keyboard.press('v'); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => window.__fml.useUI.getState().vectors) === false && (await pg.locator('.vecpill').count()) === 0, 'V turns the overlay off');
  const uiText = (await pg.locator('.stage').innerText()) ?? '';
  check(!/enter tunnel|leave tunnel|smoke lines|تونل|خطوط دود/i.test(uiText), 'no tunnel or smoke controls remain in the lesson UI');
  check((await pg.getByRole('button', { name: /^(tunnel|free-flight|تونل|پرواز آزاد)$/ }).count()) === 0, 'tunnel / free-flight toggle is gone');
  check(/FREE-FLIGHT VIEW/.test((await pg.locator('.tc').textContent()) ?? ''), 'longitudinal lesson opens in the free-flight view');
  await pg.keyboard.press('2'); await pg.waitForTimeout(200);
  check(await pg.evaluate(() => window.__fml.useUI.getState().cam === 'chase'), 'camera 2 selects the front 3/4 view');
  await pg.keyboard.press('3'); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => window.__fml.useUI.getState().cam === 'top'), 'camera 3 selects the top view');
  await pg.keyboard.press('4'); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => window.__fml.useUI.getState().cam === 'rear'), 'camera 4 selects the rear 3/4 view');
  await pg.keyboard.press('1'); await pg.waitForTimeout(150);
  await pg.getByRole('button', { name: 'orbit the free-flight view' }).click();
  check(await pg.evaluate(() => window.__fml.useUI.getState().view === 'orbit' && window.__fml.useUI.getState().playing === false), 'orbit pauses free flight');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => window.__fml.useUI.getState().view === 'room'), 'Esc leaves orbit');
  await pg.goto(base + '#/l/4/s/3?view=room&cam=side'); await pg.reload();
  await pg.waitForFunction(() => window.__fml && window.__fml.useUI.getState().data && !window.__fml.useUI.getState().computing, null, { timeout: 90000 });
  check(await pg.evaluate(() => window.__fml.useUI.getState().ghostSP && window.__fml.useUI.getState().data?.ghostsAvailable), 'modal ghosts are available on the free-flight lesson');
  await pg.keyboard.press('z'); await pg.waitForTimeout(100);
  check(await pg.evaluate(() => window.__fml.useUI.getState().ghostSP === false), 'Z toggles the SP ghost');
  await pg.close();
}

// 5) console
check(errs.length === 0, `no console errors${errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''}`);
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall smoke checks passed');
process.exit(fails.length ? 1 : 0);
