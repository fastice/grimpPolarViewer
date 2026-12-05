// Precomputed discharge (Greenland annual): all of Greenland, a region and a picked basin get discharge and mass balance
// from discharge-basinTotals.json (tools/makeDischargeTotals.py), marked precomputed (in the plot's legend, italics in
// the table, the note); all of Greenland's balance is the sum of the basins' SMB less the discharge; a basin's default
// gate is still computed here.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const T = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/discharge/discharge-basinTotals.json')).json();
const M = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json')).json();
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'all' && s.v === 'discharge'), 120);
const ser = await p.evaluate(() => window.grimpViewer.mb().series);
const d = ser.find(s => s.key === 'all' && s.v === 'discharge'), b = ser.find(s => s.key === 'all' && s.v === 'balance');
// the SMB at the mosaic's middle (2025.415): linear between the middles of 2024 and 2025
const sumY = y => M.basins.reduce((t, x) => t + x.total[M.years.indexOf(y)], 0), t25 = d?.pts[10][0], sum25 = sumY(2024) + (sumY(2025) - sumY(2024)) * (t25 - 2024.5), y25 = M.years.indexOf(2025);
check('all of Greenland: the precomputed discharge (11 annual mosaics, 2024-25 as in the file)',
  d?.pts.length === 11 && Math.abs(d.pts[10][1] - T.all[10]) < 1e-6, d?.pts.slice(-2));
const all25 = M.all[M.years.indexOf(2024)] + (M.all[y25] - M.all[M.years.indexOf(2024)]) * (t25 - 2024.5);
check('its balance: MAR\'s whole SMB, ice caps included (interpolated to the mosaic\'s middle), less the discharge',
  b && Math.abs(b.pts.find(q => Math.floor(q[0]) === 2025)[1] - (all25 - T.all[10])) < 0.01, { b: b?.pts.slice(-1), want: all25 - T.all[10] });
await p.evaluate(() => { const x = document.querySelector('#mbTable input[data-key="sheet"]'); if (x && !x.checked) x.click(); });
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'sheet' && s.v === 'balance'), 60);
const bs = (await p.evaluate(() => window.grimpViewer.mb().series)).find(s => s.key === 'sheet' && s.v === 'balance');
check('the ice sheet row (no ice caps): the sum of the basins\' MAR SMB less the same discharge',
  bs && Math.abs(bs.pts.find(q => Math.floor(q[0]) === 2025)[1] - (sum25 - T.all[10])) < 0.01, { bs: bs?.pts.slice(-1), want: sum25 - T.all[10] });
await p.evaluate(() => document.querySelector('#mbTable input[data-key="sheet"]').click()); await sleep(500);  // untick it again
await p.click('#mbShow'); await sleep(1500);
await p.click('#mbVars input[data-v="smb"]'); await sleep(800);  // the table's column: the balance
const note = await p.$eval('#mbNote', e => e.textContent);
const italic = await p.$$eval('#mbAreas tr', r => r.map(t => [t.querySelector('input')?.dataset.key, t.cells[2].style.fontStyle]));
check('marked precomputed: the note, italics in the table (the balance column)', /are precomputed/.test(note) && italic.find(x => x[0] === 'all')[1] === 'italic', { note: note.slice(0, 200), italic: italic.slice(0, 3) });
// a picked basin: precomputed for the basin row, its default gate computed here
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11, 300);
await p.evaluate(() => { if (!window.grimpViewer.mb().on.includes('b215')) document.querySelector('#mbAreas input[data-key="b215"]').click(); });
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'b215' && s.v === 'discharge'), 60);
const s2 = await p.evaluate(() => window.grimpViewer.mb().series);
const bd = s2.find(s => s.key === 'b215' && s.v === 'discharge'), g = (await p.evaluate(() => window.grimpViewer.gates()))[0];
check('Jakobshavn picked: its row has the precomputed discharge, its default gate the one computed here (within 1%)',
  bd && Math.abs(bd.pts[10][1] - T.basins[215].discharge[10]) < 1e-6 && Math.abs(g.flux.find(r => /Dec24/.test(r.id)).q / T.basins[215].discharge[10] - 1) < 0.01,
  { pre: bd?.pts[10][1], live: g?.flux.find(r => /Dec24/.test(r.id)).q });
await shot(p, 'mbPrecomputed');
await finish(browser);
