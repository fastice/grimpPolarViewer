// ICESat-2 ATL15 monthly height change (Greenland, 2.5 km; display only): opens on the newest epoch (2026-07-02)
// with dh in red-white-blue (red thinning); the readout at 69.2 N 48 W matches the NetCDF (-6.722 m); Basin totals
// (ICESat-2 volume change in Mass budget is checked in massBudget.test.mjs). The mass-change collection (firn-air
// corrected, 2.5 km) opens on mass in red-white-blue, its readout the COG's value. Antarctica's three collections likewise.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.atl15);
check('dh shown, red-white-blue', (await p.$eval('#asset', e => e.value)) === 'dh' && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
await zoomTo(p, await toMap(p, -48.0, 69.2), 30e3);
const px = await toPixel(p, await toMap(p, -48.0, 69.2));
await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
const ro = await text(p, 'roText'), v = +(/dh (-?[\d.]+)/.exec(ro)?.[1]);
check('dh readout matches the NetCDF (-6.722 m)', Math.abs(v + 6.722) < 0.002, ro.slice(0, 160));
await browser.close();

// the firn-air corrected mass change as a map (2.5 km, kg/m2): mass in red-white-blue, the readout the COG's value there
{
  const { browser, page: p } = await openViewer('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-mass.parquet');
  check('mass shown, red-white-blue', (await p.$eval('#asset', e => e.value)) === 'mass' && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
  await zoomTo(p, await toMap(p, -48.0, 69.2), 30e3);
  const px = await toPixel(p, await toMap(p, -48.0, 69.2));
  await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
  await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
  const ro = await text(p, 'roText'), v = +(/mass (-?[\d.]+)/.exec(ro)?.[1]);
  check('mass readout: the 2026-07-02 COG at 69.2 N 48 W (-6227 kg/m2, GDAL)', Math.abs(v + 6226.961) < 1, ro.slice(0, 160));
  await browser.close();
}

// its trend (mean dM/dt 2019-2026, kg/m2/yr): massrate in red-white-blue, the readout the COG's value
{
  const { browser, page: p } = await openViewer('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-massrate.parquet');
  check('mass rate shown, red-white-blue', (await p.$eval('#asset', e => e.value)) === 'massrate' && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue');
  await zoomTo(p, await toMap(p, -48.0, 69.2), 30e3);
  const px = await toPixel(p, await toMap(p, -48.0, 69.2));
  await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
  await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
  const ro = await text(p, 'roText'), v = +(/massrate (-?[\d.]+)/.exec(ro)?.[1]);
  check('mass rate readout at 69.2 N 48 W: the COG (-1208.3 kg/m2/yr, GDAL)', Math.abs(v + 1208.333) < 0.5, ro.slice(0, 160));
  await browser.close();
}

// Antarctica (the A1-A4 tiles joined): each collection opens on its asset, the readout on Pine Island's trunk (75.4 S
// 97 W) the A3 tile's NetCDF dh, and the mass and its trend the COGs' (GDAL)
for (const [coll, key, want, tol] of [['atl15-aa-1mo', 'dh', -10.418, 0.002], ['atl15-aa-1mo-mass', 'mass', -9868.46, 1], ['atl15-aa-1mo-massrate', 'massrate', -1616.95, 0.5]]) {
  const { browser, page: p } = await openViewer(`https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/${coll}.parquet`);
  await zoomTo(p, await toMap(p, -97.0, -75.4), 30e3);
  const px = await toPixel(p, await toMap(p, -97.0, -75.4));
  await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(300);
  await p.waitForFunction(() => !/reading value/.test(document.getElementById('roText').textContent), { timeout: 30000 });
  const ro = await text(p, 'roText'), v = +(new RegExp(`${key} (-?[\\d.]+)`).exec(ro)?.[1]);
  check(`Antarctica ${key}: shown, red-white-blue, the readout at 75.4 S 97 W ${want}`, (await p.$eval('#asset', e => e.value)) === key && (await p.$eval('#cmap', e => e.value)) === 'red-white-blue' && Math.abs(v - want) < tol, ro.slice(0, 160));
  if (key === 'massrate') await finish(browser); else await browser.close();
}
