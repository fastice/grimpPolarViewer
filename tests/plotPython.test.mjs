// Python export (Jakobshavn, Greenland annual; needs python3 with numpy and matplotlib, and jupyter for the
// notebook): a time-series point and a profile line with two dates and the elevation, Plot style at
// 89 x 60 mm, 300 dpi; the time-series plot saved as a .py script runs and makes a 1051 x 709 px PNG (within a
// pixel) with the point's values and the viewer's y range; the profile saved as a notebook (.ipynb, nbformat
// 4.5, cells from "# %%") runs in Jupyter and plots both dates, with the elevation on a right axis and the
// legend where it was dragged to in the viewer.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, finish } from './lib.mjs';
import { execFileSync } from 'child_process';
import fs from 'fs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const out = new URL('./out/plotPython/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
const saved = async (id, end) => {
  for (const f of fs.readdirSync(out)) fs.unlinkSync(out + f);
  await p.$eval('#' + id, e => e.click());
  for (let i = 0; i < 40; i++) { await sleep(250); const f = fs.readdirSync(out).find(f => f.endsWith(end)); if (f && fs.statSync(out + f).size) { await sleep(200); return f; } }
  return null;
};
const setStyle = v => p.evaluate(v => { for (const [id, x] of Object.entries(v)) { const e = document.getElementById(id);
  if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(['checkbox', 'select-one'].includes(e.type) ? 'change' : 'input')); } }, v);
const py = (code, args = []) => execFileSync('python3', ['-c', code, ...args], { cwd: out, env: { ...process.env, MPLBACKEND: 'Agg' }, encoding: 'utf8', timeout: 120000 });

await zoomTo(p, await toMap(p, -49.4, 69.15), 50e3);
await p.evaluate(() => { document.getElementById('tsSec').open = true; document.getElementById('pfSec').open = true; });
await p.$eval('#tsAdd', e => e.click());
let px = await toPixel(p, await toMap(p, -49.3, 69.17)); await p.mouse.click(px[0], px[1]); await sleep(300);
await p.$eval('#tsAdd', e => e.click());
await p.waitForFunction(() => /dates in/.test(document.getElementById('tsNote').textContent), { timeout: 240000 });
await p.click('#pfDraw');
for (const ll of [[-49.95, 69.10], [-49.0, 69.08]]) { px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(400); }
await p.waitForFunction(() => { const q = window.grimpViewer.pf(); return q.pfCurves.length === 1 && q.pfCurves.every(c => c.v); }, { timeout: 180000 });
await p.evaluate(() => { const t = document.querySelectorAll('#tticks .tick'); t[t.length - 4].click(); });
await p.waitForFunction(() => { const q = window.grimpViewer.pf(); return q.pfCurves.length === 2 && q.pfCurves.every(c => c.v); }, { timeout: 180000 });
await p.click('#pfElevOn');
await p.waitForFunction(() => window.grimpViewer.pf().pfElev?.n > 0, { timeout: 120000 });
await setStyle({ psTsW: '89', psTsH: '60', psPfW: '89', psPfH: '60', psUnit: 'mm', psDpi: '300', psPy: 'py', psTsTitle: 'Jakobshavn speed' });

// the time-series plot as a script
let f = await saved('tsPy', '.py');
check('time series saved as a .py script', f === 'nsidc-0725-v6_vv_points.py', f);
const tsOut = py(`import runpy, matplotlib.pyplot as plt
g = runpy.run_path('${f}')
ax = g['fig'].axes[0]
print(len(g['DATA']['series']), sum(len(s['v']) for s in g['DATA']['series']), ax.get_title(loc='left'), [float(y) for y in ax.get_ylim()], g['DATA']['ylim'])
from matplotlib.image import imread
print(imread('nsidc-0725-v6_vv_points.png').shape)`);
const [l1, l2] = tsOut.trim().split('\n');
check('the script runs: 1 point, its values, the typed title, the viewer\'s y range', /^1 (\d+) Jakobshavn speed /.test(l1) && +/^1 (\d+)/.exec(l1)[1] > 5
  && JSON.stringify(JSON.parse(l1.replace(/^.*speed /, '').split('] ')[0] + ']')) === JSON.stringify(JSON.parse(l1.split('] ')[1])), l1);
const [h, w] = /\((\d+), (\d+)/.exec(l2).slice(1).map(Number);
check('the script\'s PNG: 89 x 60 mm at 300 dpi', Math.abs(w - 1051) <= 1 && Math.abs(h - 709) <= 1, l2);
check('and a PDF', fs.existsSync(out + 'nsidc-0725-v6_vv_points.pdf'));

// the profile as a notebook, run in Jupyter, with its legend dragged to the bottom left
const lh = await p.evaluate(() => { const h = window.grimpViewer.pf().pfLegendHits.find(h => h.toggle), r = document.getElementById('pfCanvas').getBoundingClientRect();
  return { x: r.left + h.x + h.w / 2, y: r.top + h.y + h.h / 2, l: r.left, b: r.bottom }; });
await p.mouse.move(lh.x, lh.y); await p.mouse.down(); await p.mouse.move(lh.l + 5, lh.b - 5, { steps: 12 }); await p.mouse.up(); await sleep(400);
await setStyle({ psPy: 'ipynb' });
f = await saved('pfPy', '.ipynb');
const nb = JSON.parse(fs.readFileSync(out + f, 'utf8'));
check('profile saved as a notebook: nbformat 4.5, markdown title then code cells, source as lines', f === 'nsidc-0725-v6_vv_profile.ipynb' && nb.nbformat === 4 && nb.nbformat_minor === 5
  && nb.cells[0].cell_type === 'markdown' && /^# Profile A to B/.test(nb.cells[0].source[0]) && nb.cells.slice(1).every(c => c.cell_type === 'code' && c.id && c.source.every((l, i, a) => i === a.length - 1 || l.endsWith('\n'))), nb.cells.map(c => c.cell_type));
execFileSync('jupyter', ['nbconvert', '--to', 'notebook', '--execute', '--output', 'ran.ipynb', f], { cwd: out, env: { ...process.env, MPLBACKEND: 'Agg' }, stdio: 'pipe', timeout: 180000 });
check('the notebook runs in Jupyter and makes the PNG and PDF', fs.existsSync(out + 'nsidc-0725-v6_vv_profile.png') && fs.existsSync(out + 'nsidc-0725-v6_vv_profile.pdf'));
const code = nb.cells.filter(c => c.cell_type === 'code').map(c => c.source.join('')).join('\n');
fs.writeFileSync(out + 'nb.py', code);
const pfOut = py(`import runpy
g = runpy.run_path('nb.py')
ax = g['fig'].axes
print(len(g['DATA']['lines'][0]['curves']), len(ax[0].lines), len(ax), ax[1].get_ylabel() if len(ax) > 1 else '')
b = ax[0].get_legend().get_window_extent().transformed(ax[0].transAxes.inverted())
print(round(b.x0, 2), round(b.y0, 2))`);
const [pf1, pf2] = pfOut.trim().split('\n');
check('both dates plotted, the elevation on a right axis', pf1 === '2 2 2 El. (m)', pf1);
check('the legend at the bottom left, where it was dragged in the viewer', pf2.split(' ').every(v => Math.abs(+v) < 0.03), pf2);
await finish(browser);
