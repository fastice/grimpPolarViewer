// Usage counts (the deployed page's Google Analytics tag, inserted here as tools/deployViewer.sh does; requests
// to Google are blocked so the test sends nothing): the tag reports the page without its share-link query;
// a European time zone gets the cookie banner, and No cookies is kept for the next visit and shown below the
// maintenance note; elsewhere no banner; events name the collection, a button (once per visit), an opened
// section and a saved file's type; the plain build (no tag) shows no note and sends nothing.
import { catalogs, check, sleep, finish } from './lib.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const serve = new URL('./serve/', import.meta.url).pathname, src = new URL('../src/', import.meta.url).pathname;
const tag = fs.readFileSync(src + 'analytics.html', 'utf8');
fs.writeFileSync(serve + 'ga.html', fs.readFileSync(serve + 'index.html', 'utf8').replace(/^<!-- analytics -->$/m, () => tag));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const base = `http://127.0.0.1:${process.env.PORT || 8767}/`;
let google = 0;
const open = async (file, tz, query = '') => {
  const p = await browser.newPage();
  p.on('pageerror', e => check('no page errors', false, e.message));
  await p.setRequestInterception(true);
  p.on('request', r => { if (/google(tagmanager|-analytics)\.com/.test(r.url())) { google++; r.abort(); } else r.continue(); });
  await p.emulateTimezone(tz); await p.setViewport({ width: 1400, height: 900 });
  await p.goto(`${base}${file}?href=${catalogs.glAnnual}${query}`, { waitUntil: 'networkidle2', timeout: 120000 });
  await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent), { timeout: 120000 });
  return p;
};
const layer = p => p.evaluate(() => window.dataLayer.map(a => [...a]));
const events = async p => (await layer(p)).filter(a => a[0] === 'event').map(a => [a[1], Object.values(a[2]).join()]);
const hidden = (p, id) => p.$eval('#' + id, e => e.hidden);

// Europe: banner; No cookies is stored, sent as a consent update and kept for the next visit
let p = await open('ga.html', 'Europe/Berlin', '&pf=-200000,-2200000,-180000,-2210000');
const cfg = (await layer(p)).find(a => a[0] === 'config');
check('the tag reports the page with the catalog but not the share-link query', cfg[2].page_location === `${base}ga.html?href=${encodeURIComponent(catalogs.glAnnual)}`, cfg[2].page_location);
check('ad storage denied by default, analytics denied by default in the EEA, UK and Switzerland', (await layer(p)).filter(a => a[1] === 'default')
  .every(a => a[2].ad_storage === 'denied') && (await layer(p)).some(a => a[1] === 'default' && a[2].analytics_storage === 'denied' && a[2].region.includes('GB')));
check('Europe: the cookie banner is shown', !(await hidden(p, 'gaBanner')));
await p.click('#gaNo'); await sleep(200);
check('No cookies: banner gone, choice stored and sent', (await hidden(p, 'gaBanner')) && (await p.evaluate(() => localStorage.getItem('grimpAnalytics'))) === 'denied'
  && (await layer(p)).some(a => a[1] === 'update' && a[2].analytics_storage === 'denied'));
check('the note says usage is counted without cookies', /without cookies/.test(await p.$eval('#gaState', e => e.textContent)) && !(await hidden(p, 'gaNote')));
await p.close();
p = await open('ga.html', 'Europe/Berlin');
check('next visit: no banner, the stored choice applied before the tag starts', (await hidden(p, 'gaBanner'))
  && (await layer(p)).findIndex(a => a[1] === 'update' && a[2].analytics_storage === 'denied') < (await layer(p)).findIndex(a => a[0] === 'config'));
await p.click('#gaToggle'); await sleep(200);
check('the note\'s button allows cookies again', (await p.evaluate(() => localStorage.getItem('grimpAnalytics'))) === 'granted' && /Google Analytics/.test(await p.$eval('#gaState', e => e.textContent)));
await p.evaluate(() => localStorage.removeItem('grimpAnalytics'));
await p.close();

// elsewhere: no banner; events
p = await open('ga.html', 'America/Los_Angeles');
check('outside Europe: no banner', await hidden(p, 'gaBanner'));
await p.evaluate(() => { document.getElementById('tsSec').open = true; });
await p.click('#share'); await sleep(200); await p.click('#share'); await sleep(200);
await p.click('#shareQr'); await sleep(300); await p.click('#qrSave'); await sleep(500); await p.click('#qrClose');
const ev = await events(p);
check('collection opened', ev.some(([n, v]) => n === 'open_collection' && /NSIDC-0725/.test(v)), ev);
check('a button counted once per visit', ev.filter(([n, v]) => n === 'use_control' && v === 'share').length === 1, ev);
check('an opened section counted', ev.some(([n, v]) => n === 'open_section' && v === 'tsSec'), ev);
check('a saved file counted by its type', ev.some(([n, v]) => n === 'save_file' && v === 'png'), ev);
await p.close();

// the plain build: no tag, no note, nothing sent
p = await open('index.html', 'Europe/Berlin');
check('plain build: no note, no banner, no dataLayer', (await hidden(p, 'gaNote')) && (await hidden(p, 'gaBanner')) && !(await p.evaluate(() => 'dataLayer' in window)));
await p.close();
check('the tag asked Google for its script (blocked here)', google > 0, google);
await finish(browser);
