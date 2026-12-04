// Editing a gate as a measurement or digitized line is edited (Jakobshavn, Greenland annual): its points are marked;
// double-click a point to delete it (the map does not zoom), drag a side to add one, Alt-click a point to delete it;
// each edit recomputes the gate. A measured line's points are marked too.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import fs from 'fs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const out = new URL('./out/gateEdit/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
await zoomTo(p, await toMap(p, -49.5, 69.17), 40e3);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
const lls = [[-49.55, 69.13], [-49.45, 69.17], [-49.55, 69.21]];
await p.click('#mbDrawBtn'); await sleep(300);
for (const ll of lls) { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(350); }
let px = await toPixel(p, await toMap(p, ...lls[2])); await p.mouse.click(px[0], px[1]); await sleep(500);
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region);
const gate = () => p.evaluate(() => { const g = window.grimpViewer.gates()[0]; return { parts: g.parts, ext: g.ext, n: g.flux.length, q: g.flux.map(r => r.q) }; });
let g0 = await gate();
check('a three-point gate', g0.parts[0].length === 3, g0.parts[0].length);
await p.mouse.move(5, 5); await sleep(300);
await p.screenshot({ path: `${out}gate.png` });

// double-click the middle point: deleted, the map stays put, the gate recomputed
const res0 = await p.evaluate(() => window.grimpViewer.map.getView().getResolution());
px = await toPixel(p, g0.parts[0][1]);
await p.mouse.move(px[0], px[1]); await sleep(300);
await p.mouse.click(px[0], px[1], { clickCount: 1 }); await p.mouse.click(px[0], px[1], { clickCount: 2 }); await sleep(800);
await until(() => { const g = window.grimpViewer.gates()[0]; return g.parts[0].length === 2 && g.flux.length === 11 && g.region; }, 300);
let g1 = await gate();
const res1 = await p.evaluate(() => window.grimpViewer.map.getView().getResolution());
check('double-click deletes the middle point, the map does not zoom, the discharge recomputed', g1.parts[0].length === 2 && res1 === res0 && JSON.stringify(g1.q) !== JSON.stringify(g0.q), { pts: g1.parts[0].length, res0, res1 });

// drag the side's middle: a point added
const a = await toPixel(p, g1.parts[0][0]), b = await toPixel(p, g1.parts[0][1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
await p.mouse.move(m[0], m[1]); await sleep(300); await p.mouse.down();
for (let k = 1; k <= 8; k++) { await p.mouse.move(m[0] + 4 * k, m[1]); await sleep(40); }
await p.mouse.up(); await sleep(800);
await until(() => window.grimpViewer.gates()[0].parts[0].length === 3, 30);
const g2 = await gate();
check('dragging a side adds a point', g2.parts[0].length === 3, g2.parts[0].length);

// Alt-click it: deleted
px = await toPixel(p, g2.parts[0][1]);
await p.mouse.move(px[0], px[1]); await sleep(300);
await p.keyboard.down('Alt'); await p.mouse.click(px[0], px[1]); await p.keyboard.up('Alt'); await sleep(800);
await until(() => window.grimpViewer.gates()[0].parts[0].length === 2, 30);
check('Alt-click deletes a point', (await gate()).parts[0].length === 2);

// a measured line: its points marked
await p.$eval('#msSec', e => { e.open = true; }); await sleep(200);
await p.click('#msDist'); await sleep(300);
const ml = [[-49.7, 69.10], [-49.6, 69.25], [-49.4, 69.26]];
for (const ll of ml) { const q = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(q[0], q[1]); await sleep(300); }
px = await toPixel(p, await toMap(p, ...ml[2])); await p.mouse.click(px[0], px[1], { clickCount: 2 }); await sleep(800);
await p.mouse.move(5, 5); await sleep(300);
await p.screenshot({ path: `${out}measure.png` });
await finish(browser);
