// Save for QGIS: a QGIS project (.qgs) or layer definition (.qlr) whose layers read the products straight from
// Kopah (GDAL /vsicurl/; nothing is downloaded): the picked products (ticked in the list), else every product
// in the time range, one layer per product and asset ticked here, in a group per asset, newest on top. The
// asset shown on the map gets the map's color map and range (on a log scale, stops spaced in log); the
// others QGIS's default stretch. Each layer carries its product's dates as a fixed time range, so the QGIS
// Temporal Controller can step through them; "Every layer on" ticks them all for that, otherwise only the
// newest of each asset is on. The project opens on the map's view and carries the data set's citation.
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const qgId = s => s.replace(/\W+/g, '_');
// the CRS as WKT, which QGIS reads without its own CRS database ids (srsid)
const qgWkt = {
  'EPSG:3413': 'PROJCS["WGS 84 / NSIDC Sea Ice Polar Stereographic North",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]],PROJECTION["Polar_Stereographic"],PARAMETER["latitude_of_origin",70],PARAMETER["central_meridian",-45],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AXIS["Easting",SOUTH],AXIS["Northing",SOUTH],AUTHORITY["EPSG","3413"]]',
  'EPSG:3031': 'PROJCS["WGS 84 / Antarctic Polar Stereographic",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]],PROJECTION["Polar_Stereographic"],PARAMETER["latitude_of_origin",-71],PARAMETER["central_meridian",0],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AXIS["Easting",NORTH],AXIS["Northing",NORTH],AUTHORITY["EPSG","3031"]]',
};
const qgSrs = code => `<spatialrefsys nativeFormat="Wkt"><wkt>${xmlEsc(qgWkt[code] || '')}</wkt><proj4>${xmlEsc(projDefs[code]?.[0] || '')}</proj4><authid>${code}</authid></spatialrefsys>`;
// GDAL reads the COG over https; empty_dir stops it asking Kopah for sidecar files (.msk, .aux.xml) first
const qgSource = href => `/vsicurl?empty_dir=yes&url=${encodeURIComponent(href)}`;
const qgIso = t => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');

// the map's color map and range as a QGIS color ramp (16 stops)
function qgRamp() {
  const lo = +$('smin').value, hi = +$('smax').value, colors = cmaps[$('cmap').value];
  if (!colors || !(hi > lo) || rgbMode || classMode) return '';
  const log = logScale && stretchMode === 'zero', l = lo > 0 ? lo : hi / 1000, n = 16, rgb = colors.map(hexRgba);
  const items = Array.from({ length: n }, (_, k) => {
    const f = k / (n - 1), v = log ? l * (hi / l) ** f : lo + f * (hi - lo), x = f * (rgb.length - 1), i = Math.min(rgb.length - 2, Math.floor(x)), t = x - i;
    const c = [0, 1, 2].map(j => Math.round(rgb[i][j] + t * (rgb[i + 1][j] - rgb[i][j])).toString(16).padStart(2, '0')).join('');
    return `<item value="${+v.toPrecision(6)}" color="#${c}" alpha="255" label="${+v.toPrecision(4)}"/>`;
  });
  return `<pipe><rasterrenderer type="singlebandpseudocolor" band="1" opacity="1" alphaBand="-1" classificationMin="${log ? l : lo}" classificationMax="${hi}">`
    + `<rastershader><colorrampshader colorRampType="INTERPOLATED" classificationMode="1" clip="0" minimumValue="${log ? l : lo}" maximumValue="${hi}">${items.join('')}`
    + '</colorrampshader></rastershader></rasterrenderer></pipe>';
}

function qgisFile(its, keys, qlr, allOn) {
  const code = `EPSG:${its[0].epsg}`, shown = $('asset').value, ramp = qgRamp(), cite = citation().filter(l => !l.startsWith('Shown:'));
  const name = presets.find(p => p[1] === $('href').value)?.[0] || items[0]?.raw?.collection || 'GrIMP';
  const newest = [...its].sort((a, b) => b.start - a.start), on = keys.includes(shown) ? shown : keys[0];
  const layers = [], tree = [];
  for (const key of keys) {
    const rows = [];
    newest.forEach((it, k) => {
      const href = it.assets[key]?.href;
      if (!href) return;
      const id = qgId(`${key}_${it.id}`), title = `${periodLabel(it)} ${key}`, src = qgSource(href), vis = allOn || !rows.length;
      rows.push(`<layer-tree-layer id="${id}" name="${xmlEsc(title)}" source="${xmlEsc(src)}" providerKey="gdal" checked="${vis ? 'Qt::Checked' : 'Qt::Unchecked'}" expanded="0"/>`);
      layers.push(`<maplayer type="raster" hasScaleBasedVisibilityFlag="0"><id>${id}</id><datasource>${xmlEsc(src)}</datasource>`
        + `<layername>${xmlEsc(title)}</layername><srs>${qgSrs(code)}</srs>`
        + `<resourceMetadata><title>${xmlEsc(`${it.id} ${key}`)}</title><abstract>${xmlEsc(`${href}\n${cite.join('\n')}`)}</abstract></resourceMetadata>`
        + `<provider>gdal</provider><temporal enabled="1" mode="0" fetchMode="0"><fixedRange><start>${qgIso(it.start)}</start><end>${qgIso(it.end)}</end></fixedRange></temporal>`
        + `${key === shown ? ramp : ''}<blendMode>0</blendMode></maplayer>`);
    });
    if (rows.length) tree.push(`<layer-tree-group name="${xmlEsc(key)}" checked="${key === on ? 'Qt::Checked' : 'Qt::Unchecked'}" expanded="${key === on ? 1 : 0}">${rows.join('')}</layer-tree-group>`);
  }
  const group = `<layer-tree-group name="${xmlEsc(name)}" checked="Qt::Checked" expanded="1">${tree.join('')}</layer-tree-group>`;
  if (qlr) return { text: `<!DOCTYPE qgis-layer-definition>\n<qlr><layer-tree-group name="" checked="Qt::Checked" expanded="1">${group}</layer-tree-group><maplayers>${layers.join('')}</maplayers></qlr>\n`, n: layers.length };
  const v = map.getView(), [x0, y0, x1, y1] = viewCode === code ? v.calculateExtent(map.getSize()) : [0, 0, 0, 0];
  const canvas = viewCode === code ? `<mapcanvas name="theMapCanvas"><units>meters</units><extent><xmin>${Math.round(x0)}</xmin><ymin>${Math.round(y0)}</ymin>`
    + `<xmax>${Math.round(x1)}</xmax><ymax>${Math.round(y1)}</ymax></extent><rotation>0</rotation><destinationsrs>${qgSrs(code)}</destinationsrs></mapcanvas>`
    + `<ProjectViewSettings UseProjectScales="0" rotation="0"><Scales/><DefaultViewExtent xmin="${Math.round(x0)}" ymin="${Math.round(y0)}" xmax="${Math.round(x1)}" ymax="${Math.round(y1)}">${qgSrs(code)}</DefaultViewExtent></ProjectViewSettings>` : '';
  return { text: `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>\n<qgis projectname="${xmlEsc(name)}" version="3.30.0">`
    + `<title>${xmlEsc(name)}</title><projectCrs>${qgSrs(code)}</projectCrs>`
    + `<layer-tree-group name="" checked="Qt::Checked" expanded="1">${group}</layer-tree-group>`
    + `${canvas}<projectlayers>${layers.join('')}</projectlayers>`
    + '<properties><SpatialRefSys><ProjectionsEnabled type="int">1</ProjectionsEnabled></SpatialRefSys></properties>'  // else QGIS ignores projectCrs
    + `<projectMetadata><title>${xmlEsc(name)}</title><abstract>${xmlEsc(`Made with the GrIMP Polar Map; the layers read the products from ${new URL($('href').value).host}.\n${cite.join('\n')}`)}</abstract>`
    + `<creation>${qgIso(Date.now())}</creation></projectMetadata></qgis>\n`, n: layers.length };
}

// the panel: what is included, the assets (the one on the map ticked at first), the format
let qgKeys = '';
function qgUi() {
  if (!$('qgSec').open || !selected) return;
  const keys = Object.keys(selected.assets).filter(k => /\.tiff?$/i.test(selected.assets[k].href || ''));
  if (keys.join() !== qgKeys) {
    const prev = new Set([...document.querySelectorAll('#qgAssets input:checked')].map(i => i.value));
    const keep = keys.filter(k => prev.has(k));
    qgKeys = keys.join();
    $('qgAssets').replaceChildren(...keys.map(k => {
      const lab = document.createElement('label'), box = document.createElement('input');
      box.type = 'checkbox'; box.value = k; box.checked = keep.length ? keep.includes(k) : k === $('asset').value;
      box.onchange = qgUi; lab.title = `Include ${k} in the QGIS file`; lab.append(box, ' ' + k);
      return lab;
    }));
  }
  const its = selectionItems(), n = [...document.querySelectorAll('#qgAssets input:checked')].length;
  $('qgWhat').textContent = `${picks.size ? `${its.length} picked product${its.length > 1 ? 's' : ''}` : `All ${its.length} product${its.length > 1 ? 's' : ''} in the time range`}`
    + ' (tick products in the list at the bottom to choose them).';
  $('qgSave').disabled = !its.length || !n || !!localCatalog;
  $('qgNote').textContent = localCatalog ? 'This catalog is open from this computer, so QGIS cannot read its files over the web.' : '';
}
$('qgSec').addEventListener('toggle', qgUi);
$('qgSave').onclick = () => {
  const its = selectionItems(), keys = [...document.querySelectorAll('#qgAssets input:checked')].map(i => i.value), qlr = $('qgFmt').value === 'qlr';
  const { text, n } = qgisFile(its, keys, qlr, $('qgTime').checked);
  const stem = `${items[0]?.raw?.collection || 'grimp'}_${keys.join('-')}_${its.length}`;
  saveBlob(new Blob([text], { type: 'application/xml' }), `${stem}.${qlr ? 'qlr' : 'qgs'}`);
  $('qgNote').textContent = `Saved ${stem}.${qlr ? 'qlr' : 'qgs'}: ${n} layer${n > 1 ? 's' : ''}. ${qlr ? 'In QGIS: Layer > Add from Layer Definition File.' : 'Open it in QGIS.'}`
    + (keys.length * its.length > 200 ? ' Many layers: QGIS reads each one only when it is ticked.' : '');
};
