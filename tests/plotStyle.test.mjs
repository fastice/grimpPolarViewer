// Plot style (Jakobshavn, Greenland annual, a time-series point and a profile line): saved plots at the
// screen size by default; a size in mm at 300 dpi gives the right pixel size and a pHYs chunk; white and
// transparent backgrounds; typed titles (centered) and axis labels, the profile legend's dates, the font and no legend reach the SVG, which parses;
// a reload starts from the defaults, and Reset brings them back.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import fs from 'fs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const out = new URL('./out/', import.meta.url).pathname;
const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
const saved = async (id, end) => {  // click a save button, return the file it saves
  for (const f of fs.readdirSync(out)) if (f.endsWith(end)) fs.unlinkSync(out + f);
  await p.$eval('#' + id, e => e.click());
  for (let i = 0; i < 40; i++) { await sleep(250); const f = fs.readdirSync(out).find(f => f.endsWith(end)); if (f && fs.statSync(out + f).size) { await sleep(200); return fs.readFileSync(out + f); } }
  return null;
};
const png = b => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20), phys: b.indexOf('pHYs') > 0 ? b.readUInt32BE(b.indexOf('pHYs') + 4) : null });
const pixel = (b, x, y) => p.evaluate(async (s, x, y) => {
  const im = new Image(); im.src = `data:image/png;base64,${s}`; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  return [...g.getImageData(x, y, 1, 1).data];
}, b.toString('base64'), x, y);
const setStyle = v => p.evaluate(v => { for (const [id, x] of Object.entries(v)) { const e = document.getElementById(id);
  if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(['checkbox', 'select-one'].includes(e.type) ? 'change' : 'input')); } }, v);

await zoomTo(p, await toMap(p, -49.4, 69.15), 50e3);
await p.evaluate(() => { document.getElementById('tsSec').open = true; document.getElementById('pfSec').open = true; });
await p.$eval('#tsAdd', e => e.click());
let px = await toPixel(p, await toMap(p, -49.3, 69.17)); await p.mouse.click(px[0], px[1]); await sleep(300);
await p.$eval('#tsAdd', e => e.click());
await p.waitForFunction(() => /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 240000 });
await p.click('#pfDraw');
for (const ll of [[-49.95, 69.10], [-49.0, 69.08]]) { px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(400); }
await p.waitForFunction(() => { const q = window.grimpViewer.pf(); return q.pfCurves.length && q.pfCurves.every(c => c.v); }, { timeout: 120000 });

// default: the plot's size on screen, at twice its pixels
const scr = await p.$eval('#tsCanvas', e => [e.clientWidth, e.clientHeight]);
let b = await saved('tsPng', '_points.png'), g = png(b);
check('default PNG: twice the plot\'s size on screen, 192 dpi recorded', g.w === 2 * scr[0] && g.h === 2 * scr[1] && g.phys === Math.round(192 / 0.0254), { g, scr });

// 89 x 60 mm at 300 dpi, Helvetica 8 pt, thicker lines, white, no grid, no legend, typed labels
await setStyle({ psTsW: '89', psTsH: '60', psPfW: '120', psPfH: '50', psUnit: 'mm', psDpi: '300', psFont: 'helvetica', psPt: '8', psLw: '1.5', psBg: 'white', psTsGrid: false, psTsLegend: false, psTsAlign: 'center',
  psTsTitle: 'Jakobshavn speed', psTsY: 'Speed (m/yr)', psPfX: 'Distance along the fjord (km)' });
const notes = await p.evaluate(() => ['psTsNote', 'psPfNote'].map(i => document.getElementById(i).textContent));
check('each plot\'s note gives its own pixel size', /1050 x 709 pixels at 300 dpi/.test(notes[0]) && /1418 x 590 pixels at 300 dpi/.test(notes[1]), notes);
b = await saved('tsPng', '_points.png'); g = png(b);
check('89 x 60 mm at 300 dpi: 1050 x 709 pixels (within a pixel), 300 dpi recorded', g.w === 1050 && g.h === 709 && g.phys === Math.round(300 / 0.0254), g);
check('white background', (await pixel(b, 3, 3)).join() === '255,255,255,255', await pixel(b, 3, 3));
const svg = (await saved('tsSvg', '_points.svg')).toString();
const parsed = await p.evaluate(t => !new DOMParser().parseFromString(t, 'image/svg+xml').querySelector('parsererror'), svg);
check('SVG parses, 89 x 60 mm', parsed && /width="89mm" height="60mm"/.test(svg), svg.slice(0, 200));
check('SVG has the typed title and y label in Helvetica', svg.includes('>Jakobshavn speed<') && svg.includes('>Speed (m/yr)<') && svg.includes('font-family="Helvetica, Arial, sans-serif"'));
const tEl = /<text [^>]*>Jakobshavn speed<\/text>/.exec(svg)?.[0] || '', tX = +/ x="([\d.]+)"/.exec(tEl)?.[1];
check('centered title: text-anchor middle, near the middle of the plot', /text-anchor="middle"/.test(tEl) && Math.abs(tX / (89 / 25.4 * 96) - 0.5) < 0.08, tEl);
check('SVG has the plotted values (paths) and no point legend', (svg.match(/<path /g) || []).length > 10 && !svg.includes('>1</text>'));
const pfSvg = (await saved('pfSvg', '_profile.svg')).toString();
check('profile SVG has the typed x label', pfSvg.includes('>Distance along the fjord (km)<'));
await setStyle({ psPfDates: 'period' });
const pfPeriod = (await saved('pfSvg', '_profile.svg')).toString();
check('profile legend dates as on the time bar', /-annual</.test(pfPeriod) && !/ to \d{4}-\d\d-\d\d</.test(pfPeriod), (pfPeriod.match(/>[^<]*annual[^<]*</g) || []).join());
await setStyle({ psPfDates: 'mid' });
const pfMid = (await saved('pfSvg', '_profile.svg')).toString();
check('profile legend dates as mid-dates', /\d{4}-\d\d-\d\d</.test(pfMid) && !/-annual</.test(pfMid) && !/ to \d{4}-\d\d-\d\d</.test(pfMid), (pfMid.match(/>\d{4}-\d\d-\d\d</g) || []).join());
await setStyle({ psPfDates: 'range' });
const pfTitle = /<text [^>]*>Profile A to B[^<]*<\/text>/.exec(pfSvg)?.[0] || '';
check('the profile keeps its own settings: title at left, legend in the saved plot', /text-anchor="start"/.test(pfTitle) && await p.$eval('#psPfGrid', e => e.checked)
  && (pfSvg.match(/<text /g) || []).length > (svg.match(/<text /g) || []).length, pfTitle);
await setStyle({ psBg: 'clear' });
b = await saved('pfPng', '_profile.png'); g = png(b);
check('the profile PNG has its own size: 120 x 50 mm at 300 dpi, 1418 x 590 pixels', g.w === 1418 && g.h === 590, g);
check('transparent background when saved', (await pixel(b, 3, 3))[3] === 0, await pixel(b, 3, 3));

// empty label fields show the automatic text; clicking in puts it there to edit, leaving unchanged empties it again
await p.evaluate(() => { document.getElementById('psSec').open = true; }); await sleep(200);
const ph = await p.$eval('#psPfY', e => e.placeholder);
await p.focus('#psPfY');
const filled = await p.$eval('#psPfY', e => e.value);
await p.focus('#psPfX');
check('an empty label field shows its automatic text, put in to edit on a click, empty again when left unchanged', ph && ph !== 'automatic' && filled === ph && (await p.$eval('#psPfY', e => e.value)) === '', [ph, filled]);
await p.evaluate(() => { document.getElementById('psSec').open = false; });

// a reload starts from the defaults (a style an earlier version kept in the browser is dropped); Reset brings them back
const p2 = await browser.newPage();
await p2.goto(p.url(), { waitUntil: 'domcontentloaded' }); await p2.evaluate(() => localStorage.setItem('grimpPlotStyle', JSON.stringify({ pt: 14, pfDates: 'range' })));
await p2.reload({ waitUntil: 'domcontentloaded' }); await p2.waitForSelector('#psTsW');
check('a reload starts from the defaults, nothing kept in the browser', (await p2.$eval('#psTsW', e => e.value)) === '' && (await p2.$eval('#psFont', e => e.value)) === 'atkinson'
  && (await p2.$eval('#psPt', e => e.value)) === '9' && (await p2.$eval('#psPfDates', e => e.value)) === 'period' && await p2.$eval('#psTsGrid', e => e.checked)
  && (await p2.evaluate(() => localStorage.getItem('grimpPlotStyle'))) === null);
const old = new URL(p.url()); old.searchParams.set('ps', JSON.stringify({ w: '89', h: '60', pfW: '100' }));
await p2.goto(old.href, { waitUntil: 'domcontentloaded' }); await p2.waitForSelector('#psTsW');
const sizes = await p2.evaluate(() => ['psTsW', 'psTsH', 'psPfW', 'psPfH'].map(i => document.getElementById(i).value));
check('a link from before (one size, w and h) sets both plots, a plot\'s own size wins', sizes.join() === '89,60,100,60', sizes);
await p2.close();
await p.click('#psSec summary'); await p.click('#psReset'); await sleep(200);
check('Reset: defaults', (await p.$eval('#psPt', e => e.value)) === '9' && (await p.$eval('#psTsAlign', e => e.value)) === 'left' && (await p.$eval('#psTsW', e => e.value)) === '' && (await p.$eval('#psPfW', e => e.value)) === '' && await p.$eval('#psTsGrid', e => e.checked) && await p.$eval('#psTsLegend', e => e.checked));
await finish(browser);
