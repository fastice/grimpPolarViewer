// Drive the live GrIMP Polar Viewer through the tutorial scenes and screen-record it, with a drawn mouse
// cursor. Each narration sentence k starts when say(k) is called (but never before the previous sentence
// has finished); the start times go to cues.json so the narration can be laid on the video afterwards.
//
//   node record.mjs [--warm]      --warm: same actions, no recording and no narration pauses (fills the cache)
import fs from 'fs';
import puppeteer from '../../tests/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const here = new URL('.', import.meta.url).pathname;
const warm = process.argv.includes('--warm');
const durs = warm ? JSON.parse(fs.readFileSync(here + 'script.json')).map(() => 0) : JSON.parse(fs.readFileSync(here + 'audio/durations.json'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const V = 'https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html';
const K = 'https://s3.kopah.uw.edu/ianj-grimp/public/';
const W = 1920, H = 1080, gap = 0.45;

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000, userDataDir: here + 'profile',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${W},${H}`] });
await browser.defaultBrowserContext().overridePermissions('https://s3.kopah.uw.edu', ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const p = await browser.newPage();
p.on('pageerror', e => console.log('pageerror', e.message));
await p.setViewport({ width: W, height: H });
// a page clock the recorder can step (vt below): while it is on, performance.now() holds still and animation frames
// wait until the recorder steps it, so a view that draws in seconds under software rendering plays smoothly
await p.evaluateOnNewDocument(() => {
  const realNow = performance.now.bind(performance), realRaf = requestAnimationFrame.bind(window), realCaf = cancelAnimationFrame.bind(window), q = new Map();
  let vt = null, qid = 1e9;
  performance.now = () => vt === null ? realNow() : vt;
  window.requestAnimationFrame = cb => { if (vt === null) return realRaf(cb); q.set(++qid, cb); return qid; };
  window.cancelAnimationFrame = id => { if (!q.delete(id)) realCaf(id); };
  window.__vtStart = () => { vt = realNow(); };
  window.__vtStep = ms => { vt += ms; const cbs = [...q.values()]; q.clear(); for (const cb of cbs) cb(vt); };
  window.__vtEnd = () => { const cbs = [...q.values()]; q.clear(); vt = null; for (const cb of cbs) realRaf(cb); };
});
// drawn cursor + click ripple (headless Chrome draws no cursor)
await p.evaluateOnNewDocument(() => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M3 2 L3 19 L7.5 15 L10.5 22 L13.5 20.7 L10.6 14 L16.5 14 Z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    c.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;transform:translate(-4px,-3px)';
    c.id = 'tutCursor'; document.documentElement.appendChild(c);
    addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', e => {
      const r = document.createElement('div');
      r.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;border:3px solid #ffc83d;pointer-events:none;z-index:2147483646`;
      document.documentElement.appendChild(r);
      r.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 450 }).onfinish = () => r.remove();
    }, true);
  });
});

// ---- narration clock
let t0 = 0, nextFree = 0, skew = 0, vtOn = false;  // skew: real seconds spent making virtual-time frames (vt), left out of the clock
const cues = [], epochCues = [];
const now = () => (performance.now() - t0) / 1000 - skew;
async function say(k) {
  if (!warm) { const wait = nextFree - now(); if (wait > 0) await sleep(wait * 1000); }
  cues[k] = +now().toFixed(3); epochCues[k] = Date.now() / 1000 - skew; nextFree = cues[k] + durs[k] + gap;
  console.log(`say ${k} at ${cues[k]}`);
}
const quiet = async (extra = 0) => { if (warm) return; const w = nextFree - now() + extra; if (w > 0) await sleep(w * 1000); };
const pause = ms => sleep(warm ? Math.min(ms, 300) : ms);

// ---- mouse
let cur = [W / 2, H / 2];
// timed by the clock, not by step count: each move over the map waits for a (software) render, so a fixed
// number of steps made a 0.7 s glide take 10 s and pushed the actions past their sentences
async function glide(x, y, ms = 700) {
  const [x0, y0] = cur, T = warm ? 80 : ms, s = performance.now();
  for (;;) {
    const u = Math.min(1, (performance.now() - s) / T), e = u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    await p.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
    if (u >= 1) break;
    await sleep(16);
  }
  cur = [x, y];
}
async function at(sel, { scroll = true } = {}) {
  if (scroll) { await p.$eval(sel, e => e.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); await pause(350); }
  return p.$eval(sel, e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
}
async function click(sel, ms = 700) { const [x, y] = await at(sel); await glide(x, y, ms); await pause(150); await p.mouse.click(x, y); await pause(250); }
async function clickXY([x, y], ms = 700) { await glide(x, y, ms); await pause(120); await p.mouse.click(x, y); await pause(200); }
async function tick(id, on = true) { if ((await p.$eval('#' + id, e => e.checked)) !== on) await click('#' + id); else await pause(300); }
async function openSec(id) { await click(`#${id} > summary`); await p.$eval('#' + id, e => { if (!e.open) e.open = true; }); await pause(300); }
async function closeSec(id) { await p.$eval('#' + id, e => { e.open = false; }); }
const pix = (lon, lat) => p.evaluate((lon, lat) => { const m = window.grimpViewer.map, r = m.getTargetElement().getBoundingClientRect(),
  x = m.getPixelFromCoordinate(ol.proj.fromLonLat([lon, lat], m.getView().getProjection())); return [r.x + x[0], r.y + x[1]]; }, lon, lat);
async function flyTo(lon, lat, halfW, ms = 2500) {
  await p.evaluate((lon, lat, halfW, ms) => { const m = window.grimpViewer.map, v = m.getView(), c = ol.proj.fromLonLat([lon, lat], v.getProjection());
    v.animate({ center: c, resolution: 2 * halfW / m.getSize()[0], duration: ms }); }, lon, lat, halfW, warm ? 50 : ms);
  await pause(ms + 200); await rendered();
}
const rendered = (ms = 30000) => p.evaluate(ms => new Promise(r => { const m = window.grimpViewer.map; const t = setTimeout(r, ms); m.once('rendercomplete', () => { clearTimeout(t); r(); }); m.render(); }), ms);
const name = () => p.$eval('#lname', e => e.textContent);
async function waitName(prev, ms = 60000) { await p.waitForFunction(prev => { const n = document.getElementById('lname').textContent; return n && n !== prev; }, { timeout: ms }, prev); await rendered(); }
// the viewer re-applies its automatic clip whenever it reads a new overview; keep the speed range at 0-hi
async function holdStretch(hi) { await p.evaluate(hi => { window.__tutMax = hi; if (window.__tutHold) return;
  window.__tutHold = setInterval(() => { const a = document.getElementById('smin'), b = document.getElementById('smax');
    if (window.__tutMax && +a.value === 0 && +b.value !== window.__tutMax && /m\/yr/.test(document.getElementById('lunit').textContent)) { b.value = window.__tutMax; b.dispatchEvent(new Event('change')); } }, 80); }, hi); }
async function setStretch(lo, hi) { await holdStretch(hi); await p.evaluate((lo, hi) => { const a = document.getElementById('smin'), b = document.getElementById('smax'); a.value = lo; b.value = hi; b.dispatchEvent(new Event('change')); }, lo, hi); }
// show a select as an open list in the page (native drop-downs are not drawn in a screen capture), hover to an option, pick it
async function pickFrom(sel, value, hoverOthers = []) {
  const [x, y] = await at(sel); await glide(x, y); await pause(150); await p.mouse.down(); await p.mouse.up();
  await p.$eval(sel, e => { e.dataset.size = e.size; e.size = Math.min(e.options.length, 10); e.style.position = 'relative'; e.style.zIndex = 50; e.style.boxShadow = '0 6px 18px rgba(0,0,0,.35)'; });
  await pause(300);
  const opt = v => p.$eval(sel, (e, v) => { const o = [...e.options].find(o => o.value === v); o.scrollIntoView({ block: 'nearest' }); const r = o.getBoundingClientRect(); return [r.x + Math.min(160, r.width / 2), r.y + r.height / 2]; }, v);
  for (const v of hoverOthers) { const [ox, oy] = await opt(v); await glide(ox, oy, 450); await pause(350); }
  if (value !== null) { const [ox, oy] = await opt(value); await glide(ox, oy, 450); await pause(250); await p.mouse.down(); await p.mouse.up(); }
  await p.$eval(sel, (e, v) => { e.size = 0; e.style.boxShadow = ''; e.style.zIndex = ''; if (v !== null && e.value !== v) { e.value = v; e.dispatchEvent(new Event('change')); } }, value);
  await pause(300);
}
// secs of virtual time on the page clock, a frame every 1/fps s, each(u) (u from 0 to 1) run before each frame (a mouse
// move, say); the frames are saved as if made in real time, so they play at full speed however slowly they draw
async function vt(secs, each = null, fps = 15) {
  const n = Math.round(secs * (warm ? 2 : fps)), real0 = performance.now(), start = Date.now() / 1000 - skew;
  vtOn = true; await p.evaluate(() => window.__vtStart());
  for (let i = 0; i < n; i++) {
    if (each) await each(i / Math.max(1, n - 1));
    await p.evaluate(ms => window.__vtStep(ms), 1000 * secs / n);
    if (!warm) { fs.writeFileSync(frameDir + String(stamps.length).padStart(6, '0') + '.jpg', await p.screenshot({ type: 'jpeg', quality: 92 })); stamps.push(start + (i + 1) * secs / n); }
  }
  await p.evaluate(() => window.__vtEnd());
  skew += (performance.now() - real0) / 1000 - secs; vtOn = false;
}
// the Collections menu value of the preset whose title matches re
const presetOf = re => p.$$eval('#preset option', (o, src) => o.find(x => new RegExp(src).test(x.textContent))?.value, re.source);

// ---- open on the Greenland annual mosaic
await p.goto(V + `?href=${K}nsidc-0725/v06/nsidc-0725.parquet&asset=vv`, { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent) && document.getElementById('lname').textContent, { timeout: 120000 });
await rendered(); await sleep(warm ? 500 : 4000);
{ const dl = await p.createCDPSession(); fs.mkdirSync(here + 'downloads', { recursive: true });
  await dl.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: here + 'downloads' }); }
// own screencast: every frame saved with its capture time, so the video and the cues share one clock
const frameDir = here + 'frames/', stamps = [];
let cdp = null;
if (!warm) {
  fs.rmSync(frameDir, { recursive: true, force: true }); fs.mkdirSync(frameDir);
  cdp = await p.createCDPSession();
  cdp.on('Page.screencastFrame', f => {
    if (!vtOn) { fs.writeFileSync(frameDir + String(stamps.length).padStart(6, '0') + '.jpg', Buffer.from(f.data, 'base64'));
      stamps.push(f.metadata.timestamp - skew); }
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await sleep(500);
}
t0 = performance.now(); nextFree = 0.8;
await p.mouse.move(cur[0], cur[1]);

// 1. opening
await say(0); await glide(1250, 560, 1500);
await say(1); await glide(1400, 420, 3000); await glide(1150, 700, 3000);
await say(2); await quiet();

// 2. collections
await say(3); await pickFrom('#preset', null, [await presetOf(/0725/), await presetOf(/0727/), await presetOf(/0731/), await presetOf(/0766/), await presetOf(/Greenland S1 backscatter/), await presetOf(/0481/)]);
await quiet(-1.5);
// zoom in first, so the sentence about the map staying put plays over the collection switch alone
await flyTo(-49.35, 69.2, 60e3, 3000); await rendered(); await pause(600);
await say(4); await pause(1200);
let n0 = await name(); await pickFrom('#preset', await presetOf(/0731/)); await waitName(n0); await rendered(); await pause(1500);
await quiet();

// 2b. the log scale in browse colors; untick it (linear, the fast glaciers saturate), type a maximum, point at
// the clip slider, tick it again
await say(5); await pause(2500);
const logBox = () => p.$eval('#logRow', e => { e.scrollIntoView({ block: 'nearest' }); const r = e.querySelector('input').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
{ const [x, y] = await logBox(); await glide(x, y, 900); await pause(300); await p.mouse.click(x, y); await rendered(); await pause(1200); }
if (warm) await p.screenshot({ path: here + 'w_sat.jpg', quality: 70 });
{ const [x, y] = await at('#smax'); await glide(x, y, 900); await p.mouse.click(x, y, { clickCount: 3 }); await pause(300);
  await p.keyboard.type('3000', { delay: warm ? 0 : 140 }); await p.keyboard.press('Enter'); await pause(300); await holdStretch(3000); await rendered(); }
{ const [x, y] = await at('#clip'); await glide(x - 40, y, 900); await pause(600); await glide(x + 30, y, 900); }
{ const [x, y] = await logBox(); await glide(x, y, 900); await pause(300); await p.mouse.click(x, y); await rendered(); }
await quiet();
// 2c. Show only ice (the GIMP land ice / ocean mask)
await say(6); await pickFrom('#maskSel', '1'); await rendered(); await pause(2500);
if (warm) await p.screenshot({ path: here + 'w_maskice.jpg', quality: 70 });
await quiet(1);
await pickFrom('#maskSel', ''); await rendered();

// 3. time bar and readout
await say(7); { const [x, y] = await at('#ttrack', { scroll: false }); await glide(x, y - 200, 900); await glide(x, y + 200, 1600); }
await quiet();
await say(8);
{ const h = await at('#th0', { scroll: false }); await glide(...h, 600); await p.mouse.down();
  const [x, y] = await p.$eval('#ttrack', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.45]; });
  await glide(h[0], y, 1500); await p.mouse.up(); cur = [h[0], y]; await pause(800); }
{ const ticks = await p.$$eval('#tticks > *', es => es.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }).filter(([x, y]) => y > 0));
  n0 = await name(); await clickXY(ticks[Math.floor(ticks.length * 0.85)]); await waitName(n0).catch(() => {}); }  // a 2024 month: good coverage for the arrow steps after it
await quiet(-0.5);
await say(9);  // step a date with the arrows; the label gives each product's date
for (const [id, ms] of [['#tOlder', 700], ['#tOlder', 400], ['#tNewer', 400]]) {  // each step waits for its product to draw
  const n1 = await name(), c1 = await p.$eval('#clipnote', e => e.textContent);
  await click(id, ms); await waitName(n1).catch(() => {});
  // the clip note changes once the new product's overview is read; the map then draws it
  await p.waitForFunction(c1 => document.getElementById('clipnote').textContent !== c1, { timeout: 60000 }, c1).catch(() => {});
  await rendered(); await pause(1200); }
{ const ticks = await p.$$eval('#tticks > *', es => es.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }).filter(([x, y]) => y > 0));
  for (const f of [0.15, 0.5, 0.8]) { await glide(...ticks[Math.floor(ticks.length * f)], 700); await pause(900); } }
if (warm) await p.screenshot({ path: here + 'w_timebar.jpg', quality: 70 });
await quiet(-0.5);
await say(10);
for (const [lon, lat] of [[-49.53, 69.163], [-49.43, 69.197], [-49.2, 69.23], [-49.03, 69.252]]) { await glide(...await pix(lon, lat), 900); await pause(1100); }
await quiet();
await click('#treset'); await pause(500);

// 4. time series at points
await openSec('tsSec');
await say(11); await click('#tsAdd');
for (const [lon, lat] of [[-49.5292, 69.1633], [-49.4301, 69.1972], [-49.0318, 69.2523]]) await clickXY(await pix(lon, lat), 800);
await click('#tsAdd');
await say(12);
await p.waitForFunction(() => document.getElementById('tsProg').hidden && !document.getElementById('tsPlot').hidden, { timeout: 180000 }).catch(e => console.log('ts wait', e.message));
await quiet(0.5);
await say(13);  // drag the first point's marker a little up the glacier: its series is read again
{ const a = await pix(-49.5292, 69.1633), b = await pix(-49.47, 69.175); await glide(...a, 900); await pause(300); await p.mouse.down(); await glide(...b, 1500); await p.mouse.up(); }
await p.waitForFunction(() => document.getElementById('tsProg').hidden, { timeout: 180000 }).catch(e => console.log('ts move wait', e.message));
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_tsmove.jpg', quality: 70 });
await quiet(0.5);
await say(14); await pickFrom('#tsXMode', 'season'); await pause(1500);
await quiet(1.5);
await say(15); await pickFrom('#tsXMode', 'date'); await pause(600); await tick('tsTrend'); await pause(1500);
await pickFrom('#tsTrendFit', 'cycle'); await pause(2500);
if (warm) await p.screenshot({ path: here + 'w_trend.jpg', quality: 70 });
await quiet(1);
await say(16); await glide(...await at('#tsPng'), 800); await pause(1000); await glide(...await at('#tsSvg'), 600); await pause(1000); await glide(...await at('#tsCsv'), 600); await pause(1200);
await quiet(0.5);

// 5. flow line
await click('#tsClear'); await p.$eval('#tsTrend', e => { if (e.checked) e.click(); }); await closeSec('tsSec');
await say(17); await openSec('pfSec'); await click('#pfFlow'); await clickXY(await pix(-49.5, 69.17), 900);
await p.waitForFunction(() => !document.getElementById('pfAccept').hidden && !document.getElementById('pfAccept').disabled, { timeout: 120000 });
await pause(800);
await say(18);
{ const a = await pix(-49.5, 69.17); await glide(...a, 500); await p.mouse.down(); await glide(a[0] + 25, a[1] - 18, 1400); await pause(700); await glide(a[0] + 45, a[1] - 30, 1400); await p.mouse.up(); await pause(1800); }
await click('#pfAccept');
await p.waitForFunction(() => !document.getElementById('pfPlot').hidden, { timeout: 120000 }).catch(e => console.log('pf wait', e.message));
await tick('pfYrOn'); await pause(1500);
await say(19);
{ const [x0, x1, y] = await p.$eval('#pfLo', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), w = 16,
    at = u => r.left + w / 2 + ((u - e.min) / (e.max - e.min)) * (r.width - w); return [at(+e.value), at(Math.max(+e.min, -70)), r.top + r.height / 2]; });
  await pause(400); await glide(x0, y, 800); await p.mouse.down(); await glide(x1, y, 2000); await p.mouse.up(); await pause(500);
  console.log('pfFlowText', await p.$eval('#pfFlowText', e => e.textContent)); }
await pickFrom('#pfYrStep', '10');
await flyTo(-48.9, 69.3, 85e3, 1500);
if (warm) await p.screenshot({ path: here + 'w_pflen.jpg', quality: 70 });
await say(20);
{ const ticks = await p.$$eval('#tticks > *', es => es.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }).filter(([x, y]) => y > 0));
  for (const f of [0.85, 0.05]) { const n1 = await name(); await clickXY(ticks[Math.floor(ticks.length * f)], 800); await waitName(n1).catch(() => {}); await pause(1500); } }
await p.waitForFunction(() => document.getElementById('pfProg').hidden, { timeout: 120000 }).catch(() => {});
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_pfcurves.jpg', quality: 70 });
await quiet();
await say(21);
{ const r = await p.$eval('#pfPlot', e => { const b = e.getBoundingClientRect(); return [b.right, b.top]; });
  const row = k => r[1] + 60 + 15 * k;  // under the legend's header row
  await clickXY([r[0] - 115, row(0)], 900); await pause(1500); if (warm) await p.screenshot({ path: here + 'w_pfhide.jpg', quality: 70 });  // hide the first curve
  await clickXY([r[0] - 115, row(0)], 600); await pause(1200);        // and show it again
  await clickXY([r[0] - 30, row(1)], 900); await pause(1500); }       // remove the second
if (warm) await p.screenshot({ path: here + 'w_pflegend.jpg', quality: 70 });
await quiet(1);
await say(22);
{ const v = await p.$$eval('#pfRef option', o => o.map(x => x.value)); console.log('pfRef options', v.length); await pickFrom('#pfRef', v[1]); }
await pause(3000); if (warm) await p.screenshot({ path: here + 'w_pfref.jpg', quality: 70 });
await quiet(1);
await pickFrom('#pfRef', ''); await pause(600);
await say(23); await tick('pfElevOn'); await pause(3500);
if (warm) await p.screenshot({ path: here + 'w_pfelev.jpg', quality: 70 });
await quiet(1.5);
await say(24); await tick('pfBedOn'); await pause(3500);
if (warm) await p.screenshot({ path: here + 'w_pfbed.jpg', quality: 70 });
await quiet(1.5);
await p.$eval('#pfElevOn', e => { if (e.checked) e.click(); }); await p.$eval('#pfBedOn', e => { if (e.checked) e.click(); });

// 5b. a second line, Plot style, Save settings and Python
await say(25); await click('#pfDraw');
await clickXY(await pix(-49.4, 69.24), 900); await pause(400); await clickXY(await pix(-49.4, 69.11), 900);
await p.waitForFunction(() => /on 2 lines/.test(document.getElementById('pfCount').textContent) && document.getElementById('pfProg').hidden, { timeout: 120000 }).catch(e => console.log('pf lines', e.message));
await pause(2500); if (warm) await p.screenshot({ path: here + 'w_pflines.jpg', quality: 70 });
await quiet(0.5);
await openSec('psSec');
await say(26);
await click('#psPt', 700); await p.$eval('#psPt', e => { e.value = '11'; e.dispatchEvent(new Event('input')); }); await pause(900);
await click('#psPfTitle', 700); await p.keyboard.type('Jakobshavn Isbræ', { delay: warm ? 0 : 70 }); await pause(600);
await pickFrom('#psPfAlign', 'center', ['left']); await pause(1500);
if (warm) await p.screenshot({ path: here + 'w_style.jpg', quality: 70 });
await quiet(0.5);
await say(27); await glide(...await at('#pfJson'), 800); await pause(1800);
await say(28); await glide(...await at('#pfPy'), 800); await pause(1000); await pickFrom('#psPy', 'ipynb', ['py']); await pause(1200);
await quiet(1);
await click('#psReset'); await closeSec('psSec');

// 6. layers (annual collection from here)
await click('#pfHide'); await click('#pfClear'); await closeSec('pfSec');
n0 = await name(); await p.select('#preset', await presetOf(/0725/)); await waitName(n0); await rendered();
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
await flyTo(-49.6, 69.6, 160e3, 2000);
await say(29);
for (const id of ['namesOn', 'frontsOn', 'boundsOn', 'contourOn']) { await click('#' + id, 500); await pause(900); }
await quiet();
for (const id of ['namesOn', 'boundsOn', 'contourOn']) await p.$eval('#' + id, e => { e.click(); });
await say(30); await click('#demContourOn', 600); await rendered(); await pause(2500);
if (warm) await p.screenshot({ path: here + 'w_demcontours.jpg', quality: 70 });
await quiet(1);
await p.$eval('#demContourOn', e => e.click());
await say(31); await click('#particlesOn'); await pause(2000);
await quiet(4);
await click('#particlesOn', 400); await p.$eval('#frontsOn', e => e.click());

// 6b. strain rates at Jakobshavn: effective, then along flow, with the readout
await flyTo(-49.4, 69.18, 45e3, 1500);
await say(32); await openSec('srSec'); await pause(800);
await quiet(-1);
await say(33); await pickFrom('#srKind', 'eff', ['lon', 'shear', 'div']);
await glide(...await at('#srLen'), 700); await pause(600);
await click('#srCompute');
await p.waitForFunction(() => !document.getElementById('srLegend').hidden, { timeout: 120000 }).catch(e => console.log('sr wait', e.message));
await rendered(); await quiet();
await say(34);
for (const [lon, lat] of [[-49.6, 69.17], [-49.35, 69.2], [-49.1, 69.24]]) { await glide(...await pix(lon, lat), 900); await pause(1100); }
await pickFrom('#srKind', 'lon');
await p.waitForFunction(() => /along-flow/.test(document.getElementById('srNote').textContent), { timeout: 120000 }).catch(e => console.log('sr lon', e.message));
await rendered(); await pause(2500);
if (warm) await p.screenshot({ path: here + 'w_strain.jpg', quality: 70 });
await quiet(1);
await click('#srClear'); await closeSec('srSec');

// 6c. Save figure: a box at Jakobshavn, sized in inches, saved as a GeoTIFF with its side file
await openSec('figSec'); await click('#figDraw');
await say(35);
await clickXY(await pix(-49.9, 69.27), 700); await glide(...await pix(-48.95, 69.08), 1000); await p.mouse.click(...cur); await pause(700);
await pickFrom('#figSize', 'in', ['2', '4', '8', 'data']); await pause(600);
await glide(...await at('#figWidth'), 600); await pause(500); await glide(...await at('#figDpi'), 600); await pause(600);
await quiet(-1);
await say(36); await pickFrom('#figFormat', 'tif', ['png', 'jpg']); await click('#figSave');
await p.waitForFunction(() => /^Saved|Could not/.test(document.getElementById('figNote').textContent), { timeout: 180000 }).catch(e => console.log('fig', e.message));
console.log('figure', await p.$eval('#figNote', e => e.textContent));
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_figure.jpg', quality: 70 });
await glide(...await at('#figJson'), 700); await pause(1200);
await quiet(1);
await click('#figClearBox'); await closeSec('figSec');

// 7. animation
await openSec('animSec'); await click('#animDrawBox');
await say(37);
await clickXY(await pix(-49.95, 69.3), 700); await glide(...await pix(-48.9, 69.06), 1200); await p.mouse.click(...cur); await pause(500);
await quiet();
await tick('animAnom'); await tick('animBar'); await click('#animBuild');
await p.waitForFunction(() => !document.getElementById('animPlay').disabled, { timeout: 240000 });
await say(38); await click('#animPlay'); await pause(3000);
await quiet(4);
await say(39); await glide(...await at('#animExport'), 800); await pause(1000);
await quiet(2);
await click('#animPlay'); await click('#animClose'); await closeSec('animSec'); await rendered();

// 7b. backscatter animation of the Jakobshavn front, then back to annual velocity
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(400);
n0 = await name(); await pickFrom('#preset', await presetOf(/Greenland S1 backscatter/)); await waitName(n0, 120000).catch(e => console.log('bks', e.message)); await rendered();
await flyTo(-49.75, 69.18, 25e3, 1500);
await openSec('animSec');
await p.evaluate(() => { const a = document.getElementById('animAnom'); if (a.checked) { a.checked = false; a.dispatchEvent(new Event('change')); } });
{ const [x, y] = await at('#animStep'); await glide(x, y, 600); await p.mouse.click(x, y, { clickCount: 3 }); await p.keyboard.type('30', { delay: warm ? 0 : 140 }); await p.keyboard.press('Tab'); }
await p.select('#animFps', '8');
await click('#animDrawBox');
await clickXY(await pix(-50.1, 69.24), 700); await glide(...await pix(-49.45, 69.12), 1000); await p.mouse.click(...cur); await pause(400);
await click('#animBuild');
await p.waitForFunction(() => !document.getElementById('animPlay').disabled, { timeout: 400000 });
console.log('bks frames', await p.$eval('#animNote', e => e.textContent), await p.$eval('#animCount', e => e.textContent));
// one silent loop first (fast-forwarded in the cut): under software rendering the frames are only decoded
// the first time round, and the map would sit on one frame through the sentence
await click('#animPlay'); await pause(10500); await p.$eval('#animPlay', e => { if (e.textContent === 'Pause') e.click(); });
await say(40); await click('#animPlay');
// the panel can shift under a slow glide and the click miss Play: make sure it runs
if (await p.$eval('#animPlay', e => e.textContent) !== 'Pause') { console.log('bks play missed'); await p.$eval('#animPlay', e => e.click()); }
console.log('bks play', await p.$eval('#animPlay', e => e.textContent), await p.$eval('#animInfo', e => e.textContent));
await pause(9000); console.log('bks after', await p.$eval('#animInfo', e => e.textContent)); if (warm) { await sleep(2500); await p.screenshot({ path: here + 'w_bksanim.jpg', quality: 70 }); }
await quiet(1);
await click('#animPlay'); await click('#animClose'); await closeSec('animSec');
// late summer on the right: the first product from September 2026, picked on the time bar
{ const k = await p.$$eval('#tticks > *', es => es.findIndex(e => (e.getAttribute('aria-label') || '') >= '2026-09-01'));
  const xy = await p.$$eval('#tticks > *', (es, k) => { const r = es[k].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  n0 = await name(); await glide(...xy, 800); await pause(150); await p.$$eval('#tticks > *', (es, k) => es[k].onclick(), k);
  await waitName(n0, 120000).catch(e => console.log('bks summer', e.message)); console.log('bks right', await name()); }
await openSec('saBlock');
// swipe starts on the oldest date (an overexposed 2019 image): preset the winter date so it never draws
await p.$eval('#swRef', (e, v) => { e.add(new Option('', v)); e.value = v; }, 'GL_S1bks_mosaic_15Jan26_20Jan26_v04.0');
await click('#swOn');
if (await p.$eval('#saWhole', e => !e.hidden)) await click('#saWhole');  // drop the animation box so it doesn't frame the swipe
console.log('bks swipe', await p.$eval('#swLeft', e => e.textContent), '|', await p.$eval('#swRight', e => e.textContent));
// the January image is read at full resolution: let it draw before the sentence (the wait is cut from the video)
await rendered(); await pause(warm ? 6000 : 8000); await rendered();
await say(41);
{ const h = await at('#swHandle', { scroll: false }); await glide(...h, 700); await p.mouse.down(); await glide(h[0] - 250, h[1], 1800); await glide(h[0] + 250, h[1], 2600); await glide(h[0], h[1], 1200); await p.mouse.up(); }
if (warm) await p.screenshot({ path: here + 'w_bkssw.jpg', quality: 70 });
await quiet(1);
await click('#swOn'); await closeSec('saBlock');
n0 = await name(); await p.select('#preset', await presetOf(/0725/)); await waitName(n0); await rendered();
await flyTo(-49.4, 69.18, 45e3, 800);

// 7c. 3D view at Jakobshavn: turned, the bed under the surface, flow traces, a path drawn down the glacier and flown,
// Video and Share. The view is drawn in software here, so the moving parts run on the page clock (vt)
const d3Made = () => p.waitForFunction(() => !document.getElementById('d3PathPick').disabled && /DEM cells|Could not/.test(document.getElementById('d3Note').textContent),
  { timeout: 900000, polling: 1000 }).catch(e => console.log('d3', e.message));
async function typeIn(sel, v) { const [x, y] = await at(sel, { scroll: false }); await glide(x, y, 500); await p.mouse.click(x, y, { clickCount: 3 }); await p.keyboard.type(v, { delay: warm ? 0 : 140 }); await p.keyboard.press('Tab'); await pause(400); }
await openSec('d3Sec');
await say(42); await click('#d3Show'); await d3Made(); console.log('d3', await p.$eval('#d3Note', e => e.textContent));
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_d3.jpg', quality: 70 });
await quiet();
await say(43);
{ const [cx, cy] = [1250, 620]; await glide(cx, cy, 600); await p.mouse.down();
  await vt(3, async u => { cur = [cx - 300 * u, cy - 40 * u]; await p.mouse.move(...cur); }); await p.mouse.up(); }
await typeIn('#d3Ex', '10'); await glide(...await at('#d3Sharpen', { scroll: false }), 600); await pause(800);
if (warm) await p.screenshot({ path: here + 'w_d3turn.jpg', quality: 70 });
await quiet();
await say(44); await pickFrom('#d3Mode', 'both', ['surfaceColors']);
{ const [x, y] = await at('#d3Op', { scroll: false }); await glide(x, y, 500); await p.$eval('#d3Op', e => { e.value = 0.3; e.dispatchEvent(new Event('input')); }); }
await pause(2500); if (warm) await p.screenshot({ path: here + 'w_d3bed.jpg', quality: 70 });
await quiet(1);
await p.select('#d3Mode', 'surface'); await p.$eval('#d3Mode', e => e.dispatchEvent(new Event('change'))); await pause(500);
await say(45); await click('#d3DotsOn'); await vt(6);
if (warm) await p.screenshot({ path: here + 'w_d3dots.jpg', quality: 70 });
await quiet(); await click('#d3DotsOn');
// the path, drawn looking straight down: from the trunk inland, down the trough to the calving front
await say(46); await glide(...await at('#d3PathPick', { scroll: false }), 700); await pause(800);
await typeIn('#d3Tilt', '0'); await typeIn('#d3Az', '0');
await click('#d3PathBtn');
for (const xy of [[1650, 545], [1400, 575], [1200, 590], [1030, 560], [995, 530]]) { await clickXY(xy, 600); await pause(300); }
await click('#d3PathBtn'); await d3Made();
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_d3path.jpg', quality: 70 });
await p.$eval('#d3RecSecs', e => { e.value = 12; });
await say(47); await glide(...await at('#d3Fly', { scroll: false }), 700); await pause(150);
vtOn = true; await p.evaluate(() => window.__vtStart()); await p.mouse.click(...cur); await p.evaluate(() => window.__vtEnd()); vtOn = false;
await vt(12.5);
if (warm) await p.screenshot({ path: here + 'w_d3fly.jpg', quality: 70 });
await quiet();
await say(48); for (const id of ['#d3Rec', '#d3Save']) { await glide(...await at(id, { scroll: false }), 600); await pause(700); }
await click('#d3Share'); await pause(2500);
await quiet(1);
await click('#d3Close'); await closeSec('d3Sec'); await rendered();

// 8. share and download
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
await say(49); await click('#share'); await pause(1500); await click('#shareQr'); await pause(2500); await click('#qrClose');
await quiet();
await say(50); await click('#shareEmbed'); await pause(2500);
await quiet();
// place search from the whole ice sheet: Jakobshavn finds Sermeq Kujalleq and marks it
await flyTo(-42, 72, 1300e3, 1500);
await say(51); await click('#searchOpen'); await pause(300); await click('#searchBox', 400);
await p.keyboard.type('Jakobshavn', { delay: warm ? 0 : 90 }); await pause(1200);
{ const [x, y] = await p.$eval('#searchResults li', e => { const r = e.getBoundingClientRect(); return [r.x + Math.min(120, r.width / 2), r.y + r.height / 2]; });
  await glide(x, y, 700); await pause(500); await p.mouse.down(); await p.mouse.up(); }
await rendered(); await pause(2500);
if (warm) await p.screenshot({ path: here + 'w_search.jpg', quality: 70 });
await quiet(); await p.evaluate(() => document.getElementById('searchClear').click());
await say(52); await pickFrom('#goTo', '2'); await pause(800); await rendered(); await pause(1200);
await quiet(-1);
// the line is drawn before the sentence (up Helheim's main trunk from the front); its edits while it is spoken
await openSec('msSec'); await click('#msDist');
{ const pts = [[-38.166, 66.364], [-38.378, 66.426], [-38.607, 66.535]];
  for (const [k, ll] of pts.entries()) { const xy = await pix(...ll); await glide(...xy, 700); await pause(150); await p.mouse.click(...xy); if (k === pts.length - 1) await p.mouse.click(...xy, { clickCount: 2 }); await pause(300); }
  await pause(600);
  await say(53); await pause(1800);
  const mid = await pix(...pts[1]); await glide(...mid, 700); await p.mouse.down(); await glide(mid[0] + 18, mid[1] - 12, 1200); await p.mouse.up(); await pause(900);
  const a = await pix(...pts[0]), side = [(a[0] + mid[0] + 18) / 2, (a[1] + mid[1] - 12) / 2]; await glide(...side, 700); await p.mouse.down(); await glide(side[0] - 12, side[1] - 22, 1200); await p.mouse.up(); await pause(1500); }
if (warm) await p.screenshot({ path: here + 'w_measure.jpg', quality: 70 });
await quiet(2);
await click('#msClear'); await closeSec('msSec');
// Digitize: a freehand outline of the trunk and a rectangle at the front, then the outline renamed
await openSec('dgSec'); await tick('dgFree'); await click('#dgPoly');
await say(54);
{ const c = await pix(-38.378, 66.426), ring = Array.from({ length: 33 }, (_, k) => [c[0] + 95 * Math.cos(k / 32 * 2 * Math.PI + 0.6), c[1] + 50 + 42 * Math.sin(k / 32 * 2 * Math.PI + 0.6)]);
  await glide(...ring[0], 700); await pause(150); await p.mouse.down();
  for (const q of ring.slice(1)) await glide(...q, 70);
  await p.mouse.up(); await pause(500); }
await click('#dgPoly'); await tick('dgFree', false); await click('#dgCircle');
const front = await pix(-38.166, 66.364);
await clickXY([front[0] + 30, front[1]], 700); await clickXY([front[0] + 62, front[1]], 900); await pause(400);
await click('#dgCircle');
if (warm) await p.screenshot({ path: here + 'w_digitize.jpg', quality: 70 });
await quiet();
// move the circle by dragging inside it, then resize it by its edge
await say(55);
{ const c = [front[0] + 30, front[1]]; await glide(c[0] - 8, c[1] + 6, 700); await pause(200); await p.mouse.down(); await glide(c[0] - 38, c[1] + 6, 1300); await p.mouse.up(); await pause(700);
  const e = [front[0] + 32, front[1]]; await glide(...e, 700); await pause(250); await p.mouse.down(); await glide(e[0] + 30, e[1], 1300); await p.mouse.up(); await pause(1200); }
if (warm) await p.screenshot({ path: here + 'w_digitize1.jpg', quality: 70 });
await quiet();
// the trunk outline's plot button: its mean speed on every date in Time series at points
await say(56); await click('#dgList li:first-child .dgPlot');
await p.waitForFunction(() => document.getElementById('tsProg').hidden && !document.getElementById('tsPlot').hidden, { timeout: 180000 }).catch(e => console.log('area ts', e.message));
await pause(2500); if (warm) await p.screenshot({ path: here + 'w_area.jpg', quality: 70 });
await quiet(1);
await click('#tsClear'); await closeSec('tsSec');
await say(57);
{ const [x, y] = await at('#dgList li:first-child input'); await glide(x, y, 700); await pause(150); await p.mouse.click(x, y, { clickCount: 3 }); await pause(200);
  await p.keyboard.type('Helheim trunk', { delay: warm ? 0 : 90 }); await pause(600); }
{ const [x, y] = await at('#dgName'); await glide(x, y, 700); await p.mouse.click(x, y); await p.keyboard.type('helheimShapes', { delay: warm ? 0 : 80 }); await pause(400); }
await glide(...await at('#dgCrs'), 700); await pause(700); await glide(...await at('#dgSave'), 700); await pause(1200);
// Open GeoPackage: a file chooser is not drawn in a screen capture, so the sample file goes straight into the picker
{ const [x, y] = await at('#dgOpen'); await glide(x, y, 700); await pause(500);
  await (await p.$('#dgFile')).uploadFile(here + 'helheimStakes.gpkg');
  await p.waitForFunction(() => /^Opened/.test(document.getElementById('dgNote').textContent), { timeout: 30000 }).catch(e => console.log('open', e.message));
  await rendered(); await pause(2500); }
if (warm) await p.screenshot({ path: here + 'w_digitize2.jpg', quality: 70 });
await quiet(1.5);
await click('#dgClear'); await closeSec('dgSec');
await flyTo(-49.4, 69.18, 45e3, 1500);
await openSec('cropSec'); await pause(800); await click('#cropOn'); await click('#drawBox');
await say(58);
await clickXY(await pix(-49.8, 69.27), 700); await glide(...await pix(-49.1, 69.1), 1000); await p.mouse.click(...cur); await pause(800);
await quiet();
await say(59); { const [x, y] = await p.$eval('#cropSec .block-inner > .note', e => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width * 0.6, r.y + r.height / 2]; }); await glide(x, y, 900); } await pause(1500);
await quiet();
await say(60); await glide(...await at('#dlSel'), 800); await pause(2500);
await quiet();
await closeSec('cropSec');

// Save for QGIS: two products ticked in the list
await openSec('qgSec');
await say(61);
const tickItem = async k => { const sel = `#items li:nth-child(${k}) input`; await p.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await pause(400);
  await glide(...await at(sel, { scroll: false }), 600); await pause(150); await p.$eval(sel, e => e.click()); await pause(400); };
await tickItem(1); await tickItem(2);
{ const sel = await p.$$eval('#qgColls input', a => { const i = a.findIndex(x => /0727/.test(x.dataset.name)); return i >= 0 ? `#qgColls label:nth-child(${i + 1}) input` : null; });
  if (sel) { await click(sel, 700); await p.waitForFunction(() => !/reading/.test(document.getElementById('qgColls').textContent), { timeout: 60000 }).catch(() => {}); await pause(800); } }
await glide(...await at('#qgAssets'), 800); await pause(900);
console.log('qgWhat', await p.$eval('#qgWhat', e => e.textContent));
await pickFrom('#qgFmt', 'qgs', ['qlr']); await tick('qgTime'); await click('#qgSave'); await pause(2000);
if (warm) await p.screenshot({ path: here + 'w_qgis.jpg', quality: 70 });
await quiet(0.5);
await p.$$eval('#items li input:checked', a => a.forEach(e => e.click())); await p.$$eval('#qgColls input', a => a.forEach(e => { if (e.checked && !/0725/.test(e.dataset.name)) e.click(); }));
await tick('qgTime', false); await closeSec('qgSec');
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
await say(62); await glide(...await at('#openDisk'), 900); await pause(2500);
await quiet();

// 8b. the GrIMP DEM and the land ice / ocean mask collections, at Jakobshavn
{ const o = await p.$$eval('#preset option', o => o.map(x => [x.value, x.textContent])), f = re => o.find(x => re.test(x[1]))?.[0];
  await say(63); n0 = await name(); await pickFrom('#preset', f(/GrIMP DEM/)); await waitName(n0, 120000).catch(e => console.log('dem', e.message)); await pause(2000);
  n0 = await name(); await pickFrom('#preset', f(/land ice/)); await waitName(n0, 120000).catch(e => console.log('mask', e.message)); await pause(800); }
for (const [lon, lat] of [[-49.0, 69.2], [-49.75, 69.18], [-50.3, 69.32]]) { await glide(...await pix(lon, lat), 900); await pause(1200); }
if (warm) await p.screenshot({ path: here + 'w_mask.jpg', quality: 70 });
await quiet(1);

// 8c. other data in context: MAR surface mass balance in 2012, then the ICESat-2 mass change trend
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
await say(64);
n0 = await name(); await pickFrom('#preset', await presetOf(/^Greenland surface mass balance and ablation, MAR/),
  [await presetOf(/RACMO2\.3p2/), await presetOf(/^Greenland BedMachine/), await presetOf(/^Greenland ICESat-2 ATL15 height change, monthly/), await presetOf(/^Greenland ICESat-2 ATL15 mass change, firn/)]);
await waitName(n0, 120000).catch(e => console.log('mar', e.message));
await flyTo(-41, 72.3, 900e3, 2500);
await quiet();
await say(65);
{ const k = await p.$$eval('#tticks > *', es => es.findIndex(e => /^2012/.test(e.getAttribute('aria-label') || '')));
  const xy = await p.$$eval('#tticks > *', (es, k) => { const r = es[k].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  n0 = await name(); await glide(...xy, 800); await pause(150); await p.$$eval('#tticks > *', (es, k) => es[k].onclick(), k);
  await waitName(n0, 120000).catch(e => console.log('mar 2012', e.message)); console.log('smb', await name()); }
for (const [lon, lat] of [[-49.0, 66.5], [-40.0, 73.0], [-32.0, 68.5]]) { await glide(...await pix(lon, lat), 900); await pause(1100); }
if (warm) await p.screenshot({ path: here + 'w_smb.jpg', quality: 70 });
await quiet(1);
await say(66);
n0 = await name(); await pickFrom('#preset', await presetOf(/^Greenland ICESat-2 ATL15 mass change rate/)); await waitName(n0, 120000).catch(e => console.log('is2', e.message));
await rendered(); await pause(1500);
for (const [lon, lat] of [[-49.6, 69.15], [-38.5, 66.4], [-33.0, 68.7]]) { await glide(...await pix(lon, lat), 900); await pause(1100); }
if (warm) await p.screenshot({ path: here + 'w_is2.jpg', quality: 70 });
await quiet(1);

// 8d. Mass budget: a flux gate across the Jakobshavn basin, its discharge, SMB, mass balance and ICESat-2 mass rate
n0 = await name(); await p.select('#preset', await presetOf(/0725/)); await waitName(n0); await rendered();
if (await p.$eval('#asset', e => e.value) !== 'vv') { n0 = await name(); await p.select('#asset', 'vv'); await waitName(n0).catch(() => {}); await rendered(); }
await flyTo(-49.3, 69.2, 70e3, 2000);
await openSec('mbSec');
// (the live viewer has no test hooks: wait on what the page shows)
await p.waitForFunction(() => document.querySelectorAll('#mbAreas input').length > 1, { timeout: 120000 }).catch(e => console.log('mb load', e.message));
await say(67); await click('#mbDrawBtn');
{ const a = await pix(-49.55, 68.95466), b = await pix(-49.55, 69.44389); await clickXY(a, 900); await pause(300); await clickXY(b, 1400); await pause(300); await clickXY(b, 300); }
await p.waitForFunction(() => document.querySelector('#mbAreas input[data-key="g1"]') && !/discharge for|tracing|Summing|click points/.test(document.getElementById('mbNote').textContent), { timeout: 170000, polling: 500 }).catch(e => console.log('gate', e.message));
console.log('gate note', await p.$eval('#mbNote', e => e.textContent));
await rendered(); await quiet();
await say(68);
for (const [lon, lat] of [[-49.0, 69.15], [-48.3, 69.25], [-49.55, 69.2]]) { await glide(...await pix(lon, lat), 900); await pause(1000); }
await quiet();
await say(69);
for (const v of ['discharge', 'smb', 'balance']) await tick(await p.$$eval('#mbVars input', (b, v) => { const x = b.find(x => x.dataset.v === v); x.id ||= 'mbVar_' + v; return x.id; }, v));
await p.$$eval('#mbVars input', b => { const x = b.find(x => x.dataset.v === 'ablation'); if (x.checked) x.click(); });
await pickFrom('#mbIs2Mode', 'm12', ['m0']);
await tick(await p.$$eval('#mbVars input', b => { const x = b.find(x => x.dataset.v === 'icesat'); x.id ||= 'mbVar_icesat'; return x.id; }));
await p.$$eval('#mbAreas input', b => { const x = b.find(x => x.dataset.key === 'g1'); if (x && !x.checked) x.click(); });
await click('#mbShow');
await p.waitForFunction(() => !document.getElementById('mbPlot').hidden && !/discharge for|tracing|Summing/.test(document.getElementById('mbNote').textContent), { timeout: 120000, polling: 500 }).catch(e => console.log('mb series', e.message));
await pause(2500); if (warm) await p.screenshot({ path: here + 'w_mb.jpg', quality: 70 });
await glide(...await at('#mbPickBtn'), 900); await pause(1500);
await quiet(1.5);
await say(70);  // GRACE: the ice sheet row gets JPL, GSFC and COST-G
await p.$$eval('#mbAreas input', b => { const x = b.find(x => x.dataset.key === 'all'); if (x && !x.checked) x.click(); });
await tick(await p.$$eval('#mbVars input', b => { const x = b.find(x => x.dataset.v === 'grace'); x.id ||= 'mbVar_grace'; return x.id; }));
await pause(3500); if (warm) await p.screenshot({ path: here + 'w_grace.jpg', quality: 70 });
await quiet(1);
await click('#mbHide');
await say(71); await click('#mbCompareBtn');
await p.waitForFunction(() => document.querySelectorAll('#mbCompareRows tr').length > 3, { timeout: 60000 }).catch(e => console.log('compare', e.message));
await pause(2500);
{ // the start thumb back to 2015 and forward again: ICESat-2 drops out before 2019
  const thumb = async (id, v) => p.$eval('#' + id, (e, v) => { const r = e.getBoundingClientRect(), f = (v - e.min) / (e.max - e.min); return [r.left + 7 + f * (r.width - 14), r.top + r.height / 2]; }, v);
  const a = await thumb('mbCompareR0', 2019), b = await thumb('mbCompareR0', 2015);
  await glide(...a, 900); await pause(300); await p.mouse.down(); await glide(...b, 2200); await pause(1500); await glide(...a, 2200); await p.mouse.up();
}
await pause(1500); if (warm) await p.screenshot({ path: here + 'w_compare.jpg', quality: 70 });
await quiet(1);
await click('#mbCompareHide'); await closeSec('mbSec');

// 9. Antarctica: Pine Island on the Amundsen Sea annual series, browse image, a point, swipe
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
n0 = await name();
await say(72); await click('#hemS'); await waitName(n0, 120000).catch(e => console.log('hemS', e.message)); await pause(1000);
const opts = await p.$$eval('#preset option', o => o.map(x => [x.value, x.textContent]));
const optOf = re => opts.find(o => re.test(o[1]))?.[0];
n0 = await name(); await pickFrom('#preset', optOf(/Amundsen.*annual velocity/)); await waitName(n0, 120000).catch(() => {});
await flyTo(-100.4, -75.0, 150e3, 3000);
await quiet();
{ const a = await p.$$eval('#asset option', o => o.map(x => x.value)); console.log('assets', a); }
await pickFrom('#asset', 'browse'); await rendered(); await openSec('tsSec');
await say(73); await pause(1500); await click('#tsAdd'); await clickXY(await pix(-100.4, -75.03), 900); await click('#tsAdd');
await p.waitForFunction(() => document.getElementById('tsProg').hidden && !document.getElementById('tsPlot').hidden, { timeout: 180000 }).catch(e => console.log('ts wait', e.message));
await pause(4500); await quiet(1); if (warm) await p.screenshot({ path: here + 'w_pigts.jpg', quality: 70 });
await click('#tsClear'); await closeSec('tsSec');
await pickFrom('#asset', 'vv'); await rendered();
// the trunk runs 4000-5000 m/yr, so the log scale to 3000 saturates both dates: linear 0-6000 shows the speed-up
if (await p.$eval('#logScale', e => e.checked)) { const [x, y] = await logBox(); await glide(x, y, 900); await pause(300); await p.mouse.click(x, y); }
await setStretch(0, 6000); await rendered();
await openSec('saBlock'); await click('#swOn');
{ const v = await p.$$eval('#swRef option', o => o.map(x => x.value).filter(Boolean)); console.log('swRef', v[0], v.length);
  await pickFrom('#swRef', v[0]); }
console.log('pig swipe', await p.$eval('#swLeft', e => e.textContent), '|', await p.$eval('#swRight', e => e.textContent));
await rendered(); await pause(800);
await say(74);
{ const h = await at('#swHandle', { scroll: false }); await glide(...h, 700); await p.mouse.down(); await glide(h[0] - 300, h[1], 1800); await glide(h[0] + 250, h[1], 2600); await glide(h[0], h[1], 1200); await p.mouse.up(); }
await quiet(1); if (warm) await p.screenshot({ path: here + 'w_pigsw.jpg', quality: 70 });
await click('#swOn'); await closeSec('saBlock');
await p.$eval('#panel', e => e.scrollTo({ top: 0, behavior: 'smooth' })); await pause(500);
await say(75);
n0 = await name(); await pickFrom('#preset', optOf(/NISAR/)); await waitName(n0, 120000).catch(() => {});
await flyTo(0, -90, 2900e3, 3000);
await quiet();
for (const id of ['boundsOn', 'regionsOn', 'namesOn']) await p.$eval('#' + id, e => { if (e.checked) e.click(); });
await say(76);
n0 = await name(); await pickFrom('#preset', optOf(/^Antarctica ICESat-2 ATL15 mass change rate/)); await waitName(n0, 120000).catch(e => console.log('ais2', e.message));
await rendered(); await pause(1500);
for (const [lon, lat] of [[-100.4, -75.0], [-106.0, -75.5], [-80.0, -78.0]]) { await glide(...await pix(lon, lat), 900); await pause(1000); }
if (warm) await p.screenshot({ path: here + 'w_ais2.jpg', quality: 70 });
await quiet(1);
n0 = await name(); await pickFrom('#preset', optOf(/Amundsen.*annual velocity/)); await waitName(n0, 120000).catch(() => {});
await flyTo(-104, -76, 330e3, 3000);
await openSec('mbSec');
await p.waitForFunction(() => document.querySelectorAll('#mbAreas input').length > 1, { timeout: 120000 }).catch(e => console.log('mb ant load', e.message));
// pick Pine Island and Thwaites and open the table first, so it is up while the sentence plays
await click('#mbPickBtn'); await pause(2500);
for (const [lon, lat] of [[-96, -76.5], [-110, -77.5]]) { await clickXY(await pix(lon, lat), 1000); await pause(1200); }
await click('#mbPickBtn');
await p.waitForFunction(() => document.querySelector('#mbAreas input[data-key="b63"]'), { timeout: 120000, polling: 500 }).catch(e => console.log('ase picks', e.message));
await click('#mbCompareBtn');
await p.waitForFunction(() => [...document.querySelectorAll('#mbCompareRows tr')].some(tr => tr.cells[0].textContent.startsWith('Input') && tr.cells[2]?.textContent), { timeout: 120000, polling: 500 }).catch(e => console.log('ase table', e.message));
await pause(1000);
await say(77); await pause(4000);
for (const [lon, lat] of [[-100.4, -75.1], [-106.5, -75.4]]) { await glide(...await pix(lon, lat), 1200); await pause(1500); }
if (warm) await p.screenshot({ path: here + 'w_ase.jpg', quality: 70 });
await quiet(1);
await click('#mbCompareHide'); await closeSec('mbSec');
await say(78); await glide(1200, 540, 2000);
await quiet(2.5);

if (cdp) { await cdp.send('Page.stopScreencast'); await sleep(500); }
fs.writeFileSync(here + (warm ? 'cuesWarm.json' : 'cues.json'), JSON.stringify(cues));
if (!warm) fs.writeFileSync(here + 'timing.json', JSON.stringify({ stamps, cues: epochCues }));
console.log('done', now().toFixed(1), 's');
await browser.close();
