// Ice flux through a drawn profile line (a flux gate), for velocity products (vx and vy): for every date on the
// profile plot and every drawn line (not flow lines), Q = sum over the line of H (v . n) dl, with v the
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
const fluxCache = new Map();  // `${line}|${href of vx}` -> promise of { q, e, cover, side }
let fluxRows = [], fluxGeom = null, fluxTimer = 0;

const fluxLines = () => pfShownLines().filter(pl => !pl.flow);
const fluxCurves = () => pfCurves.filter(c => c.it.assets.vx && c.it.assets.vy).sort((a, b) => a.it.start - b.it.start);
const midYear = it => { const t = new Date((+it.start + +it.end) / 2), y = t.getUTCFullYear(); return y + (t - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };

// One asset's full-resolution pixels at map points (physical units, NaN = no data), read in windows of 256 points.
async function pixelsAt(a, pts) {
  const b = a['raster:bands']?.[0] || {}, { levels: lv, origin: org } = await assetLevels(a.href), img = lv[0].img, r = lv[0].res;
  const n = pts.length, v = new Float64Array(n).fill(NaN), cols = pts.map(p => Math.floor((p[0] - org[0]) / r)), rows = pts.map(p => Math.floor((org[1] - p[1]) / r));
  const tasks = [];
  for (let s = 0; s < n; s += 256) tasks.push(async () => {
    const e = Math.min(n, s + 256), cs = cols.slice(s, e), rs = rows.slice(s, e);
    const c0 = Math.max(0, Math.min(...cs)), c1 = Math.min(img.getWidth(), Math.max(...cs) + 1), r0 = Math.max(0, Math.min(...rs)), r1 = Math.min(img.getHeight(), Math.max(...rs) + 1);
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

// Samples every 25 m (at most 4000 along the line), each the pixel under it.
async function gateFlux(pl, it) {
  const bm = bmItems[viewCode], len = pfLen(pl), n = Math.min(4000, Math.ceil(len / 25)) + 1, dl = len / (n - 1);
  const d = Array.from({ length: n }, (_, k) => k * dl), pts = d.map(x => pfAt(x, pl));
  const read = (item, k) => item.assets[k] ? pixelsAt(item.assets[k], pts) : null;
  const [vx, vy, h, eh, ex, ey] = await Promise.all([read(it, 'vx'), read(it, 'vy'), read(bm, 'thickness'), read(bm, 'errbed'), read(it, 'ex'), read(it, 'ey')]);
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

// Gates closed by a basin (Greenland, Snap ticked): a drawn line is extended both ways along itself to the outer
// ring of the Mouginot and Rignot basin holding the line's middle (or an end). The ring between its ends on the
// upstream side (opposite the flow across the line; the larger part until the flux is known) and the line close
// a polygon, over which each year's SMB (the MAR 1 km collection) is summed at full resolution with
// true cell areas, in Gt/yr, and so is the ablation (runoff + evaporation/sublimation). The table and plot then add the SMB and ablation upstream and SMB minus the flux (the mass
// balance of the ice upstream, without basal melt) for each date, with the SMB of the calendar year holding
// the date's middle (GrIMP annual mosaics run December to November).
const smbModel = { base: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/MARv3.14_ERA5_', name: 'MAR v3.14 ERA5, 1 km' },  // <base><SMB or ablation>_1km_<year>.tif
  smbYears = [1940, 2025];
const smbCache = new Map(), smbWeights = new Map();  // `${polygon}|${year}|${kind}` -> promise of Gt/yr; polygon -> its pixel areas
const gateSource = new ol.source.Vector();
map.addLayer(new ol.layer.Vector({ source: gateSource, zIndex: 4, style: f => new ol.style.Style({
  stroke: new ol.style.Stroke({ color: f.get('color'), width: 1.5 }), fill: new ol.style.Fill({ color: f.get('color') + '30' }) }) }));
const shoelace = r => r.reduce((s, p, k) => { const q = r[(k + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// Where the straight line through A and B (A + t u, u the unit vector A -> B) crosses a ring: [{ k: segment
// ring[k] -> ring[k + 1], pt, t }].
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
// The snapped gate of a drawn line: the line extended both ways to the outer ring of the basin holding its
// middle (or an end), { line, idx (basin), polys: the two parts of the basin it cuts }, or null.
function snapGate(line) {
  if (viewCode !== 'EPSG:3413' || !$('pfSnap').checked || line.length !== 2) return null;
  const [A, B] = line, L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const inside = [[0.5, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]], [0, A], [1, B]].map(([f, p]) => [f * L, btBasinAt(p)]).find(([, f]) => f);
  if (!inside) { $('pfNote').textContent = 'Snap: the line is not inside a basin; it was left as drawn.'; return null; }
  const [tIn, f] = inside;
  let ring = f.getGeometry().getCoordinates().reduce((a, b) => Math.abs(shoelace(b)) > Math.abs(shoelace(a)) ? b : a);
  const last = ring[ring.length - 1];
  if (last[0] === ring[0][0] && last[1] === ring[0][1]) ring = ring.slice(0, -1);
  const xs = gateCrossings(ring, A, u), n = ring.length;
  const a = xs.filter(x => x.t < tIn).reduce((p, x) => !p || x.t > p.t ? x : p, null), b = xs.filter(x => x.t > tIn).reduce((p, x) => !p || x.t < p.t ? x : p, null);
  if (!a || !b || a.k === b.k) { $('pfNote').textContent = 'Snap: the line does not cross the basin from side to side; it was left as drawn.'; return null; }
  const walk = (s, e) => { const out = [s.pt]; for (let k = (s.k + 1) % n; ; k = (k + 1) % n) { out.push(ring[k]); if (k === e.k) break; } out.push(e.pt); return out; };
  return { line: [a.pt, b.pt], idx: f.get('idx'), polys: [walk(a, b), walk(b, a)] };
}
// The upstream part: the one holding a point 200 m off the line's middle against the flow (flowRight: the ice
// crosses to the right of A -> B), else the larger.
function gatePoly(pl, flowRight) {
  const [P1, P2] = pl.gate.polys, larger = Math.abs(shoelace(P1)) >= Math.abs(shoelace(P2)) ? P1 : P2;
  if (flowRight == null) return larger;
  const [A, B] = pl.line, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, s = flowRight ? -200 : 200;
  const T = [(A[0] + B[0]) / 2 + s * (B[1] - A[1]) / L, (A[1] + B[1]) / 2 - s * (B[0] - A[0]) / L];
  return [P1, P2].find(P => inRing(P, T)) || larger;
}
// Total SMB (kind 'SMB') or ablation ('ablation'), Gt/yr, of one year over a polygon (open ring of map points); NaN
// outside the years held.
function smbOver(poly, year, kind = 'SMB') {
  if (year < smbYears[0] || year > smbYears[1]) return Promise.resolve(NaN);
  const pk = poly.flat().map(Math.round).join(','), key = `${pk}|${year}|${kind}`;
  if (!smbCache.has(key)) smbCache.set(key, (async () => {
    const href = `${smbModel.base}${kind}_1km_${year}.tif`, { levels: lv, origin: org } = await assetLevels(href), img = lv[0].img, r = lv[0].res;
    const ext = ol.extent.boundingExtent(poly);
    const win = [Math.max(0, Math.floor((ext[0] - org[0]) / r)), Math.max(0, Math.floor((org[1] - ext[3]) / r)),
      Math.min(img.getWidth(), Math.ceil((ext[2] - org[0]) / r)), Math.min(img.getHeight(), Math.ceil((org[1] - ext[1]) / r))];
    if (!smbWeights.has(pk)) {  // each pixel inside: its true area (m2)
      const m = polyMask([[...poly, poly[0]]], org, r, win), w = new Float64Array(m.length), W = win[2] - win[0];
      for (let k = 0; k < m.length; k++) if (m[k]) w[k] = r * r / psScale([org[0] + (win[0] + k % W + 0.5) * r, org[1] - (win[1] + Math.floor(k / W) + 0.5) * r]) ** 2;
      smbWeights.set(pk, w);
    }
    const w = smbWeights.get(pk), raw = (await img.readRasters({ window: win, samples: [0] }))[0];
    let s = 0;
    for (let k = 0; k < w.length; k++) if (w[k] && raw[k] !== -9999 && Number.isFinite(raw[k])) s += raw[k] * w[k];
    return s * 1e-9;  // m w.e. x m2 = 1000 kg
  })().catch(e => { smbCache.delete(key); throw e; }));
  return smbCache.get(key);
}

// Redo the fluxes shortly after the profile plot changes (lines, dates).
function fluxSoon() { clearTimeout(fluxTimer); fluxTimer = setTimeout(refreshFlux, 300); }
async function refreshFlux() {
  const bm = bmItems[viewCode], curves = fluxCurves(), lines = fluxLines();
  $('pfSnapRow').hidden = viewCode !== 'EPSG:3413';
  gateSource.clear();
  for (const pl of lines) if (pl.gate) gateSource.addFeature(new ol.Feature({ geometry: new ol.geom.Polygon([gatePoly(pl, pl.gate.flowRight)]), color: pl.color }));
  $('pfFluxRow').hidden = !bm || !curves.length;
  $('pfFluxRow').querySelector('.note').textContent = bm ? `(${bm.name} thickness)` : '';
  const on = !$('pfFluxRow').hidden && $('pfFluxOn').checked;
  $('pfFluxBox').hidden = !on;
  if (!on) return;
  if (!lines.length) { fluxRows = []; $('pfFluxNote').textContent = 'Draw a line across the glacier (flow lines have no flux across them).'; $('pfFluxTable').tBodies[0].replaceChildren(); $('pfFluxPlot').innerHTML = ''; return; }
  $('pfFluxNote').textContent = 'Reading thickness and velocity along the line...';
  const jobs = lines.flatMap(pl => curves.map(c => {
    const key = `${pl.line.flat().join(',')}|${c.it.assets.vx.href}`;
    if (!fluxCache.has(key)) fluxCache.set(key, gateFlux(pl, c.it).catch(e => { fluxCache.delete(key); throw e; }));
    return fluxCache.get(key).then(r => ({ pl, c, ...r }));
  }));
  let res;
  try { res = await Promise.all(jobs); } catch (e) { $('pfFluxNote').textContent = `Could not compute the flux: ${e.message}`; return; }
  if (fluxCurves().length !== curves.length || fluxLines().length !== lines.length) return;  // changed meanwhile; a newer call follows
  // the gates' upstream polygons, now that the flow direction is known, and their SMB for the dates' years
  const span = curves.map(c => Math.floor(midYear(c.it))), years = [];
  for (let y = Math.min(...span); y <= Math.max(...span); y++) years.push(y);
  try {
    for (const pl of lines) {
      if (!pl.gate) continue;
      pl.gate.flowRight = res.filter(r => r.pl === pl).reduce((s, r) => s + r.q, 0) >= 0;
      const poly = gatePoly(pl, pl.gate.flowRight);
      const [v, r] = await Promise.all(['SMB', 'ablation'].map(kind => Promise.all(years.map(y => smbOver(poly, y, kind)))));
      pl.gate.smb = new Map(years.map((y, k) => [y, v[k]]));
      pl.gate.ablation = new Map(years.map((y, k) => [y, r[k]]));
      pl.gate.poly = poly;
      pl.gate.km2 = Math.abs(shoelace(poly)) / 1e6;
    }
  } catch (e) { $('pfFluxNote').textContent = `Could not read the SMB: ${e.message}`; }
  if (fluxCurves().length !== curves.length || fluxLines().length !== lines.length) return;
  gateSource.clear();
  for (const pl of lines) if (pl.gate) gateSource.addFeature(new ol.Feature({ geometry: new ol.geom.Polygon([gatePoly(pl, pl.gate.flowRight)]), color: pl.color }));
  fluxRows = res;
  const smbAt = (pl, c, what = 'smb') => pl.gate?.[what]?.get(Math.floor(midYear(c.it))) ?? NaN;
  const fmt = (v, e) => `${v.toFixed(Math.abs(v) < 1 ? 3 : 2)} ± ${e.toFixed(Math.abs(e) < 1 ? 3 : 2)}`;
  const multi = lines.length > 1;
  $('pfFluxHead').replaceChildren(...['Date', ...lines.flatMap(pl => [`flux${multi ? ` ${pl.n}` : ''}`, ...(pl.gate ? [`SMB up${multi ? ` ${pl.n}` : ''}`, `ablation up${multi ? ` ${pl.n}` : ''}`, `SMB \u2212 flux${multi ? ` ${pl.n}` : ''}`] : [])])]
    .map(t => { const th = document.createElement('th'); th.textContent = t; if (t !== 'Date') th.className = 'num'; return th; }));
  $('pfFluxTable').tBodies[0].replaceChildren(...curves.map(c => {
    const tr = document.createElement('tr'), td = t => { const x = document.createElement('td'); x.textContent = t; tr.append(x); return x; };
    td(periodLabel(c.it));
    for (const pl of lines) {
      const r = res.find(r => r.pl === pl && r.c === c), s = smbAt(pl, c);
      td(fmt(Math.abs(r.q), r.e)).className = 'num';
      const ro = smbAt(pl, c, 'ablation');
      if (pl.gate) { td(Number.isFinite(s) ? s.toFixed(2) : '').className = 'num'; td(Number.isFinite(ro) ? ro.toFixed(2) : '').className = 'num'; td(Number.isFinite(s) ? fmt(s - Math.abs(r.q), r.e) : '').className = 'num'; }
    }
    if (c.it === selected) tr.className = 'sel';
    return tr;
  }));
  const low = res.filter(r => r.cover < 0.9), sides = lines.map(pl => {
    const qs = res.filter(r => r.pl === pl).map(r => r.q), side = qs.reduce((s, q) => s + q, 0) >= 0 ? 'right' : 'left';
    return `${pfName(pl)}: ice flows to the ${side} of ${pfTag(pl, 'A')} to ${pfTag(pl, 'B')}, ${(Math.max(...res.filter(r => r.pl === pl).map(r => r.ice)) / 1e3).toFixed(1)} km of ice`;
  });
  const gates = lines.filter(pl => pl.gate).map(pl => `${pfName(pl)} closes ${Math.round(pl.gate.km2).toLocaleString('en-US')} km\u00b2 (map area) of its basin upstream`);
  $('pfFluxNote').textContent = `${sides.join('; ')}. ${gates.length ? `${gates.join('; ')}: SMB and ablation (runoff + sublimation; ${smbModel.name}) of the calendar year holding each date's middle, Gt/yr. ` : ''}Error: thickness and velocity errors, each summed as correlated along the line.`
    + (low.length ? ` Velocity covers less than 90% of the ice on ${low.length} of ${res.length} (gaps filled along the line; lowest ${Math.round(100 * Math.min(...low.map(r => r.cover)))}%).` : '');
  const xs = curves.map(c => midYear(c.it));
  const withGate = lines.some(pl => pl.gate), tag = pl => multi ? ` ${pl.n}` : '';
  const rows = lines.flatMap(pl => {
    const q = curves.map(c => Math.abs(res.find(r => r.pl === pl && r.c === c).q));
    if (!pl.gate) return [{ color: pl.color, v: q, label: withGate ? `flux${tag(pl)}` : '' }];
    return [{ color: pl.color, v: q, label: `flux${tag(pl)}` },
      { color: '#2166ac', dash: '5 3', x: years.map(y => y + 0.5), v: years.map(y => pl.gate.smb.get(y)), label: `SMB upstream${tag(pl)}` },
      { color: '#e08214', dash: '2 3', x: years.map(y => y + 0.5), v: years.map(y => pl.gate.ablation.get(y)), label: `ablation upstream${tag(pl)}` },
      { color: 'currentColor', v: curves.map((c, k) => smbAt(pl, c) - q[k]), label: `SMB \u2212 flux${tag(pl)}` }];
  });
  fluxGeom = curves.length > 1 || withGate ? miniPlot($('pfFluxPlot'), xs, rows, selected ? midYear(selected) : NaN, 'Gt/yr') : null;
  $('pfFluxPlot').hidden = !fluxGeom;
}
$('pfFluxOn').onchange = () => refreshFlux();
$('pfSnap').onchange = async () => {  // snap the drawn lines now (or leave them where they are)
  if ($('pfSnap').checked && !$('boundsOn').checked) { $('boundsOn').checked = true; await refreshBounds(); }
  if ($('pfSnap').checked && !$('pfFluxOn').checked) $('pfFluxOn').checked = true;
  for (const pl of fluxLines()) if (pl.line.length === 2) setProfileLine(pl.line, 0, pl);
  refreshFlux();
};
$('pfFluxPlot').onclick = e => {  // show that date on the map
  const t = miniPlotX($('pfFluxPlot'), fluxGeom, e), c = t != null && fluxCurves().find(c => midYear(c.it) === t);
  if (c && items.includes(c.it)) select(c.it);
};
