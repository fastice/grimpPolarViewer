// BedMachine Greenland v7 collection (display only): one item with thickness, bed, surface, errbed and the mask;
// thickness opens with a hard-0 or two-sided stretch and the readout at Jakobshavn matches GDAL on the COG
// (300.7 m); the mask is a class map with its four classes in the legend.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.bedGl);
const keys = await p.$$eval('#asset option', o => o.map(x => x.value));
check('assets: thickness, bed, surface, errbed, mask', ['thickness', 'bed', 'surface', 'errbed', 'mask'].every(k => keys.includes(k)), keys);
await p.select('#asset', 'thickness'); await sleep(1500);
await zoomTo(p, await toMap(p, -49.55, 69.18), 20e3);
const px = await toPixel(p, await toMap(p, -49.55, 69.18));
await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
const ro = await text(p, 'roText'), v = +(/thickness (-?[\d.]+)/.exec(ro)?.[1]);
check('thickness readout matches GDAL (300.7 m)', Math.abs(v - 300.7) < 0.1, ro.slice(0, 160));
await p.select('#asset', 'mask'); await sleep(1500);
const classes = await p.$$eval('#rgbNote .classKey', s => s.map(x => x.textContent));
check('mask: four classes in the legend', classes.length === 4 && classes.includes('floating ice'), classes);
check('display only: no Download section', await p.evaluate(() => getComputedStyle(document.getElementById('cropSec')).display === 'none'));
await finish(browser);
