// 3D view in Antarctica (Amundsen Sea annual): Pine Island Glacier draped over REMA v2.0 with BedMachine Antarctica's bed
// below, heights in the expected range; and a wide view (the overviews of the REMA COG) made quickly.
import { openViewer, catalogs, check, toMap, zoomTo, hidden, text, sleep, shot, finish } from './lib.mjs';

const until = async (p, fn, secs = 120) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const made = p => until(p, () => /DEM cells|Could not/.test(document.getElementById('d3Note').textContent));
const { browser, page: p } = await openViewer(catalogs.aseAnnual);
check('the 3D view section is shown in Antarctica, over REMA', !(await hidden(p, 'd3Sec')) && /REMA v2\.0/.test(await text(p, 'd3DemName')), await text(p, 'd3DemName'));
await zoomTo(p, await toMap(p, -100.5, -75.2), 60e3); await sleep(3000);
await p.evaluate(() => { document.getElementById('d3Sec').open = true; document.getElementById('d3Show').click(); });
await made(p);
let note = await text(p, 'd3Note');
const [, lo, hi] = /heights (-?\d+) to (-?\d+) m/.exec(note) || [];
check('Pine Island: made, heights from near sea level to over 500 m, BedMachine Antarctica\'s bed below',
  /DEM cells/.test(note) && +lo < 200 && +hi > 500 && /Bed: BedMachine Antarctica v4\.1, raised -?\d+ m/.test(note), note);
await p.select('#d3Mode', 'both'); await p.$eval('#d3Raise', e => { e.value = 300; e.dispatchEvent(new Event('input')); }); await sleep(500);
await shot(p, 'drape3dPig');
await p.click('#d3Close'); await sleep(300);
// wide: the whole Amundsen Sea sector
await zoomTo(p, await toMap(p, -105, -78), 900e3); await sleep(3000);
const t0 = Date.now();
await p.evaluate(() => document.getElementById('d3Show').click());
await made(p);
note = await text(p, 'd3Note');
check('a 1800 km view is made from the overviews within 60 s', /DEM cells/.test(note) && Date.now() - t0 < 60000, { secs: (Date.now() - t0) / 1000, note });
await p.select('#d3Mode', 'surfaceColors'); await sleep(500);
await shot(p, 'drape3dAse');
await finish(browser);
