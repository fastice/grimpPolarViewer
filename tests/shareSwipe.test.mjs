// Share this view carries the swipe (its date and handle) and the searched place's marker (Pine Island,
// Amundsen Sea annual): the link reopens with the 2020 date left of the handle at 40% and the marker and its
// label, and the oldest date is never drawn first. The QR code (its library loaded on request) is made.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const { browser, page: p } = await openViewer(catalogs.aseAnnual);
await p.click('#searchOpen'); await p.type('#searchBox', 'Pine Island Glacier');
await p.waitForFunction(() => document.querySelectorAll('#searchResults li b').length, { timeout: 60000 });
await p.keyboard.press('Enter'); await sleep(1500);
await p.$eval('#saBlock', e => { e.open = true; e.scrollIntoView(); });
await p.click('#swOn');
const ref = await p.$eval('#swRef', e => [...e.options].find(o => o.text.startsWith('2020')).value);
await p.select('#swRef', ref);
await p.focus('#swHandle'); for (let k = 0; k < 5; k++) await p.keyboard.press('ArrowLeft');
await p.click('#share'); await sleep(300);
const link = await p.evaluate(() => location.href), mk = await p.evaluate(() => window.grimpViewer.map.getLayers().getArray().length);
check('link has the swipe date, handle and marker', new URL(link).searchParams.get('sw') === ref && new URL(link).searchParams.get('swx') === '0.4'
  && /^-?\d+,-?\d+$/.test(new URL(link).searchParams.get('mk')) && /Pine Island/.test(new URL(link).searchParams.get('mkl')), decodeURIComponent(link));

await p.click('#shareQr');
await p.waitForFunction(() => document.getElementById('qrDlg').open, { timeout: 30000 });
check('QR code made (qrcode loaded on request)', await p.$eval('#qrCanvas', e => e.width > 100) && /Scan to open/.test(await p.$eval('#qrNote', e => e.textContent)));
await p.click('#qrClose');

const q = await browser.newPage();
q.on('pageerror', e => check('no page errors', false, e.message));
await q.setViewport({ width: 1400, height: 900 });
// the left label is recorded every time the swipe shows, to catch the oldest date drawn first
await q.evaluateOnNewDocument(() => { window.swSeen = []; new MutationObserver(() => { const e = document.getElementById('swLeft'); if (e && e.textContent && !document.getElementById('swipe').hidden && window.swSeen.at(-1) !== e.textContent) window.swSeen.push(e.textContent); })
  .observe(document, { subtree: true, childList: true, characterData: true, attributes: true }); });
await q.goto(link, { waitUntil: 'networkidle2', timeout: 120000 });
await q.waitForFunction(() => window.grimpViewer.cmp().compareItem, { timeout: 120000 });
await sleep(1000);
const s = await q.evaluate(() => { const c = window.grimpViewer.cmp(), f = document.getElementById('searchBox');
  return { id: c.compareItem.id, at: c.swipeAt, visible: c.compareLayer.getVisible(), left: document.getElementById('swLeft').textContent, seen: window.swSeen, box: f.value }; });
check('reopened swiping the 2020 date at 40%', s.id === ref && Math.abs(s.at - 0.4) < 1e-9 && s.visible && s.left.startsWith('2020'), s);
check('the oldest date never shows first', s.seen.every(t => t.startsWith('2020')), s.seen);
check('marker and label back', /Pine Island/.test(s.box) && await q.evaluate(() => window.grimpViewer.map.getAllLayers().some(l => l.getSource?.()?.getFeatures?.().some(f => /Pine Island/.test(f.get('label') || '')))), s.box);
await finish(browser);
