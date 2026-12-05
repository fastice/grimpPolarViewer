// Time series at points: dragging a point's marker moves it; its series is read again at the new spot,
// keeping its number and color, and the other point is untouched.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const pts = () => p.evaluate(() => window.grimpViewer.ts().tsPoints.map(q => ({ n: q.n, tag: q.tag, color: q.color, coord: q.coord,
  geom: q.feature.getGeometry().getCoordinates(), vals: q.values.map(x => x.v) })));
const tsRead = () => p.waitForFunction(() => /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 240000 });

await zoomTo(p, await toMap(p, -49.1, 69.2), 60e3, 45e3);
await p.evaluate(() => { document.getElementById('tsSec').open = true; document.getElementById('cropSec').open = false; });
await p.$eval('#tsAdd', e => e.click());
for (const [lon, lat] of [[-49.30, 69.17], [-48.60, 69.20]]) {
  const px = await toPixel(p, await toMap(p, lon, lat));
  await p.mouse.click(px[0], px[1]); await sleep(300);
}
await p.$eval('#tsAdd', e => e.click());
await tsRead();
const before = await pts();
// drag point 1 from fast ice onto the slower margin
const a = await toPixel(p, before[0].coord), b = await toPixel(p, await toMap(p, -49.70, 69.35));
await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(b[0], b[1], { steps: 10 }); await p.mouse.up();
await p.waitForFunction(c => { const q = window.grimpViewer.ts().tsPoints[0]; return q.coord[0] !== c[0] && /dates in/.test(document.getElementById('tsNote').textContent); }, { timeout: 240000 }, before[0].coord);
await sleep(500);
const after = await pts();
const moved = Math.hypot(after[0].coord[0] - before[0].coord[0], after[0].coord[1] - before[0].coord[1]);
const differ = after[0].vals.some((v, i) => Number.isFinite(v) && v !== before[0].vals[i]);
check('dragging point 1 moves it (marker and stored position), keeping its number and color',
  moved > 5000 && after[0].geom.join() === after[0].coord.join() && after[0].tag === before[0].tag && after[0].color === before[0].color,
  { moved, before: before[0].coord, after: after[0].coord });
check('its series is read again at the new spot', differ && after[0].vals.length === before[0].vals.length, { before: before[0].vals.slice(0, 4), after: after[0].vals.slice(0, 4) });
check('the other point is untouched', after[1].coord.join() === before[1].coord.join() && after[1].vals.join() === before[1].vals.join());
await shot(p, 'tsMove');
await finish(browser);
