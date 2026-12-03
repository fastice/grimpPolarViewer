// Basin totals: a display collection whose catalog has a <name>-basinTotals.json beside it (the Greenland SMB
// collection, tools/makeSmbBasinTotals.py, by year; ICESat-2 ATL15 volume change, tools/makeAtl15Layers.py, by
// epoch: times) gets this section. It lists the shown year's totals (Gt/yr; of the
// ablation (runoff) when that asset is shown, else of the SMB) for
// all of Greenland, the seven Mouginot and Rignot (2019) regions and the basins picked on the map, and plots
// them over every year; clicking the plot shows that year. The totals were summed offline from the
// full-resolution COGs with each cell's true area. Display only: RACMO is not a GrIMP product, so nothing
// here is exported.
const btRegions = { NW: 'north-west', NO: 'north', NE: 'north-east', CE: 'central east', SE: 'south-east', SW: 'south-west', CW: 'central west' };
let btData = null, btPick = false, btToken = 0;
const btPicked = [];  // basin indices into data/greenlandBasins.json, in the order picked
const btShown = new Set(['all']);  // plotted rows: 'all', region codes, 'b<index>'
const btSource = new ol.source.Vector();
// zIndex 4: at 5 (with the basins and grounding lines) it stopped Digitize's Ctrl-drag from moving an opened point (gpkgOpen test)
map.addLayer(new ol.layer.Vector({ source: btSource, zIndex: 4, style: f => [
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(0, 0, 0, 0.6)', width: 4.5 }) }),
  new ol.style.Style({ stroke: new ol.style.Stroke({ color: f.get('color'), width: 2.5 }) })] }));

const btYear = () => selected ? new Date(selected.start).getUTCFullYear() : null;
const btSecond = () => btData?.ablation ? 'ablation' : btData?.runoff ? 'runoff' : null;  // the file's second quantity (MAR ablation, RACMO runoff)
const btRunoff = () => !!btSecond() && $('asset').value === btSecond();  // totals of it when its asset is shown, else of the SMB
const decYear = s => { const t = Date.parse(s), y = new Date(t).getUTCFullYear(); return y + (t - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const btXs = () => btData.years || btData.times.map(decYear);  // plot x of each total
const btWhen = k => btData.years ? String(btData.years[k]) : btData.times[k];
const btQty = () => btData.years ? (btRunoff() ? btSecond() : 'SMB') : btData.quantity || 'volume change';
// the totals' index of the shown product (its year, or its epoch), -1 if none
const btIndex = () => !selected ? -1 : btData.years ? btData.years.indexOf(btYear()) : btData.times.indexOf(fmtDate(new Date(selected.start)));
const btItemAt = k => items.find(i => btData.years ? new Date(i.start).getUTCFullYear() === btData.years[k] : fmtDate(new Date(i.start)) === btData.times[k]);
const btColorOf = k => tsColors[btPicked.indexOf(k) % tsColors.length];
const btFmt = v => Number.isFinite(v) ? v.toFixed(Math.abs(v) < 10 ? 2 : 1) : '';
// rows: [key, label, series, color]
function btRows() {
  if (!btData) return [];
  const ro = btRunoff();
  return [['all', 'All of Greenland', ro ? btData[btSecond()].all : btData.all, getComputedStyle(document.body).color],
    ...Object.entries(ro ? btData[btSecond()].regions : btData.regions).map(([r, s], k) => [r, `Region ${r} (${btRegions[r] || r})`, s, ['#7f7f7f', '#bcbd22', '#17becf', '#8c564b', '#e377c2', '#2ca02c', '#9467bd'][k % 7]]),
    ...btPicked.map(k => [`b${k}`, btData.basins[k].name || `basin ${k + 1}`, ro ? btData.basins[k][btSecond()] : btData.basins[k].total, btColorOf(k)])];
}

// A display collection was opened: read its totals file, if it has one.
async function btLoad(href, file) {
  const token = ++btToken;
  btData = null; btSetPick(false); $('btSec').hidden = true;
  if (file || !displayOnlyRe.test(href)) { btRefresh(); return; }
  try {
    const r = await fetch(href.replace(/\.parquet$/, '-basinTotals.json'), { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    if (token === btToken) btData = d;
  } catch (e) { /* no totals for this collection */ }
  btRefresh();
}

// The basin under a map coordinate (its index), with Basins drawn; null if none.
function btBasinAt(coord) {
  for (const f of boundsLayer.getSource().getFeatures()) {
    if (f.get('kind') !== 'basins' || f.get('label') || f.get('idx') == null || !ol.extent.containsCoordinate(f.getGeometry().getExtent(), coord)) continue;
    if (f.getGeometry().getCoordinates().filter(r => inRing(r, coord)).length % 2) return f;
  }
  return null;
}
// the readout's addition for a basin: its name, region and the shown year's total
function btNote(f) {
  const b = btData?.basins[f.get('idx')];
  if (!b) return '';
  const k = btIndex(), ro = btRunoff();
  return ` ${esc(b.name)}${b.region ? ` (${b.region})` : ''}` + (k >= 0 ? `, ${btQty()} ${btFmt((ro ? b[btSecond()] : b.total)[k])} ${btData.unit} in ${btWhen(k)}` : '');
}
function btPickAt(coord) {
  const f = btBasinAt(coord);
  if (!f) { $('btNote').textContent = 'No basin there: click inside a basin outline.'; return; }
  const k = f.get('idx'), at = btPicked.indexOf(k);
  if (at >= 0) { btPicked.splice(at, 1); btShown.delete(`b${k}`); } else { btPicked.push(k); btShown.add(`b${k}`); }
  btRefresh();
}
function btSetPick(on) {
  btPick = on;
  $('btPickBtn').textContent = on ? 'Done picking' : 'Pick basins';
  if (on) {
    if (tsMode) setTsMode(false);
    stopDraw();
    if (!$('boundsOn').checked) { $('boundsOn').checked = true; refreshBounds(); }
    $('btNote').textContent = 'Click inside basins on the map to add them (click again to remove).';
  }
}

function btRefresh() {
  $('btSec').hidden = !btData;
  btSource.clear();
  if (!btData) return;
  const feats = boundsSets['EPSG:3413'].source.getFeatures();
  for (const k of btPicked) {
    const f = feats.find(g => g.get('idx') === k && !g.get('label'));
    if (f) btSource.addFeature(new ol.Feature({ geometry: f.getGeometry(), color: btColorOf(k) }));
  }
  const k = btIndex();
  $('btYear').textContent = k >= 0 ? `${btQty()}, ${btWhen(k)}` : '';
  $('btUnit').textContent = btData.unit;
  if (!btPick) $('btNote').textContent = `${btData.what}, ${btData.unit}, for the date shown. Tick a row to plot it over every date; click the plot to show that date.`;
  const tb = $('btTable').tBodies[0];
  tb.replaceChildren(...btRows().map(([key, label, s, color]) => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td><input type="checkbox"></td><td><i class="btKey"></i><span></span></td><td class="num"></td><td></td>';
    const box = tr.querySelector('input');
    box.checked = btShown.has(key); box.setAttribute('aria-label', `Plot ${label}`);
    box.onchange = () => { if (box.checked) btShown.add(key); else btShown.delete(key); btPlot(); };
    tr.querySelector('.btKey').style.background = color;
    tr.querySelector('span').textContent = label;
    tr.cells[2].textContent = k >= 0 ? btFmt(s[k]) : '';
    if (key[0] === 'b') {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'link'; x.textContent = '×'; x.title = 'Remove this basin';
      x.onclick = () => { const i = +key.slice(1); btPicked.splice(btPicked.indexOf(i), 1); btShown.delete(key); btRefresh(); };
      tr.cells[3].append(x);
    }
    return tr;
  }));
  $('btClear').hidden = !btPicked.length;
  btPlot();
}

// A small SVG line plot of series against x (years, may be fractional): rows [{ v (one per x), color, and
// optionally x (the row's own xs), dash, label (listed at the top right) }], a zero line, mark (an x drawn as the
// shown date), unit at the top left. Returns the x mapping, for picking one of xs.
function miniPlot(svg, xs, rows, mark, unit) {
  const W = svg.clientWidth || 320, H = 190, m = { l: 44, r: 8, t: 8, b: 22 };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const vals = rows.flatMap(r => r.v).filter(Number.isFinite);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (!(hi > lo)) { lo = -1; hi = 1; }
  const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
  const allX = [...xs, ...rows.flatMap(r => r.x || [])], x0 = Math.min(...allX), x1 = Math.max(...allX);
  const x = t => m.l + (t - x0) / (x1 - x0 || 1) * (W - m.l - m.r), y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const step = niceStep(hi - lo, 5), yt = [], xStep = niceStep(Math.max(x1 - x0, 1), 5), xt = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);
  for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1; v += xStep) xt.push(v);
  const one = xs.length === 1;
  svg.innerHTML = [
    ...yt.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity="${Math.abs(v) < step / 2 ? 0.6 : 0.12}"/>`
      + `<text x="${m.l - 4}" y="${y(v) + 3}" text-anchor="end">${+v.toFixed(6)}</text>`),
    ...xt.map(t => `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${+t.toFixed(6)}</text>`),
    `<text x="${m.l + 2}" y="${m.t + 10}">${unit}</text>`,
    Number.isFinite(mark) && mark >= x0 && mark <= x1 ? `<line x1="${x(mark)}" x2="${x(mark)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--sel)" stroke-width="2"/>` : '',
    ...rows.map(r => { const rx = r.x || xs;
      return `<polyline fill="none" stroke="${r.color}" stroke-width="1.6"${r.dash ? ` stroke-dasharray="${r.dash}"` : ''} points="${r.v.map((v, k) => Number.isFinite(v) ? `${x(rx[k]).toFixed(1)},${y(v).toFixed(1)}` : '').join(' ')}"/>`
      + (rx.length < 40 || one ? r.v.map((v, k) => Number.isFinite(v) ? `<circle cx="${x(rx[k]).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.5" fill="${r.color}"/>` : '').join('') : ''); }),
    ...rows.filter(r => r.label).map((r, k) => `<text x="${W - m.r - 2}" y="${m.t + 10 + 12 * k}" text-anchor="end" style="fill:${r.color}">${esc(r.label)}</text>`),
  ].join('');
  return { x, m, W, xs };
}
// The x under the pointer on a mini plot (nearest of its xs), or null.
function miniPlotX(svg, g, e) {
  if (!g) return null;
  const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * g.W / r.width;
  if (px < g.m.l - 4 || px > g.W - g.m.r + 4) return null;
  return g.xs.reduce((a, b) => Math.abs(g.x(b) - px) < Math.abs(g.x(a) - px) ? b : a);
}
// The plotted rows over every year, the shown year marked.
let btGeom = null;
function btPlot() {
  const rows = btRows().filter(([key]) => btShown.has(key)).map(([, , v, color]) => ({ v, color }));
  const k = btIndex();
  btGeom = miniPlot($('btPlot'), btXs(), rows, k >= 0 ? btXs()[k] : NaN, btData.unit);
}
const btYearAt = e => miniPlotX($('btPlot'), btGeom, e);
$('btPlot').onpointermove = e => {
  const t = btYearAt(e), k = t == null ? -1 : btXs().indexOf(t);
  $('btHover').textContent = k < 0 ? '' : `${btWhen(k)}: ` + btRows().filter(([key]) => btShown.has(key)).map(([, label, s]) => `${label} ${btFmt(s[k])}`).join('; ');
};
$('btPlot').onpointerleave = () => { $('btHover').textContent = ''; };
$('btPlot').onclick = e => {  // show that date on the map
  const t = btYearAt(e), it = t != null && btItemAt(btXs().indexOf(t));
  if (it) { if (+it.start < dates[i0] || +it.start > dates[i1]) { i0 = 0; i1 = dates.length - 1; applyFilter(); } select(it); }
};
$('btPickBtn').onclick = () => btSetPick(!btPick);
$('btClear').onclick = () => { for (const k of btPicked) btShown.delete(`b${k}`); btPicked.length = 0; btRefresh(); };
$('btSec').addEventListener('toggle', () => { if (!$('btSec').open && btPick) btSetPick(false); });
window.addEventListener('resize', () => { if (btData && !$('btSec').hidden) btPlot(); });
