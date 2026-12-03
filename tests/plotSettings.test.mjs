// Plot settings (Jakobshavn, Greenland annual): with a time-series point (typed y range) and a profile line
// (two dates, one hidden in the legend, typed y range), a plot style and ITS_LIVE off/on choices, Save settings writes a
// .json with the style and a link; the link opened in a fresh browser (no stored style) draws the same
// plots: the saved profile and time-series SVGs are identical, and its style is the link's.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, hitCenter, sleep, finish } from './lib.mjs';
import fs from 'fs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const out = new URL('./out/plotSettings/', import.meta.url).pathname;  // its own folder: other tests save plots too
fs.mkdirSync(out, { recursive: true });
const downloads = async (pg, ctx) => { const cdp = await pg.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out, ...(ctx ? { browserContextId: ctx.id } : {}) }); };
await downloads(p);
const saved = async (pg, id, end) => {  // click a save button, return the file it saves
  for (const f of fs.readdirSync(out)) if (f.endsWith(end)) fs.unlinkSync(out + f);
  await pg.$eval('#' + id, e => e.click());
  for (let i = 0; i < 40; i++) { await sleep(250); const f = fs.readdirSync(out).find(f => f.endsWith(end)); if (f && fs.statSync(out + f).size) { await sleep(200); return fs.readFileSync(out + f, 'utf8'); } }
  return null;
};
const setStyle = (pg, v) => pg.evaluate(v => { for (const [id, x] of Object.entries(v)) { const e = document.getElementById(id);
  if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(['checkbox', 'select-one'].includes(e.type) ? 'change' : 'input')); } }, v);
const allRead = (pg, n) => pg.waitForFunction(n => { const q = window.grimpViewer.pf(); return q.pfCurves.length === n && q.pfCurves.every(c => c.v); }, { timeout: 180000 }, n);
const tsRead = pg => pg.waitForFunction(() => /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 240000 });

await zoomTo(p, await toMap(p, -49.4, 69.15), 50e3);
await p.evaluate(() => { document.getElementById('tsSec').open = true; document.getElementById('pfSec').open = true; });
await p.$eval('#tsAdd', e => e.click());
let px = await toPixel(p, await toMap(p, -49.3, 69.17)); await p.mouse.click(px[0], px[1]); await sleep(300);
await p.$eval('#tsAdd', e => e.click());
await tsRead(p);
await p.focus('#tsYHi'); for (let i = 0; i < 4; i++) await p.keyboard.press('PageDown');
const yTyped = (await p.evaluate(() => window.grimpViewer.ts().yTyped));
check('time-series y range typed', Array.isArray(yTyped), yTyped);
await p.click('#pfDraw');
for (const ll of [[-49.95, 69.10], [-49.0, 69.08]]) { px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(400); }
await allRead(p, 1);
await p.evaluate(() => { const t = document.querySelectorAll('#tticks .tick'); t[t.length - 4].click(); });
await allRead(p, 2);
const hits = await p.evaluate(() => window.grimpViewer.pf().pfLegendHits.filter(h => h.c && !h.remove).map(h => ({ x: h.x, y: h.y, w: h.w, h: h.h })));
let c = await hitCenter(p, 'pfCanvas', hits[0]); await p.mouse.click(c[0], c[1]); await sleep(300);
check('one profile date hidden in the legend', (await p.evaluate(() => window.grimpViewer.pf().pfCurves.filter(c => c.off).length)) === 1);
await p.focus('#pfYHi'); for (let i = 0; i < 3; i++) await p.keyboard.press('PageDown');
await setStyle(p, { psPt: '11', psFont: 'helvetica', psPfDates: 'period', psPfTitle: 'Jakobshavn profile', psTsAlign: 'center', psTsGrid: false });
const tsSvg = await saved(p, 'tsSvg', '_points.svg'), pfSvg = await saved(p, 'pfSvg', '_profile.svg');
const rows = [...pfSvg.matchAll(/<text [^>]* x="([\d.]+)"[^>]*>(\d{4}-annual)<\/text>/g)].map(m => +m[1]);
check('legend rows line up at 11 pt', rows.length === 2 && rows[0] === rows[1], rows);
const doc = JSON.parse(await saved(p, 'pfJson', '_profile_settings.json'));
const q = new URL(doc.link).searchParams, pv = JSON.parse(q.get('pv')), ps = JSON.parse(q.get('ps'));
check('settings: the style, the dates and a link with the plot settings and style', doc.plot === 'profile' && doc.plotStyle.pt === 11 && doc.dates.length === 2
  && pv.pfc.length === 2 && pv.pfoff.length === 1 && Array.isArray(pv.tsy) && Array.isArray(pv.pfy) && ps.pfTitle === 'Jakobshavn profile' && ps.tsGrid === false && !('dpi' in ps), { pv, ps });
check('time-series Save settings too', JSON.parse(await saved(p, 'tsJson', '_points_settings.json')).plot === 'time series');

// the link in a fresh browser: no stored plot style
const ctx = await browser.createBrowserContext(), r = await ctx.newPage();
r.on('pageerror', e => check('no page errors (reopened)', false, e.message));
await r.setViewport({ width: 1400, height: 900 }); await downloads(r, ctx);
await r.goto(doc.link.replace(/^https:\/\/s3\.kopah\.uw\.edu\/ianj-grimp\/public\/viewer\/index\.html/, new URL(p.url()).origin + '/index.html'), { waitUntil: 'networkidle2', timeout: 120000 });
await allRead(r, 2); await tsRead(r); await sleep(1000);
check('reopened: the link\'s style', (await r.$eval('#psPt', e => e.value)) === '11' && (await r.$eval('#psPfTitle', e => e.value)) === 'Jakobshavn profile' && !(await r.$eval('#psTsGrid', e => e.checked)));
check('reopened: the same time-series y range and hidden date', JSON.stringify(await r.evaluate(() => window.grimpViewer.ts().yTyped)) === JSON.stringify(pv.tsy)
  && (await r.evaluate(() => window.grimpViewer.pf().pfCurves.filter(c => c.off).length)) === 1);
const tsSvg2 = await saved(r, 'tsSvg', '_points.svg'), pfSvg2 = await saved(r, 'pfSvg', '_profile.svg');
check('reopened: the same profile SVG', pfSvg2 === pfSvg, [pfSvg.length, pfSvg2?.length]);
check('reopened: the same time-series SVG', tsSvg2 === tsSvg, [tsSvg.length, tsSvg2?.length]);
if (pfSvg2 !== pfSvg) { fs.writeFileSync(out + 'pfA.svg', pfSvg); fs.writeFileSync(out + 'pfB.svg', pfSvg2 || ''); }
if (tsSvg2 !== tsSvg) { fs.writeFileSync(out + 'tsA.svg', tsSvg); fs.writeFileSync(out + 'tsB.svg', tsSvg2 || ''); }
await ctx.close();
await finish(browser);
