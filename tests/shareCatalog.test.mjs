// Share this view names the catalog that is open, even when the Catalog URL box holds an older one (a browser can refill
// it on reload): open the annual velocity, switch to the MAR SMB collection, put the velocity URL back in the box as a
// browser restore would, and share: the link names the MAR catalog, and opened in a fresh page it shows the same item
// and asset.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
await p.evaluate(u => { const s = document.getElementById('preset'); s.value = [...s.options].find(o => /MAR v3\.14/.test(o.text)).value; s.dispatchEvent(new Event('change')); }, catalogs.smb);
await p.waitForFunction(() => /MARv3\.14/.test(document.getElementById('lname').textContent), { timeout: 60000 });
await p.evaluate(u => { document.getElementById('href').value = u; }, catalogs.glAnnual);  // the box refilled with the old catalog
await p.click('#share'); await sleep(800);
const u = new URL(p.url()), item = u.searchParams.get('item');
check('the link names the catalog open (MAR), not the box\'s', u.searchParams.get('href') === catalogs.smb && /^MARv3\.14_ERA5_SMB_1km_\d{4}$/.test(item), [u.searchParams.get('href'), item]);
const r = await browser.newPage(); await r.setViewport({ width: 1400, height: 900 });
await r.goto(u.href.replace(/^https:\/\/s3\.kopah\.uw\.edu\/ianj-grimp\/public\/viewer\/index\.html/, new URL(p.url()).origin + '/index.html'), { waitUntil: 'networkidle2', timeout: 120000 });
await r.waitForFunction(() => /MARv3\.14/.test(document.getElementById('lname').textContent), { timeout: 60000 }).catch(() => {});
check('reopened: the same item and asset', (await r.$eval('#lname', e => e.textContent)).startsWith(item.replace('SMB', 'SMB')) && (await r.$eval('#asset', e => e.value)) === 'smb', await r.$eval('#lname', e => e.textContent));
await finish(browser);
