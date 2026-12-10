// Profile along a line: two clicks draw the line (A to B), and the shown product is sampled along it at
// the resolution level nearest 1/1000 of the line length (never finer than the full image). Each product
// shown while the line is up adds its curve (another date, or another catalog in the same projection);
// a new line or another asset starts a new plot. A flow line instead follows the ice flow up and down
// stream from a clicked point, traced once on the newest annual velocity mosaic; its two-handle slider
// trims the traced path, and the products on the plot are read again along the trimmed part. ITS_LIVE image pairs whose time span includes the shown
// product's central date are drawn in grey, sampled every 120 m (the datacube pixel); of each datacube
// chunk the line crosses, only the time chunks holding such pairs are read. For an annual product the
// ITS_LIVE annual mosaic of the calendar year holding its central date is drawn instead (dashed grey).
// Travel-time marks (travelMarks) dot a flow line every so many years of ice travel from its point.
// Up to pfMaxLines lines at once, each in its own color on the map and in its own panel of the plot
// (stacked, by number); every product shown adds its curve to every line. The active line (pfA: the newest,
// or the one picked in the list of lines, by clicking its panel or by dragging it) is the one the flow-line
// controls, the x range slider and the notes refer to. A line: { n (1-3: its number and color), line (path),
// cum (m along it), off (plotted distance of its start, m), flow (trace), point (flow point feature), want
// (m up and down asked for), adjust (flow point drag), ends (A/B drag), marks (travel-time marks), vals
// (curve href -> { d, v, res } read along it, null while reading), its, elev, cross (front crossings), ax
// and ay (its x range, and y range when the lines do not share one), tokens, notes }.
const pfMaxLines = 3, pfLineColors = ['#ff3ea5', '#00b4ff', '#ffb000'];
let pfLines = [], pfA = null;
const pfSource = new ol.source.Vector();
const pfYrStyles = new Map();
const pfYrStyle = label => {
  if (!pfYrStyles.has(label)) pfYrStyles.set(label, new ol.style.Style({ image: new ol.style.Circle({ radius: 3.5, fill: new ol.style.Fill({ color: '#ffd23f' }),
    stroke: new ol.style.Stroke({ color: '#000000', width: 1 }) }), text: label ? new ol.style.Text({ text: label, offsetY: -11, font: '600 11px sans-serif',
    fill: new ol.style.Fill({ color: '#ffd23f' }), stroke: new ol.style.Stroke({ color: '#000000', width: 3 }) }) : undefined }));
  return pfYrStyles.get(label);
};
const pfTag = (pl, t) => pfLines.length > 1 ? `${t}${pl.n}` : t;  // A and B, or A1, B1, A2, ... once there are two lines
map.addLayer(new ol.layer.Vector({ source: pfSource, zIndex: 6, style: f => {
  if (f.get('yr') !== undefined) return pfYrStyle(f.get('label'));
  const pl = f.get('pl'), col = pl?.color || pfLineColors[0];
  if (f.getGeometry().getType() === 'Point') return new ol.style.Style({ image: new ol.style.Circle({ radius: 6,
    fill: new ol.style.Fill({ color: '#ffffff' }), stroke: new ol.style.Stroke({ color: col, width: 3 }) }) });
  const c = f.getGeometry().getCoordinates();
  const end = (k, text) => new ol.style.Style({ geometry: new ol.geom.Point(c[k]),
    image: new ol.style.Circle({ radius: 5, fill: new ol.style.Fill({ color: col }), stroke: new ol.style.Stroke({ color: '#ffffff', width: 2 }) }),
    text: new ol.style.Text({ text, offsetY: -14, font: '700 12px sans-serif',
      fill: new ol.style.Fill({ color: '#ffffff' }), stroke: new ol.style.Stroke({ color: '#000000', width: 3 }) }) });
  return [new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#ffffff', width: 5 }) }),
          new ol.style.Style({ stroke: new ol.style.Stroke({ color: col, width: 2.5 }) }), end(0, pfTag(pl, 'A')), end(c.length - 1, pfTag(pl, 'B'))];
} }));
let pfKey = null, pfCurves = [], pfDrawnAt = -Infinity;  // asset plotted; products on the plot { it, href, key, ser, unit, name, color, off }
const pfAx = { y: { typed: null, span: null, pos: [0, 1] } };  // the y range all the lines share (each has its own x range, ax)
const pfItsStep = 120;  // m between ITS_LIVE pair samples
const itsAnnualRegion = { 3413: 'RGI05A', 3031: 'RGI19A' };  // ITS_LIVE annual mosaic region per projection
const pfAnnual = it => { const days = (it.end - it.start) / 86400e3; return days > 350 && days < 380; };
const cumDist = path => path.reduce((c, p, i) => (c.push(i ? c[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), c), []);
function alongPath(path, cum, d) {  // the point d metres along a polyline
  let lo = 1, hi = path.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m + 1; else hi = m; }
  const f = Math.min(1, Math.max(0, (d - cum[lo - 1]) / ((cum[lo] - cum[lo - 1]) || 1))), a = path[lo - 1], b = path[lo];
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
}
const pfLen = (pl = pfA) => pl.cum[pl.cum.length - 1];
const pfAt = (d, pl = pfA) => alongPath(pl.line, pl.cum, d);
const pfShownLines = () => pfLines.filter(pl => pl.line);  // the lines with a panel (a flow line once it is used)
const pfName = pl => pfLines.length > 1 ? `line ${pl.n}` : 'the line';
const pfLineFeature = (pl = pfA) => pfSource.getFeatures().find(f => f.get('pl') === pl && f.getGeometry().getType() === 'LineString');

function clearProfile() {
  for (const pl of pfLines) dropLine(pl);
  pfLines = []; pfA = null; pfKey = null; pfCurves = []; pfRef = null; $('pfRefRow').hidden = true;
  pfAx.y.typed = null; $('pfAxRow').hidden = true;
  pfSource.clear(); itsPixCache.clear();
  $('pfPlot').hidden = true; $('pfShow').hidden = true; $('pfClear').hidden = true; $('pfProg').hidden = true;
  $('pfCsv').disabled = true; $('pfPng').disabled = $('pfSvg').disabled = $('pfJson').disabled = $('pfPy').disabled = true;
  $('pfNote').textContent = ''; $('pfCount').textContent = ''; $('pfItsNote').textContent = ''; $('pfYrNote').textContent = '';
  pfSer = null; ++pfSerToken; $('pfSerOn').checked = false; $('pfSerRow').hidden = true; serUi();
  flowUi(); pfLinesUi(); refreshFrontPositions();
}
function dropLine(pl) {  // a line's reads are dropped and its map interactions removed
  pl.token++; pl.itsToken++; pl.elevToken++;
  for (const i of [pl.adjust, pl.ends]) if (i) map.removeInteraction(i);
  pl.adjust = pl.ends = null;
}
// A new line with the lowest free number (null, with a note, when there are pfMaxLines already).
function pfNewLine() {
  if (pfLines.length >= pfMaxLines) { $('pfNote').textContent = `At most ${pfMaxLines} lines: remove one (the x beside it under Lines) first.`; return null; }
  const n = [1, 2, 3].find(k => !pfLines.some(l => l.n === k)), ax = () => ({ typed: null, span: null, pos: [0, 1] });
  const pl = { n, color: pfLineColors[n - 1], line: null, cum: null, off: 0, flow: null, point: null, want: [0, 0], adjust: null, ends: null, marks: [],
    vals: new Map(), its: null, elev: null, cross: [], ax: ax(), ay: ax(), token: 0, itsToken: 0, elevToken: 0, tracing: false, traceAgain: false, itsNote: '', yrNote: '' };
  pfLines.push(pl); pfLines.sort((a, b) => a.n - b.n);
  pfSource.changed();  // A and B become A1, B1 ...
  return pl;
}
function removeLine(pl) {
  if (pfLines.length < 2) { clearProfile(); return; }
  dropLine(pl);
  for (const f of pfSource.getFeatures()) if (f.get('pl') === pl) pfSource.removeFeature(f);
  pfLines.splice(pfLines.indexOf(pl), 1);
  pfSource.changed();
  setActive(pfA === pl ? pfLines[pfLines.length - 1] : pfA);
  refreshFrontPositions();
}
// The active line: its flow-line controls, notes, x range and front crossings are the ones shown.
function setActive(pl) {
  pfA = pl;
  flowUi(); pfLinesUi();
  $('pfItsNote').textContent = pl?.itsNote || '';
  refreshFrontPositions(); drawProfile();
}
// The list of lines (two or more): each with its color, picked by a click, removed by its x.
function pfLinesUi() {
  const row = $('pfLinesRow'), full = pfLines.length >= pfMaxLines;
  row.hidden = pfLines.length < 2;
  $('pfLinesLabel').textContent = `Lines (${pfLines.length} of ${pfMaxLines})`;
  // at the limit, the buttons that add a line are off, with the reason beside them
  for (const id of ['pfDraw', 'pfFlow', 'pfAtGo']) $(id).disabled = full;
  $('pfMaxNote').hidden = !full;
  $('pfMaxNote').textContent = `${pfMaxLines} lines is the most: remove one (its \u00d7 under Lines) to draw another.`;
  $('pfClear').textContent = pfLines.length > 1 ? 'Clear lines' : 'Clear line';
  $('pfYSameRow').hidden = pfShownLines().length < 2;
  $('pfLinesList').replaceChildren(...pfLines.map(pl => {
    const b = document.createElement('button'), x = document.createElement('button'), w = document.createElement('span');
    b.type = x.type = 'button'; b.className = 'pfLineBtn' + (pl === pfA ? ' on' : ''); b.title = `Make line ${pl.n} the one the controls below act on`;
    w.className = 'pfSw'; w.style.background = pl.color;
    b.append(w, `${pl.n}${pl.flow || pl.point ? ' flow' : ''}`); b.onclick = () => setActive(pl);
    x.className = 'link'; x.textContent = '×'; x.title = `Remove line ${pl.n}`; x.onclick = () => removeLine(pl);
    const s = document.createElement('span'); s.className = 'pfLineItem'; s.append(b, x);
    return s;
  }));
}
// (Re)start a line on a path; the products already on the plot are read again along it.
function setProfileLine(line, off, pl = pfA) {
  pl.token++; pl.itsToken++;
  pl.line = line; pl.cum = cumDist(line); pl.off = off; pl.vals = new Map(); pl.its = null; pl.ax.typed = null;
  for (const f of pfSource.getFeatures()) if (f.get('pl') === pl && f !== pl.point && f.get('yr') === undefined) pfSource.removeFeature(f);
  pfSource.addFeature(new ol.Feature({ geometry: new ol.geom.LineString(line), pl }));
  $('pfClear').hidden = false; $('pfSerRow').hidden = false;
  for (const c of pfCurves) readCurve(pl, c);
  if (selected && plotAsset()) pfOnShown(plotAsset());
  travelMarks(pl); refreshFrontPositions(); refreshProfileElev(pl); setEnds(pl); pfLinesUi();
}
// A drawn line's ends: drag A or B to move it; the map line follows, and the products on the plot are read
// again along it on release. Not while a drawing tool is on (its clicks go to the tool), nor on a flow line.
function setEnds(pl) {
  if (pl.ends) { map.removeInteraction(pl.ends); pl.ends = null; }
  const f = pfLineFeature(pl);
  if (!f || pl.flow || pl.point) return;
  pl.ends = new ol.interaction.Modify({ features: new ol.Collection([f]), pixelTolerance: 10, condition: e => !draw && !mbDrawI && ol.events.condition.primaryAction(e),
    insertVertexCondition: ol.events.condition.never, deleteCondition: ol.events.condition.never });
  pl.ends.on('modifyend', () => {
    pfDrawnAt = performance.now();  // the release is not a map click
    const c = f.getGeometry().getCoordinates();
    if (c[0][0] === c[1][0] && c[0][1] === c[1][1]) { f.setGeometry(new ol.geom.LineString(pl.line)); return; }
    setTimeout(() => { if (pfLines.includes(pl)) { setProfileLine(c, 0, pl); if (pfA !== pl) setActive(pl); } });  // after the Modify is done with the feature it replaces
  });
  map.addInteraction(pl.ends);
}
// GrIMP DEM elevation (Greenland views) and BedMachine bed along a line (every line when none is given), plotted on a
// right y axis when ticked. The bed is display only (not a GrIMP product): it is not exported.
async function refreshProfileElev(pl) {
  if (!pl) { for (const l of pfShownLines()) refreshProfileElev(l); if (!pfShownLines().length) drawProfile(); return; }
  const token = ++pl.elevToken;
  const wantS = viewCode === 'EPSG:3413' && $('pfElevOn').checked, wantB = $('pfBedOn').checked && !!bmItems[viewCode];
  if (!wantS) pl.elev = null;
  if (!wantB) pl.bed = null;
  if (!pl.line || (!wantS && !wantB)) { drawProfile(); return; }
  try {
    if (wantS && pl.elev?.line !== pl.line) { pl.elev = null; const e = await profileValues(demItem, 'dem', pl); if (token === pl.elevToken) pl.elev = { ...e, line: pl.line }; }
    if (wantB && pl.bed?.line !== pl.line) { pl.bed = null; const e = await profileValues(bmItems[viewCode], 'bed', pl); if (token === pl.elevToken) pl.bed = { ...e, line: pl.line }; }
  } catch (err) { if (token === pl.elevToken) $('pfNote').textContent = `Could not read the elevation or bed: ${err?.message || err}`; }
  if (token === pl.elevToken) drawProfile();
}
function newProfile(line) {
  const pl = pfNewLine();
  if (!pl) return;
  pfA = pl;
  setProfileLine(line, 0, pl);
  setActive(pl);
}

// Flow lines are traced on the newest annual velocity mosaic in the map's projection (GrIMP Greenland,
// or the Amundsen Sea mosaic in Antarctica), whatever product is shown. Where there is none, or it has no
// flow at the point, the loaded catalog's velocity product with the longest averaging period is used.
const pfFlowCatalogs = { 'EPSG:3413': 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0725/v06/nsidc-0725.parquet',
                         'EPSG:3031': 'https://s3.kopah.uw.edu/ianj-grimp/public/pig/annual/ase-annual.parquet' };
const pfFlowMax = 1000e3, pfFlowStart = 25e3;  // m traced each way from the point; m shown each way at first
const pfFlowItems = new Map();  // catalog href -> promise of its newest item with vx and vy
function flowItem(href) {
  if (!pfFlowItems.has(href)) pfFlowItems.set(href, (async () => {
    const resp = await fetch(href, { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} reading the annual velocity catalog`);
    const its = (await parquetReadObjects({ file: await resp.arrayBuffer(), compressors })).map(toItem).filter(it => it.assets.vx && it.assets.vy);
    if (!its.length) throw new Error('the annual velocity catalog has no vx/vy');
    return its.sort((a, b) => b.start - a.start)[0];
  })().catch(e => { pfFlowItems.delete(href); throw e; }));
  return pfFlowItems.get(href);
}
async function traceFlow(p0) {
  // The first candidate mosaic with flow at the point, or null.
  const href = pfFlowCatalogs[viewCode], cands = [];
  if (href) cands.push(await flowItem(href).catch(() => null));
  const covers = it => !it.feature || it.feature.getGeometry().intersectsCoordinate(p0);
  cands.push(...items.filter(it => it.assets.vx && it.assets.vy && (!it.epsg || `EPSG:${it.epsg}` === viewCode) && covers(it))
    .sort((a, b) => (b.end - b.start) - (a.end - a.start) || b.start - a.start).slice(0, 3));
  const seen = new Set();
  let err = null;
  for (const it of cands) {
    if (!it || seen.has(it.assets.vx.href)) continue;
    seen.add(it.assets.vx.href);
    try { const f = await traceOn(it, p0); if (f.up || f.down) return f; } catch (e) { err = e; }
  }
  if (err) throw err;
  return null;
}
async function traceOn(it, p0) {
  // { path (upstream end first), cum, years (of travel from p0 to each path point, negative upstream),
  //   up, down (m traced each way), p0, it (the mosaic traced on) }
  const comps = await Promise.all(['vx', 'vy'].map(async k => ({ ...(await assetLevels(it.assets[k].href)), nodata: it.assets[k]['raster:bands']?.[0]?.nodata })));
  const org = comps[0].origin, r = comps[0].levels[0].res, W = comps[0].levels[0].img.getWidth(), H = comps[0].levels[0].img.getHeight(), T = 256;
  const tiles = new Map();  // full-resolution 256 x 256 tiles of vx and vy, read as the trace reaches them
  const tile = (tx, ty) => {
    const k = `${tx},${ty}`;
    if (!tiles.has(k)) tiles.set(k, Promise.all(comps.map(c => c.levels[0].img.readRasters({
      window: [tx * T, ty * T, Math.min(W, tx * T + T), Math.min(H, ty * T + T)], samples: [0] }).then(a => a[0]))));
    return tiles.get(k);
  };
  const pix = async (i, j) => {
    if (i < 0 || j < 0 || i >= W || j >= H) return null;
    const tx = Math.floor(i / T), ty = Math.floor(j / T), w = Math.min(W, tx * T + T) - tx * T, t = await tile(tx, ty), o = (j - ty * T) * w + i - tx * T;
    const v = t.map((a, n) => a[o] === comps[n].nodata || !Number.isFinite(a[o]) ? NaN : a[o]);
    return v.some(Number.isNaN) ? null : v;
  };
  const vel = async ([x, y]) => {  // bilinear vx, vy between pixel centres; null where any is missing
    const fx = (x - org[0]) / r - 0.5, fy = (org[1] - y) / r - 0.5, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    const q = await Promise.all([pix(i, j), pix(i + 1, j), pix(i, j + 1), pix(i + 1, j + 1)]);
    if (q.some(v => !v)) return null;
    return [0, 1].map(n => (1 - b) * ((1 - a) * q[0][n] + a * q[1][n]) + b * ((1 - a) * q[2][n] + a * q[3][n]));
  };
  const walk = async sign => {
    // Midpoint steps of one pixel along the flow direction (sign -1: upstream); stops where the data end,
    // the ice is nearly still (< 1 m/yr) or the direction turns back.
    const pts = [], dts = [], dir = v => { const sp = v && Math.hypot(v[0], v[1]); return sp >= 1 ? [sign * v[0] / sp, sign * v[1] / sp] : null; };
    let p = p0, prev = null;
    while (pts.length * r < pfFlowMax) {
      const d1 = dir(await vel(p));
      if (!d1) break;
      const vm = await vel([p[0] + d1[0] * r / 2, p[1] + d1[1] * r / 2]), d2 = dir(vm);
      if (!d2 || (prev && d2[0] * prev[0] + d2[1] * prev[1] < 0)) break;
      p = [p[0] + d2[0] * r, p[1] + d2[1] * r]; pts.push(p); dts.push(r / Math.hypot(vm[0], vm[1])); prev = d2;
    }
    return { pts, dts };
  };
  const up = await walk(-1), down = await walk(1), path = [...up.pts.reverse(), p0, ...down.pts];
  const sum = dts => dts.reduce((c, t, i) => (c.push((i ? c[i - 1] : 0) + t), c), []);
  const years = [...sum(up.dts).map(t => -t).reverse(), 0, ...sum(down.dts)];
  return { path, cum: cumDist(path), years, up: up.pts.length * r, down: down.pts.length * r, p0, it };
}
function flowTrim(pl, lo, hi) {  // a flow line's traced path from lo to hi m (lo <= 0 <= hi) about its point
  const { path, cum, up } = pl.flow, s0 = up + lo, s1 = up + hi;
  return [alongPath(path, cum, s0), ...path.filter((p, i) => cum[i] > s0 && cum[i] < s1), alongPath(path, cum, s1)];
}
// Travel-time marks: where ice at a flow line's point was (upstream) or will be (downstream) every
// pfYrStep years, for steady flow at the speeds of the mosaic the line was traced on. Dots on the map line,
// labeled each when there are at most 12, else every 5th, and ticks along the top of its panel; at most
// pfYrMax each way. Every line when none is given.
const pfYrMax = 200;
function travelMarks(pl) {
  if (!pl) { for (const l of pfLines) travelMarks(l); if (!pfLines.length) drawProfile(); return; }
  for (const f of pfSource.getFeatures()) if (f.get('yr') !== undefined && f.get('pl') === pl) pfSource.removeFeature(f);
  pl.marks = []; pl.yrNote = '';
  if (pl.flow && $('pfYrOn').checked) {
    const { path, cum, years, up, down } = pl.flow, step = +$('pfYrStep').value, lo = up + Math.max(pl.want[0], -up), hi = up + Math.min(pl.want[1], down);
    let cut = false;
    for (const sign of [-1, 1]) for (let n = 1; ; n++) {
      const t = sign * n * step;
      if (t < years[0] || t > years[years.length - 1]) break;
      let i = 0, j = years.length - 1;  // years[i] <= t <= years[j], j = i + 1
      while (j - i > 1) { const m = (i + j) >> 1; if (years[m] <= t) i = m; else j = m; }
      const s = cum[i] + ((t - years[i]) / ((years[j] - years[i]) || 1)) * (cum[j] - cum[i]);
      if (s < lo || s > hi) break;
      if (n > pfYrMax) { cut = true; break; }
      pl.marks.push({ t, km: (s - up) / 1000, at: alongPath(path, cum, s) });
    }
    const few = pl.marks.length <= 12;
    pfSource.addFeatures(pl.marks.map(m => new ol.Feature({ geometry: new ol.geom.Point(m.at), yr: m.t, pl,
      label: few || Math.abs(m.t / step) % 5 === 0 ? `${m.t > 0 ? '+' : ''}${m.t} yr` : '' })));
    pl.yrNote = !pl.marks.length ? 'No mark falls on the line; choose a shorter interval or a longer line.'
      : `${pl.marks.length} marks, ${step} year${step > 1 ? 's' : ''} apart (+ downstream, - upstream), for steady flow at the ${pl.flow.it.id} speeds.`
        + (cut ? ` Only the ${pfYrMax} nearest the point each way are shown; choose a longer interval.` : '');
  }
  if (pl === pfA) $('pfYrNote').textContent = pl.yrNote;
  drawProfile();
}
function flowSlider() {  // the slider's fill, zero mark and text from its two handles (the active flow line)
  const lo = +$('pfLo').value, hi = +$('pfHi').value, a = +$('pfLo').min, b = +$('pfLo').max, pos = v => (b > a ? (v - a) / (b - a) : 0.5);
  const at = f => `calc(8px + ${f} * (100% - 16px))`, f = pfA.flow;
  $('pfFill').style.left = at(pos(lo)); $('pfFill').style.width = `calc(${pos(hi) - pos(lo)} * (100% - 16px))`;
  $('pfZero').style.left = at(pos(0));
  $('pfFlowText').textContent = `${(-lo).toFixed(1)} km upstream (traced ${(f.up / 1000).toFixed(1)}), ${hi.toFixed(1)} km downstream `
    + `(traced ${(f.down / 1000).toFixed(1)}); flow from ${f.it.id}.`;
}
// The flow-line controls, for the active line: shown for a flow line, with its slider and button state.
function flowUi() {
  const pl = pfA, on = !!pl?.point;
  $('pfFlowRow').hidden = $('pfAccept').hidden = !on;
  if (!on) return;
  $('pfAccept').textContent = pl.adjust ? 'Use this line' : 'Adjust point';
  $('pfAccept').disabled = !!pl.adjust && (!pl.flow || pl.tracing);
  $('pfYrNote').textContent = pl.yrNote;
  if (!pl.flow) { $('pfFlowText').textContent = ''; return; }
  const lo = Math.max(pl.want[0], -pl.flow.up), hi = Math.min(pl.want[1], pl.flow.down);
  for (const [id, v] of [['pfLo', lo], ['pfHi', hi]])
    Object.assign($(id), { min: String(-pl.flow.up / 1000), max: String(pl.flow.down / 1000), step: 'any', value: String(v / 1000) });
  flowSlider();
}
// A new flow point starts in adjust mode: the point can be dragged and the line is traced again as it
// moves (map only, nothing read) until 'Use this line' reads the products along it.
// accept: use the line as soon as it is traced (a shared link's flow line), want: m up (negative) and down.
function newFlowProfile(p0, want = [-pfFlowStart, pfFlowStart], accept = false) {
  const pl = pfNewLine();
  if (!pl) return;
  pl.point = new ol.Feature({ geometry: new ol.geom.Point(p0), pl }); pl.want = want;
  pfSource.addFeature(new ol.Feature({ geometry: new ol.geom.LineString([p0, p0]), pl })); pfSource.addFeature(pl.point);
  $('pfClear').hidden = false;
  setAdjust(true, pl);
  setActive(pl);
  return retrace(pl).then(() => { if (accept && pl.flow && pl.adjust) acceptFlow(pl); });
}
function setAdjust(on, pl = pfA) {
  if (on && !pl.adjust) {
    pl.adjust = new ol.interaction.Translate({ features: new ol.Collection([pl.point]), hitTolerance: 8, condition: () => !draw && !mbDrawI });
    pl.adjust.on('translatestart', () => { if (pfA !== pl) setActive(pl); });
    pl.adjust.on(['translating', 'translateend'], () => retrace(pl));
    map.addInteraction(pl.adjust);
  } else if (!on && pl.adjust) { map.removeInteraction(pl.adjust); pl.adjust = null; }
  if (pl === pfA) flowUi();
}
async function retrace(pl) {
  // Trace from where the point is now; a move during a trace traces once more when it finishes.
  if (pl.tracing) { pl.traceAgain = true; return; }
  pl.tracing = true;
  const token = pl.token, note = t => { if (pl === pfA) $('pfNote').textContent = t; };
  try {
    do {
      pl.traceAgain = false;
      const p0 = pl.point.getGeometry().getCoordinates();
      note('Tracing the flow line...');
      let f = null, failed = false;
      try { f = await traceFlow(p0); } catch (e) { failed = true; if (token === pl.token) note(`Could not trace the flow line: ${e.message}`); }
      if (token !== pl.token || !pfLines.includes(pl)) return;
      pl.flow = f;
      if (!f) {
        pfLineFeature(pl)?.setGeometry(new ol.geom.LineString([p0, p0]));
        if (!failed) note('No velocity mosaic has flow at that point; drag it onto moving ice.');
        if (pl === pfA) flowUi();
        continue;
      }
      pfLineFeature(pl)?.setGeometry(new ol.geom.LineString(flowTrim(pl, Math.max(pl.want[0], -f.up), Math.min(pl.want[1], f.down))));
      if (pl === pfA) flowUi();
      travelMarks(pl);
      if (pl.adjust) note('Drag the white point to nudge the flow line, then Use this line.');
    } while (pl.traceAgain);
  } finally {
    pl.tracing = false;
    if (token === pl.token && pl === pfA) flowUi();
    pfLinesUi();
  }
}
function acceptFlow(pl) {
  if (!pl.flow || pl.tracing) return;
  const lo = Math.max(pl.want[0], -pl.flow.up), hi = Math.min(pl.want[1], pl.flow.down);
  if (hi - lo < 1) { $('pfNote').textContent = 'Move a handle away from the point to give the line some length.'; return; }
  setAdjust(false, pl);
  setProfileLine(flowTrim(pl, lo, hi), lo, pl);
  drawProfile();
}
$('pfAccept').onclick = () => {
  const pl = pfA;
  if (!pl?.point) return;
  if (!pl.adjust) { setAdjust(true, pl); $('pfNote').textContent = 'Drag the white point to nudge the flow line, then Use this line.'; return; }
  acceptFlow(pl);
};
for (const id of ['pfLo', 'pfHi']) {
  $(id).addEventListener('input', () => {  // keep the handles either side of the point; move the map line only
    if (+$('pfLo').value > 0) $('pfLo').value = '0';
    if (+$('pfHi').value < 0) $('pfHi').value = '0';
    const pl = pfA;
    if (!pl) return;
    pl.want = [+$('pfLo').value * 1000, +$('pfHi').value * 1000];
    if (!pl.flow) return;
    flowSlider();
    pfLineFeature(pl)?.setGeometry(new ol.geom.LineString(flowTrim(pl, ...pl.want)));
    travelMarks(pl);
  });
  $(id).addEventListener('change', () => {  // on release (once the line is in use), read the products along it
    const pl = pfA;
    if (!pl || pl.adjust || !pl.flow) return;
    const [lo, hi] = pl.want;
    if (hi - lo < 1) { $('pfNote').textContent = 'Move a handle away from the point to give the line some length.'; return; }
    setProfileLine(flowTrim(pl, lo, hi), lo, pl);
  });
}
// Called whenever a product's asset is shown.
function pfOnShown(key) {
  $('pfSec').hidden = !key;
  $('pfItsRow').hidden = !(key in itsVars);
  $('pfElevRow').hidden = viewCode !== 'EPSG:3413';
  $('pfBedRow').hidden = !bmItems[viewCode];
  if (!pfShownLines().length || !key) return;
  if (key !== pfKey) {
    pfCurves = []; pfKey = key; pfAx.y.typed = null; pfSer = null; ++pfSerToken; $('pfSerOn').checked = false; serUi();
    for (const pl of pfLines) { pl.vals = new Map(); pl.its = null; pl.ay.typed = null; }
  }
  if (startPlot?.pfc) {  // a shared profile's dates, in their order (so they keep their colors)
    for (const id of startPlot.pfc) { const it = items.find(i => i.id === id); if (it?.assets[key]) addProfileCurve(it, key); }
    delete startPlot.pfc;
  }
  addProfileCurve(selected, key);
  refreshProfileIts();
  if (startSer && selected?.assets[key]) {  // a shared date series, once its line and anchor are shown
    const [dt, k0, k1] = startSer; startSer = null;
    if ([...$('pfSerDt').options].some(o => +o.value === dt)) { $('pfSerOn').checked = true; $('pfSerDt').value = [...$('pfSerDt').options].find(o => +o.value === dt).value; serStart([k0, k1]); }
  }
}

async function profileValues(it, key, pl = pfA) {
  // The asset along a line: { d, v, res }, d in metres from its start, v in physical units (NaN = no data).
  const line = pl.line, cum = pl.cum, len = cum[cum.length - 1], a = it.assets[key], b = a['raster:bands']?.[0] || {};
  const { levels: lv, origin: org } = await assetLevels(a.href);
  const want = Math.max(lv[0].res, len / 1000);
  const level = lv.reduce((best, l) => Math.abs(l.res - want) < Math.abs(best.res - want) ? l : best);
  const r = level.res, IW = level.img.getWidth(), IH = level.img.getHeight(), n = Math.max(2, Math.ceil(len / r) + 1);
  const d = new Float64Array(n), v = new Float64Array(n).fill(NaN), cols = new Int32Array(n), rows = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    d[k] = len * k / (n - 1);
    const [x, y] = alongPath(line, cum, d[k]);
    cols[k] = Math.floor((x - org[0]) / r); rows[k] = Math.floor((org[1] - y) / r);
  }
  // Read in pieces of 256 samples, so each window stays close to the line.
  const tasks = [];
  for (let s = 0; s < n; s += 256) tasks.push(async () => {
    const e = Math.min(n, s + 256), cs = cols.subarray(s, e), rs = rows.subarray(s, e);
    const c0 = Math.max(0, Math.min(...cs)), c1 = Math.min(IW, Math.max(...cs) + 1);
    const r0 = Math.max(0, Math.min(...rs)), r1 = Math.min(IH, Math.max(...rs) + 1);
    if (c1 <= c0 || r1 <= r0) return;
    const raw = (await level.img.readRasters({ window: [c0, r0, c1, r1], samples: [0] }))[0], w = c1 - c0;
    for (let k = s; k < e; k++) {
      if (cols[k] < c0 || cols[k] >= c1 || rows[k] < r0 || rows[k] >= r1) continue;
      const q = raw[(rows[k] - r0) * w + cols[k] - c0];
      if (q !== b.nodata && Number.isFinite(q)) v[k] = q * (b.scale ?? 1) + (b.offset ?? 0);
    }
  });
  await runPool(tasks, 4);
  return { d, v, res: r };
}
// A product on the plot (ser: one of the date series' curves), read along every line; resolves once read.
function addProfileCurve(it, key, ser = false) {
  const href = it.assets[key].href;
  let c = pfCurves.find(c => c.href === href);
  if (!c) {
    const b = it.assets[key]['raster:bands']?.[0] || {};
    c = { it, href, key, ser, unit: b.unit || '', name: tsCollectionName(), off: !!startPlot?.pfoff?.includes(it.id),
          color: tsColors.find(x => !pfCurves.some(q => q.color === x)) || tsColors[pfCurves.length % tsColors.length] };
    pfCurves.push(c);
  }
  setPfPlot(true);
  return Promise.all(pfShownLines().map(pl => readCurve(pl, c)));
}
const pfRead = (pl, c) => !!pl.vals.get(c.href);  // c read along line pl
async function readCurve(pl, c) {
  if (pl.vals.has(c.href) || !pl.line) { drawProfile(); return; }
  const token = pl.token;
  pl.vals.set(c.href, null);
  $('pfNote').textContent = `Reading ${fmtDate(c.it.start)} along ${pfName(pl)}...`;
  try {
    const r = await profileValues(c.it, c.key, pl);
    if (token !== pl.token || !pfLines.includes(pl) || !pfCurves.includes(c)) return;
    pl.vals.set(c.href, r);
    $('pfNote').textContent = `${pfLines.length > 1 ? `Line ${pl.n}` : 'Line'} ${(pfLen(pl) / 1000).toFixed(1)} km; ${fmtDate(c.it.start)} read every ${Math.round(r.res)} m`
      + (r.v.some(Number.isFinite) ? '.' : ', but it has no data along the line.') + (pl.ends ? ' Drag A or B to move the line.' : '');
    $('pfCsv').disabled = false; $('pfPng').disabled = $('pfSvg').disabled = $('pfJson').disabled = $('pfPy').disabled = false;
  } catch (e) {
    if (token !== pl.token) return;
    pl.vals.delete(c.href);
    if (pfCurves.includes(c) && !pfLines.some(l => pfRead(l, c))) pfCurves.splice(pfCurves.indexOf(c), 1);
    $('pfNote').textContent = `Could not read the profile: ${e.message}`;
  }
  drawProfile();
}
// Date series: the product shown when the series is turned on (its anchor) and, for whole steps of dt
// before and after it, the catalog's product of the same length whose central date is nearest the
// anchor's plus that many steps (within half a step, and within the product length or 15 days). A window
// of at most pfSerMax of these is plotted; curves of products shown by hand are left alone.
const pfSerMax = 8;
let pfSer = null, pfSerToken = 0;  // { anchor, dt (days), cands: [{ k (steps from the anchor), it }], i0, i1 (window in cands) }
const pfMid = it => (+it.start + +it.end) / 2;
function serCands(anchor, dt) {
  const len = +anchor.end - +anchor.start, c0 = pfMid(anchor), step = dt * 86400e3, ext = ol.extent.boundingExtent(pfShownLines().flatMap(pl => pl.line));
  const tol = Math.min(step / 2, Math.max(len, 15 * 86400e3)), best = new Map([[0, { k: 0, it: anchor, off: 0 }]]);
  for (const it of items) {
    if (!it.assets[pfKey] || Math.abs(+it.end - +it.start - len) > 0.25 * len + 86400e3) continue;
    if ((it.epsg && `EPSG:${it.epsg}` !== viewCode) || (it.feature && !it.feature.getGeometry().intersectsExtent(ext))) continue;
    const k = Math.round((pfMid(it) - c0) / step), off = Math.abs(pfMid(it) - c0 - k * step);
    if (k && off <= tol && (!best.has(k) || off < best.get(k).off)) best.set(k, { k, it, off });
  }
  return [...best.values()].sort((a, b) => a.k - b.k);
}
function serStart(win) {  // (re)start the series on the shown product: it and up to 3 steps later (or earlier, near the end),
  serSteps();             // or the steps win = [k0, k1] from it (a shared link), at most pfSerMax
  const it = selected, dt = +$('pfSerDt').value;
  if (!$('pfSerOn').checked || !pfShownLines().length || !it?.assets[pfKey]) pfSer = null;
  else {
    const cands = serCands(it, dt), a = cands.findIndex(c => c.k === 0), i1 = Math.min(cands.length - 1, a + 3);
    pfSer = { anchor: it, dt, cands, i0: Math.max(0, i1 - 3), i1 };
    if (win) {
      const j0 = cands.findIndex(c => c.k >= win[0]), j1 = cands.findLastIndex(c => c.k <= win[1]);
      if (j0 >= 0 && j1 >= j0) Object.assign(pfSer, { i0: j0, i1: Math.min(j1, j0 + pfSerMax - 1) });
    }
  }
  serUi(); serApply();
}
async function serApply() {
  // The series curves become those in the window: the others go, then the new ones are read, oldest first.
  const token = ++pfSerToken, want = pfSer ? pfSer.cands.slice(pfSer.i0, pfSer.i1 + 1).map(c => c.it) : [];
  const hrefs = new Set(want.map(it => it.assets[pfKey].href));
  pfCurves = pfCurves.filter(c => !c.ser || hrefs.has(c.href));
  $('pfCsv').disabled = $('pfPng').disabled = $('pfSvg').disabled = $('pfJson').disabled = $('pfPy').disabled = !pfCurves.length;
  drawProfile();
  for (const it of want) {
    await addProfileCurve(it, pfKey, true);
    if (token !== pfSerToken) return;
  }
  pfCurves.sort((a, b) => a.it.start - b.it.start);
  drawProfile();
}

// ITS_LIVE along the line. Datacube chunks hold about 20000 dates of 10 x 10 pixels (1.2 km), so a
// sampled pixel's values are kept per time chunk and later products reuse them.
const itsCubes = new Map();  // zarr url -> promise of { zarr, root, x, y, md, dt, arrays }
const itsPixCache = new Map();  // `${url}|${var}|${time chunk}|${ix},${iy}` -> that pixel's values in the chunk
function itsCube(url) {
  if (!itsCubes.has(url)) itsCubes.set(url, (async () => {
    const zarr = await import('https://cdn.jsdelivr.net/npm/zarrita@0.7.5/+esm');
    const root = zarr.root(new zarr.FetchStore(url));
    const read = async n => (await zarr.get(await zarr.open.v2(root.resolve(n), { kind: 'array', attrs: false }))).data;
    const [x, y, md, dt] = await Promise.all(['x', 'y', 'mid_date', 'date_dt'].map(read));
    return { zarr, root, x, y, md, dt, arrays: new Map() };
  })().catch(e => { itsCubes.delete(url); throw e; }));
  return itsCubes.get(url);
}
async function profileIts(it, key, maxDt, onChunk, pl) {
  // Pairs spanning the product's central date, every pfItsStep m from the start of line pl:
  // { d, pairs: [{ t0, t1, v }], cubes (datacubes on the line), end (latest mid date in them, ms) }.
  const { line, cum } = pl, at = dm => alongPath(line, cum, dm);
  const cen = (+it.start + +it.end) / 2 / 86400e3, name = itsVars[key], n = Math.floor(cum[cum.length - 1] / pfItsStep) + 1;
  const d = Float64Array.from({ length: n }, (_, k) => k * pfItsStep), urls = [];
  for (let k = 0; k < n; k++) urls.push(await itsCubeUrl(at(d[k])));
  const pairs = new Map(), jobs = [], cubeUrls = [...new Set(urls.filter(Boolean))];
  let end = -Infinity;
  for (const url of cubeUrls) {
    const cube = await itsCube(url);
    if (!cube.arrays.has(name)) cube.arrays.set(name, await cube.zarr.open.v2(cube.root.resolve(name), { kind: 'array', attrs: false }));
    const arr = cube.arrays.get(name), [tc, yc, xc] = arr.chunks, { md, dt } = cube, idx = [];
    for (let i = 0; i < md.length; i++) {
      if (md[i] > end) end = md[i];
      if (dt[i] <= maxDt && md[i] - dt[i] / 2 <= cen && md[i] + dt[i] / 2 >= cen) idx.push(i);
    }
    if (!idx.length) continue;
    const groups = new Map();  // spatial chunk -> samples in it
    for (let k = 0; k < n; k++) {
      if (urls[k] !== url) continue;
      const [px, py] = at(d[k]);
      const ix = Math.round((px - cube.x[0]) / (cube.x[1] - cube.x[0])), iy = Math.round((py - cube.y[0]) / (cube.y[1] - cube.y[0]));
      if (ix < 0 || iy < 0 || ix >= cube.x.length || iy >= cube.y.length) continue;
      const g = `${Math.floor(iy / yc)},${Math.floor(ix / xc)}`;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ k, ix, iy });
    }
    for (const t of new Set(idx.map(i => Math.floor(i / tc)))) {
      const inT = idx.filter(i => Math.floor(i / tc) === t);
      for (const [g, ss] of groups) jobs.push({ url, cube, arr, t, g, ss, inT });
    }
  }
  const tasks = jobs.map(({ url, cube, arr, t, g, ss, inT }) => async () => {
    const [tc, yc, xc] = arr.chunks, pk = s => `${url}|${name}|${t}|${s.ix},${s.iy}`, need = ss.filter(s => !itsPixCache.has(pk(s)));
    if (need.length) {
      const [gy, gx] = g.split(',').map(Number), t0 = t * tc, y0 = gy * yc, x0 = gx * xc, z = cube.zarr;
      const t1 = Math.min(t0 + tc, arr.shape[0]), y1 = Math.min(y0 + yc, arr.shape[1]), x1 = Math.min(x0 + xc, arr.shape[2]);
      const { data, stride } = await z.get(arr, [z.slice(t0, t1), z.slice(y0, y1), z.slice(x0, x1)]);
      for (const s of need) {
        const pix = new Int16Array(t1 - t0), o = (s.iy - y0) * stride[1] + (s.ix - x0) * stride[2];
        for (let q = 0; q < pix.length; q++) pix[q] = data[q * stride[0] + o];
        itsPixCache.set(pk(s), pix);
      }
    }
    for (const s of ss) {
      const pix = itsPixCache.get(pk(s));
      for (const i of inT) {
        const val = pix[i - t * tc];
        if (val === -32767) continue;
        // The same image pair has the same mid date in every cube, so pairs join up across cube edges.
        const id = `${cube.md[i]}|${cube.dt[i]}`;
        if (!pairs.has(id)) pairs.set(id, { t0: (cube.md[i] - cube.dt[i] / 2) * 86400e3, t1: (cube.md[i] + cube.dt[i] / 2) * 86400e3, v: new Float64Array(n).fill(NaN) });
        pairs.get(id).v[s.k] = val;
      }
    }
  });
  await runPool(tasks, 4, (k, r, count) => onChunk(count, tasks.length));
  return { d, pairs: [...pairs.values()], cubes: cubeUrls.length, end: end * 86400e3 };
}
async function profileItsAnnual(it, key, pl) {
  // The ITS_LIVE annual mosaic (calendar year, 120 m COG) of the year holding the product's central date,
  // as one 'pair': { d, res, year, pairs } (pairs empty, with the reason in none, when there is no mosaic).
  const year = new Date((+it.start + +it.end) / 2).getUTCFullYear(), region = itsAnnualRegion[viewCode.split(':')[1]];
  if (!region) return { year, pairs: [], none: 'no annual mosaics in this projection' };
  const href = `https://its-live-data.s3.amazonaws.com/velocity_mosaic/v2/annual/cog/ITS_LIVE_velocity_120m_${region}_${year}_v02_${itsVars[key]}.tif`;
  if (!(await fetch(href, { method: 'HEAD' })).ok) return { year, pairs: [], none: `no annual mosaic for ${year}` };
  const r = await profileValues({ assets: { [key]: { href, 'raster:bands': [{ nodata: -32767 }] } } }, key, pl);
  return { d: r.d, res: r.res, year, pairs: [{ t0: Date.UTC(year, 0, 1), t1: Date.UTC(year, 11, 31), v: r.v }] };
}
// ITS_LIVE along a line (every line when none is given); the notes and progress are the active line's.
async function refreshProfileIts(pl) {
  if (!pl) { for (const l of pfLines) refreshProfileIts(l); if (!pfShownLines().length) drawProfile(); return; }
  const key = pfKey, it = selected, maxDt = +$('pfItsDt').value, annual = !!it && pfAnnual(it);
  const note = t => { pl.itsNote = t; if (pl === pfA) $('pfItsNote').textContent = t; }, prog = v => { if (pl === pfA) { $('pfProg').hidden = v == null; if (v != null) $('pfProg').value = v; } };
  $('pfItsDt').disabled = annual;
  if (!($('pfIts').checked && pl.line && it && key in itsVars)) { ++pl.itsToken; pl.its = null; note(''); prog(null); drawProfile(); return; }
  if (pl.its && pl.its.it === it && pl.its.key === key && (annual || pl.its.maxDt === maxDt)) return;
  const token = ++pl.itsToken, day = fmtDate(new Date((+it.start + +it.end) / 2));
  pl.its = null; drawProfile();
  note(annual ? 'ITS_LIVE: reading the annual mosaic...' : 'ITS_LIVE: finding the datacubes...');
  try {
    const r = annual ? await profileItsAnnual(it, key, pl) : await profileIts(it, key, maxDt, (count, total) => {
      if (token !== pl.itsToken) return;
      prog(count >= total ? null : count / total);
      note(`ITS_LIVE: read ${count} of ${total} datacube chunks`);
    }, pl);
    if (token !== pl.itsToken) return;
    prog(null);
    pl.its = { it, key, maxDt, annual, ...r };
    const apart = maxDt < 1e5 ? `, up to ${maxDt} d apart` : '';
    note(annual ? (!r.pairs.length ? `ITS_LIVE: ${r.none}.`
        : `ITS_LIVE: ${r.year} annual mosaic, read every ${Math.round(r.res)} m` + (r.pairs[0].v.some(Number.isFinite) ? '.' : ', but it has no data along the line.'))
      : !r.cubes ? 'ITS_LIVE: no datacube along the line.'
      : r.pairs.length ? `ITS_LIVE: ${r.pairs.length} image pairs spanning ${day}${apart}.`
      : `ITS_LIVE: no image pairs spanning ${day}${apart}` + ((+it.start + +it.end) / 2 > r.end ? `; the datacubes end ${fmtDate(new Date(r.end))}.` : '.'));
    drawProfile();
  } catch (e) {
    if (token === pl.itsToken) { prog(null); note(`ITS_LIVE: could not read (${e.message})`); }
  }
}

