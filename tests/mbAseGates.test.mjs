// Amundsen Sea default gates and precomputed discharge (ASE annual catalog, EPSG:3031): picking Pine Island and Thwaites
// adds their default gates and precomputed discharge (about 115-140 Gt/yr each) and mass balance rows, and the Method
// comparison shows input-output for them; the ice sheet row gets no precomputed discharge.
// DIS_JSON=<local discharge-ase-basinTotals.json> serves that file instead of Kopah's (before it is uploaded).
import fs from 'fs';
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.aseAnnual);
const local = process.env.DIS_JSON && fs.readFileSync(process.env.DIS_JSON, 'utf8');
if (local) {
  await p.evaluateOnNewDocument(txt => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('/discharge/discharge-ase-basinTotals.json') ? Promise.resolve(new Response(txt)) : f(u, o); }, local);
  await p.reload({ waitUntil: 'networkidle2', timeout: 120000 });
}
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded, 120);
// these checks are of MAR (RACMO is the Antarctic default): MAR only
await p.click('#mbModel_mar'); await p.click('#mbModel_racmo'); await sleep(500);
await until(() => window.grimpViewer.mb().loaded, 120);
await zoomTo(p, await toMap(p, -104, -76), 600e3);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'glacierBasins')));
await sleep(500);
for (const [lon, lat] of [[-96, -76.5], [-110, -77.5]]) { const px = await toPixel(p, await toMap(p, lon, lat)); await p.mouse.click(px[0], px[1]); await sleep(1500); }
await p.click('#mbPickBtn');
const picked = await p.evaluate(() => window.grimpViewer.mb().picked);
check('Pine Island (62) and Thwaites (63) picked', picked.includes(62) && picked.includes(63), { picked });
await until(() => window.grimpViewer.mb().series.filter(s => s.v === 'discharge' && (s.key === 'b62' || s.key === 'b63')).length >= 2, 120);
const ser = await p.evaluate(() => window.grimpViewer.mb().series);
const dis = k => { const s = ser.find(x => x.key === k && x.v === 'discharge'); if (!s) return null; const v = s.pts.map(q => q[1]); return { n: v.length, min: Math.min(...v), max: Math.max(...v) }; };
const d62 = dis('b62'), d63 = dis('b63');
check('precomputed discharge for both basin rows, 2015-2026, 110-145 Gt/yr', d62 && d63 && [d62, d63].every(s => s.n >= 10 && s.min > 110 && s.max < 145), { pig: d62, thw: d63 });
check('a mass balance row for each, none for the ice sheet', ser.some(s => s.key === 'b62' && s.v === 'balance') && ser.some(s => s.key === 'b63' && s.v === 'balance') && !ser.some(s => s.key === 'all' && (s.v === 'discharge' || s.v === 'balance')),
  [...new Set(ser.map(s => `${s.key}|${s.v}`))]);
const gates = await p.evaluate(() => window.grimpViewer.gates());
check('the default gates of both basins are added', [62, 63].every(k => gates.some(g => g.idx === k)), gates.map(g => ({ n: g.n, idx: g.idx, parts: g.parts.length })));
await p.click('#mbCompareBtn');
await until(() => document.querySelector('#mbCompareRows tr') && [...document.querySelectorAll('#mbCompareRows tr')].some(tr => tr.cells[0].textContent.startsWith('Input')), 60);
const rows = await p.evaluate(() => ({ cols: [...document.querySelectorAll('#mbCompareHeadRow th')].slice(1).map(th => th.textContent),
  rows: Object.fromEntries([...document.querySelectorAll('#mbCompareRows tr')].map(tr => [tr.cells[0].textContent, [...tr.cells].slice(1).map(c => c.textContent)])) }));
const io = rows.rows['Input–output (mean)'], alt = rows.rows['Altimetry (ICESat-2)'];
check('Method comparison: input-output and ICESat-2 for Pine Island and Thwaites', io && alt && rows.cols.length === 3 && io[1] !== '' && io[2] !== '' && alt[1] !== '' && io[0] === '', rows);
await shot(p, 'mbAseGates');
await finish(browser);
