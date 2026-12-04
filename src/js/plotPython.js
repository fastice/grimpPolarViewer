// Python export: the time-series or profile plot as a matplotlib script (.py) or Jupyter notebook (.ipynb),
// as chosen under Plot style. The numbers plotted go into the file (GrIMP products only: ITS_LIVE is shown
// for comparison and never exported, as in Save CSV) with the plot style, the axis ranges and colors as drawn
// and the settings link, so running it makes the figure (PNG and PDF) ready to edit. One source: cells start
// at "# %%" lines (VS Code and Jupytext read them in a .py too); the notebook is those cells.
const pyJson = v => JSON.stringify(v).replace(/'/g, '\\u0027');  // no quote can end the r'''...''' it goes in
const pyNum = v => Number.isFinite(v) ? +v.toPrecision(7) : null;
const pyIso = t => new Date(t).toISOString().slice(0, 19);
const pyFonts = { atkinson: ['Atkinson Hyperlegible', 'Arial', 'Helvetica', 'DejaVu Sans'], helvetica: ['Helvetica', 'Arial', 'Liberation Sans', 'DejaVu Sans'],
  times: ['Times New Roman', 'Times', 'Liberation Serif', 'DejaVu Serif'] };

// the style as matplotlib takes it: inches, dpi, points, colors
function pyStyle(screen, p) {
  const [W, H, scale] = plotSize(screen, p), { fg, muted, line, panel, clear } = plotColors();
  return { figSize: [+(W / 96).toFixed(3), +(H / 96).toFixed(3)], dpi: Math.round(scale * 96), fonts: pyFonts[plotSt.font] || pyFonts.atkinson,
    pt: plotSt.pt, lw: plotSt.lw, fg, muted, gridColor: line, background: panel, transparent: clear,
    grid: plotSt[p + 'Grid'], legend: plotSt[p + 'Legend'], titleLoc: plotSt[p + 'TitleAlign'] === 'center' ? 'center' : 'left' };
}

const pyHead = (title, what, stem, link) => `# %% [markdown]
# # ${title.replace(/\n/g, ' ')}
# ${what}, from the GrIMP Polar Map (${$('title').querySelector('small')?.textContent.split(' · ').pop() || ''}), saved ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.
# Run it to make ${stem}.png and ${stem}.pdf; edit STYLE, the labels or the plotting below to change the figure.
#${link ? ` The plot in the viewer: ${link}` : ''}
# Needs Python 3 with numpy and matplotlib.

# %%
import json
import textwrap
import numpy as np
import matplotlib.pyplot as plt
from matplotlib import font_manager
`;

const pyStyleCell = `
# %%
# The plot style from the viewer: figSize in inches, dpi, font size pt, lw multiplies line widths and markers.
installed = {f.name for f in font_manager.fontManager.ttflist}
plt.rcParams.update({
    'font.family': next((f for f in STYLE['fonts'] if f in installed), 'sans-serif'),
    'font.size': STYLE['pt'], 'axes.titlesize': STYLE['pt'], 'axes.labelsize': STYLE['pt'],
    'xtick.labelsize': STYLE['pt'] * 0.9, 'ytick.labelsize': STYLE['pt'] * 0.9, 'legend.fontsize': STYLE['pt'] * 0.9,
    'text.color': STYLE['fg'], 'axes.labelcolor': STYLE['fg'], 'axes.edgecolor': STYLE['muted'],
    'xtick.color': STYLE['muted'], 'ytick.color': STYLE['muted'], 'grid.color': STYLE['gridColor'],
    'figure.facecolor': STYLE['background'], 'axes.facecolor': STYLE['background'], 'savefig.facecolor': STYLE['background'],
    'lines.linewidth': 1.5 * STYLE['lw'], 'lines.markersize': 4 * STYLE['lw'],
})


def toArray(values):
    return np.array([np.nan if x is None else x for x in values], float)


def wrapTitle(text):  # lines that fit over the plot (about 0.7 of the figure's width, 0.6 em a character)
    return textwrap.fill(text, max(20, int(STYLE['figSize'][0] * 0.7 * 72 / (STYLE['pt'] * 0.6))))
`;

const pySave = `
fig.savefig(OUT + '.png', dpi=STYLE['dpi'], transparent=STYLE['transparent'])
fig.savefig(OUT + '.pdf', transparent=STYLE['transparent'])
if 'agg' not in plt.get_backend().lower():  # a window, or the notebook's figure
    plt.show()
`;

const pyTs = `
# %%
fig, ax = plt.subplots(figsize=STYLE['figSize'], layout='constrained')
markers = 'osD^v<>'
for s in DATA['series']:
    t = np.array(s['t'], dtype='datetime64[s]')
    v, e = toArray(s['v']), toArray(s['e'])
    keep = np.isfinite(v)
    t, v, e = t[keep], v[keep], e[keep]
    if DATA['seasonal']:  # month of year: a line for each year, blue (first) to red (last); thick: monthly mean
        yr = t.astype('datetime64[Y]').astype(int) + 1970
        x = (t - t.astype('datetime64[Y]')) / np.timedelta64(1, 'D') / 365.25 * 12
        span = max(DATA['years'][1] - DATA['years'][0], 1)
        for y in np.unique(yr):
            k = yr == y
            ax.plot(x[k], v[k], '-', color=plt.cm.coolwarm((y - DATA['years'][0]) / span), lw=0.8 * STYLE['lw'], alpha=0.7)
        m = t.astype('datetime64[M]').astype(int) % 12
        mean = [v[m == i].mean() if (m == i).any() else np.nan for i in range(12)]
        ax.plot(np.arange(12) + 0.5, mean, '-', color=s['color'], lw=3 * STYLE['lw'], label=s['label'])
        continue
    fmt = ('-' if DATA['lines'] else '') + (markers[s['marker']] if DATA['markers'] else '')
    ax.errorbar(t, v, yerr=e if DATA['errors'] and np.isfinite(e).any() else None, fmt=fmt, color=s['color'],
                elinewidth=0.8 * STYLE['lw'], capsize=0, label=s['label'])
    if DATA['trend'] and s['trend']:  # least-squares fit (weighted by 1/error when there are errors), refit here
        yrs = (t - np.datetime64('2000-01-01')) / np.timedelta64(1, 'D') / 365.25
        cols = lambda q: [np.ones_like(q), q] + ([np.cos(2 * np.pi * q), np.sin(2 * np.pi * q)] if DATA['trend'] == 'cycle' else [])
        w = 1 / e if DATA['errors'] and np.all(np.isfinite(e) & (e > 0)) else np.ones_like(v)
        coef = np.linalg.lstsq(np.array(cols(yrs)).T * w[:, None], v * w, rcond=None)[0]
        q = np.linspace(yrs.min(), yrs.max(), 400)
        ax.plot(np.datetime64('2000-01-01') + (q * 365.25 * 86400).astype('timedelta64[s]'), np.array(cols(q)).T @ coef, '--', color=s['color'], lw=STYLE['lw'])

if DATA['seasonal']:
    ax.set_xlim(0, 12)
    ax.set_xticks(np.arange(12) + 0.5, list('JFMAMJJASOND'))
else:
    ax.set_xlim(np.datetime64(DATA['xlim'][0]), np.datetime64(DATA['xlim'][1]))
ax.set_ylim(DATA['ylim'])
ax.set_xlabel(STYLE['xLabel'])
ax.set_ylabel(STYLE['yLabel'])
ax.set_title(wrapTitle(STYLE['title']), loc=STYLE['titleLoc'])
ax.grid(STYLE['grid'])
if STYLE['legend']:
    ax.legend(facecolor=STYLE['background'], edgecolor='none', framealpha=0.85)
`;

const pyPf = `
# %%
lines = DATA['lines']
fig, axs = plt.subplots(len(lines), 1, figsize=STYLE['figSize'], layout='constrained', squeeze=False)
for ax, ln in zip(axs[:, 0], lines):
    for c in ln['curves']:
        ax.plot(c['d'], toArray(c['v']), '-', color=c['color'], label=c['label'])
    if ln['elev']:  # the GrIMP DEM along the line, on the right axis
        ax2 = ax.twinx()
        ax2.plot(ln['elev']['d'], toArray(ln['elev']['v']), '-', color='#a0683a', lw=STYLE['lw'])
        ax2.set_ylim(ln['elev']['ylim'])
        ax2.set_ylabel(STYLE['zLabel'], color='#a0683a')
    ax.set_xlim(ln['xlim'])
    ax.set_ylim(ln['ylim'])
    ax.set_ylabel(STYLE['yLabel'])
    ax.grid(STYLE['grid'])
    if len(lines) > 1:
        ax.set_title(ln['name'], loc='right', color=ln['color'], fontweight='bold')
axs[-1, 0].set_xlabel(STYLE['xLabel'])
axs[0, 0].set_title(wrapTitle(STYLE['title']), loc=STYLE['titleLoc'])
if STYLE['legend']:  # where it is in the viewer: fractions of the free room across and down the top panel
    ax = axs[0, 0]
    legend = ax.legend(loc='upper left', borderaxespad=0.3, facecolor=STYLE['background'], edgecolor='none', framealpha=0.85)
    fig.canvas.draw()
    box = legend.get_window_extent().transformed(ax.transAxes.inverted())
    fx, fy = DATA['legendPos']
    legend.set_bbox_to_anchor((fx * (1 - box.width), 1 - fy * (1 - box.height)), transform=ax.transAxes)
`;

function tsPython() {
  const info = tsPlotInfo, r = info.ranges, markers = new Map([[info.name, 0]]);
  const label = p => `${p.tag}${p.label ? ` ${p.label}` : ''}`;
  const series = [];
  for (const p of tsVisible()) {
    if (!tsLayerOff.has(info.name)) series.push({ label: label(p), color: p.color, marker: 0, trend: true,
      t: p.values.map(x => pyIso((+x.it.start + +x.it.end) / 2)), v: p.values.map(x => pyNum(x.v)), e: p.values.map(x => pyNum(x.e)) });
    for (const l of p.layers || []) {
      if ((l.name === info.name && l.key === info.key) || tsLayerOff.has(l.name)) continue;
      if (!markers.has(l.name)) markers.set(l.name, markers.size % 7);
      series.push({ label: `${label(p)}, ${l.name}`, color: p.color, marker: markers.get(l.name), trend: false,
        t: l.values.map(x => pyIso((+x.start + +x.end) / 2)), v: l.values.map(x => pyNum(x.v)), e: l.values.map(x => pyNum(x.e)) });
    }
  }
  const years = series.flatMap(s => s.t.map(t => +t.slice(0, 4)));
  const data = { series, seasonal: r.seasonal, years: years.length ? [Math.min(...years), Math.max(...years)] : [0, 1],
    xlim: [pyIso(r.t[0]), pyIso(r.t[1])], ylim: r.y.map(pyNum), errors: !!info.withErr,
    lines: $('tsStyle').value !== 'points', markers: $('tsStyle').value !== 'lines',
    trend: $('tsTrend').checked && !r.seasonal ? $('tsTrendFit').value : '' };
  const style = { ...pyStyle($('tsCanvas'), 'ts'), title: plotSt.tsTitle.trim() || `GrIMP: ${info.key}${info.unit ? ` (${info.unit})` : ''}`,
    xLabel: plotLabel('tsX', r.seasonal ? 'Month' : 'Date'), yLabel: plotLabel('tsY', `${info.key}${info.unit ? ` (${info.unit})` : ''}`, info.key) };
  return { data, style, body: pyTs, what: `Time series at ${tsVisible().length} point${tsVisible().length > 1 ? 's' : ''}, ${info.name}` };
}

function pfPython() {
  const ref = pfRef ? pfCurves.find(c => c.href === pfRef) : null, shown = pfShownLines(), multi = shown.length > 1;
  const names = new Set(pfCurves.map(c => c.name)), unit = pfCurves.find(c => c.unit)?.unit || '';
  const label = `${ref ? `Change in ${pfKey} from ${fmtDate(ref.it.start)}` : pfKey}${unit ? ` (${unit})` : ''}`;
  const lines = shown.map(pl => {
    const q = ref && pl.vals.get(ref.href), rg = pfLastRanges.find(x => x.n === pl.n), km = d => +((d + pl.off) / 1000).toFixed(4);
    const curves = pfCurves.filter(c => !c.off && pl.vals.get(c.href)).map(c => {
      const r = pl.vals.get(c.href), v = q ? pfChange(r, q) : r.v;
      return { label: `${pfDateText(c.it)}${names.size > 1 ? `, ${c.name}` : ''}`, color: c.color, d: [...r.d].map(km), v: [...(v || [])].map(pyNum) };
    });
    const elev = rg?.z && pl.elev ? { d: [...pl.elev.d].map(km), v: [...pl.elev.v].map(pyNum), ylim: rg.z.map(pyNum) } : null;
    return { n: pl.n, name: pfName(pl), color: pl.color, curves, elev, xlim: rg ? rg.x.map(pyNum) : null, ylim: rg ? rg.y.map(pyNum) : null };
  });
  const anyElev = lines.some(l => l.elev);
  const style = { ...pyStyle($('pfCanvas'), 'pf'),
    title: plotLabel('pfTitle', `${multi ? 'Profiles' : shown[0]?.flow ? 'Flow line' : 'Profile A to B'}: ${label}` + (anyElev ? '; elevation (brown, right axis)' : '')),
    xLabel: plotLabel('pfX', multi ? 'Distance (km)' : shown[0]?.flow ? 'Distance downstream of the point (km)' : 'Distance from A (km)'), yLabel: plotLabel('pfY', label, pfKey), zLabel: plotLabel('pfZ', 'El. (m)') };
  style.legend = style.legend && !pfLegendMin;  // a minimized legend is left out of saved plots
  return { data: { lines, legendPos: [...pfLegendPos] }, style, body: pyPf, what: `Profile${multi ? `s along ${lines.length} lines` : ''}, ${pfCurves[0]?.name || ''}` };
}

function savePython(ts) {
  const { data, style, body, what } = ts ? tsPython() : pfPython();
  const stem = `${items[0]?.raw?.collection || 'grimp'}_${ts ? `${tsPlotInfo.key}_points` : `${pfKey}_profile`}`;
  const link = localCatalog ? '' : shareUrl(false, true).href;
  const src = pyHead(style.title, what, stem, link) + `
STYLE = json.loads(r'''${pyJson(style)}''')
DATA = json.loads(r'''${pyJson(data)}''')
OUT = '${stem}'
` + pyStyleCell + body + pySave;
  if (plotSt.py === 'py') { saveBlob(new Blob([src], { type: 'text/x-python' }), `${stem}.py`); return; }
  // the notebook: one cell per "# %%" block; markdown cells drop their "# "
  const cells = src.split(/^# %%/m).filter(c => c.trim()).map((c, k) => {
    const md = c.startsWith(' [markdown]'), text = c.replace(/^.*\n/, '').replace(/\n+$/, '');
    const lines = (md ? text.replace(/^# ?/gm, '') : text).split('\n').map((l, i, a) => i < a.length - 1 ? l + '\n' : l);
    return md ? { cell_type: 'markdown', id: `cell${k}`, metadata: {}, source: lines }
      : { cell_type: 'code', id: `cell${k}`, metadata: {}, execution_count: null, outputs: [], source: lines };
  });
  const nb = { cells, metadata: { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' }, language_info: { name: 'python' } },
    nbformat: 4, nbformat_minor: 5 };
  saveBlob(new Blob([JSON.stringify(nb, null, 1) + '\n'], { type: 'application/x-ipynb+json' }), `${stem}.ipynb`);
}
$('tsPy').onclick = () => savePython(true);
$('pfPy').onclick = () => savePython(false);
