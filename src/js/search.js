// Place search: a box at the top right of the map that finds named places in the current hemisphere and
// zooms to the one picked, marking it. Greenland uses the glacier-name list (official, foreign, new and old
// Greenlandic and alternative names all match, so "Jakobshavn" finds Sermeq Kujalleq); Antarctica the
// SCAR Composite Gazetteer selection in data/antarcticPlaceNames.json (every country's name for a place
// matches). Matching ignores case and accents (æ, ø and å match ae, o and a); exact and prefix matches
// come first, then (Greenland) major glaciers, outlets and local glaciers, or (Antarctica) ice shelves,
// ice streams, glaciers, stations and regions before other features, places named by more countries first.
const searchSets = {
  'EPSG:3413': async () => (await loadGreenlandNames()).map(n => ({
    names: n.slice(4, 9).filter(Boolean), label: n[4], lon: n[0], lat: n[1],
    sub: [n[5] && n[5] !== n[4] ? n[5] : '', n[3] === 'GrIS' ? 'outlet glacier' : 'local glacier or ice cap'].filter(Boolean).join(', '),
    rank: n[9] ? 0 : n[3] === 'GrIS' ? 1 : 2 })).concat(greenlandPlaces),
  'EPSG:3031': async () => {
    return (await loadAntarcticNames()).names.map(([lon, lat, label, type, nGaz, ...others]) => ({ names: [label, ...others], label, lon, lat,
      sub: type.toLowerCase(), rank: (searchMajorTypes.has(type) ? 0 : 10) - nGaz })).concat(antarcticPlaces);
  },
};
// Places the gazetteers lack, picked by hand: research stations, camps, ice-core sites and towns. Ice-core sites are
// at the borehole where a primary source gives it (EastGRIP, GRIP, RECAP, Berkner, Skytrain, Allan Hills: project
// pages, PANGAEA and papers; GISP2, Camp Century, WAIS Divide, Byrd, Siple Dome, Mount Moulton: icecores.org
// inventory); towns, newer Antarctic stations and camps from Wikipedia. Hans Tausen is only given as 82.5 N, 38 W,
// and Little Dome C is the LDC firn-core site, about 1 km from the Beyond EPICA borehole. Towns rank after glaciers, and
// Ilulissat's old name is "Jakobshavn (town)", so "jakobshavn" still finds the glacier first.
const greenlandPlaces = [
  { names: ['Summit Station', 'Summit Camp'], label: 'Summit Station', lon: -38.4596, lat: 72.5789, sub: 'research station', rank: 0 },
  { names: ['EastGRIP', 'EGRIP'], label: 'EastGRIP', lon: -35.9891, lat: 75.6325, sub: 'ice-core site', rank: 0 },
  { names: ['GRIP'], label: 'GRIP', lon: -37.6366, lat: 72.5779, sub: 'ice-core site', rank: 0 },
  { names: ['GISP2'], label: 'GISP2', lon: -38.4667, lat: 72.5833, sub: 'ice-core site', rank: 0 },
  { names: ['NorthGRIP', 'NGRIP'], label: 'NorthGRIP', lon: -42.32, lat: 75.1, sub: 'ice-core site', rank: 0 },
  { names: ['NEEM'], label: 'NEEM', lon: -51.06, lat: 77.45, sub: 'ice-core site', rank: 0 },
  { names: ['Camp Century'], label: 'Camp Century', lon: -61.1333, lat: 77.1667, sub: 'ice-core site', rank: 0 },
  { names: ['Dye-3', 'DYE-3'], label: 'Dye-3', lon: -43.82, lat: 65.18, sub: 'ice-core site', rank: 0 },
  { names: ['Dye-2', 'DYE-2'], label: 'Dye-2', lon: -46.3, lat: 66.483, sub: 'former radar station', rank: 0 },
  { names: ['Camp Raven', 'Raven Camp'], label: 'Camp Raven', lon: -46.3102, lat: 66.4794, sub: 'camp', rank: 0 },
  { names: ['Renland ice core', 'RECAP'], label: 'Renland ice core', lon: -26.7131, lat: 71.3037, sub: 'ice-core site', rank: 0 },
  { names: ['Hans Tausen ice core', 'Hans Tausen Iskappe'], label: 'Hans Tausen ice core', lon: -38.0, lat: 82.5, sub: 'ice-core site', rank: 0 },
  { names: ['Swiss Camp'], label: 'Swiss Camp', lon: -49.3169, lat: 69.5686, sub: 'camp', rank: 0 },
  { names: ['Station Nord', 'Villum Research Station'], label: 'Station Nord', lon: -16.6367, lat: 81.5992, sub: 'research station', rank: 0 },
  { names: ['Danmarkshavn'], label: 'Danmarkshavn', lon: -18.6667, lat: 76.7667, sub: 'weather station', rank: 0 },
  { names: ['Zackenberg Research Station'], label: 'Zackenberg Research Station', lon: -20.5735, lat: 74.4697, sub: 'research station', rank: 0 },
  { names: ['Pituffik Space Base', 'Thule Air Base'], label: 'Pituffik Space Base', lon: -68.7031, lat: 76.5311, sub: 'air base', rank: 0 },
  { names: ['Nuuk', 'Godthåb'], label: 'Nuuk', lon: -51.7361, lat: 64.1767, sub: 'town', rank: 1 },
  { names: ['Ilulissat', 'Jakobshavn (town)'], label: 'Ilulissat', lon: -51.0986, lat: 69.2197, sub: 'town', rank: 1 },
  { names: ['Kangerlussuaq', 'Søndre Strømfjord'], label: 'Kangerlussuaq', lon: -50.6892, lat: 67.0086, sub: 'settlement', rank: 1 },
  { names: ['Qaanaaq', 'Thule'], label: 'Qaanaaq', lon: -69.2306, lat: 77.4667, sub: 'town', rank: 1 },
  { names: ['Upernavik'], label: 'Upernavik', lon: -56.1472, lat: 72.7869, sub: 'town', rank: 1 },
  { names: ['Uummannaq', 'Umanak'], label: 'Uummannaq', lon: -52.1264, lat: 70.6747, sub: 'town', rank: 1 },
  { names: ['Sisimiut', 'Holsteinsborg'], label: 'Sisimiut', lon: -53.6722, lat: 66.9389, sub: 'town', rank: 1 },
  { names: ['Aasiaat', 'Egedesminde'], label: 'Aasiaat', lon: -52.8694, lat: 68.7097, sub: 'town', rank: 1 },
  { names: ['Maniitsoq', 'Sukkertoppen'], label: 'Maniitsoq', lon: -52.9, lat: 65.4167, sub: 'town', rank: 1 },
  { names: ['Paamiut', 'Frederikshåb'], label: 'Paamiut', lon: -49.6667, lat: 61.9944, sub: 'town', rank: 1 },
  { names: ['Qaqortoq', 'Julianehåb'], label: 'Qaqortoq', lon: -46.0403, lat: 60.7222, sub: 'town', rank: 1 },
  { names: ['Narsaq'], label: 'Narsaq', lon: -46.0486, lat: 60.9122, sub: 'town', rank: 1 },
  { names: ['Narsarsuaq'], label: 'Narsarsuaq', lon: -45.4347, lat: 61.1458, sub: 'settlement', rank: 1 },
  { names: ['Nanortalik'], label: 'Nanortalik', lon: -45.2433, lat: 60.1419, sub: 'town', rank: 1 },
  { names: ['Tasiilaq', 'Ammassalik', 'Angmagssalik'], label: 'Tasiilaq', lon: -37.6311, lat: 65.6136, sub: 'town', rank: 1 },
  { names: ['Kulusuk'], label: 'Kulusuk', lon: -37.1833, lat: 65.5753, sub: 'settlement', rank: 1 },
  { names: ['Ittoqqortoormiit', 'Scoresbysund'], label: 'Ittoqqortoormiit', lon: -21.9667, lat: 70.4853, sub: 'town', rank: 1 },
  { names: ['Qasigiannguit', 'Christianshåb'], label: 'Qasigiannguit', lon: -51.1932, lat: 68.8201, sub: 'town', rank: 1 },
  { names: ['Qeqertarsuaq', 'Godhavn'], label: 'Qeqertarsuaq', lon: -53.5333, lat: 69.2472, sub: 'town', rank: 1 },
  { names: ['Kangaatsiaq'], label: 'Kangaatsiaq', lon: -53.4636, lat: 68.3069, sub: 'settlement', rank: 1 },
  { names: ['Kullorsuaq'], label: 'Kullorsuaq', lon: -57.2181, lat: 74.5792, sub: 'settlement', rank: 1 },
  { names: ['Savissivik'], label: 'Savissivik', lon: -65.1139, lat: 76.0194, sub: 'settlement', rank: 1 },
  { names: ['Siorapaluk'], label: 'Siorapaluk', lon: -70.6333, lat: 77.7856, sub: 'settlement', rank: 1 },
  { names: ['Kuummiit', 'Kuummiut'], label: 'Kuummiit', lon: -37.0083, lat: 65.8653, sub: 'settlement', rank: 1 },
  { names: ['Tasiusaq (Upernavik)', 'Tasiusaq'], label: 'Tasiusaq (Upernavik)', lon: -56.0556, lat: 73.3689, sub: 'settlement', rank: 1 },
  { names: ['Tasiusaq (Nanortalik)', 'Tasiusaq'], label: 'Tasiusaq (Nanortalik)', lon: -44.8197, lat: 60.1931, sub: 'settlement', rank: 1 },
];
const antarcticPlaces = [
  { names: ['Princess Elisabeth Station'], label: 'Princess Elisabeth Station', lon: 23.3471, lat: -71.9499, sub: 'station', rank: 0 },
  { names: ['Jang Bogo Station'], label: 'Jang Bogo Station', lon: 164.2378, lat: -74.6272, sub: 'station', rank: 0 },
  { names: ['Bharati Station'], label: 'Bharati Station', lon: 76.1874, lat: -69.408, sub: 'station', rank: 0 },
  { names: ['Taishan Station'], label: 'Taishan Station', lon: 76.9742, lat: -73.8639, sub: 'station', rank: 0 },
  { names: ['Qinling Station'], label: 'Qinling Station', lon: 163.7153, lat: -74.9344, sub: 'station', rank: 0 },
  { names: ['WAIS Divide', 'WDC06A'], label: 'WAIS Divide', lon: -112.085, lat: -79.467, sub: 'ice-core site', rank: 0 },
  { names: ['Byrd ice core', 'Byrd Station'], label: 'Byrd ice core', lon: -119.5167, lat: -80.0167, sub: 'ice-core site (1968)', rank: 0 },
  { names: ['Siple Dome ice core'], label: 'Siple Dome ice core', lon: -148.812, lat: -81.6588, sub: 'ice-core site', rank: 0 },
  { names: ['Siple Station'], label: 'Siple Station', lon: -84.25, lat: -75.9167, sub: 'former station, ice-core site', rank: 0 },
  { names: ['EPICA Dome C', 'EDC'], label: 'EPICA Dome C', lon: 123.35, lat: -75.1, sub: 'ice-core site', rank: 0 },
  { names: ['EPICA DML', 'EDML'], label: 'EPICA DML', lon: 0.0684, lat: -75.0025, sub: 'ice-core site (Kohnen)', rank: 0 },
  { names: ['Taylor Dome ice core'], label: 'Taylor Dome ice core', lon: 158.7239, lat: -77.7964, sub: 'ice-core site', rank: 0 },
  { names: ['TALDICE', 'Talos Dome ice core'], label: 'TALDICE', lon: 159.1833, lat: -72.8167, sub: 'ice-core site', rank: 0 },
  { names: ['Law Dome DSS', 'Dome Summit South', 'DSS'], label: 'Law Dome DSS', lon: 112.807, lat: -66.77, sub: 'ice-core site', rank: 0 },
  { names: ['Berkner Island ice core', 'Thyssenhöhe'], label: 'Berkner Island ice core', lon: -45.6783, lat: -79.5483, sub: 'ice-core site', rank: 0 },
  { names: ['Roosevelt Island ice core', 'RICE'], label: 'Roosevelt Island ice core', lon: -161.706, lat: -79.364, sub: 'ice-core site', rank: 0 },
  { names: ['James Ross Island ice core', 'Mount Haddington'], label: 'James Ross Island ice core', lon: -57.685, lat: -64.2017, sub: 'ice-core site', rank: 0 },
  { names: ['Gomez ice core'], label: 'Gomez ice core', lon: -70.36, lat: -73.59, sub: 'ice-core site', rank: 0 },
  { names: ['Ferrigno ice core'], label: 'Ferrigno ice core', lon: -86.9, lat: -74.57, sub: 'ice-core site', rank: 0 },
  { names: ['Skytrain ice core', 'WACSWAIN'], label: 'Skytrain ice core', lon: -78.545, lat: -79.7417, sub: 'ice-core site', rank: 0 },
  { names: ['Fletcher Promontory ice core'], label: 'Fletcher Promontory ice core', lon: -82.605, lat: -77.9017, sub: 'ice-core site', rank: 0 },
  { names: ['Hercules Dome ice core'], label: 'Hercules Dome ice core', lon: -102.9, lat: -85.8, sub: 'planned ice-core site', rank: 0 },
  { names: ['Allan Hills ice core', 'ALHIC'], label: 'Allan Hills ice core', lon: 159.3551, lat: -76.7329, sub: 'blue-ice drilling site', rank: 0 },
  { names: ['Little Dome C', 'Beyond EPICA', 'BELDC'], label: 'Little Dome C', lon: 122.4135, lat: -75.2932, sub: 'ice-core site', rank: 0 },
  { names: ['Mount Moulton blue ice'], label: 'Mount Moulton blue ice', lon: -134.7, lat: -76.0667, sub: 'blue-ice site', rank: 0 },
  { names: ['SPICEcore', 'South Pole ice core'], label: 'SPICEcore', lon: -98.1596, lat: -89.9889, sub: 'ice-core site', rank: 0 },
  { names: ['Union Glacier Camp'], label: 'Union Glacier Camp', lon: -83.2617, lat: -79.768, sub: 'camp', rank: 0 },
  { names: ['Plateau Station'], label: 'Plateau Station', lon: 40.5, lat: -79.25, sub: 'former station', rank: 0 },
];
const searchMajorTypes = new Set(['Ice shelf', 'Ice stream', 'Glacier', 'Station', 'Land', 'Coast', 'Sea', 'Ice sheet', 'Dome', 'Ice rise']);
const searchCache = new Map(), searchMax = 8;
const searchFold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/[øœ]/g, 'o').replace(/ß/g, 'ss');
const searchSource = new ol.source.Vector();
map.addLayer(new ol.layer.Vector({ source: searchSource, zIndex: 8, style: f => new ol.style.Style({
  image: new ol.style.Circle({ radius: 6.75, stroke: new ol.style.Stroke({ color: '#ff3ea5', width: 2.25 }), fill: new ol.style.Fill({ color: 'rgba(255, 62, 165, 0.15)' }) }),
  text: new ol.style.Text({ text: f.get('label'), font: '600 13px system-ui, sans-serif', textAlign: 'left', offsetX: 11,
    fill: new ol.style.Fill({ color: '#fff' }), stroke: new ol.style.Stroke({ color: 'rgba(0, 0, 0, 0.85)', width: 3 }) }),
}) }));
let searchHits = [], searchSel = -1, searchToken = 0;

// Coordinates typed in the box: "lat, lon" in degrees (a minus, or S and W, for south and west), or the map's "x, y"
// in km (in m when either is over 10000). Read as lat, lon when marked N/S/E/W, or when they fit and the latitude is
// in the view's hemisphere; else as x, y
function searchCoords(q) {
  const m = q.trim().match(/^(-?\d+(?:\.\d*)?)\s*°?\s*([NSns])?\s*[,;\s]\s*(-?\d+(?:\.\d*)?)\s*°?\s*([EWew])?$/);
  if (!m) return null;
  let a = +m[1], b = +m[3];
  if (/s/i.test(m[2] || '')) a = -Math.abs(a);
  if (/w/i.test(m[4] || '')) b = -Math.abs(b);
  if (Math.abs(a) <= 90 && Math.abs(b) <= 180 && (m[2] || m[4] || (hemi === 'N') === (a > 0))) {
    return { label: `${Math.abs(a)}°${a < 0 ? 'S' : 'N'}, ${Math.abs(b)}°${b < 0 ? 'W' : 'E'}`, sub: 'latitude, longitude', lat: a, lon: b };
  }
  const f = Math.max(Math.abs(a), Math.abs(b)) > 1e4 ? 1 : 1000, [lon, lat] = ol.proj.toLonLat([a * f, b * f], viewCode);
  return { label: `x ${a}, y ${b} ${f === 1 ? 'm' : 'km'}`, sub: 'map x, y', lat, lon };
}

async function searchPlaces(q) {
  const xy = searchCoords(q);
  if (xy) return [xy];
  const set = searchSets[viewCode];
  if (!set) return null;
  if (!searchCache.has(viewCode)) searchCache.set(viewCode, set().then(list => list.map(p => ({ ...p, folded: p.names.map(searchFold) })),
    e => { searchCache.delete(viewCode); throw e; }));
  const list = await searchCache.get(viewCode), f = searchFold(q.trim());
  if (!f) return [];
  const scored = [];
  for (const p of list) {
    let best = 9;
    for (const n of p.folded) {
      const s = n === f ? 0 : n.startsWith(f) ? 1 : n.split(/[\s-]+/).some(w => w.startsWith(f)) ? 2 : n.includes(f) ? 3 : 9;
      if (s < best) best = s;
    }
    if (best < 9) scored.push([best, p]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].rank - b[1].rank || a[1].label.localeCompare(b[1].label)).slice(0, searchMax).map(s => s[1]);
}

function showSearchHits() {
  const ul = $('searchResults');
  ul.replaceChildren(...searchHits.map((p, i) => {
    const li = document.createElement('li');
    li.className = i === searchSel ? 'sel' : '';
    li.innerHTML = `<b>${esc(p.label)}</b>${p.sub ? ` <span class="note">${esc(p.sub)}</span>` : ''}`;
    li.onmousedown = e => { e.preventDefault(); goToPlace(p); };
    return li;
  }));
  ul.hidden = !searchHits.length && !ul.dataset.note;
  if (!searchHits.length && ul.dataset.note) { const li = document.createElement('li'); li.className = 'note'; li.textContent = ul.dataset.note; ul.append(li); }
}

async function runSearch() {
  const q = $('searchBox').value, token = ++searchToken, ul = $('searchResults');
  let hits;
  try { hits = await searchPlaces(q); } catch (e) { hits = []; ul.dataset.note = `Could not read the place names (${e.message})`; }
  if (token !== searchToken) return;
  if (hits === null) { hits = []; ul.dataset.note = 'No place names for this region yet'; }
  else if (hits.length || !q.trim()) delete ul.dataset.note;
  else if (!ul.dataset.note?.startsWith('Could not')) ul.dataset.note = 'No match';
  searchHits = hits; searchSel = hits.length ? 0 : -1;
  showSearchHits();
}

// The box collapses to a Search button (closed at start, after a pick, and on Escape); the marker stays.
function setSearchOpen(open) {
  $('search').classList.toggle('collapsed', !open);
  $('searchOpen').setAttribute('aria-expanded', String(open));
  $('searchOpen').title = open ? 'Close the search box' : 'Search places, or go to coordinates (lat, lon or x, y km)';
  if (open) $('searchBox').focus();
}
$('searchOpen').onclick = () => setSearchOpen($('search').classList.contains('collapsed'));

function goToPlace(p) {
  const c = ol.proj.fromLonLat([p.lon, p.lat], viewCode), view = map.getView();
  searchSource.clear();
  searchSource.addFeature(new ol.Feature({ geometry: new ol.geom.Point(c), label: p.label }));
  view.animate({ center: c, resolution: Math.min(view.getResolution(), 400), duration: 400 });
  $('searchBox').value = p.label; $('searchClear').hidden = false;
  searchHits = []; delete $('searchResults').dataset.note; showSearchHits();
  $('searchBox').blur();
  setSearchOpen(false);
}

// Go to: fit the view to the chosen glacier or region (in the map's projection), then reset the menu.
$('goTo').onchange = () => {
  const p = goToPlaces[hemi]?.[+$('goTo').value];
  $('goTo').value = '';
  if (!p) return;
  const c = ol.proj.fromLonLat([p[1], p[2]], viewCode), h = p[3] * 1000;
  map.getView().fit([c[0] - h, c[1] - h, c[0] + h, c[1] + h], { duration: 400 });
};

$('searchBox').oninput = () => { $('searchClear').hidden = !$('searchBox').value; runSearch(); };
$('searchBox').onfocus = () => { if ($('searchBox').value) runSearch(); };
$('searchBox').onblur = () => { searchHits = []; delete $('searchResults').dataset.note; showSearchHits(); };
$('searchBox').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (searchHits.length) { searchSel = (searchSel + (e.key === 'ArrowDown' ? 1 : searchHits.length - 1)) % searchHits.length; showSearchHits(); }
  } else if (e.key === 'Enter') {
    if (searchHits[searchSel]) goToPlace(searchHits[searchSel]);
  } else if (e.key === 'Escape') { $('searchBox').blur(); setSearchOpen(false); $('searchOpen').focus(); }
};
$('searchClear').onclick = () => { $('searchBox').value = ''; $('searchClear').hidden = true; searchSource.clear(); runSearch(); };
map.on('change:view', () => { searchSource.clear(); $('searchBox').value = ''; $('searchClear').hidden = true; });
