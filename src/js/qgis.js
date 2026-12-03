// Save for QGIS: a QGIS project (.qgs) or layer definition (.qlr) whose layers read the products straight from
// Kopah (GDAL /vsicurl/; nothing is downloaded): for each collection ticked here (the one on the map: the picked
// products, ticked in the list, else every product in the time range; others: their products in the time bar's
// range), one layer per product and asset ticked here, in a group per collection and asset, newest on top. The
// asset shown on the map gets the map's color map and range (on a log scale, stops spaced in log and listed in
// the legend, since QGIS draws a continuous legend bar linear in value); the
// others QGIS's default stretch. Each layer carries its product's dates as a fixed time range, so the QGIS
// Temporal Controller can step through them; "Every layer on" ticks them all for that, otherwise only the
// newest of each asset is on. The project's time range spans every layer, with a step of the collection's product
// spacing (1 year, N months or N days), so the controller, when turned on, starts on data rather than on an empty
// default range stepping by the hour. The project opens on the map's view and carries the data set's citation.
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
    return `<item value="${+v.toPrecision(6)}" color="#${c}" alpha="255" label="${(+v.toPrecision(log ? 2 : 3)).toLocaleString('en-US')}"/>`;
  });
  return `<pipe><rasterrenderer type="singlebandpseudocolor" band="1" opacity="1" alphaBand="-1" classificationMin="${log ? l : lo}" classificationMax="${hi}">`
    + `<rastershader><colorrampshader colorRampType="INTERPOLATED" classificationMode="1" clip="0" minimumValue="${log ? l : lo}" maximumValue="${hi}">${items.join('')}`
    + `<rampLegendSettings useContinuousLegend="${log ? 0 : 1}" orientation="2" direction="0" prefix="" suffix="" minimumLabel="" maximumLabel=""/>`  // a log ramp drawn as a linear bar would mislead: list the stops
    + '</colorrampshader></rastershader></rasterrenderer></pipe>';
}

// colls: [{ name, href, its, current }], one group each (assets inside, newest product on top)
function qgisFile(colls, keys, qlr, allOn) {
  const code = viewCode in qgWkt ? viewCode : `EPSG:${colls[0].its[0].epsg}`, shown = $('asset').value, ramp = qgRamp();
  const unitOf = (it, key) => it.assets[key]?.['raster:bands']?.[0]?.unit || '', shownUnit = selected ? unitOf(selected, shown) : '';
  const layers = [], groups = [];
  colls.forEach((cl, ci) => {
    const cite = citation(cl.href).filter(l => !l.startsWith('Shown:')), newest = [...cl.its].sort((a, b) => b.start - a.start);
    const has = keys.filter(k => newest.some(it => it.assets[k]?.href)), on = has.includes(shown) ? shown : has[0], tree = [];
    for (const key of has) {
      const rows = [];
      for (const it of newest) {
        const href = it.assets[key]?.href;
        if (!href) continue;
        const id = qgId(`c${ci}_${key}_${it.id}`), title = `${periodLabel(it)} ${key}`, src = qgSource(href), vis = allOn || !rows.length;
        rows.push(`<layer-tree-layer id="${id}" name="${xmlEsc(title)}" source="${xmlEsc(src)}" providerKey="gdal" checked="${vis ? 'Qt::Checked' : 'Qt::Unchecked'}" expanded="0"/>`);
        layers.push(`<maplayer type="raster" hasScaleBasedVisibilityFlag="0"><id>${id}</id><datasource>${xmlEsc(src)}</datasource>`
          + `<layername>${xmlEsc(title)}</layername><srs>${qgSrs(`EPSG:${it.epsg}`)}</srs>`
          + `<resourceMetadata><title>${xmlEsc(`${it.id} ${key}`)}</title><abstract>${xmlEsc(`${href}\n${cite.join('\n')}`)}</abstract></resourceMetadata>`
          + `<provider>gdal</provider><temporal enabled="1" mode="0" fetchMode="0"><fixedRange><start>${qgIso(it.start)}</start><end>${qgIso(it.end)}</end></fixedRange></temporal>`
          // the map's colors for the asset on the map, in every collection where it has the same unit
          + `${key === shown && unitOf(it, key) === shownUnit ? ramp : ''}<blendMode>0</blendMode></maplayer>`);
      }
      tree.push(`<layer-tree-group name="${xmlEsc(key)}" checked="${key === on ? 'Qt::Checked' : 'Qt::Unchecked'}" expanded="${key === on && cl.current ? 1 : 0}">${rows.join('')}</layer-tree-group>`);
    }
    // the collection on the map is on; the others start off, so only one draws
    if (tree.length) groups.push(`<layer-tree-group name="${xmlEsc(cl.name)}" checked="${cl.current ? 'Qt::Checked' : 'Qt::Unchecked'}" expanded="${cl.current ? 1 : 0}">${tree.join('')}</layer-tree-group>`);
  });
  const root = `<layer-tree-group name="" checked="Qt::Checked" expanded="1">${groups.join('')}</layer-tree-group>`;
  if (qlr) return { text: `<!DOCTYPE qgis-layer-definition>\n<qlr>${root}<maplayers>${layers.join('')}</maplayers></qlr>\n`, n: layers.length };
  const name = colls.length > 1 ? `GrIMP: ${colls.length} collections` : colls[0].name;
  const v = map.getView(), [x0, y0, x1, y1] = viewCode === code ? v.calculateExtent(map.getSize()) : [0, 0, 0, 0];
  const canvas = viewCode === code ? `<mapcanvas name="theMapCanvas"><units>meters</units><extent><xmin>${Math.round(x0)}</xmin><ymin>${Math.round(y0)}</ymin>`
    + `<xmax>${Math.round(x1)}</xmax><ymax>${Math.round(y1)}</ymax></extent><rotation>0</rotation><destinationsrs>${qgSrs(code)}</destinationsrs></mapcanvas>`
    + `<ProjectViewSettings UseProjectScales="0" rotation="0"><Scales/><DefaultViewExtent xmin="${Math.round(x0)}" ymin="${Math.round(y0)}" xmax="${Math.round(x1)}" ymax="${Math.round(y1)}">${qgSrs(code)}</DefaultViewExtent></ProjectViewSettings>` : '';
  const cites = colls.flatMap(cl => citation(cl.href).filter(l => !l.startsWith('Shown:')));
  const all = colls.flatMap(cl => cl.its), t0 = Math.min(...all.map(it => +it.start)), t1 = Math.max(...all.map(it => +it.end));
  const cur = (colls.find(cl => cl.current) || colls[0]).its.map(it => +it.start).sort((a, b) => a - b);
  const gaps = cur.slice(1).map((t, k) => (t - cur[k]) / 864e5).sort((a, b) => a - b), gap = gaps.length ? gaps[gaps.length >> 1] : 365;
  const [step, unit] = gap > 300 ? [Math.max(1, Math.round(gap / 365.25)), 'y'] : gap > 25 ? [Math.max(1, Math.round(gap / 30.44)), 'mon'] : [Math.max(1, Math.round(gap)), 'd'];
  const time = `<ProjectTimeSettings timeStep="${step}" timeStepUnit="${unit}" frameRate="1" cumulativeTemporalRange="0"><TemporalRange><start>${qgIso(t0)}</start><end>${qgIso(t1)}</end></TemporalRange></ProjectTimeSettings>`;
  return { text: `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>\n<qgis projectname="${xmlEsc(name)}" version="3.30.0">`
    + `<title>${xmlEsc(name)}</title><projectCrs>${qgSrs(code)}</projectCrs>${root}`
    + `${canvas}<projectlayers>${layers.join('')}</projectlayers>${time}`
    + '<properties><SpatialRefSys><ProjectionsEnabled type="int">1</ProjectionsEnabled></SpatialRefSys></properties>'  // else QGIS ignores projectCrs
    + `<projectMetadata><title>${xmlEsc(name)}</title><abstract>${xmlEsc(`Made with the GrIMP Polar Map; the layers read the products from ${new URL(colls[0].href).host}.\n${[...new Set(cites)].join('\n')}`)}</abstract>`
    + `<creation>${qgIso(Date.now())}</creation></projectMetadata></qgis>\n`, n: layers.length };
}

// Other collections (this hemisphere's presets), read when ticked: their products whose start dates are in the
// time bar's range when it is narrowed, else all of them (picks are for the collection on the map only).
const qgCats = new Map();  // catalog URL -> items, or a Promise of them
async function qgCatalog(href) {
  if (!qgCats.has(href)) qgCats.set(href, (async () => {
    const resp = await fetch(href, { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} reading ${href}`);
    const its = (await parquetReadObjects({ file: await resp.arrayBuffer(), compressors })).map(toItem);
    qgCats.set(href, its); return its;
  })().catch(e => { qgCats.delete(href); throw e; }));
  return qgCats.get(href);
}
const qgNarrowed = () => dates.length && (i0 > 0 || i1 < dates.length - 1);
function qgCollections() {  // the ticked collections, the one on the map first
  return [...document.querySelectorAll('#qgColls input:checked')].map(b => {
    const current = b.value === catalogHref, its = current ? selectionItems() : Array.isArray(qgCats.get(b.value))
      ? qgCats.get(b.value).filter(i => !qgNarrowed() || (+i.start >= dates[i0] && +i.start <= dates[i1])) : null;
    return { name: b.dataset.name, href: b.value, current, its };
  }).sort((a, b) => b.current - a.current);
}

// the panel: collections (the one on the map ticked), what is included, the assets, the format
let qgKeys = '', qgCollsFor = '';
function qgUi() {
  if (!$('qgSec').open || !selected) return;
  const here = catalogHref, list = presets.filter(p => p[2] === hemi && !displayOnlyRe.test(p[1]));  // other groups' data are display only
  if (here && !list.some(p => p[1] === here)) list.unshift([items[0]?.raw?.collection || 'This catalog', here]);
  if (`${hemi} ${here}` !== qgCollsFor) {
    qgCollsFor = `${hemi} ${here}`;
    $('qgColls').replaceChildren(...list.map(([name, href]) => {
      const lab = document.createElement('label'), box = document.createElement('input'), n = document.createElement('span');
      box.type = 'checkbox'; box.value = href; box.dataset.name = name; box.checked = href === here;
      box.onchange = () => { if (box.checked && href !== here) qgCatalog(href).then(qgUi, e => { n.textContent = ` (could not read: ${e.message})`; }); qgUi(); };
      n.className = 'note'; lab.title = `Include ${name} in the QGIS file`; lab.append(box, ' ' + name, n);
      return lab;
    }));
  }
  const colls = qgCollections();
  for (const lab of $('qgColls').children) {  // each ticked collection's count, or that it is being read
    const box = lab.querySelector('input'), cl = colls.find(c => c.href === box.value), n = lab.querySelector('span');
    if (!/could not/.test(n.textContent)) n.textContent = !cl ? '' : cl.its ? ` (${cl.its.length})` : ' (reading...)';
  }
  const keys = [...new Set([selected, ...colls.flatMap(c => (c.its || []).slice(-1))].flatMap(it => Object.keys(it.assets)
    .filter(k => /\.tiff?$/i.test(it.assets[k].href || ''))))];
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
  const ticked = [...document.querySelectorAll('#qgAssets input:checked')].map(i => i.value), cur = colls.find(c => c.current);
  const n = colls.reduce((s, c) => s + (c.its || []).reduce((t, it) => t + ticked.filter(k => it.assets[k]?.href).length, 0), 0);
  $('qgWhat').textContent = (cur ? `${picks.size ? `${cur.its.length} picked product${cur.its.length > 1 ? 's' : ''}` : `All ${cur.its.length} product${cur.its.length > 1 ? 's' : ''} in the time range`}`
    + ` of the collection on the map (tick products in the list at the bottom to choose them)` : 'The collection on the map is not ticked')
    + (colls.length > (cur ? 1 : 0) ? `; the other collections: ${qgNarrowed() ? 'their products in the time bar\'s range' : 'every product'}` : '')
    + `. ${n} layer${n === 1 ? '' : 's'}`
    // measured: QGIS opens each layer's header when it loads the project, ~0.07-0.1 s each (77 layers 5 s, 3,633 layers 343 s)
    + (n > 300 ? `: QGIS connects to every layer when it opens the file, about a tenth of a second each (roughly ${Math.max(1, Math.round(n * 0.095 / 60))} min here); fewer assets, collections or dates open faster.` : '.');
  $('qgSave').disabled = !n || colls.some(c => !c.its) || !!localCatalog;
  $('qgNote').textContent = localCatalog ? 'This catalog is open from this computer, so QGIS cannot read its files over the web.' : '';
}
$('qgSec').addEventListener('toggle', qgUi);
$('qgSave').onclick = () => {
  // the assets ticked: the one on the map first, then by name (not the catalog's order, which a rebuilt catalog can change)
  const shown = $('asset').value, keys = [...document.querySelectorAll('#qgAssets input:checked')].map(i => i.value).sort((a, b) => (b === shown) - (a === shown) || a.localeCompare(b));
  const colls = qgCollections().filter(c => c.its?.length), qlr = $('qgFmt').value === 'qlr';
  const { text, n } = qgisFile(colls, keys, qlr, $('qgTime').checked);
  const stem = `${colls.length > 1 ? `grimp_${colls.length}collections` : colls[0].its[0].raw?.collection || 'grimp'}_${keys.join('-')}_${colls.reduce((s, c) => s + c.its.length, 0)}`;
  saveBlob(new Blob([text], { type: 'application/xml' }), `${stem}.${qlr ? 'qlr' : 'qgs'}`);
  $('qgNote').textContent = `Saved ${stem}.${qlr ? 'qlr' : 'qgs'}: ${n} layer${n > 1 ? 's' : ''}. ${qlr ? 'In QGIS: Layer > Add from Layer Definition File.' : 'Open it in QGIS.'}`;
};
