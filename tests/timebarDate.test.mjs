// The time bar labels the displayed image's date (Greenland monthly): beside its tick, on a handle's label
// when the handle is at that date, never over a handle's label, and following a tick click and a resize.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glMonthly);
const state = () => p.evaluate(() => {
  const box = e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 }; };
  const lab = document.getElementById('tcur'), cur = document.querySelector('#tticks .tick.cur');
  const spans = ['th0', 'th1'].map(id => document.querySelector(`#${id} span`)).filter(s => !s.hidden);
  return { shown: !lab.hidden, text: lab.textContent, tick: cur?.title, tickMid: cur && box(cur).mid, lab: !lab.hidden && box(lab),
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
await finish(browser);
