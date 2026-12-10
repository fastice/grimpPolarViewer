function applyClip() {
  const p = +$('clip').value;
  $('clipv').textContent = `${p}%`;
  if (rgbMode || classMode || !sample || !sample.length) return;
  if (startStretch) { setStretch(...startStretch); startStretch = null; return; }  // a shared link's range wins once
  const at = q => sample[Math.min(sample.length - 1, Math.max(0, Math.round(q * (sample.length - 1))))];
  const lo = toDisp(at(p / 100)), hi = toDisp(at(1 - p / 100));
  if (logScale && $('asset').value === 'vv' && !clipMoved) setStretch(...browseRange);
  else if (logScale) setStretch(Math.max(lo, hi / 1e4), hi);
  else if (stretchMode === 'zero') setStretch(0, hi);
  else if (stretchMode === 'symmetric') {
    // Same limit both sides: the larger of the two tails, so neither end clips more than p%.
    const L = Math.max(Math.abs(lo), Math.abs(hi));
    setStretch(-L, L);
  } else setStretch(lo, hi);
}

// Hover tooltips for the controls. A checkbox's tooltip also goes on its label, so hovering the text shows it.
const tips = {
  hemN: 'Greenland and other Arctic collections (polar stereographic EPSG:3413)',
  hemS: 'Antarctic collections (polar stereographic EPSG:3031)',
  msDist: 'Measure a distance: click points along a line, double-click to finish; gives the true length on the ellipsoid and the map length',
  msArea: 'Measure an area: click the corners, double-click to finish; gives the true area on the ellipsoid and the map area',
  dgPoint: 'Digitize points: click to add each one; click again (Stop) when done',
  dgLine: 'Digitize lines: click points along each line, double-click to finish it (or drag, with Freehand or Shift held); click Stop when done',
  dgPoly: 'Digitize polygons: click the corners, double-click to finish each one (or drag around it, with Freehand or Shift held); click Stop when done',
  dgRect: 'Digitize rectangles: click one corner, then the opposite one; click Stop when done',
  dgCircle: 'Digitize circles: click the center, then a point on the edge (saved as 64-sided polygons); click Stop when done. Drag a circle\'s edge to resize it, or its center to move it',
  dgFree: 'Draw lines and polygons by dragging the mouse (or a finger) instead of clicking points',
  dgSave: 'Save the shapes as a GeoPackage (.gpkg) in the map projection: drawn shapes in layers points, lines and polygons, opened ones in the layers they came from with all their fields; each with its name (type over a name in the list to change it) and its true length or area. Opens in QGIS, ArcGIS or GDAL',
  dgOpen: 'Open a GeoPackage (.gpkg) from QGIS, ArcGIS or this viewer: its points, lines and polygons are added to the list to edit, with all their fields, and saved again in layers of the same names. Up to 50 MB, 5,000 shapes and 250,000 points',
  dgName: 'Name of the saved GeoPackage (.gpkg is added); left empty, it is grimpShapes_EPSG<code>_<date>',
  srKind: 'Effective: the overall rate of deformation; along flow: stretching (+) or compression (-) in the flow direction; shear: across the flow; divergence: thinning (+) or thickening (-) by flow',
  srLen: 'Velocity differences are taken across this length (centered), so it also smooths: longer is less noisy but blurs narrow shear margins',
  srMax: 'Top of the color range in 1/yr (signed rates use the same value below 0); blank for automatic (98% of the values in view)',
  srCompute: 'Compute the strain rate from vx and vy for the map view (at the map\'s pixel size, no finer than the data); it is computed again as you move the map',
  figDraw: 'Draw the box to save as a figure: click one corner, then the opposite corner',
  figSize: 'Pixels of the figure: a multiple of the box\'s size on screen, one per pixel of the data (its finest level), or a width in inches at the dpi below. Everything shown is drawn again at that size, with sharp lines and labels',
  figDpi: 'Dots per inch stored in the image, so it comes in at its print size in Word, PowerPoint or LaTeX (it does not change the pixels unless the size is a width in inches)',
  figFormat: 'PNG (lossless, the default), JPEG (smaller, slightly blurred edges) or TIFF (lossless, Deflate-compressed RGB, for journals that ask for it; it is also a GeoTIFF, so it opens in place in QGIS or ArcGIS — turn the labels off for a clean map layer). Each stores its dpi and the link that rebuilds the figure',
  figLabels: 'Draw a color bar (top right), the dates (bottom left) and a scale bar (bottom right) on the figure',
  figSave: 'Save the figure in the chosen format (it stores its dpi and the link that reopens the viewer with this view and box to make it again)',
  figJson: 'Save the figure\'s sidecar: a .json with the box, size, product, colors and the link that rebuilds it',
  figAgain: 'Save the same image again (if the browser did not keep it)',
  dgCrs: 'Coordinates of the saved GeoPackage: the map\'s polar stereographic grid in meters (as the GrIMP GeoTIFFs), or longitude and latitude in degrees (EPSG:4326)',
  dgClear: 'Remove all the digitized shapes (to edit one instead: drag a point to move it, drag a side to add a point, double-click or Alt-click a point to delete it; drag inside a shape, or Ctrl-drag any shape, to move it)',
  msClear: 'Remove the measurements from the map (to edit one instead: drag a point to move it, drag a side to add a point, double-click or Alt-click a point to delete it)',
  goTo: 'Zoom to a well-known glacier or region of this hemisphere',
  preset: 'Collections for the selected hemisphere; pick one to open its catalog',
  href: 'URL of any public stac-geoparquet catalog (.parquet); press Enter or Load',
  load: 'Open the catalog URL',
  share: 'Copy a link that reopens this view: collection, product, asset, map position, time range, colors, layers, background and points',
  animShare: 'Copy a link that reopens this view with the same animation area and settings, ready to load the frames',
  shareQr: 'Show the Share this view link as a QR code',
  shareDg: 'Put the Digitize shapes (and which are plotted over time) in Share this view links; untick to leave them out',
  tsAreaMin: 'A shape\'s mean is plotted only on dates whose valid pixels cover at least this share of it (0: every date with any data inside)',
  shareEmbed: 'Copy HTML for an iframe that shows this view, map only, in a web page or slide',
  animShareQr: 'Show the Share this animation link as a QR code',
  asset: 'Which file of the item to show (e.g. vv speed, vx/vy components, browse image)',
  opacity: 'Transparency over the basemap of the product shown, and of its anomaly or stack, animation frames, swipe and strain rates',
  baseOn: 'NASA GIBS Blue Marble basemap',
  bgColl: 'Show an image (backscatter) product in gray under the main layer; kept for this hemisphere until you change it',
  bgItem: 'Which image of the background collection to show',
  coastOn: 'Coastline overlay: NASA GIBS, except in Antarctica, where it is the NSIDC-0709 v2 grounding line from UC Irvine (UCI AIV; white) and the ice front and coast of the September 2026 GrIMP ice mask (cyan), with ice shelf names as you zoom in',
  footOn: 'Outlines of the items in the time range; click one to show it',
  arrowsOn: 'Flow direction of the shown velocity product (its vx and vy), averaged over each arrow\'s cell; longer arrows are faster (log scale up to the fastest 5% in view); none below 5 m/yr',
  olAdd: 'Draw your own GeoJSON, KML or GPX outlines on the map (they stay in this browser tab, nothing is uploaded)',
  mbDrawBtn: 'Draw a flux gate across a glacier: click points (it may bend), double-click to end; + part in the table adds another line to the gate. To edit a gate: drag a point to move it, drag a side to add a point, double-click or Alt-click a point to delete it',
  mbShow: 'Show the mass budget of the ticked areas over time, in a plot you can move and resize',
  mbPickBtn: 'Click basins on the map to list their totals and plot them over the years (click a picked basin again to remove it)',
  boundsOn: 'Glacier drainage basins from UC Irvine: the 199 glacier basins of NSIDC-0709 v2 (UCI AIV) in Antarctica, Mouginot and Rignot (2019, UCI) glacier basins in Greenland; point at a basin for its area in km2: the true area on the ground, corrected for the polar stereographic map\'s scale distortion',
  regionsOn: 'Regional basins: the 18 IMBIE basins (NSIDC-0709 v2, UCI AIV) in Antarctica, the seven Mouginot and Rignot (2019) regions in Greenland; point at one for its area in km2 (true area)',
  particlesOn: 'Streaks drifting with the flow of the shown velocity product (its vx and vy); faster ice moves faster and leaves longer trails. Paused while the map moves',
  contourOn: 'Lines of equal speed (isotachs) of the shown product\'s speed (vv), at the levels typed below, read at the map\'s resolution and lightly smoothed',
  particleSave: 'Save 10 s of the moving particles over a still of the map as shown, as an MP4 at screen resolution that loops seamlessly when played on repeat. Moving the map stops it',
  contourLevels: 'Speeds to contour, m/yr, separated by commas (at most 12), or "every N" for every N m/yr',
  pfBedOn: 'Plot the BedMachine bed elevation (Greenland v7 or Antarctica v4.1) along the line in slate, on the same right axis as the surface elevation; display only, so it is left out of the CSV',
  pfElevOn: 'Plot the GrIMP DEM surface elevation (NSIDC-0715 v2, 30 m, above the WGS84 ellipsoid) along the line in brown, on its own axis at the right; saved in the CSV and PNG too',
  maskSel: 'Show the product only where the GIMP land ice / ocean mask (NSIDC-0714, 15 m) is ice, land or water, using the mask year (2000, 2015 or 2020) nearest the product\'s dates. Also applies to the swipe, animations and anomalies; downloads are not masked',
  demContourOn: 'Elevation contours of the GrIMP DEM (NSIDC-0715 v2, 30 m, 2008-2020 imagery) over whatever is shown, in Greenland (polar stereographic) views; lightly smoothed at the map\'s resolution',
  demContourLevels: 'Elevations to contour, m: "every N" for every N m (at most 60 lines in view), or values separated by commas (at most 12)',
  pfAt: 'Type a flow-line point instead of clicking one: lat, lon in degrees (69.17, -49.5 or 69.17N 49.5W), or x, y in km in the map projection (-180, -2273 km); Enter or Trace',
  pfYrOn: 'Dots along the flow line where ice at the point was (upstream, -) or will be (downstream, +) after each interval, for steady flow at the speeds of the mosaic the line was traced on',
  pfYrStep: 'Years between travel-time marks',
  fpShow: 'Plot where the glacier fronts or dated grounding lines shown on the map cross the line, against date (their year sliders pick the years); the profile plot marks the same crossings along its top',
  fpPng: 'Save the front-position plot as a PNG (these lines are not GrIMP data, so there is no CSV)',
  tsXMode: 'Plot against date, or fold the series onto the months of the year with one line per year (colored by year) to compare seasonal cycles',
  glOn: 'Dated InSAR grounding lines of the Amundsen Sea glaciers from UC Irvine (UCI AIV), 1992-2025 (NSIDC-0498 v2.1), colored by year; point at one for its date. Antarctica only',
  frontsOn: 'Winter ice-front positions of Greenland outlet glaciers, 1972-73 to 2020-21 (NSIDC-0642 v2), colored by year; point at a front for its date',
  namesOn: 'Glacier and place names: Greenland from Bjørk et al. 2015, Antarctica from the SCAR Composite Gazetteer. Zoomed out only the major ones, more as you zoom in',
  cmap: 'Color map for single-band images',
  clip: 'Percent of pixels saturated at each end of the color range (only the top for speeds on a linear scale; symmetric for vx/vy)',
  logScale: 'Spread the colors evenly in log(speed), so slow ice and fast glaciers both show; speed opens this way, in the browse colors over 1 to 3000 m/yr like the GrIMP browse images; each image starts at 1 to 3000 (move Clip to fit the range to the image shown)',
  smin: 'Lowest value of the color range (type to override the clip)',
  smax: 'Highest value of the color range (type to override the clip)',
  saOn: 'Show the displayed date minus the per-pixel mean of all dates in its time series, or minus one date (Minus)',
  saRef: 'What the anomaly subtracts: the per-pixel mean of the dates in the time range, or one of those dates (a two-date difference)',
  swOn: 'Split the map: the chosen date left of a line you can drag, the displayed date right of it, with the same colors',
  swRef: 'Date shown left of the swipe line',
  swHandle: 'Drag (or use the arrow keys) to move the swipe line',
  stOn: 'Show the per-pixel mean (stack) of all dates in the time range, with the normal color controls',
  saRes: 'Grid spacing for the anomaly; draw a crop box to get finer levels',
  saRange: 'Color range of the anomaly, ± this value; blank or Auto uses a 1% clip',
  saAuto: 'Go back to the automatic range (1% clip over all dates)',
  saPrev: 'Show the anomaly for the previous date in the series',
  saNext: 'Show the anomaly for the next date in the series',
  animStep: 'Skip dates so frames are at least this many days apart (blank: every date); fewer frames allow finer resolution',
  animDrawBox: 'Draw the area (shared with the anomaly and stack): click one corner on the map, then the opposite corner',
  animWhole: 'Use the whole image instead of the box',
  saDrawBox: 'Draw the area (shared with the animation): click one corner on the map, then the opposite corner',
  saWhole: 'Use the whole image instead of the box',
  animRes: 'Grid spacing of the frames; finer levels need a smaller box',
  animAnom: 'Animate each date minus the per-pixel mean of all frames',
  animRange: 'Anomaly color range, ± this value; changing it recolors the loaded frames',
  animRangeAuto: 'Go back to the automatic anomaly range (current clip %)',
  animBar: 'Draw a color bar into each frame (also in the saved movie)',
  animFps: 'Playback speed, and the frame rate of the saved movie',
  animLoop: 'Start again from the first frame after the last',
  animBuild: 'Read every date in the series and draw the frames',
  animPlay: 'Play or pause the animation',
  animClose: 'Remove the animation and show the normal image again',
  animPos: 'Drag to show a single frame',
  animExport: 'Save the loaded frames as an H.264 MP4 (plays in QuickTime, Windows Media Player, browsers, PowerPoint)',
  assetsAll: 'Tick or untick every asset',
  cropOn: 'Download a cropped area instead of whole files',
  drawBox: 'Draw the crop box: click one corner on the map, then the opposite corner',
  clearBox: 'Remove the box',
  cropRes: 'Grid spacing of the cropped files; levels over 64 million pixels are disabled',
  dlImage: 'Save the ticked assets of the displayed item',
  dlSel: 'Save a download file for the picked items (or every item in the time range), with the crop box if Crop is ticked; run grimpdownload on it',
  pickAllSites: 'Pick every site in the time range for download',
  pickAll: 'Pick every item in the time range for download',
  clearPicks: 'Unpick all items',
  th0: 'Start of the time range: drag, or use the arrow keys',
  th1: 'End of the time range: drag, or use the arrow keys',
  treset: 'Show the full time range',
  tNewer: 'Show the next date (up the bar); the arrow keys step too while a button has the focus',
  tOlder: 'Show the previous date (down the bar); the arrow keys step too while a button has the focus',
  tsShow: 'Hide or show the time-series plot',
  pfDraw: 'Click two points on the map (A, then B) to plot the shown product along the line; each product you show next adds its curve; drag A or B afterwards to move the line. Up to 3 lines, each in its own panel',
  pfFlow: 'Click a point on a glacier: the line follows the ice flow up and down stream from it (traced on the newest annual velocity mosaic, or else the loaded catalog\'s longest-period velocity product)',
  pfAccept: 'Read the products along the flow line as it is now (Adjust point lets you drag the point again)',
  pfLo: 'Length of the flow line upstream of the point (km); the plot is read again when you let go',
  pfHi: 'Length of the flow line downstream of the point (km); the plot is read again when you let go',
  pfShow: 'Hide or show the profile plot',
  frontsLo: 'First winter of glacier fronts drawn', frontsHi: 'Last winter of glacier fronts drawn',
  glLo: 'First year of dated grounding lines drawn', glHi: 'Last year of dated grounding lines drawn',
  frontsBand: 'Drag to shift the winters drawn, keeping how many', glBand: 'Drag to shift the years drawn, keeping how many',
  pfClear: 'Remove every line and the plot',
  tsSvg: 'Save the plot as SVG (vector, for Illustrator or Inkscape), at the size set under Plot style',
  pfSvg: 'Save the plot as SVG (vector, for Illustrator or Inkscape), at the size set under Plot style',
  psTsW: 'Width of the saved time-series plot (empty: its width on screen)',
  psTsH: 'Height of the saved time-series plot (empty: its height on screen)',
  psPfW: 'Width of the saved profile plot (empty: its width on screen)',
  psPfH: 'Height of the saved profile plot (empty: its height on screen)',
  psUnit: 'Units of the width and height',
  psDpi: 'Resolution of saved PNGs (stored in the file, so it comes in at its print size)',
  psFont: 'Font of the plots\' text',
  psPt: 'Size of the plots\' text in points (9 pt is the screen default)',
  psLw: 'Multiplies the widths of the plotted lines and the sizes of the markers',
  psBg: 'The screen\'s colors, black on white, or black on a transparent background in saved plots',
  psTsGrid: 'Grid lines at the axis ticks of the time-series plot',
  psTsLegend: 'Include the legend in the saved time-series plot (it always shows on screen, where it hides and removes points)',
  psTsAlign: 'Time-series title at the left or centered over the plot',
  psPfGrid: 'Grid lines at the axis ticks of the profile plot',
  psPfLegend: 'Include the legend in the saved profile plot (it always shows on screen, where it hides and removes curves)',
  psPfAlign: 'Profile title at the left or centered over the plot',
  psPfDates: 'Dates in the profile legend: start to end, the mid-date, or the time bar\'s label (2026-06 for a month, 2026-JJA for a quarter, 2026-annual for a year, else the mid-date)',
  psTsTitle: 'Title of the time-series plot (empty: the automatic one)',
  psTsX: 'x axis label of the time-series plot (empty: Date, or Month)',
  psTsY: 'y axis label of the time-series plot (empty: the asset and its unit)',
  psPfTitle: 'Title of the profile plot (empty: the automatic one)',
  psPfX: 'x axis label of the profile plot (empty: the distance along the line)',
  psPfY: 'y axis label of the profile plot (empty: the asset and its unit)',
  psReset: 'Back to the default plot style',
  pfYSame: 'Plot every line on the same y range (untick to fit each panel to its own curves; the y slider then sets the active line\'s)',
  pfIts: 'Also plot ITS_LIVE image pairs whose time span includes the shown product\'s central date, sampled every 120 m, in grey; for an annual product, the ITS_LIVE annual mosaic of that calendar year instead (dashed)',
  pfItsDt: 'Only ITS_LIVE pairs whose images are at most this many days apart (not used for annual products)',
  pfSerOn: 'Also plot the products of the same length at whole steps before and after the shown one (at most 8 at once); turning it on, or changing the step, starts the series again from the shown product',
  pfSerDt: 'Step between the dates of the series',
  pfSerEarlier: 'Add the next earlier date (once 8 are plotted, the latest is dropped)',
  pfSerLater: 'Add the next later date (once 8 are plotted, the earliest is dropped)',
  pfSerLo: 'Earliest date of the series: drag to add or drop dates',
  pfSerHi: 'Latest date of the series: drag to add or drop dates',
  pfSerBand: 'Drag to slide the series through time, keeping its number of dates',
  pfCsv: 'Save the GrIMP curves shown as CSV, one row per sample along the line; curves hidden in the legend are left out (ITS_LIVE is shown for comparison only and is not saved)',
  pfXLo: 'Left end of the plot x axis: drag right to zoom in',
  pfXHi: 'Right end of the plot x axis: drag left to zoom in',
  pfXBand: 'Drag to pan the plot x range along the line, keeping its width',
  pfYLo: 'Bottom of the plot y axis: drag right to zoom in',
  pfYHi: 'Top of the plot y axis: drag left to zoom in',
  pfYBand: 'Drag to shift the plot y range up or down, keeping its height',
  tsCanvas: 'Click a point\'s date to show it on the map; click a legend number to hide or show that point, or its x to remove it; click a catalog in the second legend row to hide or show its series, or an earlier catalog\'s x to drop them',
  pfCanvas: 'Drag the legend to move it; click an entry to hide or show its curve, or its x to remove it; click the legend\'s top row to minimize it, and Legend + to bring it back',
  pfPng: 'Save the profile plot as a PNG image',
  pfPy: 'Save this profile plot as Python (matplotlib), a notebook or script as set under Plot style, with the values plotted and the plot style: run it to make the figure, then edit it',
  tsPy: 'Save this time-series plot as Python (matplotlib), a notebook or script as set under Plot style, with the values plotted and the plot style: run it to make the figure, then edit it',
  qgFmt: 'A QGIS project to open on its own, or a layer definition file to add the layers to a project already open (Layer > Add from Layer Definition File)',
  qgTime: 'Tick every layer (else only the newest of each asset): each layer has its product\'s dates, so QGIS\'s Temporal Controller can step through them',
  qgSave: 'Save the QGIS file: one layer per product and asset, read from Kopah when shown; the asset on the map gets the map\'s colors',
  psPy: 'What the plots\' Python buttons save: a Jupyter notebook or a plain script (both use matplotlib)',
  pfJson: 'Save a .json with a link that draws this profile plot again, with its dates, ranges and plot style (then Save plot makes the same figure)',
  tsJson: 'Save a .json with a link that draws this time-series plot again, with its points, ranges and plot style (then Save plot makes the same figure)',
  tsYHi: 'Top of the plot y axis: drag left to zoom in',
  tsYLo: 'Bottom of the plot y axis: drag right to zoom in',
  tsYBand: 'Drag to shift the plot y range up or down, keeping its height',
  tsYAuto: 'Fit the y axis to the GrIMP values again',
  tsTrend: 'Fit each point\'s values on the plot\'s x axis by least squares (weighted by the errors when error bars are on) and list its rate per year with the 1-sigma error of that rate, r\u00b2, and p (two-sided t test of a zero rate); drag the box to move it, click its header to minimize it',
  tsTrendFit: 'A straight line, or a line plus an annual cycle (for monthly and shorter products; gives the cycle\'s amplitude and peak date)',
  pfRef: 'Plot the values, or each curve minus the curve of one date (the change since then along the line)',
  saMode: 'Show the anomaly as a difference, or as a percent change of the date (or mean) it is taken from',
  tsXBar: 'Limit the plot x axis to the time-bar range; untick to show every date plotted',
  tsLoad: 'Load points from a CSV or text file: lat/lon or x/y (km or m) columns, optional label; a saved CSV loads back',
  tsIts: 'Also plot ITS_LIVE image-pair velocities (its-live.jpl.nasa.gov datacubes) at the same points, in grey',
  tsItsDt: 'Only ITS_LIVE pairs whose images are at most this many days apart',
  panelToggle: 'Hide or show the control panel, giving the map the whole window',
};
for (const [id, text] of Object.entries(tips)) {
  const el = $(id);
  if (!el) continue;
  el.title = text;
  const label = el.closest('label');
  if (label) label.title = text;
}
$('animSec').querySelector('summary').title = 'Play the dates of the displayed item as an animation, or save them as a movie';
$('ttrack').title = 'Ticks are acquisition dates: click one to show it; the handles set the range';

// The map is exposed for scripted use (screenshots for the guide, debugging in the console).
window.grimpViewer = { map };

{
  // A shared link's background replaces this session's choice for that hemisphere.
  const bg = startParams.get('bg'), href = startParams.get('href') || defaultPreset('N')[1];
  const p = bg && presets.find(q => q[1].split('/').pop() === bg);
  if (p) bgSave(p[2], { href: p[1], id: startParams.get('bgi') });
  else if (bg === 'none') bgSave(presets.find(q => q[1] === href)?.[2] || 'N', null);
}
setHemi('N');
showMaintenance();
setInterval(showMaintenance, 10 * 60 * 1000);
$('hemN').onclick = () => pickHemi('N');
$('hemS').onclick = () => pickHemi('S');
$('preset').onchange = e => { if (e.target.value !== '') loadCatalog(presets[+e.target.value][1]); };
$('load').onclick = () => $('href').value.trim() && loadCatalog($('href').value.trim());
$('href').onkeydown = e => { if (e.key === 'Enter') $('load').click(); };
$('asset').onchange = e => showAsset(e.target.value);
// Opacity: the product and everything drawn in its place (anomaly or stack, animation frames, swipe, strain rates)
const setMapOpacity = v => { for (const l of [rasterLayer, nextLayer, staticLayer, animLayer, compareLayer, srLayer]) l.setOpacity(v); };
$('opacity').oninput = e => setMapOpacity(+e.target.value);
$('baseOn').onchange = e => baseLayer.setVisible(e.target.checked);
$('coastOn').onchange = e => coastLayer.setVisible(e.target.checked);
$('bgColl').onchange = e => { bgSave(hemi, e.target.value ? { href: e.target.value } : null); loadBackground(e.target.value); };
$('bgItem').onchange = e => showBackground(bgItems[+e.target.value]);
$('footOn').onchange = e => footLayer.setVisible(e.target.checked);
$('smin').onchange = $('smax').onchange = () => setStretch(+$('smin').value, +$('smax').value);
$('cmap').replaceChildren(...Object.keys(cmaps).map(k => new Option(k, k)));
$('cmap').onchange = e => { if (e.target.value !== 'blue-white-red') { lastSeqCmap = e.target.value; cmapChosen = true; } setColormap(e.target.value); };
// Phones grey out files of a type they do not know (.gpkg, .geojson, .gpx), so there the outline and
// GeoPackage pickers take any file; their readers refuse the wrong ones with a message.
if (matchMedia('(pointer: coarse)').matches) for (const id of ['olFile', 'dgFile']) $(id).removeAttribute('accept');
$('clip').oninput = () => { clipMoved = true; applyClip(); };
$('logScale').onchange = e => {
  logChosen = logScale = e.target.checked;
  clipMoved = false;
  if (!cmapChosen && $('asset').value === 'vv') $('cmap').value = logScale ? 'browse' : 'viridis';
  clipWhere(); $('lunit').textContent = unitText(); drawBarTicks(toDisp(rawLo), toDisp(rawHi));
  if (logScale && !(rawLo > 0)) setStretch(toDisp(rawHi) / 1000, toDisp(rawHi));
  setColormap($('cmap').value);
  applyClip();
};
function setPanel(show) {
  document.body.classList.toggle('nopanel', !show);
  $('panelToggle').innerHTML = show ? '&lsaquo; Hide controls' : '&#9776; Controls';
  $('panelToggle').setAttribute('aria-expanded', show);
  map.updateSize();
}
$('panelToggle').onclick = () => setPanel(document.body.classList.contains('nopanel'));
// Embed mode (?embed=1, from Share's Embed): the map alone, for an iframe in a web page or slide, with a link
// that opens the same view in the full viewer.
if (startParams.get('embed') === '1') {
  document.body.classList.add('embed'); setPanel(false);
  const u = new URL(location.href); u.searchParams.delete('embed');
  $('embedOpen').href = u.href; $('embedOpen').hidden = false;
}

map.on('singleclick', e => {
  // singleclick arrives at least 250 ms late, so skip the click that ended a line (it happened by then)
  if (draw || e.originalEvent.timeStamp <= pfDrawnAt + 100) return;
  if (mbDrawI) return;  // drawing a gate (Mass budget)
  if (tsMode) { addTsPoint(e.coordinate); return; }
  if (mbPick) { mbPickAt(e.coordinate); return; }
  // Touch screens have no hover, so a tap shows the readout.
  const touch = e.originalEvent.pointerType === 'touch';
  if (touch) updateReadout(e);
  // Test against the footprint geometry rather than rendered pixels, since footprints are outline-only.
  const hits = footLayer.getVisible() ? footSource.getFeaturesAtCoordinate(e.coordinate) : [];
  if (!hits.length) return;
  // Smallest footprint first; identical footprints step back in time from the newest.
  hits.sort((a, b) => (a.getGeometry().getArea() - b.getGeometry().getArea()) || (b.get('item').start - a.get('item').start));
  if (e.originalEvent.shiftKey || e.originalEvent.ctrlKey || e.originalEvent.metaKey) {
    // Shift/Ctrl/Cmd-click picks the displayed footprint if it is under the cursor, else the smallest
    // (newest) one, so a single TSX site box can be picked even where dates overlap.
    const shown = hits.find(f => f.get('item') === selected);
    togglePick((shown || hits[0]).get('item'));
    return;
  }
  const cur = hits.findIndex(f => f.get('item') === selected);
  // A tap inside the shown product only reads its value; a tap on another footprint shows that product.
  if (touch) { if (cur < 0) select(hits[0].get('item')); return; }
  select(hits[(cur + 1) % hits.length].get('item'));
});
// Hover readout: map x/y (km) and lat/lon at once; the pixel value after a short pause, read from
// the full-resolution COG (or, while an animation is shown, from the current frame).
let readoutTimer = null, readoutToken = 0;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtVal = v => Math.abs(v) >= 1e6 || (v !== 0 && Math.abs(v) < 1e-3) ? v.toExponential(3) : String(+v.toPrecision(5));
function readoutCoords(coord) {
  const [lon, lat] = ol.proj.toLonLat(coord, viewCode);
  const km = viewCode === 'EPSG:3857' ? '' : `x ${(coord[0] / 1000).toFixed(2)} km, y ${(coord[1] / 1000).toFixed(2)} km   `;
  return `${km}${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(4)}°${lon >= 0 ? 'E' : 'W'}`;
}
async function readoutValue(coord) {
  if (!frames.length && saShown && saCache) {
    const c = saCache, fx = Math.floor((coord[0] - c.ext[0]) / c.res), fy = Math.floor((c.ext[3] - coord[1]) / c.res);
    if (fx < 0 || fy < 0 || fx >= c.W || fy >= c.H) return saShown.stack ? 'outside stack area' : 'outside anomaly area';
    if (saShown.stack) {
      const j = fy * c.W + fx, m = c.mean[j];
      return Number.isNaN(m) ? 'no data' : `<b>${esc(c.key)} mean</b> ${fmtVal(m * c.scale + c.offset)} ${esc(c.unit)} (${c.cnt[j]} of ${c.values.size} dates)`;
    }
    const d = saShown.d[fy * c.W + fx], ref = [...c.values.keys()].find(it => it.id === $('saRef').value);
    return Number.isNaN(d) ? 'no data' : `<b>${esc(c.key)} minus ${ref ? fmtDate(ref.start) : 'mean'}</b> ${fmtVal(d * c.scale)} ${esc(c.unit)} (${fmtDate(selected.start)})`;
  }
  if (frames.length && animGrid && frames[animIdx]?.values) {
    const g = animGrid, fx = Math.floor((coord[0] - g.ext[0]) / g.res), fy = Math.floor((g.ext[3] - coord[1]) / g.res);
    if (fx < 0 || fy < 0 || fx >= g.W || fy >= g.H) return 'outside frame';
    const v = frames[animIdx].values[fy * g.W + fx];
    if (Number.isNaN(v)) return 'no data';
    if (classMode) return `<b>${esc(g.key)}</b> ${esc(classOf(frames[animIdx].it.assets[g.key], v)?.name ?? v)} (${fmtDate(frames[animIdx].it.start)})`;
    const shown = g.anomaly ? v * g.scale : v * g.scale + g.offset;
    return `<b>${esc(g.key)}${g.anomaly ? ' minus mean' : ''}</b> ${fmtVal(shown)} ${esc(g.unit)} (${fmtDate(frames[animIdx].it.start)})`;
  }
  if (!selected || !$('asset').value) return '';
  const key = $('asset').value, a = selected.assets[key], b = a['raster:bands']?.[0] || {};
  const { levels: lv, origin: org } = await assetLevels(a.href);
  const img = lv[0].img, r = lv[0].res;
  const col = Math.floor((coord[0] - org[0]) / r), row = Math.floor((org[1] - coord[1]) / r);
  if (col < 0 || row < 0 || col >= img.getWidth() || row >= img.getHeight()) return 'outside image';
  const vals = await img.readRasters({ window: [col, row, col + 1, row + 1], interleave: true });
  if (vals.length >= 3) return `<b>${esc(key)}</b> R ${vals[0]} G ${vals[1]} B ${vals[2]}`;
  const v = vals[0];
  if (v === b.nodata || !Number.isFinite(v)) return `<b>${esc(key)}</b> no data`;
  if (classMode) return `<b>${esc(key)}</b> ${esc(classOf(a, v)?.name ?? v)}`;
  const masked = await maskedAt(selected, coord).catch(() => '');
  if (masked) return `<b>${esc(key)}</b> masked (${esc(masked)})`;
  const sig = await readoutError(selected, key, coord).catch(() => NaN);
  return `<b>${esc(key)}</b> ${fmtVal(v * (b.scale ?? 1) + (b.offset ?? 0))}${Number.isFinite(sig) ? ` &plusmn; ${fmtVal(sig)}` : ''} ${esc(b.unit || '')}`;
}
// One sigma of a velocity value at a point from the product's ex/ey (NaN without them), as for the
// time-series error bars but read uncached, since every hover position is new.
async function readoutError(it, key, coord) {
  const need = { vx: ['ex'], vy: ['ey'], vv: ['vx', 'vy', 'ex', 'ey'] }[key];
  if (!need || !need.every(k => it.assets[k])) return NaN;
  const q = await Promise.all(need.map(k => pixelValue(it.assets[k], coord)));
  if (key !== 'vv') return q[0];
  const [vx, vy, ex, ey] = q, v = Math.hypot(vx, vy);
  return v > 0 ? Math.hypot(vx * ex, vy * ey) / v : NaN;
}
function updateReadout(e) {
  // A tap's readout stays until the next tap, so it gets a close button (the "x 12.34 km" text is not one).
  $('roClose').hidden = e.originalEvent?.pointerType !== 'touch';
  const ro = $('roText'), lines = [frontNote(e.pixel), glNote(e.pixel), basinNote(e.coordinate), strainNote(e.coordinate)].filter(Boolean);
  const coords = [readoutCoords(e.coordinate), ...lines].join('<br>');
  $('readout').hidden = false;
  ro.innerHTML = `${coords}<br><span class="note" style="color:inherit">reading value...</span>`;
  clearTimeout(readoutTimer);
  const token = ++readoutToken;
  readoutTimer = setTimeout(async () => {
    const elev = readoutElevation(e.coordinate).catch(() => '');
    let val;
    try { val = await readoutValue(e.coordinate); } catch (err) { val = `value unavailable (${esc(err.message)})`; }
    const z = await elev;
    if (token === readoutToken) ro.innerHTML = [coords, val, z].filter(Boolean).join('<br>');
  }, 150);
}
map.on('pointermove', e => { if (!e.dragging) updateReadout(e); });
const hideReadout = () => { clearTimeout(readoutTimer); ++readoutToken; $('readout').hidden = true; };
map.getViewport().addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') hideReadout(); });
$('roClose').onclick = hideReadout;
map.on('pointerdrag', e => { if (e.originalEvent.pointerType === 'touch') hideReadout(); });  // a pan leaves the tapped point

map.on('pointermove', e => {
  const over = !draw && footLayer.getVisible() && footSource.getFeaturesAtCoordinate(e.coordinate).length > 0;
  map.getTargetElement().style.cursor = tsMode ? 'crosshair' : over ? 'pointer' : '';
});
// Share this view: the link reopens the same collection, item, asset, map view, time range, colors,
// layers (with the contour levels, fronts and grounding-line years and coastline entries), background,
// time-series points, Digitize shapes (unless opted out) and plotted shapes, plot x axis and trend, the profile or flow line (with its travel-time marks and
// date series and reference curve), the swipe date and handle and the searched place's marker. It goes in
// the address bar and, where allowed, the clipboard.
// Share this animation adds the area box and animation settings; the frames are loaded on request.
const shareToggles = ['names', 'fronts', 'bounds', 'regions', 'gl', 'arrows', 'particles', 'contour', 'demContour', 'pfElev', 'pfBed'];  // optional layers: <key>On
// the clipboard, given up on after 2 s (some browsers never answer when the page is not in front)
const clipboardText = s => Promise.race([navigator.clipboard.writeText(s), new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 2000))]);
async function shareView(anim, note, qr = false, embed = false) {
  if (localCatalog) { $(note).textContent = 'This catalog is open from this computer, so a link cannot show it to anyone else.'; return; }
  const u = shareUrl(anim), q = u.searchParams;
  history.replaceState(null, '', u);
  if (qr) { showQr(u.href, anim); return; }
  if (embed) {  // an iframe of the same view in embed mode
    q.set('embed', 1);
    const code = `<iframe src="${u.href.replace(/&/g, '&amp;')}" width="900" height="600" style="border:0" allowfullscreen title="GrIMP Polar Viewer"></iframe>`;
    let ok = false;
    try { await clipboardText(code); ok = true; } catch (e) { /* not allowed here */ }
    $(note).textContent = ok ? 'Embed code (an iframe of this view, map only) copied to the clipboard.' : `Embed code: ${code}`;
    return;
  }
  let copied = false;
  try { await clipboardText(u.href); copied = true; } catch (e) { /* not allowed here */ }
  $(note).textContent = copied ? 'Link copied to the clipboard (also in the address bar).' : 'Copy the link from the address bar.';
}
// the link to this view (with the animation's settings when anim, the plot style when plot)
function shareUrl(anim, plot = false) {
  const u = new URL(location.origin + location.pathname), q = u.searchParams, v = map.getView();
  q.set('href', catalogHref);
  if (selected) { q.set('item', selected.id); q.set('asset', $('asset').value); }
  const [x, y] = v.getCenter();
  q.set('x', Math.round(x)); q.set('y', Math.round(y)); q.set('z', +v.getZoom().toFixed(2));
  if (dates.length && (i0 > 0 || i1 < dates.length - 1)) { q.set('t0', fmtDate(new Date(dates[i0]))); q.set('t1', fmtDate(new Date(dates[i1]))); }
  if (selected && !rgbMode && !classMode) { q.set('lo', $('smin').value); q.set('hi', $('smax').value); }
  if (cmapChosen) q.set('cmap', lastSeqCmap);
  if (selected && stretchMode === 'zero' && !rgbMode && !classMode) q.set('log', logScale ? '1' : '0');
  if (rasterLayer.getOpacity() < 1) q.set('op', rasterLayer.getOpacity());
  const off = ['base', 'coast', 'foot'].filter(k => !$(`${k}On`).checked);
  if (off.length) q.set('off', off.join(','));
  if (d3) q.set('d3', d3ShareParam());  // the 3D view open: reopened with its settings
  const bgIt = $('bgColl').value && bgItems[+$('bgItem').value];
  q.set('bg', bgIt ? $('bgColl').value.split('/').pop() : 'none');
  if (bgIt) q.set('bgi', bgIt.id);
  if (tsPoints.some(p => !p.area)) q.set('pts', tsPoints.filter(p => !p.area).map(p => p.coord.map(Math.round).join(',')).join(';'));
  const dg = $('shareDg').checked ? dgShareParams() : null;  // the Digitize shapes, and which are plotted
  if (dg) for (const k in dg) q.set(k, dg[k]);
  if (tsAreaMin !== 0.5 && tsPoints.some(p => p.area)) q.set('amin', +(tsAreaMin * 100).toFixed(1));
  const on = shareToggles.filter(k => $(`${k}On`).checked && !$(`${k}On`).disabled);
  if (on.length) q.set('on', on.join(','));
  if (maskOn(selected)) q.set('mask', maskShown());
  if (on.includes('contour') && $('contourLevels').value !== $('contourLevels').defaultValue) q.set('clev', $('contourLevels').value.trim());
  if (on.includes('demContour') && $('demContourLevels').value !== $('demContourLevels').defaultValue) q.set('delev', $('demContourLevels').value.trim());
  const narrowed = (sel, years) => sel[0] > years[0] || sel[1] < years[1];
  if (on.includes('fronts') && narrowed(frontsSel, frontsYears)) q.set('fy', frontsSel.join(','));
  if (on.includes('gl') && narrowed(glSel, glYears)) q.set('gy', glSel.join(','));
  if (coastOff.size) q.set('coff', [...coastOff].join(','));
  // profile lines, in number order ('_' between lines): drawn ones in pf (A;B), flow lines in flow (point)
  // and flen (m up, down), and pfo their order (d drawn, f flow) when there are both kinds
  const pls = pfLines.filter(pl => pl.flow || pl.line), dl = pls.filter(pl => !pl.flow), fl = pls.filter(pl => pl.flow);
  if (fl.length) { q.set('flow', fl.map(pl => pl.flow.p0.map(Math.round).join(',')).join('_')); q.set('flen', fl.map(pl => pl.want.map(Math.round).join(',')).join('_')); }
  if (dl.length) q.set('pf', dl.map(pl => pl.line.map(p => p.map(Math.round).join(',')).join(';')).join('_'));
  if (fl.length && dl.length) q.set('pfo', pls.map(pl => pl.flow ? 'f' : 'd').join(''));
  if (fl.length && $('pfYrOn').checked) q.set('yr', $('pfYrStep').value);
  if (pfRef && pls.length) { const c = pfCurves.find(c => c.href === pfRef); if (c) q.set('pref', c.it.id); }
  if (pfSer && pls.length) q.set('pser', [pfSer.dt, pfSer.cands[pfSer.i0].k, pfSer.cands[pfSer.i1].k].join(','));
  if ($('tsTrend').checked && tsPoints.length) q.set('trend', $('tsTrendFit').value);
  if ($('tsXMode').value !== 'date') q.set('tsx', $('tsXMode').value);
  const pv = plotView();  // typed ranges, hidden points and curves, the profile's dates, plot controls
  if (pv) q.set('pv', JSON.stringify(pv));
  if (plot) q.set('ps', JSON.stringify(plotStyleDiff()));  // Save settings: the plot style too
  if (compareItem) { q.set('sw', compareItem.id); if (swipeAt !== 0.5) q.set('swx', +swipeAt.toFixed(3)); }
  const mbs = mbShareState();  // the Mass budget: gates, areas, variables, models, plot
  if (mbs) q.set('mb', JSON.stringify(mbs));
  const mk = searchSource.getFeatures()[0];
  if (mk) { q.set('mk', mk.getGeometry().getCoordinates().map(Math.round).join(',')); q.set('mkl', mk.get('label')); }
  if (anim) {
    q.set('anim', 1);
    if (!siteMode && areaBox) q.set('area', areaBox.map(Math.round).join(','));
    if ($('animStep').value) q.set('astep', $('animStep').value);
    const lv = levels?.[+$('animRes').value];
    if (lv && $('animRes').value !== '') q.set('ares', Math.round(lv.res));
    if ($('animAnom').checked) { q.set('aanom', 1); if (animRangeTyped) q.set('arange', $('animRange').value); }
    if ($('animBar').checked) q.set('abar', 1);
    q.set('afps', $('animFps').value);
    if (!$('animLoop').checked) q.set('aloop', 0);
  }
  return u;
}
$('share').onclick = () => shareView(false, 'shareNote');
$('animShare').onclick = () => shareView(true, 'animNote');
$('shareQr').onclick = () => shareView(false, 'shareNote', true);
$('shareEmbed').onclick = () => shareView(false, 'shareNote', false, true);
// Clear map: clear every point and line on the map (time-series points, profile lines, gates and picked basins, measurements,
// digitized shapes), asking first when digitized shapes would be lost
$('clearMap').onclick = () => {
  const n = dgSource.getFeatures().length;
  if (n && !confirm(`This also deletes ${n} digitized shape${n > 1 ? 's' : ''}. Continue?`)) return;
  for (const id of ['tsClear', 'pfClear', 'msClear', 'dgClear']) $(id).click();
  if (mbGateList.length || mbPicked.length) $('mbKill').click();
};
$('animShareQr').onclick = () => shareView(true, 'animNote', true);
// The same link as a QR code (white margin of 4 modules, as the standard asks), to scan with a phone or
// put on a slide or poster. Very long links (many points) do not fit in a QR code.
async function showQr(url, anim) {
  try { await loadScript(qrcodeUrl); } catch (e) { $(anim ? 'animNote' : 'shareNote').textContent = `Could not make the QR code: ${e.message}.`; return; }
  const cv = $('qrCanvas'), ctx = cv.getContext('2d');
  let q = null;
  try { q = qrcode(0, 'M'); q.addData(url); q.make(); } catch (e) { q = null; }
  $('qrSave').disabled = !q;
  if (q) {
    const n = q.getModuleCount(), cell = Math.max(2, Math.floor(640 / (n + 8)));
    cv.width = cv.height = (n + 8) * cell;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
    $('qrNote').textContent = `Scan to open this ${anim ? 'animation' : 'view'} (the link is also in the address bar).`;
  } else {
    cv.width = cv.height = 10; ctx.clearRect(0, 0, 10, 10);
    $('qrNote').textContent = `The link is too long for a QR code (${url.length} characters, usually from many points); share the link instead.`;
  }
  $('qrDlg').showModal();
}
$('qrClose').onclick = () => $('qrDlg').close();
$('qrSave').onclick = () => $('qrCanvas').toBlob(b => saveBlob(b, 'grimp-viewer-qr.png'));
{
  const c = startParams.get('cmap'), op = startParams.get('op');
  if (c in cmaps && c !== 'blue-white-red') { $('cmap').value = c; lastSeqCmap = c; cmapChosen = true; }
  if (startParams.has('log')) logChosen = startParams.get('log') === '1';
  if (op) { $('opacity').value = op; setMapOpacity(+op); }
  if (startParams.get('anim') === '1') {
    $('animStep').value = startParams.get('astep') || '';
    $('animAnom').checked = startParams.get('aanom') === '1';
    $('animRange').value = startParams.get('arange') || '';
    animRangeTyped = +$('animRange').value > 0;
    $('animBar').checked = startParams.get('abar') === '1';
    if (startParams.get('afps')) $('animFps').value = startParams.get('afps');
    $('animLoop').checked = startParams.get('aloop') !== '0';
  }
  for (const k of (startParams.get('off') || '').split(',')) {
    if (['base', 'coast', 'foot'].includes(k)) { $(`${k}On`).checked = false; $(`${k}On`).dispatchEvent(new Event('change')); }
  }
  // Optional layers are drawn by their refresh once the catalog sets the view and shows an item.
  for (const k of (startParams.get('on') || '').split(',')) if (shareToggles.includes(k)) $(`${k}On`).checked = true;
  if (startParams.get('clev')) $('contourLevels').value = startParams.get('clev').replace(/,\s*/g, ', ');
  if (startParams.get('delev')) $('demContourLevels').value = startParams.get('delev').replace(/,\s*/g, ', ');
  for (const k of (startParams.get('coff') || '').split(',')) if (['groundingLine', 'iceFront'].includes(k)) $('coastLegend').querySelector(`[data-kind=${k}]`).click();
  for (const [id, x] of Object.entries(startPlot?.ctl || {})) if (plotCtls.includes(id)) {
    const e = $(id); if (e.type === 'checkbox') e.checked = !!x; else e.value = String(x);
    e.dispatchEvent(new Event('change'));
  }
  if (startParams.get('yr')) { $('pfYrOn').checked = true; $('pfYrStep').value = startParams.get('yr'); }
  if (['line', 'cycle'].includes(startParams.get('trend'))) { $('tsTrend').checked = true; $('tsTrendFit').value = startParams.get('trend'); }
  if (startParams.get('tsx') === 'season') { $('tsXMode').value = 'season'; $('tsXBar').disabled = $('tsTrend').disabled = $('tsTrendFit').disabled = true; }
}
window.addEventListener('popstate', () => loadCatalog(new URL(location.href).searchParams.get('href') || defaultPreset('N')[1], false));

loadCatalog(new URL(location.href).searchParams.get('href') || defaultPreset('N')[1], false);
