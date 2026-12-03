// Flux gates in Mass budget (Jakobshavn, Greenland annual): Draw gate (click, double-click) draws a gate across the
// Jakobshavn basin at 49.55 W; its discharge for every annual product in the time range matches an independent GDAL sum
// along the same line (scratch gateFlux.py), its area (the basin above it) is most of the basin, and a gate far upstream,
// extended across the basin, keeps the piece above it (Kangerlussuaq once kept the wrong one),
// and the Mass budget series has discharge, SMB, ablation, mass balance (SMB - discharge) and ICESat-2 for it, with its
// whole basin's totals. A bent gate across the same trunk carries nearly the same discharge; Gate area 'flow-traced
// catchment' gives the ice whose flow crosses the gate instead. + part adds a second part. Clicking a legend entry hides its curve.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import fs from 'fs';

// wait for a condition by polling from here: puppeteer's waitForFunction is one protocol call, limited to 180 s
const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const gates = () => p.evaluate(() => window.grimpViewer.gates());
const draw = async (lls, start = true) => {  // start: click Draw gate first (not after + part, which has started drawing)
  if (start) { await p.click('#mbDrawBtn'); await sleep(300); }
  for (const ll of lls) { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(350); }
  const end = await toPixel(p, await toMap(p, ...lls[lls.length - 1])); await p.mouse.click(end[0], end[1]); await sleep(500);  // clicking the last point again ends the line
};
await zoomTo(p, await toMap(p, -49.4, 69.18), 45e3);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
check('Draw gate in Mass budget; Profile has no flux options', !(await p.$('#pfFluxOn')) && !!(await p.$('#mbDrawBtn')));
// a stale browser cache (a file replaced in place) makes the first read of the 2024-25 vx fail to decode; the gate
// reads it again past the cache (a Cache-Control request header) and still gets the right discharge
await p.evaluate(() => {
  const orig = GeoTIFF.fromUrl; window.freshReads = [];
  GeoTIFF.fromUrl = (url, opts = {}, ...rest) => {
    if (/01Dec24_30Nov25_vx/.test(url)) { if (!opts.headers?.['Cache-Control']) return Promise.reject(new Error('incorrect header check')); window.freshReads.push(url); }
    return orig.call(GeoTIFF, url, opts, ...rest);
  };
});
await draw([[-49.55, 68.95466], [-49.55, 69.44389]]);
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region);
let g = (await gates())[0];
const q25 = g.flux.find(r => /Dec24/.test(r.id));
check('gate 1: one straight part, reaching the basin outline, 11 annual dates', g.parts.length === 1 && g.ext[0].length === 2 && g.flux.length === 11, g.ext);
fs.mkdirSync(new URL('./out/fluxGate/', import.meta.url).pathname, { recursive: true });
fs.writeFileSync(new URL('./out/fluxGate/gate.json', import.meta.url).pathname, JSON.stringify(g));
check('2024-25 discharge 44.6 Gt/yr (GDAL along the same line: see out/fluxGate/gate.json), with an error, full coverage',
  Math.abs(q25.q - 44.6) / 44.6 < 0.01 && q25.e > 0.5 && q25.cover > 0.99, q25);
check('a read that fails to decode (stale cache) is retried past the browser cache', (await p.evaluate(() => window.freshReads.length)) === 1);
check('area: most of the 78,000 km2 Jakobshavn basin', g.km2 > 60000 && g.km2 < 78100, [g.km2, g.region]);

// every variable for gate 1 and its whole basin
const tick = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (b && !b.checked) b.click(); }, sel);
for (const v of ['discharge', 'smb', 'ablation', 'balance', 'icesat']) await tick(`#mbVars input[data-v="${v}"]`);
await tick('#mbAreas input[data-key="w1"]');
await p.click('#mbShow');
await until(() => { const s = window.grimpViewer.mb().series; return ['discharge', 'smb', 'ablation', 'balance'].every(v => s.some(x => x.key === 'g1' && x.v === v)) && s.find(x => x.key === 'g1' && x.v === 'icesat')?.pts.length === 91; });
const mar = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json')).json();
let mb = await p.evaluate(() => window.grimpViewer.mb());
const gs = v => mb.series.find(x => x.key === 'g1' && x.v === v), d = gs('discharge'), bal = gs('balance'), smb = gs('smb');
const i25 = d.pts.findIndex(q => q[0] > 2025 && q[0] < 2026), s25 = smb.pts.find(q => q[0] === 2025.5)[1];
const ws = mb.series.find(x => x.key === 'w1' && x.v === 'smb'), jb = mar.basins[g.idx];
check('series: discharge and balance = SMB - discharge at the 11 dates, ICESat-2 every epoch', d.pts.length === 11 && bal.pts.length === 11 && Math.abs(bal.pts[i25][1] - (s25 - d.pts[i25][1])) < 1e-9, [d.pts[i25], bal.pts[i25], s25]);
check('whole basin of gate 1: the Jakobshavn basin\'s MAR SMB', /JAKOBSHAVN/.test(jb.name) && Math.abs(ws.pts.find(q => q[0] === 2025.5)[1] - jb.total[mar.years.indexOf(2025)]) < 1e-9);
check('the x range covers the discharge dates only (SMB back to 1940 is clipped)', /^mean\n2015/.test(await p.$eval('#mbColMean', e => e.textContent)), await p.$eval('#mbColMean', e => e.textContent));

// ICESat-2 mass: the gate's upstream area summed from the 10 km mass grids (about 3% low for a basin, B. Smith), against
// the whole basin's mass totals (2.5 km route)
const mass = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-massTotals.json')).json();
await until(() => ![...document.querySelectorAll('#mbIs2Mode option')].find(o => o.value === 'm0').disabled, 60);
await p.select('#mbIs2Mode', 'm0');
await until(() => window.grimpViewer.mb().series.find(x => x.key === 'g1' && x.v === 'icesat')?.pts.length === 91);
mb = await p.evaluate(() => window.grimpViewer.mb());
const gm = gs('icesat').pts.at(-1), wm = mb.series.find(x => x.key === 'w1' && x.v === 'icesat'), jm = mass.basins[g.idx];
check('gate 1 mass: upstream of the gate 85-105% of the basin\'s dM at the last epoch, with a FAC error; whole basin = the totals',
  gm[2] > 0 && gm[1] / jm.dM.at(-1) > 0.85 && gm[1] / jm.dM.at(-1) < 1.05 && wm.pts.every((q, i) => Math.abs(q[1] - jm.dM[i]) < 1e-9), [gm, jm.dM.at(-1)]);
await p.select('#mbIs2Mode', 'v0');
await until(() => window.grimpViewer.mb().series.find(x => x.key === 'g1' && x.v === 'icesat')?.pts.length === 91); await sleep(500);
mb = await p.evaluate(() => window.grimpViewer.mb());  // the legend as redrawn for the volume

// legend: click gate 1's SMB entry to hide it
const hit = mb.legend.find(h => h.id === 'g1|smb'), r = await p.$eval('#mbCanvas', e => { const b = e.getBoundingClientRect(); return [b.left, b.top]; });
await p.mouse.click(r[0] + hit.x + 10, r[1] + hit.y + hit.h / 2); await sleep(300);
mb = await p.evaluate(() => window.grimpViewer.mb());
check('a legend click hides the curve', mb.off.includes('g1|smb') && !mb.series.some(x => x.key === 'g1' && x.v === 'smb'), { off: mb.off, hit });
await p.mouse.click(r[0] + hit.x + 10, r[1] + hit.y + hit.h / 2); await sleep(300);
check('and shows it again', !(await p.evaluate(() => window.grimpViewer.mb())).off.length);

// a bent gate across the same trunk (the plot hidden: it floats over the map, where the clicks go)
await p.click('#mbHide'); await sleep(300);
await draw([[-49.55, 68.95466], [-49.45, 69.2], [-49.55, 69.44389]]);
await until(() => window.grimpViewer.gates()[1]?.flux.length === 11);
g = (await gates())[1];
const b25 = g.flux.find(r => /Dec24/.test(r.id)).q;
check('a bent gate (3 points) across the same trunk: discharge within 6% of the straight one', g.ext[0].length === 3 && Math.abs(b25 - q25.q) / q25.q < 0.06, [b25, q25.q]);

// + part on gate 2
await p.evaluate(() => [...document.querySelectorAll('#mbAreas button')].find(b => b.textContent === '+part' && b.closest('tr').querySelector('input').dataset.key === 'g2').click());
await sleep(300);
await draw([[-49.20, 69.05], [-49.20, 69.10]], false);
await until(() => window.grimpViewer.gates()[1]?.parts.length === 2 && window.grimpViewer.gates()[1]?.flux.length === 11);
check('+ part: gate 2 has two parts', (await gates())[1].parts.length === 2);

// a gate 60 km upstream, across the trunk: a smaller catchment, inside gate 1's
await zoomTo(p, await toMap(p, -48.3, 69.15), 45e3);
await draw([[-48.3, 69.0], [-48.3, 69.32]]);
await until(() => window.grimpViewer.gates()[2]?.region, 300);
const g3 = (await gates())[2], g1km2 = (await gates())[0].km2;
check('a gate 60 km upstream, extended across the basin: the piece above it, smaller than gate 1\'s', g3.km2 > 0.8 * g1km2 && g3.km2 < g1km2 - 1000, [g3.km2, g1km2]);
// Gate area: flow-traced catchment, the gates as drawn
await p.select('#mbGateMode', 'flow');
await until(() => window.grimpViewer.gates()[2]?.region?.res === 800.1054852320675 || (window.grimpViewer.gates()[2]?.region && window.grimpViewer.gates()[2].region.res !== 500), 300);
const g3f = (await gates())[2];
check('flow-traced catchment of the upstream gate: the ice whose flow crosses it, smaller than the basin piece', g3f.km2 > 5000 && g3f.km2 < 0.8 * g3.km2 && g3f.region.res !== 500, [g3f.km2, g3.km2]);
await p.select('#mbGateMode', 'basin');
await until(() => window.grimpViewer.gates().every(g => g.region?.res === 500), 300);

// the share link reproduces the Mass budget: the same gates, ticked areas and variables, and the same discharge
const before = { gates: (await gates()).map(g => [g.n, g.parts, Math.round(g.km2)]), mb: await p.evaluate(() => window.grimpViewer.mb()) };
await p.click('#share'); await sleep(500);
const url = await p.evaluate(() => location.href);  // Share this view puts the link in the address bar
await p.goto(url, { waitUntil: 'networkidle2', timeout: 120000 }).catch(() => {});
await until(() => window.grimpViewer?.gates().length === 3 && window.grimpViewer.gates().every(g => g.flux.length === 11 && g.region), 600);
const after = { gates: (await gates()).map(g => [g.n, g.parts, Math.round(g.km2)]), mb: await p.evaluate(() => window.grimpViewer.mb()) };
check('the share link brings back the gates (parts, areas), ticked areas, variables and the plot',
  JSON.stringify(after.gates.map(g => [g[0], g[1].map(q => q.map(c => c.map(Math.round))), g[2]])) === JSON.stringify(before.gates.map(g => [g[0], g[1].map(q => q.map(c => c.map(Math.round))), g[2]]))
  && after.mb.on.join() === before.mb.on.join() && after.mb.vars.join() === before.mb.vars.join() && after.mb.plot === before.mb.plot,
  { url: url.length, before: [before.gates.map(g => g[2]), before.mb.on], after: [after.gates.map(g => g[2]), after.mb.on] });
await finish(browser);
