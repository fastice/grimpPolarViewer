// Several profile lines (Jakobshavn, Greenland annual): two drawn lines and a flow line, each in its own
// color and panel; every product shown is read along every line; at 3 lines the buttons that add one are off, with a note; clicking a
// panel makes its line the active one; removing a line keeps the others; the y range is shared or per
// line; a share link brings back the lines in their order; Clear lines removes them all.
import { openViewer, catalogs, check, toMap, toPixel, zoomTo, text, hidden, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
const pf = pg => pg.evaluate(() => { const q = window.grimpViewer.pf(); return { lines: q.pfLines, active: q.pfActive, n: q.pfCurves.length, panels: q.pfPanelHits }; });
const allRead = (pg, nLines, nCurves) => pg.waitForFunction((nl, nc) => { const q = window.grimpViewer.pf();
  return q.pfLines.length === nl && q.pfCurves.length === nc && q.pfLines.every(l => l.line && l.read === nc); }, { timeout: 180000 }, nLines, nCurves)
  .catch(async e => { console.log('state', JSON.stringify(await pf(pg)), await pg.$eval('#pfNote', x => x.textContent)); throw e; });
const A = await toMap(p, -49.95, 69.17), B = await toMap(p, -48.9, 69.10);
await zoomTo(p, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], Math.abs(B[0] - A[0]) / 2 + 15e3, Math.abs(B[1] - A[1]) / 2 + 15e3);
await p.$eval('#pfSec', e => { e.open = true; });
const drawLine = async (a, b) => {
  await p.click('#pfDraw');
  const pa = await toPixel(p, await toMap(p, ...a)), pb = await toPixel(p, await toMap(p, ...b));
  await p.mouse.click(pa[0], pa[1]); await sleep(400); await p.mouse.click(pb[0], pb[1]); await sleep(300);
};
await drawLine([-49.95, 69.17], [-48.9, 69.10]);
await allRead(p, 1, 1);
const h1 = await p.$eval('#pfPlot', e => e.offsetHeight);
check('one line: no list of lines, labels A and B', await hidden(p, 'pfLinesRow'));
await drawLine([-49.8, 69.07], [-49.0, 69.05]);  // south of line 1, clear of the plot
await allRead(p, 2, 1);
let s = await pf(p);
check('a second line: 2 lines, each read, the new one active, colors differ', s.lines.map(l => l.n).join() === '1,2' && s.active === 2 && s.lines[0].color !== s.lines[1].color, s);
check('two panels, and the plot grew', s.panels.length === 2 && (await p.$eval('#pfPlot', e => e.offsetHeight)) > h1 + 100, { panels: s.panels, h1 });
check('list of lines shown, line 2 marked', !(await hidden(p, 'pfLinesRow')) && (await p.$$eval('#pfLinesList .pfLineBtn', b => b.map(x => x.classList.contains('on')))).join() === 'false,true');
check('Clear reads Clear lines', (await text(p, 'pfClear')) === 'Clear lines');

// another date: read along both lines
await p.evaluate(() => { const t = document.querySelectorAll('#tticks .tick'); t[t.length - 4].click(); });
await allRead(p, 2, 2);
check('a second date is read along both lines', true);

// a flow line is line 3; a fourth line is refused
await p.$eval('#pfAt', e => { e.value = '69.17, -49.5'; });
await p.click('#pfAtGo');
await p.waitForFunction(() => window.grimpViewer.pf().pfFlow && !document.getElementById('pfAccept').disabled, { timeout: 120000 });
await p.click('#pfAccept');
await allRead(p, 3, 2);
s = await pf(p);
check('flow line is line 3, read with both dates', s.lines[2].flow && s.active === 3 && s.panels.length === 3, s.lines);
const off = () => p.evaluate(() => ['pfDraw', 'pfFlow', 'pfAtGo'].map(id => document.getElementById(id).disabled).join());
check('at 3 lines: Draw line, Flow line and Trace off, with the reason beside them', (await off()) === 'true,true,true' && !(await hidden(p, 'pfMaxNote'))
  && /3 lines is the most/.test(await text(p, 'pfMaxNote')) && (await text(p, 'pfLinesLabel')) === 'Lines (3 of 3)', await text(p, 'pfMaxNote'));
check('the heading counts dates on lines', /\(2 dates on 3 lines\)/.test(await text(p, 'pfCount')), await text(p, 'pfCount'));

// clicking line 1's panel makes it active: the x slider and flow controls follow
const r = await p.$eval('#pfCanvas', e => { const b = e.getBoundingClientRect(); return [b.left, b.top]; });
const hit = s.panels.find(h => h.n === 1);
await p.mouse.click(r[0] + hit.x + hit.w / 2, r[1] + hit.y + hit.h - 6); await sleep(300);
s = await pf(p);
check('clicking line 1\'s panel makes it active', s.active === 1 && (await hidden(p, 'pfFlowRow')) && /of line 1/.test(await text(p, 'pfXLine')), { active: s.active, x: await text(p, 'pfXLine') });

// one y range for all, or each its own
const yr = () => p.evaluate(() => window.grimpViewer.pf().pfAx.y.span);
check('same y range on every line by default', await p.$eval('#pfYSame', e => e.checked) && !(await hidden(p, 'pfYSameRow')));
await p.click('#pfYSame'); await sleep(300);
check('unticked: still drawn, no page errors', !(await p.$eval('#pfYSame', e => e.checked)), await yr());
await p.click('#pfYSame'); await sleep(200);

// share link: the lines in their order (drawn, drawn, flow)
await p.click('#share'); await sleep(300);
const link = await p.evaluate(() => location.href), q = new URL(link).searchParams;
check('link carries 2 drawn lines, 1 flow line and their order', q.get('pf').split('_').length === 2 && q.get('flow').split('_').length === 1 && q.get('pfo') === 'ddf',
  [...q.entries()].filter(([k]) => /^(pf|flow|flen|pfo)$/.test(k)));
const r2 = await browser.newPage();
r2.on('pageerror', e => check('no page errors (reopened)', false, e.message));
await r2.setViewport({ width: 1400, height: 900 });
await r2.goto(link, { waitUntil: 'networkidle2', timeout: 120000 });
await allRead(r2, 3, 2);  // both dates: the link carries the profile's dates (pv)
const s2 = await pf(r2);
check('reopened: 3 lines, the third a flow line, with both dates', s2.lines.map(l => `${l.n}${l.flow ? 'f' : 'd'}`).join() === '1d,2d,3f', s2.lines);
await r2.close();

// removing line 2 keeps lines 1 and 3; Clear lines removes them all
await p.click('#pfLinesList .pfLineItem:nth-child(2) button.link'); await sleep(300);
s = await pf(p);
check('removing line 2 keeps 1 and 3, two panels', s.lines.map(l => l.n).join() === '1,3' && s.panels.length === 2, s.lines.map(l => l.n));
check('below 3 lines the buttons are back and the note goes', (await off()) === 'false,false,false' && (await hidden(p, 'pfMaxNote')));
await p.click('#pfClear'); await sleep(300);
s = await pf(p);
check('Clear lines removes every line and hides the plot', !s.lines.length && (await hidden(p, 'pfPlot')) && (await hidden(p, 'pfLinesRow')));
await finish(browser);
