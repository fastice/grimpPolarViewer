// TSX glacier sites (NSIDC-0481, site boxes): a time-series point in one site box reads that site's dates
// only, and a point outside every box says so.
import { openViewer, kopah, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(kopah + 'nsidc-0481/v05/nsidc-0481.parquet');
await p.$eval('#tsSec', e => { e.open = true; });
const point = async (lon, lat) => {
  const P = await toMap(p, lon, lat);
  await zoomTo(p, P, 20e3);
  await p.click('#tsAdd');
  const x = await toPixel(p, P); await p.mouse.click(x[0], x[1]); await sleep(500);
  await p.click('#tsAdd');
  await p.waitForFunction(() => /dates in|outside|No /.test(document.getElementById('tsNote').textContent), { timeout: 300000, polling: 1000 }).catch(() => {});
  return p.$eval('#tsNote', e => e.textContent);
};
const jak = await point(-49.6, 69.15);
const nJak = +(jak.match(/(\d+) dates in/) || [])[1];
check('a point at Jakobshavn reads its site dates', nJak > 20 && (await p.evaluate(() => window.grimpViewer.ts().nMarkers)) === 1, jak);
const sea = await point(-30, 72);
check('a point outside every box says so', /Point 2 is not inside any site box/.test(sea), sea);
await finish(browser);
