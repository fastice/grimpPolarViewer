// Not a test: runs every default gate (data/greenlandGates.json) through the viewer headless, a batch of basins per
// page (restored from a share link), and writes each gate's discharge on every annual product (NSIDC-0725) to
// out/allDefaultGates.json, and with SUMS=1 also the MAR and RACMO SMB (Gt/yr by year) and ICESat-2 mass (Gt at each
// ATL15 epoch) summed over each gate's area, to out/allDefaultGateSums.json. Env: FIRST, LAST (basin list positions),
// BATCH (gates per page), SUMS.
//   PORT=8780 FIRST=0 LAST=20 tests/run.sh allDefaultGates.run.mjs
import fs from 'fs';
import { openViewer, catalogs, sleep } from './lib.mjs';

const gates = JSON.parse(fs.readFileSync(new URL('../src/data/greenlandGates.json', import.meta.url))).basins;
const keys = Object.keys(gates).map(Number).sort((a, b) => a - b);
const first = +(process.env.FIRST || 0), last = Math.min(+(process.env.LAST || keys.length), keys.length), batch = +(process.env.BATCH || 10);
const sums = !!process.env.SUMS;
const outFile = new URL(`./out/allDefaultGate${sums ? 'Sums' : 's'}.json`, import.meta.url).pathname;
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile)) : {};
for (let b = first; b < last; b += batch) {
  const ks = keys.slice(b, Math.min(b + batch, last)).filter(k => !out[k]);
  if (!ks.length) continue;
  const t0 = Date.now();
  const st = { g: ks.map((k, i) => [i + 1, gates[k].map(p => Array.from({ length: p.length / 2 }, (_, j) => [p[2 * j], p[2 * j + 1]])), k]),
    p: [], on: sums ? ks.map((k, i) => `g${i + 1}`) : [], v: sums ? ['discharge', 'smb', 'icesat'] : ['discharge'], off: [], i: sums ? 'm0' : 'v0',
    m: sums ? ['mar', 'racmo'] : ['mar'], a: 'basin', t: '', mn: 0, s: 0, gb: 1 };
  let browser, p;
  for (let a = 1; ; a++) {  // a slow page load (network) is retried
    try { ({ browser, page: p } = await openViewer(`${catalogs.glAnnual}&mb=${encodeURIComponent(JSON.stringify(st))}`)); break; }
    catch (e) { console.log(`page load failed (${e.message}), try ${a}`); if (a === 3) throw e; await sleep(30000); }
  }
  let g = [];
  for (let i = 0; i < 3600; i++) {
    g = await p.evaluate(() => window.grimpViewer.gates()).catch(() => []);
    const done = x => x.flux.length === 11 && x.region && (!sums || ([2019, 2025].every(y => x.smb.some(q => q[0] === y) && x.smbR.some(q => q[0] === y)) && x.is2m.length >= 85));
    if (g.length === ks.length && g.every(done)) break;
    await sleep(1000);
  }
  for (const x of g) out[x.idx] = { parts: x.parts.length, km2: x.km2, flux: Object.fromEntries(x.flux.map(r => [r.id, [r.q, r.e, r.cover]])),
    ...(sums ? { smbMar: Object.fromEntries(x.smb), smbRacmo: Object.fromEntries(x.smbR), is2m: Object.fromEntries(x.is2m) } : {}) };
  fs.writeFileSync(outFile, JSON.stringify(out));
  console.log(`basins ${b}-${b + ks.length - 1}: ${g.filter(x => x.flux.length === 11).length}/${ks.length} gates in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await browser.close();
}
console.log('done', Object.keys(out).length, 'basins');
