// Time-series plot: the point legend stays left of the plot's own buttons (pop out, close and clear, close x),
// with several points, on a desktop and a phone-sized window.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const tsRead = () => p.waitForFunction(() => /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 240000 });
await zoomTo(p, await toMap(p, -49.1, 69.2), 60e3, 45e3);
await p.evaluate(() => { document.getElementById('tsSec').open = true; document.getElementById('cropSec').open = false; });
await p.$eval('#tsAdd', e => e.click());
for (const [lon, lat] of [[-49.30, 69.17], [-48.60, 69.20], [-49.30, 69.45], [-48.9, 69.1]]) {
  const px = await toPixel(p, await toMap(p, lon, lat)); await p.mouse.click(px[0], px[1]); await sleep(300);
}
await p.$eval('#tsAdd', e => e.click());
await tsRead(); await sleep(800);
const clear = () => p.evaluate(() => {
  const c = document.getElementById('tsCanvas').getBoundingClientRect();
  const btn = Math.min(...['tsPop', 'tsKill', 'tsHide'].map(id => document.getElementById(id).getBoundingClientRect()).filter(b => b.width).map(b => b.left)) - c.left;
  const right = Math.max(...window.grimpViewer.ts().tsLegendHits.filter(h => h.p).map(h => h.x + h.w));
  return { btn, right, ok: right <= btn };
});
let r = await clear();
check('desktop: the legend (with its x hit areas) ends left of the plot buttons', r.ok, r);
await shot(p, 'tsLegendClear');
await p.setViewport({ width: 400, height: 800 }); await sleep(1500);
await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await sleep(800);
r = await clear();
check('narrow window: still left of the buttons', r.ok, r);
await finish(browser);
