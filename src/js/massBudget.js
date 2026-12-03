// Mass budget (Greenland): a floating plot, over time, of the mass budget of the areas ticked in the section: all of
// Greenland, the seven Mouginot and Rignot (2019) regions, basins picked on the map, and for each flux gate (Profile:
// Ice flux through the line, with Extend the line to the basin outline) the basin upstream of it and, if ticked, its
// whole basin. Variables, as ticked: discharge through the gate (Gt/yr of ice at each velocity date on the profile
// plot; gates only), the MAR SMB and ablation (runoff + evaporation/sublimation; Gt/yr per calendar year), the mass
// balance (SMB - discharge, at the discharge dates; gates only) on the left axis, and the ICESat-2 ATL15 volume
// change since Jan 1, 2020 (km3, monthly) on the right axis. Ticked areas are outlined on the map in their colors.
// Basins, regions and Greenland use totals summed offline (tools/makeSmbBasinTotals.py --model mar, makeAtl15Layers.py
// totals); the area upstream of a gate is summed here, every cell by its true area (polySum in fluxGate.js).
// Display only: MAR, ATL15 and BedMachine are not GrIMP products, so nothing here is exported.
const mbRegions = { NW: 'north-west', NO: 'north', NE: 'north-east', CE: 'central east', SE: 'south-east', SW: 'south-west', CW: 'central west' };
const mbUrls = { mar: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json',
  is2: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-basinTotals.json',
  is2Cog: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/ATL15_GL_0332_1mo_2.5km_006_02_dh_' };
const mbVars = [['discharge', 'discharge'], ['smb', 'SMB'], ['ablation', 'ablation'], ['balance', 'mass balance (SMB − discharge)'], ['icesat', 'ICESat-2 volume change (km³, right axis)']];
const mbStyle = { discharge: { dash: [], marker: 'circle' }, smb: { dash: [7, 4] }, ablation: { dash: [2, 3] },
  balance: { dash: [], width: 2.6, marker: 'square' }, icesat: { dash: [9, 3, 2, 3], right: true } };
const mbPalette = ['#1f77b4', '#d62728', '#2ca02c', '#9467bd', '#ff7f0e', '#17becf', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22'];
let mbMar = null, mbIs2 = null, mbLoading = null, mbPick = false, mbHover = null, mbGeom = null, mbToken = 0;
const mbPicked = [];  // basin indices into data/greenlandBasins.json, in the order picked
const mbOn = new Set(['all']);  // ticked areas: 'all', region codes, 'b<index>', 'g<line>' (upstream of a gate), 'w<line>' (its whole basin)
const mbSeen = new Set();  // gates already listed (a new gate is ticked once)
const mbVarOn = new Set(['discharge', 'smb', 'balance']);
const mbSource = new ol.source.Vector();
// zIndex 4: at 5 (with the basins and grounding lines) it stopped Digitize's Ctrl-drag from moving an opened point (gpkgOpen test)
map.addLayer(new ol.layer.Vector({ source: mbSource, zIndex: 4, style: f => [
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(0, 0, 0, 0.6)', width: 4.5 }) }),
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }) })] }));

const decYear = t => { const d = new Date(t), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const mbGates = () => fluxLines().filter(pl => pl.gate);
const mbName = k => mbMar?.basins[k]?.name || `basin ${k + 1}`;
const mbBalanceNote = 'Discharge and mass balance are for gates only; ICESat-2 is the volume change since Jan 1, 2020 (km³, right axis).';
// The areas listed: { key, label, color, kind, k (basin index), pl (gate line) }; colors in list order, gates in their line's color.
function mbAreas() {
  const a = [{ key: 'all', label: 'All of Greenland', kind: 'all' }, ...Object.keys(mbMar?.regions || mbRegions).sort().map(r => ({ key: r, label: `Region ${r} (${mbRegions[r] || r})`, kind: 'region' })),
    ...mbPicked.map(k => ({ key: `b${k}`, label: mbName(k), kind: 'basin', k }))];
  a.forEach((x, i) => { x.color = mbPalette[i % mbPalette.length]; });
  for (const pl of mbGates()) {
    if (!mbSeen.has(pl.gate)) { mbSeen.add(pl.gate); mbOn.add(`g${pl.n}`); }
    a.push({ key: `g${pl.n}`, label: `Upstream of gate ${pl.n} (line ${pl.n})`, kind: 'gate', pl, color: pl.color });
    a.push({ key: `w${pl.n}`, label: `Whole basin of gate ${pl.n}: ${mbName(pl.gate.idx)}`, kind: 'basin', k: pl.gate.idx, color: pl.color, dim: true });
  }
  return a;
}

function mbLoad() {
  mbLoading ||= Promise.all([mbUrls.mar, mbUrls.is2].map(u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })))
    .then(([m, i]) => { mbMar = m; mbIs2 = i; mbRefresh(); })
    .catch(e => { mbLoading = null; $('mbNote').textContent = `Could not read the basin totals (${e.message}).`; });
  return mbLoading;
}

// The basin under a map coordinate (its feature), with Basins drawn; null if none.
function mbBasinAt(coord) {
  for (const f of boundsLayer.getSource().getFeatures()) {
    if (f.get('kind') !== 'basins' || f.get('label') || f.get('idx') == null || !ol.extent.containsCoordinate(f.getGeometry().getExtent(), coord)) continue;
    if (f.getGeometry().getCoordinates().filter(r => inRing(r, coord)).length % 2) return f;
  }
  return null;
}
// the readout's addition for a Greenland basin: its name and region
function mbNote(f) {
  const b = mbMar?.basins[f.get('idx')];
  return b ? ` ${esc(b.name)}${b.region ? ` (${b.region})` : ''}` : '';
}
function mbPickAt(coord) {
  const f = mbBasinAt(coord);
  if (!f) { $('mbNote').textContent = 'No basin there: click inside a basin outline.'; return; }
  const k = f.get('idx'), at = mbPicked.indexOf(k);
  if (at >= 0) { mbPicked.splice(at, 1); mbOn.delete(`b${k}`); } else { mbPicked.push(k); mbOn.add(`b${k}`); }
  mbRefresh();
}
function mbSetPick(on) {
  mbPick = on;
  $('mbPickBtn').textContent = on ? 'Done picking' : 'Pick basins';
  if (on) {
    if (tsMode) setTsMode(false);
    stopDraw();
    if (!$('boundsOn').checked) { $('boundsOn').checked = true; refreshBounds(); }
    $('mbNote').textContent = 'Click inside basins on the map to add them (click again to remove).';
  }
}

// Gate data for the plot: SMB and ablation of the area upstream over the years plotted, and its ICESat-2 volume
// change at every ATL15 epoch (when ticked), cached on the gate by polygon.
async function mbGateData(pl, years) {
  const poly = pl.gate.poly, key = poly.flat().map(Math.round).join(',');
  if (pl.gate.mbKey !== key) Object.assign(pl.gate, { mbKey: key, mbSmb: new Map(), mbAbl: new Map(), mbIs2: new Map() });
  const g = pl.gate, todo = [];
  for (const y of years) if (!g.mbSmb.has(y)) todo.push(Promise.all([smbOver(poly, y, 'SMB'), smbOver(poly, y, 'ablation')]).then(([s, a]) => { g.mbSmb.set(y, s); g.mbAbl.set(y, a); }));
  if (mbVarOn.has('icesat') && mbIs2) for (const t of mbIs2.times) if (!g.mbIs2.has(t)) todo.push(polySum(`${mbUrls.is2Cog}${t}.tif`, poly).then(v => g.mbIs2.set(t, v * 1e-9)));
  await Promise.all(todo);
}

// An area's series of the ticked variables: { area, v (variable), pts [[decimal year, value]], right }.
function mbAreaSeries(a) {
  const out = [], yr = y => y + 0.5, byX = (p, q) => p[0] - q[0];
  {
    const add = (v, pts) => { if (mbVarOn.has(v) && pts.length) out.push({ area: a, v, pts, right: !!mbStyle[v].right }); };
    if (a.kind === 'gate') {
      const rows = fluxRows.filter(r => r.pl === a.pl).sort((p, q) => p.c.it.start - q.c.it.start), g = a.pl.gate;
      add('discharge', rows.map(r => [midYear(r.c.it), Math.abs(r.q)]));
      add('smb', [...(g.mbSmb || [])].map(([y, v]) => [yr(y), v]).sort(byX));
      add('ablation', [...(g.mbAbl || [])].map(([y, v]) => [yr(y), v]).sort(byX));
      add('balance', rows.map(r => [midYear(r.c.it), (g.mbSmb?.get(Math.floor(midYear(r.c.it))) ?? NaN) - Math.abs(r.q)]).filter(p => Number.isFinite(p[1])));
      add('icesat', [...(g.mbIs2 || [])].map(([t, v]) => [decYear(Date.parse(t)), v]).sort(byX));
      return out;
    }
    const smb = a.kind === 'all' ? mbMar.all : a.kind === 'region' ? mbMar.regions[a.key] : mbMar.basins[a.k].total;
    const abl = a.kind === 'all' ? mbMar.ablation.all : a.kind === 'region' ? mbMar.ablation.regions[a.key] : mbMar.basins[a.k].ablation;
    add('smb', mbMar.years.map((y, i) => [yr(y), smb[i]]));
    add('ablation', mbMar.years.map((y, i) => [yr(y), abl[i]]));
    if (mbIs2) {
      const vol = a.kind === 'all' ? mbIs2.all : a.kind === 'region' ? mbIs2.regions[a.key] : mbIs2.basins[a.k].total;
      add('icesat', mbIs2.times.map((t, i) => [decYear(Date.parse(t)), vol[i]]));
    }
  }
  return out;
}
// The plotted series: those of the ticked areas.
const mbSeries = () => mbMar ? mbAreas().filter(a => mbOn.has(a.key)).flatMap(mbAreaSeries) : [];
// The plot's x range: that of the discharge and ICESat-2 dates when there are any, else of all the series.
function mbXRange(ser) {
  const dated = ser.filter(s => s.v === 'discharge' || s.v === 'balance' || s.v === 'icesat'), xr = (dated.length ? dated : ser).flatMap(s => s.pts.map(p => p[0]));
  let x0 = Math.min(...xr) - 0.3, x1 = Math.max(...xr) + 0.3;
  if (!(x1 > x0)) { x0 -= 1; x1 += 1; }
  return [x0, x1];
}

// Outlines on the map: each ticked region (its basins), picked basin and whole gate basin, in its tick's color.
function mbOutline() {
  mbSource.clear();
  const feats = boundsSets['EPSG:3413'].source.getFeatures().filter(f => f.get('kind') === 'basins' && !f.get('label') && f.get('idx') != null);
  const want = mbAreas().some(a => mbOn.has(a.key) && (a.kind === 'region' || a.kind === 'basin'));
  if (!feats.length && want && !$('boundsOn').checked) { $('boundsOn').checked = true; refreshBounds(); }  // its load outlines them
  if (!feats.length || !mbMar) return;
  for (const a of mbAreas()) {
    if (!mbOn.has(a.key) || a.kind === 'all' || a.kind === 'gate') continue;
    const ks = a.kind === 'region' ? mbMar.basins.map((b, k) => b.region === a.key ? k : -1).filter(k => k >= 0) : [a.k];
    for (const f of feats) if (ks.includes(f.get('idx'))) mbSource.addFeature(new ol.Feature({ geometry: f.getGeometry(), color: a.color }));
  }
}

async function mbRefresh() {
  const on = viewCode === 'EPSG:3413';
  $('mbSec').hidden = !on;
  if (!on) { mbSource.clear(); $('mbPlot').hidden = true; return; }
  if (!mbMar) { mbLoad(); return; }
  const token = ++mbToken;
  mbTable();
  $('mbClear').hidden = !mbPicked.length;
  if (!mbPick) $('mbNote').textContent = mbGates().length ? mbBalanceNote
    : 'For discharge and mass balance, draw a gate: Profile along a line, Ice flux through the line, Extend the line to the basin outline.';
  mbOutline();
  // the gates' upstream sums for the years plotted (the discharge dates, and 2019-2025 with ICESat-2)
  const gates = mbGates().filter(pl => mbOn.has(`g${pl.n}`) && pl.gate.poly);
  if (gates.length) {
    const ds = fluxRows.map(r => Math.floor(midYear(r.c.it)));
    let y0 = ds.length ? Math.min(...ds) : 2019, y1 = ds.length ? Math.max(...ds) : 2025;
    if (mbVarOn.has('icesat')) { y0 = Math.min(y0, 2019); y1 = Math.max(y1, 2025); }
    const years = [];
    for (let y = Math.max(y0, smbYears[0]); y <= Math.min(y1, smbYears[1]); y++) years.push(y);
    $('mbNote').textContent = 'Summing the area upstream of the gates...';
    try { await Promise.all(gates.map(pl => mbGateData(pl, years))); } catch (e) { $('mbNote').textContent = `Could not sum the upstream area: ${e.message}`; return; }
    if (token !== mbToken) return;
    if (!mbPick) $('mbNote').textContent = mbBalanceNote;
    mbTable();
  }
  if (!$('mbPlot').hidden) mbDraw();
}

// The table: a row per area (its tick, color, name), with the first ticked of SMB, ablation, mass balance and
// discharge in the shown product's year and its mean over the plotted years (all years without dated series).
function mbTable() {
  const v = ['smb', 'ablation', 'balance', 'discharge'].find(x => mbVarOn.has(x)), areas = mbAreas(), all = areas.flatMap(mbAreaSeries), shown = mbSeries();
  const y = selected ? Math.floor(midYear(selected)) : mbMar.years[mbMar.years.length - 1];
  const [x0, x1] = all.length ? mbXRange(shown.length ? shown : all) : [0, 0];
  const vName = { smb: 'SMB', ablation: 'ablation', balance: 'balance', discharge: 'discharge' };
  $('mbColYear').textContent = v ? `${vName[v]} ${y}` : '';
  $('mbColMean').textContent = v ? `mean ${Math.ceil(x0)}–${Math.floor(x1)}` : '';
  const mean = a => a.length ? a.reduce((s, q) => s + q, 0) / a.length : NaN, fmt = x => Number.isFinite(x) ? x.toFixed(Math.abs(x) < 10 ? 2 : 1) : '';
  $('mbAreas').replaceChildren(...areas.map(a => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td><input type="checkbox"></td><td><i class="btKey"></i><span></span></td><td class="num"></td><td class="num"></td><td></td>';
    const box = tr.querySelector('input');
    box.checked = mbOn.has(a.key); box.dataset.key = a.key; box.setAttribute('aria-label', `Plot ${a.label}`);
    box.onchange = () => { if (box.checked) mbOn.add(a.key); else mbOn.delete(a.key); mbRefresh(); };
    tr.querySelector('.btKey').style.background = a.color;
    if (a.dim) tr.querySelector('.btKey').style.opacity = 0.5;
    tr.querySelector('span').textContent = a.label;
    const s = v && mbAreaSeries(a).find(x => x.v === v);
    if (s) { tr.cells[2].textContent = fmt(mean(s.pts.filter(p => Math.floor(p[0]) === y).map(p => p[1]))); tr.cells[3].textContent = fmt(mean(s.pts.filter(p => p[0] >= x0 && p[0] <= x1).map(p => p[1]))); }
    if (a.key[0] === 'b') {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'link'; x.textContent = '×'; x.title = 'Remove this basin';
      x.onclick = () => { mbPicked.splice(mbPicked.indexOf(a.k), 1); mbOn.delete(a.key); mbRefresh(); };
      tr.cells[4].append(x);
    }
    return tr;
  }));
}

// The plot: Gt/yr on the left (zero line), km3 on the right when ICESat-2 is plotted; x in years. The x range is that of
// the discharge and ICESat-2 dates when there are any (SMB and ablation, back to 1940, are clipped to it).
function mbDraw(canvas = $('mbCanvas'), scale = window.devicePixelRatio || 1) {
  const W = canvas.clientWidth || 600, H = canvas.clientHeight || 285;
  canvas.width = W * scale; canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const css = getComputedStyle(document.documentElement), tok = n => css.getPropertyValue(n).trim();
  const fg = tok('--fg'), muted = tok('--muted'), line = tok('--line');
  ctx.fillStyle = tok('--panel'); ctx.fillRect(0, 0, W, H);
  ctx.font = '12px "Atkinson Hyperlegible", sans-serif'; ctx.textBaseline = 'middle';
  const ser = mbSeries();
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText('Mass budget: MAR SMB and ablation, discharge (BedMachine), ICESat-2 ATL15', 44, 12, W - 74);
  if (!ser.length) { ctx.fillStyle = muted; ctx.fillText('Tick an area and a variable in the Mass budget section.', 60, H / 2); mbGeom = null; return; }
  // legend: one entry per series, in rows under the title
  ctx.font = '11px "Atkinson Hyperlegible", sans-serif';
  const vName = { discharge: 'discharge', smb: 'SMB', ablation: 'ablation', balance: 'mass balance', icesat: 'ICESat-2 volume' };
  const aName = a => a.kind === 'region' ? a.key : a.kind === 'gate' ? `gate ${a.pl.n}` : a.key[0] === 'w' ? `basin of gate ${a.key.slice(1)}` : a.label;
  let lx = 44, ly = 28;
  const legend = ser.map(s => {
    const text = `${aName(s.area)}: ${vName[s.v]}`, w = 28 + ctx.measureText(text).width + 12;
    if (lx + w > W - 10 && lx > 44) { lx = 44; ly += 15; }
    const at = [lx, ly]; lx += w; return { s, text, at };
  });
  const T = ly + 14, B = 30, right = ser.filter(s => s.right), left = ser.filter(s => !s.right), R = right.length ? 52 : 14, ph = H - T - B;
  const [x0, x1] = mbXRange(ser);
  const inX = p => p[0] >= x0 && p[0] <= x1;
  const range = ss => {
    const v = ss.flatMap(s => s.pts.filter(inX).map(p => p[1])).filter(Number.isFinite);
    let lo = Math.min(0, ...v), hi = Math.max(0, ...v);
    if (!(hi > lo)) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.06; return [lo - pad, hi + pad];
  };
  const [l0, l1] = left.length ? range(left) : [-1, 1], [r0, r1] = right.length ? range(right) : [-1, 1];
  const L = Math.max(44, yAxisLeft(ctx, l0, l1)), pw = W - L - R;
  const X = t => L + (t - x0) / (x1 - x0) * pw, YL = v => T + (1 - (v - l0) / (l1 - l0)) * ph, YR = v => T + (1 - (v - r0) / (r1 - r0)) * ph;
  mbGeom = { x0, x1, L, pw };
  ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.fillStyle = muted; ctx.textAlign = 'right';
  if (left.length) {
    const ls = niceStep(l1 - l0, 5);
    for (let v = Math.ceil(l0 / ls) * ls; v <= l1; v += ls) { ctx.beginPath(); ctx.moveTo(L, YL(v)); ctx.lineTo(L + pw, YL(v)); ctx.stroke(); ctx.fillText(fmtVal(+v.toPrecision(6) || 0), L - 6, YL(v)); }
    ctx.strokeStyle = muted; ctx.beginPath(); ctx.moveTo(L, YL(0)); ctx.lineTo(L + pw, YL(0)); ctx.stroke();
  }
  if (right.length) { ctx.textAlign = 'left'; const rs = niceStep(r1 - r0, 5); for (let v = Math.ceil(r0 / rs) * rs; v <= r1; v += rs) ctx.fillText(fmtVal(+v.toPrecision(6) || 0), L + pw + 6, YR(v)); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.strokeStyle = line;
  const xs = niceStep(x1 - x0, 6);
  for (let v = Math.ceil(x0 / xs) * xs; v <= x1; v += xs) { const x = X(v); ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke(); ctx.fillText(String(+v.toFixed(2)), x, T + ph + 5); }
  ctx.fillStyle = fg; ctx.textBaseline = 'middle';
  if (left.length) { ctx.save(); ctx.translate(11, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Gt/yr', 0, 0); ctx.restore(); }
  if (right.length) { ctx.save(); ctx.translate(W - 8, T + ph / 2); ctx.rotate(Math.PI / 2); ctx.fillText('km³ since Jan 2020', 0, 0); ctx.restore(); }
  if (selected) { const t = midYear(selected); if (t >= x0 && t <= x1) { ctx.strokeStyle = tok('--sel'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(t), T); ctx.lineTo(X(t), T + ph); ctx.stroke(); } }
  ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.strokeRect(L, T, pw, ph);
  ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
  for (const s of ser) {
    const st = mbStyle[s.v], Y = s.right ? YR : YL, pts = s.pts.filter(inX);
    ctx.strokeStyle = s.area.color; ctx.lineWidth = st.width || 1.6; ctx.setLineDash(st.dash); ctx.globalAlpha = s.area.dim ? 0.55 : 1;
    ctx.beginPath(); pts.forEach(([t, v], k) => { if (k) ctx.lineTo(X(t), Y(v)); else ctx.moveTo(X(t), Y(v)); }); ctx.stroke();
    ctx.setLineDash([]);
    if (st.marker) for (const [t, v] of pts) { ctx.fillStyle = s.area.color; tsMarker(ctx, st.marker, X(t), Y(v), 3.5, true); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.textAlign = 'left';
  for (const { s, text, at: [x, y] } of legend) {
    const st = mbStyle[s.v];
    ctx.strokeStyle = s.area.color; ctx.lineWidth = st.width || 1.6; ctx.setLineDash(st.dash); ctx.globalAlpha = s.area.dim ? 0.55 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 22, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = fg; ctx.fillText(text, x + 26, y);
  }
  // hover: the values nearest the pointer's date
  if (mbHover != null && mbHover >= x0 && mbHover <= x1) {
    const near = ser.map(s => { const p = s.pts.reduce((a, b) => Math.abs(b[0] - mbHover) < Math.abs(a[0] - mbHover) ? b : a); return Math.abs(p[0] - mbHover) < 0.6 ? [s, p] : null; }).filter(Boolean);
    ctx.strokeStyle = muted; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(mbHover), T); ctx.lineTo(X(mbHover), T + ph); ctx.stroke(); ctx.setLineDash([]);
    const rows = near.map(([s, [t, v]]) => `${legend.find(l => l.s === s).text} ${fmtVal(+v.toPrecision(4))}${s.right ? ' km³' : ' Gt/yr'} (${t.toFixed(2)})`);
    if (rows.length) {
      const w = Math.max(...rows.map(r => ctx.measureText(r).width)) + 12, h = rows.length * 15 + 6, bx = Math.min(X(mbHover) + 8, W - w - 4);
      ctx.fillStyle = tok('--panel'); ctx.globalAlpha = 0.92; ctx.fillRect(bx, T + 4, w, h); ctx.globalAlpha = 1; ctx.strokeStyle = line; ctx.strokeRect(bx, T + 4, w, h);
      ctx.fillStyle = fg; rows.forEach((r, k) => ctx.fillText(r, bx + 6, T + 14 + 15 * k));
    }
  }
}

$('mbVars').replaceChildren(...mbVars.map(([v, label]) => {
  const lab = document.createElement('label'); lab.className = 'optrow';
  lab.innerHTML = '<input type="checkbox"><span></span>';
  const box = lab.querySelector('input'); box.checked = mbVarOn.has(v); box.dataset.v = v;
  box.onchange = () => { if (box.checked) mbVarOn.add(v); else mbVarOn.delete(v); mbRefresh(); };
  lab.querySelector('span').textContent = label;
  return lab;
}));
$('mbCanvas').onpointermove = e => { const r = $('mbCanvas').getBoundingClientRect(); mbHover = mbGeom ? mbGeom.x0 + (e.clientX - r.left - mbGeom.L) / mbGeom.pw * (mbGeom.x1 - mbGeom.x0) : null; mbDraw(); };
$('mbCanvas').onpointerleave = () => { mbHover = null; mbDraw(); };
function mbShowPlot(show) { $('mbPlot').hidden = !show; $('mbShow').textContent = show ? 'Hide plot' : 'Show plot'; if (show) mbDraw(); }
$('mbShow').onclick = () => mbShowPlot($('mbPlot').hidden);
$('mbHide').onclick = () => mbShowPlot(false);
$('mbPickBtn').onclick = () => mbSetPick(!mbPick);
$('mbClear').onclick = () => { for (const k of mbPicked) mbOn.delete(`b${k}`); mbPicked.length = 0; mbRefresh(); };
$('mbSec').addEventListener('toggle', () => { if (!$('mbSec').open && mbPick) mbSetPick(false); if ($('mbSec').open) mbRefresh(); });
floatingPlot($('mbPlot'), $('mbDrag'), $('mbSize'), () => mbDraw());
window.addEventListener('resize', () => { if (!$('mbPlot').hidden) mbDraw(); });
