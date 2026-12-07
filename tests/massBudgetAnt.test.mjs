// Mass budget in Antarctica (Amundsen Sea annual velocity): the section lists the grounded ice sheet, the three IMBIE
// regions and the ice shelves, with the MAR Antarctic totals, and ICESat-2 (the ATL15 totals); a gate across Pine Island Glacier is
// extended to the outline of Pine Island's glacier basin (NSIDC-0709; its IMBIE basin, G-H, is the whole Amundsen Sea
// sector), its 2025 discharge matches an independent GDAL sum along the same extended line (scratch gateFluxAnt.py:
// PIG annual 2025 and BedMachine Antarctica thickness), and its area, the glacier basin above it, is Pine Island's,
// well short of the sector, as is the SMB over it (5 km MAR grids). Pick basins picks glacier basins (Pine Island's
// holds the gate), with their totals; the RACMO box names RACMO2.4p1. ICESat-2 mass: Pine Island's from the totals, the
// gate's area summed from the 2.5 km grids, the same within the part of the basin below the gate.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import fs from 'fs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.aseAnnual);
const get = async u => (await fetch(u)).json();
const mar = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/mar-smb-ant-basinTotals.json');
const is2 = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/atl15-aa-1mo-basinTotals.json');
const is2M = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/atl15-aa-1mo-massTotals.json');
const mb = () => p.evaluate(() => window.grimpViewer.mb());
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded, 120);
// these checks are of MAR (RACMO is the Antarctic default): MAR only
await p.click('#mbModel_mar'); await p.click('#mbModel_racmo'); await sleep(500);
await until(() => window.grimpViewer.mb().loaded, 120);
const keys = (await p.$$eval('#mbAreas input', b => b.map(x => x.dataset.key))).join();
const is2Hidden = await p.evaluate(() => document.querySelector('#mbVars input[data-v="icesat"]').closest('label').hidden);
check('section in Antarctica: the grounded ice sheet, East/Peninsula/West, ice shelves; ICESat-2', keys === 'all,East,Peninsula,West,shelves' && !is2Hidden, keys);
check('the RACMO box names Antarctica\'s RACMO2.4p1', await p.$eval('#mbRacmoName', e => e.textContent) === 'RACMO2.4p1');
await p.evaluate(() => { const b = document.querySelector('#mbAreas input[data-key="shelves"]'); if (!b.checked) b.click(); });
await sleep(500);
let s = await mb();
const same = (ser, vals) => ser && ser.pts.length === vals.length && ser.pts.every((q, i) => q[0] === mar.years[i] + 0.5 && Math.abs(q[1] - vals[i]) < 1e-9);
check('grounded ice sheet and ice shelves: the MAR totals, every year', same(s.series.find(x => x.key === 'all' && x.v === 'smb'), mar.all) && same(s.series.find(x => x.key === 'shelves' && x.v === 'smb'), mar.shelves));
await p.evaluate(() => { const b = document.querySelector('#mbVars input[data-v="icesat"]'); if (!b.checked) b.click(); });
await until(() => window.grimpViewer.mb().series.some(x => x.key === 'all' && x.v === 'icesat'), 60);
s = (await mb()).series.find(x => x.key === 'all' && x.v === 'icesat');
check('ICESat-2: the grounded ice sheet\'s volume change, every epoch, the ATL15 totals', s && s.pts.length === is2.times.length && s.pts.every((q, i) => Math.abs(q[1] - is2.all[i]) < 1e-9), s?.pts.length);

// a gate across Pine Island Glacier
await zoomTo(p, await toMap(p, -99.6, -75.15), 60e3);
await p.click('#mbDrawBtn'); await sleep(300);
const lls = [[-99.4, -74.95], [-99.4, -75.4]];
for (const ll of lls) { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(350); }
const end = await toPixel(p, await toMap(p, ...lls[1])); await p.mouse.click(end[0], end[1]); await sleep(500);
await until(() => window.grimpViewer.gates()[0]?.flux.length === 12 && window.grimpViewer.gates()[0]?.region);
const g = (await p.evaluate(() => window.grimpViewer.gates()))[0];
const ext = await p.evaluate(ext => ext.map(pt => ol.proj.toLonLat(pt, 'EPSG:3031')), g.ext[0]);
fs.mkdirSync(new URL('./out/massBudgetAnt/', import.meta.url).pathname, { recursive: true });
fs.writeFileSync(new URL('./out/massBudgetAnt/gate.json', import.meta.url).pathname, JSON.stringify({ ...g, extLonLat: ext }));
const q25 = g.flux.find(r => /Jan25/.test(r.id));
check('gate 1: in Pine Island\'s glacier basin (West), extended to its outline, 12 annual dates', mar.glacierBasins[g.idx]?.name === 'Pine Island' && mar.glacierBasins[g.idx].region === 'West' && g.flux.length === 12, [mar.glacierBasins[g.idx], ext]);
check('2025 discharge 103.7 Gt/yr (GDAL along the same line: see out/massBudgetAnt/gate.json), full coverage',
  q25 && Math.abs(q25.q - 103.74) / 103.74 < 0.01 && q25.cover > 0.99, q25);
check('area: Pine Island\'s glacier basin above the gate, 150,000-200,000 km2 of the 420,000 km2 sector', g.km2 > 150000 && g.km2 < 200000, g.km2);
await p.evaluate(() => { for (const k of ['g1', 'w1']) { const b = document.querySelector(`#mbAreas input[data-key="${k}"]`); if (b && !b.checked) b.click(); } });
await until(() => window.grimpViewer.mb().series.some(x => x.key === 'g1' && x.v === 'smb' && x.pts.length >= 10));
s = await mb();
const gs = s.series.find(x => x.key === 'g1' && x.v === 'smb'), ws = s.series.find(x => x.key === 'w1' && x.v === 'smb');
const g25 = gs?.pts.find(q => q[0] === 2025.5)?.[1], w25 = ws?.pts.find(q => q[0] === 2025.5)?.[1];
check('SMB over the area, 2025: positive, no more than the whole Pine Island basin\'s (its totals)', g25 > 0 && g25 < 1.02 * w25 && Math.abs(w25 - mar.glacierBasins[g.idx].total[mar.years.indexOf(2025)]) < 1e-9, [g25, w25]);
// ICESat-2 mass: the basin's from the totals, the gate's area from the grids
await p.waitForFunction(() => ![...document.querySelectorAll('#mbIs2Mode option')].find(o => o.value === 'm0').disabled, { timeout: 60000 });
await p.select('#mbIs2Mode', 'm0');
await until(() => ['g1', 'w1'].every(k => window.grimpViewer.mb().series.some(x => x.key === k && x.v === 'icesat' && x.pts.length === 91)));
s = await mb();
const gm = s.series.find(x => x.key === 'g1' && x.v === 'icesat'), wm = s.series.find(x => x.key === 'w1' && x.v === 'icesat'), pm = is2M.glacierBasins[g.idx];
const gEnd = gm?.pts.at(-1)?.[1], wEnd = wm?.pts.at(-1)?.[1];
check('ICESat-2 mass: Pine Island\'s glacier basin the totals\', the gate\'s area (grids) a loss of most of it', wm && wm.pts.every((q, i) => q[1] === pm.dM[i]) && gEnd < 0 && gEnd / wEnd > 0.8 && gEnd / wEnd < 1.05, { gEnd, wEnd });
await p.select('#mbIs2Mode', 'v0');
// Pick basins: a click on the gate picks Pine Island's glacier basin, which takes the gate's basin row; its SMB the totals'
await p.click('#mbPickBtn'); await sleep(500);
// a grounded point on the map inside the basin (glacier basins are grounded ice only; the gate's north end is afloat)
const inPig = await p.evaluate(k => { const m = window.grimpViewer.map, s = m.getSize(), r = m.getTargetElement().getBoundingClientRect();
  const f = m.getLayers().getArray().flatMap(l => l.getSource?.()?.getFeatures?.() || []).find(f => f.get('kind') === 'glacierBasins' && f.get('idx') === k && !f.get('label'));
  const rings = f.getGeometry().getLineStrings().map(l => new ol.geom.Polygon([l.getCoordinates()]));
  for (let j = 2; j < 9; j++) for (let i = 2; i < 9; i++) { const px = [s[0] * i / 10, s[1] * j / 10], c = m.getCoordinateFromPixel(px);
    if (rings.filter(g => g.intersectsCoordinate(c)).length % 2) return [r.x + px[0], r.y + px[1]]; } return null; }, g.idx);
await p.mouse.click(inPig[0], inPig[1]); await sleep(800);
await p.click('#mbPickBtn');
const pk = (await mb()).picked, rows = await p.$$eval('#mbAreas input', b => b.map(x => x.dataset.key));
await until(() => window.grimpViewer.mb().series.some(x => x.key === `b${window.grimpViewer.mb().picked[0]}` && x.v === 'smb'), 30);
const bs = (await mb()).series.find(x => x.key === `b${pk[0]}` && x.v === 'smb');
check('Pick basins: a click picks the glacier basin (Pine Island), listed with its gate, its SMB the totals\'', pk.length === 1 && pk[0] === g.idx && rows.includes(`b${g.idx}`) && !rows.includes('w1') && same(bs, mar.glacierBasins[g.idx].total), { pk, rows });
await finish(browser);
