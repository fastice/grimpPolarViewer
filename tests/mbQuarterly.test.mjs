// Helheim's default gate on the quarterly collection (NSIDC-0727; CAT= another, e.g. monthly NSIDC-0731): dates whose velocity covers under 80% of the gate's
// cross-section are left out (no point), not filled across, and the note says how many; the mass balance takes the
// SMB interpolated between the years' middles, so SMB - balance (the SMB used) has no step at Jan 1.
import { openViewer, kopah, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const cat = process.env.CAT || 'nsidc-0727/v06/nsidc-0727.parquet';  // CAT=nsidc-0731/v06/nsidc-0731.parquet: monthly
const { browser, page: p } = await openViewer(kopah + cat);
await zoomTo(p, await toMap(p, -39.0, 67.7), 150e3);  // inside Helheim's basin
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const px = await toPixel(p, await toMap(p, -39.0, 67.7)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
await until(() => { const g = window.grimpViewer.gates()[0]; return g?.region && g.flux.length > 0 && !/discharge for \d+ of/.test(document.querySelector('#mbNote').textContent); }, 900);
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'g1' && s.v === 'balance'), 300);
const g = (await p.evaluate(() => window.grimpViewer.gates()))[0];
const note = await p.$eval('#mbNote', e => e.textContent);
const left = +(note.match(/(\d+) dates? left out/)?.[1] ?? 0), n = +(note.match(/\((\d+) dates/)?.[1] ?? 0);
check(`Helheim's default gate (${cat.split('/')[0]}): every date kept has velocity over at least 80% of its cross-section; the rest left out and counted`,
  g.idx === 62 && g.flux.every(r => r.cover >= 0.8) && g.flux.length + left === n, { idx: g.idx, kept: g.flux.length, left, n, minCover: Math.min(...g.flux.map(r => r.cover)) });
const ser = await p.evaluate(() => window.grimpViewer.mb().series);
const D = new Map(ser.find(s => s.key === 'g1' && s.v === 'discharge').pts.map(q => [q[0].toFixed(4), q[1]]));
const used = ser.find(s => s.key === 'g1' && s.v === 'balance').pts.map(([t, b]) => [t, b + D.get(t.toFixed(4))]).sort((a, b) => a[0] - b[0]);
// the SMB used changes linearly between the years' middles: across Jan 1 its slope is that of the year about it
const jumps = used.slice(1).map((q, i) => Math.abs(q[1] - used[i][1]) / (q[0] - used[i][0]));
check('the balance\'s SMB is smooth through the year (no step at Jan 1): its rate of change stays that of year-to-year SMB',
  Math.max(...jumps) < 20, { maxRate: Math.max(...jumps), first: used.slice(0, 6) });
await p.click('#mbShow'); await sleep(2000);
await shot(p, 'mbQuarterly');
await finish(browser);
