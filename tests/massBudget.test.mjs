// Mass budget (Greenland annual velocity on the map): the section lists all of Greenland and the seven regions, and
// its plot floats outside the panel. All of Greenland's MAR SMB is the totals file's; ticking region CE outlines its
// basins on the map in its color and plots its SMB; a basin picked on the map (Jakobshavn) is named in the list and
// readout and plots its SMB and ablation; ICESat-2 adds the volume change on the right axis (the ATL15 totals).
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const get = async u => (await fetch(u)).json();
const mar = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json');
const is2 = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-basinTotals.json');
const mb = () => p.evaluate(() => window.grimpViewer.mb());
const series = async (key, v) => (await mb()).series.find(s => s.key === key && s.v === v);
const same = (pts, vals, x) => pts.length === vals.length && pts.every((q, i) => q[0] === x[i] && Math.abs(q[1] - vals[i]) < 1e-9);
await p.waitForFunction(() => window.grimpViewer.mb().loaded, { timeout: 60000 });
check('section shown in Greenland, with all of Greenland and 7 regions; columns for the year and the mean', /^SMB \d{4}$/.test(await p.$eval('#mbColYear', e => e.textContent)) && /^mean \d{4}/.test(await p.$eval('#mbColMean', e => e.textContent)) && !(await p.$eval('#mbSec', e => e.hidden))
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
await p.click('#mbPickBtn');
await p.waitForFunction(() => window.grimpViewer.map.getLayers().getArray().some(l => l.getVisible() && l.getSource?.()?.getFeatures?.().some(f => f.get('kind') === 'basins')), { timeout: 60000 });
await sleep(500);
const px = await toPixel(p, await toMap(p, -48.5, 69.2)); await p.mouse.click(px[0], px[1]); await sleep(800);
await p.click('#mbPickBtn');
const k = (await mb()).picked[0], jak = mar.basins[k];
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
await finish(browser);
