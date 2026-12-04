// Mass budget (Greenland annual velocity on the map): the section lists all of Greenland and the seven regions, and
// its plot floats outside the panel. All of Greenland's MAR SMB is the totals file's; ticking region CE outlines its
// basins on the map in its color and plots its SMB; a basin picked on the map (Jakobshavn) is named in the list and
// readout and plots its SMB and ablation; ICESat-2 adds the volume change on the right axis (the ATL15 totals).
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, shot, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const get = async u => (await fetch(u)).json();
const mar = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json');
const is2 = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-basinTotals.json');
const mb = () => p.evaluate(() => window.grimpViewer.mb());
const series = async (key, v) => (await mb()).series.find(s => s.key === key && s.v === v);
const same = (pts, vals, x) => pts.length === vals.length && pts.every((q, i) => q[0] === x[i] && Math.abs(q[1] - vals[i]) < 1e-9);
await p.waitForFunction(() => window.grimpViewer.mb().loaded, { timeout: 60000 });
check('section shown in Greenland, with all of Greenland and 7 regions; columns for the year and the mean', /^SMB\n\d{4}$/.test(await p.$eval('#mbColYear', e => e.textContent)) && /^mean\n\d{4}/.test(await p.$eval('#mbColMean', e => e.textContent)) && !(await p.$eval('#mbSec', e => e.hidden))
  && (await p.$$eval('#mbAreas input', b => b.map(x => x.dataset.key))).join() === 'all,CE,CW,NE,NO,NW,SE,SW');
await p.$eval('#mbSec', e => { e.open = true; });
await p.click('#mbShow');
check('the plot floats outside the panel', await p.evaluate(() => !document.getElementById('panel').contains(document.getElementById('mbPlot')) && !document.getElementById('mbPlot').hidden));
let s = await series('all', 'smb');
check('all of Greenland: MAR SMB, every year, the totals file\'s values', s && same(s.pts, mar.all, mar.years.map(y => y + 0.5)), s?.pts.length);
check('no discharge or mass balance without a gate', !(await mb()).series.some(x => x.v === 'discharge' || x.v === 'balance'));

// region CE: outlined in its color, plotted
await p.evaluate(() => document.querySelector('#mbAreas input[data-key="CE"]').click());
await p.waitForFunction(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getZIndex() === 4 && l.getSource()?.getFeatures?.().length > 10), { timeout: 60000 }).catch(() => {});
s = await series('CE', 'smb');
const nCE = mar.basins.filter(b => b.region === 'CE').length;
const outlined = await p.evaluate(() => window.grimpViewer.map.getLayers().getArray().filter(l => l.getZIndex() === 4).reduce((n, l) => n + (l.getSource()?.getFeatures?.().length || 0), 0));
check('region CE: its SMB plotted, its basins outlined on the map', s && same(s.pts, mar.regions.CE, mar.years.map(y => y + 0.5)) && outlined >= nCE * 0.9, { outlined, nCE });

// pick Jakobshavn
await zoomTo(p, await toMap(p, -48.5, 69.2), 150e3);
await p.click('#mbHide'); await sleep(300);  // the plot floats over the map, where the clicks go (two panes: taller)
await p.click('#mbPickBtn');
await p.waitForFunction(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')), { timeout: 60000 });
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn'); await p.click('#mbShow');
const k = (await mb()).picked[0], jak = mar.basins[k];
const swatch = await p.$$eval('#mbAreas input', (b, key) => b.find(x => x.dataset.key === key).closest('tr').querySelector('.btKey').style.background, `b${k}`);
const hex = c => '#' + c.match(/\d+/g).slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('');
check('the picked basin is hatched on the map, in its color', (await mb()).hatched.length === 1 && (await mb()).hatched[0] === hex(swatch), [(await mb()).hatched, swatch]);
await p.mouse.move(5, 5); await sleep(300); await shot(p, 'mbHatch');
await p.evaluate(() => { for (const b of document.querySelectorAll('#mbVars input')) if (b.dataset.v === 'ablation' && !b.checked) b.click(); });
await sleep(500);
s = await series(`b${k}`, 'smb');
const a = await series(`b${k}`, 'ablation');
check('picked basin: Jakobshavn in the list, its SMB and ablation', /JAKOBSHAVN/.test(jak.name) && (await p.$$eval('#mbAreas span', x => x.map(e => e.textContent))).some(t => /JAKOBSHAVN/.test(t))
  && same(s.pts, jak.total, mar.years.map(y => y + 0.5)) && same(a.pts, jak.ablation, mar.years.map(y => y + 0.5)));
await p.mouse.move(px[0] + 1, px[1]); await p.mouse.move(px[0], px[1]); await sleep(1500);
check('the readout names the basin and its true area', /JAKOBSHAVN ISBRAE \(CW\)/.test(await text(p, 'roText')) && /km2/.test(await text(p, 'roText')));

// ICESat-2 on the right axis
await p.evaluate(() => { for (const b of document.querySelectorAll('#mbVars input')) if (b.dataset.v === 'icesat' && !b.checked) b.click(); });
await sleep(500);
s = await series('all', 'icesat');
check('ICESat-2: all of Greenland volume change, every epoch, the ATL15 totals', s && s.pts.length === is2.times.length && s.pts.every((q, i) => Math.abs(q[1] - is2.all[i]) < 1e-9), s?.pts.length);
// trends: the all-of-Greenland SMB rate over the plotted years (every year: no discharge) equals an ordinary least-squares fit
await p.evaluate(() => { const b = document.getElementById('mbTrend'); if (!b.checked) b.click(); });
await sleep(500);
const tr = (await mb()).trends.find(x => x.id === 'all|smb');
// (the plot spans the time-bar range, the annual collection's Dec 2014 - Nov 2025, so the fit is over 2015-2025)
const yi = mar.years.map((y, i) => [y + 0.5, mar.all[i]]).filter(([x]) => x > 2014.6 && x < 2026.3), xs0 = yi.map(q => q[0]), ys0 = yi.map(q => q[1]);
const mx = xs0.reduce((a, b) => a + b) / xs0.length, my = ys0.reduce((a, b) => a + b) / ys0.length;
const ols = xs0.reduce((a, x, i) => a + (x - mx) * (ys0[i] - my), 0) / xs0.reduce((a, x) => a + (x - mx) ** 2, 0);
check('Trends: all of Greenland SMB rate = the least-squares slope over the time-bar range (2015-2025), with its error', tr && xs0.length === 11 && Math.abs(tr.rate - ols) < 1e-2 * Math.abs(ols) + 1e-6 && tr.se > 0, [tr, ols]);
// means: the all-of-Greenland SMB mean over the same years, in the legend beside the trend
await p.evaluate(() => document.getElementById('mbMean').click()); await sleep(500);
const mn = (await mb()).means.find(x => x.id === 'all|smb');
check('Means: all of Greenland SMB mean over the plotted years (2015-2025)', mn && mn.n === 11 && Math.abs(mn.mean - my) < 1e-9, [mn, my]);
await shot(p, 'mbMeans');
await p.evaluate(() => { document.getElementById('mbMean').click(); document.getElementById('mbTrend').click(); });

// ICESat-2 as a rate over 12 months: (V(t + 0.5) - V(t - 0.5)) / 1 yr, V interpolated between epochs
await p.select('#mbIs2Mode', 'v12'); await sleep(500);
s = await series('all', 'icesat');
const xs = is2.times.map(t => { const d = new Date(t), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); });
const at = t => { const k = xs.findIndex(x => x >= t); return xs[k] === t ? is2.all[k] : is2.all[k - 1] + (is2.all[k] - is2.all[k - 1]) * (t - xs[k - 1]) / (xs[k] - xs[k - 1]); };
const mid = s?.pts[Math.floor(s.pts.length / 2)], want = mid && at(mid[0] + 0.5) - at(mid[0] - 0.5);
check('ICESat-2 rate over 12 months: centered differences, epochs within 6 months of the ends dropped', s && s.pts.length < is2.times.length && s.pts.length >= is2.times.length - 14
  && Math.abs(mid[1] - want) < 1e-9 && s.pts[0][0] >= xs[0] + 0.5 - 1e-9, { n: s?.pts.length, mid, want });

// ICESat-2 mass (firn-air corrected, tools/makeAtl15Mass.py): the totals file's dM with its sigma, on the right axis; its
// 12-month rate on the left axis (Gt/yr, with the fluxes)
const mass = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-massTotals.json');
await p.waitForFunction(() => ![...document.querySelectorAll('#mbIs2Mode option')].find(o => o.value === 'm0').disabled, { timeout: 30000 });
await p.select('#mbIs2Mode', 'm0'); await sleep(500);
s = await series('all', 'icesat');
check('ICESat-2 mass: all of Greenland dM and sigma, every epoch, the mass totals, right axis', s && s.right && s.pts.length === mass.times.length
  && s.pts.every((q, i) => q[0] === mass.times[i] && Math.abs(q[1] - mass.all.dM[i]) < 1e-9 && q[2] === mass.all.sigma[i]), s?.pts.length);
await p.select('#mbIs2Mode', 'm12'); await sleep(500);
s = await series('all', 'icesat');
check('ICESat-2 mass rate over 12 months: on the left axis', s && !s.right && s.pts.length < mass.times.length, s?.pts.length);

// both SMB models: RACMO2.3p2's SMB beside MAR's, all of Greenland, the RACMO totals file's values
const racmo = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb/racmo-smb-basinTotals.json');
await p.evaluate(() => document.getElementById('mbModel_racmo').click());
await p.waitForFunction(() => window.grimpViewer.mb().series.some(s => s.key === 'all' && s.v === 'smb:racmo'), { timeout: 60000 });
const rs = await series('all', 'smb:racmo'), ms = await series('all', 'smb');
check('the RACMO box names Greenland\'s RACMO2.3p2', await p.$eval('#mbRacmoName', e => e.textContent) === 'RACMO2.3p2');
check('both models: RACMO SMB (its totals) beside MAR\'s', rs && ms && same(rs.pts, racmo.all, racmo.years.map(y => y + 0.5)) && same(ms.pts, mar.all, mar.years.map(y => y + 0.5)), [rs?.pts.length, ms?.pts.length]);
await p.evaluate(() => document.getElementById('mbModel_mar').click()); await sleep(1500);
check('RACMO alone: no MAR curves', !(await mb()).series.some(s => s.v === 'smb') && !!(await series('all', 'smb:racmo')));
await p.evaluate(() => document.getElementById('mbModel_mar').click()); await sleep(1500);
await p.screenshot({ path: new URL('./out/massBudget/plotHeader.png', import.meta.url).pathname, clip: await p.$eval('#mbPlot', e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width - 120, y: b.y, width: 120, height: 40 }; }) }).catch(() => {});
// the trash button: closes the plot, drops the picked basins, back to all of Greenland
await p.click('#mbKill'); await sleep(800);
const killed = await mb();
check('the plot\'s trash button closes it and clears the picked basins', !killed.plot && !killed.picked.length && killed.on.join() === 'all', { plot: killed.plot, picked: killed.picked, on: killed.on });
await finish(browser);
