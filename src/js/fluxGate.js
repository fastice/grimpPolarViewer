// Flux-gate helpers for Mass budget (massBudget.js). Ice flux through a line (one part of a gate) for one velocity
// product (vx and vy): Q = sum over the line of H (v . n) dl, with v the
// velocity, n the line's normal, H the BedMachine ice thickness (Greenland v7, Antarctica v4.1; no data off
// the ice counts as no ice) and dl the true length (the map length over the polar stereographic scale factor),
// in Gt/yr of ice (917 kg/m3). Velocity gaps on the ice are filled linearly along the line; the share of the
// ice width with velocity is reported. The error adds in quadrature the thickness error (BedMachine errbed)
// and the velocity error (ex, ey), each summed as fully correlated along the line (an upper bound).
// BedMachine is not a GrIMP product, so the fluxes are shown but not exported.
const bmItems = {
  'EPSG:3413': { id: 'bedmachine-greenland', name: 'BedMachine Greenland v7', base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/bedmachine-greenland/v7/BedMachineGreenland_v7' },
  'EPSG:3031': { id: 'bedmachine-antarctica', name: 'BedMachine Antarctica v4.1', base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/bedmachine-antarctica/v4.1/BedMachineAntarctica_v4.1' },
};
for (const b of Object.values(bmItems))
  b.assets = Object.fromEntries(['thickness', 'errbed'].map(k => [k, { href: `${b.base}_${k}.tif`, 'raster:bands': [{ nodata: -9999 }] }]));
const iceDensity = 917;  // kg/m3
const fluxCache = new Map();  // `${line}|${href of vx}` -> promise of { q, e, cover, ice }
const bmLineCache = new Map();  // `${line}|${projection}` -> promise of [thickness, errbed] along it (the same for every date)
const midYear = it => { const t = new Date((+it.start + +it.end) / 2), y = t.getUTCFullYear(); return y + (t - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };

// One asset's full-resolution pixels at map points (physical units, NaN = no data): one window around all of them
// when it is at most 4 million pixels (each tile is then read and decoded once, not once per piece of the line),
// else in windows of 256 points.
const pixelsAt = (a, pts) => withFreshRetry(a.href, () => pixelsAtOnce(a, pts));
async function pixelsAtOnce(a, pts) {
  const b = a['raster:bands']?.[0] || {}, { levels: lv, origin: org } = await assetLevels(a.href), img = lv[0].img, r = lv[0].res;
  const n = pts.length, v = new Float64Array(n).fill(NaN), cols = pts.map(p => Math.floor((p[0] - org[0]) / r)), rows = pts.map(p => Math.floor((org[1] - p[1]) / r));
  const bbox = (s, e) => { const cs = cols.slice(s, e), rs = rows.slice(s, e); return [Math.max(0, Math.min(...cs)), Math.max(0, Math.min(...rs)), Math.min(img.getWidth(), Math.max(...cs) + 1), Math.min(img.getHeight(), Math.max(...rs) + 1)]; };
  const all = bbox(0, n), step = (all[2] - all[0]) * (all[3] - all[1]) <= 4e6 ? n : 256, tasks = [];
  for (let s = 0; s < n; s += step) tasks.push(async () => {
    const e = Math.min(n, s + step), [c0, r0, c1, r1] = step === n ? all : bbox(s, e);
    if (c1 <= c0 || r1 <= r0) return;
    const raw = (await img.readRasters({ window: [c0, r0, c1, r1], samples: [0] }))[0], w = c1 - c0;
    for (let k = s; k < e; k++) {
      if (cols[k] < c0 || cols[k] >= c1 || rows[k] < r0 || rows[k] >= r1) continue;
      const q = raw[(rows[k] - r0) * w + cols[k] - c0];
      if (q !== b.nodata && Number.isFinite(q)) v[k] = q * (b.scale ?? 1) + (b.offset ?? 0);
    }
  });
  await runPool(tasks, 4);
  return v;
}

// The flux through a line (pl: { line (map points), cum (m along it) }) for one product: samples every 25 m (at most
// 4000 along the line), each the pixel under it. q > 0 when the ice crosses to the right of the line's direction.
async function gateFlux(pl, it) {
  const bm = bmItems[viewCode], len = pfLen(pl), n = Math.min(4000, Math.ceil(len / 25)) + 1, dl = len / (n - 1);
  const d = Array.from({ length: n }, (_, k) => k * dl), pts = d.map(x => pfAt(x, pl));
  const read = (item, k) => item.assets[k] ? pixelsAt(item.assets[k], pts) : null, bk = `${pl.line.flat().join(',')}|${viewCode}`;
  if (!bmLineCache.has(bk)) bmLineCache.set(bk, Promise.all([read(bm, 'thickness'), read(bm, 'errbed')]).catch(e => { bmLineCache.delete(bk); throw e; }));
  const [[h, eh], vx, vy, ex, ey] = await Promise.all([bmLineCache.get(bk), read(it, 'vx'), read(it, 'vy'), read(it, 'ex'), read(it, 'ey')]);
  const nx = new Float64Array(n), ny = new Float64Array(n), w = new Float64Array(n), H = new Float64Array(n), vn = new Float64Array(n).fill(NaN);
  for (let k = 0; k < n; k++) {
    const a = pfAt(Math.max(0, d[k] - dl / 2), pl), b = pfAt(Math.min(len, d[k] + dl / 2), pl), s = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    nx[k] = (b[1] - a[1]) / s; ny[k] = -(b[0] - a[0]) / s;  // to the right of A -> B
    w[k] = (k === 0 || k === n - 1 ? dl / 2 : dl) / (msPolar() ? psScale(pts[k]) : 1);  // true length
    H[k] = h[k] > 0 ? h[k] : 0;
    if (Number.isFinite(vx[k]) && Number.isFinite(vy[k])) vn[k] = vx[k] * nx[k] + vy[k] * ny[k];
  }
  // fill velocity gaps on the ice between (or beyond) the read samples
  const good = [...vn.keys()].filter(k => Number.isFinite(vn[k]));
  let iceLen = 0, readLen = 0;
  for (let k = 0; k < n; k++) {
    if (!H[k]) continue;
    iceLen += w[k];
    if (Number.isFinite(vn[k])) { readLen += w[k]; continue; }
    if (!good.length) continue;
    const j = good.findIndex(g => g > k);
    if (j <= 0) vn[k] = vn[good[j < 0 ? good.length - 1 : 0]];
    else { const a = good[j - 1], b = good[j]; vn[k] = vn[a] + (vn[b] - vn[a]) * (k - a) / (b - a); }
  }
  let q = 0, sh = 0, sv = 0;
  for (let k = 0; k < n; k++) {
    if (!H[k] || !Number.isFinite(vn[k])) continue;
    q += H[k] * vn[k] * w[k];
    if (eh?.[k] > 0) sh += Math.abs(vn[k]) * eh[k] * w[k];
    if (ex && ey && Number.isFinite(ex[k]) && Number.isFinite(ey[k])) sv += H[k] * Math.hypot(ex[k] * nx[k], ey[k] * ny[k]) * w[k];
  }
  const gt = iceDensity * 1e-12;
  return { q: q * gt, e: Math.hypot(sh, sv) * gt, cover: iceLen ? readLen / iceLen : NaN, ice: iceLen };
}

// Gates are closed by a basin: each part is extended along its end segments to the outer ring of the basin it lies in
// (Mouginot and Rignot in Greenland, IMBIE in Antarctica), and the parts cut the basin; the upstream area (opposite
// the flow across each part) keeps, over which each year's SMB and ablation (the MAR collection of the ice sheet) and
// the ICESat-2 change are summed at full resolution with true cell areas.
const smbModels = {  // per projection: <base><SMB or ablation>_<res>_<year>.tif
  'EPSG:3413': { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/MARv3.14_ERA5_', res: '1km', years: [1940, 2025], name: 'MAR v3.14 ERA5, 1 km' },
  'EPSG:3031': { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/MARv3.14_ERA5_', res: '5km', years: [1979, 2025], name: 'MAR v3.14 ERA5, 25 km on a 5 km grid' },
};
const smbYears = () => smbModels[viewCode]?.years || [0, -1];
const smbCache = new Map(), smbWeights = new Map();  // `${polygon}|${href}` -> promise of the sum; polygon and window -> its pixel areas
const shoelace = r => r.reduce((s, p, k) => { const q = r[(k + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// Where the straight line through A along u (A + t u, u a unit vector) crosses a ring: [{ k: segment ring[k] ->
// ring[k + 1], pt, t }].
function gateCrossings(ring, A, u) {
  const out = [], cr = (p, q) => p[0] * q[1] - p[1] * q[0];
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k], b = ring[(k + 1) % ring.length], ab = [b[0] - a[0], b[1] - a[1]], den = cr(u, ab);
    if (!den) continue;
    const aA = [a[0] - A[0], a[1] - A[1]], t = cr(aA, ab) / den, s = cr(aA, u) / den;
    if (s >= 0 && s < 1) out.push({ k, t, pt: [A[0] + t * u[0], A[1] + t * u[1]] });
  }
  return out;
}
// A basin's outer ring (open), from its feature.
function basinRing(f) {
  let ring = f.getGeometry().getCoordinates().reduce((a, b) => Math.abs(shoelace(b)) > Math.abs(shoelace(a)) ? b : a);
  const last = ring[ring.length - 1];
  return last[0] === ring[0][0] && last[1] === ring[0][1] ? ring.slice(0, -1) : ring;
}
// A part (map points) extended at both ends to the ring: each end moves along its end segment, outward from the
// segment's inner point (the next vertex, or the middle of a one-segment part), to the first crossing of the ring.
// Null if an end has no crossing.
function extendPart(ring, pts) {
  const end = (p, q) => {  // p the end, q the inner neighbor
    const one = pts.length === 2, o = one ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : q, L = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1;
    const c = gateCrossings(ring, o, [(p[0] - o[0]) / L, (p[1] - o[1]) / L]).filter(x => x.t > 0);
    return c.length ? c.reduce((a, b) => b.t < a.t ? b : a).pt : null;
  };
  const a = end(pts[0], pts[1]), b = end(pts[pts.length - 1], pts[pts.length - 2]);
  return a && b ? [a, ...pts.slice(1, -1), b] : null;
}
// The nearest point of a ring to p: { k: segment ring[k] -> ring[k + 1], pt }.
function nearestOnRing(ring, p) {
  let best = { d: Infinity };
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k], b = ring[(k + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), pt = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(p[0] - pt[0], p[1] - pt[1]);
    if (d < best.d) best = { k, pt, d };
  }
  return best;
}
// Cut a polygon (open ring) by a part whose ends lie on it: the two pieces, each the ring between the ends plus the
// part's inner vertices back. Keeps the piece without the point down (a point just across the part, where the ice
// goes), or the larger when down is null or in neither.
function cutPolygon(poly, part, down) {
  const n = poly.length, a = nearestOnRing(poly, part[0]), b = nearestOnRing(poly, part[part.length - 1]), inner = part.slice(1, -1);
  const walk = (s, e) => { const out = [s.pt]; if (s.k !== e.k || nearerOnSegment(poly, s, e)) for (let k = (s.k + 1) % n; ; k = (k + 1) % n) { out.push(poly[k]); if (k === e.k) break; } out.push(e.pt); return out; };
  const p1 = [...walk(a, b), ...[...inner].reverse()], p2 = [...walk(b, a), ...inner];
  const larger = Math.abs(shoelace(p1)) >= Math.abs(shoelace(p2)) ? p1 : p2;
  if (!down) return larger;
  const in1 = inRing(p1, down), in2 = inRing(p2, down);
  return in1 && !in2 ? p2 : in2 && !in1 ? p1 : larger;
}
// Whether walking from s to e (both on segment k) must go all the way round (e lies behind s on the segment).
function nearerOnSegment(poly, s, e) {
  const a = poly[s.k];
  return Math.hypot(e.pt[0] - a[0], e.pt[1] - a[1]) < Math.hypot(s.pt[0] - a[0], s.pt[1] - a[1]);
}
// Total SMB (kind 'SMB') or ablation ('ablation'), Gt/yr, of one year over a polygon (open ring of map points); NaN
// outside the years held.
function smbOver(poly, year, kind = 'SMB') {
  const m = smbModels[viewCode];
  if (!m || year < m.years[0] || year > m.years[1]) return Promise.resolve(NaN);
  return polySum(`${m.base}${kind}_${m.res}_${year}.tif`, poly).then(s => s * 1e-9);  // m w.e. x m2 = 1000 kg
}
// The sum over a polygon (open ring of map points) of a COG's full-resolution values times each cell's true area
// (the map cell area over the scale factor squared), cells inside by their centers; no data counts as 0. Cached.
function polySum(href, poly) {
  const pk = poly.flat().map(Math.round).join(','), key = `${pk}|${href}`;
  if (!smbCache.has(key)) smbCache.set(key, withFreshRetry(href, async () => {
    const { levels: lv, origin: org } = await assetLevels(href), img = lv[0].img, r = lv[0].res, ext = ol.extent.boundingExtent(poly);
    const win = [Math.max(0, Math.floor((ext[0] - org[0]) / r)), Math.max(0, Math.floor((org[1] - ext[3]) / r)),
      Math.min(img.getWidth(), Math.ceil((ext[2] - org[0]) / r)), Math.min(img.getHeight(), Math.ceil((org[1] - ext[1]) / r))];
    const wk = `${pk}|${org}|${r}|${win}`;
    if (!smbWeights.has(wk)) {  // each pixel inside: its true area (m2)
      const m = polyMask([[...poly, poly[0]]], org, r, win), w = new Float64Array(m.length), W = win[2] - win[0];
      for (let k = 0; k < m.length; k++) if (m[k]) w[k] = r * r / psScale([org[0] + (win[0] + k % W + 0.5) * r, org[1] - (win[1] + Math.floor(k / W) + 0.5) * r]) ** 2;
      smbWeights.set(wk, w);
    }
    const w = smbWeights.get(wk), raw = (await img.readRasters({ window: win, samples: [0] }))[0];
    let s = 0;
    for (let k = 0; k < w.length; k++) if (w[k] && raw[k] !== -9999 && Number.isFinite(raw[k]) && Math.abs(raw[k]) < 1e30) s += raw[k] * w[k];
    return s;
  }).catch(e => { smbCache.delete(key); throw e; }));
  return smbCache.get(key);
}
