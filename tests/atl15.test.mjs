// ICESat-2 ATL15 monthly height change (Greenland, 2.5 km; display only): opens on the newest epoch (2026-07-02)
// with dh in red-white-blue (red thinning); the readout at 69.2 N 48 W matches the NetCDF (-6.722 m); Basin totals
// lists the volume change (km3) since 2020 with the totals file's values, and clicking the plot moves the epoch.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.atl15);
const totals = await (await fetch(catalogs.atl15.replace(/\.parquet$/, '-basinTotals.json'))).json();
check('dh shown, red-white-blue', (await p.$eval('#asset', e => e.value)) === 'dh' && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
await p.waitForFunction(() => window.grimpViewer.bt().data, { timeout: 60000 });
const rows = await p.$$eval('#btTable tbody tr', rs => rs.map(r => [r.cells[1].textContent, r.cells[2].textContent]));
const k = totals.times.length - 1;
check('Basin totals: volume change, km3, newest epoch, the file\'s values', (await p.$eval('#btYear', e => e.textContent)) === 'volume change, 2026-07-02'
  && (await p.$eval('#btUnit', e => e.textContent)) === 'km3' && +rows[0][1] === +totals.all[k].toFixed(1), [rows[0], totals.all[k]]);
await zoomTo(p, await toMap(p, -48.0, 69.2), 30e3);
const px = await toPixel(p, await toMap(p, -48.0, 69.2));
await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
const ro = await text(p, 'roText'), v = +(/dh (-?[\d.]+)/.exec(ro)?.[1]);
check('dh readout matches the NetCDF (-6.722 m)', Math.abs(v + 6.722) < 0.002, ro.slice(0, 160));
await p.$eval('#btSec', e => { e.open = true; }); await p.$eval('#btPlot', e => e.scrollIntoView()); await sleep(300);
const at = await p.evaluate(() => { const r = document.getElementById('btPlot').getBoundingClientRect(); return [r.left + 44, r.top + r.height / 2]; });
await p.mouse.click(...at);
await p.waitForFunction(() => /2019-01-01/.test(document.getElementById('btYear').textContent), { timeout: 30000 }).catch(() => {});
check('plot click at the left end shows the first epoch', (await p.$eval('#btYear', e => e.textContent)) === 'volume change, 2019-01-01', await p.$eval('#btYear', e => e.textContent));
await finish(browser);
