// Save for QGIS (Greenland annual; needs PyQGIS, QGIS_PREFIX default ~/miniforge3/envs/qgis): three products
// picked in the list, vv and vx ticked; the .qgs project loads in QGIS with 6 valid layers read from Kopah
// (EPSG:3413), a group per asset, each layer's dates as its time range, vv in the map's colors
// (pseudocolor) and vx QGIS's default, only the newest of each on, the citation and the map's view; the
// .qlr with "Every layer on" adds the same layers, all on; a local folder catalog cannot be saved.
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

await p.$eval('#qgSec', e => { e.open = true; });
await sleep(300);
check('panel: every product in the time range, the asset on the map ticked', /^All 11 products in the time range/.test(await p.$eval('#qgWhat', e => e.textContent))
  && (await p.$$eval('#qgAssets input:checked', a => a.map(i => i.value))).join() === 'vv', await p.$eval('#qgWhat', e => e.textContent));
await p.$$eval('#items li input', a => { a[0].click(); a[1].click(); a[2].click(); });
await p.$$eval('#qgAssets input', a => a.find(i => i.value === 'vx').click());
await sleep(200);
check('three picked', /^3 picked products/.test(await p.$eval('#qgWhat', e => e.textContent)), await p.$eval('#qgWhat', e => e.textContent));
let f = await saved('.qgs');
check('saved a .qgs', /^nsidc-0725-v6_vv-vx_3\.qgs$/.test(f || ''), f);
let q = qgis(f);
const vv = q.layers.filter(l => l.group === 'vv'), vx = q.layers.filter(l => l.group === 'vx');
check('QGIS reads the project: 6 valid layers from Kopah in EPSG:3413', q.ok && q.crs === 'EPSG:3413' && q.layers.length === 6
  && q.layers.every(l => l.valid && l.crs === 'EPSG:3413' && /s3\.kopah\.uw\.edu/.test(decodeURIComponent(l.source))), q.layers.map(l => [l.name, l.valid, l.crs]));
check('a group per asset, newest first, only the newest on', vv.length === 3 && vx.length === 3 && vv[0].start > vv[1].start && vv.map(l => l.checked).join() === 'true,false,false', vv.map(l => [l.name, l.checked]));
check('each layer\'s dates as its time range', q.layers.every(l => l.temporal && l.start < l.end) && /annual/.test(vv[0].name), vv.map(l => [l.name, l.start, l.end]));
check('vv in the map\'s colors, vx QGIS\'s default', vv.every(l => l.renderer === 'singlebandpseudocolor') && vx.every(l => l.renderer !== 'singlebandpseudocolor'), [vv[0].renderer, vx[0].renderer]);
check('the citation and the map\'s view', /doi\.org\/10\.5067/.test(q.abstract) && q.extent && q.extent !== 'Empty', [q.abstract.slice(0, 80), q.extent]);

await p.select('#qgFmt', 'qlr'); await p.click('#qgTime');
f = await saved('.qlr');
q = qgis(f);
check('the .qlr adds the same 6 layers, every one on', /\.qlr$/.test(f) && q.ok && q.layers.length === 6 && q.layers.every(l => l.valid && l.checked), q.layers.map(l => [l.name, l.checked]));
await finish(browser);
