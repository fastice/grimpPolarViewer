// Plot style: how the time-series and profile plots look, on screen and when saved, for figures in papers
// and talks: each plot's saved size (mm or inches, or else its size on screen), the resolution, the font and
// its size, line and marker size, background (the screen's colors, white, or transparent when saved),
// and for each plot its title and axis labels (empty: the automatic ones), title at the left or centered, grid
// and legend in saved plots, and the profile legend's dates (start to end, mid-date, or the time bar's label). Plots
// save as PNG (with its DPI recorded) or SVG (svgContext: a vector copy of what the canvas drawing does).
// Kept in this browser between visits.
const plotStyleDefaults = { tsW: '', tsH: '', pfW: '', pfH: '', unit: 'mm', dpi: 300, font: 'atkinson', pt: 9, lw: 1, bg: 'theme', py: 'ipynb',
  tsTitle: '', tsX: '', tsY: '', tsYFor: '', pfYFor: '', tsGrid: true, tsLegend: true, tsTitleAlign: 'left',
  pfTitle: '', pfX: '', pfY: '', pfZ: '', pfGrid: true, pfLegend: true, pfTitleAlign: 'left', pfDates: 'period' };
const plotFonts = { atkinson: '"Atkinson Hyperlegible", sans-serif', helvetica: 'Helvetica, Arial, sans-serif', times: '"Times New Roman", Times, serif' };
// The style lasts for the page: a reload starts from the defaults (none is kept in the browser), unless the link
// carries one.
const plotSt = { ...plotStyleDefaults };
try { localStorage.removeItem('grimpPlotStyle'); } catch (e) { /* storage blocked */ }  // what earlier versions kept
try {  // a plot's settings link (ps): its style
  const s = JSON.parse(startParams.get('ps') || 'null');
  if (s && typeof s === 'object') {
    Object.assign(plotSt, plotStyleDefaults);
    for (const [o, ks] of [['w', ['tsW', 'pfW']], ['h', ['tsH', 'pfH']]]) if (typeof s[o] === 'string') for (const k of ks) plotSt[k] = s[o];  // one size for both, as links made it before
    for (const k in s) if (typeof s[k] === typeof plotStyleDefaults[k]) plotSt[k] = s[k];
  }
} catch (e) { /* not a style */ }
const plotK = () => plotSt.pt * 4 / 3 / 12;  // text size and the room for it, relative to the default (9 pt = 12 px)
const plotFont = (px, weight = 400) => `${weight} ${+(px * plotK()).toFixed(2)}px ${plotFonts[plotSt.font] || plotFonts.atkinson}`;
const plotLw = w => w * plotSt.lw;  // line widths and marker sizes
// A typed label, else the automatic one. A typed y-axis label belongs to the asset it was typed for (tsYFor,
// pfYFor): another asset's plot (speed typed, SMB shown) gets its automatic label.
const plotLabel = (key, auto, asset = null) => {
  plotAutoText(key, auto);
  const v = plotSt[key]?.trim(), owner = plotSt[`${key}For`];
  return v && !(asset != null && owner && owner !== asset) ? v : auto;
};
// fg, muted (ticks), line (grid), panel (background and halos); clear: leave a saved plot's background transparent
function plotColors() {
  if (plotSt.bg === 'theme') {
    const css = getComputedStyle(document.documentElement), tok = n => css.getPropertyValue(n).trim();
    return { fg: tok('--fg'), muted: tok('--muted'), line: tok('--line'), panel: tok('--panel'), clear: false };
  }
  return { fg: '#000000', muted: '#444444', line: '#d9d9d9', panel: '#ffffff', clear: plotSt.bg === 'clear' };
}
function plotBackground(ctx, W, H, scr) {  // the panel color under the plot (transparent only in a saved one)
  const { panel, clear } = plotColors();
  if (clear && !scr) return;
  ctx.fillStyle = panel; ctx.fillRect(0, 0, W, H);
}

// The size of a saved plot (p: 'ts' or 'pf') in whole CSS px (96 per inch; a canvas lays out in whole px) and the pixel
// scale: the size set here for that plot at its DPI (within a pixel of the size asked for), or its size on screen at twice its pixels.
function plotSize(screen, p) {
  const f = plotSt.unit === 'mm' ? 96 / 25.4 : 96, w = +plotSt[p + 'W'], h = +plotSt[p + 'H'];
  return w > 0 && h > 0 ? [Math.round(w * f), Math.round(h * f), plotSt.dpi / 96, `${w}${plotSt.unit}`, `${h}${plotSt.unit}`] : [screen.clientWidth || 600, screen.clientHeight || 285, 2, null, null];
}
function savePlot(draw, screen, name, svg, p) {
  const [W, H, scale, pw, ph] = plotSize(screen, p);
  if (svg) {
    const g = svgContext(W, H);
    draw({ clientWidth: W, clientHeight: H, width: 0, height: 0, getContext: () => g }, 1);
    saveBlob(new Blob([g.svg(pw, ph)], { type: 'image/svg+xml' }), `${name}.svg`);
    return;
  }
  const c = document.createElement('canvas');
  Object.assign(c.style, { width: `${W}px`, height: `${H}px`, position: 'fixed', left: '-100000px', top: '0' });
  document.body.append(c); draw(c, scale); c.remove();
  saveUrl(pngWithDpi(c.toDataURL('image/png'), scale * 96), `${name}.png`);
}
// A PNG data URL with a pHYs chunk, so its size in inches is right where it is placed.
function pngWithDpi(url, dpi) {
  const b = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)), ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
  let c = ~0;
  for (let i = 4; i < 17; i++) { c ^= chunk[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  dv.setUint32(17, ~c >>> 0);
  const out = new Uint8Array(b.length + 21), at = 33;  // after the signature and IHDR
  out.set(b.subarray(0, at)); out.set(chunk, at); out.set(b.subarray(at), at + 21);
  let s = ''; for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode(...out.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(s)}`;
}

// A 2D context that writes SVG: the canvas calls the plots make (paths, rects, arcs, text, transforms,
// clipping to a rectangle, dashes, alpha), in a W x H CSS px drawing.
function svgContext(W, H) {
  const meas = document.createElement('canvas').getContext('2d'), out = [], defs = [], stack = [];
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const n = v => +v.toFixed(2);
  let m = [1, 0, 0, 1, 0, 0], clip = null, d = [], nClip = 0;
  const pt = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const sc = () => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  const paint = c => {  // [color, opacity] from a canvas color
    const s = String(c).trim(), rgba = /^rgba?\(([^)]+)\)$/.exec(s);
    if (rgba) { const p = rgba[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [`rgb(${p[0]},${p[1]},${p[2]})`, p.length > 3 ? p[3] : 1]; }
    const h = /^#([0-9a-f]{4}|[0-9a-f]{8})$/i.exec(s);
    if (h) { const x = h[1], l = x.length / 4; return [`#${x.slice(0, 3 * l)}`, parseInt(x.slice(3 * l), 16) / (l === 1 ? 15 : 255)]; }
    return [s, 1];
  };
  const clipAttr = () => (clip ? ` clip-path="url(#${clip})"` : '');
  const g = {
    fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', globalAlpha: 1, dash: [],
    save() { stack.push([m, clip, { fillStyle: g.fillStyle, strokeStyle: g.strokeStyle, lineWidth: g.lineWidth, font: g.font, textAlign: g.textAlign, textBaseline: g.textBaseline, globalAlpha: g.globalAlpha, dash: g.dash }]); },
    restore() { const s = stack.pop(); if (s) { [m, clip] = s; Object.assign(g, s[2]); } },
    setTransform(a, b, c, e, f, h) { m = [a, b, c, e, f, h]; },
    transform(a, b, c, e, f, h) { m = mul(m, [a, b, c, e, f, h]); },
    translate(x, y) { m = mul(m, [1, 0, 0, 1, x, y]); },
    rotate(r) { m = mul(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]); },
    scale(x, y) { m = mul(m, [x, 0, 0, y, 0, 0]); },
    setLineDash(a) { g.dash = a || []; },
    getLineDash() { return g.dash; },
    beginPath() { d = []; },
    moveTo(x, y) { const [u, v] = pt(x, y); d.push(`M${n(u)} ${n(v)}`); },
    lineTo(x, y) { const [u, v] = pt(x, y); d.push(`${d.length ? 'L' : 'M'}${n(u)} ${n(v)}`); },
    closePath() { d.push('Z'); },
    rect(x, y, w, h) { g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); },
    arc(cx, cy, r, a0, a1, ccw = false) {
      let span = a1 - a0;
      if (ccw) span = span > 0 ? span - 2 * Math.PI * Math.ceil(span / (2 * Math.PI)) : span; else if (span < 0) span += 2 * Math.PI * Math.ceil(-span / (2 * Math.PI));
      const k = Math.max(8, Math.ceil(Math.abs(span) / (2 * Math.PI) * 48));
      for (let i = 0; i <= k; i++) { const a = a0 + span * i / k; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
    },
    stroke() {
      if (!d.length) return;
      const [c, o] = paint(g.strokeStyle), dash = g.dash.length ? ` stroke-dasharray="${g.dash.map(v => n(v * sc())).join(' ')}"` : '';
      out.push(`<path d="${d.join('')}" fill="none" stroke="${c}" stroke-width="${n(g.lineWidth * sc())}"${dash} stroke-linejoin="round" opacity="${n(o * g.globalAlpha)}"${clipAttr()}/>`);
    },
    fill() {
      if (!d.length) return;
      const [c, o] = paint(g.fillStyle);
      out.push(`<path d="${d.join('')}" fill="${c}" opacity="${n(o * g.globalAlpha)}"${clipAttr()}/>`);
    },
    fillRect(x, y, w, h) { const s = d; d = []; g.rect(x, y, w, h); g.fill(); d = s; },
    strokeRect(x, y, w, h) { const s = d; d = []; g.rect(x, y, w, h); g.stroke(); d = s; },
    clearRect() {},
    clip() { const id = `c${++nClip}`; defs.push(`<clipPath id="${id}"><path d="${d.join('')}"/></clipPath>`); clip = id; },
    measureText(t) { meas.font = g.font; return meas.measureText(t); },
    text(t, x, y, maxWidth, stroke) {
      const f = /^(?:(\w+)\s+)?([\d.]+)px\s+(.+)$/.exec(g.font.trim()) || [null, '400', '10', 'sans-serif'], fs = +f[2];
      const dy = { middle: 0.35, top: 0.8, hanging: 0.8, bottom: -0.22, ideographic: -0.22 }[g.textBaseline] || 0;
      const anchor = { center: 'middle', right: 'end', end: 'end' }[g.textAlign] || 'start';
      const w = g.measureText(t).width, squeeze = maxWidth && w > maxWidth ? ` textLength="${n(maxWidth)}" lengthAdjust="spacingAndGlyphs"` : '';
      const [c, o] = paint(stroke ? g.strokeStyle : g.fillStyle);
      const look = stroke ? `fill="none" stroke="${c}" stroke-width="${n(g.lineWidth)}" stroke-linejoin="round"` : `fill="${c}"`;
      out.push(`<text transform="matrix(${m.map(n).join(' ')})" x="${n(x)}" y="${n(y + dy * fs)}" font-family="${esc(f[3])}" font-size="${fs}" font-weight="${esc(f[1] || 400)}" `
        + `text-anchor="${anchor}" ${look} opacity="${n(o * g.globalAlpha)}"${squeeze}${clipAttr()}>${esc(t)}</text>`);
    },
    fillText(t, x, y, maxWidth) { g.text(t, x, y, maxWidth, false); },
    strokeText(t, x, y, maxWidth) { g.text(t, x, y, maxWidth, true); },
    svg(pw, ph) {
      return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${pw || `${n(W)}px`}" height="${ph || `${n(H)}px`}" viewBox="0 0 ${n(W)} ${n(H)}">\n`
        + `<defs>${defs.join('')}</defs>\n${out.join('\n')}\n</svg>\n`;
    },
  };
  return g;
}

// The Plot style section: every field is kept as typed and redraws the plots.
const plotStyleFields = { psTsW: 'tsW', psTsH: 'tsH', psPfW: 'pfW', psPfH: 'pfH', psUnit: 'unit', psDpi: 'dpi', psFont: 'font', psPt: 'pt', psLw: 'lw', psBg: 'bg', psPy: 'py', 
  psTsTitle: 'tsTitle', psTsX: 'tsX', psTsY: 'tsY', psTsGrid: 'tsGrid', psTsLegend: 'tsLegend', psTsAlign: 'tsTitleAlign',
  psPfTitle: 'pfTitle', psPfX: 'pfX', psPfY: 'pfY', psPfZ: 'pfZ', psPfGrid: 'pfGrid', psPfLegend: 'pfLegend', psPfAlign: 'pfTitleAlign', psPfDates: 'pfDates' };
function plotStyleUi() {
  for (const [id, k] of Object.entries(plotStyleFields)) { const e = $(id); if (e.type === 'checkbox') e.checked = !!plotSt[k]; else e.value = String(plotSt[k]); }
  for (const p of ['ts', 'pf']) {
    const [W, H, s] = plotSize({ clientWidth: 0 }, p), set = +plotSt[p + 'W'] > 0 && +plotSt[p + 'H'] > 0;
    $(p === 'ts' ? 'psTsNote' : 'psPfNote').textContent = set ? `Saved: ${Math.floor(W * s)} x ${Math.floor(H * s)} pixels at ${plotSt.dpi} dpi.` : 'Saved: its size on screen (set a width and height for a fixed size).';
  }
}
function plotStyleChanged() {
  plotStyleUi();
  if (tsPlotInfo && !$('tsPlot').hidden) drawTsPlot();
  drawProfile();
}
for (const [id, k] of Object.entries(plotStyleFields)) {
  $(id).addEventListener(['checkbox', 'select-one'].includes($(id).type) ? 'change' : 'input', () => {
    const e = $(id), num = typeof plotStyleDefaults[k] === 'number';
    plotSt[k] = e.type === 'checkbox' ? e.checked : num ? (+e.value > 0 ? +e.value : plotStyleDefaults[k]) : e.value;
    if (k === 'tsY') plotSt.tsYFor = tsPlotInfo?.key || '';  // the asset this y label is for
    if (k === 'pfY') plotSt.pfYFor = pfKey || '';
    plotStyleChanged();
  });
}
// An empty label field shows the automatic text (its placeholder, as last drawn); clicking into it puts that text in,
// to edit, and leaving it unchanged empties it again (still automatic).
function plotAutoText(key, auto) {
  const id = Object.keys(plotStyleFields).find(i => plotStyleFields[i] === key), e = id && $(id);
  if (e && e.placeholder !== auto) e.placeholder = auto;
}
for (const [id, k] of Object.entries(plotStyleFields)) {
  const e = $(id);
  if (e.type !== 'text') continue;
  e.addEventListener('focus', () => { if (!e.value && !plotSt[k] && e.placeholder && e.placeholder !== 'automatic') { e.value = e.placeholder; e.select(); } });
  e.addEventListener('blur', () => { if (!plotSt[k] && e.value === e.placeholder) e.value = ''; });
}
$('psReset').onclick = () => { Object.assign(plotSt, plotStyleDefaults); plotStyleChanged(); };
plotStyleUi();

// Save settings: a .json beside a saved plot with the link that rebuilds it (the view, its points or lines and
// dates: shareUrl) with the plot's settings (pv: plotView) and style (ps: the fields that differ from the
// defaults), and the style itself. Opening the link draws the plot again; Save plot then makes the same file.
const plotCtls = ['tsErr', 'tsIts', 'tsItsDt', 'tsStyle', 'pfIts', 'pfItsDt', 'pfYSame'];
const ctlDefault = e => e.type === 'checkbox' ? e.defaultChecked : ([...e.options].find(o => o.defaultSelected) || e.options[0])?.value;
const ctlValue = e => e.type === 'checkbox' ? e.checked : e.value;
function plotStyleDiff() { return Object.fromEntries(Object.keys(plotStyleDefaults).filter(k => plotSt[k] !== plotStyleDefaults[k]).map(k => [k, plotSt[k]])); }
function plotView() {
  const v = {}, r = a => [...a];  // full precision, so the plot is drawn exactly again
  const ctl = Object.fromEntries(plotCtls.filter(id => ctlValue($(id)) !== ctlDefault($(id))).map(id => [id, ctlValue($(id))]));
  if (Object.keys(ctl).length) v.ctl = ctl;
  if (tsPoints.length) {
    if (tsYTyped) v.tsy = r(tsYTyped);
    const off = tsPoints.flatMap((p, k) => p.off ? [k] : []);
    if (off.length) v.tsoff = off;
  }
  const pls = pfLines.filter(pl => pl.flow || pl.line);
  if (pls.length && pfCurves.length) {
    v.pfc = pfCurves.filter(c => !c.ser && c.name === tsCollectionName()).map(c => c.it.id);  // dates added by hand (a series is in pser)
    const off = pfCurves.filter(c => c.off).map(c => c.it.id);
    if (off.length) v.pfoff = off;
    if (pfAx.y.typed) v.pfy = r(pfAx.y.typed);
    if (pfLegendPos[0] !== 1 || pfLegendPos[1] !== 0) v.pflp = r(pfLegendPos);  // the legend's place, when moved
    if (pfLegendMin) v.pflm = 1;
    const ax = pls.map(pl => ({ ...(pl.ax.typed ? { x: r(pl.ax.typed) } : {}), ...(pl.ay.typed ? { y: r(pl.ay.typed) } : {}) }));
    if (ax.some(a => a.x || a.y)) v.pfax = ax;
  }
  return Object.keys(v).length ? v : null;
}
function savePlotSettings(ts) {
  const stem = `${items[0]?.raw?.collection || 'grimp'}_${ts ? `${tsPlotInfo.key}_points` : `${pfKey}_profile`}`;
  const doc = { about: 'GrIMP Polar Map plot settings: open the link to draw this plot again in this style, then Save plot.',
    plot: ts ? 'time series' : 'profile', saved: new Date().toISOString().slice(0, 19) + 'Z',
    viewer: $('title').querySelector('small')?.textContent.split(' · ').pop() || '',
    link: localCatalog ? null : shareUrl(false, true).href, plotStyle: { ...plotSt }, plotView: plotView() };
  if (localCatalog) doc.note = 'The catalog was opened from a folder on this computer, so there is no link.';
  if (!ts) doc.dates = pfCurves.map(c => ({ item: c.it.id, collection: c.name, start: fmtDate(c.it.start), end: fmtDate(c.it.end), shown: !c.off }));
  saveBlob(new Blob([JSON.stringify(doc, null, 1) + '\n'], { type: 'application/json' }), `${stem}_settings.json`);
}
$('tsJson').onclick = () => savePlotSettings(true);
$('pfJson').onclick = () => savePlotSettings(false);
