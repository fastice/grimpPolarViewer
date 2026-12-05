// Method comparison (beta) in the Mass budget (Greenland): a floating table of each estimate's trend over a period
// (GRACE JPL, GSFC, COST-G; ICESat-2; input-output with MAR and RACMO) for the ticked areas, the technique means and
// the reconciled mean of the techniques; an estimate whose data do not span the period is left blank.
import { openViewer, catalogs, check, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded, 120);
await p.click('#mbModel_racmo');
await until(() => window.grimpViewer.mb().loaded && document.querySelector('#mbTable input[data-key="NW"]'), 120);
await p.evaluate(() => { const b = document.querySelector('#mbTable input[data-key="NW"]'); if (!b.checked) b.click(); });
await sleep(1000);
await p.click('#mbCompareBtn');
const table = () => p.evaluate(() => ({
  cols: [...document.querySelectorAll('#mbCompareHeadRow th')].slice(1).map(th => th.textContent),
  rows: Object.fromEntries([...document.querySelectorAll('#mbCompareRows tr')].map(tr => [tr.cells[0].textContent, [...tr.cells].slice(1).map(c => c.textContent)])),
  from: document.getElementById('mbCompareFrom').value, to: document.getElementById('mbCompareTo').value,
}));
await until(() => document.querySelectorAll('#mbCompareRows tr').length >= 9, 60);
let t = await table();
const num = s => parseFloat(s.replace('−', '-'));
const names = ['GRACE JPL †', 'GRACE GSFC †', 'GRACE COST-G', 'Gravimetry (GRACE mean)', 'Altimetry (ICESat-2)', 'Input–output, MAR', 'Input–output (mean)', 'Reconciled'];
check('the table opens on the ICESat-2 period with every estimate, the technique means and the reconciled value, a column per ticked area',
  t.from === '2019' && +t.to >= 2025 && names.every(n => t.rows[n]) && Object.keys(t.rows).some(n => n.startsWith('Input–output, RACMO')) && t.cols.join() === 'All of Greenland,NW', t);
const all = k => num(t.rows[k][0]);
const tech = ['Gravimetry (GRACE mean)', 'Altimetry (ICESat-2)', 'Input–output (mean)'].map(all);
const gmb = (all('GRACE JPL †') + all('GRACE GSFC †') + all('GRACE COST-G')) / 3;
check('the gravimetry mean is the mean of the sources, the reconciled value the mean of the techniques (± their standard error)',
  Math.abs(gmb - tech[0]) <= 1.5 && Math.abs(tech.reduce((s, x) => s + x, 0) / 3 - all('Reconciled')) <= 1.5 && /±/.test(t.rows.Reconciled[0]), { gmb, tech, recon: t.rows.Reconciled[0] });
check('NW: GRACE JPL and GSFC only (COST-G has no regions)', t.rows['GRACE JPL †'][1] !== '' && t.rows['GRACE COST-G'][1] === '', t.rows);
await shot(p, 'mbCompare');
await p.evaluate(() => { const a = document.getElementById('mbCompareFrom'), b = document.getElementById('mbCompareTo'); a.value = 2003; b.value = 2010; b.dispatchEvent(new Event('change')); });
await sleep(500);
t = await table();
check('2003-2010: GRACE only (before ICESat-2 and the discharge mosaics); reconciled from one technique, no ±',
  !t.rows['Altimetry (ICESat-2)'] && !t.rows['Input–output (mean)'] && t.rows['Gravimetry (GRACE mean)'] && !/±/.test(t.rows.Reconciled[0]), t.rows);
// the slider: its thumbs follow the boxes, and dragging the end thumb sets the period
const sl = await p.evaluate(() => ({ r0: document.getElementById('mbCompareR0').value, r1: document.getElementById('mbCompareR1').value, min: document.getElementById('mbCompareR0').min, max: document.getElementById('mbCompareR0').max }));
check('the slider spans the GRACE and ICESat-2 dates, its thumbs at the period', +sl.min <= 2002.5 && +sl.max >= 2026 && +sl.r0 === 2003 && +sl.r1 === 2010, sl);
const r1 = await p.$('#mbCompareR1'), box = await r1.boundingBox();
await p.mouse.move(box.x + box.width * ((2010 - +sl.min) / (+sl.max - +sl.min)) * (1 - 14 / box.width) + 7, box.y + box.height / 2);
await p.mouse.down(); await p.mouse.move(box.x + box.width - 7, box.y + box.height / 2, { steps: 8 }); await p.mouse.up();
await sleep(500);
t = await table();
check('dragging the end thumb to the right end sets the period to 2003 to the last date (ICESat-2 still blank: it starts in 2019)',
  +t.from === 2003 && +t.to === +sl.max && !t.rows['Altimetry (ICESat-2)'] && t.rows['Gravimetry (GRACE mean)'], { from: t.from, to: t.to, rows: Object.keys(t.rows) });
await shot(p, 'mbCompareSlider');
await finish(browser);
