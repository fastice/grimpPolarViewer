// Switching products keeps the map filled (Greenland monthly at Jakobshavn): stepping a date with the time
// bar's arrow, the old product stays drawn until the new one has drawn, so screenshots of the map taken
// every ~150 ms never show the empty background; afterwards the temporary layer is gone and the new product
// is on the main layer.
import { openViewer, catalogs, check, toMap, zoomTo, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glMonthly);
await zoomTo(p, await toMap(p, -49.4, 69.17), 30e3);
await p.evaluate(() => { const t = [...document.querySelectorAll('#tticks .tick')]; t[Math.floor(t.length * 0.85)].click(); });
await p.waitForFunction(() => /valid pixels/.test(document.getElementById('clipnote').textContent), { timeout: 120000 }); await sleep(4000);
const clip = await p.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width * 0.45, y: r.y + r.height * 0.3, width: r.width * 0.4, height: r.height * 0.4 }; });
const colored = async () => {  // share of pixels that are not near-white (the Blue Marble ice sheet under no data)
  const b64 = await p.screenshot({ clip, type: 'png', encoding: 'base64' });
  return p.evaluate(async b64 => {
    const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (!(d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225)) n++;
    return n / (d.length / 4);
  }, b64);
};
const before = await colored(), name0 = await p.$eval('#lname', e => e.textContent);
await p.click('#tOlder');
const shares = [];
for (let i = 0; i < 40; i++) { shares.push(+(await colored()).toFixed(2)); await sleep(100); }
const name1 = await p.$eval('#lname', e => e.textContent);
check('the map was filled before the step', before > 0.8, before);
check('stepping a date: the map never empties while the next product loads', Math.min(...shares) > 0.6 && name1 !== name0, { min: Math.min(...shares), shares, name0, name1 });
await sleep(3000);
const layers = await p.evaluate(() => window.grimpViewer.map.getLayers().getArray().filter(l => [2, 2.1].includes(l.getZIndex())).map(l => ({ z: l.getZIndex(), visible: l.getVisible(), src: !!l.getSource() })));
check('afterwards the temporary layer is cleared and the main layer shows the new product', layers.find(l => l.z === 2.1 && !l.visible && !l.src) && layers.find(l => l.z === 2 && l.visible && l.src), layers);
await finish(browser);
