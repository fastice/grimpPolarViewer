// Mass budget (Greenland and Antarctica): a floating plot, over time, of the mass budget of the areas ticked in the
// section's table: all of Greenland and the seven Mouginot and Rignot (2019) regions, or the grounded Antarctic ice
// sheet, its three IMBIE regions and the ice shelves; glacier basins picked on the map; and for each flux gate the
// area upstream of it and, if ticked, its whole basin. Variables, as ticked: discharge through the gate (Gt/yr of ice,
// for every velocity product of the collection on the map in the time-bar range; gates only), the MAR SMB and ablation
// (runoff + evaporation/sublimation; Gt/yr per calendar year), the mass balance (SMB - discharge, at the discharge
// dates, or against the mean SMB of years chosen (mbSmbMean), e.g. for a discharge past the SMB record; gates only) on the left axis, and the ICESat-2 ATL15 volume change since Jan 1, 2020 (km3, monthly) or the
// mass change (Gt, firn-air corrected) on the right axis, or their rates over a window (km3/yr right, Gt/yr left).
// Ticked areas are outlined on the map in their colors; in the plot each has its own pane (at most three; a basin and
// its gates share one, solid, dashed and dotted in list order) and each variable a color. Clicking a legend entry hides or shows its curve.
// Gates are drawn here (Draw gate: click points across the glacier, double-click to end; + part adds another line to
// the same gate, e.g. across a second outlet; drag a vertex to move it, drag a side to add one, double-click or Alt-click
// one to delete it). Gate area (mbGateMode): by default each part is
// extended along its end segments to the outline of the basin its first part lies in (the glacier basins in
// Antarctica) and the parts cut the basin, keeping the side the flow comes from (the piece holding most of the
// catchment traced down the newest velocity product in the time range); or the flow-traced catchment itself, the
// gate as drawn (gateCatchment in fluxGate.js). The discharge is through the extended (or drawn) lines. Basins, regions and Greenland use totals summed offline (tools/makeSmbBasinTotals.py --model mar,
// makeAtl15Layers.py totals); a gate's area is summed here, every cell by its true area (regionSum), as is the flux
// (gateFlux, true lengths).
// GRACE/GRACE-FO (tools/makeGraceTotals.py): the monthly mass change since 2020.0 of the ice sheet and its regions from
// three solutions (JPL and GSFC mascons, COST-G GravIS), one color, a dash each; only for those areas, since GRACE resolves
// about 300 km, coarser than a basin. It shares ICESat-2's axis and rate window (so it needs ICESat-2's mass mode).
// Display only: MAR, ATL15, GRACE and BedMachine are not GrIMP products, so nothing here is exported.
// ICESat-2 ATL15 of an ice sheet (h: gl, aa): its volume and mass totals per basin, and the per-cell COGs (pre: their
// names' start) summed over a gate's area.
const mbIs2Urls = (h, pre) => { const u = `https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-${h}-1mo/`;
  return { is2: `${u}atl15-${h}-1mo-basinTotals.json`, is2Cog: `${u}${pre}_dh_`, is2Mass: `${u}atl15-${h}-1mo-massTotals.json`, is2MassCog: `${u}${pre}_` }; };
// Per projection: the MAR totals, the area labels, and ICESat-2's URLs.
const mbSheets = {
  'EPSG:3413': { mar: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb-basinTotals.json',
    racmo: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb/racmo-smb-basinTotals.json', all: 'All of Greenland', sheet: 'Greenland Ice Sheet (no ice caps)',
    discharge: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/discharge/discharge-basinTotals.json', gates: 'data/greenlandGates.json',
    grace: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/grace/grace-gl-massTotals.json', is2: mbIs2Urls('gl', 'ATL15_GL_0332_1mo_2.5km_006_02'),
    regions: Object.fromEntries(Object.entries({ NW: 'north-west', NO: 'north', NE: 'north-east', CE: 'central east', SE: 'south-east', SW: 'south-west', CW: 'central west' }).map(([k, v]) => [k, `Region ${k} (${v})`])) },
  'EPSG:3031': { mar: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/mar-smb-ant-basinTotals.json',
    racmo: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb-ant/racmo-smb-ant-basinTotals.json', all: 'All of Antarctica (grounded)',
    discharge: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/discharge/discharge-ase-basinTotals.json', gates: 'data/aseGates.json',  // Amundsen Sea basins only
    grace: 'https://s3.kopah.uw.edu/ianj-grimp/public/display/grace/grace-aa-massTotals.json', is2: mbIs2Urls('aa', 'ATL15_AA_0332_1mo_2.5km_006_03'),
    regions: { East: 'East Antarctica', West: 'West Antarctica', Peninsula: 'Antarctic Peninsula' }, shelves: 'Ice shelves' },
};
const mbVars = [['discharge', 'discharge'], ['smb', 'SMB'], ['ablation', 'ablation'], ['balance', 'mass balance (SMB − discharge)'], ['icesat', 'ICESat-2:'], ['grace', 'GRACE (beta; ice sheet, regions)']];
// In the plot each area has its pane and each variable its color (discharge: its gate's, as on the map; mass balance:
// the text color, thick); discharge and mass balance, at the product dates, are marked with dots.
const mbStyle = { discharge: { marker: 'circle' }, smb: { color: '#009e73' }, ablation: { color: '#8c510a' },
  balance: { width: 2.6, marker: 'circle' }, icesat: { color: '#0072b2', right: true }, grace: { color: '#cc79a7', right: true } };
// GRACE's solutions: their names and dashes (see the file's sources)
const mbGraceSrc = { jpl: { name: 'JPL', dash: [] }, gsfc: { name: 'GSFC', dash: [7, 3] }, costg: { name: 'COST-G', dash: [2, 2] } };
// a curve's name in the legend and readout: its variable, its SMB model when both are ticked, GRACE's solution
const mbCurveName = (s, vName, both) => s.b === 'grace' ? `GRACE ${mbGraceSrc[s.m]?.name ?? s.m}${s.ice ? '' : ' (ice sheet)'}`
  : `${vName[s.b]}${both && s.m ? ` (${{ mar: 'MAR', racmo: 'RACMO' }[s.m]})` : ''}`;
const mbMaxPanes = 3;  // panes in the plot: ticking an area that needs another unticks the one ticked first
const mbGateDashes = [[], [7, 4], [2, 3], [10, 3, 2, 3]];  // areas sharing a pane: solid, dashed, dotted... in list order
// an area's pane: a basin (picked, or a gate's) shares one with its gates, every other area has its own
const mbPaneKey = a => a.kind === 'gate' && a.g.idx != null ? `basin${a.g.idx}` : a.kind === 'basin' ? `basin${a.k}` : a.key;
const mbPalette = ['#1f77b4', '#d62728', '#2ca02c', '#9467bd', '#ff7f0e', '#17becf', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22'];
const mbGateColors = ['#ff3ea5', '#00b4ff', '#ffb000', '#7cfc00', '#c77dff'];
const mbMinCover = 0.8;  // a gate's date needs velocity over this fraction of its cross-section (gateFlux cover)
const mbMaxDates = 150;  // discharge for at most this many products (the newest in the time range)
let mbDis = null;  // precomputed discharge (Greenland: tools/makeDischargeTotals.py), for the area rows
let mbGrace = null;  // GRACE totals (tools/makeGraceTotals.py)
let mbModelSheet = null;  // the ice sheet the SMB model ticks were last defaulted for
let mbMar = null, mbIs2 = null, mbLoading = null, mbLoadCode = null, mbSheet = null, mbPick = false, mbHover = null, mbGeom = null, mbToken = 0, mbIs2Rate = 0, mbIs2Mass = null, mbIs2Kind = 'v';
let mbDrawI = null, mbDrawGate = null, mbGateN = 0, mbLegendHits = [], mbTrends = [], mbMeans = [];
const mbPicked = [];  // basin indices into data/greenlandBasins.json (antarcticBoundaries.json glacierBasins), in the order picked
// Basins picked and gates' basins are glacier basins: Greenland's basins, Antarctica's glacierBasins (its basins are the
// IMBIE basins, which make up the regions); their totals in the totals file under the same name.
const mbPickKind = () => viewCode === 'EPSG:3031' ? 'glacierBasins' : 'basins';
const mbBasinsOf = T => T?.[mbPickKind()];
const mbOn = new Set(['all']);
function mbTick(key) {
  mbOn.delete(key); mbOn.add(key);
  const pane = k => { const a = mbAreas().find(x => x.key === k); return a ? mbPaneKey(a) : k; };
  for (const k of [...mbOn]) if (new Set([...mbOn].map(pane)).size > mbMaxPanes) mbOn.delete(k);
}  // ticked areas: 'all', region codes, 'b<index>', 'g<gate>' (upstream of a gate), 'w<gate>' (its whole basin)
const mbVarOn = new Set(['discharge', 'smb', 'balance']);
const mbOff = new Set();  // curves hidden from the legend: `${area key}|${variable}`
// Gates: { n, color, parts (as drawn or edited), ext (the lines the flux crosses: the parts), idx and ring (the basin),
// dirs (+1: the ice crosses a part to its right), flux (product -> { q, e, cover, ice }), fluxKey, region (the
// catchment, gateCatchment), areaKey, km2, and the upstream sums mbSmb, mbAbl (year -> Gt/yr), mbIs2 (epoch -> km3),
// mbIs2M (epoch -> [Gt, FAC sigma]), mbKey (the region they are for) }.
const mbGateList = [];
const mbSource = new ol.source.Vector();  // outlines of the ticked regions and basins
const mbGateSource = new ol.source.Vector(), mbPartFeatures = new ol.Collection();  // gate parts (editable) and areas
// zIndex 4: at 5 (with the basins and grounding lines) it stopped Digitize's Ctrl-drag from moving an opened point (gpkgOpen test)
// a diagonal hatch in a color (a ticked basin's fill, so it stands out from the basin outlines around it)
const mbHatches = new Map();
function mbHatch(color) {
  if (!mbHatches.has(color)) {
    const r = Math.max(1, Math.round(window.devicePixelRatio || 1)), n = 16 * r, c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d'), lines = () => { x.beginPath(); for (const o of [-n, 0, n]) { x.moveTo(o - 1, n + 1); x.lineTo(o + n + 1, -1); } x.stroke(); };
    x.strokeStyle = '#ffffff'; x.globalAlpha = 0.5; x.lineWidth = 3.5 * r; lines();  // a light edge, so the hatch shows on any color
    x.strokeStyle = color; x.globalAlpha = 0.95; x.lineWidth = 1.8 * r; lines();
    mbHatches.set(color, x.createPattern(c, 'repeat'));
  }
  return mbHatches.get(color);
}
map.addLayer(new ol.layer.Vector({ source: mbSource, zIndex: 4, style: f => f.get('hatch') ? new ol.style.Style({ fill: new ol.style.Fill({ color: mbHatch(f.get('color')) }) }) : [
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(0, 0, 0, 0.6)', width: 4.5 }) }),
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }) })] }));
map.addLayer(new ol.layer.Vector({ source: mbGateSource, zIndex: 4, style: f => f.get('area')  // a catchment: shaded cells, then their outline
  ? ({ MultiPolygon: new ol.style.Style({ fill: new ol.style.Fill({ color: f.get('color') + '30' }) }),
      Polygon: new ol.style.Style({ fill: new ol.style.Fill({ color: f.get('color') + '30' }), stroke: new ol.style.Stroke({ color: f.get('color'), width: 1.5 }) }) })[f.getGeometry().getType()]
    || new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 1.5 }) })
  : [new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#ffffff', width: 5 }) }), new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }),
    text: new ol.style.Text({ text: f.get('label'), placement: 'line', font: '700 12px sans-serif', fill: new ol.style.Fill({ color: '#ffffff' }), stroke: new ol.style.Stroke({ color: '#000000', width: 3 }) }) }),
    vertexMarks(f.get('color'), '#ffffff')] }));
const mbModify = new ol.interaction.Modify({ features: mbPartFeatures, deleteCondition: e => !mbDrawI && !draw && vertexDelete(e),
  condition: e => !mbDrawI && !draw && ol.events.condition.primaryAction(e) });  // not while any line is drawn
mbModify.on('modifyend', e => {
  const done = new Set();
  for (const f of e.features.getArray()) { const g = f.get('gate'); g.parts[f.get('part')] = f.getGeometry().getCoordinates(); done.add(g); }
  for (const g of done) mbGateUpdate(g);
});
map.addInteraction(mbModify);
// another drawing tool (profile line, measure, box...) ends a gate being drawn, so a click never goes to both
map.getInteractions().on('add', e => { if (mbDrawI && e.element !== mbDrawI && e.element instanceof ol.interaction.Draw) { mbStopDraw(); mbDrawGate = null; $('mbNote').textContent = ''; } });

const decYear = t => { const d = new Date(t), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const mbName = k => mbBasinsOf(mbMar)?.[k]?.name || `basin ${k + 1}`;
const mbBalanceNote = 'ICESat-2: the volume change since Jan 1, 2020 (km³) or the mass change (Gt, corrected for firn air and bedrock uplift), on the right axis, or their rates over the window chosen (km³/yr on the right, Gt/yr on the left). Click a legend entry to hide or show its curve.';
// ICESat-2 as the volume change since 2020 (mbIs2Rate 0) or its rate over a window of mbIs2Rate months, centered on each
// epoch: (V(t + dt/2) - V(t - dt/2)) / dt, V interpolated linearly between the monthly epochs (12 months removes the
// seasonal cycle); epochs closer than dt/2 to either end have no rate.
// mbIs2Kind 'm': the firn-air corrected mass change (Gt; B. Smith's recipe, tools/makeAtl15Mass.py) instead of the volume,
// its rate (Gt/yr) on the left axis with the other fluxes.
const mbIs2Unit = () => mbIs2Kind === 'm' ? (mbIs2Rate ? 'Gt/yr' : 'Gt') : (mbIs2Rate ? 'km\u00b3/yr' : 'km\u00b3');
const mbIs2Right = () => !(mbIs2Kind === 'm' && mbIs2Rate);
// maxGap (years): no rate from values interpolated across a longer gap (GRACE's 2017-2018 gap between the missions)
function mbRate(pts, months, maxGap = Infinity) {
  const dt = months / 12, at = t => {
    const k = pts.findIndex(p => p[0] >= t);
    if (k < 0) return NaN;
    if (pts[k][0] === t || k === 0) return pts[k][0] === t ? pts[k][1] : NaN;
    const [a, b] = [pts[k - 1], pts[k]]; if (b[0] - a[0] > maxGap) return NaN;
    return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  return pts.map(([t]) => [t, (at(t + dt / 2) - at(t - dt / 2)) / dt]).filter(p => Number.isFinite(p[1]));
}
// The areas listed: { key, label, color, kind, k (basin index), g (gate) }; colors in list order, gates in their own.
function mbAreas() {
  const sh = mbSheets[viewCode] || mbSheets['EPSG:3413'];
  const a = [{ key: 'all', label: sh.all, kind: 'all' }, ...(sh.sheet ? [{ key: 'sheet', label: sh.sheet, kind: 'sheet' }] : []), ...Object.keys(mbMar?.regions || sh.regions).sort().map(r => ({ key: r, label: sh.regions[r] || r, kind: 'region' })),
    ...(mbMar?.shelves ? [{ key: 'shelves', label: sh.shelves, kind: 'shelves' }] : []), ...mbPicked.map(k => ({ key: `b${k}`, label: mbName(k), kind: 'basin', k }))];
  a.forEach((x, i) => { x.color = mbPalette[i % mbPalette.length]; });
  // gates under their basin: a picked basin's row, else the basin's own row (the whole basin, keyed by its first gate),
  // then theirs, indented
  const gateRow = (g, indent) => ({ key: `g${g.n}`, label: `Upstream of ${g.def ? 'default ' : ''}gate ${g.n}${g.parts.length > 1 ? ` (${g.parts.length} parts)` : ''}${g.def ? ' (beta)' : ''}`, kind: 'gate', g, color: g.color, indent });
  for (const k of mbPicked) {
    const at = a.findIndex(x => x.key === `b${k}`);
    a.splice(at + 1, 0, ...mbGateList.filter(g => g.idx === k).map(g => gateRow(g, true)));
  }
  for (const g of mbGateList) {
    if (g.idx != null && mbPicked.includes(g.idx)) continue;
    if (g.idx == null) { a.push(gateRow(g, false)); continue; }
    const same = mbGateList.filter(h => h.idx === g.idx);
    if (same[0] !== g) continue;
    a.push({ key: `w${g.n}`, label: mbName(g.idx), kind: 'basin', k: g.idx, color: g.color, dim: true }, ...same.map(h => gateRow(h, true)));
  }
  return a;
}

function mbLoad() {
  const code = `${viewCode}|${mbModelsOn()}`, sh = mbSheets[viewCode], json = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
  if (mbLoadCode !== code) { mbLoading = null; mbLoadCode = code; }
  const now = () => code === `${viewCode}|${mbModelsOn()}`, models = mbModelsOn();
  mbLoading ||= Promise.all([Promise.all(models.map(m => json(sh[m]))), sh.is2 ? json(sh.is2.is2) : null])
    .then(([ts, i]) => { if (!now()) return; mbTot = Object.fromEntries(models.map((m, k) => [m, ts[k]])); mbMar = ts[0]; mbIs2 = i; mbSheet = viewCode; mbRefresh(); })
    .then(() => sh.is2 && now() ? fetch(sh.is2.is2Mass, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : null)
    .then(j => { if (!now()) return; mbIs2Mass = j; const o = $('mbIs2Mode') && [...$('mbIs2Mode').options].filter(o => o.value[0] === 'm'); o?.forEach(x => { x.disabled = !j; }); if (j && mbIs2Kind === 'm') mbRefresh(); })
    .then(() => sh.discharge && now() ? fetch(sh.discharge, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : null)
    .then(j => { if (!now()) return; mbDis = j; if (j) mbRefresh(); })
    .then(() => sh.grace && now() ? fetch(sh.grace, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : null)
    .then(j => { if (!now()) return; mbGrace = j; if (j && mbVarOn.has('grace')) mbRefresh(); })
    .catch(e => { mbLoading = null; mbLoadCode = null; $('mbNote').textContent = `Could not read the basin totals (${e.message}).`; });
  return mbLoading;
}

// The glacier basin under a map coordinate (its feature), with Basins drawn; null if none.
const mbBasinAt = coord => basinFeatureAt(coord, mbPickKind());
// the readout's addition for a basin: its name (unless the outline has it) and region
function mbNote(f) {
  const b = mbSheet === viewCode && mbBasinsOf(mbMar)?.[f.get('idx')];
  return b ? `${b.name !== f.get('name') ? ` ${esc(b.name)}` : ''}${b.region ? ` (${b.region})` : ''}` : '';
}
function mbPickAt(coord) {
  const f = mbBasinAt(coord);
  if (!f) { $('mbNote').textContent = 'No basin there: click inside a basin outline.'; return; }
  const k = f.get('idx'), at = mbPicked.indexOf(k);
  if (at >= 0) { mbPicked.splice(at, 1); mbOn.delete(`b${k}`); mbDropDefault(k); }
  else { for (const g of mbGateList) if (g.idx === k) mbOn.delete(`w${g.n}`); mbPicked.push(k); mbTick(`b${k}`); mbAddDefault(k); }  // its gates' basin row merges into it
  mbRefresh();
}
// draw the glacier basins (and load the outlines of the regions' basins with them); resolves once they are loaded,
// also when they were already ticked but still loading (a shared link with them on restores its gates meanwhile)
function mbBasinsOn() { $('boundsOn').checked = true; return refreshBounds(); }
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
  $('mbNote').textContent = `${g ? `Another part of gate ${g.n}` : 'A gate'}: click points across the glacier (it may bend), double-click to end. ${mbGateMode() === 'basin' ? 'It is extended along its ends to the basin outline.' : 'Draw it across the whole glacier, to slow ice on both sides.'}`;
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
    g = { n: ++mbGateN, color: mbGateColors[(mbGateN - 1) % mbGateColors.length], parts: [], fresh: true };
    // the first gate replaces the ice sheet in the plot: its totals (hundreds of Gt/yr) would squash the gate's curves
    if (!mbGateList.length) mbOn.delete('all');
    mbGateList.push(g); mbTick(`g${g.n}`);
  }
  g.parts.push(pts);
  mbGateUpdate(g);
}
function mbDeleteGate(g) {
  const wasOn = mbOn.has(`w${g.n}`);
  mbGateList.splice(mbGateList.indexOf(g), 1); mbOn.delete(`g${g.n}`); mbOn.delete(`w${g.n}`);
  const next = mbGateList.find(h => h.idx === g.idx && g.idx != null);  // the basin's row is now keyed by its next gate
  if (wasOn && next) mbOn.add(`w${next.n}`);
  mbGateFeatures(); mbRefresh();
}
// A catchment (gateCatchment) on the map: its cells as row runs (shaded) and its outline (the cell edges it ends on).
function mbRegionFeatures(reg, color) {
  const { org, res: r, W, H, mask } = reg, rects = [], edges = [], at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && mask[j * W + i];
  for (let j = 0; j < H; j++) {
    const y0 = org[1] - j * r, y1 = y0 - r;
    for (let i = 0; i < W; i++) {
      if (!mask[j * W + i]) continue;
      const x0 = org[0] + i * r, x1 = x0 + r;
      if (!at(i - 1, j)) { let e = i; while (at(e, j)) e++; const xe = org[0] + e * r; rects.push([[[x0, y0], [xe, y0], [xe, y1], [x0, y1], [x0, y0]]]); }
      if (!at(i, j - 1)) edges.push([[x0, y0], [x1, y0]]);
      if (!at(i, j + 1)) edges.push([[x0, y1], [x1, y1]]);
      if (!at(i - 1, j)) edges.push([[x0, y0], [x0, y1]]);
      if (!at(i + 1, j)) edges.push([[x1, y0], [x1, y1]]);
    }
  }
  return [new ol.Feature({ geometry: new ol.geom.MultiPolygon(rects), color, area: true }), new ol.Feature({ geometry: new ol.geom.MultiLineString(edges), color, area: true })];
}
// The gate features: each part (editable) and the area upstream.
function mbGateFeatures() {
  mbGateSource.clear(); mbPartFeatures.clear();
  for (const g of mbGateList) {
    g.parts.forEach((p, k) => {
      const f = new ol.Feature({ geometry: new ol.geom.LineString(p), gate: g, part: k, color: g.color, label: `G${g.n}${g.parts.length > 1 ? `.${k + 1}` : ''}` });
      mbGateSource.addFeature(f); mbPartFeatures.push(f);
    });
    if (g.region && mbOn.has(`g${g.n}`))
      mbGateSource.addFeatures(g.poly ? [new ol.Feature({ geometry: new ol.geom.Polygon([g.poly]), color: g.color, area: true })] : mbRegionFeatures(g.region, g.color));
  }
}
// A gate drawn or edited: its basin, then its discharge and its catchment.
async function mbGateUpdate(g) {
  await mbBasinsOn();
  const p0 = g.parts[0], c0 = cumDist(p0);
  let f = mbBasinAt(alongPath(p0, c0, c0[c0.length - 1] / 2)) || mbBasinAt(p0[0]) || mbBasinAt(p0[p0.length - 1]), ring = null;
  // in Antarctica the glacier basin under most of 21 points along its first part (glacier basins are grounded ice only;
  // a gate's middle may be afloat); with none, the IMBIE basin's outline, and no basin row
  if (viewCode === 'EPSG:3031') {
    const hits = new Map();
    for (let k = 0; k <= 20; k++) { const h = mbBasinAt(alongPath(p0, c0, c0[c0.length - 1] * k / 20)); if (h) hits.set(h, (hits.get(h) || 0) + 1); }
    f = [...hits].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const r = f ? null : basinFeatureAt(alongPath(p0, c0, c0[c0.length - 1] / 2), 'basins') || basinFeatureAt(p0[0], 'basins');
    if (r) ring = basinRing(r);
  }
  g.idx = f ? f.get('idx') : null; g.ring = f ? basinRing(f) : ring;
  if (g.def) { g.idx = g.defIdx; g.ring = mbBasinRingOf(g.defIdx) || g.ring; }
  if (g.fresh) { g.fresh = false; if (g.idx != null) mbOn.delete(`b${g.idx}`); }  // a new gate: its whole basin unticked (tick it to compare)
  // the lines the discharge crosses: each part extended to the basin outline (basin mode), else as drawn
  g.ext = mbGateMode() === 'basin' && g.ring && !g.def ? g.parts.map(p => extendPart(g.ring, p) || p) : g.parts.map(p => p);
  g.fluxKey = null; g.region = null; g.areaKey = null;
  mbGateFeatures();
  await mbGateFlux(g);
}
// The velocity products discharge is computed for: those of the collection on the map in the time-bar range (the
// newest mbMaxDates), if it has vx and vy.
const mbFluxItems = () => inRange().filter(it => it.assets.vx && it.assets.vy).sort((a, b) => a.start - b.start).slice(-mbMaxDates);
// Without a velocity collection on the map, a gate's discharge and catchment come from the hemisphere's annual
// velocity collection (NSIDC-0725 in Greenland), read once.
let mbVelBack = { href: '', items: null, name: '' };
async function mbVelFallback() {
  const p = presets.find(q => q[2] === hemi && q[3] === 'Velocity' && /annual/.test(q[0]));
  if (!p) return [];
  if (mbVelBack.href !== p[1]) {
    const resp = await fetch(p[1]);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} reading ${p[1]}`);
    const rows = await parquetReadObjects({ file: await resp.arrayBuffer(), compressors });
    mbVelBack = { href: p[1], name: p[0], items: rows.map(toItem).filter(it => it.assets.vx && it.assets.vy).sort((a, b) => a.start - b.start) };
  }
  return mbVelBack.items;
}
// Default gates (beta, Greenland): per basin, a gate a fixed distance inland of its latest front where the ice is fast
// (tools/makeDefaultGates.py, data/greenlandGates.json); picking a basin adds its gate, removing the basin removes it.
// A default gate's area is no traced catchment but its basin less the ice within the gates' distance of the sea (the
// strip below the gate, floating ice, ocean): rings held in the same file.
let mbDefGates = null, mbDefGatesCode = null, mbDefGatesKm = 5, mbDefAreas = {};
const mbDefGatesLoad = () => {  // the projection's default gates: Greenland's, or the Amundsen Sea basins' (data/aseGates.json)
  if (mbDefGatesCode !== viewCode) { mbDefGatesCode = viewCode; mbDefGates = null; mbDefAreas = {}; }
  const url = mbSheets[viewCode]?.gates;
  return mbDefGates ||= !url ? Promise.resolve({}) : fetch(url).then(r => r.json()).then(j => { mbDefGatesKm = j.distanceKm; mbDefAreas = j.areas || {}; return j.basins; }).catch(() => ({}));
};
const mbBasinRingOf = k => { const f = boundsLayer.getSource().getFeatures().find(x => x.get('kind') === mbPickKind() && !x.get('label') && x.get('idx') === k); return f ? basinRing(f) : null; };
async function mbAddDefault(k) {
  if (!mbSheets[viewCode]?.gates || mbGateList.some(g => g.def && g.defIdx === k)) return;
  const parts = (await mbDefGatesLoad())[k];
  if (!parts || !mbPicked.includes(k)) return;
  const n = ++mbGateN, g = { n, color: mbGateColors[(n - 1) % mbGateColors.length], def: true, defIdx: k, idx: k,  // idx now: it shares its basin's pane
    parts: parts.map(p => Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]])) };
  mbGateList.push(g); mbTick(`g${n}`);
  mbGateUpdate(g);
}
function mbDropDefault(k) {
  for (const g of mbGateList.filter(h => h.def && h.defIdx === k)) { mbGateList.splice(mbGateList.indexOf(g), 1); mbOn.delete(`g${g.n}`); mbOn.delete(`w${g.n}`); }
  mbGateFeatures();
}
async function mbGateFlux(g) {
  let its = mbFluxItems(), shown = $('title').firstChild.textContent;
  if (!its.length && bmItems[viewCode]) { its = (await mbVelFallback().catch(e => { console.error(e); return []; })).slice(-mbMaxDates); shown = `${mbVelBack.name} (the map shows no velocity)`; }
  const key = its.map(it => it.id).join(',');
  if (!its.length || !bmItems[viewCode]) { g.flux ||= new Map(); g.note = `Gate ${g.n}: its discharge and catchment need a velocity collection on the map.`; return mbRefresh(); }
  if (g.fluxKey === key) return mbRefresh();
  g.fluxKey = key;
  const lines = g.ext.map(p => ({ line: p, cum: cumDist(p) })), res = new Map();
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
  // a date whose velocity covers under mbMinCover of the gate's cross-section (thickness x length, all parts) has no
  // discharge (no point); smaller gaps are filled along the line
  const all = [...res].map(([it, per]) => [it, { q: per.reduce((s, r, p) => s + g.dirs[p] * r.q, 0), e: per.reduce((s, r) => s + r.e, 0),
    cover: per.reduce((s, r) => s + r.readH, 0) / (per.reduce((s, r) => s + r.iceH, 0) || 1), ice: per.reduce((s, r) => s + r.ice, 0) }]);
  g.flux = new Map(all.filter(([, r]) => r.cover >= mbMinCover));
  const skip = all.length - g.flux.size, low = [...g.flux.values()].filter(r => r.cover < 0.95);
  g.note = `Gate ${g.n}: ${(Math.max(...all.map(([, r]) => r.ice)) / 1e3).toFixed(1)} km of ice, discharge from ${shown} (${its.length} dates`
    + `${inRange().filter(it => it.assets.vx).length > mbMaxDates ? `, the newest ${mbMaxDates}` : ''}), ± the BedMachine thickness and velocity errors summed as correlated`
    + (skip ? `; ${skip} date${skip > 1 ? 's' : ''} left out, velocity covering under ${mbMinCover * 100}% of the gate's cross-section (thickness × width)` : '')
    + (low.length ? `; gaps filled along the line on ${low.length} date${low.length > 1 ? 's' : ''} (${mbMinCover * 100} to 95% covered)` : '') + '.';
  // a part that ends on moving ice misses the discharge past its end (and the catchment beyond it)
  const ends = res.get(its[its.length - 1]).map(r => Math.max(...r.ends)), fast = ends.map((v, k) => [v, k]).filter(([v, k]) => v > 100 && g.ext[k] === g.parts[k]);  // parts not extended
  if (fast.length) g.note += ` The ice still moves at ${fast.map(([v, k]) => `${Math.round(v)} m/yr at an end${g.parts.length > 1 ? ` of part ${k + 1}` : ''}`).join(', ')}: draw the gate longer, to slow ice on both sides.`;
  if (g.def) g.note += ` It is the basin's default gate (beta): ${mbDefGatesKm} km inland of ${viewCode === 'EPSG:3031' ? 'the newest grounding line (NSIDC-0498)' : 'the 2020-21 fronts (NSIDC-0642)'}, the ocean and floating ice, where the ice flows faster than 100 m/yr; its area is the basin less the ice within ${mbDefGatesKm} km of the sea (the strip below the gate).`;
  await mbGateArea(g, its[its.length - 1]);
  return mbRefresh();
}
// Gate area: 'basin' (default), the basin outline cut by the extended gate, the side its traced flow comes from; or
// 'flow', the flow-traced catchment itself.
const mbGateMode = () => $('mbGateMode').value;
// the SMB models ticked (at least one): MAR and/or RACMO; their totals in mbTot, mbMar the first's (names, years)
const mbModelsOn = () => ['mar', 'racmo'].filter(m => $(`mbModel_${m}`).checked);
// The SMB model ticked by default: RACMO in Antarctica (MAR's SMB is several times RACMO's in some basins there), else MAR
const mbDefModels = () => viewCode === 'EPSG:3031' ? ['racmo'] : ['mar'];
let mbTot = {};
// The area upstream, once per gate shape, mode and product: the catchment traced down the newest velocity product in
// the time range (the ice whose flow, v at every cell, crosses the gate), then in basin mode the piece of the basin,
// cut by each extended part, holding most of it. (Testing one point beside the gate against the flux sign, v.n, picks
// the wrong piece of a long cut across a basin: Kangerlussuaq.)
async function mbGateArea(g, it) {
  const rings = g.def && (await mbDefGatesLoad(), mbDefAreas[g.defIdx]);
  if (rings) {  // a default gate: its basin less the strip below it, no tracing
    const key = `def${g.defIdx}`;
    if (g.areaKey === key) return;
    g.poly = null; g.region = ringsRegion(rings.map(r => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]])), 500, `gate:${key}`);
    g.km2 = g.region.km2; g.areaKey = key;
    g.note += ` Its area is ${Math.round(g.km2).toLocaleString('en-US')} km\u00b2.`;
    return mbGateFeatures();
  }
  const mode = g.ring && !g.def ? mbGateMode() : 'flow', key = `${g.ext.flat().map(Math.round).join(',')}|${mode}|${it.id}`;
  if (g.areaKey === key) return;
  $('mbNote').textContent = `Gate ${g.n}: tracing its catchment down the flow...`;
  try {
    const flow = await gateCatchment(g.ext, g.ring, it, `gate${g.n}:${key}`);
    g.poly = null;
    if (mode === 'basin') {
      let poly = g.ring;
      for (const p of g.ext) { const [a, b] = cutPieces(poly, p); poly = regionInPoly(flow, a) >= regionInPoly(flow, b) ? a : b; }
      g.poly = poly; g.region = polyRegion(poly, 500, `gate${g.n}:basin:${key}`);
    } else g.region = flow.km2 ? flow : null;
    g.km2 = g.region?.km2 || 0; g.areaKey = key;
  } catch (e) { console.error(e); g.region = null; $('mbNote').textContent = `Could not trace the catchment of gate ${g.n}: ${e?.message || e}`; return; }
  g.note += ` Its area, ${Math.round(g.km2).toLocaleString('en-US')} km\u00b2, is ${mode === 'basin' ? 'the part of its basin above it (the side its flow comes from)'
    : `the ${g.ring ? 'basin ' : ''}ice whose flow crosses it`} (${it.id}).`;
  mbGateFeatures();
}

// A gate's upstream sums: SMB and ablation over the years plotted, and its ICESat-2 volume change at every ATL15
// epoch (when ticked), cached on the gate by polygon.
async function mbGateData(g, years) {
  const reg = g.region, key = reg.key, U = mbSheets[viewCode].is2;
  if (g.mbKey !== key) Object.assign(g, { mbKey: key, mbSmb: {}, mbAbl: {}, mbIs2: new Map(), mbIs2M: new Map() });
  const todo = [];
  for (const m of mbModelsOn()) {  // per model: year -> Gt/yr
    const S = g.mbSmb[m] ||= new Map(), A = g.mbAbl[m] ||= new Map();
    for (const y of years) if (!S.has(y)) todo.push(Promise.all([smbOver(reg, y, 'SMB', m), smbOver(reg, y, 'ablation', m)]).then(([s, a]) => { S.set(y, s); A.set(y, a); }));
  }
  if (mbVarOn.has('icesat') && mbIs2 && mbIs2Kind === 'v') for (const t of mbIs2.times) if (!g.mbIs2.has(t)) todo.push(regionSum(`${U.is2Cog}${t}.tif`, reg).then(v => g.mbIs2.set(t, v * 1e-9)));
  // mass (kg/m2 per cell, firn-air corrected) and its FAC error, summed linearly as within a basin
  if (mbVarOn.has('icesat') && mbIs2 && mbIs2Kind === 'm') for (const t of mbIs2.times) if (!g.mbIs2M.has(t))
    todo.push(Promise.all([regionSum(`${U.is2MassCog}mass_${t}.tif`, reg), regionSum(`${U.is2MassCog}massfacsigma_${t}.tif`, reg)]).then(([m, e]) => g.mbIs2M.set(t, [m * 1e-12, e * 1e-12])));
  await runPool(todo.map(p => () => p), 8);
}

// SMB (annual totals, Gt/yr per calendar year; get(year)) at time t, linear between the years' middles, so a balance at
// any discharge date (quarterly, monthly, Dec-Nov annual) has no step at Jan 1; past the outer middles, that year's.
function mbSmbAt(get, t) {
  const y = Math.floor(t - 0.5), a = get(y), b = get(y + 1), c = get(Math.floor(t));
  return Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * (t - 0.5 - y) : Number.isFinite(c) ? c : NaN;
}
// The years of the mean SMB the balance is taken against ([first, last], option ticked), else null (each year's SMB)
const mbSmbMeanYears = () => {
  if (!$('mbSmbMean').checked) return null;
  const a = Math.round(+$('mbSmbMean0').value), b = Math.round(+$('mbSmbMean1').value);
  return Number.isFinite(a) && Number.isFinite(b) && b >= a ? [a, b] : null;
};
// The SMB a balance at time t is taken against: the mean over those years (NaN if one is missing), else mbSmbAt
function mbSmbFor(get, t, yrs = mbSmbMeanYears()) {
  if (!yrs) return mbSmbAt(get, t);
  let s = 0;
  for (let y = yrs[0]; y <= yrs[1]; y++) s += get(y);
  return s / (yrs[1] - yrs[0] + 1);
}
// An area's series of the ticked variables: { area, v (variable), pts [[decimal year, value]], right }.
// An area row's precomputed discharge (the default gates on the annual mosaics; null without it) at the products'
// mid-dates, and the balance against each SMB model's: all of Greenland's takes the models' whole SMB, peripheral ice caps
// included (they have no gates), the ice sheet's (no ice caps) the sum of its basins. annual: each year's SMB even when
// the mean SMB option is ticked (the Method comparison's trends).
function mbPreBalance(a, annual = false) {
  const D = !mbDis ? null : a.kind === 'all' || a.kind === 'sheet' ? mbDis.all : a.kind === 'region' ? mbDis.regions?.[a.key] : mbDis.basins[a.k]?.gated ? mbDis.basins[a.k].discharge : null;
  if (!D) return null;  // (the Amundsen Sea totals have basins only; a basin's year with too little velocity is null)
  const ts = mbDis.products.map(p => midYear({ start: Date.parse(p.start), end: Date.parse(p.end) + 864e5 }));
  const bal = Object.fromEntries(Object.entries(mbTot).map(([m, T]) => {
    const smb = a.kind === 'all' ? T.all : a.kind === 'sheet' ? mbSheetSum(T, 'total') : a.kind === 'region' ? T.regions[a.key] : mbBasinsOf(T)[a.k].total;
    const yrs = annual ? null : mbSmbMeanYears();
    return [m, ts.map((t, i) => [t, D[i] == null ? NaN : mbSmbFor(y => smb[T.years.indexOf(y)], t, yrs) - D[i]]).filter(p => Number.isFinite(p[1]))];
  }));
  return { dis: ts.map((t, i) => [t, D[i]]).filter(p => p[1] != null), bal };
}
// Greenland's ice sheet without its ice caps: the sum over its basins of a basin field of the SMB totals
const mbSheetSum = (T, f) => T.years.map((_, i) => T.basins.reduce((t, b) => t + (b[f] ?? b.runoff)[i], 0));
// An area row's ICESat-2 mass change [t, Gt, sigma]: all of Greenland adds the ice caps (addAtl15IceCaps.py; their
// sigma not estimated) to the ice sheet (the file's all); and a GRACE source's (the ice sheet and its regions only): in
// Greenland the sources with the ice caps (JPL, GSFC) for all of Greenland, those without (COST-G) for the ice sheet.
function mbIs2MassPts(a) {
  const m = !mbIs2Mass ? null : a.kind === 'all' || a.kind === 'sheet' ? mbIs2Mass.all : a.kind === 'region' ? mbIs2Mass.regions[a.key] : mbBasinsOf(mbIs2Mass)[a.k];
  const c = a.kind === 'all' && mbIs2Mass?.iceCaps;
  return m ? mbIs2Mass.times.map((t, i) => [t, m.dM[i] + (c ? c.dM[i] : 0), m.sigma[i]]).filter(p => Number.isFinite(p[1])) : [];
}
function mbGracePts(a, src) {
  const gl = !!mbSheets[viewCode]?.sheet;
  const g = a.kind === 'all' ? (!gl || src.iceCaps ? src.all : null) : a.kind === 'sheet' ? (src.iceCaps ? null : src.all) : a.kind === 'region' ? src.regions?.[a.key] : null;
  return g ? src.times.map((t, i) => [t, g.dM[i], g.sigma[i]]) : [];
}
function mbAreaSeries(a) {
  // a series: { area, v (its id: the variable, with ':racmo' for RACMO's), b (the variable), m (the SMB model), pts, right }
  const out = [], yr = y => y + 0.5, byX = (p, q) => p[0] - q[0];
  const add = (b, pts, m = null) => {
    if ((b === 'icesat' || b === 'grace') && mbIs2Rate) pts = mbRate(pts, mbIs2Rate, b === 'grace' ? 0.4 : Infinity);
    if (mbVarOn.has(b) && pts.length) out.push({ area: a, v: m && m !== 'mar' ? `${b}:${m}` : b, b, m, pts, right: b === 'icesat' || b === 'grace' ? mbIs2Right() : !!mbStyle[b].right });
  };
  if (a.kind === 'gate') {
    const g = a.g, fl = [...(g.flux || [])].sort((p, q) => p[0].start - q[0].start);
    add('discharge', fl.map(([it, r]) => [midYear(it), r.q]));
    for (const m of mbModelsOn()) {
      const S = g.mbSmb?.[m], A = g.mbAbl?.[m];
      add('smb', [...(S || [])].map(([y, v]) => [yr(y), v]).sort(byX), m);
      add('ablation', [...(A || [])].map(([y, v]) => [yr(y), v]).sort(byX), m);
      add('balance', fl.map(([it, r]) => [midYear(it), mbSmbFor(y => S?.get(y), midYear(it)) - r.q]).filter(p => Number.isFinite(p[1])), m);
    }
    if (mbIs2Kind === 'm') add('icesat', [...(g.mbIs2M || [])].map(([t, [v, e]]) => [decYear(Date.parse(t)), v, e]).sort(byX));
    else add('icesat', [...(g.mbIs2 || [])].map(([t, v]) => [decYear(Date.parse(t)), v]).sort(byX));
    return out;
  }
  for (const [m, T] of Object.entries(mbTot)) {
    const smb = a.kind === 'all' ? T.all : a.kind === 'sheet' ? mbSheetSum(T, 'total') : a.kind === 'shelves' ? T.shelves : a.kind === 'region' ? T.regions[a.key] : mbBasinsOf(T)[a.k].total;
    const at = T.ablation || T.runoff, abl = a.kind === 'all' ? at.all : a.kind === 'sheet' ? mbSheetSum(T, 'ablation') : a.kind === 'shelves' ? at.shelves : a.kind === 'region' ? at.regions[a.key] : mbBasinsOf(T)[a.k].ablation ?? mbBasinsOf(T)[a.k].runoff;  // RACMO Greenland: its runoff
    if (smb) add('smb', T.years.map((y, i) => [yr(y), smb[i]]), m);
    if (abl) add('ablation', T.years.map((y, i) => [yr(y), abl[i]]), m);
  }
  if (a.kind === 'shelves') return out;
  const P = mbPreBalance(a);
  if (P) {
    const n = out.length;
    add('discharge', P.dis);
    for (const [m, pts] of Object.entries(P.bal)) add('balance', pts, m);
    out.slice(n).forEach(x => { x.pre = true; });
  }
  if (mbIs2Kind === 'm' && mbIs2Mass) add('icesat', mbIs2MassPts(a));
  else if (mbIs2 && mbIs2Kind === 'v') {
    // all of Greenland: the ice sheet (its regions) and the ice caps when the file has them, else the product grid
    const sheetV = () => mbIs2.times.map((_, i) => Object.values(mbIs2.regions).reduce((t, r) => t + r[i], 0));
    const vol = a.kind === 'sheet' ? sheetV() : a.kind === 'all' ? (mbIs2.iceCaps ? sheetV().map((v, i) => v + mbIs2.iceCaps.dV[i]) : mbIs2.all)
      : a.kind === 'region' ? mbIs2.regions[a.key] : mbBasinsOf(mbIs2)[a.k].total;
    add('icesat', mbIs2.times.map((t, i) => [decYear(Date.parse(t)), vol[i]]));
  }
  if (mbGrace && mbIs2Kind === 'm') for (const [k, src] of Object.entries(mbGrace.sources)) {
    const n = out.length;
    add('grace', mbGracePts(a, src), k);
    if (out.length > n) out[n].ice = src.iceCaps;
  }
  return out;
}
// The plotted series: those of the ticked areas, less the curves hidden from the legend (all: with them).
const mbSeries = (all = false) => mbMar ? mbAreas().filter(a => mbOn.has(a.key)).flatMap(mbAreaSeries).filter(s => all || !mbOff.has(`${s.area.key}|${s.v}`)) : [];
// The plot's x range: that of the discharge dates when there are any, else the time-bar range of the collection on
// the map (narrow the time bar to zoom the plot), else that of all the series.
function mbXRange(ser) {
  const dated = ser.filter(s => s.b === 'discharge' || s.b === 'balance'), its = inRange();
  if (!dated.length && its.length) {
    const t0 = decYear(Math.min(...its.map(it => +it.start))) - 0.3, t1 = decYear(Math.max(...its.map(it => +it.end))) + 0.3;
    if (ser.some(s => s.pts.some(p => p[0] >= t0 && p[0] <= t1))) return [t0, t1];
  }
  const xr = (dated.length ? dated : ser).flatMap(s => s.pts.map(p => p[0]));
  let x0 = Math.min(...xr) - 0.3, x1 = Math.max(...xr) + 0.3;
  if (!(x1 > x0)) { x0 -= 1; x1 += 1; }
  return [x0, x1];
}

// Outlines on the map: each ticked region (its basins), picked basin and whole gate basin, in its tick's color; the
// basins (picked or a gate's whole basin) also hatched, and marked so when only one of their gates is ticked.
function mbOutline() {
  mbSource.clear();
  const of = kind => boundsSets[viewCode].source.getFeatures().filter(f => f.get('kind') === kind && !f.get('label') && f.get('idx') != null);
  const feats = of('basins'), picks = of(mbPickKind());  // the regions' basins, the glacier basins (the same in Greenland)
  const marked = a => mbOn.has(a.key) || (a.kind === 'basin' && mbGateList.some(g => g.idx === a.k && mbOn.has(`g${g.n}`)));
  if (!feats.length && mbAreas().some(a => marked(a) && (a.kind === 'region' || a.kind === 'basin'))) mbBasinsOn();  // its load outlines them
  if (!feats.length || !mbMar) return;
  for (const a of mbAreas()) {
    if (!marked(a) || a.kind === 'all' || a.kind === 'sheet' || a.kind === 'gate' || a.kind === 'shelves') continue;
    const ks = a.kind === 'region' ? mbMar.basins.map((b, k) => b.region === a.key ? k : -1).filter(k => k >= 0) : [a.k];
    for (const f of a.kind === 'region' ? feats : picks) if (ks.includes(f.get('idx'))) {
      mbSource.addFeature(new ol.Feature({ geometry: f.getGeometry(), color: a.color }));
      if (a.kind === 'basin') mbSource.addFeature(new ol.Feature({ geometry: new ol.geom.Polygon(f.getGeometry().getCoordinates()), color: a.color, hatch: true }));
    }
  }
}

// Another ice sheet: its totals, and no areas or gates of the last.
function mbReset() {
  mbStopDraw(); mbSetPick(false); mbDrawGate = null;
  mbMar = mbIs2 = mbIs2Mass = mbDis = mbGrace = null; mbTot = {}; mbSheet = null; mbGateN = 0;
  mbPicked.length = 0; mbGateList.length = 0; mbOff.clear(); mbOn.clear(); mbOn.add('all');
  mbSource.clear(); mbGateSource.clear(); mbPartFeatures.clear();
}
async function mbRefresh() {
  const on = !!mbSheets[viewCode];
  $('mbSec').hidden = !on;
  if (!on) { mbSource.clear(); mbGateSource.clear(); $('mbPlot').hidden = $('mbCompare').hidden = true; return; }
  if (mbSheet && mbSheet !== viewCode) mbReset();
  const is2 = $('mbVars').querySelector('input[data-v="icesat"]')?.closest('label');
  if (is2) is2.hidden = !mbSheets[viewCode].is2;
  const gr = $('mbVars').querySelector('input[data-v="grace"]')?.closest('label');
  if (gr) gr.hidden = !mbSheets[viewCode].grace;
  $('mbRacmoName').textContent = smbModels[viewCode].racmo.name;  // the hemisphere's RACMO
  if (mbModelSheet !== viewCode) {  // another ice sheet: its default SMB model
    mbModelSheet = viewCode;
    for (const m of ['mar', 'racmo']) $(`mbModel_${m}`).checked = mbDefModels().includes(m);
    mbMar = null; mbTot = {}; mbLoading = null; mbLoadCode = null;
  }
  if (!mbMar) { mbLoad(); return; }
  const token = ++mbToken;
  mbTable(); mbGateFeatures(); mbOutline();
  $('mbClear').hidden = !mbPicked.length;
  $('mbSaveGates').hidden = !mbGateList.length;
  const pre = mbDis && viewCode === 'EPSG:3031' ? `Discharge and mass balance of the Amundsen Sea basins (${mbDis.basins.filter(b => b.gated).map(b => b.name).join(', ')}; in italics in the table, "precomputed" in the plot) are precomputed: the default gates (beta, ${mbDefGatesKm} km inland of the newest grounding line) on the ${mbDis.products.length} ASE annual mosaics, BedMachine Antarctica thickness (made ${mbDis.made}); a year is left out where velocity covers under 80% of a basin's gate. Pick one of these basins for its row. A gate's, picked or drawn, are computed here.`
    : mbDis ? `Discharge and mass balance of ${mbSheets[viewCode].all.replace(/^All of /, '')}, its regions and basins (in italics in the table, "precomputed" in the plot) are precomputed: the default gates (beta, ${mbDefGatesKm} km inland) on the ${mbDis.products.length} NSIDC-0725 annual mosaics, BedMachine thickness (made ${mbDis.made}); a gate's, picked or drawn, are computed here.`
    : 'Discharge and mass balance are for gates only.';
  const my = mbSmbMeanYears(), sy = smbYears();
  const meanNote = !my ? '' : my[0] < sy[0] || my[1] > sy[1] ? `The mean SMB's years (${my[0]}-${my[1]}) go past the SMB record (${sy[0]}-${sy[1]}), so there is no mass balance.`
    : `Mass balance: SMB − discharge with the mean SMB of ${my[0]}-${my[1]} at every discharge date, not each year's (the Method comparison keeps each year's).`;
  const notes = () => { if (!mbPick && !mbDrawI) $('mbNote').textContent = [pre, meanNote, mbGateList.length ? mbBalanceNote : 'For a glacier\'s own discharge, draw a gate (Draw gate).', ...mbGateList.map(g => g.note || '')].filter(Boolean).join(' '); };
  notes();
  // discharge again when the products in the time range change (another collection, or range)
  const key = mbFluxItems().map(it => it.id).join(',');
  for (const g of mbGateList) if (key && g.fluxKey !== key && g.ext) { mbGateFlux(g); return; }
  // the gates' upstream sums: the years of the discharge (with 2019-2025 for ICESat-2), every year without discharge
  const gates = mbGateList.filter(g => mbOn.has(`g${g.n}`) && g.region);
  if (gates.length) {
    const ds = gates.flatMap(g => [...(g.flux?.keys() || [])].map(it => Math.floor(midYear(it))));
    let y0 = ds.length ? Math.min(...ds) : sy[0], y1 = ds.length ? Math.max(...ds) : sy[1];
    if (ds.length && mbVarOn.has('icesat')) { y0 = Math.min(y0, 2019); y1 = Math.max(y1, 2025); }
    const years = [];
    for (let y = Math.max(y0 - 1, sy[0]); y <= Math.min(y1 + 1, sy[1]); y++) years.push(y);  // a year each side: mbSmbAt; and the mean SMB's years
    if (my) for (let y = Math.max(my[0], sy[0]); y <= Math.min(my[1], sy[1]); y++) if (!years.includes(y)) years.push(y);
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
  // with both SMB models ticked, a model variable shows MAR / RACMO, each in its curve's color (as in the plot), and
  // the models' names above take the same colors
  const css = getComputedStyle(document.documentElement), fg = css.getPropertyValue('--fg').trim();
  const both = ['smb', 'ablation', 'balance'].includes(v) && mbModelsOn().length > 1;
  const colorOf = m => m === 'racmo' ? mbLighter(mbStyle[v].color || fg, css.getPropertyValue('--panel').trim()) : mbStyle[v].color || fg;
  for (const m of ['mar', 'racmo']) $(`mbModel_${m}`).closest('label').style.color = both ? colorOf(m) : '';
  const fill = (td, ss, f) => {
    if (ss[0].pre) { td.style.fontStyle = 'italic'; td.title = 'Precomputed: the default gates on the NSIDC-0725 annual mosaics'; }
    if (!both) { td.textContent = ss[0] ? fmt(f(ss[0])) : ''; return; }
    td.replaceChildren(...ss.flatMap((s, i) => { const x = document.createElement('span'); x.textContent = fmt(f(s)); x.style.color = colorOf(s.m); return i ? [' / ', x] : [x]; }));
  };
  $('mbAreas').replaceChildren(...areas.map(a => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td><input type="checkbox"></td><td><i class="btKey"></i><span></span></td><td class="num"></td><td class="num"></td><td></td>';
    const box = tr.querySelector('input');
    box.checked = mbOn.has(a.key); box.dataset.key = a.key; box.setAttribute('aria-label', `Plot ${a.label}`);
    box.onchange = () => { if (box.checked) mbTick(a.key); else mbOn.delete(a.key); mbRefresh(); };
    tr.querySelector('.btKey').style.background = a.color;
    if (a.dim) tr.querySelector('.btKey').style.opacity = 0.5;
    tr.querySelector('span').textContent = a.label;
    if (a.indent) tr.cells[0].style.paddingLeft = '1.2em';  // the tick box and the name, under the basin's
    const ss = v ? mbAreaSeries(a).filter(x => x.b === v) : [];  // one per SMB model ticked (MAR first)
    if (ss.length) {
      fill(tr.cells[2], ss, s => mean(s.pts.filter(p => Math.floor(p[0]) === y).map(p => p[1])));
      fill(tr.cells[3], ss, s => mean(s.pts.filter(p => p[0] >= x0 && p[0] <= x1).map(p => p[1])));
      if (both) for (const c of [tr.cells[2], tr.cells[3]]) c.style.whiteSpace = 'nowrap';
    }
    if (a.key[0] === 'b') tr.cells[4].append(link('×', 'Remove this basin', () => { mbPicked.splice(mbPicked.indexOf(a.k), 1); mbOn.delete(a.key); mbDropDefault(a.k); mbRefresh(); }));
    if (a.kind === 'gate') tr.cells[4].append(link('+part', 'Draw another part of this gate (e.g. across another outlet of the basin)', () => mbStartDraw(a.g)),
      link('×', 'Delete this gate', () => mbDeleteGate(a.g)));
    return tr;
  }));
  mbCompareTable();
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

// Method comparison (beta): each estimate's trend over a period for the ticked areas (the ice sheet, regions,
// picked basins), the mean of each technique's estimates, and the reconciled value, the equal-weight mean of the
// techniques ± the standard error of their means. Gravimetry: the GRACE sources; altimetry: ICESat-2 mass; input-output:
// SMB - discharge for each SMB model ticked (precomputed discharge only). The cumulative curves (GRACE, ICESat-2) get the
// slope of the Trends fit, input-output its mean over the period; an estimate counts only when its data span the period.
function mbCompareTable() {
  if ($('mbCompare').hidden || !mbMar) return;
  const x0 = +$('mbCompareFrom').value, x1 = +$('mbCompareTo').value;
  const areas = mbAreas().filter(a => mbOn.has(a.key) && ['all', 'sheet', 'region', 'basin'].includes(a.kind));
  const spans = (q, tol) => q.length > 2 && Math.min(...q.map(p => p[0])) <= x0 + tol && Math.max(...q.map(p => p[0])) >= x1 - tol;
  const inP = pts => pts.filter(p => p[0] >= x0 && p[0] <= x1 && Number.isFinite(p[1]));
  const slope = pts => { const q = inP(pts); return spans(q, 0.25) ? mbTrend({ pts: q }, x0, x1)?.rate ?? NaN : NaN; };
  const mean = v => { const f = v.filter(Number.isFinite); return f.length ? f.reduce((s, x) => s + x, 0) / f.length : NaN; };
  const ice = !!mbSheets[viewCode]?.sheet;  // Greenland: with and without the peripheral ice caps
  const rows = [];  // { name, cls, v: per area, e: per area (reconciled) }
  const est = (name, f) => { const r = { name, v: areas.map(f) }; rows.push(r); return r.v; };
  const tech = (name, parts) => { const v = areas.map((_, i) => mean(parts.map(p => p[i]))); rows.push({ name, cls: 'tech', v }); return v; };
  const g = Object.entries(mbGrace?.sources || {}).map(([k, src]) => est(`GRACE ${mbGraceSrc[k]?.name ?? k}`, a => slope(mbGracePts(a, src))));
  const gmb = tech('Gravimetry (GRACE mean)', g);
  const alt = est('Altimetry (ICESat-2)', a => slope(mbIs2MassPts(a)));
  rows[rows.length - 1].cls = 'tech';
  const io = Object.keys(mbTot).map(m => est(`Input–output, ${m === 'mar' ? 'MAR' : smbModels[viewCode].racmo.name}`, a => {
    const q = inP(mbPreBalance(a, true)?.bal[m] || []); return spans(q, 0.75) ? mean(q.map(p => p[1])) : NaN;
  }));
  const iom = tech('Input–output (mean)', io);
  const recon = areas.map((_, i) => { const t = [gmb[i], alt[i], iom[i]].filter(Number.isFinite), m = mean(t);
    return [m, t.length > 1 ? Math.sqrt(t.reduce((s, x) => s + (x - m) ** 2, 0) / (t.length - 1) / t.length) : NaN, t.length]; });
  rows.push({ name: 'Reconciled', cls: 'recon', v: recon.map(r => r[0]), e: recon.map(r => r[1]), n: recon.map(r => r[2]) });
  // the slider: over the GRACE and ICESat-2 dates, its thumbs at the period
  const ends = [...Object.values(mbGrace?.sources || {}).flatMap(src => [src.times[0], src.times.at(-1)]), ...(mbIs2Mass ? [mbIs2Mass.times[0], mbIs2Mass.times.at(-1)] : [])];
  if (ends.length) {
    const lo = Math.floor(Math.min(...ends) * 4) / 4, hi = Math.ceil(Math.max(...ends) * 4) / 4;
    for (const id of ['mbCompareR0', 'mbCompareR1']) { $(id).min = lo; $(id).max = hi; }
    $('mbCompareR0').value = x0; $('mbCompareR1').value = x1;
    const f = x => Math.min(Math.max((x - lo) / (hi - lo), 0), 1);
    Object.assign($('mbCompareSel').style, { left: `calc(7px + (100% - 14px) * ${f(x0)})`, width: `calc((100% - 14px) * ${f(x1) - f(x0)})` });
    $('mbCompareMin').textContent = Math.floor(lo); $('mbCompareMax').textContent = Math.floor(hi);
  }
  const fmt = x => Number.isFinite(x) ? (Math.round(x) === 0 && x !== 0 ? x.toFixed(1) : Math.round(x).toString()).replace('-', '−') : '';
  const head = document.createElement('tr');
  head.innerHTML = '<th>Gt/yr</th>';
  for (const a of areas) { const th = document.createElement('th'); th.className = 'num'; th.innerHTML = '<i class="btKey"></i><span></span>'; th.querySelector('.btKey').style.background = a.color; th.querySelector('span').textContent = a.kind === 'region' ? a.key : a.label; th.title = a.label; head.append(th); }
  $('mbCompareHeadRow').replaceChildren(head);
  $('mbCompareRows').replaceChildren(...rows.filter(r => r.v.some(Number.isFinite)).map(r => {
    const tr = document.createElement('tr'); if (r.cls) tr.className = r.cls;
    const td = document.createElement('td'); td.textContent = r.name; tr.append(td);
    r.v.forEach((x, i) => { const c = document.createElement('td'); c.className = 'num';
      c.textContent = fmt(x) + (r.e && Number.isFinite(r.e[i]) ? ` ± ${fmt(r.e[i])}` : '');
      if (r.n) c.title = `${r.n[i]} technique${r.n[i] === 1 ? '' : 's'}`; tr.append(c); });
    return tr;
  }));
  const fit = $('mbTrendFit').value === 'cycle' ? 'line + annual cycle' : 'straight line';
  $('mbCompareNote').textContent = [
    !areas.length ? 'Tick an area (the ice sheet, a region or a basin) in the Mass budget table.' : '',
    `GRACE and ICESat-2: the slope of a ${fit} fit (the Trends option) to the monthly mass change; input–output: the mean of the annual SMB − discharge (precomputed default gates, BedMachine thickness) over the period.`,
    'An estimate counts only when its data span the period. Reconciled: the mean of the techniques, ± the standard error of their means (not the full error).',
    Object.keys(mbTot).length < 2 && mbDis ? 'Tick both SMB models for both input–output estimates.' : '',
    !mbDis ? 'Input–output needs the precomputed discharge (Greenland only).' : '',
    ice ? 'All of Greenland includes the peripheral glaciers and ice caps: GRACE JPL and GSFC, ICESat-2 with their volume change at 850 kg/m³, input–output with the whole SMB (they have no discharge). The ice sheet row leaves them out: GRACE COST-G, ICESat-2 and SMB of the basins. Regions are the ice sheet, but GRACE\'s take in nearby ice caps. GRACE has no basin values (about 300 km resolution).' : 'GRACE has no basin values (about 300 km resolution).',
  ].filter(Boolean).join(' ');
}
function mbShowCompare(show) {
  $('mbCompare').hidden = !show;
  if (show && !$('mbCompareTo').value) {  // first time: the ICESat-2 period, to the last whole year of its mass change
    $('mbCompareFrom').value = 2019; $('mbCompareTo').value = Math.floor(mbIs2Mass?.times.at(-1) ?? new Date().getFullYear());
  }
  mbCompareTable();
}

// The plot: one pane per ticked area (at most mbMaxAreas), stacked over one time axis: Gt/yr on the left (zero line),
// km3 (or km3/yr, Gt) on the right when ICESat-2 is plotted; x in years, over the discharge dates when there are any
// (the other curves clipped to them), else over the time-bar range. Each pane's legend line names its area and lists
// its curves; a hidden one is dimmed there and left out of the plot and its axes.
let mbAutoH = null;  // the plot height last set to fit the panes ('' when the user has not resized it)
function mbFitPlot(n) {  // a taller plot for more panes, unless the user has resized it; its bottom stays put
  const plot = $('mbPlot'), wrap = $('mapwrap').getBoundingClientRect();
  if (plot.style.height && plot.style.height !== mbAutoH) return;
  const h = Math.min(wrap.height - 16, 285 + 170 * Math.max(0, n - 1));
  if (`${h}px` === plot.style.height || (!plot.style.height && n <= 1)) return;
  if (!plot.style.top || plot.style.top.startsWith('calc')) plot.style.top = `calc(100% - ${h + 30}px)`;
  else { const r = plot.getBoundingClientRect(); plot.style.top = `${Math.max(0, Math.min(r.bottom - wrap.top - h, wrap.height - h))}px`; }
  plot.style.height = mbAutoH = `${h}px`;
}
function mbDraw(canvas = $('mbCanvas'), scale = canvas.ownerDocument.defaultView?.devicePixelRatio || 1) {
  const every = mbSeries(true), ser = every.filter(s => !mbOff.has(`${s.area.key}|${s.v}`));
  const areas = mbAreas().filter(a => every.some(s => s.area.key === a.key)), groups = new Map();
  for (const a of areas) { const k = mbPaneKey(a); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a); }
  if (canvas === $('mbCanvas')) mbFitPlot(groups.size);
  const W = canvas.clientWidth || 600, H = canvas.clientHeight || 285;
  canvas.width = W * scale; canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const css = getComputedStyle(document.documentElement), tok = n => css.getPropertyValue(n).trim();
  const fg = tok('--fg'), muted = tok('--muted'), line = tok('--line');
  const both = mbModelsOn().length > 1;
  // RACMO's curves: the variable's color, lighter (mixed half with the panel)
  const colorOf = s => s.b === 'discharge' ? s.area.color : s.m === 'racmo' && both ? mbLighter(mbStyle[s.b].color || fg, tok('--panel')) : mbStyle[s.b].color || fg;
  ctx.fillStyle = tok('--panel'); ctx.fillRect(0, 0, W, H);
  // the plot's buttons (top right; none when popped out or saved): text level with them stops short of them
  const cr = canvas.getBoundingClientRect?.(), bs = cr ? [...(canvas.parentElement?.querySelectorAll('.tspop, .tskill, .tsclose') || [])].filter(b => b.offsetParent).map(b => b.getBoundingClientRect()) : [];
  const btnL = bs.length ? Math.min(...bs.map(b => b.left)) - cr.left - 6 : W - 10, btnB = bs.length ? Math.max(...bs.map(b => b.bottom)) - cr.top : 0;
  const rightAt = yy => yy - 7 < btnB ? Math.min(W - 10, btnL) : W - 10;
  ctx.font = '12px "Atkinson Hyperlegible", sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText(`Mass budget: ${mbModelsOn().map(m => smbModels[viewCode]?.[m]?.name).join(' and ')} SMB and ablation${viewCode === 'EPSG:3413' && mbModelsOn().includes('racmo') ? ' (RACMO: runoff)' : ''}, discharge (BedMachine), ICESat-2 ATL15${mbVarOn.has('grace') && mbGrace ? ', GRACE (beta)' : ''}`, 44, 12, Math.min(W - 74, rightAt(12) - 44));
  mbLegendHits = [];
  if (!every.length) { ctx.fillStyle = muted; ctx.fillText('Tick an area and a variable in the Mass budget section.', 60, H / 2); mbGeom = null; return; }
  ctx.font = '11px "Atkinson Hyperlegible", sans-serif';
  const vName = { discharge: 'discharge', smb: 'SMB', ablation: 'ablation', balance: 'mass bal.', icesat: mbIs2Kind === 'm' ? (mbIs2Rate ? 'ICESat-2 dM/dt' : 'ICESat-2 mass') : (mbIs2Rate ? 'ICESat-2 dV/dt' : 'ICESat-2 volume'), grace: 'GRACE' };
  const [x0, x1] = mbXRange(ser.length ? ser : every);
  mbTrends = $('mbTrend').checked ? ser.map(s => ({ s, f: mbTrend(s, x0, x1) })).filter(x => x.f) : [];
  const unitOf = s => s.b === 'icesat' || s.b === 'grace' ? mbIs2Unit() : 'Gt/yr';
  const trendOf = s => { const tr = s && mbTrends.find(x => x.s === s); if (!tr) return '';
    const d = tr.f.se > 0 ? Math.max(0, 1 - Math.floor(Math.log10(tr.f.se))) : 2;
    return ` ${tr.f.rate >= 0 ? '+' : '−'}${Math.abs(tr.f.rate).toFixed(d)} ± ${tr.f.se.toFixed(d)} ${perYear(unitOf(s))}`; };
  const inX = p => p[0] >= x0 && p[0] <= x1;
  // Means (ticked): each curve's mean over its points in the plotted years, drawn flat over their span
  mbMeans = $('mbMean').checked ? ser.map(s => { const v = s.pts.filter(p => inX(p) && Number.isFinite(p[1]));
    return v.length ? { s, mean: v.reduce((t, p) => t + p[1], 0) / v.length, n: v.length, ta: v[0][0], tb: v[v.length - 1][0] } : null; }).filter(Boolean) : [];
  const meanOf = s => { const m = s && mbMeans.find(x => x.s === s); return m ? ` mean ${m.mean.toFixed(Math.abs(m.mean) < 10 ? 2 : 1)} ${unitOf(s)}` : ''; };
  const statsOf = s => trendOf(s) + meanOf(s);
  const range = ss => {
    const v = ss.flatMap(s => s.pts.filter(inX).map(p => p[1])).filter(Number.isFinite);
    let lo = Math.min(0, ...v), hi = Math.max(0, ...v);
    if (!(hi > lo)) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.06; return [lo - pad, hi + pad];
  };
  // per pane: its legend (the area's name, then one entry per curve, wrapped) and its axes' ranges
  const anyRight = ser.some(s => s.right), R = anyRight ? 52 : 14, B = 24, gap = 8;
  const panes = [...groups.values()].map(as => {
    const keys = as.map(a => a.key), all = every.filter(s => keys.includes(s.area.key)), on = ser.filter(s => keys.includes(s.area.key));
    const left = on.filter(s => !s.right), right = on.filter(s => s.right);
    const ga = as.filter(a => a.kind === 'gate'), ba = as.find(a => a.kind === 'basin');
    // a gate's pane carries its basin's name, whether or not the whole basin is plotted with it
    const gs = ga.length ? `upstream of gate${ga.length > 1 ? 's' : ''} ${ga.map(a => a.g.n).join(', ')}` : '';
    const basin = ba ? ba.label : ga[0]?.g.idx != null ? mbName(ga[0].g.idx) : '';
    const label = !ga.length ? as[0].label : ba ? `${basin} and ${gs}` : basin ? `${basin}: ${gs}` : gs[0].toUpperCase() + gs.slice(1);
    return { as, keys, label, all, on, left, right, l: left.length ? range(left) : [-1, 1], r: right.length ? range(right) : [-1, 1] };
  });
  const paneOf = s => panes.find(q => q.keys.includes(s.area.key));
  const dashOf = s => { if (s.b === 'grace') return mbGraceSrc[s.m]?.dash ?? []; const q = paneOf(s); return q.keys.length > 1 ? mbGateDashes[q.keys.indexOf(s.area.key) % mbGateDashes.length] : []; };
  const rowOf = a => a.kind === 'gate' ? `gate ${a.g.n}` : ser.some(s => s.area.key === a.key && s.pre) ? 'basin (precomputed)' : 'basin';  // its discharge and balance
  const L = Math.max(44, ...panes.map(q => yAxisLeft(ctx, ...q.l))), pw = W - L - R;
  // Legend rows, measured from the top of the pane's legend (dy). A pane of one area lists its curves after its name.
  // A basin with its gates gets a table under its name: the variables as column headings, a row per area (named at
  // the left) holding each curve's line (and its trend); when that is too wide, a row per area of named curves, wrapped.
  panes.forEach((q, k) => {
    const lim = ly => k ? W - 10 : rightAt(26 + ly);  // the first pane's legend starts level with the buttons
    ctx.font = '600 11px "Atkinson Hyperlegible", sans-serif';
    q.labelMax = lim(0) - L - 13 * q.as.length;
    const titleW = ctx.measureText(q.label).width + 13 + 13 * q.as.length;
    ctx.font = '11px "Atkinson Hyperlegible", sans-serif';
    const ent = q.all.map(s => {
      const text = `${mbCurveName(s, vName, both)}${s.pre ? ' (precomputed)' : ''}${s.right ? ' (right axis)' : ''}${statsOf(ser.find(x => x.area.key === s.area.key && x.v === s.v))}`;
      return { s, text, w: 28 + ctx.measureText(text).width + 12, off: mbOff.has(`${s.area.key}|${s.v}`) };
    });
    q.rows = [];
    if (q.keys.length === 1) {
      let lx = L + titleW, ly = 0;
      for (const e of ent) { if (lx + e.w > lim(ly) && lx > L) { lx = L; ly += 15; } e.at = [lx, ly]; lx += e.w; }
      q.legend = ent; q.legendH = ly + 16;
      return;
    }
    const order = Object.keys(vName), ofV = v => ent.find(e => e.s.v === v).s;
    const cols = [...new Set(ent.map(e => e.s.v))].sort((a, b) => { const sa = ofV(a), sb = ofV(b); return order.indexOf(sa.b) - order.indexOf(sb.b) || (sa.m === 'racmo') - (sb.m === 'racmo'); });
    const head = v => { const s = ofV(v); return `${mbCurveName(s, vName, both)}${s.right ? ' (right axis)' : ''}`; };
    const cell = e => statsOf(ser.find(x => x.area.key === e.s.area.key && x.v === e.s.v)).trim();
    const colW = cols.map(c => Math.max(ctx.measureText(head(c)).width + 14, ...ent.filter(e => e.s.v === c).map(e => { const t = cell(e); return t ? 26 + ctx.measureText(t).width + 12 : 36; })));
    const colX = cols.map((c, i) => colW.slice(0, i).reduce((t, w) => t + w, 0));
    const labW = Math.max(...q.as.map(a => ctx.measureText(rowOf(a)).width)) + 10;
    const table = L + labW + colW.reduce((t, w) => t + w, 0) <= lim(15);
    let ly = 0;
    if (table) { ly = 15; cols.forEach((c, i) => q.rows.push({ text: head(c), at: [L + labW + colX[i], ly], head: true })); }
    for (const key of q.keys) {
      const row = ent.filter(e => e.s.area.key === key);
      if (!row.length) continue;
      ly += 15; q.rows.push({ text: rowOf(row[0].s.area), at: [L, ly] });
      let lx = L + labW;
      for (const e of row) {
        if (table) { const i = cols.indexOf(e.s.v); Object.assign(e, { text: cell(e), w: colW[i] }); lx = L + labW + colX[i]; }
        else if (lx + e.w > lim(ly) && lx > L + labW) { lx = L + labW; ly += 15; }
        e.at = [lx, ly]; lx += e.w;
      }
    }
    q.legend = ent; q.legendH = ly + 16;
  });
  const ph = Math.max(40, (H - 26 - B - panes.reduce((t, q) => t + q.legendH, 0) - gap * (panes.length - 1)) / panes.length);
  let y = 26;
  for (const q of panes) {  // each legend right above its pane
    q.title = [L, y];
    for (const r of q.rows) r.at[1] += y;
    for (const l of q.legend) { l.at[1] += y; mbLegendHits.push({ x: l.at[0] - 2, y: l.at[1] - 7, w: l.w - 8, h: 14, id: `${l.s.area.key}|${l.s.v}` }); }
    q.T = y + q.legendH - 6; y = q.T + ph + gap;
  }
  const X = t => L + (t - x0) / (x1 - x0) * pw;
  mbGeom = { x0, x1, L, pw };
  const xs = niceStep(x1 - x0, 6);
  panes.forEach((q, k) => {
    const T = q.T, [l0, l1] = q.l, [r0, r1] = q.r, last = k === panes.length - 1;
    const YL = v => T + (1 - (v - l0) / (l1 - l0)) * ph, YR = v => T + (1 - (v - r0) / (r1 - r0)) * ph;
    q.YL = YL; q.YR = YR;
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (q.left.length) {
      const ls = niceStep(l1 - l0, 4);
      for (let v = Math.ceil(l0 / ls) * ls; v <= l1; v += ls) { ctx.beginPath(); ctx.moveTo(L, YL(v)); ctx.lineTo(L + pw, YL(v)); ctx.stroke(); ctx.fillText(fmtVal(+v.toPrecision(6) || 0), L - 6, YL(v)); }
      ctx.strokeStyle = muted; ctx.beginPath(); ctx.moveTo(L, YL(0)); ctx.lineTo(L + pw, YL(0)); ctx.stroke();
    }
    if (q.right.length) { ctx.textAlign = 'left'; const rs = niceStep(r1 - r0, 4); for (let v = Math.ceil(r0 / rs) * rs; v <= r1; v += rs) ctx.fillText(fmtVal(+v.toPrecision(6) || 0), L + pw + 6, YR(v)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.strokeStyle = line; ctx.fillStyle = muted;
    for (let v = Math.ceil(x0 / xs) * xs; v <= x1; v += xs) { const x = X(v); ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke(); if (last) ctx.fillText(String(+v.toFixed(2)), x, T + ph + 5); }
    ctx.fillStyle = fg; ctx.textBaseline = 'middle';
    if (q.left.length) { ctx.save(); ctx.translate(11, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Gt/yr', 0, 0); ctx.restore(); }
    if (q.right.length) { ctx.save(); ctx.translate(W - 8, T + ph / 2); ctx.rotate(Math.PI / 2); ctx.fillText(mbIs2Rate ? `${mbIs2Unit()} (${mbIs2Rate} mo)` : `${mbIs2Unit()} since 2020`, 0, 0); ctx.restore(); }
    if (selected) { const t = midYear(selected); if (t >= x0 && t <= x1) { ctx.strokeStyle = tok('--sel'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(t), T); ctx.lineTo(X(t), T + ph); ctx.stroke(); } }
    ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.strokeRect(L, T, pw, ph);
    ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
    for (const s of q.on) {
      const st = mbStyle[s.b], Y = s.right ? YR : YL, pts = s.pts.filter(inX);
      ctx.strokeStyle = colorOf(s); ctx.lineWidth = st.width || 1.6; ctx.setLineDash(dashOf(s));
      ctx.beginPath(); pts.forEach(([t, v], j) => { if (j && !(s.b === 'grace' && t - pts[j - 1][0] > 0.4)) ctx.lineTo(X(t), Y(v)); else ctx.moveTo(X(t), Y(v)); }); ctx.stroke(); ctx.setLineDash([]);  // GRACE: not across its gap
      if (st.marker) for (const [t, v] of pts) { ctx.fillStyle = colorOf(s); tsMarker(ctx, st.marker, X(t), Y(v), 3, true); }
    }
    for (const { s, f } of mbTrends.filter(x => q.keys.includes(x.s.area.key))) {  // the fits: a thin line in the curve's color, over the span fitted
      const Y = s.right ? YR : YL, ta = decYear(f.ta), tb = decYear(f.tb), m = f.amp !== undefined ? 200 : 1;
      ctx.strokeStyle = colorOf(s); ctx.lineWidth = 1.2; ctx.globalAlpha = 0.85; ctx.setLineDash([5, 3]); ctx.beginPath();
      for (let j = 0; j <= m; j++) { const x = ta + (tb - ta) * j / m, yy = Y(f.model(mbMs(x))); if (j) ctx.lineTo(X(x), yy); else ctx.moveTo(X(x), yy); }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    for (const { s, mean, ta, tb } of mbMeans.filter(x => q.keys.includes(x.s.area.key))) {  // the means: dotted, in the curve's color
      const Y = s.right ? YR : YL;
      ctx.strokeStyle = colorOf(s); ctx.lineWidth = 1.4; ctx.globalAlpha = 0.85; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(X(ta), Y(mean)); ctx.lineTo(X(tb), Y(mean)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    ctx.restore();
    // the legend line: the area (in its map color), then its curves
    ctx.textAlign = 'left'; ctx.font = '600 11px "Atkinson Hyperlegible", sans-serif';
    q.as.forEach((a, j) => { ctx.fillStyle = a.color; ctx.fillRect(L + 13 * j, q.title[1] - 4, 9, 9); });
    ctx.fillStyle = fg; ctx.fillText(q.label, L + 13 * q.as.length, q.title[1], q.labelMax);
    ctx.font = '11px "Atkinson Hyperlegible", sans-serif';
    for (const { text, at: [x, yy], head } of q.rows) { ctx.fillStyle = head ? fg : muted; ctx.fillText(text, x, yy); }
    for (const { s, text, at: [x, yy], off } of q.legend) {
      const st = mbStyle[s.b];
      ctx.globalAlpha = off ? 0.3 : 1;
      ctx.strokeStyle = colorOf(s); ctx.lineWidth = st.width || 1.6; ctx.setLineDash(dashOf(s));
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 22, yy); ctx.stroke(); ctx.setLineDash([]);
      if (st.marker) { ctx.fillStyle = colorOf(s); tsMarker(ctx, st.marker, x + 11, yy, 3, true); }  // the curve's dots too
      ctx.fillStyle = fg; ctx.fillText(text, x + 26, yy);
      if (off) { ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 26, yy); ctx.lineTo(x + 26 + ctx.measureText(text).width, yy); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  });
  // hover: the values nearest the pointer's date, in every pane
  if (mbHover != null && mbHover >= x0 && mbHover <= x1) {
    const near = ser.map(s => { const p = s.pts.reduce((a, b) => Math.abs(b[0] - mbHover) < Math.abs(a[0] - mbHover) ? b : a); return Math.abs(p[0] - mbHover) < 0.6 ? [s, p] : null; }).filter(Boolean);
    ctx.strokeStyle = muted; ctx.setLineDash([3, 3]);
    for (const q of panes) { ctx.beginPath(); ctx.moveTo(X(mbHover), q.T); ctx.lineTo(X(mbHover), q.T + ph); ctx.stroke(); }
    ctx.setLineDash([]);
    const rows = near.map(([s, [t, v, e]]) => {
      const err = s.b === 'discharge' || s.b === 'balance' ? [...(s.area.g?.flux || [])].find(([it]) => midYear(it) === t)?.[1].e : e;
      return `${s.area.label}: ${mbCurveName(s, vName, both)} ${fmtVal(+v.toPrecision(4))}${err ? ` ± ${fmtVal(+err.toPrecision(2))}` : ''} ${unitOf(s)} (${t.toFixed(2)})`;
    });
    if (rows.length) {
      const w = Math.max(...rows.map(r => ctx.measureText(r).width)) + 12, h = rows.length * 15 + 6, bx = Math.min(X(mbHover) + 8, W - w - 4), by = panes[0].T + 4;
      ctx.fillStyle = tok('--panel'); ctx.globalAlpha = 0.92; ctx.fillRect(bx, by, w, h); ctx.globalAlpha = 1; ctx.strokeStyle = line; ctx.strokeRect(bx, by, w, h);
      ctx.fillStyle = fg; rows.forEach((r, k) => ctx.fillText(r, bx + 6, by + 10 + 15 * k));
    }
  }
}

$('mbVars').replaceChildren(...mbVars.map(([v, label]) => {
  const lab = document.createElement('label'); lab.className = 'optrow';
  lab.innerHTML = '<input type="checkbox"><span></span>';
  const box = lab.querySelector('input'); box.checked = mbVarOn.has(v); box.dataset.v = v;
  box.onchange = () => {
    if (box.checked) mbVarOn.add(v); else mbVarOn.delete(v);
    if (v === 'grace' && box.checked && mbIs2Kind !== 'm') { mbIs2Kind = 'm'; $('mbIs2Mode').value = `m${mbIs2Rate}`; }  // GRACE is mass: ICESat-2 too, same window
    mbRefresh();
  };
  if (v === 'grace') lab.title = 'Beta. GRACE/GRACE-FO mass change since 2020.0 (Gt; GIA removed with ICE-6G_D, which is uncertain in Antarctica) of the ice sheet and its regions only: GRACE resolves about 300 km, coarser than a basin. Three solutions in one color: JPL mascons (solid) and GSFC mascons (dashed), which in Greenland include the peripheral glaciers and ice caps and so are drawn for All of Greenland, and COST-G GravIS (dotted; total only), in Greenland the ice sheet alone and so drawn for the ice sheet row. It shares ICESat-2\'s mass axis and rate window (choosing an ICESat-2 volume unticks it); the 2017-2018 gap between the missions is left open';
  lab.querySelector('span').textContent = label;
  if (v === 'icesat') {  // what to plot: the volume change, or its rate over a window
    const sel = document.createElement('select'); sel.id = 'mbIs2Mode'; sel.style.width = 'auto';
    sel.title = 'ICESat-2: the volume change since Jan 1, 2020, or the mass change (corrected for firn air with GSFC-FDM v1.2.1 and for bedrock uplift; ± its error), or their rates over a window centered on each date (12 months removes the seasonal cycle)';
    const ms = [3, 6, 12, 24, 36];
    sel.append(new Option('volume since 2020 (km³)', 'v0'), ...ms.map(m => new Option(`volume rate, ${m} months (km³/yr)`, `v${m}`)),
      new Option('mass since 2020 (Gt)', 'm0'), ...ms.map(m => new Option(`mass rate, ${m} months (Gt/yr)`, `m${m}`)));
    for (const o of sel.options) if (o.value[0] === 'm') o.disabled = !mbIs2Mass;
    sel.value = `${mbIs2Kind}${mbIs2Rate}`;
    sel.onchange = () => {
      mbIs2Kind = sel.value[0]; mbIs2Rate = +sel.value.slice(1);
      if (mbIs2Kind === 'v' && mbVarOn.delete('grace')) $('mbVars').querySelector('input[data-v="grace"]').checked = false;  // GRACE is mass only
      mbRefresh();
    };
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
// Share: the Mass budget as one parameter (null when it is untouched): gates (number, parts in m), picked basins,
// ticked areas, variables, curves hidden, ICESat-2 mode, SMB models, gate-area mode, trend fit, plot shown.
function mbShareState() {
  if (!mbSheets[viewCode] || (!mbGateList.length && !mbPicked.length && $('mbPlot').hidden && $('mbCompare').hidden)) return null;
  return { g: mbGateList.map(g => [g.n, g.parts.map(p => p.map(q => q.map(Math.round))), ...(g.def ? [g.defIdx] : [])]), p: [...mbPicked], on: [...mbOn], v: [...mbVarOn], off: [...mbOff],
    i: `${mbIs2Kind}${mbIs2Rate}`, m: mbModelsOn(), ...(mbSmbMeanYears() ? { sm: mbSmbMeanYears() } : {}), a: mbGateMode(), t: $('mbTrend').checked ? $('mbTrendFit').value : '', mn: $('mbMean').checked ? 1 : 0, s: $('mbPlot').hidden ? 0 : 1, gb: 1,
    ...($('mbCompare').hidden ? {} : { c: [+$('mbCompareFrom').value, +$('mbCompareTo').value] }) };
}
async function mbShareRestore(st) {
  try {
    $('mbSec').open = true;
    for (const m of ['mar', 'racmo']) $(`mbModel_${m}`).checked = (st.m?.length ? st.m : mbDefModels()).includes(m);
    mbModelSheet = viewCode;  // the link's models, not the default
    if (st.sm) { $('mbSmbMean').checked = true; [$('mbSmbMean0').value, $('mbSmbMean1').value] = st.sm; }
    if (st.a) $('mbGateMode').value = st.a;
    if (st.v) { mbVarOn.clear(); st.v.forEach(v => mbVarOn.add(v)); for (const b of document.querySelectorAll('#mbVars input')) b.checked = mbVarOn.has(b.dataset.v); }
    if (st.i) { mbIs2Kind = st.i[0]; mbIs2Rate = +st.i.slice(1); $('mbIs2Mode').value = st.i; }
    if (st.t) { $('mbTrend').checked = true; $('mbTrendFit').value = st.t; }
    if (st.mn) $('mbMean').checked = true;
    mbOff.clear(); (st.off || []).forEach(k => mbOff.add(k));
    // links made before Antarctic picks were glacier basins (no gb) hold IMBIE basin indices: dropped
    if (viewCode === 'EPSG:3031' && !st.gb) { st.p = []; st.on = st.on?.filter(k => k[0] !== 'b'); }
    mbPicked.length = 0; mbPicked.push(...(st.p || []));
    mbMar = null; mbTot = {}; mbLoading = null; mbLoadCode = null;
    await mbLoad();
    for (const [n, parts, d] of st.g || []) { mbGateList.push({ n, color: mbGateColors[(n - 1) % mbGateColors.length], parts, ...(d != null ? { def: true, defIdx: d } : {}) }); mbGateN = Math.max(mbGateN, n); }
    mbOn.clear(); (st.on || ['all']).forEach(k => mbOn.add(k));
    if (st.s) mbShowPlot(true);
    if (st.c) { [$('mbCompareFrom').value, $('mbCompareTo').value] = st.c; mbShowCompare(true); }  // the Method comparison and its period
    for (const g of mbGateList) await mbGateUpdate(g);
    mbRefresh();
  } catch (e) { console.error(e); $('mbNote').textContent = `Could not restore the shared Mass budget (${e?.message || e}).`; }
}
function mbShowPlot(show) { $('mbPlot').hidden = !show; $('mbShow').textContent = show ? 'Hide plot' : 'Show plot'; if (show) mbDraw(); }
$('mbShow').onclick = () => mbShowPlot($('mbPlot').hidden);
$('mbTrend').onchange = $('mbMean').onchange = () => mbDraw();
$('mbSmbMean').onchange = $('mbSmbMean0').onchange = $('mbSmbMean1').onchange = () => mbRefresh();
$('mbTrendFit').onchange = () => { mbDraw(); mbCompareTable(); };
$('mbCompareBtn').onclick = () => mbShowCompare($('mbCompare').hidden);
$('mbCompareHide').onclick = () => mbShowCompare(false);
$('mbCompareFrom').onchange = $('mbCompareTo').onchange = () => mbCompareTable();
for (const id of ['mbCompareR0', 'mbCompareR1']) $(id).oninput = () => {  // dragging a thumb: a period of a year at least
  const lo = +$(id).min, hi = +$(id).max;
  let a = +$('mbCompareR0').value, b = +$('mbCompareR1').value;
  if (b - a < 1) { if (id === 'mbCompareR1') { b = Math.min(a + 1, hi); a = b - 1; } else { a = Math.max(b - 1, lo); b = a + 1; } }
  $('mbCompareFrom').value = a; $('mbCompareTo').value = b; mbCompareTable();
};
$('mbHide').onclick = () => mbShowPlot(false);
$('mbPop').onclick = () => popOutPlot($('mbPlot'), $('mbCanvas'), () => mbDraw(), 'GrIMP mass budget');
$('mbKill').onclick = () => {  // close the plot, delete the gates and picked basins, back to the ice sheet
  mbStopDraw(); mbSetPick(false); mbDrawGate = null;
  mbGateList.length = 0; mbPicked.length = 0; mbOff.clear(); mbOn.clear(); mbOn.add('all');
  mbGateFeatures(); mbShowPlot(false); mbRefresh();
};
$('mbPickBtn').onclick = () => mbSetPick(!mbPick);
$('mbDrawBtn').onclick = () => { if (mbDrawI) { mbStopDraw(); mbDrawGate = null; mbRefresh(); } else mbStartDraw(); };
// SMB models ticked: their totals (one at least), and the gates' sums for them
for (const m of ['mar', 'racmo']) $(`mbModel_${m}`).onchange = () => {
  if (!mbModelsOn().length) $(`mbModel_${m}`).checked = true;
  mbMar = null; mbTot = {}; mbLoading = null; mbLoadCode = null; mbRefresh();
};
// a color mixed half with another (hex #rrggbb or a CSS color the canvas resolves)
function mbLighter(c, bg) {
  const hex = x => { const d = document.createElement('canvas').getContext('2d'); d.fillStyle = x; return d.fillStyle; };
  const p = h => [1, 3, 5].map(i => parseInt(hex(h).slice(i, i + 2), 16)), a = p(c), b = p(bg);
  return `rgb(${a.map((v, i) => Math.round((v + b[i]) / 2)).join(',')})`;
}
$('mbGateMode').onchange = () => { for (const g of mbGateList) mbGateUpdate(g); };
// Save gates: GeoJSON (RFC 7946, longitude and latitude), one MultiLineString per gate with its number, basin and, for a
// default gate, its basin index; Open gates adds the lines of such a file (or any GeoJSON lines) as gates.
$('mbSaveGates').onclick = () => {
  const fs = mbGateList.map(g => new ol.Feature({ geometry: new ol.geom.MultiLineString(g.parts), gate: g.n, basin: g.idx != null ? mbName(g.idx) : null,
    defaultBasin: g.def ? g.defIdx : null, epsg: +viewCode.split(':')[1] }));
  const text = new ol.format.GeoJSON().writeFeatures(fs, { dataProjection: 'EPSG:4326', featureProjection: viewCode, decimals: 7 });
  saveBlob(new Blob([text], { type: 'application/geo+json' }), `grimpGates_${viewCode === 'EPSG:3031' ? 'antarctica' : 'greenland'}.geojson`);
  $('mbNote').textContent = `Saved ${fs.length} gate${fs.length > 1 ? 's' : ''}. Open gates adds them again (here or in another session).`;
};
$('mbOpenGates').onclick = () => $('mbGatesFile').click();
$('mbGatesFile').onchange = async () => {
  const file = $('mbGatesFile').files[0];
  $('mbGatesFile').value = '';
  if (!file) return;
  try {
    const json = JSON.parse(await file.text()), lats = [];
    const fs = new ol.format.GeoJSON().readFeatures(json, { dataProjection: 'EPSG:4326', featureProjection: viewCode });
    (json.features || [json]).forEach(f => JSON.stringify(f.geometry?.coordinates ?? []).replace(/\[(-?[\d.e]+),(-?[\d.e]+)\]/g, (m, x, y) => { lats.push(+y); return m; }));
    if (lats.length && (lats.reduce((a, b) => a + b, 0) / lats.length > 0) !== (viewCode === 'EPSG:3413')) throw new Error(`its gates are in ${viewCode === 'EPSG:3413' ? 'Antarctica' : 'Greenland'}: switch hemisphere first`);
    let n = 0;
    for (const f of fs) {
      const geom = f.getGeometry(), type = geom?.getType();
      const parts = type === 'LineString' ? [geom.getCoordinates()] : type === 'MultiLineString' ? geom.getCoordinates() : [];
      if (!parts.length || parts.some(p => p.length < 2)) continue;
      const d = f.get('defaultBasin'), k = ++mbGateN;
      const g = { n: k, color: mbGateColors[(k - 1) % mbGateColors.length], parts, ...(Number.isInteger(d) ? { def: true, defIdx: d, idx: d } : {}) };
      if (!mbGateList.length) mbOn.delete('all');
      mbGateList.push(g); mbTick(`g${k}`); n++;
      mbGateUpdate(g);
    }
    $('mbNote').textContent = n ? `Opened ${n} gate${n > 1 ? 's' : ''} from ${file.name}.` : `No lines in ${file.name}.`;
    mbRefresh();
  } catch (e) { console.error(e); $('mbNote').textContent = `Could not open ${file.name}: ${e?.message || e}.`; }
};
$('mbClear').onclick = () => { for (const k of mbPicked) { mbOn.delete(`b${k}`); mbDropDefault(k); } mbPicked.length = 0; mbRefresh(); };
$('mbSec').addEventListener('toggle', () => { if (!$('mbSec').open) { if (mbPick) mbSetPick(false); if (mbDrawI) mbStopDraw(); } else mbRefresh(); });
floatingPlot($('mbPlot'), $('mbDrag'), $('mbSize'), () => mbDraw());
floatingPlot($('mbCompare'), $('mbCompareDrag'), $('mbCompareSize'), () => {});
window.addEventListener('resize', () => { if (!$('mbPlot').hidden) mbDraw(); });
