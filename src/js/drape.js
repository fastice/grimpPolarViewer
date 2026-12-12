// 3D view: the map as shown (data, overlays, lines and points) draped over the DEM for the area on screen, drawn
// with three.js (WebGL, on the device's GPU). It is a snapshot: close it and show it again after changing the map.
// The DEM is read on a grid of d3Cells cells along the longer side, from the overview level nearest that spacing;
// heights are in km like x and y, scaled by the vertical exaggeration (default: relief a tenth of the width).
// Azimuth is the map direction the view looks toward (0 = up the map, clockwise), tilt the angle from straight
// down; both follow a drag of the view, and typed values move it.
const threeUrl = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
const orbitUrl = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';
const linesUrls = ['LineSegmentsGeometry', 'LineMaterial', 'LineSegments2'].map(f => `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/lines/${f}.js`);  // wide lines
// the DEM draped over in each projection: the GrIMP DEM in Greenland, REMA v2.0 (PGC's 32 m mosaic tiles in one
// COG, tools/makeRemaCog.sh) in Antarctica; both heights above the WGS84 ellipsoid. REMA has no data beyond about
// 88 S (and some voids): the view fills DEM gaps from BedMachine's surface.
const remaItem = { id: 'rema-dem', assets: { dem: { href: 'https://s3.kopah.uw.edu/ianj-grimp/public/rema/v2.0/REMA_32m_v2.0_dem.tif',
  'raster:bands': [{ nodata: -9999, unit: 'm' }] } } };
const d3Dems = { 'EPSG:3413': [demItem, 'the GrIMP DEM (30 m)'], 'EPSG:3031': [remaItem, 'REMA v2.0 (32 m)'] };
const d3TexScale = 3;  // how much finer than on screen the map texture is drawn
const d3Cells = matchMedia('(pointer: coarse)').matches ? 256 : 512, d3CellsMax = 2 * d3Cells;  // DEM cells across; Sharpen doubles them, to d3CellsMax
const d3Fov = 35;  // the camera's field of view (degrees, top to bottom), but on a flight
let d3 = null;  // { renderer, scene, camera, controls, top, topMap, topColors, bed, bedMap, bedColors, tex, dist, name, ... }

function d3Refresh() {
  $('d3Sec').hidden = !selected || !d3Dems[viewCode];
  if (d3Dems[viewCode]) $('d3DemName').textContent = d3Dems[viewCode][1];
}

// far enough back that the area, turned to azimuth az (radians), fits the screen's shape; d3.zoom scales it
function d3Fit(az) {
  const across = Math.abs(d3.wk * Math.cos(az)) + Math.abs(d3.hk * Math.sin(az)), deep = Math.abs(d3.wk * Math.sin(az)) + Math.abs(d3.hk * Math.cos(az));
  return 2 * Math.max(deep, across * $('d3View').clientHeight / $('d3View').clientWidth);
}
// the camera from the azimuth and tilt boxes, looking at the middle of the area
function d3Place() {
  if (!d3) return;
  const az = (+$('d3Az').value || 0) * Math.PI / 180, tilt = Math.min(89, Math.max(0, +$('d3Tilt').value || 0)) * Math.PI / 180;
  d3.dist = d3Fit(az) * d3.zoom;
  const t = d3.controls.target, r = d3.dist;
  d3.camera.position.set(t.x - r * Math.sin(tilt) * Math.sin(az), t.y - r * Math.sin(tilt) * Math.cos(az), t.z + r * Math.cos(tilt));
  d3.controls.update(); d3Draw();
}
function d3FromCamera() {  // the boxes from a dragged camera
  const d = d3.camera.position.clone().sub(d3.controls.target);
  d3.dist = d.length(); d3.zoom = d3.dist / d3Fit((Math.atan2(-d.x, -d.y) + 2 * Math.PI) % (2 * Math.PI));
  $('d3Az').value = Math.round((Math.atan2(-d.x, -d.y) * 180 / Math.PI + 360) % 360);
  $('d3Tilt').value = Math.round(Math.acos(Math.min(1, d.z / d3.dist)) * 180 / Math.PI);
}
function d3Draw() { if (d3) d3.renderer.render(d3.scene, d3.camera); }
function d3Size() {
  if (!d3) return;
  const c = $('d3View'), w = c.clientWidth, h = c.clientHeight;
  d3.renderer.setSize(w, h, false); d3.camera.aspect = w / h; d3.camera.updateProjectionMatrix();
  if (d3.dots) d3.renderer.getDrawingBufferSize(d3.dots.material.resolution);
  if (d3.pathLine) d3.renderer.getDrawingBufferSize(d3.pathLine.children[0].material.resolution);
  d3Draw();
}

// colors by height above the geoid, for the surface or bed colored by height, stretched to the heights in view (one
// scale for both): blues from the lowest point (if below sea level) to 0, sand to brown to white from 0 to the highest;
// d3Ramp's stops are fractions of those two ranges, and the view's color bar shows them
const d3Ramp = [[-1, 0x08306b], [-0.3, 0x2171b5], [0, 0x9ecae1], [0, 0xd8c69a], [0.4, 0x9c7a50], [0.75, 0x5c4129], [1, 0xf2f2f2]];
function d3HeightColor(v, lo, hi, c) {
  const x = v < 0 ? Math.max(-1, v / -lo) : Math.min(1, v / hi), r = v < 0 ? d3Ramp.slice(0, 3) : d3Ramp.slice(3);
  const k = Math.max(0, Math.min(r.length - 2, r.findIndex(([s]) => s > x) - 1));
  const f = Math.max(0, Math.min(1, (x - r[k][0]) / (r[k + 1][0] - r[k][0])));
  return c.setHex(r[k][1]).lerp(new THREE.Color(r[k + 1][1]), f);
}
function d3HeightLegend(lo, hi) {  // the color bar: lo (when below sea level) to hi, positions by height
  const neg = lo < 0 ? -lo : 0, at = v => `${((v + neg) / (neg + hi) * 100).toFixed(2)}%`, hex = c => `#${c.toString(16).padStart(6, '0')}`;
  const stops = d3Ramp.filter(([s]) => neg || s >= 0).map(([s, c], n) => `${hex(c)} ${at(s < 0 || (s === 0 && n < 3) ? s * neg : s * hi)}`);
  $('d3LegendBar').style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
  const r = v => Math.round(v / 10) * 10;
  // the ends, then 0 and the middle of the heights above it where they are not too near a label already kept
  const f = v => (v + neg) / (neg + hi), ticks = [neg ? r(lo) : 0, r(hi)];
  for (const v of [0, r(hi / 2)]) if (ticks.every(t => Math.abs(f(v) - f(t)) > 0.3)) ticks.push(v);  // room for 4 digits on a phone
  $('d3LegendTicks').replaceChildren(...ticks.sort((a, b) => a - b).map(v => { const s = document.createElement('span'); s.textContent = v; s.style.left = at(v); return s; }));
}
// a W x H mesh of heights z (m, NaN for none), its z in km above lo
function d3Mesh(w, h, W, H, z, lo, fill) {
  const geom = new THREE.PlaneGeometry(w / 1000, h / 1000, W - 1, H - 1), pos = geom.attributes.position;
  for (let i = 0; i < W * H; i++) pos.setZ(i, ((Number.isFinite(z[i]) ? z[i] : fill[i]) - lo) / 1000);
  geom.computeVertexNormals();
  return geom;
}
// Show: the map on the surface; the surface colored by height; the surface (see-through, at the opacity chosen,
// raised by the height typed to pull it apart from the bed) over the bed; the map on the bed; the bed colored by height
const d3OnBed = mode => mode === 'bed' || mode === 'bedColors';
const d3Raised = () => d3?.bed && $('d3Mode').value === 'both' ? Math.max(0, +$('d3Raise').value || 0) : 0;  // m
function d3Apply() {
  if (!d3) return;
  const mode = d3.bed || !d3OnBed($('d3Mode').value) && $('d3Mode').value !== 'both' ? $('d3Mode').value : 'surface';
  const op = mode === 'both' ? +$('d3Op').value : 1;
  $('d3OpRow').hidden = $('d3RaiseRow').hidden = mode !== 'both';
  const colors = mode === 'surfaceColors' || mode === 'bedColors' || mode === 'both';
  $('d3LegendRow').hidden = !colors; $('d3Legend').hidden = !colors || !$('d3LegendOn').checked;
  if (colors) d3HeightLegend(...d3.ranges[mode === 'surfaceColors' ? 'surface' : 'all']);
  d3.top.material = mode === 'surfaceColors' ? d3.topColors : d3.topMap;
  const m = d3.top.material;
  d3.top.visible = !d3OnBed(mode) && op > 0;
  m.opacity = op; m.transparent = op < 1; m.depthWrite = op >= 1; m.needsUpdate = true;
  if (d3.bed) { d3.bed.visible = mode === 'both' || d3OnBed(mode); d3.bed.material = mode === 'bed' ? d3.bedMap : d3.bedColors; }
  d3Exaggerate();
}

async function d3Show(keepPath = false, cells = d3Cells) {  // keepPath: a path kept though it leaves the area (Sharpen, a preset, a link)
  const note = t => { $('d3Note').textContent = t; };
  const [dem] = d3Dems[viewCode] || [], bm = bmItems[viewCode];
  if (!dem || !selected) return;
  $('d3Show').disabled = $('d3Sharpen').disabled = true; note('Reading the DEM and the bed...');
  try {
    await loadScript(threeUrl); await loadScript(orbitUrl);
    const size = map.getSize(), e = map.getView().calculateExtent(size), w = e[2] - e[0], h = e[3] - e[1];
    const res = Math.max(w, h) / cells, W = Math.max(2, Math.round(w / res)), H = Math.max(2, Math.round(h / res));
    // BedMachine's bed and thickness too (heights above the geoid): its bed is moved to the DEM's ellipsoid heights
    // by the median of DEM - (bed + thickness), BedMachine's surface, over the area
    const [z, bed, thk] = await Promise.all([readFrame(dem, 'dem', e, res, W, H).then(r => r.values),
      ...(bm ? ['bed', 'thickness'].map(k => readFrame(bm, k, e, res, W, H).then(r => r.values).catch(() => null)) : [null, null])]);
    let lo = Infinity, hi = -Infinity;
    for (const v of z) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!Number.isFinite(lo)) throw new Error('the DEM has no heights here');
    let shift = null;
    if (bed && thk) {
      const d = [];
      for (let i = 0; i < z.length; i += 7) if (Number.isFinite(z[i]) && Number.isFinite(bed[i]) && Number.isFinite(thk[i])) d.push(z[i] - bed[i] - thk[i]);
      if (d.length) { d.sort((a, b) => a - b); shift = d[d.length >> 1]; }
    }
    const zFill = new Float32Array(z.length).fill(lo);  // no DEM: at the lowest height
    let bedZ = null;
    if (shift !== null) {
      bedZ = new Float32Array(z.length);
      for (let i = 0; i < z.length; i++) bedZ[i] = Number.isFinite(bed[i]) ? bed[i] + shift : Number.isFinite(z[i]) ? z[i] : lo;
      for (let i = 0; i < z.length; i++) if (!Number.isFinite(z[i]) && Number.isFinite(bed[i]) && Number.isFinite(thk[i])) zFill[i] = Math.max(lo, bed[i] + thk[i] + shift);
    }
    // the map as drawn now, in two passes: the imagery d3TexScale times larger at d3TexScale times finer a resolution
    // (as figure.js does), so that much sharper on the surface (its finer overviews read); then the lines and labels
    // (outlines, basins, contours, arrows: the vector layers) at the screen's size with the pixel ratio raised instead,
    // so as wide against the ground as in 2D (drawn the first way they would be d3TexScale times thinner, near
    // invisible). At most 4096 pixels across, the screen's pixel ratio giving way first (a phone's 3 would leave no
    // room for k); a vector layer is left out of the first pass by its opacity (contours set their own visibility as
    // the view moves), the others out of the second by their visibility (not drawn at all, as they would be at opacity 0)
    const view = map.getView(), was = { center: view.getCenter(), res: view.getResolution(), ratio: map.getPixelRatio() }, big = Math.max(...size);
    const k = Math.max(1, Math.min(d3TexScale, 4096 / big)), ratio = Math.min(was.ratio, 4096 / (big * k)), px = k * ratio;
    const cover = document.createElement('div');
    cover.className = 'figCover'; cover.textContent = 'Making the 3D view...';
    $('mapwrap').append(cover);
    const tex = document.createElement('canvas'), tg = tex.getContext('2d');
    tex.width = Math.round(size[0] * px); tex.height = Math.round(size[1] * px);
    const ops = new Map(map.getAllLayers().map(l => [l, [l.getOpacity(), l.getVisible()]])), isLine = l => l instanceof ol.layer.Vector;
    try {
      for (const l of ops.keys()) if (isLine(l)) l.setOpacity(0);
      map.setSize([Math.round(size[0] * k), Math.round(size[1] * k)]); map.setPixelRatio(ratio);
      view.setCenter(was.center); view.setResolution(was.res / k);
      await waitRender(120000);
      d3DrawFree(tg, compositeMap(tex.width, tex.height, ratio, '#000000'));
      for (const [l, [o, v]] of ops) if (isLine(l)) l.setOpacity(o); else l.setVisible(false);
      map.setSize(size); map.setPixelRatio(px);
      view.setCenter(was.center); view.setResolution(was.res);
      await waitRender(120000);
      d3DrawFree(tg, compositeMap(tex.width, tex.height, px, 'rgba(0, 0, 0, 0)'));
    } finally {
      for (const [l, [o, v]] of ops) { l.setOpacity(o); l.setVisible(v); }
      map.setPixelRatio(was.ratio); map.updateSize(); view.setCenter(was.center); view.setResolution(was.res);
      cover.remove();
    }
    // the renderer (its WebGL context) kept from the view before: a phone may refuse a new context
    const kept = d3?.renderer;
    d3Close(!!kept);
    $('d3View').hidden = false;
    const renderer = kept || new THREE.WebGLRenderer({ canvas: $('d3Canvas'), antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor);
    const t = new THREE.CanvasTexture(tex); t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    // heights above the geoid (the DEM's less the bed's shift, when the bed gave one) for the colors: the surface's
    // over its own heights, the bed's over both (one scale for the surface over the bed)
    const geo = shift ?? 0, zs = Float32Array.from(z, (v, i) => (Number.isFinite(v) ? v : zFill[i]) - geo);
    let sLo = 0, sHi = 1;
    for (const v of zs) { sLo = Math.min(sLo, v); sHi = Math.max(sHi, v); }
    let cLo = sLo, cHi = sHi;
    if (bedZ) for (const v of bedZ) { cLo = Math.min(cLo, v - geo); cHi = Math.max(cHi, v - geo); }
    const topGeom = d3Mesh(w, h, W, H, z, lo, zFill), tc = new Float32Array(z.length * 3), c0 = new THREE.Color();
    for (let i = 0; i < z.length; i++) d3HeightColor(zs[i], sLo, sHi, c0).toArray(tc, i * 3);
    topGeom.setAttribute('color', new THREE.BufferAttribute(tc, 3));
    const topMap = new THREE.MeshLambertMaterial({ map: t }), topColors = new THREE.MeshLambertMaterial({ vertexColors: true });
    const top = new THREE.Mesh(topGeom, topMap);
    top.renderOrder = 1;
    scene.add(top, new THREE.AmbientLight(0xffffff, 0.65));
    let bedMesh = null, bedMap = null, bedColors = null;
    if (bedZ) {
      const g = d3Mesh(w, h, W, H, bedZ, lo, bedZ), col = new Float32Array(bedZ.length * 3), c = new THREE.Color();
      for (let i = 0; i < bedZ.length; i++) d3HeightColor(bedZ[i] - shift, cLo, cHi, c).toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      bedColors = new THREE.MeshLambertMaterial({ vertexColors: true }); bedMap = new THREE.MeshLambertMaterial({ map: t });
      bedMesh = new THREE.Mesh(g, bedColors); scene.add(bedMesh);
    }
    const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-1, 1, 1.2); scene.add(sun);  // from the upper left, as in a hillshade
    const camera = new THREE.PerspectiveCamera(d3Fov, 1, 0.01, 1e5); camera.up.set(0, 0, 1);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = 89 * Math.PI / 180;
    controls.addEventListener('change', () => { d3FromCamera(); d3Draw(); });
    d3 = { renderer, scene, camera, controls, top, topMap, topColors, bed: bedMesh, bedMap, bedColors, tex: t, dist: 1, zoom: 1, wk: w / 1000, hk: h / 1000, cells,
      e, res, W, H, lo, ranges: { surface: [sLo, sHi], all: [cLo, cHi] }, zTop: Float32Array.from(z, (v, i) => Number.isFinite(v) ? v : zFill[i]), zBed: bedZ, it: selected, flow: null, dots: null, raf: 0,
      name: `${selected.id}_${$('asset').value}_3d` };
    $('d3DotsRow').hidden = !hasFlow(selected);
    if (!$('d3Ex').dataset.typed) $('d3Ex').value = Math.min(50, Math.max(1, Math.round(Math.max(w, h) / 10 / Math.max(hi - lo, 1))));
    for (const o of $('d3Mode').options) o.disabled = !bedMesh && (o.value === 'both' || d3OnBed(o.value));
    if (d3StartZoom) { d3.zoom = d3StartZoom; d3StartZoom = null; }
    d3PathOptions();
    if (d3StartPath) d3StartFlight();
    if (!keepPath && d3PathMap.some(([x, y]) => x < e[0] || x > e[2] || y < e[1] || y > e[3])) d3PathReset();  // Show elsewhere: a fresh start
    if (d3PathMap.length) for (const u of linesUrls) await loadScript(u);  // a path kept from before, drawn
    d3Exaggerate(); d3Apply(); d3Size(); d3Place(); d3Dots(); d3PathUi(); d3FlyTime();
    note(`${W} x ${H} DEM cells of ${Math.round(res)} m; heights ${Math.round(lo)} to ${Math.round(hi)} m. `
      + (bedMesh ? `Bed: ${bm.name}, raised ${Math.round(shift)} m from the geoid to the DEM's ellipsoid heights. ` : bm ? 'The bed could not be read. ' : '')
      + 'Drag to turn, right-drag to move, scroll to zoom.');
  } catch (err) {
    note(`Could not make the 3D view: ${err.message}`);
  } finally { $('d3Show').disabled = $('d3Sharpen').disabled = false; }
}
// Flow traces: white streaks drifting over the surface shown (or the bed) along the item's vx/vy, read on the DEM grid
// when first ticked. Like the flow arrows, their speed goes with the log of the ice's (from arrowMinSpeed, still, to
// the 95th percentile of the speeds in view, d3DotStep cells a frame), so slow ice shows short streaks, not specks;
// the flow is interpolated between cells, so the streaks curve smoothly; a particle lives d3Life frames, or
// until it leaves the data (where it stops), then starts again at a random cell of moving ice, more often the faster
// the ice (weighted by the fourth root of the speed, so slow ice has its share). Each draws its last d3Trail positions as a d3TraceWidth px line
// fading to nothing behind it (white to black, added to the scene's colors), brighter the faster the ice (d3DotDim
// to 85% white) and faded in and out over d3DotFade frames at the start and end of its life, so none pops; a
// streak's length shows its speed.
const d3DotStep = 0.3, d3Trail = 120, d3Life = 300, d3TraceWidth = 1.2, d3DotDim = 0.4, d3DotFade = 20, d3DotMax = matchMedia('(pointer: coarse)').matches ? 600 : 1800;  // as thin and sparse as the map's
async function d3Dots() {
  if (!d3) return;
  const on = $('d3DotsOn').checked && hasFlow(d3.it), was = d3;
  cancelAnimationFrame(d3.raf); d3.raf = 0;
  if (d3.dots) d3.dots.visible = on;
  if (!on) { d3Draw(); return; }
  if (!d3.flow) {
    const bands = ['vx', 'vy'].map(k => d3.it.assets[k]['raster:bands']?.[0] || {});
    let vx, vy;
    try {
      [vx, vy] = (await Promise.all(['vx', 'vy'].map(k => readFrame(d3.it, k, d3.e, d3.res, d3.W, d3.H))))
        .map((f, n) => f.values.map(v => v * (bands[n].scale ?? 1) + (bands[n].offset ?? 0)));
    } catch (err) { $('d3Note').textContent = `Could not read the flow for the traces (${err.message})`; return; }
    if (d3 !== was) return;
    try { for (const u of linesUrls) await loadScript(u); } catch (err) { $('d3Note').textContent = `Could not load the traces (${err.message})`; return; }
    if (d3 !== was) return;
    const moving = [], speeds = [], cum = [];
    for (let k = 0; k < vx.length; k++) { const s = Math.hypot(vx[k], vy[k]); if (s >= arrowMinSpeed) { moving.push(k); speeds.push(s); cum.push((cum[cum.length - 1] || 0) + Math.sqrt(Math.sqrt(s))); } }
    if (!moving.length) return;
    const sorted = [...speeds].sort((a, b) => a - b);
    d3.flow = { vx, vy, moving, cum, logTop: Math.log(Math.max(sorted[Math.floor(0.95 * (sorted.length - 1))], 10 * arrowMinSpeed) / arrowMinSpeed) };
    const n = Math.min(d3DotMax, moving.length * 2), seg = d3Trail - 1, g = new THREE.LineSegmentsGeometry();
    g.setPositions(new Float32Array(n * seg * 6)); g.setColors(new Float32Array(n * seg * 6));
    const m = new THREE.LineMaterial({ vertexColors: true, linewidth: d3TraceWidth * (window.devicePixelRatio || 1), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    d3.renderer.getDrawingBufferSize(m.resolution);
    d3.dots = new THREE.LineSegments2(g, m);
    d3.dots.renderOrder = 2; d3.dots.frustumCulled = false;
    d3.parts = Array.from({ length: n }, () => d3Spawn({ age: Math.floor(Math.random() * d3Life), hist: new Float32Array(d3Trail * 3) }));
    d3.scene.add(d3.dots);
    for (let t = 1; t < d3Trail; t++) d3MoveDots(false);  // shown with their trails already grown
    d3MoveDots();
    if (!$('d3DotsOn').checked) { d3.dots.visible = false; return; }
  }
  const frame = () => { if (!d3.rec) { d3MoveDots(); d3Draw(); } d3.raf = requestAnimationFrame(frame); };  // a video moves them itself
  d3.raf = requestAnimationFrame(frame);
}
function d3Spawn(q) {
  const c = d3.flow.cum, r = Math.random() * c[c.length - 1];
  let a = 0, b = c.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (c[m] < r) a = m + 1; else b = m; }  // the cell whose share of the summed weight holds r
  const k = d3.flow.moving[a];
  q.x = k % d3.W + Math.random(); q.y = Math.floor(k / d3.W) + Math.random(); q.fresh = true;  // its trail starts here
  return q;
}
function d3MoveDots(draw = true) {
  const f = d3.flow, W = d3.W, H = d3.H, buf = d3.dots.geometry.attributes.instanceStart.data, pos = buf.array, ex = Math.max(0.1, +$('d3Ex').value || 1);
  const cbuf = d3.dots.geometry.attributes.instanceColorStart.data, col = cbuf.array;
  // on the mesh: its vertices are the grid's cell centers, spaced wk / (W - 1) by hk / (H - 1), and heights between them
  // are interpolated as the surface's; lifted 10 m (exaggerated) so the lines stay above it
  const z = d3OnBed($('d3Mode').value) && d3.zBed ? d3.zBed : d3.zTop, lift = (10 + d3Raised()) / 1000 * ex;
  const sx = d3.wk / (W - 1), sy = d3.hk / (H - 1);
  const seg = d3Trail - 1;
  d3.parts.forEach((q, n) => {
    if (!(q.age++ < d3Life)) { q.age = 0; d3Spawn(q); }
    let gx = Math.min(W - 1, Math.max(0, q.x - 0.5)), gy = Math.min(H - 1, Math.max(0, q.y - 0.5));
    let i = Math.min(W - 2, Math.floor(gx)), j = Math.min(H - 2, Math.floor(gy)), fx = gx - i, fy = gy - j, o = j * W + i;
    const inside = q.x >= 0 && q.y >= 0 && q.x < W && q.y < H;
    const lerp = a => (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fy) + (a[o + W] * (1 - fx) + a[o + W + 1] * fx) * fy;
    let u = inside ? lerp(f.vx) : NaN, v = inside ? lerp(f.vy) : NaN;
    if (inside && !Number.isFinite(u + v)) { const k = Math.floor(q.y) * W + Math.floor(q.x); u = f.vx[k]; v = f.vy[k]; }  // by a gap: the cell's own
    let s = 0;
    if (!Number.isFinite(u + v)) q.age = Math.max(q.age, d3Life - d3DotFade);  // off the data: stops and fades out
    else {
      s = Math.hypot(u, v);
      const step = s > arrowMinSpeed ? d3DotStep * Math.min(1.2, Math.log(s / arrowMinSpeed) / f.logTop) / s : 0;
      q.x += u * step; q.y -= v * step;  // map y is up, grid rows down
      gx = Math.min(W - 1, Math.max(0, q.x - 0.5)); gy = Math.min(H - 1, Math.max(0, q.y - 0.5));
      i = Math.min(W - 2, Math.floor(gx)); j = Math.min(H - 2, Math.floor(gy)); fx = gx - i; fy = gy - j; o = j * W + i;
    }
    if (s) q.b = d3DotDim + (0.85 - d3DotDim) * Math.min(1, Math.max(0, Math.log(s / arrowMinSpeed) / f.logTop));
    const b = (q.b ?? d3DotDim) * Math.min(1, q.age / d3DotFade, (d3Life - q.age) / d3DotFade);
    if (draw) for (let m = 0, c = n * seg * 6; m < seg; m++, c += 6) { const c0 = b * (1 - m / seg), c1 = b * (1 - (m + 1) / seg); col[c] = col[c + 1] = col[c + 2] = c0; col[c + 3] = col[c + 4] = col[c + 5] = c1; }
    const zb = (z[o] * (1 - fx) + z[o + 1] * fx) * (1 - fy) + (z[o + W] * (1 - fx) + z[o + W + 1] * fx) * fy;
    const h = q.hist, x = gx * sx - d3.wk / 2, y = d3.hk / 2 - gy * sy, zz = (zb - d3.lo) / 1000 * ex + lift;
    // the trail is a ring: the newest position at q.h, older ones before it
    if (q.fresh) { for (let m = 0; m < d3Trail * 3; m += 3) { h[m] = x; h[m + 1] = y; h[m + 2] = zz; } q.h = 0; q.fresh = false; }
    else { q.h = (q.h + 1) % d3Trail; h[q.h * 3] = x; h[q.h * 3 + 1] = y; h[q.h * 3 + 2] = zz; }
    if (draw) for (let m = 0, c = n * seg * 6, a = q.h * 3; m < seg; m++, c += 6) {
      const b = a ? a - 3 : seg * 3;
      pos[c] = h[a]; pos[c + 1] = h[a + 1]; pos[c + 2] = h[a + 2]; pos[c + 3] = h[b]; pos[c + 4] = h[b + 1]; pos[c + 5] = h[b + 2]; a = b;
    }
  });
  buf.needsUpdate = true; cbuf.needsUpdate = true;
}
function d3Exaggerate() {
  if (!d3) return;
  const x = Math.max(0.1, +$('d3Ex').value || 1);
  d3.top.scale.z = x; if (d3.bed) d3.bed.scale.z = x;
  d3.top.position.z = d3Raised() / 1000 * x;
  d3PathDraw();
  d3Draw();
}
// a phone's Safari frees a canvas's memory only when it is sized to nothing, and past its limit refuses new canvases
// (the 2D map's too): the texture's canvases emptied once used, and Close gives back the WebGL context, the next view
// drawing on a fresh canvas
const d3Free = c => { c.width = c.height = 0; };
const d3DrawFree = (g, c) => { g.drawImage(c, 0, 0); d3Free(c); };
function d3FreshCanvas() { const old = $('d3Canvas'), c = old.cloneNode(false); old.replaceWith(c); d3Free(old); }
function d3Close(keepRenderer = false) {
  $('d3View').hidden = true;
  if (!d3) return;
  if (d3.rec) d3.rec.stop();
  if (d3.flying) d3.flying();
  cancelAnimationFrame(d3.raf);
  if (d3.dots) { d3.dots.geometry.dispose(); d3.dots.material.dispose(); }
  d3.controls.dispose(); d3.top.geometry.dispose(); d3.topMap.dispose(); d3.topColors.dispose(); d3.tex.dispose(); d3Free(d3.tex.image);
  if (d3.bed) { d3.bed.geometry.dispose(); d3.bedMap.dispose(); d3.bedColors.dispose(); }
  d3PathClear(); if (!keepRenderer) { d3.renderer.dispose(); d3.renderer.forceContextLoss(); d3FreshCanvas(); }
  d3 = null; d3PathUi();
}

// Video: records the view as it moves (the flow traces if ticked, and any turning or zooming meanwhile) for
// d3RecSecs seconds (at most d3RecMax), turning the camera about the center by d3RecTurn degrees (clockwise from above)
// evenly over that time; a second click or Close stops it sooner. Made frame by frame as an MP4 (WebCodecs, as Save
// movie is): frame i is the view at i / d3RecFps s, drawn no sooner than then but as late as the computer needs, so the
// video runs smoothly however slowly it draws (the traces move d3RecDots steps a frame, as at 60 frames/s on screen).
// The frames are drawn at the screen's full resolution and scaled down to at most d3RecMaxPx pixels in all, which
// smooths the lines (and stays inside the H.264 encoders' sizes: Chrome's saved nothing from a 4K-sized canvas)
const d3RecMax = 300, d3RecMaxPx = 2560 * 1440, d3RecFps = 30, d3RecDots = 2;
async function d3Record() {
  if (!d3) return;
  if (d3.rec) { d3.rec.stop(); return; }
  if (d3.flying) d3.flying();
  const c = $('d3Canvas'), btn = $('d3Rec'), say = t => { $('d3ShareNote').textContent = t; setTimeout(() => { $('d3ShareNote').textContent = ''; }, 6000); };
  if (!('VideoEncoder' in window)) return say('This browser cannot record video; use a recent Chrome, Edge, Safari (16.4+) or Firefox (130+).');
  const s = Math.min(1, Math.sqrt(d3RecMaxPx / (c.width * c.height))), W = 2 * Math.round(c.width * s / 2), H = 2 * Math.round(c.height * s / 2);
  const fps = d3RecFps, bitrate = Math.round(Math.min(20e6, Math.max(4e6, W * H * fps * 0.2))), codec = await pickH264(W, H, bitrate, fps);
  if (!codec) return say(`This browser cannot encode H.264 at ${W} x ${H}.`);
  try { await loadScript(mp4MuxerUrl); } catch (err) { return say(`Could not record: ${err.message}.`); }
  if (!d3 || d3.rec) return;
  const secs = d3Secs(), n = Math.max(1, Math.round(secs * fps)), turn = (+$('d3RecTurn').value || 0) * Math.PI / 180;
  const plan = d3PathMap.length > 1 && !d3.drawing ? d3FlyPlan() : null, name = d3.name, dots = d3.dots?.visible && d3.flow;
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory' });
  let failure = null, stopped = false, turned = 0, i = 0;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failure = e; } });
  enc.configure({ codec, width: W, height: H, bitrate, framerate: fps });
  const vc = document.createElement('canvas'); vc.width = W; vc.height = H;
  const vctx = vc.getContext('2d'); vctx.imageSmoothingQuality = 'high';
  const rec = d3.rec = { stop: () => { stopped = true; } }, t0 = performance.now();
  if (plan) { d3.controls.enabled = false; d3FlyLens(true); d3FlyCtl('recFlying'); }
  btn.textContent = 'Stop 0 s';
  try {
    while (i < n && !stopped && d3?.rec === rec) {
      await new Promise(r => requestAnimationFrame(r));
      if (performance.now() - t0 < i * 1000 / fps || enc.encodeQueueSize > 4) continue;  // not yet its time, or the encoder behind
      if (failure) throw failure;
      const t = i / fps;  // the camera on the flight, or turned about the target to where it should be at t (a drag meanwhile adds to it)
      if (plan) d3FlyAt(plan, n > 1 ? i / (n - 1) : 1);
      else if (turn) {
        const a = turn * (n > 1 ? i / (n - 1) : 1) - turned, d = d3.camera.position.clone().sub(d3.controls.target), cs = Math.cos(a), sn = Math.sin(a);
        d3.camera.position.set(d3.controls.target.x + d.x * cs + d.y * sn, d3.controls.target.y - d.x * sn + d.y * cs, d3.camera.position.z);
        turned += a; d3.controls.update(); d3FromCamera();
      }
      if (dots && d3.dots.visible) { for (let k = 1; k < d3RecDots; k++) d3MoveDots(false); d3MoveDots(); }
      d3Draw();
      vctx.drawImage(c, 0, 0, W, H);
      const vf = new VideoFrame(vc, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: i % (2 * fps) === 0 }); vf.close();
      btn.textContent = `Stop ${Math.floor(t)} s`; i++;
    }
    if (!i) throw new Error('no frames');
    await enc.flush();
    if (failure) throw failure;
    muxer.finalize();
    saveBlob(new Blob([muxer.target.buffer], { type: 'video/mp4' }), `${name}.mp4`);
  } catch (err) {
    say(i ? `Could not record: ${err.message}.` : 'Nothing was recorded.');
  } finally {
    if (enc.state !== 'closed') enc.close();
    if (d3?.rec === rec) { d3.rec = null; d3.controls.enabled = true; if (plan) d3FlyLens(false); d3Draw(); }
    d3FlyCtl('');
    btn.textContent = 'Video';
  }
}
const d3Secs = () => Math.min(d3RecMax, Math.max(1, +$('d3RecSecs').value || 10));

// Flight path: points clicked on the surface (Draw path, then Done; a drag still turns the view) make a path, kept in
// map coordinates so it stays through Sharpen and Show again; Done sets the Video box's seconds from its length
// (d3FlySecsAcross to cross the whole area) and the height to d3FlyHighOfPath of it (in the scene, so less for a
// larger vertical exaggeration). Fly moves the camera along it (centripetal Catmull-Rom, its corners rounded) over
// those seconds, easing in and out, level (a constant altitude, as an aircraft flies) d3FlyHigh m above the highest
// ice along it (exaggerated with it),
// through a wider lens (d3FlyFov degrees across: a 35 degree view from low down is a telephoto's), looking at the
// ground on the path d3FlyAhead times its height ahead, but at most d3FlyAheadMax of the path, so it turns before a
// corner and, flown higher, looks more steeply down at the path; with a path, Video records the flight.
const d3FlySecsAcross = 30, d3FlyHighOfPath = 0.12, d3FlyAhead = 1.6, d3FlyAheadMax = 0.25;
// Preset flight paths (map units, EPSG:3413 and 3031): the NEGIS, Lambert, Pine Island, Institute and Siple Coast legs
// traced along the flow of the GrIMP annual (2025) and NISAR Antarctic velocity at 2 and 4 km, the coasts and shelves
// through places on the SCAR gazetteer and in GGN, and the loop's fjords and coast along the shortest way through
// BedMachine's ocean within 10 km of the coast; simplified to within 2 to 5 km
const d3PathPresets = {
  'EPSG:3413': {
    'West coast, south to north': [[-197400,-2822900],[-225200,-2627400],[-212200,-2424900],[-175000,-2273900],[-184900,-2113000],[-200900,-1977500],[-274100,-1834300],[-360900,-1503100]],
    'NEGIS, interior to coast': [[186800,-1589900],[236500,-1529900],[289300,-1428900],[344400,-1340900],[396000,-1230700],[419900,-1191500],[434500,-1137800],[468700,-1104300],[495600,-1097000]],
    'East coast, south to north': [[90000,-3033900],[187500,-2823500],[288900,-2575700],[404900,-2445900],[463400,-2298200],[566300,-2113400],[574600,-1879600]],
    'Jakobshavn, Kangerlussuaq, Helheim loop': [[-243800,-2261800],[-235800,-2269200],[-194800,-2269800],[-189600,-2274800],[-188800,-2275300],[-185000,-2275300],[-181900,-2277800],[-181200,-2278500],[-179800,-2280000],[-179200,-2280700],[-178400,-2281400],[-177500,-2281900],[-175600,-2282200],[-168600,-2282100],[-165600,-2282600],[-162000,-2284200],[-155300,-2288600],[-149800,-2291000],[-144100,-2292600],[-134200,-2294600],[-132300,-2295000],[-113100,-2300300],[-88200,-2303200],[-4300,-2305100],[19700,-2305200],[30600,-2304200],[396900,-2298600],[444700,-2279200],[460600,-2277400],[478800,-2284700],[492000,-2295200],[506800,-2296800],[541200,-2331200],[541200,-2374200],[524200,-2391800],[524200,-2398200],[510200,-2415800],[510200,-2472800],[506800,-2476200],[506800,-2485800],[500800,-2491800],[500800,-2504200],[492200,-2515800],[488800,-2529200],[409800,-2614200],[395800,-2618200],[387800,-2612800],[359800,-2640800],[339200,-2625800],[332200,-2630800],[332800,-2586200],[328800,-2582200],[285500,-2575000],[203000,-2539900],[30600,-2304200],[-88200,-2303200],[-109100,-2301000],[-112100,-2300500],[-113100,-2300300],[-114000,-2300100],[-120900,-2298600],[-132300,-2295000],[-149800,-2291000],[-152600,-2289900],[-155300,-2288600],[-165600,-2282600],[-166600,-2282400],[-168600,-2282100],[-177500,-2281900],[-178400,-2281400],[-179200,-2280700],[-181200,-2278500],[-181900,-2277800],[-184200,-2275900],[-185000,-2275300],[-186900,-2274700],[-188800,-2275300],[-189600,-2274800],[-190400,-2274100]],
  },
  'EPSG:3031': {
    'Amundsen Sea to Siple Coast': [[-1603000,-282700],[-1587900,-206800],[-1601300,-140300],[-1623000,-95300],[-1063000,-431400],[-768700,-408700],[-673400,-487100],[-624400,-559000],[-564400,-593700],[-564600,-605100],[-576400,-611900],[-582400,-658500],[-633000,-674600],[-536900,-839400],[-416800,-888300],[-268300,-927500],[-239000,-948000],[-210000,-983600],[-183300,-1043700],[-175000,-1109000],[-184700,-1184200],[-213100,-1263100]],
    'Lambert Glacier and the Amery': [[1348000,375900],[1396500,417200],[1441100,495200],[1471700,532100],[1522000,577800],[1595300,618200],[1630000,671200],[1675300,710200],[1714900,709000],[1768200,724800],[1828000,722300],[1909800,704400],[2052700,717200],[2126200,686700],[2219100,622100]],
    'East Antarctic ice shelves': [[2129700,692000],[2333100,495900],[2555900,223600],[2574500,-112400],[2604700,-459300],[2432200,-885200],[2269700,-1121700],[2170100,-1304000]],
    'Ronne to Ross': [[-1224900,857700],[-893700,239500],[-858600,216400],[-847600,199900],[-834600,135300],[-816700,102000],[-814900,72200],[-832700,-3600],[-859500,-52700],[-768700,-408700],[-673400,-487100],[-624400,-559000],[-564400,-593700],[-564600,-605100],[-576400,-611900],[-582400,-658500],[-633000,-674600],[-536900,-839400],[-416800,-888300],[-268300,-927500],[-239000,-948000],[-210000,-983600],[-183300,-1043700],[-175000,-1109000],[-184700,-1184200],[-213100,-1263100]],
  },
};
let d3PathMap = [];  // [[x, y], ...] in the map's units
let d3PathHidden = false;  // Hide path: not drawn in the view (nor its videos)
const d3ToScene = ([x, y]) => [(x - (d3.e[0] + d3.e[2]) / 2) / 1000, (y - (d3.e[1] + d3.e[3]) / 2) / 1000];
function d3SurfaceZ(x, y) {  // the scene height of the surface shown (or the bed) at scene x, y (km)
  const W = d3.W, H = d3.H, z = d3OnBed($('d3Mode').value) && d3.zBed ? d3.zBed : d3.zTop, ex = Math.max(0.1, +$('d3Ex').value || 1);
  const gx = Math.min(W - 1, Math.max(0, (x / d3.wk + 0.5) * (W - 1))), gy = Math.min(H - 1, Math.max(0, (0.5 - y / d3.hk) * (H - 1)));
  const i = Math.min(W - 2, Math.floor(gx)), j = Math.min(H - 2, Math.floor(gy)), fx = gx - i, fy = gy - j, o = j * W + i;
  const zb = (z[o] * (1 - fx) + z[o + 1] * fx) * (1 - fy) + (z[o + W] * (1 - fx) + z[o + W + 1] * fx) * fy;
  return (zb - d3.lo + d3Raised()) / 1000 * ex;
}
function d3PathClear() {
  if (!d3?.pathLine) return;
  d3.scene.remove(d3.pathLine);
  d3.pathLine.children.forEach(o => { o.geometry.dispose(); o.material.dispose(); });
  d3.pathLine = null;
}
function d3PathDraw() {  // the path draped on the surface shown, sampled every DEM cell, 30 m (exaggerated) above it, and its points
  if (!d3) return;
  d3PathClear();
  if (!d3PathMap.length || !THREE.LineSegments2) return;
  const ex = Math.max(0.1, +$('d3Ex').value || 1), lift = 30 / 1000 * ex, cell = d3.res / 1000, p = d3PathMap.map(d3ToScene), seg = [];
  for (let k = 1; k < p.length; k++) {
    const n = Math.min(500, Math.max(1, Math.ceil(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]) / cell)));
    for (let m = 0; m < n; m++) for (const f of [m / n, (m + 1) / n]) {
      const x = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * f, y = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * f;
      seg.push(x, y, d3SurfaceZ(x, y) + lift);
    }
  }
  const g = new THREE.LineSegmentsGeometry();
  g.setPositions(seg.length ? seg : [0, 0, 0, 0, 0, 0]);
  const m = new THREE.LineMaterial({ color: 0xffd400, linewidth: 3 * (window.devicePixelRatio || 1) });
  d3.renderer.getDrawingBufferSize(m.resolution);
  const line = new THREE.LineSegments2(g, m), dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(p.map(([x, y]) => new THREE.Vector3(x, y, d3SurfaceZ(x, y) + lift))),
    new THREE.PointsMaterial({ color: 0xffd400, size: 9, sizeAttenuation: false }));
  line.visible = seg.length > 0;
  d3.pathLine = new THREE.Group(); d3.pathLine.add(line, dots); d3.pathLine.renderOrder = 3;
  d3.pathLine.visible = !d3PathHidden;
  d3.scene.add(d3.pathLine);
}
function d3PathUi() {
  const n = d3PathMap.length, drawing = !!d3?.drawing;
  $('d3PathBtn').textContent = drawing ? 'Done' : n ? 'Clear path' : 'Draw path';
  $('d3Fly').hidden = $('d3FlyRow').hidden = $('d3PathHide').hidden = drawing || n < 2;
  $('d3PathHide').textContent = d3PathHidden ? 'Show path' : 'Hide path';
  document.querySelector('.d3Ctl').classList.toggle('hasFly', !$('d3Fly').hidden);  // Fly (and Stop) shown with the controls folded too
}
function d3PathClick(ev) {  // a click (not a drag) while drawing: the point on the surface under it added
  const r = $('d3Canvas').getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera({ x: (ev.clientX - r.left) / r.width * 2 - 1, y: 1 - (ev.clientY - r.top) / r.height * 2 }, d3.camera);
  const hit = ray.intersectObjects([d3.top, d3.bed].filter(o => o?.visible))[0];
  if (!hit) return;
  d3PathMap.push([(d3.e[0] + d3.e[2]) / 2 + hit.point.x * 1000, (d3.e[1] + d3.e[3]) / 2 + hit.point.y * 1000]);
  d3PathDraw(); d3Draw();
  $('d3ShareNote').textContent = `${d3PathMap.length} point${d3PathMap.length > 1 ? 's' : ''}: click more, then Done.`;
}
let d3Down = null;
$('d3View').addEventListener('pointerdown', ev => { if (ev.target.id === 'd3Canvas') d3Down = [ev.clientX, ev.clientY, performance.now()]; });  // on the view: Close replaces the canvas
$('d3View').addEventListener('pointerup', ev => {
  if (ev.target.id === 'd3Canvas' && d3?.drawing && d3Down && Math.hypot(ev.clientX - d3Down[0], ev.clientY - d3Down[1]) < 6 && performance.now() - d3Down[2] < 600) d3PathClick(ev);
  d3Down = null;
});
const d3PathLen = p => p.slice(1).reduce((a, q, k) => a + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0);  // scene km
function d3FlyTime() {  // the Video box's seconds from the path's length and the speed (1x: d3FlySecsAcross to cross the area)
  const len = d3 ? d3PathLen(d3PathMap.map(d3ToScene)) : 0;
  if (len) $('d3RecSecs').value = Math.round(Math.min(d3RecMax, Math.max(3, d3FlySecsAcross * len / Math.max(d3.wk, d3.hk) / (+$('d3FlySpeed').value || 1))));
}
function d3PathSettle() {  // a new path's seconds and height
  const p = d3PathMap.map(d3ToScene), len = d3PathLen(p);
  if (!len) return;
  d3FlyTime();
  const ex = Math.max(0.1, +$('d3Ex').value || 1);
  $('d3FlyHigh').value = Math.max(100, Math.round(d3FlyHighOfPath * len * 1000 / ex / 100) * 100);
}
function d3PathOptions() {  // the pull-down's presets for this hemisphere; a path from the other one dropped
  const sel = $('d3PathPick'), names = Object.keys(d3PathPresets[viewCode] || {});
  if (sel.dataset.code === viewCode) return;
  if (sel.dataset.code) d3PathReset();
  sel.dataset.code = viewCode;
  sel.replaceChildren(new Option('Custom path', ''), ...names.map(n => new Option(n, n)));
  sel.hidden = !names.length;
}
// a preset chosen, or a drawn path Done: the 2D map fitted to it (with a margin) and the 3D view made again there,
// as Sharpen does; Custom path (or Clear path) drops it and goes back to the area before the first path moved it.
// The margin, d3PresetMargin of the path's larger side all round (at least 2 km), keeps the ground ahead in the
// area at its ends
const d3PresetMargin = 0.25;
let d3PresetFrom = null;  // the 2D map's center and resolution, and the DEM cells, before a path moved it
function d3PathBox(p) {  // the path's bounds with the margin (map m)
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), pad = Math.max(2000, d3PresetMargin * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}
async function d3PathFit(cells) {  // the 2D map fitted to the path and the 3D view made again there
  const view = map.getView();
  d3PresetFrom = d3PresetFrom || { center: view.getCenter(), res: view.getResolution(), cells: d3.cells };
  view.fit(d3PathBox(d3PathMap), { size: map.getSize() });
  await d3Remake(cells);
  if (d3) d3PathSettle();
}
function d3PathReset() { d3PathMap = []; $('d3PathPick').value = ''; d3PresetFrom = null; }
async function d3Remake(cells) {  // the 3D view made again where the 2D map now is, the pull-down, path and Fly off meanwhile
  const busy = ['d3PathPick', 'd3PathBtn', 'd3Fly', 'd3Rec'].map($);
  for (const e of busy) e.disabled = true;
  try { await d3Show(true, cells); } finally { for (const e of busy) e.disabled = false; }
}
async function d3PathPreset() {
  if (!d3) return;
  if (d3.rec) d3.rec.stop();
  if (d3.flying) d3.flying();
  d3.drawing = false;
  const p = d3PathPresets[viewCode]?.[$('d3PathPick').value];
  const view = map.getView(), from = d3PresetFrom;
  if (!p) {
    d3PathReset();
    if (!from) { d3PathDraw(); d3Draw(); d3PathUi(); return; }
    view.setCenter(from.center); view.setResolution(from.res);
    return d3Remake(from.cells);
  }
  d3PathHidden = false;
  d3PathMap = p.map(q => [...q]);
  return d3PathFit();
}
async function d3PathButton() {
  if (!d3) return;
  if (d3.drawing) {  // Done
    d3.drawing = false;
    $('d3ShareNote').textContent = '';
    if (d3PathMap.length > 1) return d3PathFit(d3.cells);
    d3PathMap = [];
  } else if (d3PathMap.length) {  // Clear path: back to the area before the path, as Custom path does
    $('d3PathPick').value = ''; return d3PathPreset();
  }
  else {
    try { for (const u of linesUrls) await loadScript(u); } catch (err) { $('d3ShareNote').textContent = `Could not load the path's lines (${err.message})`; return; }
    if (!d3) return;
    d3.drawing = true; d3PathHidden = false;
    $('d3ShareNote').textContent = 'Click points on the surface for the path (a drag still turns the view), then Done.';
  }
  d3PathDraw(); d3Draw(); d3PathUi();
}
const d3Lerp = (a, f) => { f = Math.min(a.length - 1, Math.max(0, f)); const i = Math.min(a.length - 2, Math.floor(f)), t = f - i; return a[i] * (1 - t) + a[i + 1] * t; };
const d3Blur = (a, k) => {  // three passes of a 2k + 1 box: near a Gaussian
  for (let pass = 0; pass < 3; pass++) a = a.map((_, i) => { let s = 0, n = 0; for (let m = Math.max(0, i - k); m <= Math.min(a.length - 1, i + k); m++, n++) s += a[m]; return s / n; });
  return a;
};
function d3FlyPlan() {  // at M even steps along the path: the camera (scene km) and the point it looks at
  const M = 512, ex = Math.max(0.1, +$('d3Ex').value || 1), k = Math.max(1, Math.round(M / 25));
  const curve = new THREE.CatmullRomCurve3(d3PathMap.map(q => new THREE.Vector3(...d3ToScene(q), 0)), false, 'centripetal');
  const xy = curve.getSpacedPoints(M - 1), ds = curve.getLength() / (M - 1);
  const cx = d3Blur(xy.map(q => q.x), k), cy = d3Blur(xy.map(q => q.y), k), ground = cx.map((x, i) => d3SurfaceZ(x, cy[i]));
  const high = Math.max(0, +$('d3FlyHigh').value || 0) / 1000 * ex;
  const alt = ground.map(() => Math.max(...ground) + high);  // level
  const ux = cx[M - 1] - cx[M - 2], uy = cy[M - 1] - cy[M - 2], ul = Math.hypot(ux, uy) || 1, tx = [], ty = [];
  for (let i = 0; i < M; i++) {  // past the end of the path: straight on
    const f = i + Math.min(d3FlyAheadMax * (M - 1), Math.max(0.05 * (M - 1), d3FlyAhead * (alt[i] - ground[i]) / ds)), r = (f - (M - 1)) * ds;
    tx.push(r > 0 ? cx[M - 1] + ux / ul * r : d3Lerp(cx, f)); ty.push(r > 0 ? cy[M - 1] + uy / ul * r : d3Lerp(cy, f));
  }
  const sx = d3Blur(tx, k), sy = d3Blur(ty, k);
  return { cx, cy, alt, tx: sx, ty: sy, tz: d3Blur(sx.map((x, i) => d3SurfaceZ(x, sy[i])), k) };
}
function d3FlyLens(on) {  // the flight's wider lens; off again, the camera backed off so the same ground stays in view
  const c = d3.camera, fov = on ? 2 * Math.atan(Math.tan(Math.min(120, Math.max(20, +$('d3FlyFov').value || 65)) * Math.PI / 360) / c.aspect) * 180 / Math.PI : d3Fov;
  if (!on && c.fov !== d3Fov) { const t = d3.controls.target; c.position.sub(t).multiplyScalar(Math.tan(c.fov * Math.PI / 360) / Math.tan(d3Fov * Math.PI / 360)).add(t); }
  c.fov = fov; c.updateProjectionMatrix(); d3.controls.update(); d3Draw();
}
function d3FlyAt(plan, u) {  // the camera at fraction u of the flight's time: half even speed, half a cosine ease
  const f = (0.5 * u + 0.25 * (1 - Math.cos(Math.PI * u))) * (plan.cx.length - 1);
  d3.camera.position.set(d3Lerp(plan.cx, f), d3Lerp(plan.cy, f), d3Lerp(plan.alt, f));
  d3.controls.target.set(d3Lerp(plan.tx, f), d3Lerp(plan.ty, f), d3Lerp(plan.tz, f));
  d3.controls.update(); d3Draw();
}
// while flying (or recording a flight) only its Stop button shows, the rest of the controls back when it ends
const d3FlyCtl = c => { const e = document.querySelector('.d3Ctl'); e.classList.remove('flying', 'recFlying'); if (c) e.classList.add(c); };
function d3Fly() {  // Fly, or Stop while flying
  if (!d3 || d3PathMap.length < 2) return;
  if (d3.flying) { d3.flying(); return; }
  const btn = $('d3Fly'), plan = d3FlyPlan(), secs = d3Secs(), t0 = performance.now();
  let raf = 0;
  const end = () => { cancelAnimationFrame(raf); if (d3) { d3.flying = null; d3.controls.enabled = true; d3FlyLens(false); } btn.textContent = 'Fly'; d3FlyCtl(''); };
  const step = () => {
    if (!d3 || d3.flying !== end) return;
    const t = Math.min(1, (performance.now() - t0) / 1000 / secs);
    d3FlyAt(plan, t);
    if (t >= 1) end(); else raf = requestAnimationFrame(step);
  };
  d3.flying = end; d3.controls.enabled = false; d3FlyLens(true); btn.textContent = 'Stop'; d3FlyCtl('flying');
  step();
}
// Controls: fold the settings away (they start folded on a phone) to see more of the view
function d3Fold(min) {
  document.querySelector('.d3Ctl').classList.toggle('min', min);
  $('d3Toggle').textContent = min ? 'Controls' : 'Hide controls'; $('d3Toggle').setAttribute('aria-expanded', String(!min));
}
d3Fold(phoneLayout.matches);
$('d3Toggle').onclick = () => d3Fold(!document.querySelector('.d3Ctl').classList.contains('min'));
// + and -: the camera nearer to or farther from the point it looks at (as scroll and pinch do), kept when the azimuth
// or tilt is typed
function d3Zoom(f) {
  if (!d3) return;
  const t = d3.controls.target;
  d3.camera.position.sub(t).multiplyScalar(f).add(t);
  d3.controls.update(); d3FromCamera(); d3Draw();
}
// Sharpen: the 3D view made again for the part of the area in sight (where rays through a grid of points on the screen
// meet the surface's median height), grown to hold a flight path whole (with a preset's margin), at the detail the DEM
// and the map have there; the 2D map moves to that part. With most of the area in sight (or the path filling it), the
// same area made again on twice the DEM cells, to d3CellsMax. The angles, vertical exaggeration, Show, flow traces,
// path and DEM cells are kept
async function d3Sharpen() {
  if (!d3) return;
  const note = t => { $('d3ShareNote').textContent = t; setTimeout(() => { $('d3ShareNote').textContent = ''; }, 4000); }, ex = Math.max(0.1, +$('d3Ex').value || 1), e = d3.e, z = [];
  for (let i = 0; i < d3.zTop.length; i += 7) z.push(d3.zTop[i]);
  z.sort((a, b) => a - b);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -((z[z.length >> 1] - d3.lo) / 1000 + d3Raised() / 1000) * ex);
  const ray = new THREE.Raycaster(), hit = new THREE.Vector3(), cx = (e[0] + e[2]) / 2, cy = (e[1] + e[3]) / 2, b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    ray.setFromCamera({ x: i / 4 - 1, y: j / 4 - 1 }, d3.camera);
    if (!ray.ray.intersectPlane(plane, hit)) continue;
    b[0] = Math.min(b[0], hit.x); b[1] = Math.min(b[1], hit.y); b[2] = Math.max(b[2], hit.x); b[3] = Math.max(b[3], hit.y);
  }
  const box = [cx + b[0] * 1000, cy + b[1] * 1000, cx + b[2] * 1000, cy + b[3] * 1000];
  if (d3PathMap.length > 1) {
    const p = d3PathBox(d3PathMap);
    box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[2]); box[3] = Math.max(box[3], p[3]);
  }
  box[0] = Math.max(e[0], box[0]); box[1] = Math.max(e[1], box[1]); box[2] = Math.min(e[2], box[2]); box[3] = Math.min(e[3], box[3]);
  if (!(box[2] > box[0] && box[3] > box[1])) return note('None of the area is in sight.');
  $('d3Ex').dataset.typed = 1;
  if ((box[2] - box[0]) * (box[3] - box[1]) > 0.85 * (e[2] - e[0]) * (e[3] - e[1])) {
    if (d3.cells >= d3CellsMax) return note(`At the most DEM cells already: zoom in first (+, scroll or pinch)${d3PathMap.length > 1 ? ', or Clear path' : ''}.`);
    return d3Show(true, Math.min(d3CellsMax, 2 * d3.cells));
  }
  map.getView().fit(box, { size: map.getSize() });
  await d3Show(true, d3.cells);
}
// Share: a link that reopens the map and, once it has drawn, this 3D view: azimuth, tilt, exaggeration, Show,
// opacity, raise, flow traces and zoom, and a flight path, its height, lens and speed (the d3 parameter); the path
// as its preset's number (p0, p1, ...) or its points (x~y in km, joined by _)
const d3SharePath = () => d3PathMap.length < 2 ? '' : $('d3PathPick').value ? `p${Object.keys(d3PathPresets[viewCode] || {}).indexOf($('d3PathPick').value)}`
  : d3PathMap.map(([x, y]) => `${+(x / 1000).toFixed(2)}~${+(y / 1000).toFixed(2)}`).join('_');
const d3ShareParam = () => [$('d3Az').value, $('d3Tilt').value, $('d3Ex').value, $('d3Mode').value, $('d3Op').value, $('d3Raise').value,
  $('d3DotsOn').checked ? 1 : 0, +d3.zoom.toFixed(3), ...(d3SharePath() ? [$('d3FlyHigh').value, $('d3FlyFov').value, $('d3FlySpeed').value, d3SharePath()] : [])].join(',');
let d3StartZoom = null, d3StartPath = null;
function d3StartFlight() {  // a shared path, once the view is made: a preset chosen, or the points
  const s = d3StartPath; d3StartPath = null;
  const names = Object.keys(d3PathPresets[viewCode] || {}), name = /^p\d+$/.test(s) ? names[+s.slice(1)] : null;
  if (name) { $('d3PathPick').value = name; d3PathMap = d3PathPresets[viewCode][name].map(q => [...q]); }
  else d3PathMap = s.split('_').map(q => q.split('~').map(v => v * 1000)).filter(q => q.length === 2 && q.every(Number.isFinite));
  if (d3PathMap.length < 2) d3PathMap = [];
}
function d3Start(param) {
  const [az, tilt, ex, mode, op, raise, dots, zoom, high, fov, speed, path] = param.split(',');
  const set = (id, v) => { if (v !== undefined && v !== '' && Number.isFinite(+v)) $(id).value = v; };
  set('d3Az', az); set('d3Tilt', tilt); set('d3Ex', ex); set('d3Op', op); set('d3Raise', raise); set('d3FlyHigh', high); set('d3FlyFov', fov);
  if ([...$('d3FlySpeed').options].some(o => o.value === speed)) $('d3FlySpeed').value = speed;
  d3StartPath = path || null;
  if (ex) $('d3Ex').dataset.typed = 1;
  if ([...$('d3Mode').options].some(o => o.value === mode)) $('d3Mode').value = mode;
  $('d3DotsOn').checked = dots === '1';
  d3StartZoom = +zoom > 0 ? +zoom : null;
  $('d3Sec').open = true;
  map.once('rendercomplete', () => d3Show(true));
}
$('d3Share').onclick = async () => { await shareView(false, 'd3ShareNote'); setTimeout(() => { $('d3ShareNote').textContent = ''; }, 4000); };
$('d3ZoomIn').onclick = () => d3Zoom(0.8);
$('d3ZoomOut').onclick = () => d3Zoom(1.25);
$('d3Sharpen').onclick = d3Sharpen;
$('d3Show').onclick = () => d3Show();
$('d3Close').onclick = () => d3Close();
$('d3Az').oninput = $('d3Tilt').oninput = d3Place;
$('d3Ex').oninput = () => { $('d3Ex').dataset.typed = 1; d3Exaggerate(); };
$('d3Mode').onchange = $('d3Op').oninput = $('d3Raise').oninput = $('d3LegendOn').onchange = d3Apply;
draggable($('d3Legend'));
$('d3DotsOn').onchange = d3Dots;
$('d3Save').onclick = () => { if (d3) { d3Draw(); $('d3Canvas').toBlob(b => saveBlob(b, `${d3.name}.png`)); } };
$('d3Rec').onclick = d3Record;
$('d3PathBtn').onclick = d3PathButton;
$('d3PathPick').onchange = d3PathPreset;
$('d3FlySpeed').onchange = d3FlyTime;
$('d3Fly').onclick = d3Fly;
$('d3PathHide').onclick = () => { d3PathHidden = !d3PathHidden; if (d3?.pathLine) d3.pathLine.visible = !d3PathHidden; d3Draw(); d3PathUi(); };
window.addEventListener('resize', d3Size);
