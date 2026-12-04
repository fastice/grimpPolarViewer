// Save gates / Open gates (Greenland annual): Jakobshavn picked (its default gate) and a gate drawn; Save gates writes
// GeoJSON in longitude and latitude, a feature per gate with its number, basin and the default gate's basin index;
// after deleting both, Open gates of that file brings them back: the default gate again a default gate, the same lines
// (to a few cm) and the same discharge.
import fs from 'fs';
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const gates = () => p.evaluate(() => window.grimpViewer.gates());
await zoomTo(p, await toMap(p, -49.0, 69.2), 120e3);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
let px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
await p.click('#mbDrawBtn'); await sleep(300);
for (const ll of [[-49.3, 69.0], [-49.3, 69.35], [-49.3, 69.35]]) { px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(400); }
await until(() => { const g = window.grimpViewer.gates(); return g.length === 2 && g.every(x => x.flux.length === 11 && x.region); }, 600);
const before = await gates();
await p.evaluate(() => { const o = URL.createObjectURL; URL.createObjectURL = b => { window.lastBlob = b; return o.call(URL, b); }; });
await p.click('#mbSaveGates'); await sleep(500);
const text = await p.evaluate(() => window.lastBlob.text());
const gj = JSON.parse(text), file = new URL('./out/grimpGates_greenland.geojson', import.meta.url).pathname;
fs.writeFileSync(file, text);
check('Save gates: GeoJSON, a MultiLineString per gate in lon/lat, numbers, basin names, the default gate\'s basin',
  gj.type === 'FeatureCollection' && gj.features.length === 2 && gj.features.every(f => f.geometry.type === 'MultiLineString' && Math.abs(f.geometry.coordinates[0][0][1] - 69.2) < 1)
  && gj.features[0].properties.defaultBasin === 215 && gj.features[1].properties.defaultBasin === null && /JAKOBSHAVN/.test(gj.features[0].properties.basin),
  gj.features.map(f => f.properties));
for (const g of before) await p.$$eval('#mbAreas tr', (r, k) => r.find(t => t.querySelector('input')?.dataset.key === k).querySelector('td:last-child button:last-child').click(), `g${g.n}`);
await sleep(500);
check('both gates deleted', (await gates()).length === 0);
await (await p.$('#mbGatesFile')).uploadFile(file);
await until(() => { const g = window.grimpViewer.gates(); return g.length === 2 && g.every(x => x.flux.length === 11 && x.region); }, 600);
const after = await gates(), d = (a, b) => Math.max(...a.parts.flat(2).map((v, i) => Math.abs(v - b.parts.flat(2)[i])));
const q = g => g.flux.find(r => /Dec24/.test(r.id)).q;
check('Open gates: the same two gates (lines within 5 cm, same discharge), the first a default gate of Jakobshavn',
  after.length === 2 && after.every((g, i) => d(g, before[i]) < 0.05 && Math.abs(q(g) - q(before[i])) < 1e-3) && after[0].idx === 215
  && (await p.$$eval('#mbAreas span', s => s.some(e => /default gate 3 \(beta\)/.test(e.textContent)))),
  { dist: after.map((g, i) => d(g, before[i])), q: after.map(q), q0: before.map(q), note: await p.$eval('#mbNote', e => e.textContent.slice(0, 80)) });
await finish(browser);
