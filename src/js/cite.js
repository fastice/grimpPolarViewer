// Cite this product: the data-set citation for the collection on the map (NSIDC's, from its DOI), with the
// file and dates shown. A collection newer than its latest NSIDC version cites that version and says so;
// collections not at NSIDC get a credit line and no DOI.
const citeNsidc = {
  '0723': [4, 'Joughin, I. (2021). MEaSUREs Greenland Image Mosaics from Sentinel-1A and -1B, Version 4 [Dataset]', 'WXQ366CP8YDE'],
  '0725': [5, 'Joughin, I. (2023). MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics from SAR and Landsat, Version 5 [Dataset]', 'USBL3Z8KF9C3'],
  '0727': [5, 'Joughin, I. (2023). MEaSUREs Greenland Quarterly Ice Sheet Velocity Mosaics from SAR and Landsat, Version 5 [Dataset]', 'V5KW64S63OSN'],
  '0731': [5, 'Joughin, I. (2023). MEaSUREs Greenland Monthly Ice Sheet Velocity Mosaics from SAR and Landsat, Version 5 [Dataset]', 'EGKZX6FXXM4P'],
  '0766': [2, 'Joughin, I. (2022). MEaSUREs Greenland 6 and 12 day Ice Sheet Velocity Mosaics from SAR, Version 2 [Dataset]', '1AMEDB6VJ1NZ'],
  '0481': [4, 'Joughin, I., Howat, I., Smith, B., & Scambos, T. (2021). MEaSUREs Greenland Ice Velocity: Selected Glacier Site Velocity Maps from InSAR, Version 4 [Dataset]', 'GQZQY2M5507Z'],
  '0715': [2, 'Howat, I., Negrete, A., & Smith, B. (2022). MEaSUREs Greenland Ice Mapping Project (GrIMP) Digital Elevation Model from GeoEye and WorldView Imagery, Version 2 [Dataset]', 'BHS4S5GAMFVY'],
  '0714': [1, 'Howat, I. (2017). MEaSUREs Greenland Ice Mapping Project (GIMP) Land Ice and Ocean Classification Mask, Version 1 [Dataset]', 'B8X58MQBFUPA'],
};
const citeSources = [[/\/pig\//, 'Copernicus Sentinel-1 data processed by ESA, archived at the ASF DAAC'], [/nisar/i, 'NISAR data processed by NASA/JPL-Caltech, archived at the ASF DAAC']];

function citation(href = localCatalog ? '' : $('href').value) {  // the collection on the map, or another by its catalog URL
  const m = href.match(/nsidc-(\d{4})\/v0*(\d+)\//), c = m && citeNsidc[m[1]];
  const lines = [];
  if (c) {
    lines.push(`${c[1]}. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/${c[2]}`);
    if (+m[2] !== c[0]) lines.push(`The viewer shows version ${m[2]}, which NSIDC has not yet archived; version ${c[0]} above is the latest archived version.`);
  } else {
    const src = citeSources.find(([re]) => re.test(href));
    if (!src) return ['No citation is known for this catalog; cite the data set from its provider.'];
    const title = presets.find(p => p[1] === href)?.[0] || $('title').firstChild.textContent;
    lines.push(`Greenland Ice Mapping Project (GrIMP), University of Washington: ${title}. Not yet archived (no DOI). Made from ${src[1]}.`);
  }
  if (selected && href === $('href').value) lines.push(`Shown: ${selected.assets[$('asset').value]?.href.split('/').pop() ?? selected.id} (${itemDates(selected)}).`);
  return lines;
}
$('cite').onclick = () => {
  const box = $('citeBox');
  if (!box.hidden) { box.hidden = true; return; }
  $('citeText').replaceChildren(...citation().map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
  $('citeNote').textContent = '';
  box.hidden = false;
};
$('citeCopy').onclick = async () => {
  let ok = false;
  try { await navigator.clipboard.writeText([...$('citeText').children].map(p => p.textContent).join('\n')); ok = true; } catch (e) { /* not allowed here */ }
  $('citeNote').textContent = ok ? 'Copied.' : 'Select the text to copy it.';
};
$('citeClose').onclick = () => { $('citeBox').hidden = true; };
