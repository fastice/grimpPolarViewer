// The time bar labels the displayed image's date (Greenland monthly): beside its tick, on a handle's label
// when the handle is at that date, never over a handle's label, and following a tick click and a resize. Dates
// are labeled by the product's period: a month, a quarter, a year, several years, else the mid date. The
// arrows step to the next and previous date; the tick under the pointer shows its date.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glMonthly);
const state = () => p.evaluate(() => {
  const box = e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 }; };
  const lab = document.getElementById('tcur'), cur = document.querySelector('#tticks .tick.cur');
  const spans = ['th0', 'th1'].map(id => document.querySelector(`#${id} span`)).filter(s => !s.hidden);
  return { shown: !lab.hidden, text: lab.textContent, tick: cur?.getAttribute('aria-label'), tickMid: cur && box(cur).mid, lab: !lab.hidden && box(lab),
    onHandle: spans.filter(s => s.classList.contains('cur')).map(s => s.textContent),
    overlap: !lab.hidden && spans.some(s => { const a = box(lab), b = box(s); return a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5; }) };
});
const clickTick = async k => { await p.evaluate(k => { const t = document.querySelectorAll('#tticks .tick'); t[(k + t.length) % t.length].click(); }, k); await sleep(400); };

const n = await p.$$eval('#tticks .tick', t => t.length);
check('enough dates to crowd the bar', n > 50, n);
await clickTick(-1);
let s = await state();
check('newest shown: its date on the top handle\'s label, no separate label', !s.shown && s.onHandle.length === 1 && s.onHandle[0] === s.tick, s);
await clickTick(Math.floor(n / 2));
s = await state();
check('a middle date: labeled beside its tick', s.shown && s.text === s.tick && Math.abs(s.lab.mid - s.tickMid) < 2 && !s.onHandle.length, s);
for (const k of [-2, -3, 1, 2]) {
  await clickTick(k); s = await state();
  check(`date next to an end (tick ${k}): labeled, clear of the handle labels`, s.shown && s.text === s.tick && !s.overlap, s);
}
await clickTick(0);
s = await state();
check('oldest shown: its date on the bottom handle\'s label', !s.shown && s.onHandle[0] === s.tick, s);
await clickTick(Math.floor(n / 3));
await p.setViewport({ width: 1400, height: 600 }); await sleep(500);
s = await state();
check('after a resize the label still sits at its tick', s.shown && Math.abs(s.lab.mid - s.tickMid) < 2, s);

// the arrows step one date (the arrow keys too), and stop at the ends
const curK = () => p.evaluate(() => [...document.querySelectorAll('#tticks .tick')].findIndex(t => t.classList.contains('cur')));
const k0 = await curK();
await p.click('#tNewer'); await sleep(400); const k1 = await curK();
await p.click('#tOlder'); await sleep(400); await p.click('#tOlder'); await sleep(400); const k2 = await curK();
await p.keyboard.press('ArrowUp'); await sleep(400); const k3 = await curK();
check('arrows: up one, down two, arrow key up one', k1 === k0 + 1 && k2 === k0 - 1 && k3 === k0, [k0, k1, k2, k3]);
await clickTick(-1);
check('the up arrow is off at the newest date', await p.$eval('#tNewer', e => e.disabled) && !(await p.$eval('#tOlder', e => e.disabled)));
// hovering a tick shows its date beside it
// (ticks this close overlap: the date is that of the tick under the pointer, the one a click picks)
const at = await p.$eval(`#tticks .tick:nth-child(${Math.floor(n / 2)})`, t => { const b = t.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
await p.mouse.move(at[0], at[1]); await sleep(200);
const hv = await p.evaluate(([x, y]) => { const h = document.getElementById('thover'), t = document.elementFromPoint(x, y).closest('.tick'), a = h.getBoundingClientRect(), b = t.getBoundingClientRect();
  return { shown: !h.hidden, text: h.textContent, want: t.getAttribute('aria-label'), dy: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) }; }, at);
check('hovering a tick shows its date beside it', hv.shown && hv.text === hv.want && hv.dy < 2, hv);
await p.mouse.move(700, 450); await sleep(200);
check('the hover date goes when the pointer leaves', await p.$eval('#thover', e => e.hidden));

const lab = await p.evaluate(() => {
  const L = (start, end) => window.grimpViewer.periodLabel({ start: new Date(start), end: new Date(end) });
  return [L('2014-12-01T00:00:00Z', '2014-12-31T23:59:59Z'), L('2015-02-01T00:00:00Z', '2015-02-28T23:59:59Z'),
    L('2014-12-01T00:00:00Z', '2015-02-28T23:59:59Z'), L('2026-06-01T00:00:00Z', '2026-08-31T23:59:59Z'),
    L('2014-12-01T00:00:00Z', '2015-11-30T23:59:59Z'), L('2015-01-01T00:00:00Z', '2015-12-31T23:59:59Z'),
    L('2015-01-01T00:00:00Z', '2015-01-12T23:59:59Z'), L('2019-12-30T00:00:00Z', '2020-01-04T23:59:59Z'),
    L('2011-03-11T00:00:00Z', '2011-04-02T23:59:59Z'), L('1999-07-01T00:00:00Z', '2001-09-30T23:59:59Z')];
});
check('labels: months, quarters (by the mid year), years (GrIMP Dec-Nov and calendar), mid dates, several years',
  lab.join() === '2014-12,2015-02,2015-DJF,2026-JJA,2015-annual,2015-annual,2015-01-06,2020-01-01,2011-03-22,1999-2001', lab);
check('monthly time bar labeled by month', /^\d{4}-\d{2}$/.test(await p.$eval('#th1 span', e => e.textContent)), await p.$eval('#th1 span', e => e.textContent));
await finish(browser);
