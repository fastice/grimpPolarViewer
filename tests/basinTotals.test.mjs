// Basin totals (Greenland SMB and ablation, MAR v3.14 ERA5 1 km): the section appears with the collection, lists all of
// Greenland and the seven regions for the year shown (the totals file's values), SMB is drawn red-white-blue (red ablation);
// picking basins on the map adds them with their names and totals, outlined; clicking the plot shows that
// year and the table follows; the readout names the basin under the pointer with its total.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.smb);
const totals = await (await fetch(catalogs.smb.replace(/\.parquet$/, '-basinTotals.json'))).json();
await p.waitForFunction(() => window.grimpViewer.bt().data, { timeout: 60000 });
const bt = () => p.evaluate(() => window.grimpViewer.bt());
const table = () => p.$$eval('#btTable tbody tr', rs => rs.map(r => [r.cells[1].textContent, r.cells[2].textContent]));
let b = await bt(), rows = await table(), k = totals.years.indexOf(b.year);
check('section shown for the newest year', !(await p.$eval('#btSec', e => e.hidden)) && b.year === 2025 && (await p.$eval('#btYear', e => e.textContent)) === 'SMB, 2025');
check('all of Greenland and 7 regions, with the file\'s totals', rows.length === 8 && rows[0][0] === 'All of Greenland' && +rows[0][1] === +totals.all[k].toFixed(1)
  && Object.keys(totals.regions).every((r, i) => Math.abs(+rows[i + 1][1] - totals.regions[r][k]) < 0.06), rows);
check('SMB drawn red-white-blue (red ablation), symmetric', (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
check('display only: no Download, QGIS, CSV or Python', await p.evaluate(() => ['cropSec', 'qgSec', 'tsCsv', 'pfCsv', 'tsPy', 'pfPy'].every(id => getComputedStyle(document.getElementById(id)).display === 'none')));
check('plot has the all-of-Greenland line', (await p.$$eval('#btPlot polyline', l => l.length)) === 1);

// pick the Jakobshavn basin
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.$eval('#btSec', e => { e.open = true; });
await p.click('#btPickBtn');
await p.waitForFunction(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')), { timeout: 60000 });
await sleep(500);
let px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
b = await bt(); rows = await table();
const jak = totals.basins[b.picked[0]];
check('basin picked: named, its total, plotted', b.picked.length === 1 && /JAKOBSHAVN/i.test(rows[8]?.[0] || '') && Math.abs(+rows[8][1] - jak.total[k]) < 0.06
  && (await p.$$eval('#btPlot polyline', l => l.length)) === 2, rows[8]);
px = await toPixel(p, await toMap(p, -50.0, 68.6)); await p.mouse.click(px[0], px[1]); await sleep(800);
check('a second basin', (await bt()).picked.length === 2);
await p.mouse.click(px[0], px[1]); await sleep(800);
check('clicking it again removes it', (await bt()).picked.length === 1);
await p.click('#btPickBtn');

// click 2012 on the plot
const at = await p.evaluate(() => { const s = document.getElementById('btPlot'), r = s.getBoundingClientRect(), W = r.width, l = 44, rr = 8;
  return [r.left + (l + (2012 - 1940) / (2025 - 1940) * (W - l - rr)) * r.width / W, r.top + r.height / 2]; });
await p.mouse.click(...at);
await p.waitForFunction(() => window.grimpViewer.bt().year === 2012, { timeout: 30000 });
rows = await table(); k = totals.years.indexOf(2012);
check('plot click shows 2012; table follows', (await p.$eval('#btYear', e => e.textContent)) === 'SMB, 2012' && +rows[0][1] === +totals.all[k].toFixed(1), rows[0]);

// ablation shown: the table totals the ablation
await p.select('#asset', 'ablation'); await sleep(1500);
rows = await table();
check('ablation asset: table of ablation totals, zero-floored magma', /ablation/.test(await p.$eval('#btYear', e => e.textContent)) && +rows[0][1] === +totals.ablation.all[k].toFixed(1)
  && (await p.$eval('#cmap', e => e.value)) === 'magma', rows[0]);
await p.select('#asset', 'smb'); await sleep(1500);

// readout over the basin
px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.move(px[0], px[1]); await sleep(1500);
const ro = await p.$eval('#roText', e => e.textContent);
check('readout names the basin with its 2012 total', /JAKOBSHAVN/i.test(ro) && ro.includes('Gt/yr in 2012'), ro.slice(0, 200));
await finish(browser);
