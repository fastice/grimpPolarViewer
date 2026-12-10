let band = {};
let startAsset = new URL(location.href).searchParams.get('asset');
// A link from "Share this view" also carries the item, map view, time range, stretch and points; they apply
// to the first catalog loaded.
const startParams = new URL(location.href).searchParams;
const numList = (s, n = 2) => { const v = s.split(',').map(Number); return v.length === n && v.every(Number.isFinite) ? v : null; };
let startView = ['item', 'x', 't0', 'pts', 'dg', 'area', 'anim', 'pf', 'flow', 'fig', 'sw', 'mk', 'mb', 'd3'].some(k => startParams.has(k)) ? {
  item: startParams.get('item'),
  center: numList(`${startParams.get('x')},${startParams.get('y')}`), zoom: +startParams.get('z') || null,
  t0: startParams.get('t0'), t1: startParams.get('t1'),
  pts: (startParams.get('pts') || '').split(';').map(c => numList(c)).filter(Boolean),
  dg: startParams.get('dg'), dgn: startParams.get('dgn'), dgc: startParams.get('dgc'),  // Digitize shapes, names and colors (dgShareParams)
  tsa: (startParams.get('tsa') || '').split(',').map(c => c.split('.').map(Number)).filter(c => c.length === 2 && c.every(Number.isInteger)),  // plotted shapes
  area: numList(startParams.get('area') || '', 4), anim: startParams.get('anim') === '1',
  // drawn profile lines A;B, flow-line points and their m up, down ('_' between lines); their order (pfo)
  pf: (startParams.get('pf') || '').split('_').map(l => l.split(';').map(c => numList(c)).filter(Boolean)).filter(l => l.length === 2),
  flow: (startParams.get('flow') || '').split('_').map(c => numList(c)).filter(Boolean), flen: (startParams.get('flen') || '').split('_').map(c => numList(c)),
  pfo: startParams.get('pfo') || '',
  fig: numList(startParams.get('fig') || '', 4),  // a saved figure's box
  sw: startParams.get('sw'), swx: +startParams.get('swx') || null,  // swipe date (item id) and handle (fraction of the map width)
  mk: numList(startParams.get('mk') || ''), mkl: startParams.get('mkl') || '',  // searched place's marker and label
  mb: (() => { try { return JSON.parse(startParams.get('mb')); } catch (e) { return null; } })(),  // the Mass budget (mbShareState)
  d3: startParams.get('d3'),  // the 3D view's settings (d3ShareParam)
} : null;
// Year ranges of the glacier fronts and dated grounding lines, applied when their sliders are built.
const startYears = { fronts: numList(startParams.get('fy') || ''), gl: numList(startParams.get('gy') || '') };
let startStretch = numList(`${startParams.get('lo')},${startParams.get('hi')}`);
// A shared profile date series: [dt option value, first and last step from the anchor (the item shown)].
let startSer = (s => s && s.length === 3 && s.every(Number.isFinite) ? s : null)((startParams.get('pser') || '').split(',').filter(Boolean).map(Number));
let startRef = startParams.get('pref');  // a shared profile's reference curve (item id), set once that curve is read
// A plot's settings (pv; plotView): plot controls, typed y and x ranges, hidden points and curves and the
// profile's dates, applied as the plots are rebuilt (nLines: the profile lines the link draws).
let startPlot = (() => { try { const v = JSON.parse(startParams.get('pv') || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } })();
if (startPlot) startPlot.nLines = startView ? startView.pf.length + startView.flow.length : 0;
let startAnimRes = +startParams.get('ares') || null;  // frame resolution (m) of a shared animation
let animScrollPending = false;  // a shared animation scrolls the panel to the Animate section once the image is read
function toRaw(v) { return (v - (band.offset ?? 0)) / (band.scale ?? 1); }
function toDisp(v) { return v * (band.scale ?? 1) + (band.offset ?? 0); }

// The asset the point and line plots read: the one shown, or vv under an RGB browse image (so the browse
// image serves as the map to pick on).
function plotAsset() { return !rgbMode ? $('asset').value : selected?.assets.vv ? 'vv' : ''; }

function showAsset(key) {
  if (!selected || !key) return;
  saReady = false;  // wait for this asset's levels before computing a static anomaly
  beginRasterSwitch();  // the product shown stays on the map until the new one has drawn
  clearStaticAnom();
  resetAnimation();
  const a = selected.assets[key];
  band = a['raster:bands']?.[0] || {};
  const nodata = band.nodata ?? undefined;
  const projection = selected.epsg ? `EPSG:${selected.epsg}` : undefined;
  rgbMode = (a['raster:bands']?.length ?? 1) >= 3;
  classMode = !rgbMode && !!a['classification:classes'];
  pfOnShown(plotAsset());
  if (dgStatsOf) dgStatsRefresh();
  refreshArrows(); refreshContours(); refreshParticles();
  $('stretchCtl').hidden = rgbMode || classMode; $('rgbNote').hidden = !rgbMode && !classMode;
  // a class map (e.g. the land ice / ocean mask) lists its classes' colors; RGB images are shown as stored
  const classes = classMode && a['classification:classes'];
  $('rgbNote').replaceChildren(...(classes ? classes.map(c => {
    const s = document.createElement('span'), sw = document.createElement('i');
    s.className = 'classKey'; sw.style.background = `#${c.color_hint}`; s.append(sw, c.name);
    return s;
  }) : ['RGB image, shown as stored.']));
  $('lname').textContent = a.href.split('/').pop();
  $('legend').hidden = false;
  if (rgbMode) {
    setRasterStyle(rgbStyle(a));
    setRasterSource(new ol.source.GeoTIFF({ sources: [tiffSource(a.href, nodata)], normalize: true, interpolate: true, projection }));
    maskInfo();
    loadSample(a.href, nodata);
    compareKey = ''; refreshCompare();
    return;
  }
  if (classMode) {
    setRasterStyle(classStyle(classes));
    setLayerSource(rasterLayer, selected, a, nodata, projection);
    maskInfo();
    loadSample(a.href, nodata);
    compareKey = ''; refreshCompare();
    return;
  }
  // Speeds and errors start at a hard 0; velocity components are stretched symmetrically about 0.
  stretchMode = zeroFloorAssets.has(key) ? 'zero' : signedAssets.has(key) ? 'symmetric' : 'both';
  logScale = stretchMode === 'zero' && (logChosen ?? key === 'vv');
  clipMoved = false;
  $('logRow').hidden = stretchMode !== 'zero'; $('logScale').checked = logScale;
  clipWhere();
  const diverging = key === 'smb' || key === 'dh' || key === 'mass' || key === 'massrate' ? 'red-white-blue' : 'blue-white-red', isDiv = c => c === 'blue-white-red' || c === 'red-white-blue';
  if (stretchMode === 'symmetric') {
    if ($('cmap').value !== diverging) { if (!isDiv($('cmap').value)) lastSeqCmap = $('cmap').value; $('cmap').value = diverging; }
  } else if (!cmapChosen) {
    $('cmap').value = key === 'vv' ? (logScale ? 'browse' : 'viridis') : key === 'runoff' || key === 'ablation' ? 'magma' : 'gray';  // speed opens in browse colors until a map is picked
  } else if (isDiv($('cmap').value)) {
    $('cmap').value = lastSeqCmap;
  }
  setColormap($('cmap').value || 'gray');
  const st = band.statistics || {};
  let lo = num(st.minimum) ?? 0, hi = num(st.maximum) ?? 255;
  if (st.mean != null && st.stddev) { lo = Math.max(lo, st.mean - 2 * st.stddev); hi = Math.min(hi, st.mean + 2 * st.stddev); }
  if (stretchMode === 'zero') lo = toRaw(0);
  if (stretchMode === 'symmetric') { const L = Math.max(Math.abs(toDisp(lo)), Math.abs(toDisp(hi))); lo = toRaw(-L); hi = toRaw(L); }
  setLayerSource(rasterLayer, selected, a, nodata, projection);
  maskInfo();
  setStretch(...(startStretch || (logScale && key === 'vv' && !clipMoved ? browseRange : [toDisp(lo), toDisp(hi)])));
  $('lunit').textContent = unitText();
  loadSample(a.href, nodata);
  compareKey = ''; refreshCompare();
}

// RGB(A) browse images: let OpenLayers scale each 8-bit band to 0-1 and draw it as color.
// Browse images have no alpha band; their background is pure white (255, 255, 255), so make that clear.
function rgbStyle(a) {
  const white = ['all', ['==', ['band', 1], 1], ['==', ['band', 2], 1], ['==', ['band', 3], 1]];
  const alpha = a['raster:bands'].length >= 4 ? ['band', 4] : ['case', white, 0, 1];
  return { color: ['array', ['band', 1], ['band', 2], ['band', 3], alpha] };
}

// A class map: each class value in its color_hint, other values and no data clear
function classStyle(classes) {
  const color = ['match', ['band', 1]];
  for (const c of classes) color.push(Number(c.value), hexRgba(`#${c.color_hint}`));  // int64 values come as BigInt
  color.push([0, 0, 0, 0]);
  return { color: ['case', ['==', ['band', 2], 0], [0, 0, 0, 0], color] };
}
const classOf = (a, v) => a?.['classification:classes']?.find(c => Number(c.value) === v);

const unitText = () => `${band.unit || ''}${logScale ? ' (log scale)' : ''}`;
function clipWhere() {
  $('clipwhere').textContent = logScale ? 'each end (log scale)' : { zero: 'at the top (min fixed at 0)', symmetric: 'each end, centered on 0', both: 'each end' }[stretchMode];
}
// On a log scale, the powers of 10 between the ends of the color range (and 2 and 5 times them when the range
// spans less than two decades), as [value, 0-1 position along the bar], not at the very ends.
function logTicks(lo, hi) {
  if (!(lo > 0 && hi > lo)) return [];
  const out = [], span = Math.log(hi / lo), steps = Math.log10(hi / lo) < 2 ? [1, 2, 5] : [1];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const m of steps) {
    const v = m * 10 ** e, f = Math.log(v / lo) / span;
    if (f > 0.05 && f < 0.95) out.push([v, f]);
  }
  return out;
}
function drawBarTicks(dlo, dhi) {
  const ticks = logScale ? logTicks(dlo, dhi) : [];
  $('barTicks').hidden = !ticks.length;
  $('barTicks').replaceChildren(...ticks.map(([v, f]) => { const s = document.createElement('span'); s.textContent = v; s.style.left = `${(f * 100).toFixed(2)}%`; return s; }));
}
function setStretch(dlo, dhi) {
  if (logScale && !(dlo > 0)) dlo = dhi / 1000;  // a log scale starts above 0
  const r = v => +v.toPrecision(4);
  $('smin').value = r(dlo); $('smax').value = r(dhi);
  $('lmin').textContent = r(dlo); $('lmax').textContent = r(dhi);
  drawBarTicks(dlo, dhi);
  const changed = rawLo !== toRaw(dlo) || rawHi !== toRaw(dhi);
  rawLo = toRaw(dlo); rawHi = toRaw(dhi);
  if (!rgbMode && !classMode) { const v = styleVars(rawLo, rawHi, logScale); setRasterVars(v); if (compareItem) compareLayer.updateStyleVariables(v); }
  if (changed && frames.length) resetAnimation('The color range changed; load the frames again to use it.');
  if (changed && saShown?.stack) drawStack();
}

// The color bar on the map (bottom right): a copy of the panel's, kept in step with it by watching the panel's;
// "Color bar on the map" hides it, and it goes with the panel's for RGB images and class maps. Over a strain map it
// is the strain map's color bar instead.
function syncMapBar() {
  const sr = srShown && srLayer.getVisible();
  const on = $('mapBarOn').checked && (sr || !$('legend').hidden && !$('stretchCtl').hidden);
  $('mapBar').hidden = !on;
  if (!on) return;
  if (sr) {
    $('mapBarRamp').style.background = $('srBar').style.background; $('mapBarTicks').hidden = true;
    $('mapBarMin').textContent = $('srMin').textContent; $('mapBarMax').textContent = $('srMaxL').textContent;
    $('mapBarUnit').textContent = $('srMid').textContent;
    return;
  }
  $('mapBarRamp').style.background = $('bar').style.background;
  $('mapBarTicks').hidden = $('barTicks').hidden;
  $('mapBarTicks').replaceChildren(...[...$('barTicks').children].map(s => s.cloneNode(true)));
  $('mapBarMin').textContent = $('lmin').textContent; $('mapBarMax').textContent = $('lmax').textContent;
  $('mapBarUnit').textContent = $('lunit').textContent.replace(' (log scale)', ', log');
}
new MutationObserver(syncMapBar).observe($('legend'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'hidden'] });
$('mapBarOn').onchange = syncMapBar;
// Drag el (placed absolutely in its parent) with the mouse or a finger, kept inside the parent; it stays where it is
// left until the page is reloaded
function draggable(el) {
  el.style.touchAction = 'none'; el.style.cursor = 'move'; el.title = 'Drag to move';
  el.addEventListener('pointerdown', ev => {
    if (ev.button) return;
    const p = el.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = m => {
      el.style.left = `${Math.min(p.width - r.width, Math.max(0, m.clientX - dx - p.left))}px`;
      el.style.top = `${Math.min(p.height - r.height, Math.max(0, m.clientY - dy - p.top))}px`;
      el.style.right = el.style.bottom = 'auto';
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.setPointerCapture(ev.pointerId);
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    ev.preventDefault(); ev.stopPropagation();
  });
}
draggable($('mapBar'));
$('scaleBarOn').onchange = () => { $('mapfoot').querySelector('.ol-scale-bar').hidden = !$('scaleBarOn').checked; };

function setColormap(name) {
  if (classMode) return;
  if (frames.length) resetAnimation('The color map changed; load the frames again to use it.');
  setRasterStyle(rasterStyle(cmaps[name], rawLo, rawHi, logScale));
  syncCompareStyle();
  $('bar').style.background = `linear-gradient(90deg, ${cmaps[name].join(', ')})`;
  if (saShown?.stack) drawStack();
}

// Percentile stretch: sort the valid pixels of a small overview (about 1000-1500 px across) once per image.
// The same pass records every resolution level (full image + overviews) for the area download.
let sample = null, sampleToken = 0, levels = null, origin = null;
const tiffCache = new Map(), tiffFresh = new Set();
function assetLevels(href) {
  // Every resolution level of one COG (full image first, then overviews), opened once per page. A file in tiffFresh
  // is read past the browser cache (a request with a Cache-Control header is never served from it).
  if (!tiffCache.has(href)) tiffCache.set(href, (async () => {
    const tiff = await (localFiles.has(href) ? GeoTIFF.fromBlob(localFiles.get(href))
      : GeoTIFF.fromUrl(href, tiffFresh.has(href) ? { headers: { 'Cache-Control': 'no-cache' } } : {}));
    const n = await tiff.getImageCount();
    const base = await tiff.getImage(0), r0 = base.getResolution()[0];
    const found = [];
    for (let i = 0; i < n; i++) {
      const im = await tiff.getImage(i);
      found.push({ img: im, res: r0 * base.getWidth() / im.getWidth() });
    }
    return { levels: found, origin: base.getOrigin() };
  })().catch(e => { tiffCache.delete(href); throw e; }));
  return tiffCache.get(href);
}
// fn() (reads of the COG href); if it fails, once more with href read past the browser cache. A file replaced in place
// on the server can leave the browser holding pieces of the old one, which then fail to decode ("incorrect header check").
async function withFreshRetry(href, fn) {
  try { return await fn(); } catch (e) {
    if (tiffFresh.has(href) || localFiles.has(href)) throw e;
    console.warn(`${href}: ${e?.message || e}; reading it again past the browser cache`);
    tiffFresh.add(href); tiffCache.delete(href);
    return fn();
  }
}
async function loadSample(href, nodata) {
  const token = ++sampleToken;
  sample = null; levels = null; updateCropInfo();
  $('clipnote').textContent = 'Reading overview for clip...';
  try {
    const info = await assetLevels(href);
    if (token !== sampleToken) return;
    const found = info.levels;
    levels = found; origin = info.origin; saReady = true;
    updateCropInfo();
    const small = found.filter(l => l.img.getWidth() <= 1500);
    const img = (small.length ? small[0] : found[found.length - 1]).img;
    const [values] = await img.readRasters({ samples: [0] });
    if (token !== sampleToken) return;
    const valid = Float64Array.from(values).filter(v => Number.isFinite(v) && v !== nodata);
    valid.sort();
    sample = valid;
    $('clipnote').textContent = `Clip from ${img.getWidth()} x ${img.getHeight()} overview, ${valid.length.toLocaleString()} valid pixels`;
    applyClip();
  } catch (e) {
    if (token === sampleToken) $('clipnote').textContent = `Could not read overview (${e.message}); using catalog statistics`;
  }
}

