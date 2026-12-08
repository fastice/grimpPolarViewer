// Color bar and scale bar on the map (Greenland annual): the map's color bar copies the panel's (colors, ends, unit,
// log ticks) and follows a new color map and range; "Color bar on the map" and "Scale bar" hide them. On a phone
// both still fit at the bottom of the map without overlapping.
import { openViewer, catalogs, check, hidden, text, sleep, shot, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.glAnnual);
await sleep(1500);
const same = () => p.evaluate(() => {
  const t = id => document.getElementById(id).textContent;
  return { bg: document.getElementById('mapBarRamp').style.background === document.getElementById('bar').style.background,
    ends: t('mapBarMin') === t('lmin') && t('mapBarMax') === t('lmax') && t('mapBarUnit') === t('lunit').replace(' (log scale)', ', log'), ticks: t('mapBarTicks') === t('barTicks'),
    shown: `${t('mapBarMin')} ${t('mapBarUnit')} ${t('mapBarMax')} [${[...document.querySelectorAll('#mapBarTicks span')].map(s => s.textContent)}]` };
});
check('the map shows a color bar', !(await hidden(p, 'mapBar')));
let s = await same();
check('it copies the panel\'s colors, ends, unit and log ticks', s.bg && s.ends && s.ticks, s);
await p.select('#cmap', 'viridis'); await p.$eval('#smax', e => { e.value = 2000; e.dispatchEvent(new Event('change')); }); await sleep(500);
s = await same();
check('it follows a new color map and range', s.bg && s.ends && s.ticks && /2000/.test(s.shown), s);
const bar = await p.$('#mapfoot .ol-scale-bar');
check('the map shows a scale bar', bar && await bar.evaluate(e => !e.hidden && e.getBoundingClientRect().width >= 150));
await shot(p, 'mapBars');
await p.click('#mapBarOn'); await p.click('#scaleBarOn'); await sleep(300);
check('unticked: the color bar is hidden', await hidden(p, 'mapBar'));
check('unticked: the scale bar is hidden', await bar.evaluate(e => e.getBoundingClientRect().width === 0));
await p.click('#mapBarOn'); await p.click('#scaleBarOn'); await sleep(300);
check('ticked again: both are back', !(await hidden(p, 'mapBar')) && await bar.evaluate(e => e.getBoundingClientRect().width > 0));
await browser.close();
// phone
const { browser: b2, page: q } = await openViewer(catalogs.glAnnual, { width: 390, height: 844, mobile: true });
await sleep(1500);
await q.evaluate(() => document.getElementById('panelToggle').click()); await sleep(500);
const r = await q.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(), a = box('#mapfoot'), b = box('#mapBar'), s = box('#search');
  return { footRight: a.right, barTop: b.top, barRight: b.right, searchBottom: s.bottom, w: innerWidth }; });
check('phone: the color bar under Search, the scale bar and pixel size within the width', r.barTop >= r.searchBottom && r.barRight <= r.w && r.footRight <= r.w, r);
await shot(q, 'mapBarsPhone');
await finish(b2);
