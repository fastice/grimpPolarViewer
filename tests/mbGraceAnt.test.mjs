// GRACE in the Mass budget, Antarctica (ASE annual catalog, EPSG:3031): ticking GRACE draws JPL, GSFC and COST-G for
// the grounded ice sheet and JPL and GSFC for a region (West), none for the ice shelves.
// GRACE_JSON=<local grace-aa-massTotals.json> serves that file instead of Kopah's (before it is uploaded).
import fs from 'fs';
import { openViewer, catalogs, check, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.aseAnnual);
const local = process.env.GRACE_JSON && fs.readFileSync(process.env.GRACE_JSON, 'utf8');
if (local) {
  await p.evaluateOnNewDocument(txt => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('/grace/grace-aa-massTotals.json') ? Promise.resolve(new Response(txt)) : f(u, o); }, local);
  await p.reload({ waitUntil: 'networkidle2', timeout: 120000 });
}
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded, 120);
check('the GRACE variable is offered in Antarctica', !(await p.$eval('#mbVars input[data-v="grace"]', e => e.closest('label').hidden)));
await p.evaluate(() => { for (const k of ['West', 'shelves']) { const b = document.querySelector(`#mbTable input[data-key="${k}"]`); if (b && !b.checked) b.click(); } });
await p.click('#mbVars input[data-v="grace"]');
await until(() => window.grimpViewer.mb().series.filter(s => s.v.startsWith('grace')).length >= 5, 120);
const ser = (await p.evaluate(() => window.grimpViewer.mb().series)).filter(s => s.v.startsWith('grace'));
const of = k => ser.filter(s => s.key === k).map(s => s.v).sort().join();
check('grounded ice sheet: JPL, GSFC and COST-G; West: JPL and GSFC; shelves: none',
  of('all') === 'grace:costg,grace:gsfc,grace:jpl' && of('West') === 'grace:gsfc,grace:jpl' && of('shelves') === '', { all: of('all'), west: of('West'), shelves: of('shelves'), keys: [...new Set(ser.map(s => s.key))] });
await p.click('#mbCompareBtn');
await until(() => document.querySelectorAll('#mbCompareRows tr').length >= 4, 60);
const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#mbCompareRows tr')].map(tr => [tr.cells[0].textContent, [...tr.cells].slice(1).map(c => c.textContent)])));
check('Method comparison: GRACE and ICESat-2 for the ice sheet and West, no input-output (no Antarctic discharge), no † (no ice-cap note)',
  rows['Gravimetry (GRACE mean)'] && rows['Altimetry (ICESat-2)'] && !Object.keys(rows).some(k => k.startsWith('Input') || k.includes('†')) && rows.Reconciled[0].includes('±'), rows);
await p.click('#mbCompareHide');
await p.click('#mbShow'); await sleep(2000);
await shot(p, 'mbGraceAnt');
await finish(browser);
