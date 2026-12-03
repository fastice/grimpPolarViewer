// Mass budget (Greenland and Antarctica): a floating plot, over time, of the mass budget of the areas ticked in the
// section's table: all of Greenland and the seven Mouginot and Rignot (2019) regions, or the grounded Antarctic ice
// sheet, its three IMBIE regions and the ice shelves; basins picked on the map; and for each flux gate the
// area upstream of it and, if ticked, its whole basin. Variables, as ticked: discharge through the gate (Gt/yr of ice,
// for every velocity product of the collection on the map in the time-bar range; gates only), the MAR SMB and ablation
// (runoff + evaporation/sublimation; Gt/yr per calendar year), the mass balance (SMB - discharge, at the discharge
// dates; gates only) on the left axis, and (Greenland) the ICESat-2 ATL15 volume change since Jan 1, 2020 (km3, monthly) or the
// mass change (Gt, firn-air corrected) on the right axis, or their rates over a window (km3/yr right, Gt/yr left). Ticked areas are outlined on the map in their colors; clicking a
// legend entry hides or shows its curve.
// Gates are drawn here (Draw gate: click points across the glacier, double-click to end; + part adds another line to
// the same gate, e.g. across a second outlet; drag a vertex to move it). Each part is extended along its end segments
// to the outline of the basin the gate's first part lies in, and the parts cut the basin: what is upstream of every
// part (opposite the ice flow across it) is the gate's area. Basins, regions and Greenland use totals summed offline
// (tools/makeSmbBasinTotals.py --model mar, makeAtl15Layers.py totals); a gate's area is summed here, every cell by its
// true area (polySum in fluxGate.js), as is the flux (gateFlux, true lengths).
// Display only: MAR, ATL15 and BedMachine are not GrIMP products, so nothing here is exported.
// Per projection: the MAR totals, the area labels, and whether ICESat-2 (Greenland only) is offered.
const mbSheets = {
  'EPSG:3413': { mar: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json', all: 'All of Greenland', is2: true,
    regions: Object.fromEntries(Object.entries({ NW: 'north-west', NO: 'north', NE: 'north-east', CE: 'central east', SE: 'south-east', SW: 'south-west', CW: 'central west' }).map(([k, v]) => [k, `Region ${k} (${v})`])) },
  'EPSG:3031': { mar: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/mar-smb-ant-basinTotals.json', all: 'All of Antarctica (grounded)', is2: false,
    regions: { East: 'East Antarctica', West: 'West Antarctica', Peninsula: 'Antarctic Peninsula' }, shelves: 'Ice shelves' },
};
const mbUrls = {
  is2: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-basinTotals.json',
  is2Cog: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/ATL15_GL_0332_1mo_2.5km_006_02_dh_',
  is2Mass: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-massTotals.json',
  is2MassCog: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/ATL15_GL_0332_1mo_10km_006_02_' };
const mbVars = [['discharge', 'discharge'], ['smb', 'SMB'], ['ablation', 'ablation'], ['balance', 'mass balance (SMB − discharge)'], ['icesat', 'ICESat-2:']];
const mbStyle = { discharge: { dash: [], marker: 'circle' }, smb: { dash: [7, 4] }, ablation: { dash: [2, 3] },
  balance: { dash: [], width: 2.6, marker: 'square' }, icesat: { dash: [9, 3, 2, 3], right: true } };
const mbPalette = ['#1f77b4', '#d62728', '#2ca02c', '#9467bd', '#ff7f0e', '#17becf', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22'];
const mbGateColors = ['#ff3ea5', '#00b4ff', '#ffb000', '#7cfc00', '#c77dff'];
const mbMaxDates = 150;  // discharge for at most this many products (the newest in the time range)
let mbMar = null, mbIs2 = null, mbLoading = null, mbLoadCode = null, mbSheet = null, mbPick = false, mbHover = null, mbGeom = null, mbToken = 0, mbIs2Rate = 0, mbIs2Mass = null, mbIs2Kind = 'v';
let mbDrawI = null, mbDrawGate = null, mbGateN = 0, mbLegendHits = [], mbTrends = [];
const mbPicked = [];  // basin indices into data/greenlandBasins.json (antarcticBoundaries.json), in the order picked
const mbOn = new Set(['all']);  // ticked areas: 'all', region codes, 'b<index>', 'g<gate>' (upstream of a gate), 'w<gate>' (its whole basin)
const mbVarOn = new Set(['discharge', 'smb', 'balance']);
const mbOff = new Set();  // curves hidden from the legend: `${area key}|${variable}`
// Gates: { n, color, parts (as drawn or edited), ext (extended to the basin), idx and ring (the basin), dirs (+1: the
// ice crosses a part to its right), flux (product -> { q, e, cover, ice }), fluxKey, poly (the area upstream), km2,
// and the upstream sums mbSmb, mbAbl (year -> Gt/yr), mbIs2 (epoch -> km3), mbIs2M (epoch -> [Gt, FAC sigma]), mbKey
// (the polygon they are for) }.
const mbGateList = [];
const mbSource = new ol.source.Vector();  // outlines of the ticked regions and basins
const mbGateSource = new ol.source.Vector(), mbPartFeatures = new ol.Collection();  // gate parts (editable) and areas
// zIndex 4: at 5 (with the basins and grounding lines) it stopped Digitize's Ctrl-drag from moving an opened point (gpkgOpen test)
map.addLayer(new ol.layer.Vector({ source: mbSource, zIndex: 4, style: f => [
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(0, 0, 0, 0.6)', width: 4.5 }) }),
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }) })] }));
map.addLayer(new ol.layer.Vector({ source: mbGateSource, zIndex: 4, style: f => f.getGeometry().getType() === 'Polygon'
  ? new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 1.5 }), fill: new ol.style.Fill({ color: f.get('color') + '30' }) })
  : [new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#ffffff', width: 5 }) }), new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }),
    text: new ol.style.Text({ text: f.get('label'), placement: 'line', font: '700 12px sans-serif', fill: new ol.style.Fill({ color: '#ffffff' }), stroke: new ol.style.Stroke({ color: '#000000', width: 3 }) }) })] }));
const mbModify = new ol.interaction.Modify({ features: mbPartFeatures, condition: e => !mbDrawI && ol.events.condition.primaryAction(e) });
mbModify.on('modifyend', e => {
  const done = new Set();
  for (const f of e.features.getArray()) { const g = f.get('gate'); g.parts[f.get('part')] = f.getGeometry().getCoordinates(); done.add(g); }
  for (const g of done) mbGateUpdate(g);
});
map.addInteraction(mbModify);

const decYear = t => { const d = new Date(t), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const mbName = k => mbMar?.basins[k]?.name || `basin ${k + 1}`;
const mbBalanceNote = 'Discharge and mass balance are for gates only. ICESat-2: the volume change since Jan 1, 2020 (km³) or the mass change (Gt, corrected for firn air and bedrock uplift), on the right axis, or their rates over the window chosen (km³/yr on the right, Gt/yr on the left). Click a legend entry to hide or show its curve.';
// ICESat-2 as the volume change since 2020 (mbIs2Rate 0) or its rate over a window of mbIs2Rate months, centered on each
// epoch: (V(t + dt/2) - V(t - dt/2)) / dt, V interpolated linearly between the monthly epochs (12 months removes the
// seasonal cycle); epochs closer than dt/2 to either end have no rate.
// mbIs2Kind 'm': the firn-air corrected mass change (Gt; B. Smith's recipe, tools/makeAtl15Mass.py) instead of the volume,
// its rate (Gt/yr) on the left axis with the other fluxes.
const mbIs2Unit = () => mbIs2Kind === 'm' ? (mbIs2Rate ? 'Gt/yr' : 'Gt') : (mbIs2Rate ? 'km\u00b3/yr' : 'km\u00b3');
const mbIs2Right = () => !(mbIs2Kind === 'm' && mbIs2Rate);
function mbRate(pts, months) {
  const dt = months / 12, at = t => {
    const k = pts.findIndex(p => p[0] >= t);
    if (k < 0) return NaN;
    if (pts[k][0] === t || k === 0) return pts[k][0] === t ? pts[k][1] : NaN;
    const [a, b] = [pts[k - 1], pts[k]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  return pts.map(([t]) => [t, (at(t + dt / 2) - at(t - dt / 2)) / dt]).filter(p => Number.isFinite(p[1]));
}
// The areas listed: { key, label, color, kind, k (basin index), g (gate) }; colors in list order, gates in their own.
function mbAreas() {
  const sh = mbSheets[viewCode] || mbSheets['EPSG:3413'];
  const a = [{ key: 'all', label: sh.all, kind: 'all' }, ...Object.keys(mbMar?.regions || sh.regions).sort().map(r => ({ key: r, label: sh.regions[r] || r, kind: 'region' })),
    ...(mbMar?.shelves ? [{ key: 'shelves', label: sh.shelves, kind: 'shelves' }] : []), ...mbPicked.map(k => ({ key: `b${k}`, label: mbName(k), kind: 'basin', k }))];
  a.forEach((x, i) => { x.color = mbPalette[i % mbPalette.length]; });
  for (const g of mbGateList) {
    a.push({ key: `g${g.n}`, label: `Upstream of gate ${g.n}${g.parts.length > 1 ? ` (${g.parts.length} parts)` : ''}`, kind: 'gate', g, color: g.color });
    if (g.idx != null) a.push({ key: `w${g.n}`, label: `Whole basin of gate ${g.n}: ${mbName(g.idx)}`, kind: 'basin', k: g.idx, color: g.color, dim: true });
  }
  return a;
}

function mbLoad() {
  const code = viewCode, sh = mbSheets[code], json = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
  if (mbLoadCode !== code) { mbLoading = null; mbLoadCode = code; }
  mbLoading ||= Promise.all([json(sh.mar), sh.is2 ? json(mbUrls.is2) : null])
    .then(([m, i]) => { if (code !== viewCode) return; mbMar = m; mbIs2 = i; mbSheet = code; mbRefresh(); })
    .then(() => sh.is2 && code === viewCode ? fetch(mbUrls.is2Mass, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : null)
    .then(j => { if (code !== viewCode) return; mbIs2Mass = j; const o = $('mbIs2Mode') && [...$('mbIs2Mode').options].filter(o => o.value[0] === 'm'); o?.forEach(x => { x.disabled = !j; }); if (j && mbIs2Kind === 'm') mbRefresh(); })
    .catch(e => { mbLoading = null; mbLoadCode = null; $('mbNote').textContent = `Could not read the basin totals (${e.message}).`; });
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
// the readout's addition for a basin: its name (unless the outline has it) and region
function mbNote(f) {
  const b = mbSheet === viewCode && mbMar?.basins[f.get('idx')];
  return b ? `${b.name !== f.get('name') ? ` ${esc(b.name)}` : ''}${b.region ? ` (${b.region})` : ''}` : '';
}
function mbPickAt(coord) {
  const f = mbBasinAt(coord);
  if (!f) { $('mbNote').textContent = 'No basin there: click inside a basin outline.'; return; }
  const k = f.get('idx'), at = mbPicked.indexOf(k);
  if (at >= 0) { mbPicked.splice(at, 1); mbOn.delete(`b${k}`); } else { mbPicked.push(k); mbOn.add(`b${k}`); }
  mbRefresh();
}
function mbBasinsOn() { if (!$('boundsOn').checked) { $('boundsOn').checked = true; return refreshBounds(); } return Promise.resolve(); }
function mbSetPick(on) {
  mbPick = on;
  $('mbPickBtn').textContent = on ? 'Done picking' : 'Pick basins';
  if (on) {
    mbStopDraw();
    if (tsMode) setTsMode(false);
    stopDraw();
    mbBasinsOn();
    $('mbNote').textContent = 'Click inside basins on the map to add them (click again to remove).';
  }
}

// Drawing a gate, or another part of gate g.
function mbStartDraw(g = null) {
  mbStopDraw(); mbSetPick(false); stopDraw();
  if (tsMode) setTsMode(false);
  mbBasinsOn();
  mbDrawGate = g;
  mbDrawI = new ol.interaction.Draw({ type: 'LineString' });
  mbDrawI.on('drawend', e => { const pts = e.feature.getGeometry().getCoordinates(); setTimeout(() => mbAddPart(pts)); });
  map.addInteraction(mbDrawI);
  $('mbDrawBtn').textContent = 'Cancel drawing';
  $('mbNote').textContent = `${g ? `Another part of gate ${g.n}` : 'A gate'}: click points across the glacier (it may bend), double-click to end. It is extended along its ends to the basin outline.`;
}
function mbStopDraw() {
  if (mbDrawI) map.removeInteraction(mbDrawI);
  mbDrawI = null;
  $('mbDrawBtn').textContent = 'Draw gate';
}
function mbAddPart(pts) {
  const g0 = mbDrawGate;
  mbStopDraw(); mbDrawGate = null;
  if (pts.length < 2) return;
  let g = g0;
  if (!g) {
    g = { n: ++mbGateN, color: mbGateColors[(mbGateN - 1) % mbGateColors.length], parts: [] };
    // the first gate replaces the ice sheet in the plot: its totals (hundreds of Gt/yr) would squash the gate's curves
    if (!mbGateList.length) mbOn.delete('all');
    mbGateList.push(g); mbOn.add(`g${g.n}`);
  }
  g.parts.push(pts);
  mbGateUpdate(g);
}
function mbDeleteGate(g) {
  mbGateList.splice(mbGateList.indexOf(g), 1); mbOn.delete(`g${g.n}`); mbOn.delete(`w${g.n}`);
  mbGateFeatures(); mbRefresh();
}
// The gate features: each part (as extended; editable) and the area upstream.
function mbGateFeatures() {
  mbGateSource.clear(); mbPartFeatures.clear();
  for (const g of mbGateList) {
    (g.ext || g.parts).forEach((p, k) => {
      const f = new ol.Feature({ geometry: new ol.geom.LineString(p), gate: g, part: k, color: g.color, label: `G${g.n}${g.parts.length > 1 ? `.${k + 1}` : ''}` });
      mbGateSource.addFeature(f); mbPartFeatures.push(f);
    });
    if (g.poly && mbOn.has(`g${g.n}`)) mbGateSource.addFeature(new ol.Feature({ geometry: new ol.geom.Polygon([g.poly]), color: g.color }));
  }
}
// A gate drawn or edited: its basin and extended parts, then its discharge and upstream area.
async function mbGateUpdate(g) {
  await mbBasinsOn();
  const p0 = g.parts[0], c0 = cumDist(p0), f = mbBasinAt(alongPath(p0, c0, c0[c0.length - 1] / 2)) || mbBasinAt(p0[0]) || mbBasinAt(p0[p0.length - 1]);
  g.idx = f ? f.get('idx') : null; g.ring = f ? basinRing(f) : null;
  g.ext = g.ring ? g.parts.map(p => extendPart(g.ring, p) || p) : g.parts.map(p => p);
  g.fluxKey = null; g.poly = null;
  if (!f) $('mbNote').textContent = `Gate ${g.n} is not inside a basin: its discharge is computed, but no upstream area.`;
  mbGateFeatures();
  await mbGateFlux(g);
}
// The velocity products discharge is computed for: those of the collection on the map in the time-bar range (the
// newest mbMaxDates), if it has vx and vy.
const mbFluxItems = () => inRange().filter(it => it.assets.vx && it.assets.vy).sort((a, b) => a.start - b.start).slice(-mbMaxDates);
async function mbGateFlux(g) {
  const its = mbFluxItems(), key = its.map(it => it.id).join(',');
  if (!its.length || !bmItems[viewCode]) { g.flux ||= new Map(); mbGatePoly(g); return mbRefresh(); }
  if (g.fluxKey === key) return mbRefresh();
  g.fluxKey = key;
  const lines = g.ext.map(p => ({ line: p, cum: cumDist(p) })), res = new Map(), shown = $('title').firstChild.textContent;
  try {
    await runPool(its.map(it => () => Promise.all(lines.map(pl => {
      const ck = `${pl.line.flat().join(',')}|${it.assets.vx.href}`;
      if (!fluxCache.has(ck)) fluxCache.set(ck, gateFlux(pl, it).catch(e => { fluxCache.delete(ck); throw e; }));
      return fluxCache.get(ck);
    })).then(per => res.set(it, per))), 4, (k, r, count) => { if (g.fluxKey === key) $('mbNote').textContent = `Gate ${g.n}: discharge for ${count} of ${its.length} dates (${shown})...`; });
  } catch (e) {  // e may not be an Error (a failed tile decode); a product replaced in place can leave stale cached pieces
    console.error(e);
    $('mbNote').textContent = `Could not compute the discharge of gate ${g.n}: ${e?.message || e || 'a velocity file could not be read'}. If its files were updated recently, clear the browser's cached files and reload.`;
    g.fluxKey = null; return;
  }
  if (g.fluxKey !== key) return;
  // each part's direction: the sign of its flux summed over the dates (the ice leaves the area through every part)
  g.dirs = lines.map((_, p) => Math.sign([...res.values()].reduce((s, per) => s + per[p].q, 0)) || 1);
  g.flux = new Map([...res].map(([it, per]) => [it, { q: per.reduce((s, r, p) => s + g.dirs[p] * r.q, 0), e: per.reduce((s, r) => s + r.e, 0),
    cover: Math.min(...per.map(r => r.cover)), ice: per.reduce((s, r) => s + r.ice, 0) }]));
  const low = [...g.flux.values()].filter(r => r.cover < 0.9);
  g.note = `Gate ${g.n}: ${(Math.max(...[...g.flux.values()].map(r => r.ice)) / 1e3).toFixed(1)} km of ice, discharge from ${shown} (${its.length} dates`
    + `${inRange().filter(it => it.assets.vx).length > mbMaxDates ? `, the newest ${mbMaxDates}` : ''}), ± the BedMachine thickness and velocity errors summed as correlated`
    + (low.length ? `; velocity covers under 90% of the ice on ${low.length} dates (gaps filled along the line)` : '') + '.';
  mbGatePoly(g);
  return mbRefresh();
}
// The area upstream: the basin cut by each extended part, keeping the side the ice comes from (the larger before the
// flow is known).
function mbGatePoly(g) {
  if (!g.ring) { g.poly = null; return; }
  let poly = g.ring;
  g.ext.forEach((p, k) => {
    const i = Math.floor((p.length - 2) / 2), a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = g.dirs?.[k];
    const down = d ? [(a[0] + b[0]) / 2 + d * 200 * (b[1] - a[1]) / L, (a[1] + b[1]) / 2 - d * 200 * (b[0] - a[0]) / L] : null;
    poly = cutPolygon(poly, p, down);
  });
  g.poly = poly; g.km2 = Math.abs(shoelace(poly)) / 1e6;
  mbGateFeatures();
}

// A gate's upstream sums: SMB and ablation over the years plotted, and its ICESat-2 volume change at every ATL15
// epoch (when ticked), cached on the gate by polygon.
async function mbGateData(g, years) {
  const poly = g.poly, key = poly.flat().map(Math.round).join(',');
  if (g.mbKey !== key) Object.assign(g, { mbKey: key, mbSmb: new Map(), mbAbl: new Map(), mbIs2: new Map(), mbIs2M: new Map() });
  const todo = [];
  for (const y of years) if (!g.mbSmb.has(y)) todo.push(Promise.all([smbOver(poly, y, 'SMB'), smbOver(poly, y, 'ablation')]).then(([s, a]) => { g.mbSmb.set(y, s); g.mbAbl.set(y, a); }));
  if (mbVarOn.has('icesat') && mbIs2 && mbIs2Kind === 'v') for (const t of mbIs2.times) if (!g.mbIs2.has(t)) todo.push(polySum(`${mbUrls.is2Cog}${t}.tif`, poly).then(v => g.mbIs2.set(t, v * 1e-9)));
  // mass (kg/m2 per cell, firn-air corrected) and its FAC error, summed linearly as within a basin
  if (mbVarOn.has('icesat') && mbIs2 && mbIs2Kind === 'm') for (const t of mbIs2.times) if (!g.mbIs2M.has(t))
    todo.push(Promise.all([polySum(`${mbUrls.is2MassCog}mass_${t}.tif`, poly), polySum(`${mbUrls.is2MassCog}massfacsigma_${t}.tif`, poly)]).then(([m, e]) => g.mbIs2M.set(t, [m * 1e-12, e * 1e-12])));
  await runPool(todo.map(p => () => p), 8);
}

// An area's series of the ticked variables: { area, v (variable), pts [[decimal year, value]], right }.
function mbAreaSeries(a) {
  const out = [], yr = y => y + 0.5, byX = (p, q) => p[0] - q[0];
  const add = (v, pts) => { if (v === 'icesat' && mbIs2Rate) pts = mbRate(pts, mbIs2Rate); if (mbVarOn.has(v) && pts.length) out.push({ area: a, v, pts, right: v === 'icesat' ? mbIs2Right() : !!mbStyle[v].right }); };
  if (a.kind === 'gate') {
    const g = a.g, fl = [...(g.flux || [])].sort((p, q) => p[0].start - q[0].start);
    add('discharge', fl.map(([it, r]) => [midYear(it), r.q]));
    add('smb', [...(g.mbSmb || [])].map(([y, v]) => [yr(y), v]).sort(byX));
    add('ablation', [...(g.mbAbl || [])].map(([y, v]) => [yr(y), v]).sort(byX));
    add('balance', fl.map(([it, r]) => [midYear(it), (g.mbSmb?.get(Math.floor(midYear(it))) ?? NaN) - r.q]).filter(p => Number.isFinite(p[1])));
    if (mbIs2Kind === 'm') add('icesat', [...(g.mbIs2M || [])].map(([t, [v, e]]) => [decYear(Date.parse(t)), v, e]).sort(byX));
    else add('icesat', [...(g.mbIs2 || [])].map(([t, v]) => [decYear(Date.parse(t)), v]).sort(byX));
    return out;
  }
  const smb = a.kind === 'all' ? mbMar.all : a.kind === 'shelves' ? mbMar.shelves : a.kind === 'region' ? mbMar.regions[a.key] : mbMar.basins[a.k].total;
  const abl = a.kind === 'all' ? mbMar.ablation.all : a.kind === 'shelves' ? mbMar.ablation.shelves : a.kind === 'region' ? mbMar.ablation.regions[a.key] : mbMar.basins[a.k].ablation;
  add('smb', mbMar.years.map((y, i) => [yr(y), smb[i]]));
  add('ablation', mbMar.years.map((y, i) => [yr(y), abl[i]]));
  if (a.kind === 'shelves') return out;
  if (mbIs2Kind === 'm' && mbIs2Mass) {
    const m = a.kind === 'all' ? mbIs2Mass.all : a.kind === 'region' ? mbIs2Mass.regions[a.key] : mbIs2Mass.basins[a.k];
    if (m) add('icesat', mbIs2Mass.times.map((t, i) => [t, m.dM[i], m.sigma[i]]).filter(p => Number.isFinite(p[1])));
  } else if (mbIs2 && mbIs2Kind === 'v') {
    const vol = a.kind === 'all' ? mbIs2.all : a.kind === 'region' ? mbIs2.regions[a.key] : mbIs2.basins[a.k].total;
    add('icesat', mbIs2.times.map((t, i) => [decYear(Date.parse(t)), vol[i]]));
  }
  return out;
}
// The plotted series: those of the ticked areas, less the curves hidden from the legend (all: with them).
const mbSeries = (all = false) => mbMar ? mbAreas().filter(a => mbOn.has(a.key)).flatMap(mbAreaSeries).filter(s => all || !mbOff.has(`${s.area.key}|${s.v}`)) : [];
// The plot's x range: that of the discharge dates when there are any, else the time-bar range of the collection on
// the map (narrow the time bar to zoom the plot), else that of all the series.
function mbXRange(ser) {
  const dated = ser.filter(s => s.v === 'discharge' || s.v === 'balance'), its = inRange();
  if (!dated.length && its.length) {
    const t0 = decYear(Math.min(...its.map(it => +it.start))) - 0.3, t1 = decYear(Math.max(...its.map(it => +it.end))) + 0.3;
    if (ser.some(s => s.pts.some(p => p[0] >= t0 && p[0] <= t1))) return [t0, t1];
  }
  const xr = (dated.length ? dated : ser).flatMap(s => s.pts.map(p => p[0]));
  let x0 = Math.min(...xr) - 0.3, x1 = Math.max(...xr) + 0.3;
  if (!(x1 > x0)) { x0 -= 1; x1 += 1; }
  return [x0, x1];
}

// Outlines on the map: each ticked region (its basins), picked basin and whole gate basin, in its tick's color.
function mbOutline() {
  mbSource.clear();
  const feats = boundsSets[viewCode].source.getFeatures().filter(f => f.get('kind') === 'basins' && !f.get('label') && f.get('idx') != null);
  if (!feats.length && mbAreas().some(a => mbOn.has(a.key) && (a.kind === 'region' || a.kind === 'basin'))) mbBasinsOn();  // its load outlines them
  if (!feats.length || !mbMar) return;
  for (const a of mbAreas()) {
    if (!mbOn.has(a.key) || a.kind === 'all' || a.kind === 'gate' || a.kind === 'shelves') continue;
    const ks = a.kind === 'region' ? mbMar.basins.map((b, k) => b.region === a.key ? k : -1).filter(k => k >= 0) : [a.k];
    for (const f of feats) if (ks.includes(f.get('idx'))) mbSource.addFeature(new ol.Feature({ geometry: f.getGeometry(), color: a.color }));
  }
}

// Another ice sheet: its totals, and no areas or gates of the last.
function mbReset() {
  mbStopDraw(); mbSetPick(false); mbDrawGate = null;
  mbMar = mbIs2 = mbIs2Mass = null; mbSheet = null; mbGateN = 0;
  mbPicked.length = 0; mbGateList.length = 0; mbOff.clear(); mbOn.clear(); mbOn.add('all');
  mbSource.clear(); mbGateSource.clear(); mbPartFeatures.clear();
}
async function mbRefresh() {
  const on = !!mbSheets[viewCode];
  $('mbSec').hidden = !on;
  if (!on) { mbSource.clear(); mbGateSource.clear(); $('mbPlot').hidden = true; return; }
  if (mbSheet && mbSheet !== viewCode) mbReset();
  const is2 = $('mbVars').querySelector('input[data-v="icesat"]')?.closest('label');
  if (is2) is2.hidden = !mbSheets[viewCode].is2;
  if (!mbMar) { mbLoad(); return; }
  const token = ++mbToken;
  mbTable(); mbGateFeatures(); mbOutline();
  $('mbClear').hidden = !mbPicked.length;
  const notes = () => { if (!mbPick && !mbDrawI) $('mbNote').textContent = [mbGateList.length ? mbBalanceNote : 'For discharge and mass balance, draw a gate (Draw gate).', ...mbGateList.map(g => g.note || '')].filter(Boolean).join(' '); };
  notes();
  // discharge again when the products in the time range change (another collection, or range)
  const key = mbFluxItems().map(it => it.id).join(',');
  for (const g of mbGateList) if (key && g.fluxKey !== key && g.ext) { mbGateFlux(g); return; }
  // the gates' upstream sums: the years of the discharge (with 2019-2025 for ICESat-2), every year without discharge
  const gates = mbGateList.filter(g => mbOn.has(`g${g.n}`) && g.poly);
  if (gates.length) {
    const ds = gates.flatMap(g => [...(g.flux?.keys() || [])].map(it => Math.floor(midYear(it))));
    const sy = smbYears();
    let y0 = ds.length ? Math.min(...ds) : sy[0], y1 = ds.length ? Math.max(...ds) : sy[1];
    if (ds.length && mbVarOn.has('icesat')) { y0 = Math.min(y0, 2019); y1 = Math.max(y1, 2025); }
    const years = [];
    for (let y = Math.max(y0, sy[0]); y <= Math.min(y1, sy[1]); y++) years.push(y);
    $('mbNote').textContent = 'Summing the area upstream of the gates...';
    try { await Promise.all(gates.map(g => mbGateData(g, years))); } catch (e) { console.error(e); $('mbNote').textContent = `Could not sum the upstream area: ${e?.message || e}`; return; }
    if (token !== mbToken) return;
    notes(); mbTable();
  }
  if (!$('mbPlot').hidden) mbDraw();
}

// The table: a row per area (its tick, color, name), with the first ticked of SMB, ablation, mass balance and
// discharge in the shown product's year and its mean over the plotted years; gates add + part and delete.
function mbTable() {
  const v = ['smb', 'ablation', 'balance', 'discharge'].find(x => mbVarOn.has(x)), areas = mbAreas(), all = areas.flatMap(mbAreaSeries), shown = mbSeries();
  const y = selected ? Math.floor(midYear(selected)) : mbMar.years[mbMar.years.length - 1];
  const [x0, x1] = all.length ? mbXRange(shown.length ? shown : all) : [0, 0];
  const vName = { smb: 'SMB', ablation: 'ablation', balance: 'balance', discharge: 'discharge' };
  $('mbColYear').textContent = v ? `${vName[v]}\n${y}` : '';  // two lines: the columns are narrow
  $('mbColMean').textContent = v ? `mean\n${Math.floor(x0 + 0.3)}–${Math.floor(x1 - 0.3)}` : '';
  const mean = a => a.length ? a.reduce((s, q) => s + q, 0) / a.length : NaN, fmt = x => Number.isFinite(x) ? x.toFixed(Math.abs(x) < 10 ? 2 : 1) : '';
  const link = (text, title, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'link'; x.textContent = text; x.title = title; x.onclick = fn; return x; };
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
    if (a.key[0] === 'b') tr.cells[4].append(link('×', 'Remove this basin', () => { mbPicked.splice(mbPicked.indexOf(a.k), 1); mbOn.delete(a.key); mbRefresh(); }));
    if (a.kind === 'gate') tr.cells[4].append(link('+part', 'Draw another part of this gate (e.g. across another outlet of the basin)', () => mbStartDraw(a.g)),
      link('×', 'Delete this gate', () => mbDeleteGate(a.g)));
    return tr;
  }));
}

// Trends (Trends ticked): a least-squares fit (fitTrend, as in the time-series plot) to each curve shown, over the
// plotted years: a straight line, or with the annual cycle (for monthly curves; annual ones get a line).
const mbMs = x => { const y = Math.floor(x); return Date.UTC(y, 0, 1) + (x - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
function mbTrend(s, x0, x1) {
  const q = s.pts.filter(p => p[0] >= x0 && p[0] <= x1 && Number.isFinite(p[1])).map(([x, v]) => ({ t: mbMs(x), v }));
  let f = $('mbTrendFit').value === 'cycle' ? fitTrend(q, true) : null;
  if (!f || f.unresolved) f = fitTrend(q);
  return f;
}

// The plot: Gt/yr on the left (zero line), km3 (or km3/yr) on the right when ICESat-2 is plotted; x in years, over the
// discharge dates when there are any (the other curves clipped to them), else over every year. The legend lists every
// curve of the ticked areas; a hidden one is dimmed there and left out of the plot and its axes.
function mbDraw(canvas = $('mbCanvas'), scale = window.devicePixelRatio || 1) {
  const W = canvas.clientWidth || 600, H = canvas.clientHeight || 285;
  canvas.width = W * scale; canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const css = getComputedStyle(document.documentElement), tok = n => css.getPropertyValue(n).trim();
  const fg = tok('--fg'), muted = tok('--muted'), line = tok('--line');
  ctx.fillStyle = tok('--panel'); ctx.fillRect(0, 0, W, H);
  ctx.font = '12px "Atkinson Hyperlegible", sans-serif'; ctx.textBaseline = 'middle';
  const every = mbSeries(true), ser = every.filter(s => !mbOff.has(`${s.area.key}|${s.v}`));
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText('Mass budget: MAR SMB and ablation, discharge (BedMachine), ICESat-2 ATL15', 44, 12, W - 74);
  mbLegendHits = [];
  if (!every.length) { ctx.fillStyle = muted; ctx.fillText('Tick an area and a variable in the Mass budget section.', 60, H / 2); mbGeom = null; return; }
  // legend: one entry per curve, in rows under the title
  ctx.font = '11px "Atkinson Hyperlegible", sans-serif';
  const vName = { discharge: 'discharge', smb: 'SMB', ablation: 'ablation', balance: 'mass balance', icesat: mbIs2Kind === 'm' ? (mbIs2Rate ? 'ICESat-2 dM/dt' : 'ICESat-2 mass') : (mbIs2Rate ? 'ICESat-2 dV/dt' : 'ICESat-2 volume') };
  const aName = a => a.kind === 'region' ? a.key : a.kind === 'gate' ? `gate ${a.g.n}` : a.key[0] === 'w' ? `basin of gate ${a.key.slice(1)}` : a.label;
  const [x0, x1] = mbXRange(ser.length ? ser : every);
  mbTrends = $('mbTrend').checked ? ser.map(s => ({ s, f: mbTrend(s, x0, x1) })).filter(x => x.f) : [];
  const unitOf = s => s.v === 'icesat' ? mbIs2Unit() : 'Gt/yr';
  const trendOf = s => { const tr = mbTrends.find(x => x.s === s); if (!tr) return '';
    const d = tr.f.se > 0 ? Math.max(0, 1 - Math.floor(Math.log10(tr.f.se))) : 2;
    return ` ${tr.f.rate >= 0 ? '+' : '\u2212'}${Math.abs(tr.f.rate).toFixed(d)} \u00b1 ${tr.f.se.toFixed(d)} ${perYear(unitOf(s))}`; };
  let lx = 44, ly = 28;
  const legend = every.map(s => {
    const text = `${aName(s.area)}: ${vName[s.v]}${s.right ? ' (right axis)' : ''}${trendOf(ser.find(x => x.area.key === s.area.key && x.v === s.v))}`, w = 28 + ctx.measureText(text).width + 12;
    if (lx + w > W - 10 && lx > 44) { lx = 44; ly += 15; }
    const at = [lx, ly]; lx += w;
    mbLegendHits.push({ x: at[0] - 2, y: at[1] - 7, w: w - 8, h: 14, id: `${s.area.key}|${s.v}` });
    return { s, text, at, off: mbOff.has(`${s.area.key}|${s.v}`) };
  });
  const T = ly + 14, B = 30, right = ser.filter(s => s.right), left = ser.filter(s => !s.right), R = right.length ? 52 : 14, ph = H - T - B;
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
  if (right.length) { ctx.save(); ctx.translate(W - 8, T + ph / 2); ctx.rotate(Math.PI / 2); ctx.fillText(mbIs2Rate ? `km³/yr (${mbIs2Rate}-month change)` : `${mbIs2Unit()} since Jan 2020`, 0, 0); ctx.restore(); }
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
  for (const { s, f } of mbTrends) {  // the fits: a thin solid line in the curve's color, over the span fitted
    const Y = s.right ? YR : YL, ta = decYear(f.ta), tb = decYear(f.tb), m = f.amp !== undefined ? 200 : 1;
    ctx.strokeStyle = s.area.color; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.85; ctx.beginPath();
    for (let k = 0; k <= m; k++) { const x = ta + (tb - ta) * k / m, y = Y(f.model(mbMs(x))); if (k) ctx.lineTo(X(x), y); else ctx.moveTo(X(x), y); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.textAlign = 'left';
  for (const { s, text, at: [x, y], off } of legend) {
    const st = mbStyle[s.v];
    ctx.globalAlpha = off ? 0.3 : s.area.dim ? 0.55 : 1;
    ctx.strokeStyle = s.area.color; ctx.lineWidth = st.width || 1.6; ctx.setLineDash(st.dash);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 22, y); ctx.stroke(); ctx.setLineDash([]);
    if (st.marker) { ctx.fillStyle = s.area.color; tsMarker(ctx, st.marker, x + 11, y, 3.5, true); }  // the curve's symbol too
    ctx.fillStyle = fg; ctx.fillText(text, x + 26, y);
    if (off) { ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 26, y); ctx.lineTo(x + 26 + ctx.measureText(text).width, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // hover: the values nearest the pointer's date
  if (mbHover != null && mbHover >= x0 && mbHover <= x1) {
    const near = ser.map(s => { const p = s.pts.reduce((a, b) => Math.abs(b[0] - mbHover) < Math.abs(a[0] - mbHover) ? b : a); return Math.abs(p[0] - mbHover) < 0.6 ? [s, p] : null; }).filter(Boolean);
    ctx.strokeStyle = muted; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(mbHover), T); ctx.lineTo(X(mbHover), T + ph); ctx.stroke(); ctx.setLineDash([]);
    const rows = near.map(([s, [t, v, e]]) => {
      const err = s.v === 'discharge' || s.v === 'balance' ? [...(s.area.g?.flux || [])].find(([it]) => midYear(it) === t)?.[1].e : e;
      return `${legend.find(l => l.s === s).text} ${fmtVal(+v.toPrecision(4))}${err ? ` ± ${fmtVal(+err.toPrecision(2))}` : ''} ${unitOf(s)} (${t.toFixed(2)})`;
    });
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
  if (v === 'icesat') {  // what to plot: the volume change, or its rate over a window
    const sel = document.createElement('select'); sel.id = 'mbIs2Mode'; sel.style.width = 'auto';
    sel.title = 'ICESat-2: the volume change since Jan 1, 2020, or the mass change (corrected for firn air with GSFC-FDM v1.2.1 and for bedrock uplift; ± its error), or their rates over a window centered on each date (12 months removes the seasonal cycle)';
    const ms = [3, 6, 12, 24, 36];
    sel.append(new Option('volume since 2020 (km³)', 'v0'), ...ms.map(m => new Option(`volume rate, ${m} months (km³/yr)`, `v${m}`)),
      new Option('mass since 2020 (Gt)', 'm0'), ...ms.map(m => new Option(`mass rate, ${m} months (Gt/yr)`, `m${m}`)));
    for (const o of sel.options) if (o.value[0] === 'm') o.disabled = !mbIs2Mass;
    sel.value = `${mbIs2Kind}${mbIs2Rate}`;
    sel.onchange = () => { mbIs2Kind = sel.value[0]; mbIs2Rate = +sel.value.slice(1); mbRefresh(); };
    lab.append(sel);
  }
  return lab;
}));
const mbXY = e => { const r = $('mbCanvas').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const mbLegendAt = ([x, y]) => mbLegendHits.find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
$('mbCanvas').onpointermove = e => {
  const [x, y] = mbXY(e);
  $('mbCanvas').style.cursor = mbLegendAt([x, y]) ? 'pointer' : '';
  mbHover = mbGeom && !mbLegendAt([x, y]) ? mbGeom.x0 + (x - mbGeom.L) / mbGeom.pw * (mbGeom.x1 - mbGeom.x0) : null;
  mbDraw();
};
$('mbCanvas').onpointerleave = () => { mbHover = null; mbDraw(); };
$('mbCanvas').onclick = e => {  // a legend entry hides or shows its curve
  const h = mbLegendAt(mbXY(e));
  if (!h) return;
  if (!mbOff.delete(h.id)) mbOff.add(h.id);
  mbTable(); mbDraw();
};
function mbShowPlot(show) { $('mbPlot').hidden = !show; $('mbShow').textContent = show ? 'Hide plot' : 'Show plot'; if (show) mbDraw(); }
$('mbShow').onclick = () => mbShowPlot($('mbPlot').hidden);
$('mbTrend').onchange = $('mbTrendFit').onchange = () => mbDraw();
$('mbHide').onclick = () => mbShowPlot(false);
$('mbPickBtn').onclick = () => mbSetPick(!mbPick);
$('mbDrawBtn').onclick = () => { if (mbDrawI) { mbStopDraw(); mbDrawGate = null; mbRefresh(); } else mbStartDraw(); };
$('mbClear').onclick = () => { for (const k of mbPicked) mbOn.delete(`b${k}`); mbPicked.length = 0; mbRefresh(); };
$('mbSec').addEventListener('toggle', () => { if (!$('mbSec').open) { if (mbPick) mbSetPick(false); if (mbDrawI) mbStopDraw(); } else mbRefresh(); });
floatingPlot($('mbPlot'), $('mbDrag'), $('mbSize'), () => mbDraw());
window.addEventListener('resize', () => { if (!$('mbPlot').hidden) mbDraw(); });
