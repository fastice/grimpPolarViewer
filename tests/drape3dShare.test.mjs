// Sharing the 3D view (Greenland annual, Jakobshavn): Share in the 3D bar puts a link with the d3 parameter in the
// address bar; opening it reopens the map and then the 3D view by itself, with the same azimuth, tilt, exaggeration,
// Show, raise, flow traces and zoom, and a flight path drawn, with its height and speed.
import { openViewer, catalogs, check, toMap, zoomTo, hidden, text, sleep, shot, finish } from './lib.mjs';

const until = async (p, fn, secs = 120) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const settings = p => p.evaluate(() => ['d3Az', 'd3Tilt', 'd3Ex', 'd3Mode', 'd3Raise', 'd3FlyHigh', 'd3FlySpeed', 'd3PathBtn'].map(id => { const e = document.getElementById(id); return e.tagName === 'BUTTON' ? e.textContent : e.value; }).concat(document.getElementById('d3DotsOn').checked));
const { browser, page: p } = await openViewer(catalogs.glAnnual);
await zoomTo(p, await toMap(p, -49.6, 69.15), 60e3); await sleep(3000);
await p.evaluate(() => { document.getElementById('d3Sec').open = true; document.getElementById('d3Show').click(); });
await until(p, () => /DEM cells/.test(document.getElementById('d3Note').textContent));
const set = (id, v) => p.$eval('#' + id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
await set('d3Az', 140); await set('d3Tilt', 60); await set('d3Ex', 12); await p.select('#d3Mode', 'both'); await set('d3Raise', 400);
const cv = await p.$eval('#d3Canvas', e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
await p.click('#d3PathBtn');
await until(p, () => document.getElementById('d3PathBtn').textContent === 'Done', 60);  // its lines loaded
for (const [fx, fy] of [[0.35, 0.6], [0.65, 0.6]]) { await p.mouse.click(cv[0] + cv[2] * fx, cv[1] + cv[3] * fy); await sleep(300); }
await p.click('#d3PathBtn'); await sleep(300);  // Done: the view made again around the path
await p.waitForFunction(() => !document.getElementById('d3PathPick').disabled, { timeout: 300000, polling: 500 });
const secs1 = await p.$eval('#d3RecSecs', e => +e.value);
await p.select('#d3FlySpeed', '0.5'); await set('d3FlyHigh', 2000);
const secs2 = await p.$eval('#d3RecSecs', e => +e.value);
check('half speed doubles the flight\'s seconds', Math.abs(secs2 - 2 * secs1) <= 1, { secs1, secs2 });
await p.click('#d3DotsOn'); await p.click('#d3ZoomIn'); await sleep(500);
const want = await settings(p);
await p.click('#d3Share');
// read as soon as it shows: the note goes after 4 s, and drawing the traces in software keeps the test's page busy
const said = await p.waitForFunction(() => document.getElementById('d3ShareNote').textContent, { timeout: 20000, polling: 100 }).then(h => h.jsonValue()).catch(() => '');
const link = await p.evaluate(() => location.href);
check('Share puts a link with the 3D settings in the address bar', /[?&]d3=140%2C60%2C12%2Cboth%2C[\d.]+%2C400%2C1%2C0\.8\d*%2C2000%2C65%2C0\.5%2C[-\d.]+(~|%7E)[-\d.]+_[-\d.]+(~|%7E)[-\d.]+(&|$)/.test(link), link);
check('and says so in the 3D bar', /Link copied|address bar/.test(said), said);
await browser.close();
const { browser: b2, page: q } = await openViewer(link.replace(/^.*[?&]href=([^&]*).*$/, (m, h) => decodeURIComponent(h)));
await q.goto(link, { waitUntil: 'networkidle2', timeout: 120000 });
const opened = await until(q, () => !document.getElementById('d3View').hidden && /DEM cells/.test(document.getElementById('d3Note').textContent), 180);
check('the link reopens the 3D view by itself', opened, await text(q, 'd3Note'));
const got = await settings(q);
check('with the same azimuth, tilt, exaggeration, Show, raise, flow traces, and the path, its height and speed', JSON.stringify(got) === JSON.stringify(want), { got, want });
check('and the surface over the bed, its opacity and raise shown', !(await hidden(q, 'd3RaiseRow')));
check('and Fly offered for the path', !(await hidden(q, 'd3Fly')));
await shot(q, 'drape3dShared');
await finish(b2);
