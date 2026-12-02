// Share links carry the Digitize shapes and which are plotted over time (Greenland annual, Jakobshavn): a
// clicked point, a plotted rectangle, a second point, a polygon and a circle reopen with the same shapes,
// names and kinds and the series in the same order (1, A1, 2) with the same values; the shapes' coverage
// threshold is set in the section, changes which dates are plotted and is shared; unticking Share links
// include the Digitize shapes leaves them out; every shape has a color of its own, apart from the points', which a
// plotted shape's series and a reopened link keep; a big outline is simplified to fit and a multi-part polygon
// with a hole goes through the encoding.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
await zoomTo(p, await toMap(p, -49.4, 69.15), 60e3);
const clickAt = async (pg, ll) => { const q = await toPixel(pg, await toMap(pg, ...ll)); await pg.mouse.click(q[0], q[1]); await sleep(300); };
const done = pg => pg.waitForFunction(() => document.getElementById('tsProg').hidden && /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 180000 });
const series = pg => pg.evaluate(() => window.grimpViewer.ts().tsPoints.map(q => ({ tag: q.tag, label: q.label, color: q.color, v: q.values.map(x => x.v) })));
const shapes = pg => pg.evaluate(() => window.grimpViewer.dg().map(f => ({ name: f.name, color: f.color, shape: f.shape, type: f.type, coords: f.coords, circle: f.circle })));
const plotted = s => s.v.filter(Number.isFinite).length;

await p.evaluate(() => { document.getElementById('tsSec').open = true; });
await p.$eval('#tsAdd', e => e.click()); await clickAt(p, [-49.3, 69.17]); await p.$eval('#tsAdd', e => e.click()); await done(p);
await p.$eval('#dgSec', e => { e.open = true; });
check('share opt-out hidden until a shape is drawn', await p.$eval('#shareDgRow', e => e.hidden));
await p.click('#dgRect'); await clickAt(p, [-49.6, 69.1]); await clickAt(p, [-49.2, 69.22]); await p.click('#dgRect');
await p.click('#dgList li:first-child .dgPlot'); await done(p);
await p.$eval('#tsAdd', e => e.click()); await clickAt(p, [-48.9, 69.2]); await p.$eval('#tsAdd', e => e.click()); await done(p);
await p.click('#dgPoly');
for (const c of [[-49.8, 69.0], [-49.4, 69.0], [-49.4, 69.12]]) await clickAt(p, c);
await clickAt(p, [-49.8, 69.0]); await p.click('#dgPoly');
await p.click('#dgCircle'); await clickAt(p, [-49.9, 69.27]); await clickAt(p, [-49.8, 69.27]); await p.click('#dgCircle');  // clear of the plot
check('share opt-out shown and ticked once there are shapes', !(await p.$eval('#shareDgRow', e => e.hidden)) && await p.$eval('#shareDg', e => e.checked));

// the coverage threshold: shown with a shape plotted, 50% by default; 100% drops dates, 0% keeps them all
check('coverage threshold shown, 50%', !(await p.$eval('#tsAreaRow', e => e.hidden)) && await p.$eval('#tsAreaMin', e => e.value) === '50');
const setMin = async m => { await p.$eval('#tsAreaMin', (e, m) => { e.value = m; e.dispatchEvent(new Event('change')); }, String(m)); await done(p); await sleep(300); };
const at50 = plotted((await series(p))[1]);
await setMin(100); const at100 = plotted((await series(p))[1]);
await setMin(0); const at0 = plotted((await series(p))[1]);
check('100% plots fewer dates than 50%, 0% plots every date', at100 < at50 && at0 >= at50 && at0 === (await series(p))[1].v.length, { at0, at50, at100 });
check('the note gives the threshold', /less than 0% of a shape/.test(await text(p, 'tsNote')), await text(p, 'tsNote'));
await setMin(90);
const want = await series(p), wantShapes = await shapes(p);
check('series 1, A1, 2', want.map(s => s.tag).join() === '1,A1,2', want.map(s => s.tag));
const pc = [want[0].color, want[2].color, ...wantShapes.map(f => f.color)];
check('2 points and 3 shapes in 5 different colors', new Set(pc).size === 5 && pc.every(Boolean), pc);
check("the plotted rectangle's series in its color", want[1].color === wantShapes[0].color, [want[1].color, wantShapes[0].color]);
const sw = await p.$$eval('#dgList .dgSwatch', e => e.map(x => getComputedStyle(x).backgroundColor));
const rgb = h => `rgb(${[1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)).join(', ')})`;
check('list swatches in the shape colors', sw.join() === wantShapes.map(f => rgb(f.color)).join(), sw);

await p.click('#share'); await sleep(300);
const link = await p.evaluate(() => location.href), q = new URL(link).searchParams;
check('link carries the shapes, their names and kinds, the plotted shape and the threshold',
  q.get('dg').split(';').length === 3 && q.get('dgc').length === 3 && q.get('dgn') === 'Rectangle 1~rectangle;Polygon 1;Circle 1' && q.get('tsa') === '0.1' && q.get('amin') === '90' && q.get('pts').split(';').length === 2,
  [...q.entries()].filter(([k]) => /^(dg|dgn|dgc|tsa|amin|pts)$/.test(k)));

const r = await browser.newPage();
r.on('pageerror', e => check('no page errors', false, e.message));
await r.setViewport({ width: 1400, height: 900 });
await r.goto(link, { waitUntil: 'networkidle2', timeout: 120000 });
await done(r); await sleep(500);
const got = await series(r), gotShapes = await shapes(r);
check('reopened: same series in the same order, the shape named', got.map(s => s.tag + ':' + s.label).join() === '1:,A1:Rectangle 1,2:', got.map(s => s.tag + ':' + s.label));
check('reopened: the same values (90% threshold)', got.every((s, k) => s.v.length === want[k].v.length && s.v.every((v, j) => Number.isNaN(v) ? Number.isNaN(want[k].v[j]) : Math.abs(v - want[k].v[j]) <= 1e-3 * Math.abs(v))),
  got.map(s => s.v));
check('reopened: the same colors, shapes and series', gotShapes.map(f => f.color).join() === wantShapes.map(f => f.color).join() && got.map(s => s.color).join() === want.map(s => s.color).join(),
  [gotShapes.map(f => f.color), got.map(s => s.color)]);
check('reopened: threshold box at 90', await r.$eval('#tsAreaMin', e => e.value) === '90');
const flat = a => a == null ? [] : Array.isArray(a) ? a.flatMap(flat) : [a];
const near = (a, b) => { const x = flat(a), y = flat(b); return x.length === y.length && x.every((v, k) => Math.abs(v - y[k]) <= 1.5); };  // circles: center and radius rounded
check('reopened: the same shapes, names, kinds and coordinates (to the metre)', gotShapes.length === 3 && gotShapes.every((f, k) => f.name === wantShapes[k].name && f.shape === wantShapes[k].shape
  && f.type === wantShapes[k].type && near(f.coords, wantShapes[k].coords) && near(f.circle, wantShapes[k].circle)), gotShapes.map(f => [f.name, f.shape, f.type]));
await r.$eval('#dgSec', e => { e.open = true; });
await r.click('#dgPoly');
for (const c of [[-49.8, 69.25], [-49.6, 69.25], [-49.6, 69.3]]) await clickAt(r, c);
await clickAt(r, [-49.8, 69.25]); await r.click('#dgPoly');
check('a new polygon numbers on from the shared ones', (await shapes(r)).at(-1).name === 'Polygon 2', (await shapes(r)).map(f => f.name));

// opting out: no shapes and no plotted shape in the link, the points still there
await r.click('#shareDg'); await r.click('#share'); await sleep(300);
const q2 = new URL(await r.evaluate(() => location.href)).searchParams;
check('unticked: no shapes in the link, points kept', !q2.has('dg') && !q2.has('dgn') && !q2.has('dgc') && !q2.has('tsa') && q2.get('pts').split(';').length === 2, [...q2.keys()]);
await r.close();

// the encoding: a multi-part polygon with a hole round-trips; a 20,000-point outline is simplified to fit
const enc = await p.evaluate(() => {
  const { dgEncode, dgDecode, dgShareParams, dgSource } = window.grimpViewer.dgx();
  const h = new ol.geom.MultiPolygon([[[[0, 0], [1000, 0], [1000, 1000], [0, 1000], [0, 0]], [[200, 200], [400, 200], [400, 400], [200, 200]]], [[[2000, 0], [3000, 0], [2500, 800], [2000, 0]]]]);
  const back = dgDecode(dgEncode(h));
  const big = new ol.Feature({ geometry: ol.geom.Polygon.fromCircle(new ol.geom.Circle(ol.proj.fromLonLat([-49.5, 69.3], 'EPSG:3413'), 20000), 20000), n: 99, shape: 'polygon', name: 'Big' });
  dgSource.addFeature(big);
  const s = dgShareParams(); dgSource.removeFeature(big);
  const g = dgDecode(s.dg.split(';').at(-1));
  return { same: JSON.stringify(back.getCoordinates()) === JSON.stringify(h.getCoordinates()), len: s.dg.length, pts: g.getCoordinates()[0].length,
    area: g.getArea() / big.getGeometry().getArea() };
});
check('multi-part polygon with a hole round-trips', enc.same);
check('a 20,000-point outline is simplified to fit the link, area within 1%', enc.len <= 6000 && enc.pts < 2000 && Math.abs(enc.area - 1) < 0.01, enc);
await finish(browser);
