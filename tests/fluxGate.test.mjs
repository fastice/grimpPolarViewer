// Flux gate (Jakobshavn, Greenland annual): a line drawn across the trunk (A south, B north) with Ice flux ticked
// gives the 2024-12..2025-11 discharge through it with BedMachine v7 thickness, matching an independent GDAL
// computation (scratch gateFlux.py: 41.25 Gt/yr, flow to the left of A to B) within 1%, with an error and full
// velocity coverage; a second date adds a row and the plot of flux over time. Snap: the line's ends move onto
// the Jakobshavn basin outline (the line extended along itself; MAR SMB and ablation), the basin upstream is closed (most of the 78,000 km2 basin) and its SMB for both
// years is in the table and on the plot with the ablation upstream and SMB minus flux.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import fs from 'fs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const A = await toMap(p, -49.55, 69.10), B = await toMap(p, -49.55, 69.26);
await zoomTo(p, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], 20e3);
await p.$eval('#pfSec', e => { e.open = true; });
await p.click('#pfDraw');
for (const c of [A, B]) { const px = await toPixel(p, c); await p.mouse.click(px[0], px[1]); await sleep(400); }
await p.waitForFunction(() => { const q = window.grimpViewer.pf(); return q.pfCurves.length === 1 && q.pfCurves.every(c => c.v); }, { timeout: 120000 });
await p.waitForFunction(() => !document.getElementById('pfFluxRow').hidden, { timeout: 10000 }).catch(() => {});
check('Ice flux offered for a velocity product', !(await p.$eval('#pfFluxRow', e => e.hidden)) && /BedMachine Greenland v7/.test(await p.$eval('#pfFluxRow', e => e.textContent)));
await p.click('#pfFluxOn');
await p.waitForFunction(() => window.grimpViewer.flux().length === 1, { timeout: 120000 });
let f = await p.evaluate(() => window.grimpViewer.flux());
check('Jakobshavn gate: 41.25 Gt/yr within 1%, flow to the left of A to B', Math.abs(f[0].q + 41.25) / 41.25 < 0.01, f[0]);
check('error given and plausible, full velocity coverage, ~17.8 km of ice', f[0].e > 0.5 && f[0].e < 15 && f[0].cover > 0.99 && Math.abs(f[0].ice / 1e3 - 17.8) < 0.3, f[0]);
const note = await p.$eval('#pfFluxNote', e => e.textContent), rows = await p.$$eval('#pfFluxTable tbody tr', r => r.map(x => x.textContent));
check('table row and note', rows.length === 1 && /^2025-annual/.test(rows[0]) && /flows to the left of A to B/.test(note), [rows, note]);
await p.evaluate(() => { const t = document.querySelectorAll('#tticks .tick'); t[t.length - 4].click(); });
await p.waitForFunction(() => window.grimpViewer.flux().length === 2, { timeout: 120000 });
f = await p.evaluate(() => window.grimpViewer.flux());
check('second date: a row in the table', (await p.$$eval('#pfFluxTable tbody tr', r => r.length)) === 2 && f.every(r => r.q < -20), f.map(r => [r.id, r.q.toFixed(2)]));

await p.click('#pfSnap');
await p.waitForFunction(() => window.grimpViewer.gates().length === 1 && window.grimpViewer.gates()[0].smb.length && window.grimpViewer.flux().length === 2, { timeout: 120000 });
await sleep(1000);
const g = (await p.evaluate(() => window.grimpViewer.gates()))[0];
const moved = [0, 1].map(k => Math.hypot(g.line[k][0] - [A, B][k][0], g.line[k][1] - [A, B][k][1]));
const along = [0, 1].map(k => Math.abs((g.line[k][0] - A[0]) * (B[1] - A[1]) - (g.line[k][1] - A[1]) * (B[0] - A[0])) / Math.hypot(B[0] - A[0], B[1] - A[1]));  // off the drawn line (m)
check('extended: both ends moved outward along the line', moved.every(d => d > 0) && along.every(d => d < 1), [moved.map(Math.round), along]);
check('upstream polygon: 60,000-80,000 km2, flow to the left of A to B', g.km2 > 60000 && g.km2 < 80000 && g.flowRight === false, g.km2);
const smb = Object.fromEntries(g.smb);
const mar = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json')).json(), jb = mar.basins.find(b => /JAKOBSHAVN/.test(b.name));
check('MAR SMB upstream for 2022 and 2025, near the Jakobshavn basin total', Math.abs(smb[2025] - jb.total[mar.years.indexOf(2025)]) < 5 && Number.isFinite(smb[2022]), [smb, jb.total[mar.years.indexOf(2025)]]);
const hd = await p.$$eval('#pfFluxHead th', t => t.map(x => x.textContent)), rws = await p.$$eval('#pfFluxTable tbody tr', r => r.map(x => [...x.cells].map(c => c.textContent)));
const fl = await p.evaluate(() => window.grimpViewer.flux()), q25 = Math.abs(fl.find(r => /Dec24/.test(r.id)).q);
check('table: flux, SMB up, ablation up, SMB - flux; balance = SMB - flux', hd.length === 5 && /SMB up/.test(hd[2]) && /ablation up/.test(hd[3]) && +rws[1][3] > 0 && Math.abs(parseFloat(rws[1][4]) - (smb[2025] - q25)) < 0.02, [hd, rws]);
// Mass budget: the gate's upstream area and its whole basin, every variable
await p.$eval('#mbSec', e => { e.open = true; });
const tick = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (b && !b.checked) b.click(); }, sel);  // the table is rebuilt after each tick
for (const v of ['discharge', 'smb', 'ablation', 'balance', 'icesat']) await tick(`#mbVars input[data-v="${v}"]`);
for (const k of ['g1', 'w1']) await tick(`#mbAreas input[data-key="${k}"]`);
await p.click('#mbShow');
await p.waitForFunction(() => { const s = window.grimpViewer.mb().series; return ['discharge', 'smb', 'ablation', 'balance'].every(v => s.some(x => x.key === 'g1' && x.v === v)) && s.find(x => x.key === 'g1' && x.v === 'icesat')?.pts.length === 91; }, { timeout: 300000 });
const mbs = (await p.evaluate(() => window.grimpViewer.mb())).series, gs = v => mbs.find(x => x.key === 'g1' && x.v === v);
const ws = mbs.find(x => x.key === 'w1' && x.v === 'smb'), y25 = ws?.pts.find(p => p[0] === 2025.5)?.[1];
check('Mass budget, gate 1: discharge and balance at both dates, SMB 2025 as in the table, ICESat-2 every epoch',
  gs('discharge').pts.length === 2 && gs('balance').pts.length === 2 && Math.abs(gs('smb').pts.find(p => p[0] === 2025.5)[1] - smb[2025]) < 1e-6 && gs('icesat').pts.length === 91, [gs('icesat').pts.length]);
check('whole basin of gate 1: the Jakobshavn basin total', Math.abs(y25 - jb.total[mar.years.indexOf(2025)]) < 1e-6, [y25]);
check('the plot floats outside the panel', await p.evaluate(() => !document.getElementById('panel').contains(document.getElementById('mbPlot')) && !document.getElementById('mbPlot').hidden));
fs.mkdirSync(new URL('./out/fluxGate/', import.meta.url).pathname, { recursive: true });
fs.writeFileSync(new URL('./out/fluxGate/gate.json', import.meta.url).pathname, JSON.stringify(g));
await finish(browser);
