// Strain rates from the shown item's vx and vy, computed in the browser for the map view: both read on one
// grid (the view, at the map's pixel size but no finer than the data and at most srMaxPx across), then
// differenced over the smoothing length L (centered differences across L, so features shorter than L are
// smoothed out). Shown as an image over the map, with the value under the pointer in the readout:
//   effective   sqrt(exx^2 + eyy^2 + exx eyy + exy^2) (Glen's second invariant, incompressible ice)
//   along flow  the stretching (+) or compression (-) along the flow direction
//   shear       the shear across the flow direction
//   divergence  exx + eyy (thinning (+) or thickening (-) by flow, for incompressible ice)
// in 1/yr (speeds in m/yr, distances in m). Recomputed when the date changes and for the new view after a pan or zoom.
const srLayer = new ol.layer.Image({ zIndex: 2.5, visible: false });
map.addLayer(srLayer);
const srMaxPx = 1000;
const srKinds = { eff: 'effective strain rate', lon: 'along-flow strain rate', shear: 'shear strain rate', div: 'divergence' };
// what each kind means, under the menu (u, v: the speeds along x and y)
const srKindNotes = {
  eff: 'The overall rate of deformation, whatever its direction: √(exx² + eyy² + exx·eyy + exy²), where exx = ∂u/∂x, '
    + 'eyy = ∂v/∂y and exy = ½(∂u/∂y + ∂v/∂x) from the speeds u and v along x and y. The higher it is, the lower the ice\'s '
    + 'effective viscosity (Glen\'s flow law: η ∝ ε̇ₑ^−2/3 for n = 3); it is highest in shear margins and near calving fronts.',
  lon: 'The rate of stretching (+) or compression (−) in the direction the ice moves: how fast the speed grows '
    + 'downstream. Positive where the ice speeds up, as towards a calving front; negative where it slows down, as behind '
    + 'a pinning point.',
  shear: 'How fast the speed changes across the flow direction: half the change in speed per unit distance across it. '
    + 'Positive where the ice to the left (looking downstream) moves faster, so the two margins of a fast glacier have '
    + 'opposite signs; the effective rate shows both alike.',
  div: 'exx + eyy: how fast the ice spreads out horizontally. Ice can\'t be compressed, so spreading (+) thins it and '
    + 'converging (−) thickens it, by this fraction of its thickness per year, from flow alone (not counting surface melt '
    + 'or snowfall).',
};
function srKindNote() { $('srKindNote').textContent = `${srKindNotes[$('srKind').value]} In 1/yr: 0.01 /yr is 1% a year.`; }
let srShown = null, srToken = 0;  // { kind, grid: { ext, W, H, res }, values, lo, hi, it }

function srAvailable() { return !!(selected?.assets.vx && selected?.assets.vy); }
// the 1/yr values of one kind over a W x H grid of cell res, from vx, vy (m/yr) differenced across k cells each way
function strainField(vx, vy, W, H, res, k, kind) {
  const out = new Float32Array(W * H).fill(NaN), d = 2 * k * res;
  for (let j = k; j < H - k; j++) for (let i = k; i < W - k; i++) {
    const c = j * W + i, e = c + k, w = c - k, n = c - k * W, s = c + k * W;  // rows run north to south
    const exx = (vx[e] - vx[w]) / d, eyy = (vy[n] - vy[s]) / d, exy = ((vx[n] - vx[s]) / d + (vy[e] - vy[w]) / d) / 2;
    let v;
    if (kind === 'eff') v = Math.sqrt(exx * exx + eyy * eyy + exx * eyy + exy * exy);
    else if (kind === 'div') v = exx + eyy;
    else {
      const u = vx[c], q = vy[c], s2 = u * u + q * q;
      v = kind === 'lon' ? (u * u * exx + 2 * u * q * exy + q * q * eyy) / s2 : (exy * (u * u - q * q) + u * q * (eyy - exx)) / s2;
    }
    if (Number.isFinite(v)) out[c] = v;
  }
  return out;
}
async function computeStrain() {
  if (!srAvailable()) return;
  const token = ++srToken, it = selected, kind = $('srKind').value, L = +$('srLen').value;
  const view = map.getView(), ext = view.calculateExtent(map.getSize());
  const { levels: lv } = await assetLevels(it.assets.vx.href);
  // a length L shorter than two cells is widened to two cells (the note gives the length used)
  const res = Math.max(view.getResolution(), lv[0].res, (ext[2] - ext[0]) / srMaxPx, (ext[3] - ext[1]) / srMaxPx);
  const W = Math.round((ext[2] - ext[0]) / res), H = Math.round((ext[3] - ext[1]) / res);
  $('srNote').textContent = 'Reading vx and vy...';
  try {
    const phys = async key => {
      const b = it.assets[key]['raster:bands']?.[0] || {}, f = await readFrame(it, key, ext, res, W, H);
      return f.values.map(v => v * (b.scale ?? 1) + (b.offset ?? 0));
    };
    const [vx, vy] = await Promise.all([phys('vx'), phys('vy')]);
    if (token !== srToken) return;
    const kk = Math.max(1, Math.round(L / 2 / res)), values = strainField(vx, vy, W, H, res, kk, kind);
    const ok = values.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b);
    if (!ok.length) { srClear(); $('srNote').textContent = 'No vx/vy data in this view.'; return; }
    const top = +$('srMax').value > 0 ? +$('srMax').value : +ok[Math.floor(ok.length * 0.98)].toPrecision(2);
    const signed = kind !== 'eff', lo = signed ? -top : 0;
    srShown = { kind, grid: { ext, W, H, res }, values, lo, hi: top, it, L: 2 * kk * res };
    srDraw();
    $('srNote').textContent = `${srKinds[kind]} of ${it.id}, differences across ${msKm(2 * kk * res)}, on ${Math.round(res)} m cells; computed again when the map moves.`;
  } catch (e) {
    if (token === srToken) $('srNote').textContent = `Could not compute: ${e.message}`;
  }
}
function srDraw() {
  const s = srShown, stops = s.kind === 'eff' ? cmaps.magma : cmaps['blue-white-red'];
  const canvas = frameCanvas({ values: s.values }, s.grid.W, s.grid.H, buildLut(stops), s.lo, s.hi, '');
  srLayer.setSource(new ol.source.ImageStatic({ url: canvas.toDataURL('image/png'), imageExtent: s.grid.ext, projection: viewCode }));
  srLayer.setVisible(true); applyLayers();
  $('srBar').style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
  const r = v => String(+v.toPrecision(3));
  $('srMin').textContent = r(s.lo); $('srMid').textContent = s.kind === 'eff' ? '1/yr' : '0  (1/yr)'; $('srMaxL').textContent = r(s.hi);
  $('srLegend').hidden = false; $('srClear').hidden = false; syncMapBar();
}
function srClear() {
  ++srToken; srShown = null; srLayer.setVisible(false); srLayer.setSource(null); applyLayers();
  $('srLegend').hidden = true; $('srClear').hidden = true; $('srNote').textContent = ''; syncMapBar();
}
// readout line: the strain rate under the pointer ('' when none is shown or no value there)
function strainNote(coord) {
  const s = srShown;
  if (!s || !srLayer.getVisible()) return '';
  const { ext, W, H, res } = s.grid, i = Math.floor((coord[0] - ext[0]) / res), j = Math.floor((ext[3] - coord[1]) / res);
  const v = i >= 0 && j >= 0 && i < W && j < H ? s.values[j * W + i] : NaN;
  return Number.isFinite(v) ? `<b>${srKinds[s.kind]}</b> ${+v.toPrecision(3)} /yr` : '';
}
// after the shown item changes: the section follows whether it has vx and vy, and a strain map is redone
function refreshStrain() {
  $('srSec').hidden = !srAvailable();
  if (!srAvailable()) { if (srShown) srClear(); return; }
  if (srShown && srShown.it !== selected) computeStrain();
}
$('srCompute').onclick = computeStrain;
// a strain map shown is computed again for the new view after each pan or zoom, but not while a figure or the
// 3D view draws the map at another size (under its cover), nor when the map comes back to the view computed
map.on('moveend', () => {
  if (!srShown || !srLayer.getVisible() || document.querySelector('#mapwrap .figCover')) return;
  const ext = map.getView().calculateExtent(map.getSize()), g = srShown.grid;
  if (!ext.every((v, i) => Math.abs(v - g.ext[i]) < g.res / 2)) computeStrain();
});
$('srClear').onclick = srClear;
for (const id of ['srKind', 'srLen']) $(id).onchange = () => { srKindNote(); if (srShown) computeStrain(); };
srKindNote();
$('srMax').onchange = () => { if (srShown) computeStrain(); };
