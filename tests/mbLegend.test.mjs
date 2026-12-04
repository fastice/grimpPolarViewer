// The Mass budget legend (Jakobshavn, Greenland annual, picked, then two gates, MAR and RACMO): a gate drawn in a picked
// basin unticks the whole basin; a basin with its gates gets a row per
// area under its name, the variables as column headings; no legend entry runs under the plot's buttons (pop out, close,
// hide), wide or narrow; gates and profile lines do not take each other's clicks.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const draw = async lls => {
  await p.click('#mbDrawBtn'); await sleep(300);
  for (const ll of lls) { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(350); }
  const end = await toPixel(p, await toMap(p, ...lls[lls.length - 1])); await p.mouse.click(end[0], end[1]); await sleep(500);
};
await zoomTo(p, await toMap(p, -49.2, 69.18), 60e3);
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
// Jakobshavn picked, then a gate drawn in it: the gate is ticked, the whole basin no longer is
await p.click('#mbPickBtn');
await until(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')));
await sleep(500);
const at = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(at[0], at[1]); await sleep(800);
await p.click('#mbPickBtn');
const bk = `b${(await p.evaluate(() => window.grimpViewer.mb().picked))[0]}`;
// the basin's default gate (gate 1) is deleted: this test draws its own gates (2 and 3)
await until(() => document.querySelector('#mbAreas input[data-key="g1"]'));
await p.$$eval('#mbAreas tr', r => r.find(t => t.querySelector('input')?.dataset.key === 'g1').querySelector('td:last-child button:last-child').click());
await sleep(500);
const onBefore = (await p.evaluate(() => window.grimpViewer.mb().on)).includes(bk);
await draw([[-49.55, 68.95466], [-49.55, 69.44389]]);
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region);
const on = await p.evaluate(() => window.grimpViewer.mb().on);
check('a gate drawn in a picked basin: the gate ticked, the whole basin unticked', onBefore && !on.includes(bk) && on.includes('g2'), { bk, onBefore, on });
check('the basin is still hatched on the map while its gate is ticked', (await p.evaluate(() => window.grimpViewer.mb().hatched)).length === 1);
await draw([[-48.8, 68.98], [-48.8, 69.40]]);
await until(() => window.grimpViewer.gates()[1]?.flux.length === 11 && window.grimpViewer.gates()[1]?.region);
const tick = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (b && !b.checked) b.click(); }, sel);
for (const v of ['discharge', 'smb', 'balance']) await tick(`#mbVars input[data-v="${v}"]`);
await tick('#mbModel_racmo');
for (const k of [bk, 'g2', 'g3']) await tick(`#mbAreas input[data-key="${k}"]`);
await p.click('#mbShow');
await until(() => { const s = window.grimpViewer.mb().series; return ['g2', 'g3'].every(k => s.some(x => x.key === k && x.v === 'smb:racmo') && s.some(x => x.key === k && x.v === 'balance:racmo')); });
await sleep(1000);

const layout = () => p.evaluate(() => {
  const c = document.getElementById('mbCanvas').getBoundingClientRect();
  const btns = [...document.querySelectorAll('#mbPlot .tspop, #mbPlot .tskill, #mbPlot .tsclose')].map(b => b.getBoundingClientRect()).map(b => ({ x: b.left - c.left, y: b.top - c.top, w: b.width, h: b.height }));
  return { hits: window.grimpViewer.mb().legend, btns, w: c.width };
});
const clear = ({ hits, btns }) => hits.filter(h => btns.some(b => h.x < b.x + b.w && h.x + h.w > b.x && h.y < b.y + b.h && h.y + h.h > b.y));
(await import('fs')).mkdirSync(new URL('./out/mbLegend/', import.meta.url).pathname, { recursive: true });

let L = await layout();
const vOf = h => h.id.split('|')[1], rows = [...new Set(L.hits.map(h => h.y))];
const colsAlign = [...new Set(L.hits.map(vOf))].every(v => new Set(L.hits.filter(h => vOf(h) === v).map(h => h.x)).size === 1);
check('a table: a row per area (basin, gate 2, gate 3), each variable in one column', rows.length === 3 && colsAlign, { rows, hits: L.hits.map(h => [h.id, h.x, h.y]) });
check('no legend entry under the plot\'s buttons', clear(L).length === 0, clear(L));
await p.screenshot({ path: new URL('./out/mbLegend/wide.png', import.meta.url).pathname, clip: await p.$eval('#mbPlot', e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }) });

// narrow: the entries wrap, and still clear the buttons (a single-area pane's legend starts level with them)
await p.evaluate(() => { const e = document.getElementById('mbPlot'); e.style.width = '430px'; });
await sleep(800);
L = await layout();
check('narrow: no legend entry under the buttons', clear(L).length === 0, clear(L));
await p.screenshot({ path: new URL('./out/mbLegend/narrow.png', import.meta.url).pathname, clip: await p.$eval('#mbPlot', e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }) });
for (const k of [bk, 'g2', 'g3']) await p.evaluate(k => document.querySelector(`#mbAreas input[data-key="${k}"]`).click(), k);
await tick('#mbAreas input[data-key="all"]');
await sleep(1000);
L = await layout();
check('narrow, one area: its legend line clears the buttons', L.hits.length > 0 && clear(L).length === 0, clear(L));
await p.screenshot({ path: new URL('./out/mbLegend/narrowOne.png', import.meta.url).pathname, clip: await p.$eval('#mbPlot', e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }) });

// gates and profile lines keep out of each other: starting a profile line ends a gate being drawn, and while a gate is
// drawn a drag on a profile line's end does not move it
await p.click('#mbHide'); await p.evaluate(() => { document.getElementById('pfSec').open = true; }); await sleep(300);
await p.click('#mbDrawBtn'); await sleep(300);
await p.click('#pfDraw'); await sleep(300);
check('starting a profile line ends the gate drawing', !(await p.evaluate(() => window.grimpViewer.mb().drawing)));
const A = await toPixel(p, await toMap(p, -49.4, 69.12)), B = await toPixel(p, await toMap(p, -49.0, 69.24));
await p.mouse.click(A[0], A[1]); await sleep(400); await p.mouse.click(B[0], B[1]); await sleep(1500);
const line0 = await p.evaluate(() => window.grimpViewer.pf().pfLine);
const dragEnd = async () => {  // from the line's end where it is now (a drag while a gate is drawn pans the map)
  const a = await toPixel(p, line0[0]);
  await p.mouse.move(a[0], a[1]); await sleep(200); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(a[0] + 5 * k, a[1] + 4 * k); await sleep(40); } await p.mouse.up();
};
await p.click('#mbDrawBtn'); await sleep(300);
await dragEnd(); await sleep(800);
const line1 = await p.evaluate(() => window.grimpViewer.pf().pfLine);
check('while a gate is drawn, dragging a profile end leaves the profile', line0 && JSON.stringify(line0) === JSON.stringify(line1) && (await p.evaluate(() => window.grimpViewer.gates().length)) === 2, { line0, line1 });
await p.click('#mbDrawBtn'); await sleep(300);
await dragEnd(); await sleep(1500);
check('with no gate being drawn the same drag moves it', JSON.stringify(await p.evaluate(() => window.grimpViewer.pf().pfLine)) !== JSON.stringify(line0));
await finish(browser);
