// Pop out (Mass budget, Greenland annual velocity): the plot's pop-out button opens it in its own window, its canvas
// moved there; a change in the main window (ticking a region) redraws it there; a legend click in that window hides
// the curve; closing the window brings the plot back into the main page. Every floating plot has the button.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
check('every floating plot has a pop-out button', (await p.$$eval('.tsplot .tspop', b => b.map(x => x.id))).sort().join() === 'fpPop,mbPop,pfPop,tsPop');
await p.$eval('#mbSec', e => { e.open = true; });
await p.waitForFunction(() => window.grimpViewer.mb().loaded, { timeout: 60000 });
await p.click('#mbShow'); await sleep(800);
const popped = new Promise(res => browser.once('targetcreated', t => res(t)));
await p.click('#mbPop');
const w = await (await popped).page();
await w.waitForSelector('#mbCanvas', { timeout: 15000 }); await sleep(800);
const pix = () => w.$eval('#mbCanvas', c => c.toDataURL().length);
const before = await pix();
check('the plot opens in its own window, its canvas moved there and drawn; the floating plot hidden',
  before > 5000 && !(await p.evaluate(() => !!document.getElementById('mbCanvas'))) && await p.$eval('#mbPlot', e => getComputedStyle(e).display === 'none'), before);
await p.evaluate(() => document.querySelector('#mbAreas input[data-key="CW"]').click()); await sleep(1500);
check('a change in the main window redraws it there (region CW added: a second pane)', (await pix()) !== before && (await p.evaluate(() => window.grimpViewer.mb().series.some(s => s.key === 'CW'))));
const hit = (await p.evaluate(() => window.grimpViewer.mb())).legend.find(h => h.id === 'all|smb');
await w.mouse.click(hit.x + 10, hit.y + hit.h / 2); await sleep(500);
check('a legend click in that window hides the curve', (await p.evaluate(() => window.grimpViewer.mb())).off.includes('all|smb'), hit);
await w.close(); await sleep(800);
check('closing the window brings the plot back into the page', await p.evaluate(() => !!document.getElementById('mbCanvas') && document.getElementById('mbPlot').contains(document.getElementById('mbCanvas')))
  && await p.$eval('#mbPlot', e => getComputedStyle(e).display !== 'none'));
await finish(browser);
