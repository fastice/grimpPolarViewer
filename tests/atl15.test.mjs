// ICESat-2 ATL15 monthly height change (Greenland, 2.5 km; display only): opens on the newest epoch (2026-07-02)
// with dh in red-white-blue (red thinning); the readout at 69.2 N 48 W matches the NetCDF (-6.722 m); Basin totals
// (ICESat-2 volume change in Mass budget is checked in massBudget.test.mjs).
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.atl15);
check('dh shown, red-white-blue', (await p.$eval('#asset', e => e.value)) === 'dh' && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
await zoomTo(p, await toMap(p, -48.0, 69.2), 30e3);
const px = await toPixel(p, await toMap(p, -48.0, 69.2));
await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
const ro = await text(p, 'roText'), v = +(/dh (-?[\d.]+)/.exec(ro)?.[1]);
check('dh readout matches the NetCDF (-6.722 m)', Math.abs(v + 6.722) < 0.002, ro.slice(0, 160));
await finish(browser);
