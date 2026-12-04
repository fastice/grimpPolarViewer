// Cite this product: the data-set citation for the collection on the map (NSIDC's, from its DOI), with the
// file and dates shown. A collection newer than its latest NSIDC version cites that version and says so;
// GrIMP collections not at NSIDC get a credit line and no DOI; other groups' data (BedMachine, MAR, ATL15) their own citations.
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
// Other groups' data shown in display-only collections: their own citations, with links.
const citeOthers = [
  [/bedmachine-greenland/, ['Morlighem, M., et al. IceBridge BedMachine Greenland, Version 7 [Dataset]. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/7U2049INNRMP',
    'Morlighem, M., et al. (2017). BedMachine v3: Complete bed topography and ocean bathymetry mapping of Greenland from multibeam echo sounding combined with mass conservation. Geophysical Research Letters, 44, 11051-11061. https://doi.org/10.1002/2017GL074954']],
  [/bedmachine-antarctica/, ['Morlighem, M. MEaSUREs BedMachine Antarctica, Version 4 [Dataset]. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/POJQI54A45HX',
    'Morlighem, M., et al. (2020). Deep glacial troughs and stabilizing ridges unveiled beneath the margins of the Antarctic ice sheet. Nature Geoscience, 13, 132-137. https://doi.org/10.1038/s41561-019-0510-8']],
  [/mar-smb-ant\//, ['Fettweis, X. MARv3.14.3 ERA5 daily outputs on the 25 km Antarctic grid. University of Li\u00e8ge. http://ftp.climato.be/fettweis/MARv3.14/Antarctica/ (summed by calendar year and interpolated to 5 km for the viewer)',
    'Kittel, C., et al. (2021). Diverging future surface mass balance between the Antarctic ice shelves and grounded ice sheet. The Cryosphere, 15, 1215-1236. https://doi.org/10.5194/tc-15-1215-2021']],
  [/racmo-smb-ant\//, ['van Dalum, C., van de Berg, W. J., van den Broeke, M., and Hofsteenge, M. Monthly RACMO2.4p1 data for Antarctica (11 km) for SMB, SEB and near-surface variables (1960-August 2026) [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.24194681 (summed by calendar year and interpolated to 5 km for the viewer)',
    'van Dalum, C. T., et al. (2025). The surface mass balance and near-surface climate of the Antarctic ice sheet in RACMO2.4p1. The Cryosphere, 19, 4061-4090. https://doi.org/10.5194/tc-19-4061-2025']],
  [/racmo-smb\//, ['Hofsteenge, M., Noël, B., van Dalum, C. T., van de Berg, W. J., and van den Broeke, M. R. Monthly averaged RACMO2.3p2 variables: Greenland [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.19254871 (summed by calendar year and statistically downscaled to 1 km for the viewer, without the bare-ice albedo correction of Noël et al.)',
    'Noël, B., et al. (2019). Rapid ablation zone expansion amplifies north Greenland mass loss. Science Advances, 5, eaaw0123. https://doi.org/10.1126/sciadv.aaw0123']],
  [/mar-smb\//, ['Fettweis, X. MARv3.14 ERA5 monthly outputs on the 1 km ISMIP6 Greenland grid. University of Li\u00e8ge. http://ftp.climato.be/fettweis/MARv3.14/Greenland/ERA5-1km-monthly/ (summed by calendar year for the viewer)',
    'Fettweis, X., et al. (2017). Reconstructions of the 1900-2015 Greenland ice sheet surface mass balance using the regional climate MAR model. The Cryosphere, 11, 1015-1033. https://doi.org/10.5194/tc-11-1015-2017']],
  [/atl15-(gl|aa)-1mo-mass/, ['Smith, B., et al. ATLAS/ICESat-2 L3B Gridded Antarctic and Arctic Land Ice Height Change (ATL15) [Dataset]. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/ATLAS/ATL15.004 (release 006, mass change by B. Smith, University of Washington)',
    'Medley, B., Neumann, T., Zwally, H. J., Smith, B. E., and Stevens, C. M. NASA GSFC Firn Densification Model version 1.2.1 (GSFC-FDMv1.2.1) for the Greenland and Antarctic Ice Sheets [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.17177289 (the firn-air correction; a run extended to July 2026)']],
  [/atl15-/, ['Smith, B., et al. ATLAS/ICESat-2 L3B Gridded Antarctic and Arctic Land Ice Height Change (ATL15) [Dataset]. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/ATLAS/ATL15.004 (the viewer shows release 006, provided by B. Smith, University of Washington)']],
];
const citeSources = [[/\/pig\//, 'Copernicus Sentinel-1 data processed by ESA, archived at the ASF DAAC'], [/nisar/i, 'NISAR data processed by NASA/JPL-Caltech, archived at the ASF DAAC']];

function citation(href = localCatalog ? '' : catalogHref) {  // the collection on the map, or another by its catalog URL
  const m = href.match(/nsidc-(\d{4})\/v0*(\d+)\//), c = m && citeNsidc[m[1]];
  const lines = [];
  const other = citeOthers.find(([re]) => re.test(href));
  if (other) lines.push(...other[1]);
  else if (c) {
    lines.push(`${c[1]}. NASA National Snow and Ice Data Center Distributed Active Archive Center. https://doi.org/10.5067/${c[2]}`);
    if (+m[2] !== c[0]) lines.push(`The viewer shows version ${m[2]}, which NSIDC has not yet archived; version ${c[0]} above is the latest archived version.`);
  } else {
    const src = citeSources.find(([re]) => re.test(href));
    if (!src) return ['No citation is known for this catalog; cite the data set from its provider.'];
    const title = presets.find(p => p[1] === href)?.[0] || $('title').firstChild.textContent;
    lines.push(`Greenland Ice Mapping Project (GrIMP), University of Washington: ${title}. Not yet archived (no DOI). Made from ${src[1]}.`);
  }
  if (selected && href === catalogHref) lines.push(`Shown: ${selected.assets[$('asset').value]?.href.split('/').pop() ?? selected.id} (${itemDates(selected)}).`);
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
