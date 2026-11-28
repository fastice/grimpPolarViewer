// Cite: the Greenland annual velocity (v6, newer than NSIDC's archived v5) cites the v5 DOI and says so;
// the DEM (v2, archived) cites its DOI with no note; the Amundsen Sea annual velocity (not at NSIDC) gets a
// credit line with no DOI. Each names the file shown.
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const cite = async p => { await p.click('#cite'); await sleep(200); const t = await p.$$eval('#citeText p', ps => ps.map(e => e.textContent)); await p.click('#citeClose'); return t; };
const { browser, page: p } = await openViewer(catalogs.glAnnual);
let t = await cite(p);
check('GL annual v6 cites the archived v5 DOI', /Version 5 \[Dataset\]/.test(t[0]) && t[0].endsWith('https://doi.org/10.5067/USBL3Z8KF9C3'), t[0]);
check('and says v6 is not yet archived', /shows version 6, which NSIDC has not yet archived/.test(t[1] || ''), t[1]);
check('and names the file shown', /^Shown: GL_vel_mosaic_Annual_\S+\.tif \(\d{4}-\d\d-\d\d to \d{4}-\d\d-\d\d\)\.$/.test(t[2] || ''), t[2]);
check('the box closes', await p.$eval('#citeBox', e => e.hidden));

await p.goto(p.url().replace(/href=[^&]+/, 'href=' + catalogs.dem), { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent) && document.getElementById('lname').textContent, { timeout: 120000 });
t = await cite(p);
check('DEM v2 cites its own DOI with no version note', t[0].endsWith('https://doi.org/10.5067/BHS4S5GAMFVY') && t.length === 2 && /^Shown: /.test(t[1]), t);

await p.goto(p.url().replace(/href=[^&]+/, 'href=' + catalogs.aseAnnual).replace(/&(item|asset|x|y|z)=[^&]*/g, ''), { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForFunction(() => /items/.test(document.getElementById('status').textContent) && document.getElementById('lname').textContent, { timeout: 120000 });
t = await cite(p);
check('Amundsen Sea velocity: credit line, no DOI', /^Greenland Ice Mapping Project \(GrIMP\), University of Washington: .*Not yet archived \(no DOI\)\. Made from Copernicus Sentinel-1/.test(t[0]) && !/doi\.org/.test(t.join(' ')), t[0]);
await finish(browser);
