import { parquetReadObjects } from 'https://cdn.jsdelivr.net/npm/hyparquet@1.32.0/+esm';
import { compressors } from 'https://cdn.jsdelivr.net/npm/hyparquet-compressors@1.1.2/+esm';

// [title, catalog URL, hemisphere, heading]; the Collections menu lists the selected hemisphere's, under their
// headings (in the order they first appear).
const presets = [
  ['NSIDC-0725 annual velocity v6 (2015-2025)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0725/v06/nsidc-0725.parquet', 'N', 'Velocity'],
  ['NSIDC-0727 quarterly velocity v6 (2015-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0727/v06/nsidc-0727.parquet', 'N', 'Velocity'],
  ['NSIDC-0731 monthly velocity v6 (2015-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0731/v06/nsidc-0731.parquet', 'N', 'Velocity'],
  ['NSIDC-0766 6/12-day velocity v3 (2015-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0766/v03/nsidc-0766.parquet', 'N', 'Velocity'],
  ['NSIDC-0481 TSX glacier site velocity v5 (2008-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0481/v05/nsidc-0481.parquet', 'N', 'Velocity'],
  ['Greenland S1 backscatter (uncalibrated, 2020-Oct 2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0723/v04/nsidc-0723.parquet', 'N', 'Images'],
  ['Greenland ICESat-2 ATL15 height change, monthly 2.5 km (2019-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo.parquet', 'N', 'ICESat-2'],
  ['Greenland ICESat-2 ATL15 mass change, firn-air corrected, monthly 2.5 km (2019-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-mass.parquet', 'N', 'ICESat-2'],
  ['Greenland ICESat-2 ATL15 mass change rate, firn-air corrected, trend 2019-2026, 2.5 km', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo/atl15-gl-1mo-massrate.parquet', 'N', 'ICESat-2'],
  ['Greenland ICESat-2 ATL15 height change, quarterly 1 km (2019-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-3mo/atl15-gl-3mo.parquet', 'N', 'ICESat-2'],
  ['Greenland surface mass balance and ablation, MAR v3.14 ERA5 1 km (1940-2025)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb/mar-smb.parquet', 'N', 'Surface mass balance'],
  ['Greenland surface mass balance and runoff, RACMO2.3p2 ERA5 downscaled to 1 km (1940-2025)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb/racmo-smb.parquet', 'N', 'Surface mass balance'],
  ['NSIDC-0715 GrIMP DEM v2, 30 m (2008-2020 imagery)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0715/v02/nsidc-0715.parquet', 'N', 'DEM, bed and masks'],
  ['NSIDC-0714 GIMP land ice / ocean mask, 15 m (2000, 2015, 2020)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0714/v01/nsidc-0714.parquet', 'N', 'DEM, bed and masks'],
  ['Greenland BedMachine v7: thickness, bed, surface (150 m)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/bedmachine-greenland/v7/bedmachine-greenland.parquet', 'N', 'DEM, bed and masks'],
  ['BETA: Antarctica NISAR velocity, 500 m (Jun 2025-Nov 2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/nisar-ant-vel/beta/nisar-ant-vel-beta.parquet', 'S', 'Velocity'],
  ['Amundsen Sea (PIG) S1 quarterly velocity (2015-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/pig/quarterly/ase-quarterly.parquet', 'S', 'Velocity'],
  ['Amundsen Sea (PIG) S1 annual velocity (2015-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/pig/annual/ase-annual.parquet', 'S', 'Velocity'],
  ['Antarctica NISAR gamma0 25 m (Aug-Sep 2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/nisar-gcov-ant-25m.parquet', 'S', 'Images'],
  ['Amundsen Sea (PIG) S1 backscatter (uncalibrated, 2015-Feb 2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/pig/backscatter/v04/ase-backscatter.parquet', 'S', 'Images'],
  ['Antarctica ICESat-2 ATL15 height change, monthly 2.5 km (2019-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/atl15-aa-1mo.parquet', 'S', 'ICESat-2'],
  ['Antarctica ICESat-2 ATL15 mass change, firn-air corrected, monthly 2.5 km (2019-2026)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/atl15-aa-1mo-mass.parquet', 'S', 'ICESat-2'],
  ['Antarctica ICESat-2 ATL15 mass change rate, firn-air corrected, trend 2019-2026, 2.5 km', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-aa-1mo/atl15-aa-1mo-massrate.parquet', 'S', 'ICESat-2'],
  ['Antarctica surface mass balance and ablation, MAR v3.14 ERA5 25 km (1979-2025)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant/mar-smb-ant.parquet', 'S', 'Surface mass balance'],
  ['Antarctica surface mass balance and ablation, RACMO2.4p1 ERA5 11 km (1960-2025)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb-ant/racmo-smb-ant.parquet', 'S', 'Surface mass balance'],
  ['Antarctica BedMachine v4.1: thickness, bed, surface (500 m)', 'https://s3.kopah.uw.edu/ianj-grimp/public/display/bedmachine-antarctica/v4.1/bedmachine-antarctica.parquet', 'S', 'DEM, bed and masks'],
];
let hemi = 'N';
// The collection a hemisphere opens on: Greenland's annual velocity mosaics, else the hemisphere's first (Antarctica: the NISAR beta map).
const defaultPreset = h => presets.find(p => p[2] === h && /^NSIDC-0725 annual velocity/.test(p[0])) || presets.find(p => p[2] === h);
const displayOnlyRe = /\/public\/display\/(bedmachine-|(racmo|mar)-smb(-ant)?\/|atl15-)/;
// Go to: well-known glaciers and regions per hemisphere [name, lon, lat, half-width of the view in km]. The
// points are those of the glacier-name list (Greenland) and the SCAR gazetteer (Antarctica).
const goToPlaces = {
  N: [['Whole ice sheet', -42, 72, 1300], ['Jakobshavn Isbræ (Sermeq Kujalleq)', -49.8, 69.1833, 45], ['Helheim Gletsjer', -38.3067, 66.3735, 35],
      ['Kangerlussuaq Gletsjer', -33.076, 68.6746, 35], ['Kangiata Nunaata Sermia', -49.6102, 64.2966, 35], ['Upernavik Isstrøm', -54.2837, 72.8409, 40],
      ['Humboldt Gletsjer', -63.3957, 79.4462, 60], ['Petermann Gletsjer', -60.05, 80.5833, 60], ['79 North and Zachariae Isstrøm', -20.6, 79.25, 80]],
  S: [['Whole continent', 0, -90, 2800], ['Amundsen Sea Embayment', -105, -75.3, 250], ['Pine Island Glacier', -100, -75.1667, 80],
      ['Thwaites Glacier', -106.75, -75.5, 90], ['Getz Ice Shelf', -125, -74.25, 150], ['Totten Glacier', 116.3333, -67, 70],
      ['Denman Glacier', 99.5, -66.75, 70], ['Lambert Glacier and Amery Ice Shelf', 70.5, -70.5, 300], ['Byrd Glacier', 159, -80.3333, 70],
      ['Whillans Ice Stream', -145, -83.6667, 250], ['Recovery Glacier', -28, -81.1667, 200], ['Ross Ice Shelf', -175, -81.5, 550],
      ['Ronne Ice Shelf', -61, -78.5, 450]],
};

function setHemi(h) {
  hemi = h;
  $('hemN').setAttribute('aria-pressed', String(h === 'N'));
  $('hemS').setAttribute('aria-pressed', String(h === 'S'));
  const groups = new Map();
  presets.forEach(([t, , ph, g], i) => { if (ph !== h) return; if (!groups.has(g)) groups.set(g, Object.assign(document.createElement('optgroup'), { label: g })); groups.get(g).append(new Option(t, String(i))); });
  $('preset').replaceChildren(new Option('Custom URL', ''), ...groups.values());
  fillBackground(h);
  $('goTo').replaceChildren(new Option('Go to a glacier...', ''), ...goToPlaces[h].map(([name], i) => new Option(name, String(i))));
}
function pickHemi(h) {
  // Switching hemisphere opens that hemisphere's default collection.
  if (h === hemi) return;
  setHemi(h);
  const first = defaultPreset(h);
  if (first) loadCatalog(first[1]);
}

// Polar stereographic grids; GIBS serves both on the same +/-4194304 m extent.
const projDefs = {
  'EPSG:3031': ['+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs', 'epsg3031'],
  'EPSG:3413': ['+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs', 'epsg3413'],
};
for (const [code, [def]] of Object.entries(projDefs)) proj4.defs(code, def);
ol.proj.proj4.register(proj4);
const gibsExtent = [-4194304, -4194304, 4194304, 4194304];
for (const code of Object.keys(projDefs)) ol.proj.get(code).setExtent(gibsExtent);

const poppedEls = new Map();  // plot canvases moved into their own windows (popOutPlot), still found by id
const $ = id => document.getElementById(id) || poppedEls.get(id);
const num = v => typeof v === 'bigint' ? Number(v) : v;
const fmtDate = d => d.toISOString().slice(0, 10);
// A library script from the CDN, loaded the first time it is needed (once; a failed load is tried again next time).
const scriptLoads = new Map();
function loadScript(src) {
  if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok;
    s.onerror = () => { scriptLoads.delete(src); s.remove(); fail(new Error(`could not load ${src.split('/npm/').pop().split('/')[0]}`)); };
    document.head.append(s);
  }));
  return scriptLoads.get(src);
}
const mp4MuxerUrl = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.js';
const qrcodeUrl = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';

let items = [], dates = [], selected = null, viewCode = null;

const footStyle = new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(31,111,159,0.9)', width: 1.2 }) });
const selStyle = new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#e8a33d', width: 2.5 }) });
const footSource = new ol.source.Vector();
const pickStyle = new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#b0306a', width: 2.2 }) });
const picks = new Set();  // items ticked for "Download selection"
const footLayer = new ol.layer.Vector({ source: footSource, zIndex: 3,
  style: f => f.get('item') === selected ? selStyle : picks.has(f.get('item')) ? pickStyle : footStyle });
const cmaps = {
  gray: ['#000000', '#ffffff'],
  viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
  magma: ['#000004', '#180f3d', '#440f76', '#721f81', '#9e2f7f', '#cd4071', '#f1605d', '#fd9668', '#feca8d', '#fcfdbf'],
  // The GrIMP browse images' colors (sampled from them), evenly spaced in log speed from 1 to 3000 m/yr: on a
  // log scale over that range, vv looks like the browse image.
  browse: ['#ffafa8', '#ffc9a7', '#ffeba6', '#ecffa3', '#c5ff9e', '#97ff97', '#88ffb7', '#71ffe2', '#48daff', '#056aff', '#0102ff', '#6500ff', '#ca00ff', '#ff00cd', '#ff0067', '#ff0005'],
  cividis: ['#00224e', '#123570', '#3b496c', '#575d6d', '#707173', '#8a8678', '#a59c74', '#c3b369', '#e1cc55', '#fee838'],
  // Diverging for signed velocity: blue negative, white exactly at 0 (middle stop), red positive.
  'blue-white-red': ['#053061', '#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#ffffff', '#fddbc7', '#f4a582', '#d6604d', '#b2182b', '#67001f'],
  // the same reversed, for mass balance: red ablation (negative), blue accumulation
  'red-white-blue': ['#67001f', '#b2182b', '#d6604d', '#f4a582', '#fddbc7', '#ffffff', '#d1e5f0', '#92c5de', '#4393c3', '#2166ac', '#053061'],
};
const hexRgba = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 1];
// the style variables: the color range, and on a log scale the values at lo (hi / lo)^(k / 32), k = 0-32
function styleVars(lo, hi, log) {
  if (!log) return { lo, hi };
  const l = lo > 0 ? lo : hi / 1000;
  return { lo, hi, ...Object.fromEntries(Array.from({ length: 33 }, (_, k) => [`k${k}`, l * (hi / l) ** (k / 32)])) };
}
function rasterStyle(stops, lo, hi, log = false) {
  // Normalize to 0-1 between lo and hi, then look up the color map; band 2 is the nodata mask. On a log scale
  // the colors at 0-1 positions k / 32 are placed at the values lo (hi / lo)^(k / 32) (styleVars), one ramp
  // straight on the value (the shaders have no log).
  // Zoomed in, the GPU interpolates between pixels, and the sources hold 0 at nodata (mask 0, valid 255):
  // dividing by the interpolated mask leaves the mean of the valid neighbours only (no fall towards 0 at a
  // calving front or a data edge), and the edge is cut where the mask is half, at the edge of the last pixel.
  const v = ['/', ['*', ['band', 1], 255], ['band', 2]];
  let ramp;
  if (log) {
    const rgb = stops.map(hexRgba), n = stops.length - 1;
    ramp = ['interpolate', ['linear'], v];
    for (let k = 0; k <= 32; k++) {
      const t = k / 32 * n, i = Math.min(n - 1, Math.floor(t)), f = t - i;
      ramp.push(['var', `k${k}`], rgb[i].map((c, j) => j === 3 ? 1 : c + (rgb[i + 1][j] - c) * f));
    }
  } else {
    const t = ['clamp', ['/', ['-', v, ['var', 'lo']], ['-', ['var', 'hi'], ['var', 'lo']]], 0, 1];
    ramp = ['interpolate', ['linear'], t];
    stops.forEach((c, i) => ramp.push(i / (stops.length - 1), hexRgba(c)));
  }
  return { variables: styleVars(lo, hi, log), color: ['case', ['<', ['band', 2], 127.5], [0, 0, 0, 0], ramp] };
}
let rawLo = 0, rawHi = 1, rgbMode = false, classMode = false, logScale = false;  // classMode: one band of classes
const rasterLayer = new ol.layer.WebGLTile({ zIndex: 2, style: rasterStyle(cmaps.gray, 0, 1) });
// Switching products (a date, an asset): the new one is drawn in nextLayer, above, while rasterLayer keeps
// showing the old one; once nextLayer has drawn, rasterLayer takes the new source, and nextLayer goes when
// that has drawn too. So stepping through dates never shows an empty map while a product loads. Between
// beginRasterSwitch and the handover, style changes (setRasterStyle, setRasterVars) are the new product's.
const nextLayer = new ol.layer.WebGLTile({ zIndex: 2.1, visible: false });
let rasterStyleNow = rasterStyle(cmaps.gray, 0, 1), rasterVarsNow = { ...rasterStyleNow.variables }, rasterSwitch = 0, rasterSwitching = false;
const rasterFront = () => (nextLayer.getVisible() ? nextLayer : rasterLayer);
function setRasterStyle(s) { rasterStyleNow = s; rasterVarsNow = { ...(s.variables || {}) }; if (!rasterSwitching || nextLayer.getVisible()) rasterFront().setStyle(s); }
function setRasterVars(v) { Object.assign(rasterVarsNow, v); if (!rasterSwitching || nextLayer.getVisible()) rasterFront().updateStyleVariables(v); }
function beginRasterSwitch() { rasterSwitching = !!rasterLayer.getSource() && rasterLayer.getVisible(); }
function whenDrawn(src, f) {  // f once src has read its header and the map has finished drawing it (or after 20 s)
  let done = false;
  const go = () => { if (!done) { done = true; f(); } }, draw = () => map.once('rendercomplete', go);
  if (src.getState() === 'loading') src.once('change', draw); else draw();
  map.render(); setTimeout(go, 20000);
}
function flushRasterSwitch() {  // the new product straight into rasterLayer, nextLayer cleared
  ++rasterSwitch; rasterSwitching = false;
  const src = nextLayer.getSource();
  nextLayer.setVisible(false); nextLayer.setSource(null);
  if (src) { rasterLayer.setStyle(rasterStyleNow); rasterLayer.updateStyleVariables(rasterVarsNow); rasterLayer.setSource(src); }
}
function setRasterSource(src) {
  const k = ++rasterSwitch;
  if (!src || !rasterLayer.getSource() || !rasterLayer.getVisible()) {  // nothing shown to keep (also a mask's source swap is kept)
    rasterSwitching = false; nextLayer.setVisible(false); nextLayer.setSource(null);
    rasterLayer.setStyle(rasterStyleNow); rasterLayer.updateStyleVariables(rasterVarsNow); rasterLayer.setSource(src);
    return;
  }
  nextLayer.setStyle(rasterStyleNow); nextLayer.updateStyleVariables(rasterVarsNow); nextLayer.setOpacity(rasterLayer.getOpacity());
  nextLayer.setSource(src); nextLayer.setVisible(true);
  whenDrawn(src, () => {
    if (k !== rasterSwitch) return;
    rasterLayer.setStyle(rasterStyleNow); rasterLayer.updateStyleVariables(rasterVarsNow); rasterLayer.setSource(src);
    whenDrawn(src, () => { if (k === rasterSwitch) { rasterSwitching = false; nextLayer.setVisible(false); nextLayer.setSource(null); } });
  });
}
const baseLayer = new ol.layer.Tile({ zIndex: 0 });
// Background image: one product of an image (backscatter) collection, in gray between Blue Marble and the main layer.
const bgLayer = new ol.layer.WebGLTile({ zIndex: 1, visible: false, style: rasterStyle(cmaps.gray, 0, 1) });
const coastLayer = new ol.layer.Tile({ zIndex: 4 });
// Reset view (under the zoom buttons): zoom out to the collection's footprints in the time range.
const resetView = new ol.control.ZoomToExtent({ label: '\u2922', tipLabel: 'Reset view: zoom out to the whole collection' });
resetView.handleZoomToExtent = () => fitFootprints(250);
// Scale bar (bottom left): four black and white steps, 150-300 px long (two, 100-160 px, on a phone); "Scale bar" hides it.
const scaleBar = new ol.control.ScaleLine({ target: 'mapfoot', bar: true,
  ...(matchMedia('(max-width: 760px)').matches ? { steps: 2, minWidth: 100, maxWidth: 160 } : { steps: 4, minWidth: 150, maxWidth: 300 }) });
const map = new ol.Map({ target: 'map', layers: [baseLayer, bgLayer, rasterLayer, nextLayer, footLayer, coastLayer],
                         controls: ol.control.defaults.defaults({ attribution: false }).extend([scaleBar, resetView]) });

function gibs(code, layer, format) {
  return new ol.source.TileWMS({ url: `https://gibs.earthdata.nasa.gov/wms/${projDefs[code][1]}/best/wms.cgi`,
    params: { LAYERS: layer, FORMAT: format, TRANSPARENT: format === 'image/png', VERSION: '1.1.1' },
    projection: code, crossOrigin: 'anonymous' });
}

function setView(code) {
  if (code === viewCode) return;
  viewCode = code;
  map.setView(new ol.View({ projection: code, center: [0, 0], zoom: 2, maxZoom: 22, extent: gibsExtent, constrainOnlyCenter: true,
    enableRotation: false }));  // grid-up always: a phone pinch must not rotate the map (boxes are drawn on x/y)
  const polar = code in projDefs;
  baseLayer.setSource(polar ? gibs(code, 'BlueMarble_ShadedRelief_Bathymetry', 'image/jpeg') : new ol.source.OSM());
  // No GIBS coastline in Antarctica: it misplaces the grounding lines and ice fronts; Coastlines draws the
  // Boundaries grounding line and ice front there instead (coastVecLayer in boundaries.js).
  coastLayer.setSource(polar && code !== 'EPSG:3031' ? gibs(code, 'Coastlines', 'image/png') : null);
}

// Background image. The choice (collection and product) is kept per hemisphere for the browser session,
// so it is picked once rather than with every collection.
const bgPresets = h => presets.map((p, i) => [...p, i]).filter(([t, , ph]) => ph === h && /backscatter|gamma0/i.test(t));
const bgKey = h => `grimpBackground${h}`;
let bgItems = [], bgToken = 0;
function bgSaved(h) { try { return JSON.parse(sessionStorage.getItem(bgKey(h)) || 'null'); } catch (e) { return null; } }
function bgSave(h, v) { try { v ? sessionStorage.setItem(bgKey(h), JSON.stringify(v)) : sessionStorage.removeItem(bgKey(h)); } catch (e) { /* no storage */ } }
function fillBackground(h) {
  $('bgColl').replaceChildren(new Option('none (Blue Marble)', ''), ...bgPresets(h).map(([t, u]) => new Option(t, u)));
  const saved = bgSaved(h);
  $('bgColl').value = saved && bgPresets(h).some(p => p[1] === saved.href) ? saved.href : '';
  loadBackground($('bgColl').value, saved?.id);
}
async function loadBackground(href, wantId) {
  const token = ++bgToken;
  bgItems = [];
  $('bgItemRow').hidden = true; $('bgNote').hidden = true;
  bgLayer.setVisible(false); bgLayer.setSource(null);
  if (!href) return;
  $('bgNote').hidden = false; $('bgNote').textContent = 'Loading background catalog...';
  try {
    const resp = await fetch(href, { cache: 'no-cache' });  // revalidate: catalogs are replaced in place
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const rows = await parquetReadObjects({ file: await resp.arrayBuffer(), compressors });
    if (token !== bgToken) return;
    bgItems = rows.map(toItem).sort((a, b) => b.start - a.start);  // newest first
  } catch (e) {
    if (token === bgToken) $('bgNote').textContent = `Could not load the background catalog: ${e.message}`;
    return;
  }
  $('bgItem').replaceChildren(...bgItems.map((it, k) => new Option(`${fmtDate(new Date(it.start))} to ${fmtDate(new Date(it.end))}`, String(k))));
  const k = Math.max(0, bgItems.findIndex(it => it.id === wantId));
  $('bgItem').value = String(k);
  $('bgItemRow').hidden = bgItems.length < 2; $('bgNote').hidden = true;
  showBackground(bgItems[k]);
}
function showBackground(it) {
  if (!it) return;
  const key = ['image', 'gamma0', 'sigma0'].find(k => it.assets[k]) || tiffAssetKeys(it)[0];
  const a = it.assets[key], b = a['raster:bands']?.[0] || {}, st = b.statistics || {};
  let lo = num(st.minimum) ?? 0, hi = num(st.maximum) ?? 255;
  if (st.mean != null && st.stddev) { lo = Math.max(lo, st.mean - 2 * st.stddev); hi = Math.min(hi, st.mean + 2 * st.stddev); }
  bgLayer.setStyle(rasterStyle(cmaps.gray, lo, hi));
  bgLayer.setSource(new ol.source.GeoTIFF({ sources: [{ url: a.href, nodata: b.nodata ?? undefined }], normalize: false,
    interpolate: true, projection: it.epsg ? `EPSG:${it.epsg}` : undefined }));
  bgLayer.setVisible(true);
  bgSave(hemi, { href: $('bgColl').value, id: it.id });
}

