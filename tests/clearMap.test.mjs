// Clear map (Greenland annual): with a time-series point, a profile line, a measured line, a digitized point and
// Jakobshavn's basin picked (its default gate), Clear map asks first because of the digitized shape; cancelled it keeps
// everything, accepted it clears every point, line, gate and picked basin.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, hidden, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 120) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
await zoomTo(p, await toMap(p, -49.4, 69.15), 80e3);
const click = async (ll, n = 1) => { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1], { clickCount: n }); await sleep(300); };
const line = async (a, b) => { await click(a); await click(b); await click(b, 2); await sleep(500); };
// a time-series point
await p.$eval('#tsSec', e => { e.open = true; }); await p.$eval('#tsAdd', e => e.click());
await click([-49.6, 69.17]); await p.$eval('#tsAdd', e => e.click());
// a profile line
await p.$eval('#pfSec', e => { e.open = true; }); await p.click('#pfDraw');
await line([-49.9, 69.1], [-49.3, 69.2]);
// a measured line
await p.$eval('#msSec', e => { e.open = true; }); await p.click('#msDist');
await line([-49.9, 69.25], [-49.3, 69.3]);
// a digitized point
await p.$eval('#dgSec', e => { e.open = true; }); await p.click('#dgPoint');
await click([-49.2, 69.05]); await p.click('#dgPoint');
// Jakobshavn's basin and its default gate
await p.$eval('#mbSec', e => { e.open = true; }); await until(() => window.grimpViewer.mb().loaded);
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500); await click([-48.5, 69.2]); await p.click('#mbPickBtn');
await until(() => window.grimpViewer.gates().length > 0, 30);
const state = () => p.evaluate(() => { const v = window.grimpViewer; return { ts: v.ts().tsPoints.length, pf: v.pf().pfLines.length, ms: v.ms().length, dg: v.dg().length, gates: v.gates().length, picked: v.mb().picked.length }; });
const s0 = await state();
check('set up: a point, a profile line, a measured line, a digitized point, a picked basin and its gate', s0.ts === 1 && s0.pf === 1 && s0.ms === 1 && s0.dg === 1 && s0.gates >= 1 && s0.picked === 1, s0);
await shot(p, 'clearMapBefore');
// cancelled: nothing cleared
let msg = '';
p.once('dialog', d => { msg = d.message(); d.dismiss(); });
await p.click('#clearMap'); await sleep(500);
check('asks first, naming the digitized shape', /also deletes 1 digitized shape\./.test(msg), msg);
check('cancelled: everything kept', JSON.stringify(await state()) === JSON.stringify(s0), await state());
// accepted: all cleared
p.once('dialog', d => d.accept());
await p.click('#clearMap'); await sleep(1500);
const s1 = await state();
check('accepted: every point, line, gate and picked basin cleared', Object.values(s1).every(v => v === 0), s1);
check('their Clear buttons hidden', (await Promise.all(['tsClear', 'pfClear', 'msClear', 'dgClear', 'mbClear'].map(id => hidden(p, id)))).every(Boolean));
// nothing left: Reset asks nothing
let asked = false;
p.once('dialog', d => { asked = true; d.dismiss(); });
await p.click('#clearMap'); await sleep(500);
check('with no digitized shapes Clear map does not ask', !asked);
p.removeAllListeners('dialog');
await p.evaluate(() => document.getElementById('panel').scrollTo(0, 0)); await shot(p, 'clearMap');
await finish(browser);
