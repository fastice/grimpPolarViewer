// Mass balance with the mean SMB (Greenland annual): ticking "Mass balance with the mean SMB of 1979-2008" takes every
// balance against that period's mean SMB instead of the SMB at the discharge date, for the precomputed rows (all of
// Greenland: MAR's whole SMB) and for a gate (Jakobshavn's default gate, its upstream SMB summed here); the note says so.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const T = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/discharge/discharge-basinTotals.json')).json();
const M = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json')).json();
const mean = (get, a, b) => { let s = 0; for (let y = a; y <= b; y++) s += get(y); return s / (b - a + 1); };
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'all' && s.v === 'balance'), 120);
await p.click('#mbSmbMean');
const want = mean(y => M.all[M.years.indexOf(y)], 1979, 2008);
await until(() => { const b = window.grimpViewer.mb().series.find(s => s.key === 'all' && s.v === 'balance'); return b && b.pts.length > 1; }, 60);
await sleep(1000);
const b = (await p.evaluate(() => window.grimpViewer.mb().series)).find(s => s.key === 'all' && s.v === 'balance');
check('all of Greenland: every balance is the 1979-2008 mean of MAR\'s whole SMB less that year\'s discharge',
  b?.pts.length === 11 && b.pts.every((q, i) => Math.abs(q[1] - (want - T.all[i])) < 0.01), { got: b?.pts.slice(-2), want: [want - T.all[9], want - T.all[10]] });
const note = await p.$eval('#mbNote', e => e.textContent);
check('the note says the balance uses the mean SMB', /mean SMB of 1979-2008/.test(note), note.slice(0, 300));
// Jakobshavn's default gate: its upstream SMB summed over 1979-2008 too, the balance against their mean
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
await until(() => { const g = window.grimpViewer.gates()[0]; return g?.flux.length === 11 && g.smb.some(([y]) => y === 1979) && g.smb.some(([y]) => y === 2008); }, 600);
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'g1' && s.v === 'balance'), 60);
const g = (await p.evaluate(() => window.grimpViewer.gates()))[0], S = new Map(g.smb);
const gb = (await p.evaluate(() => window.grimpViewer.mb().series)).find(s => s.key === 'g1' && s.v === 'balance');
const gm = mean(y => S.get(y), 1979, 2008), q = g.flux.find(r => /Dec24/.test(r.id)).q;
check('Jakobshavn\'s gate: its balance is the mean of its upstream SMB over 1979-2008 less its discharge',
  gb && Math.abs(gb.pts[gb.pts.length - 1][1] - (gm - q)) < 0.01, { got: gb?.pts.slice(-1), want: gm - q });
// unticked: back to the SMB at the discharge date
await p.click('#mbSmbMean'); await sleep(2000);
const b2 = (await p.evaluate(() => window.grimpViewer.mb().series)).find(s => s.key === 'all' && s.v === 'balance');
check('unticked: all of Greenland\'s balance is no longer the mean SMB\'s', b2 && Math.abs(b2.pts[10][1] - (want - T.all[10])) > 1, b2?.pts.slice(-1));
await shot(p, 'mbSmbMean');
await finish(browser);
