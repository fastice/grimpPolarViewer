// GRACE in the Mass budget (Greenland): ticking GRACE switches ICESat-2 to mass and draws JPL, GSFC and COST-G for all
// of Greenland (one color, a dash each) and the regions (JPL, GSFC), on ICESat-2's axis, zero at 2020.0, with the
// 2017-2018 gap open; none for a picked basin; a rate window applies to it; choosing ICESat-2 volume unticks it.
// GRACE_JSON=<local grace-gl-massTotals.json> serves that file instead of Kopah's (before it is uploaded).
import fs from 'fs';
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const local = process.env.GRACE_JSON && fs.readFileSync(process.env.GRACE_JSON, 'utf8');
if (local) {  // before the page's scripts run (the totals load with the catalog), then reload
  await p.evaluateOnNewDocument(txt => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('/grace/grace-gl-massTotals.json') ? Promise.resolve(new Response(txt)) : f(u, o); }, local);
  await p.reload({ waitUntil: 'networkidle2', timeout: 120000 });
}
const G = local ? JSON.parse(local) : await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/grace/grace-gl-massTotals.json')).json();
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded, 120);
await p.evaluate(() => { for (const k of ['NW', 'sheet']) { const b = document.querySelector(`#mbTable input[data-key="${k}"]`); if (b && !b.checked) b.click(); } });
await p.click('#mbVars input[data-v="grace"]');
await until(() => window.grimpViewer.mb().series.filter(s => s.v.startsWith('grace')).length >= 5, 120);
let ser = (await p.evaluate(() => window.grimpViewer.mb().series)).filter(s => s.v.startsWith('grace'));
const mode = await p.$eval('#mbIs2Mode', e => e.value);
const all = ser.filter(s => s.key === 'all').map(s => s.v).sort(), nw = ser.filter(s => s.key === 'NW').map(s => s.v).sort(), sheet = ser.filter(s => s.key === 'sheet').map(s => s.v);
check('ticking GRACE: ICESat-2 switches to mass; all of Greenland gets JPL and GSFC (with the ice caps), the ice sheet COST-G, a region JPL and GSFC, on the right axis',
  mode === 'm0' && all.join() === 'grace:gsfc,grace:jpl' && sheet.join() === 'grace:costg' && nw.join() === 'grace:gsfc,grace:jpl' && ser.every(s => s.right), { mode, all, sheet, nw });
const j = ser.find(s => s.key === 'all' && s.v === 'grace:jpl');
const at = (pts, t) => { const k = pts.findIndex(q => q[0] >= t); const [a, b] = [pts[k - 1], pts[k]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
const gap = j.pts.slice(1).map((q, i) => q[0] - j.pts[i][0]).filter(d => d > 0.4);
check('JPL, all of Greenland: the file\'s months, zero at 2020.0, with one gap (2017-2018) longer than 5 months',
  j.pts.length === G.sources.jpl.times.length && Math.abs(at(j.pts, 2020)) < 0.05 && gap.length === 1 && gap[0] > 0.8, { n: j.pts.length, at2020: at(j.pts, 2020), gap });
await p.click('#mbShow'); await sleep(2000);
const legend = await p.evaluate(() => window.grimpViewer.mb().legend.map(h => h.id));
check('the legend lists the GRACE curves', ['all|grace:jpl', 'all|grace:gsfc', 'sheet|grace:costg', 'NW|grace:jpl'].every(k => legend.includes(k)), legend);
await shot(p, 'mbGrace');
// a 12-month rate: Gt/yr on the left axis, none from across the gap
await p.select('#mbIs2Mode', 'm12'); await sleep(1500);
ser = (await p.evaluate(() => window.grimpViewer.mb().series)).filter(s => s.v === 'grace:jpl' && s.key === 'all');
const r = ser[0], inGap = r.pts.filter(q => q[0] > 2017.6 && q[0] < 2018.3);
const mean1924 = r.pts.filter(q => q[0] > 2019.5 && q[0] < 2024.5).reduce((a, q, _, A) => a + q[1] / A.length, 0);
check('12-month rate: on the left axis, none inside the gap, a loss of 100-400 Gt/yr over 2019-2024', !r.right && inGap.length === 0 && mean1924 < -100 && mean1924 > -400, { right: r.right, inGap: inGap.length, mean1924 });
await shot(p, 'mbGraceRate');
// a basin picked: no GRACE for it
await p.click('#mbShow'); await sleep(500);  // the plot off the map
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(1500);
await p.click('#mbPickBtn');
const picked = await p.evaluate(() => window.grimpViewer.mb().picked);
ser = await p.evaluate(() => window.grimpViewer.mb().series);
check('a picked basin gets no GRACE curve', picked.length === 1 && !ser.some(s => s.key === `b${picked[0]}` && s.v.startsWith('grace')), { picked, keys: [...new Set(ser.map(s => s.key))] });
// ICESat-2 volume: GRACE unticked
await p.select('#mbIs2Mode', 'v0'); await sleep(800);
const on = await p.evaluate(() => window.grimpViewer.mb().vars);
check('choosing ICESat-2 volume unticks GRACE', !on.includes('grace') && !(await p.$eval('#mbVars input[data-v="grace"]', e => e.checked)), on);
await finish(browser);
