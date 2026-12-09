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
const d3Cells = matchMedia('(pointer: coarse)').matches ? 256 : 512;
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

async function d3Show() {
  const note = t => { $('d3Note').textContent = t; };
  const [dem] = d3Dems[viewCode] || [], bm = bmItems[viewCode];
  if (!dem || !selected) return;
  $('d3Show').disabled = $('d3Sharpen').disabled = true; note('Reading the DEM and the bed...');
  try {
    await loadScript(threeUrl); await loadScript(orbitUrl);
    const size = map.getSize(), e = map.getView().calculateExtent(size), w = e[2] - e[0], h = e[3] - e[1];
    const res = Math.max(w, h) / d3Cells, W = Math.max(2, Math.round(w / res)), H = Math.max(2, Math.round(h / res));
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
    // the map as drawn now: its imagery (layers below zIndex 3) as on screen, and its lines (outlines, coastlines,
    // contours, arrows) over it drawn d3TexScale times larger at d3TexScale times finer a resolution (as figure.js
    // does), so lines a few pixels wide are that much thinner on the surface, without reading that much more imagery;
    // at most 4096 pixels across, the screen's pixel ratio giving way first (a phone's 3 would leave no room for k)
    const view = map.getView(), was = { center: view.getCenter(), res: view.getResolution(), ratio: map.getPixelRatio() }, big = Math.max(...size);
    const k = Math.max(1, Math.min(d3TexScale, 4096 / big)), ratio = Math.min(was.ratio, 4096 / (big * k)), px = k * ratio, r1 = Math.min(was.ratio, 4096 / big);
    const shown = map.getLayers().getArray().filter(l => l.getVisible()), lines = shown.filter(l => l.getZIndex() >= 3), images = shown.filter(l => !lines.includes(l));
    const cover = document.createElement('div');
    cover.className = 'figCover'; cover.textContent = 'Making the 3D view...';
    $('mapwrap').append(cover);
    const tex = document.createElement('canvas'), tg = tex.getContext('2d');
    tex.width = Math.round(size[0] * px); tex.height = Math.round(size[1] * px);
    try {
      lines.forEach(l => l.setVisible(false));
      await waitRender(120000);
      tg.drawImage(compositeMap(Math.round(size[0] * r1), Math.round(size[1] * r1), r1, '#000000'), 0, 0, tex.width, tex.height);
      lines.forEach(l => l.setVisible(true)); images.forEach(l => l.setVisible(false));
      map.setSize([Math.round(size[0] * k), Math.round(size[1] * k)]); map.setPixelRatio(ratio);
      view.setCenter(was.center); view.setResolution(was.res / k);
      await waitRender(120000);
      tg.drawImage(compositeMap(tex.width, tex.height, ratio, 'rgba(0, 0, 0, 0)'), 0, 0);
    } finally {
      shown.forEach(l => l.setVisible(true));
      map.setPixelRatio(was.ratio); map.updateSize(); view.setCenter(was.center); view.setResolution(was.res);
      cover.remove();
    }
    d3Close();
    $('d3View').hidden = false;
    const renderer = new THREE.WebGLRenderer({ canvas: $('d3Canvas'), antialias: true, preserveDrawingBuffer: true });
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
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1e5); camera.up.set(0, 0, 1);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = 89 * Math.PI / 180;
    controls.addEventListener('change', () => { d3FromCamera(); d3Draw(); });
    d3 = { renderer, scene, camera, controls, top, topMap, topColors, bed: bedMesh, bedMap, bedColors, tex: t, dist: 1, zoom: 1, wk: w / 1000, hk: h / 1000,
      e, res, W, H, lo, ranges: { surface: [sLo, sHi], all: [cLo, cHi] }, zTop: Float32Array.from(z, (v, i) => Number.isFinite(v) ? v : zFill[i]), zBed: bedZ, it: selected, flow: null, dots: null, raf: 0,
      name: `${selected.id}_${$('asset').value}_3d` };
    $('d3DotsRow').hidden = !hasFlow(selected);
    if (!$('d3Ex').dataset.typed) $('d3Ex').value = Math.min(50, Math.max(1, Math.round(Math.max(w, h) / 10 / Math.max(hi - lo, 1))));
    for (const o of $('d3Mode').options) o.disabled = !bedMesh && (o.value === 'both' || d3OnBed(o.value));
    if (d3StartZoom) { d3.zoom = d3StartZoom; d3StartZoom = null; }
    d3Exaggerate(); d3Apply(); d3Size(); d3Place(); d3Dots();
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
  const frame = () => { d3MoveDots(); d3Draw(); d3.raf = requestAnimationFrame(frame); };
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
  d3Draw();
}
function d3Close() {
  $('d3View').hidden = true;
  if (!d3) return;
  if (d3.rec) d3.rec.stop();
  cancelAnimationFrame(d3.raf);
  if (d3.dots) { d3.dots.geometry.dispose(); d3.dots.material.dispose(); }
  d3.controls.dispose(); d3.top.geometry.dispose(); d3.topMap.dispose(); d3.topColors.dispose(); d3.tex.dispose();
  if (d3.bed) { d3.bed.geometry.dispose(); d3.bedMap.dispose(); d3.bedColors.dispose(); }
  d3.renderer.dispose();
  d3 = null;
}

// Video: records the view as it moves (the flow traces, ticked on if offered, and any turning or zooming meanwhile) for
// d3RecSecs seconds (at most d3RecMax), turning the camera about the center by d3RecTurn degrees (clockwise from above)
// evenly over that time, as MP4 where the browser makes it (Safari, newer Chrome) or else WebM; a second click or Close
// stops it sooner
const d3RecMax = 60;
async function d3Record() {
  if (!d3) return;
  if (d3.rec) { d3.rec.stop(); return; }
  const c = $('d3Canvas'), btn = $('d3Rec');
  if (!window.MediaRecorder || !c.captureStream) {
    $('d3ShareNote').textContent = 'This browser cannot record video.'; setTimeout(() => { $('d3ShareNote').textContent = ''; }, 4000); return;
  }
  if (!$('d3DotsRow').hidden && !$('d3DotsOn').checked) {  // the traces made before the clock starts
    $('d3DotsOn').checked = true; btn.disabled = true;
    try { await d3Dots(); } finally { btn.disabled = false; }
    if (!d3) return;
  }
  const secs = Math.min(d3RecMax, Math.max(1, +$('d3RecSecs').value || 10)), turn = (+$('d3RecTurn').value || 0) * Math.PI / 180;
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 }), chunks = [], name = d3.name, t0 = performance.now();
  let turned = 0, raf = 0;
  const step = () => {  // the camera turned about the target to where it should be by now; a drag meanwhile adds to it
    if (!d3 || rec.state !== 'recording') return;
    const t = Math.min(secs, (performance.now() - t0) / 1000);
    btn.textContent = `Stop ${Math.floor(t)} s`;
    if (turn) {
      const a = turn * t / secs - turned, d = d3.camera.position.clone().sub(d3.controls.target), cs = Math.cos(a), sn = Math.sin(a);
      d3.camera.position.set(d3.controls.target.x + d.x * cs + d.y * sn, d3.controls.target.y - d.x * sn + d.y * cs, d3.camera.position.z);
      turned += a; d3.controls.update(); d3FromCamera(); d3Draw();
    }
    if (t >= secs) setTimeout(() => rec.state === 'recording' && rec.stop(), 100);  // the last frame, the whole turn made, in the video too
    else raf = requestAnimationFrame(step);
  };
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    cancelAnimationFrame(raf); rec.stream.getTracks().forEach(t => t.stop());
    if (d3?.rec === rec) d3.rec = null;
    btn.textContent = 'Video';
    const b = new Blob(chunks, { type: rec.mimeType });
    if (b.size) saveBlob(b, `${name}.${/mp4/.test(rec.mimeType) ? 'mp4' : 'webm'}`);
    else { $('d3ShareNote').textContent = 'Nothing was recorded.'; setTimeout(() => { $('d3ShareNote').textContent = ''; }, 4000); }
  };
  d3.rec = rec; rec.start(1000); btn.textContent = 'Stop 0 s'; raf = requestAnimationFrame(step);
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
// meet the surface's median height), at the detail the DEM and the map have there; the 2D map moves to that part, and
// the angles, vertical exaggeration, Show and flow traces are kept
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
  const box = [Math.max(e[0], cx + b[0] * 1000), Math.max(e[1], cy + b[1] * 1000), Math.min(e[2], cx + b[2] * 1000), Math.min(e[3], cy + b[3] * 1000)];
  if (!(box[2] > box[0] && box[3] > box[1])) return note('None of the area is in sight.');
  if ((box[2] - box[0]) * (box[3] - box[1]) > 0.85 * (e[2] - e[0]) * (e[3] - e[1])) return note('Zoom in first (+, scroll or pinch): most of the area is in sight.');
  $('d3Ex').dataset.typed = 1;
  map.getView().fit(box, { size: map.getSize() });
  await d3Show();
}
// Share: a link that reopens the map and, once it has drawn, this 3D view: azimuth, tilt, exaggeration, Show,
// opacity, raise, flow traces and zoom (the d3 parameter)
const d3ShareParam = () => [$('d3Az').value, $('d3Tilt').value, $('d3Ex').value, $('d3Mode').value, $('d3Op').value, $('d3Raise').value,
  $('d3DotsOn').checked ? 1 : 0, +d3.zoom.toFixed(3)].join(',');
let d3StartZoom = null;
function d3Start(param) {
  const [az, tilt, ex, mode, op, raise, dots, zoom] = param.split(',');
  const set = (id, v) => { if (v !== undefined && v !== '' && Number.isFinite(+v)) $(id).value = v; };
  set('d3Az', az); set('d3Tilt', tilt); set('d3Ex', ex); set('d3Op', op); set('d3Raise', raise);
  if (ex) $('d3Ex').dataset.typed = 1;
  if ([...$('d3Mode').options].some(o => o.value === mode)) $('d3Mode').value = mode;
  $('d3DotsOn').checked = dots === '1';
  d3StartZoom = +zoom > 0 ? +zoom : null;
  $('d3Sec').open = true;
  map.once('rendercomplete', () => d3Show());
}
$('d3Share').onclick = async () => { await shareView(false, 'd3ShareNote'); setTimeout(() => { $('d3ShareNote').textContent = ''; }, 4000); };
$('d3ZoomIn').onclick = () => d3Zoom(0.8);
$('d3ZoomOut').onclick = () => d3Zoom(1.25);
$('d3Sharpen').onclick = d3Sharpen;
$('d3Show').onclick = d3Show;
$('d3Close').onclick = d3Close;
$('d3Az').oninput = $('d3Tilt').oninput = d3Place;
$('d3Ex').oninput = () => { $('d3Ex').dataset.typed = 1; d3Exaggerate(); };
$('d3Mode').onchange = $('d3Op').oninput = $('d3Raise').oninput = $('d3LegendOn').onchange = d3Apply;
draggable($('d3Legend'));
$('d3DotsOn').onchange = d3Dots;
$('d3Save').onclick = () => { if (d3) { d3Draw(); $('d3Canvas').toBlob(b => saveBlob(b, `${d3.name}.png`)); } };
$('d3Rec').onclick = d3Record;
window.addEventListener('resize', d3Size);
