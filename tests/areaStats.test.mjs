// Shape statistics (Greenland annual): a Digitize rectangle near Jakobshavn gets a stats button; its panel
// names the file and dates shown, lists mean, std dev, median, min, 5%, 95% and max with a 30-bar histogram,
// and its mean matches the shape's plotted series on that date (that series is checked against GDAL in
// areaSeries). Picking another date and moving the shape redo it; Close and deleting the shape hide it.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
await zoomTo(p, await toMap(p, -49.4, 69.15), 60e3);
await p.$eval('#dgSec', e => { e.open = true; e.scrollIntoView(); });
const clickAt = async ll => { const q = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(q[0], q[1]); await sleep(250); };
await p.click('#dgRect'); await clickAt([-49.6, 69.1]); await clickAt([-49.2, 69.22]); await p.click('#dgRect');
check('the rectangle row has a stats button', (await p.$$('#dgList li:first-child .dgStatsBtn')).length === 1);

const stats = async () => {
  await p.waitForFunction(() => document.querySelectorAll('#dgStatsHist rect').length || /No data|need|Could not/.test(document.getElementById('dgStatsText').textContent), { timeout: 60000 });
  return p.evaluate(() => ({ head: document.getElementById('dgStatsText').firstChild.textContent,
    rows: Object.fromEntries([...document.querySelectorAll('.dgStatsTable tr')].map(tr => [tr.cells[0].textContent, parseFloat(tr.cells[1].textContent.replace(/,/g, ""))])),
    foot: document.getElementById('dgStatsText').lastChild.textContent, bars: document.querySelectorAll('#dgStatsHist rect').length,
    hidden: document.getElementById('dgStats').hidden, file: document.getElementById("lname").textContent }));
};
await p.click('#dgList li:first-child .dgStatsBtn');
let s = await stats();
check('the panel names the shape, file and dates', !s.hidden && s.head.startsWith(`Rectangle 1 on ${s.file} (`) && /\d{4}-\d\d-\d\d to \d{4}-\d\d-\d\d\)$/.test(s.head), s.head);
const r = s.rows;
check('seven statistics, in order', Object.keys(r).join() === 'mean,std dev,median,min,5%,95%,max' && r.min <= r['5%'] && r['5%'] <= r.median && r.median <= r['95%'] && r['95%'] <= r.max && r['std dev'] > 0, r);
check('pixel count, size and coverage, and a 30-bar histogram', /^[\d,]+ pixels of \d+ m, covering (9\d|100)%/.test(s.foot) && s.bars === 30, [s.foot, s.bars]);

// the plotted series' mean on the same date
await p.click('#dgList li:first-child .dgPlot');
await p.waitForFunction(() => document.getElementById('tsProg').hidden && /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 180000 });
const seriesMean = () => p.evaluate(() => { const v = window.grimpViewer.ts(); return v.tsPoints[0].values.find(x => x.it.id === v.selectedId)?.v; });
let want = await seriesMean();
check('its mean matches the plotted series on that date', Math.abs(r.mean - want) <= 1e-4 * Math.abs(want), [r.mean, want]);

// another date
const before = s.head;
await p.$$eval('#items li', lis => lis[3].click()); await sleep(300);
s = await stats();
want = await seriesMean();
check('picking another date redoes it', s.head !== before && s.head.includes(s.file) && Math.abs(s.rows.mean - want) <= 1e-4 * Math.abs(want), [s.head, s.rows.mean, want]);

// move the shape by dragging inside it (away from the series marker at its center), back at the drawing zoom
await zoomTo(p, await toMap(p, -49.4, 69.15), 60e3);
const corners = async () => (await p.evaluate(() => window.grimpViewer.dg()))[0].coords[0];
const n0 = s.foot, k0 = await corners(), c = await toPixel(p, await toMap(p, -49.5, 69.13));
await p.mouse.move(c[0], c[1]); await p.mouse.down(); await p.mouse.move(c[0] + 60, c[1] + 30, { steps: 8 }); await p.mouse.up();
await sleep(800);
s = await stats();
const k1 = await corners(), d = k0.map((q, i) => [k1[i][0] - q[0], k1[i][1] - q[1]]);
check('the drag moved the shape whole', d.every(q => Math.hypot(q[0] - d[0][0], q[1] - d[0][1]) < 1) && Math.hypot(...d[0]) > 1000, d[0]);
check('moving the shape redoes it, same area', s.foot !== n0 && s.foot.endsWith(n0.split(' of ').pop()), [n0, s.foot]);

await p.click('#dgStatsClose');
check('Close hides the panel', await p.$eval('#dgStats', e => e.hidden));
await p.click('#dgList li:first-child .dgStatsBtn'); await stats();
await p.$$eval('#dgList li:first-child button', bs => bs.find(b => b.textContent === '×').click()); await sleep(200);
check('deleting the shape hides the panel', await p.$eval('#dgStats', e => e.hidden) && !(await text(p, 'dgCount')));
await finish(browser);
