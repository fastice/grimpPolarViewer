// Save for QGIS (Greenland annual; needs PyQGIS, QGIS_PREFIX default ~/miniforge3/envs/qgis): three products
// picked in the list, vv and vx ticked; the .qgs project loads in QGIS with 6 valid layers read from Kopah
// (EPSG:3413), a group per asset, each layer's dates as its time range, vv in the map's colors
// (pseudocolor, the log ramp's stops listed) and vx QGIS's default, only the newest of each on, the citation
// and the map's view; the .qlr with "Every layer on" adds the same layers, all on. With the quarterly
// collection ticked too and the time bar narrowed to 2020-2021, the file has a group per collection, the
// quarterly products in that range, vv in the map's colors in both, the quarterly group off, both citations.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';
import { execFileSync } from 'child_process';
import fs from 'fs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const out = new URL('./out/qgis/', import.meta.url).pathname, here = new URL('.', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
const saved = async end => {
  for (const f of fs.readdirSync(out)) if (f.endsWith(end)) fs.unlinkSync(out + f);
  await p.$eval('#qgSave', e => e.click());
  for (let i = 0; i < 40; i++) { await sleep(250); const f = fs.readdirSync(out).find(f => f.endsWith(end)); if (f && fs.statSync(out + f).size) { await sleep(200); return f; } }
  return null;
};
const prefix = process.env.QGIS_PREFIX || `${process.env.HOME}/miniforge3/envs/qgis`;
const qgis = f => JSON.parse(execFileSync(`${prefix}/bin/python3`, [here + 'checkQgis.py', out + f],
  { env: { ...process.env, PYTHONPATH: `${prefix}/share/qgis/python` }, encoding: 'utf8', timeout: 300000, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').pop());
const what = () => p.$eval('#qgWhat', e => e.textContent);

await p.$eval('#qgSec', e => { e.open = true; });
await sleep(300);
const colls = await p.$$eval('#qgColls input', a => a.map(i => [i.dataset.name, i.checked]));
check('panel: this hemisphere\'s collections, the one on the map ticked; every product in the time range; the asset on the map',
  colls.length > 3 && colls.filter(c => c[1]).map(c => c[0]).join() === 'NSIDC-0725 annual velocity v6 (2015-2025)' && !colls.some(c => /BedMachine|surface mass balance|ICESat-2/.test(c[0])) && /^All 11 products in the time range/.test(await what())
  && (await p.$$eval('#qgAssets input:checked', a => a.map(i => i.value))).join() === 'vv', { colls, what: await what() });
await p.$$eval('#items li input', a => { a[0].click(); a[1].click(); a[2].click(); });
await p.$$eval('#qgAssets input', a => a.find(i => i.value === 'vx').click());
await sleep(200);
check('three picked, 6 layers', /^3 picked products/.test(await what()) && /\. 6 layers\.$/.test(await what()), await what());
let f = await saved('.qgs');
check('saved a .qgs', /^nsidc-0725-v6_vv-vx_3\.qgs$/.test(f || ''), f);
let q = qgis(f);
const vv = q.layers.filter(l => l.group === 'vv'), vx = q.layers.filter(l => l.group === 'vx');
check('QGIS reads the project: 6 valid layers from Kopah in EPSG:3413', q.ok && q.crs === 'EPSG:3413' && q.layers.length === 6
  && q.layers.every(l => l.valid && l.crs === 'EPSG:3413' && /s3\.kopah\.uw\.edu/.test(decodeURIComponent(l.source))), q.layers.map(l => [l.name, l.valid, l.crs]));
check('a group per asset, newest first, only the newest on', vv.length === 3 && vx.length === 3 && vv[0].start > vv[1].start && vv.map(l => l.checked).join() === 'true,false,false', vv.map(l => [l.name, l.checked]));
check('each layer\'s dates as its time range', q.layers.every(l => l.temporal && l.start < l.end) && /annual/.test(vv[0].name), vv.map(l => [l.name, l.start, l.end]));
check('vv in the map\'s colors, vx QGIS\'s default', vv.every(l => l.renderer === 'singlebandpseudocolor') && vx.every(l => l.renderer !== 'singlebandpseudocolor'), [vv[0].renderer, vx[0].renderer]);
check('project time range spans the layers, stepping 1 year (annual products)', q.time.start <= vv[2].start && q.time.end >= vv[0].end && q.time.step === 1 && q.time.unit === 'y', q.time);
check('the citation and the map\'s view', /doi\.org\/10\.5067/.test(q.abstract) && q.extent && q.extent !== 'Empty', [q.abstract.slice(0, 80), q.extent]);

await p.select('#qgFmt', 'qlr'); await p.click('#qgTime');
f = await saved('.qlr');
q = qgis(f);
check('the .qlr adds the same 6 layers, every one on', /\.qlr$/.test(f) && q.ok && q.layers.length === 6 && q.layers.every(l => l.valid && l.checked), q.layers.map(l => [l.name, l.checked]));

// a second collection: quarterly, the time bar narrowed (by the link) to products starting Dec 2019 - Dec 2020
await p.goto(p.url().split('?')[0] + '?href=' + encodeURIComponent(catalogs.glAnnual) + '&t0=2019-12-01&t1=2020-12-01', { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent), { timeout: 120000 });
await p.$eval('#qgSec', e => { e.open = true; }); await sleep(300);
await p.$$eval('#qgColls input', a => a.find(i => /0727/.test(i.dataset.name)).click());
await p.waitForFunction(() => /\(\d+\)/.test([...document.querySelectorAll('#qgColls label')].find(l => /0727/.test(l.textContent)).textContent), { timeout: 120000 });
const nq = await p.$$eval('#qgColls label', a => +a.find(l => /0727/.test(l.textContent)).textContent.match(/\((\d+)\)/)[1]);
check('quarterly read: only its products starting in the time bar\'s range', nq === 5 && /^All 2 products/.test(await what()) && /\. 7 layers\.$/.test(await what()), { nq, what: await what() });
f = await saved('.qgs');
q = qgis(f);
const groups = [...new Set(q.layers.map(l => l.group))], quart = q.layers.filter(l => /JFM|AMJ|JAS|OND|DJF|MAM|JJA|SON/.test(l.name));
check('two collections: a group each (vv inside), the 5 quarterly layers valid and in the map\'s colors', q.ok && q.layers.length === 7 && q.groups.some(g => /0725/.test(g)) && q.groups.some(g => /0727/.test(g))
  && quart.length === 5 && quart.every(l => l.valid && l.renderer === 'singlebandpseudocolor'), { groups: q.groups, n: q.layers.length, quart: quart.length });
check('both citations in the project', (q.abstract.match(/doi\.org\/10\.5067/g) || []).length === 2, q.abstract.slice(0, 200));
await finish(browser);
