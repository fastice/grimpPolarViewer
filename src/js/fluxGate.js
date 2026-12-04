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
  b.assets = Object.fromEntries(['thickness', 'errbed', 'bed'].map(k => [k, { href: `${b.base}_${k}.tif`, 'raster:bands': [{ nodata: -9999 }] }]));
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
  let iceLen = 0, iceH = 0, readH = 0;
  for (let k = 0; k < n; k++) {
    if (!H[k]) continue;
    iceLen += w[k]; iceH += H[k] * w[k];
    if (Number.isFinite(vn[k])) { readH += H[k] * w[k]; continue; }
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
  const gt = iceDensity * 1e-12, spd = k => H[k] && Number.isFinite(vx[k]) && Number.isFinite(vy[k]) ? Math.hypot(vx[k], vy[k]) : 0;
  // cover: the fraction of the ice's cross-section (thickness x length) with velocity read, not filled
  return { q: q * gt, e: Math.hypot(sh, sv) * gt, cover: iceH ? readH / iceH : NaN, iceH, readH, ice: iceLen, ends: [spd(0), spd(n - 1)] };  // ends: speeds there
}

// A gate's area is, by default, the part of its basin above it: each part is extended along its end segments to the
// basin outline (Mouginot and Rignot in Greenland, the glacier basins in Antarctica) and the parts cut the basin,
// keeping the piece that holds most of the gate's flow-traced catchment; or, as an option, that catchment itself (the
// cells of the basin whose flow crosses the gate, gateCatchment). Each year's SMB and ablation (the MAR collection of
// the ice sheet) and the ICESat-2 change are summed over it at full resolution with true cell areas (regionSum).
const smbModels = {  // per projection and model: <base><SMB or abl>_<res>_<year>.tif (abl: its ablation layer)
  'EPSG:3413': {
    mar: { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/MARv3.14_ERA5_', res: '1km', years: [1940, 2025], abl: 'ablation', name: 'MAR v3.14' },
    racmo: { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb/RACMO2.3p2_ERA5_', res: '1km', years: [1940, 2025], abl: 'runoff', name: 'RACMO2.3p2' } },
  'EPSG:3031': {
    mar: { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/MARv3.14_ERA5_', res: '5km', years: [1979, 2025], abl: 'ablation', name: 'MAR v3.14' },
    racmo: { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb-ant/RACMO2.4p1_ERA5_', res: '5km', years: [1960, 2025], abl: 'ablation', name: 'RACMO2.4p1' } },
};
// the years any ticked model holds
const smbYears = () => { const ys = mbModelsOn().map(m => smbModels[viewCode]?.[m]?.years).filter(Boolean); return ys.length ? [Math.min(...ys.map(y => y[0])), Math.max(...ys.map(y => y[1]))] : [0, -1]; };
const smbCache = new Map(), smbWeights = new Map();  // `${region}|${href}` -> promise of the sum; region and window -> its pixel weights
const shoelace = r => r.reduce((s, p, k) => { const q = r[(k + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// A basin's outer ring (open), from its feature.
function basinRing(f) {
  let ring = f.getGeometry().getCoordinates().reduce((a, b) => Math.abs(shoelace(b)) > Math.abs(shoelace(a)) ? b : a);
  const last = ring[ring.length - 1];
  return last[0] === ring[0][0] && last[1] === ring[0][1] ? ring.slice(0, -1) : ring;
}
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
// The two pieces of a polygon (open ring) cut by a part whose ends lie on it.
function cutPieces(poly, part) {
  const n = poly.length, a = nearestOnRing(poly, part[0]), b = nearestOnRing(poly, part[part.length - 1]), inner = part.slice(1, -1);
  const walk = (s, e) => { const out = [s.pt]; if (s.k !== e.k || nearerOnSegment(poly, s, e)) for (let k = (s.k + 1) % n; ; k = (k + 1) % n) { out.push(poly[k]); if (k === e.k) break; } out.push(e.pt); return out; };
  return [[...walk(a, b), ...[...inner].reverse()], [...walk(b, a), ...inner]];
}
// Whether walking from s to e (both on segment k) must go all the way round (e lies behind s on the segment).
function nearerOnSegment(poly, s, e) {
  const a = poly[s.k];
  return Math.hypot(e.pt[0] - a[0], e.pt[1] - a[1]) < Math.hypot(s.pt[0] - a[0], s.pt[1] - a[1]);
}
// Whether segments p -> q and a -> b cross.
function segmentsCross(p, q, a, b) {
  const cr = (o, u, v) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const d1 = cr(a, b, p), d2 = cr(a, b, q), d3 = cr(p, q, a), d4 = cr(p, q, b);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
// A gate's catchment: the cells of its basin (an open ring; without one, a box 150 km around the gate) whose flow,
// traced down one velocity product (vx, vy at the overview nearest 1 km, at most 1.5 million cells), crosses a part of
// the gate. Each path steps one cell along the flow until it crosses the gate (upstream), leaves the window or the
// data, or runs 3 times the window's size; a path reaching a cell already decided takes its answer (except near the
// gate, where a cell can lie on both sides). Returns { key, org, res, W, H, mask (1: upstream), km2 } (true areas).
async function gateCatchment(parts, ring, it, key) {
  const [lx, ly] = await Promise.all([assetLevels(it.assets.vx.href), assetLevels(it.assets.vy.href)]), org = lx.origin;
  const pts = (ring || parts.flat());
  let ext = ol.extent.boundingExtent(pts);
  if (!ring) ext = ol.extent.buffer(ext, 150e3);
  const fits = l => (ext[2] - ext[0]) * (ext[3] - ext[1]) / (l.res * l.res) <= 1.5e6;
  const near1k = lx.levels.reduce((a, b) => Math.abs(Math.log(b.res / 1000)) < Math.abs(Math.log(a.res / 1000)) ? b : a);
  const k0 = lx.levels.indexOf(near1k), k = lx.levels.findIndex((l, j) => j >= k0 && fits(l)), lvl = k >= 0 ? k : lx.levels.length - 1;
  const ix = lx.levels[lvl], iy = ly.levels[lvl], r = ix.res;
  const win = [Math.max(0, Math.floor((ext[0] - org[0]) / r)), Math.max(0, Math.floor((org[1] - ext[3]) / r)),
    Math.min(ix.img.getWidth(), Math.ceil((ext[2] - org[0]) / r)), Math.min(ix.img.getHeight(), Math.ceil((org[1] - ext[1]) / r))];
  const W = win[2] - win[0], H = win[3] - win[1], o = [org[0] + win[0] * r, org[1] - win[1] * r];
  if (W <= 0 || H <= 0) return { key, org: o, res: r, W: 0, H: 0, mask: new Uint8Array(0), km2: 0 };
  const nd = k => it.assets[k]['raster:bands']?.[0]?.nodata;
  const [vx, vy] = await Promise.all([ix.img.readRasters({ window: win, samples: [0] }), iy.img.readRasters({ window: win, samples: [0] })]).then(a => a.map(x => x[0]));
  const ndx = nd('vx'), ndy = nd('vy');
  const inside = ring ? polyMask([[...ring, ring[0]]], org, r, win) : new Uint8Array(W * H).fill(1);
  const segs = parts.flatMap(p => p.slice(1).map((q, j) => [p[j], q]));
  const nearGate = new Uint8Array(W * H);  // cells within 1.5 cells of the gate: never decided by another path
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const c = [o[0] + (i + 0.5) * r, o[1] - (j + 0.5) * r];
    if (segs.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(c[0] - a[0] - t * dx, c[1] - a[1] - t * dy) < 1.5 * r; })) nearGate[j * W + i] = 1;
  }
  const state = new Uint8Array(W * H), maxSteps = 3 * (W + H);  // 0 unknown, 1 upstream, 2 not, 3 on the current path
  for (let start = 0; start < W * H; start++) {
    if (!inside[start] || state[start]) continue;
    let x = o[0] + (start % W + 0.5) * r, y = o[1] - (Math.floor(start / W) + 0.5) * r, res = 2;
    const path = [];
    for (let n = 0; n < maxSteps; n++) {
      const i = Math.floor((x - o[0]) / r), j = Math.floor((o[1] - y) / r);
      if (i < 0 || j < 0 || i >= W || j >= H) break;
      const c = j * W + i;
      if ((state[c] === 1 || state[c] === 2) && !nearGate[c]) { res = state[c]; break; }
      if (!state[c] && !nearGate[c]) { state[c] = 3; path.push(c); }
      const u = vx[c], v = vy[c], sp = Math.hypot(u, v);
      if (u === ndx || v === ndy || !(sp > 0)) break;
      const nx = x + r * u / sp, ny = y + r * v / sp;
      if (segs.some(([a, b]) => segmentsCross([x, y], [nx, ny], a, b))) { res = 1; break; }
      x = nx; y = ny;
    }
    for (const c of path) state[c] = res;
    if (nearGate[start] && !state[start]) state[start] = res;
  }
  const mask = new Uint8Array(W * H);
  let km2 = 0;
  for (let c = 0; c < W * H; c++) if (inside[c] && state[c] === 1) {
    mask[c] = 1;
    km2 += r * r / psScale([o[0] + (c % W + 0.5) * r, o[1] - (Math.floor(c / W) + 0.5) * r]) ** 2 / 1e6;
  }
  return { key, org: o, res: r, W, H, mask, km2 };
}
// A polygon (open ring) as a region for regionSum: its cells (centers inside) on a res-m grid, with true areas.
function polyRegion(poly, res, key) { return ringsRegion([poly], res, key); }
// The same for several open rings, filled even-odd (a hole is a ring inside another).
function ringsRegion(rings, res, key) {
  const ext = ol.extent.boundingExtent(rings.flat()), org = [Math.floor(ext[0] / res) * res, Math.ceil(ext[3] / res) * res];
  const W = Math.ceil((ext[2] - org[0]) / res), H = Math.ceil((org[1] - ext[1]) / res), mask = polyMask(rings.map(r => [...r, r[0]]), org, res, [0, 0, W, H]);
  let km2 = 0;
  for (let c = 0; c < W * H; c++) if (mask[c]) km2 += res * res / psScale([org[0] + (c % W + 0.5) * res, org[1] - (Math.floor(c / W) + 0.5) * res]) ** 2 / 1e6;
  return { key, org, res, W, H, mask, km2 };
}
// How many cells of a region (gateCatchment) lie inside a polygon (open ring).
function regionInPoly(reg, poly) {
  const m = polyMask([[...poly, poly[0]]], reg.org, reg.res, [0, 0, reg.W, reg.H]);
  let n = 0;
  for (let c = 0; c < m.length; c++) if (m[c] && reg.mask[c]) n++;
  return n;
}
// Total SMB (kind 'SMB') or ablation ('ablation'), Gt/yr, of one year over a region (gateCatchment); NaN outside the
// years held.
function smbOver(reg, year, kind = 'SMB', model = 'mar') {
  const m = smbModels[viewCode]?.[model];
  if (!m || year < m.years[0] || year > m.years[1]) return Promise.resolve(NaN);
  return regionSum(`${m.base}${kind === 'ablation' ? m.abl : kind}_${m.res}_${year}.tif`, reg).then(s => s * 1e-9);  // m w.e. x m2 = 1000 kg
}
// The sum over a region (gateCatchment) of a COG's full-resolution values times each pixel's true area (the map
// cell area over the scale factor squared) times the fraction of it in the region (its sub-points at the region's
// cell size, for pixels coarser than that); no data counts as 0. Cached.
function regionSum(href, reg) {
  const key = `${reg.key}|${href}`;
  if (!smbCache.has(key)) smbCache.set(key, withFreshRetry(href, async () => {
    const { levels: lv, origin: org } = await assetLevels(href), img = lv[0].img, r = lv[0].res;
    const ext = [reg.org[0], reg.org[1] - reg.H * reg.res, reg.org[0] + reg.W * reg.res, reg.org[1]];
    const win = [Math.max(0, Math.floor((ext[0] - org[0]) / r)), Math.max(0, Math.floor((org[1] - ext[3]) / r)),
      Math.min(img.getWidth(), Math.ceil((ext[2] - org[0]) / r)), Math.min(img.getHeight(), Math.ceil((org[1] - ext[1]) / r))];
    if (win[2] <= win[0] || win[3] <= win[1]) return 0;
    const wk = `${reg.key}|${org}|${r}|${win}`;
    if (!smbWeights.has(wk)) {  // each pixel: its true area times its fraction in the region
      const W = win[2] - win[0], w = new Float64Array(W * (win[3] - win[1])), n = Math.max(1, Math.ceil(r / reg.res));
      for (let k = 0; k < w.length; k++) {
        const x0 = org[0] + (win[0] + k % W) * r, y0 = org[1] - (win[1] + Math.floor(k / W)) * r;
        let hit = 0;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
          const i = Math.floor((x0 + (a + 0.5) * r / n - reg.org[0]) / reg.res), j = Math.floor((reg.org[1] - (y0 - (b + 0.5) * r / n)) / reg.res);
          if (i >= 0 && j >= 0 && i < reg.W && j < reg.H && reg.mask[j * reg.W + i]) hit++;
        }
        if (hit) w[k] = hit / (n * n) * r * r / psScale([x0 + r / 2, y0 - r / 2]) ** 2;
      }
      smbWeights.set(wk, w);
    }
    const w = smbWeights.get(wk), raw = (await img.readRasters({ window: win, samples: [0] }))[0];
    let s = 0;
    for (let k = 0; k < w.length; k++) if (w[k] && raw[k] !== -9999 && Number.isFinite(raw[k]) && Math.abs(raw[k]) < 1e30) s += raw[k] * w[k];
    return s;
  }).catch(e => { smbCache.delete(key); throw e; }));
  return smbCache.get(key);
}
