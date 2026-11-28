// Animate (Greenland annual, Jakobshavn): frames load over a drawn box at a coarse resolution, the slider steps
// through the dates, Save movie writes an MP4 (mp4-muxer loaded on request), and Share this animation reopens
// with the same box and settings and loads the frames again.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const P = await toMap(p, -49.6, 69.15);
await zoomTo(p, P, 60e3);
await p.$eval('#animSec', e => { e.open = true; e.scrollIntoView(); });
await p.click('#animDrawBox');
const a = await toPixel(p, [P[0] - 30e3, P[1] + 20e3]), b = await toPixel(p, [P[0] + 30e3, P[1] - 20e3]);
await p.mouse.click(a[0], a[1]); await sleep(400); await p.mouse.click(b[0], b[1]); await sleep(1500);
const set = (id, v) => p.$eval('#' + id, (e, v) => { e.value = v; e.dispatchEvent(new Event('change')); }, v);
// the coarsest level at or under 600 m (about 100 x 70 px here; much smaller frames are too small to encode)
const coarse = await p.$eval('#animRes', e => [...e.options].filter(o => !o.disabled && o.value !== '' && parseFloat(o.text.replace(/,/g, '')) <= 600).at(-1)?.value);
await set('animRes', coarse); await set('animFps', '4');
await p.click('#animBar'); await p.click('#animLoop'); await sleep(300);
const st = q => q.evaluate(() => { const $ = id => document.getElementById(id);
  return { area: $('animArea').textContent, res: $('animRes').selectedOptions[0]?.text, bar: $('animBar').checked, fps: $('animFps').value, loop: $('animLoop').checked }; });
const s0 = await st(p);
await p.click('#animBuild');
await p.waitForFunction(() => /frames loaded|Could not|failed/i.test(document.getElementById('animNote').textContent), { timeout: 300000, polling: 1000 });
const note = await p.$eval('#animNote', e => e.textContent), n = await p.$eval('#animPos', e => +e.max + 1);
check('frames load over the box', /^\d+ frames loaded, \d+ x \d+ px at [\d.]+ m\./.test(note) && n >= 10, { note, n });
await p.$eval('#animPos', e => { e.value = '0'; e.dispatchEvent(new Event('input')); }); await sleep(300);
const i0 = await p.$eval('#animInfo', e => e.textContent);
await p.$eval('#animPos', e => { e.value = e.max; e.dispatchEvent(new Event('input')); }); await sleep(300);
const i1 = await p.$eval('#animInfo', e => e.textContent);
check('the slider steps through the dates', new RegExp(`^Frame 1 of ${n}: 201[45]-`).test(i0) && new RegExp(`^Frame ${n} of ${n}: 202[456]-`).test(i1), { i0, i1 });

await p.evaluate(() => { const o = URL.createObjectURL; URL.createObjectURL = b => { window.lastBlob = b; return o.call(URL, b); }; });
await p.click('#animExport');
await p.waitForFunction(() => /^Saved|failed|Could not|cannot/.test(document.getElementById('animNote').textContent), { timeout: 180000 });
const mv = await p.evaluate(async () => ({ note: document.getElementById('animNote').textContent, type: window.lastBlob?.type,
  head: window.lastBlob ? String.fromCharCode(...new Uint8Array(await window.lastBlob.slice(4, 8).arrayBuffer())) : '' }));
check('Save movie writes an MP4', new RegExp(`^Saved \\S+\\.mp4 \\([\\d.]+ MB, ${n} frames at 4 frames/s\\)\\.$`).test(mv.note) && mv.type === 'video/mp4' && mv.head === 'ftyp', mv);

await p.click('#animShare'); await sleep(300);
const link = await p.evaluate(() => location.href);
check('the link carries the box and settings', ['anim', 'area', 'ares', 'abar', 'afps', 'aloop'].every(k => new URL(link).searchParams.has(k)), decodeURIComponent(link));
const q = await browser.newPage();
q.on('pageerror', e => check('no page errors', false, e.message));
await q.setViewport({ width: 1400, height: 900 });
await q.goto(link, { waitUntil: 'networkidle2', timeout: 120000 });
await q.waitForFunction(() => /Shared animation/.test(document.getElementById('animNote').textContent) && !document.getElementById('animBuild').disabled, { timeout: 120000 });
await sleep(1500);
const s1 = await st(q);
check('reopened with the same box and settings', JSON.stringify(s1) === JSON.stringify(s0), { s0, s1 });
await q.click('#animBuild');
await q.waitForFunction(() => /frames loaded|Could not|failed/i.test(document.getElementById('animNote').textContent), { timeout: 300000, polling: 1000 });
check('and loads the same frames', await q.$eval('#animPos', e => +e.max + 1) === n, await q.$eval('#animNote', e => e.textContent));
await finish(browser);
