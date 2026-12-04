// A shared Mass budget link with Glacier basins already on (Amundsen Sea annual: gates across Pine Island and
// Thwaites, both basins picked): each gate is restored into its glacier basin, extended to its outline, though the
// basin outlines are still loading when the gates are restored (before, the first gate found no basin and fell back
// to its flow-traced catchment).
import { openViewer, check, sleep, finish } from './lib.mjs';
const q = 'https%3A%2F%2Fs3.kopah.uw.edu%2Fianj-grimp%2Fpublic%2Fpig%2Fannual%2Fase-annual.parquet&item=ASE_vel_mosaic_Annual_01Jan26_31Dec26_v06.0&asset=vv&x=-1525380&y=-411680&z=5.05&lo=1&hi=3000&log=1&bg=none&on=bounds%2CpfElev%2CpfBed&mb=%7B%22g%22%3A%5B%5B4%2C%5B%5B%5B-1675907%2C-211738%5D%2C%5B-1542357%2C-210133%5D%2C%5B-1446736%2C-285020%5D%2C%5B-1428573%2C-297323%5D%5D%5D%5D%2C%5B6%2C%5B%5B%5B-1549800%2C-382960%5D%2C%5B-1519513%2C-430069%5D%2C%5B-1508549%2C-512824%5D%5D%5D%5D%5D%2C%22p%22%3A%5B62%2C63%5D%2C%22on%22%3A%5B%22g6%22%5D%2C%22v%22%3A%5B%22discharge%22%2C%22smb%22%2C%22balance%22%2C%22icesat%22%5D%2C%22off%22%3A%5B%5D%2C%22i%22%3A%22m24%22%2C%22m%22%3A%5B%22mar%22%2C%22racmo%22%5D%2C%22a%22%3A%22basin%22%2C%22t%22%3A%22line%22%2C%22mn%22%3A1%2C%22s%22%3A1%2C%22gb%22%3A1%7D';
const mar = await (await fetch('https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/mar-smb-ant-basinTotals.json')).json();
const { browser, page: p } = await openViewer(q);
for (let i = 0; i < 300; i++) { if (await p.evaluate(() => { const g = window.grimpViewer.gates(); return g.length === 2 && g.every(x => x.flux.length && x.region) && (document.getElementById('mbNote').textContent.match(/Its area/g) || []).length === 2; }).catch(() => false)) break; await sleep(1000); }
const note = await p.$eval('#mbNote', e => e.textContent);
const gs = (await p.evaluate(() => window.grimpViewer.gates().map(g => ({ n: g.n, idx: g.idx, km2: g.km2 })))).map(g => ({ ...g, note: note.split(/(?=Gate \d+:)/).find(t => t.startsWith(`Gate ${g.n}:`)) || '' }));
const name = g => mar.glacierBasins[g.idx]?.name;
check('gate 4 in Pine Island\'s glacier basin, its area the basin above it', name(gs[0]) === 'Pine Island' && /part of its basin above it/.test(gs[0].note) && gs[0].km2 > 1e5, [name(gs[0]), gs[0].km2]);
check('gate 6 in Thwaites\'s glacier basin, its area the basin above it', name(gs[1]) === 'Thwaites' && /part of its basin above it/.test(gs[1].note), [name(gs[1]), gs[1].km2]);
await finish(browser);
