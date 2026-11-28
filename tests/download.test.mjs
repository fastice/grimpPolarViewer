// Download (Greenland annual v6, on Kopah only): a box crops this product's speed in the browser to a GeoTIFF,
// and Save download file writes a grimpdownload file naming every item in the time range with the crop. A TSX
// site product downloads whole. Saves are caught at the link click, so nothing is written.
import { openViewer, catalogs, kopah, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const catch_ = p => p.evaluate(() => {
  window.saved = []; const blobs = new Map(), o = URL.createObjectURL;
  URL.createObjectURL = b => { const u = o.call(URL, b); blobs.set(u, b); return u; };
  HTMLAnchorElement.prototype.click = function () { window.saved.push({ name: this.download, href: this.href, blob: blobs.get(this.href) }); };
});
const savedFiles = p => p.evaluate(async () => Promise.all(window.saved.map(async s => ({ name: s.name, href: s.href.startsWith('blob:') ? 'blob' : s.href,
  head: s.blob ? [...new Uint8Array(await s.blob.slice(0, 4).arrayBuffer())] : null, text: s.blob?.type === 'application/x-yaml' ? await s.blob.text() : null }))));

const { browser, page: p } = await openViewer(catalogs.glAnnual);
await catch_(p);
const P = await toMap(p, -49.6, 69.15);
await zoomTo(p, P, 40e3);
await p.$eval('#dlTitle', e => { e.parentElement.open = true; e.scrollIntoView(); });
await p.click('#cropOn'); await p.click('#drawBox');
const a = await toPixel(p, [P[0] - 10e3, P[1] + 8e3]), b = await toPixel(p, [P[0] + 10e3, P[1] - 8e3]);
await p.mouse.click(a[0], a[1]); await sleep(400); await p.mouse.click(b[0], b[1]);
await p.waitForFunction(() => !document.getElementById('cropRes').disabled && !document.getElementById('dlImage').disabled, { timeout: 60000 });
// speed only
await p.$$eval('#cropAssets input', bs => bs.forEach(b => { if (b.checked !== (b.value === 'vv')) b.click(); }));
await sleep(300);
await p.click('#dlImage');
await p.waitForFunction(() => /^Saved|failed/.test(document.getElementById('cropNote').textContent), { timeout: 120000 });
let f = await savedFiles(p);
check('crop saved as one GeoTIFF', /^Saved 1 file \([\d.]+ MB\)\.$/.test(await p.$eval('#cropNote', e => e.textContent)) && f.length === 1
  && /_vv_v06\.0_crop_-?\d+_-?\d+_[\d.]+m\.tif$/.test(f[0].name) && [[73, 73, 42, 0], [77, 77, 0, 42]].some(h => JSON.stringify(h) === JSON.stringify(f[0].head)), f);

await p.click('#dlSel'); await sleep(500);
f = await savedFiles(p);
const m = JSON.parse(f.at(-1).text || '{}'), nItems = await p.evaluate(() => window.grimpViewer.map && document.getElementById('dlSel').textContent.match(/all (\d+) in time range/)?.[1]);
check('download file names every item with the crop', /^nsidc-0725-v6_\d{4}-\d\d-\d\d\.grimp\.yaml$/.test(f.at(-1).name) && m.grimpDownload === 1 && m.items.length === +nItems
  && m.items.every(it => Object.keys(it.files).join() === 'vv' && !it.files.vv.startsWith('http')) && m.crop?.bbox.length === 4 && m.assets.join() === 'vv',
  { name: f.at(-1).name, n: m.items?.length, nItems, crop: m.crop, nsidc: m.nsidc });

// TSX site product: whole files from Kopah
await p.goto(p.url().replace(/href=[^&]+/, 'href=' + kopah + 'nsidc-0481/v05/nsidc-0481.parquet').replace(/&(item|asset|x|y|z|lo|hi|log)=[^&]*/g, ''), { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent) && document.getElementById('lname').textContent, { timeout: 120000 });
await catch_(p);
await p.$eval('#dlTitle', e => { e.parentElement.open = true; });
await sleep(300);
const want = await p.$$eval('#cropAssets input:checked', bs => bs.length);
await p.click('#dlImage');
await p.waitForFunction(() => /^Saved|failed/.test(document.getElementById('cropNote').textContent), { timeout: 120000 });
f = await savedFiles(p);
check('TSX product downloads whole from Kopah', f.length === want && want > 0 && f.every(s => s.href.startsWith(kopah + 'nsidc-0481/v05/') && s.href.endsWith(s.name)), f.map(s => s.name));
await finish(browser);
