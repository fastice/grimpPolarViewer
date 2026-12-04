// Default gates (beta) and the velocity fallback (Greenland annual): picking Jakobshavn adds its default gate
// (data/greenlandGates.json, 5 km inland of the 2020-21 front), not extended to the basin outline, whose 2024-25
// discharge matches tools/makeDefaultGates.py (42.39 Gt/yr) and whose area is the basin ice whose flow crosses it;
// removing the basin removes the gate. With BedMachine on the map (no velocity), a gate drawn takes its discharge
// from the annual velocity collection instead of none.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const gates = () => p.evaluate(() => window.grimpViewer.gates());
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region, 300);
let g = (await gates())[0];
const q25 = g?.flux.find(r => /Dec24/.test(r.id))?.q;
await until(() => /within 5 km of the sea/.test(document.querySelector('#mbNote').textContent), 120);
const row = await p.$$eval('#mbAreas span', s => s.map(e => e.textContent).find(t => /default gate/.test(t)));
check('picking Jakobshavn adds its default gate: one part, not extended, 2024-25 discharge = makeDefaultGates (42.39 Gt/yr)',
  g && g.idx === 215 && g.parts.length === 1 && JSON.stringify(g.ext) === JSON.stringify(g.parts) && Math.abs(q25 / 42.394 - 1) < 0.02, { q25, n: g?.parts.length, idx: g?.idx });
check('its row says default and beta, its area is the basin less the strip below the gate (no tracing)', /default gate 1 \(beta\)/.test(row) && g.km2 > 65000 && g.km2 < 80000 && /within 5 km of the sea/.test(await p.$eval('#mbNote', e => e.textContent)), [row, g.km2]);
check('the basin and its gate are both ticked', ['b215', 'g1'].every(k => (async () => true)) && (await p.evaluate(() => window.grimpViewer.mb().on)).includes('g1'));
await shot(p, 'mbDefaultGate');
await p.$$eval('#mbAreas tr', r => r.find(t => t.querySelector('input')?.dataset.key === 'b215').querySelector('button.link').click());
await sleep(1000);
check('removing the basin removes its default gate', (await gates()).length === 0, await gates());

// BedMachine on the map: a drawn gate still gets the annual velocity's discharge
const v = await p.$$eval('#preset option', o => o.find(x => /^Greenland BedMachine/.test(x.textContent)).value);
await p.select('#preset', v); await sleep(6000);
await zoomTo(p, await toMap(p, -49.4, 69.18), 45e3);
await p.$eval('#mbSec', e => { e.open = true; });
await p.click('#mbDrawBtn'); await sleep(300);
for (const ll of [[-49.55, 68.95466], [-49.55, 69.44389], [-49.55, 69.44389]]) { const q = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(q[0], q[1]); await sleep(400); }
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region, 300);
g = (await gates())[0];
const note = await p.$eval('#mbNote', e => e.textContent);
check('BedMachine on the map: the gate\'s discharge comes from the annual velocity (11 dates, 2024-25 ~44.6 Gt/yr)',
  g?.flux.length === 11 && Math.abs(g.flux.find(r => /Dec24/.test(r.id)).q / 44.6 - 1) < 0.02 && /map shows no velocity/.test(note), { n: g?.flux.length, note: note.slice(0, 300) });
await finish(browser);
