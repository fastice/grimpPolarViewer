// Mass budget table with both SMB models (Greenland annual): with MAR and RACMO ticked, the SMB cells show
// MAR / RACMO, each in its curve's color, matching the totals files, and the model names take the same colors; with one
// ticked, the cell is that model's number alone. A gate drawn without its basin ticked is plotted under the basin's name.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, sleep, shot, finish } from './lib.mjs';

const until = async (fn, secs = 600) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
const get = async u => (await fetch(u)).json();
const mar = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json');
const racmo = await get('https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb/racmo-smb-basinTotals.json');
await p.$eval('#mbSec', e => { e.open = true; });
await until(() => window.grimpViewer.mb().loaded);
const cell = () => p.$eval('#mbAreas input[data-key="all"]', b => { const td = b.closest('tr').cells[2]; return { text: td.textContent, spans: [...td.querySelectorAll('span')].map(s => [s.textContent, s.style.color]) }; });
const year = +(await p.$eval('#mbColYear', e => e.textContent)).split('\n')[1];
const at = (T, y) => T.all[T.years.indexOf(y)];
const f = x => x.toFixed(Math.abs(x) < 10 ? 2 : 1);
let c = await cell();
check('MAR alone: one number, the totals file\'s', c.spans.length === 0 && c.text === f(at(mar, year)), [c, at(mar, year)]);
await p.click('#mbModel_racmo'); await sleep(1500);
c = await cell();
const lab = await p.$$eval('#mbModel_mar, #mbModel_racmo', b => b.map(x => x.closest('label').style.color));
check('both: MAR / RACMO, in two colors, the model names in the same colors',
  c.spans.length === 2 && c.text === `${f(at(mar, year))} / ${f(at(racmo, year))}` && c.spans[0][1] !== c.spans[1][1] && lab[0] === c.spans[0][1] && lab[1] === c.spans[1][1], [c, lab]);
await p.click('#mbModel_mar'); await sleep(1500);
c = await cell();
check('RACMO alone: its number only, names uncolored', c.spans.length === 0 && c.text === f(at(racmo, year))
  && (await p.$$eval('#mbModel_mar, #mbModel_racmo', b => b.map(x => x.closest('label').style.color))).every(x => !x), c);
await p.click('#mbModel_mar'); await sleep(1000);
await shot(p, 'mbModelsTable');

// a gate across Jakobshavn, its basin not ticked: the pane is named for the basin
await zoomTo(p, await toMap(p, -49.4, 69.18), 45e3);
await p.click('#mbDrawBtn'); await sleep(300);
for (const ll of [[-49.55, 68.95466], [-49.55, 69.44389], [-49.55, 69.44389]]) { const px = await toPixel(p, await toMap(p, ...ll)); await p.mouse.click(px[0], px[1]); await sleep(400); }
await until(() => window.grimpViewer.gates()[0]?.flux.length === 11 && window.grimpViewer.gates()[0]?.region);
await p.evaluate(() => { for (const b of document.querySelectorAll('#mbVars input')) if (b.dataset.v === 'discharge' && !b.checked) b.click(); });
await p.evaluate(() => { const b = document.querySelector('#mbAreas input[data-key="all"]'); if (b.checked) b.click(); });
await p.click('#mbShow');
await until(() => window.grimpViewer.mb().series.some(s => s.key === 'g1' && s.v === 'discharge'));
await sleep(1500);
const on = (await p.evaluate(() => window.grimpViewer.mb().on));
check('only the gate is plotted (its basin not ticked)', on.length === 1 && on[0] === 'g1', on);
await shot(p, 'mbGateName');
console.log('look at out/mbGateName.jpg: the pane title should read "JAKOBSHAVN ISBRAE: upstream of gate 1"');
await finish(browser);
