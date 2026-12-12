# GrIMP Polar Viewer

Browse, compare, animate and download Greenland and Antarctic ice-sheet products from
[GrIMP](https://nsidc.org/grimp) and NISAR in your web browser, on maps drawn the way polar
scientists draw them: centered on the pole, in polar stereographic coordinates.

Created by Ian Joughin, Scott Henderson ([@scottyhq](https://github.com/scottyhq)), Ben Smith and Michalea King,
with Claude (Anthropic's Claude Code).

## Open the viewer

| Start with | Link | NSIDC data set |
|---|---|---|
| Greenland annual ice velocity, 2015-2025 (NSIDC-0725 v6) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0725/v06/nsidc-0725.parquet&asset=vv) | [NSIDC-0725 v5](https://doi.org/10.5067/USBL3Z8KF9C3) |
| Greenland quarterly ice velocity, 2015-2026 (NSIDC-0727 v6) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0727/v06/nsidc-0727.parquet&asset=vv) | [NSIDC-0727 v5](https://doi.org/10.5067/V5KW64S63OSN) |
| Greenland monthly ice velocity, 2015-2026 (NSIDC-0731 v6) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0731/v06/nsidc-0731.parquet&asset=vv) | [NSIDC-0731 v5](https://doi.org/10.5067/EGKZX6FXXM4P) |
| Greenland 6/12-day ice velocity, 2015-2026 (NSIDC-0766 v3) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0766/v03/nsidc-0766.parquet&asset=vv) | [NSIDC-0766 v2](https://doi.org/10.5067/1AMEDB6VJ1NZ) |
| Greenland radar backscatter, 2020-2026 | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0723/v04/nsidc-0723.parquet) | [NSIDC-0723 v4](https://doi.org/10.5067/WXQ366CP8YDE) |
| Greenland glacier sites from TerraSAR-X, 2008-2026 (NSIDC-0481 v5) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0481/v05/nsidc-0481.parquet&asset=vv) | [NSIDC-0481 v4](https://doi.org/10.5067/GQZQY2M5507Z) |
| Greenland surface elevation, GrIMP DEM, 30 m (NSIDC-0715 v2) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0715/v02/nsidc-0715.parquet&asset=dem) | [NSIDC-0715 v2](https://doi.org/10.5067/BHS4S5GAMFVY) |
| Greenland ice, land and water mask, 15 m, 2000, 2015 and 2020 (NSIDC-0714 v1) | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nsidc-0714/v01/nsidc-0714.parquet&asset=mask) | [NSIDC-0714 v1](https://doi.org/10.5067/B8X58MQBFUPA) |
| Amundsen Sea (Pine Island, Thwaites) quarterly ice velocity, 2015-2026 | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/pig/quarterly/ase-quarterly.parquet&asset=vv) | |
| Amundsen Sea (Pine Island, Thwaites) radar backscatter, 2015 to Feb 2026 | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/pig/backscatter/v04/ase-backscatter.parquet) | |
| Amundsen Sea (Pine Island, Thwaites) annual ice velocity, 2015-2026 | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/pig/annual/ase-annual.parquet&asset=vv) | |
| BETA: Antarctica NISAR ice velocity, 500 m, Jun 2025-Nov 2026 | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/nisar-ant-vel/beta/nisar-ant-vel-beta.parquet&asset=vv) | |
| Antarctica, NISAR 25 m radar mosaic | [open](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=https://s3.kopah.uw.edu/ianj-grimp/public/display/nisar-gcov-ant-25m.parquet) | |

These links only choose where to start. Once the viewer is open, switch to any other data set with
the **Collections** menu at the top of the panel, and between Greenland and Antarctica with the
**Northern** / **Southern** buttons above it.

**▶ [Watch the video tutorial](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html)** (15 minutes, narrated, with captions and
chapters): collections, colors, the time bar, time-series and profile plots with trends and change, flow lines,
Plot style, saving plot settings and Python, map layers, strain rates, figures, animation, swipe, sharing and
embedding, place search, Measure and Digitize, download, Save for QGIS, surface mass balance, ICESat-2, the Mass budget
and flux gates, the 3D view and fly-throughs, in Greenland and Antarctica.
The table below links to each chapter.

## How do I...

Each row links to that part of the guide below, and to that part of the video tutorial.

| How do I... | Guide | Video |
|---|---|---|
| Choose a data set, or go to a glacier | [read](#1-pick-what-to-look-at) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#collections) |
| Find a glacier or place by name | [read](#find-a-glacier) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#search) |
| Pick a date, or step through hundreds of them | [read](#2-move-through-time) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#timebar) |
| Change the colors, or show only ice | [read](#3-adjust-the-colors-and-read-off-values) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#colors) |
| Plot speed over time at points or in an area | [read](#4-plot-a-time-series-at-points) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#timeseries) |
| Fit a trend (with an annual cycle) | [read](#trend) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#timeseries) |
| Plot a profile, or a flow line along a glacier | [read](#5-plot-a-profile-along-a-line) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#profiles) |
| Compare up to three profile lines | [read](#several-profile-lines) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#profiles) |
| Make a plot ready for a paper (fonts, size, labels) | [read](#plot-style) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#plotstyle) |
| Save a plot as PNG, SVG, settings or Python (Jupyter or script) | [read](#save-a-plot) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#plotstyle) |
| See what changed: anomalies, stacks and swipe | [read](#6-see-what-changed) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#backscatter) |
| Measure ice discharge through a gate (BedMachine thickness) | [read](#flux-gate) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#massbudget) |
| Plot a basin's or gate's mass budget: discharge, SMB, ablation, ICESat-2 | [read](#surface-mass-balance-and-basin-totals) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#massbudget) |
| See ICESat-2 height change, or a basin's volume change | [read](#icesat-2-height-change) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#icesat2) |
| Map strain rates | [read](#strain-rates) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#strain) |
| Save the map as a figure | [read](#save-a-figure) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#figure) |
| Make an animation or movie | [read](#7-make-an-animation) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#animate) |
| See the map in 3D over the surface or the bed, or fly along a glacier | [read](#3d-view-and-fly-throughs) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#3d) |
| Share a view, QR code or embed it in a web page | [read](#share) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#share) |
| Measure distances and areas | [read](#measure) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#measure) |
| Digitize outlines and save a GeoPackage | [read](#digitize) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#digitize) |
| Download products, or crop them | [read](#8-download-data) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#download) |
| Make a QGIS project that reads the data online | [read](#save-for-qgis) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#qgis) |
| Look at Antarctica | [read](#9-antarctica) | [watch](https://s3.kopah.uw.edu/ianj-grimp/public/viewer/tutorial/index.html#antarctica) |
| Look at your own data | [read](#using-your-own-data) |  |

> **Downloads are GrIMP products only.** The other data drawn in the viewer (glacier fronts and
> names, basins, grounding lines, place names, ITS_LIVE velocities and the basemap) are for display
> only, as are the BedMachine bed and thickness maps, the MAR surface mass balance and the ICESat-2 height change. Download them from their own distributors, linked under
> [Other data shown in the viewer](#other-data-shown-in-the-viewer) at the end of this page.

![Annual ice-flow speed over Greenland in the GrIMP Polar Viewer](Documents/images/overview.jpg)

## Data sets, citations and sharing

The NSIDC column of the table under [Open the viewer](#open-the-viewer) links to each product's DOI landing page at NSIDC. The viewer's copies may be one
version ahead of NSIDC (annual, quarterly and monthly v6, 6/12-day v3 and TerraSAR-X v5, while
NSIDC holds v5, v5, v5, v2 and v4), so the DOI and reference are for the latest version released
at NSIDC. To cite the data, use NSIDC's references:

- Joughin, I. (2023). MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics from SAR and Landsat.
  (NSIDC-0725, Version 5). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data
  Center Distributed Active Archive Center. https://doi.org/10.5067/USBL3Z8KF9C3.
- Joughin, I. (2023). MEaSUREs Greenland Monthly Ice Sheet Velocity Mosaics from SAR and Landsat.
  (NSIDC-0731, Version 5). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data
  Center Distributed Active Archive Center. https://doi.org/10.5067/EGKZX6FXXM4P.
- Joughin, I. (2023). MEaSUREs Greenland Quarterly Ice Sheet Velocity Mosaics from SAR and Landsat.
  (NSIDC-0727, Version 5). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data
  Center Distributed Active Archive Center. https://doi.org/10.5067/V5KW64S63OSN.
- Joughin, I. (2021). MEaSUREs Greenland Image Mosaics from Sentinel-1A and -1B. (NSIDC-0723,
  Version 4). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data Center Distributed
  Active Archive Center. https://doi.org/10.5067/WXQ366CP8YDE.
- Joughin, I. (2022). MEaSUREs Greenland 6 and 12 day Ice Sheet Velocity Mosaics from SAR.
  (NSIDC-0766, Version 2). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data
  Center Distributed Active Archive Center. https://doi.org/10.5067/1AMEDB6VJ1NZ.
- Joughin, I., Howat, I., Smith, B. & Scambos, T. (2021). MEaSUREs Greenland Ice Velocity: Selected
  Glacier Site Velocity Maps from InSAR. (NSIDC-0481, Version 4). [Data Set]. Boulder, Colorado
  USA. NASA National Snow and Ice Data Center Distributed Active Archive Center.
  https://doi.org/10.5067/GQZQY2M5507Z.
- Howat, I., Negrete, A. & Smith, B. (2022). MEaSUREs Greenland Ice Mapping Project (GrIMP) Digital
  Elevation Model from GeoEye and WorldView Imagery. (NSIDC-0715, Version 2). [Data Set]. Boulder,
  Colorado USA. NASA National Snow and Ice Data Center Distributed Active Archive Center.
  https://doi.org/10.5067/BHS4S5GAMFVY.
- Howat, I. (2017). MEaSUREs Greenland Ice Mapping Project (GIMP) Land Ice and Ocean Classification
  Mask. (NSIDC-0714, Version 1). [Data Set]. Boulder, Colorado USA. NASA National Snow and Ice Data
  Center Distributed Active Archive Center. https://doi.org/10.5067/B8X58MQBFUPA.
- For both, NSIDC also asks for: Howat, I., Negrete, A. & Smith, B. (2014). The Greenland Ice Mapping
  Project (GIMP) land classification and surface elevation data sets. The Cryosphere, 8.
  https://doi.org/10.5194/tc-8-1509-2014.

The DEM is one mosaic of NSIDC's 30 m DEM tiles. The mask combines NSIDC's ice and ocean masks into
three classes (ice; water; land, which is neither) for each of its three epochs, so the time bar steps
through 2000, 2015 and 2020. It is stored as class values (1 ice, 2 land, 3 water), which is what
downloads give; the viewer draws them in fixed colors with a key, and pointing at it names the class.

<a id="share"></a>To send someone what you are looking at, click **Share this view** under the catalog URL. It copies
a link (and puts it in the address bar) that reopens the same collection, product, asset, map position
and zoom, time range, color map and range, opacity, layers (glacier names, fronts and their years, basins,
dated grounding lines and their years, flow arrows, particles, speed and elevation contours and their levels), background
image, time-series points and their trend, the Digitize shapes (and which are plotted over time), the profile or flow line with its travel-time marks, date
series and reference date, the plots' dates, typed ranges and hidden points or curves, the swipe's date
and handle, the place found with the search box, and the Mass budget (its gates, picked basins, ticked areas and
variables, SMB models, gate area and plot).
Untick **Share links include the Digitize shapes**, under the button, to leave the shapes out; big
outlines are simplified so the link stays short (at most 6,000 characters for the shapes).
**Share this animation**, in the Animate section, does the same and adds the animation's area box and
settings; whoever opens the link clicks **Load frames** to build it.
The **QR code** link next to either button shows the same link as a QR code, to scan with a phone or
save as an image for a slide or poster. **Embed** copies HTML for an iframe of the view to put in a web
page or slide: it shows the map alone (no panel), with an **Open in the full viewer** link.
**Cite** gives the data-set citation (with its DOI) for the collection on the map and names the file
shown, with a **Copy** button. Where the viewer shows a version newer than the one NSIDC has archived,
it cites the archived version and says so; collections not at NSIDC get a credit line with no DOI.

Nothing to install: it runs in any current desktop browser (Chrome, Edge, Firefox, Safari). Only
downloading many files at once uses a small command-line tool (see [Download data](#8-download-data)).
Hover over any control for a short explanation.

## A quick tour

### 1. Pick what to look at

<img src="Documents/images/panel-catalog.png" align="right" width="300" alt="Hemisphere buttons, collection menu and catalog URL box">

Choose **Northern** or **Southern**, then a collection from the **Collections** menu (the
highlighted box near the top of the panel; it lists every data set for that hemisphere, under the headings
Velocity, Images, ICESat-2, Surface mass balance, and DEM, bed and masks). Greenland opens on the annual velocity
mosaics. The newest
product opens on the map, at the same zoom and place if you switch collections within a hemisphere,
so you can compare data sets at one glacier (the **⤢** button beside **+** and **−** zooms back out
to the whole collection). Every product in the collection is outlined on the map, and listed
under **Download** when that section is open; click either to show it.

<a id="find-a-glacier"></a>For a quick start, **Go to a glacier** (under the Collections menu) zooms to a well-known glacier or
region of the hemisphere: Jakobshavn, Helheim, Kangerlussuaq, Petermann or 79 North in Greenland; Pine
Island, Thwaites, Totten or the big ice shelves in Antarctica.

To find any other glacier, click **Search** at the top right of the map, type its name and pick it from the
list (or press Enter for the first); the box folds back to the button (click it again, or press
Escape, to close it yourself). Old and foreign names work too: *Jakobshavn* finds
Sermeq Kujalleq, and accents are optional (*isbrae* finds Isbræ). In Antarctica it searches glaciers, ice
shelves, bays, stations, ranges and other large features from the SCAR Composite Gazetteer.

Anyone can open their own data by pasting a catalog link into **Catalog URL** (see
[Using your own data](#using-your-own-data)).

<br clear="right">

### 2. Move through time

<img src="Documents/images/timebar.jpg" align="right" width="150" alt="Vertical time bar with date ticks and two handles">

The bar down the left edge of the map is a timeline, newest at the top, with a tick for each date.
Dates are labeled by the product's period: a month as 2026-06, a quarter as 2026-JJA, a year as
2026-annual (the GrIMP December-November year by its later year), and 6- and 12-day pairs and other
short products by their mid date.

- **Drag the two handles** to choose the range of dates you are interested in.
- **Click a tick** to show the product from that date. The date shown is labeled in white beside its
  tick (or on a handle's label, when the handle is at that date).
- **▲ and ▼** under the bar step to the next or previous date (the arrow keys do too once one has
  been clicked): with hundreds of dates, the ticks are too close to pick one at a time.
- **Point at a tick** to see its date beside it.
- **Reset** brings back every date.

<br clear="right">

### 3. Adjust the colors and read off values

<img src="Documents/images/panel-color.png" align="right" width="300" alt="Color bar, color map menu, clip slider and min/max boxes">

In the **Color bar** section, pick a **color map**, and use the **Clip** slider to set how many of the
brightest (and darkest) pixels saturate, or type exact **Min** and **Max** values. Speed (vv) opens on
a **Log scale** in the **browse** colors over 1 to 3000 m/yr, so it looks like the GrIMP browse
images, with slow ice and fast glaciers both visible; moving the Clip slider fits the log range to the
image instead. Untick Log scale for a linear scale from zero (in viridis until you pick another map).
Velocity components (vx, vy) are centered on zero in blue and red:

<br clear="right">

In Greenland, **Show only** under the color map hides everything but ice, land or water (or ice and
land), using the GIMP land ice / ocean mask (NSIDC-0714) from the year nearest the product's dates
(2000, 2015 or 2020; the year is shown beside it). Pick **ice** to see ice velocity alone. The mask
also applies to the swipe, animations, anomalies and figures, and the readout says *masked (land)*
where it hides a value; downloads are never masked. Share links carry it.

![East-west velocity component (vx) in blue and red](Documents/images/vx.jpg)

Point at the map to read the exact value under the pointer, with its position in kilometers and
in latitude and longitude:

![Value readout over Jakobshavn Isbræ showing a speed of 2127.4 m/yr](Documents/images/readout.jpg)

Tick **Flow arrows** on a velocity product to see which way the ice moves: each arrow shows the flow
averaged over its patch of the screen, and longer arrows are faster. They are redrawn as you pan and
zoom, and left out where ice moves slower than 5 m/yr (and on rock). Tick **Flow particles** for streaks
that drift with the flow instead: faster ice moves faster and leaves longer trails (they pause while the
map moves). **Save particle movie** saves 10 seconds of them over a still of the map as shown, as an MP4
at screen resolution that loops seamlessly when played on repeat. Tick **Speed contours** for lines of equal speed, labeled in m/yr; type the speeds you want
in the box under the toggles. In Greenland, **Elevation contours** draws contours of the GrIMP DEM
over whatever is shown, labeled in m: type values separated by commas, or **every 100** (the default)
for every 100 m. Either box takes "every N".

When you point at a velocity product that has error layers, the readout gives the value with its
1-sigma error (for example *vv 5595.4 ± 12.1 m/yr*). In Greenland it also gives the surface elevation
from the GrIMP DEM (*elevation 1253 m (ellipsoid)*, height above the WGS84 ellipsoid).

In Antarctica, **Coastlines** draws the UCI AIV grounding line (white) and the ice front and coast of the GrIMP
2026 ice mask (cyan, with ice shelf names as you zoom in); click either entry in its legend to hide or show
that line. Tick **Glacier basins** for the glacier drainage basins (dashed yellow): the 199 UCI AIV glacier basins in
Antarctica, with their labels, and the UCI glacier basins of Mouginot and Rignot (2019) in Greenland (tick **Glacier
names** to label them). Tick **Regional basins** for the larger ones (solid orange, labeled): the 18 IMBIE basins in
Antarctica and the seven Mouginot and Rignot regions in Greenland. Point at a basin for its area in km². This is the true area on the ground (on the WGS84 ellipsoid), not the area
on the polar stereographic map, which the projection's scale distortion makes up to a few percent larger or smaller.
Tick **Dated grounding lines** for the UCI AIV InSAR grounding lines of the Amundsen Sea glaciers (Pine Island,
Thwaites, Pope, Smith, Kohler, Getz, Abbot and others) from 1992 to 2025, colored from blue (oldest) to red
(newest); point at one for its date and sensor, and drag the handles on its color bar to pick the years
drawn (the band between them slides the range).

Reference layers from other sources (glacier names and fronts, boundaries, ITS_LIVE) are for display
and comparison only; the downloads and saved files contain GrIMP data only.

To see your own field sites, tracks or outlines on the map, drop GeoJSON, KML or GPX files on it (or use
**Add outlines**). They stay in your browser: nothing is uploaded, and the list under the boxes has
**Zoom** and **×** for each file.

Tick **Glacier fronts** (Greenland only) to draw the winter ice-front positions of up to 239 outlet
glaciers from 1972-73 to 2020-21, colored from blue (oldest) to red (newest), so a retreat reads as a
sweep of color up the fjord. Point at a front to see its date in the readout. Drag the two handles on the
color bar to draw only the winters between them, or drag the outlined band between the handles to slide
that range along, keeping its length.

Tick **Glacier names** to label the glaciers: in Greenland with their official names, followed by a
different foreign name in parentheses, e.g. *Sermeq Kujalleq (Jakobshavn Isbræ)*; in Antarctica with
the SCAR gazetteer names of glaciers, ice streams, ice shelves, stations and regions. Zoomed all the way out
only the major glaciers are named; zoom in for every outlet glacier, then local glaciers and ice caps.
Labels sit on the ocean side of each glacier. Names come from the official
Greenland glacier names set (Bjørk et al. 2015), plus 79 North Glacier (Nioghalvfjerdsbræ), which that
set does not include.

To see the ice and rock under the data, choose a radar image in **Background** (below the Blue Marble
and Coastlines boxes), pick one of its dates under **Image**, and lower **Opacity** (in the Color bar section). The choice is kept
for each hemisphere while the browser tab is open:

![2024 Sentinel-1 radar backscatter under the annual speed at 60% opacity, Jakobshavn Isbræ](Documents/images/background.jpg)

### 4. Plot a time series at points

Open **Time series at points**, click **Add points**, and click the spots on the map you want to
follow, or **Load points** from a CSV file of sites (lat/lon or x/y, with optional names). Each
point is read at full resolution from every date and plotted against time as the values arrive, one
color per point. Drag a point's marker to move it; its series is read again at the new spot. With a velocity **browse** image on the map, points (and profile lines) read the
speed (vv), so the browse image can serve as the map to pick on. Tick **Error bars** for velocity errors; it is slower, since a speed error needs four
more files per date.

To follow an area instead of a point, draw a polygon, rectangle or circle in **Digitize** (or open one
from a GeoPackage) and click **plot** beside it in the list: it joins the plot as series A1, A2, ...
(numbered apart from the clicked points 1, 2, ...), in its shape's color, whose value on each
date is the mean over the pixels inside it (read at the finest overview that keeps the shape under 100,000
pixels). Dates whose valid pixels cover less than half the shape are left off the plot, since their mean
would be biased to the part covered; pixels with no data (open water beyond a calving front, gaps in a
mosaic) count against the coverage. **Shapes: plot dates covering at least ... %** changes the 50%
(0% plots every date with any data inside the shape); with
**Error bars** on, the error is the mean of the pixels' errors (not divided down by the pixel count,
since neighboring errors are correlated). The CSV adds each shape's area and, per date, the median,
pixel count, share of the shape covered and pixel size. Shapes are copied when added, so later edits
to the drawing do not change the series.

- The plot and the timeline are linked: the date on the map is marked on the plot, and clicking a
  point on the plot shows that date's image.
- Drag the **✥** at the plot's top left to move it anywhere over the map, and its bottom-right
  corner to resize it; double-click the ✥ to put it back.
- **Plot y range** sets the y axis: drag either handle, or drag the band between them to move the
  range up or down. The x axis follows the timeline's range. **Plot style** draws
  lines and points, points only, or lines only.
- <a id="trend"></a>Tick **Trend** to fit each point's values on the plot's x axis by least squares, as a **straight line**
  or a **line + annual cycle** (a sinusoid with a one-year period). It is drawn dashed in the point's
  color, and a box lists each point's rate per year with the 1-sigma error of that rate, r² and p
  (two-sided t test of a zero rate); with the cycle, also its amplitude (±, half the peak-to-trough
  range) and the date of its peak. For monthly and shorter products, use the cycle: the seasonal
  speed-up otherwise inflates the scatter about the line and biases the rate's error and p. With
  **Error bars** on, the fit is weighted by 1/error² (the box says so). Drag the box to move it; click its
  header to shrink it to **Trend +** and click that to bring it back. A line needs at least three dates,
  a cycle five spread through the year (annual products all fall at one time of year, so they have none).
  It fits only the collection shown, and is off in the month-of-year view. **Save CSV** adds each
  point's fit as extra columns. p assumes the scatter about the fit is independent from date to date.
- **Plot x axis: month of year** folds the series onto January to December, with one line per year
  colored from blue (oldest) to red (newest), to compare the seasonal cycle from year to year. A thick
  black line (white in dark mode) joins each point's mean for every calendar month. Click a value to show
  that product: its year is then drawn on top, thicker and labeled, with the other years faded.
- In the TerraSAR-X collection, each point reads the site boxes that contain it, so points can be at
  different glaciers; adding a point outside the orange box switches the map to that point's site.
- Tick **ITS_LIVE in grey** to compare with the ITS_LIVE image-pair velocities at the same points.
- Switch to another velocity collection and your points stay: its values are drawn on top, with the
  previous collection's series underneath for comparison.
- The numbered dots at the plot's top right are its legend: click a number to hide or show that
  point's series (the number and its map marker fade while hidden), or the **×** beside it to
  remove the point from the map and the plot. When the plot also holds an earlier collection, its
  second legend row names each collection: click one to hide or show its series at every point, or
  the **×** beside an earlier collection to drop its series.
- <a id="save-a-plot"></a>**Save CSV** writes the numbers (date, position, value, error, collection) for a spreadsheet or
  script, leaving out hidden points; **Save plot** writes the picture. **Save settings** writes a small
  `.json` with the plot style and a link that draws the same plot again in that style, so you can come
  back to a figure later and save it again. **Python** writes the plot as a matplotlib Jupyter
  notebook (`.ipynb`) or script (`.py`), chosen under **Plot style** (*Python as*): the values plotted,
  the plot style and the axis ranges are in the file, and running it makes the same figure as a PNG
  and a PDF, ready to edit (needs Python 3 with numpy and matplotlib).

![Ice speed at three points near Jakobshavn Isbræ, 2015-2025](Documents/images/timeseries.jpg)

### 5. Plot a profile along a line

Open **Profile along a line**, click **Draw line**, and click the start (A) and the end (B) on the
map. The product on the map is read along the line and plotted against distance from A. Drag A or B
to move an end: the line follows, and the products on the plot are read again along it when you let go.

<a id="several-profile-lines"></a>Up to three lines can be plotted at once (at three, **Draw line**, **Flow line** and **Trace** are greyed out, with a
note saying to remove one first): each **Draw line** or **Flow line** adds one, in its own color
on the map (A1-B1, A2-B2, A3-B3) and in its own panel of the plot, stacked. Every product you show adds
its curve to every panel, with one legend; the panels share a y range unless you untick **Same y range on
every line** (under the plot ranges), and each has its own x axis. The flow-line controls, the x range
slider and the notes act on the active line: the newest, or the one you pick under **Lines**, click in the
plot, or drag on the map. The × beside a line under **Lines** removes it; **Clear lines** removes them all.
The CSV gets a `line` column, and the PNG and share links carry every line.

<a id="flow-line"></a>Or click **Flow line** and click a point on a glacier: a line is traced along the ice flow, upstream
and downstream of the point. Drag the white point to nudge the line until it follows the glacier the
way you want (it is traced again as you drag), then click **Use this line** to plot it. To place the
point exactly, type it in the **Point** box instead and press Enter or **Trace**: lat, lon (*69.17, -49.5*
or *69.17N 49.5W*) or x, y in km (*-180, -2273 km*). **Adjust
point** lets you move it again later. The two handles on the slider set how far the line runs
upstream (left) and downstream (right) of the point, up to 1000 km each way, and the plot gives
distance downstream of the point (negative upstream). The flow comes from the newest annual
velocity mosaic (Greenland, or the Amundsen Sea in Antarctica), whatever product is shown, or, where
there is none, from the loaded catalog's velocity product with the longest averaging period.
Tick **Travel-time marks** to dot the flow line every 1, 2, 5 ... 100 years: where ice at the point will
be after that many years (+, downstream) and where it was that long ago (-, upstream), for steady flow at
the mosaic's speeds. The plot shows them as a time axis along its top, labeled in years.

- Show another date (a timeline tick, a footprint on the map, or a point on the time-series plot) and
  its curve is added to the same plot, so you can see a front retreat or a speed-up along the flow
  line. Switching to another collection keeps the line and adds that collection's curve. The product
  on the map is drawn thickest and in bold in the legend. Click an entry in the legend to hide its
  curve (the entry fades), and click it again to show it; click the **×** at the end of an entry to
  remove that curve (show its date again to bring it back). Drag the legend to move it off the data,
  or click the **−** at its top to shrink it to a small **Legend +** box, and click that to
  bring it back. A shrunk legend is left out of the saved PNG.
- Tick **Dates every** to add curves at regular steps from the product on the map: choose the step
  (6 days to 5 years; steps shorter than the product are not offered), and each step adds the
  product of the same length nearest that date. For example, with the 2019 annual mosaic shown and
  a 2-year step, it adds 2021, 2023 and 2025; a 1-year step on a monthly mosaic plots the same month of
  each year. It starts with the shown date and up to three later ones. **◀** and **▶** add one
  date at either end; once 8 are plotted (the limit) they slide the series instead. On the slider
  under them, drag a handle to add or drop dates at that end, or drag the band to slide the whole
  series through time. Changing the step, or ticking the box again, starts over from the product
  on the map; curves you added by showing dates yourself stay.
- With two or more curves, **Plot** switches from the values to the **change from** any one curve's
  date: each curve minus that one, interpolated to the same distances along the line (the reference
  plots as zero, dotted). It shows where along the glacier the speed has changed since then. ITS_LIVE
  is left out, and **Save CSV** adds a column of the change.
- **Plot x range** and **Plot y range** zoom the plot: drag either handle, or drag the band between
  them to pan; **Auto** goes back to the full line and the automatic y range. With x zoomed in, the
  automatic y range fits the part of the line shown.
- Choosing another asset (for example vx instead of speed), or drawing a new line, starts a new plot.
- Tick **ITS_LIVE in grey** to add the ITS_LIVE image pairs whose time span includes the middle date
  of the product on the map, one grey line per pair, sampled every 120 m. **Pairs up to** limits
  how far apart the two images are. The ITS_LIVE datacubes currently end in May 2025. For an annual
  product, the ITS_LIVE annual mosaic of the calendar year holding its middle date is drawn instead,
  as one dashed grey line (ITS_LIVE annual mosaics currently end with 2022).
- In Greenland, tick **Elevation (GrIMP DEM) on a right axis** to plot the surface elevation along the
  line in brown, with its own scale on the right (m above the WGS84 ellipsoid). It is saved in the
  CSV and PNG, and share links keep it.
- Tick **Bed (BedMachine) on a right axis** (Greenland v7, Antarctica v4.1) to add the bed elevation along the
  line in slate, on the same right axis as the surface. It is display only (not a GrIMP product), so it is drawn
  in the PNG but left out of the CSV and Python files; share links keep it.
- With **Glacier fronts** (Greenland) or **Dated grounding lines** (Amundsen Sea) on, **Fronts along the
  line** plots where each front or grounding line drawn crosses the line, as distance along the line
  against date, so a retreat reads as a falling trend; the year sliders on their color bars pick the
  years. The profile plot ticks the same crossings along its top, in the year colors. A flow line ends at
  the newest front (where the mosaic ends), so draw a line down the fjord for the older fronts.
- The plot moves and resizes like the time-series plot. **Save CSV** writes the GrIMP curves shown,
  one row per sample (ITS_LIVE is drawn for comparison only and is not saved); **Save plot** writes the picture,
  **Save settings** the `.json` with its style and a link that draws it again, and **Python** a
  matplotlib notebook or script that makes the figure.

### 6. See what changed

When a product is part of a time series, open **Anomaly and stack** and tick **Show as anomaly** to see how one date differs
from the average of all dates: blue where the ice was slower than usual, red where it was faster.
Step through the years with **Earlier** and **Later**, or by clicking the ticks on the timeline.
**Show stack** instead averages every date in the time range into one image. Both cover the whole
image, or a box you draw with **Draw box** in that section for full resolution.

To compare two dates directly, pick one under **Minus**: the anomaly then shows the displayed date
minus that date, e.g. 2024-25 minus 2014-15. Set **As** to **percent change** to show it relative to
that date (or the mean) instead, which compares slow and fast ice on one scale; pixels where the
reference is near zero (under 1% of its 99th-percentile value) are left blank. Or tick **Swipe: compare with another date** to split
the map: the date you pick shows left of a line and the displayed date right of it, in the same
colors. Drag the round handle (or use the arrow keys) to slide the line across a glacier.

![Speed in 2024-25 minus the mean of all 11 years (2014-15 to 2024-25): outlet glaciers faster (red) or slower (blue) than usual](Documents/images/anomaly.jpg)

### Strain rates

Velocity products (with vx and vy) have a **Strain rates** section. Pick **effective** (the overall
rate of deformation), **along flow** (stretching +, compression -), **shear across flow** or
**divergence** (thinning + or thickening - by flow), and the length the velocity differences are taken
across (500 m to 10 km: longer is less noisy but blurs narrow shear margins), then click **Compute for
this view**. The strain rate, in 1/yr, is computed in your browser for the area on screen, at the map's
pixel size but no finer than the data, and drawn over the map (the speed layer is hidden under it),
with its value under the pointer in the readout. It follows the date as you step through the time
series and is computed again for the new view each time you pan or zoom. **Color range** fixes the top of the color bar
(automatic: 98% of the values in view).

### Surface mass balance and basin totals

**Greenland surface mass balance and ablation, MAR v3.14 ERA5 1 km (1940-2025)** maps each calendar year's
surface mass balance (**smb**, m water equivalent per year; red where ice is lost, blue where it accumulates) and
ablation (**ablation**: meltwater runoff plus evaporation and sublimation, the surface losses) from the MAR regional
climate model (Fettweis et al.), summed from its monthly 1 km product (SMBcorr, RUcorr and EE), on the GIMP ice
mask. It is display only.

**Greenland surface mass balance and runoff, RACMO2.3p2 ERA5 downscaled to 1 km (1940-2025)** maps the same from the
RACMO2.3p2 regional climate model (Hofsteenge, Noël et al., 5.5 km monthly on Zenodo), summed by calendar year and
downscaled to 1 km here with the local SMB-elevation gradient. It lacks the bare-ice albedo correction of Noël's own
1 km product, so its runoff is low (about 60 Gt/yr for the ice sheet). It is display only.

**Antarctica surface mass balance and ablation** comes from two models, both summed by calendar year and interpolated
to a 5 km grid inside the MEaSUREs grounded basins and ice shelves (no data elsewhere): **MAR v3.14 ERA5 25 km
(1979-2025)** (Fettweis; ablation = runoff + sublimation) and **RACMO2.4p1 ERA5 11 km (1960-2025)** (van Dalum et
al., 2025; ablation = runoff + drifting-snow sublimation + drifting-snow erosion). Over 1979-2023, RACMO2.4p1 gives
2103 Gt/yr on the grounded ice sheet and 450 Gt/yr on the ice shelves. Both are display only.

**Mass budget** (in Greenland and Antarctica, whatever collection is on the map) plots the mass budget over time in a plot that
floats over the map like the others (move it by its grip, resize it by its corner; **Show plot** brings it back).
<a id="flux-gate"></a>**Draw gate** draws a flux gate: click points across a glacier (the line may bend), and double-click (or
click the last point again) to end it. Draw it across the whole glacier, to slow ice on both sides: the discharge is
through the line as drawn, and the note says so when the ice still moves at an end. **+part** in the gate's row adds
another line to the same gate, for example across a second outlet; drag a gate's points to move them, and × deletes
it. The gate's area (shaded on the map) is its catchment: the ice of the basin it lies in (Mouginot and Rignot, 2019,
in Greenland; the glacier basins in Antarctica) whose flow, traced down the newest velocity product in the time range at
about 1 km, crosses one of its parts. A gate far up a glacier gets the smaller catchment above it, and a gate across
Pine Island Glacier gets Pine Island's catchment rather than the whole Amundsen Sea sector (where the velocity
product ends, the trace stops, so a catchment beyond its edge is cut short). The discharge through the
gate is computed for every product of the velocity collection on the map in the time-bar range (at most the newest
150; narrow the range for monthly or 6/12-day products): the velocity across each part times the BedMachine ice
thickness (Greenland v7, Antarctica v4.1), summed every 25 m over the true length (corrected for the map's scale
factor), in Gt/yr of ice (917 kg/m³). The ± (pointing at the plot) adds the BedMachine thickness error and the
velocity error, each summed along the line as if fully correlated, an upper bound. For Jakobshavn in 2025, a gate
across the basin at 49.55° W (68.95° to 69.44° N) carries 44.6 Gt/yr, from a 75,000 km² catchment.
When the map shows no velocity collection (BedMachine, an SMB or ICESat-2 map), a gate's discharge and catchment
come from the hemisphere's annual velocity collection (NSIDC-0725 in Greenland), and the note says so.

**Default gates (beta, Greenland).** Picking a basin with **Pick basins** also adds its default gate (its row reads
*default gate N (beta)*; removing the basin removes it, and × deletes it alone). Each is the line 5 km inland of the
ocean, the floating ice (BedMachine v7) and the glacier's latest front (NSIDC-0642 v2, winter 2020-21), kept where the
2024-25 ice flows faster than 100 m/yr, following Mankoff et al. (2020); a basin with several outlets has a part across
each. It is used as drawn (not extended to the basin outline), and its area is not traced down the flow but is the
basin less the ice within 5 km of the sea (the strip below the gate, the floating ice), so SMB and ICESat-2 are summed
over the same area the gate drains (an edited default gate keeps it). `tools/makeDefaultGates.py` builds them (189 basins) and integrates them the way the viewer does: Jakobshavn's gate
gives 42.4 Gt/yr there and 42.3 Gt/yr in the viewer. Summed over all basins, the 2024-25 discharge is 480 Gt/yr with the
gates 4 to 6 km inland (477 Gt/yr at 10 km; 451 to 472 Gt/yr at 2 to 3 km, too close to fronts that have retreated
since 2021). The 15 largest glaciers change by 1 to 6% between 3 and 8 km; about 20 smaller basins (over 1 Gt/yr) by
20% or more, so check a default gate on the map before relying on it. The thickness is BedMachine's, not corrected for
thinning since, which biases thinning glaciers high.

**Precomputed discharge (Greenland).** All of Greenland, the regions and picked basins show discharge and mass balance
**precomputed** (so marked in the plot's legend, in italics in the table, and in the note): every default gate on the
11 NSIDC-0725 annual mosaics (`tools/makeDischargeTotals.py`, matching the viewer's own integration within 0.1%:
481 Gt/yr in 2024-25), so no gates have to be traced. All of Greenland's balance uses the models' whole SMB, peripheral
ice caps included (they have no gates); the **Greenland Ice Sheet (no ice caps)** row uses the sum of the basins' SMB; basins without a default gate have none. A gate picked
or drawn is computed on the fly from the velocity collection on the map, as before. The totals are rebuilt whenever an
annual mosaic is added (Documents/grimpPolarViewer.md).

**Amundsen Sea gates and discharge (beta, Antarctica).** In Antarctica, picking one of eight Amundsen Sea glacier
basins (Pine Island, Thwaites, Smith, Pope, Haynes, Cosgrove, Lucchitta Velasco, Getz) adds its default gate, 5 km
inland of the newest mapped grounding line (NSIDC-0498 v2.1, up to 2025 at Pine Island and Thwaites) or of BedMachine
Antarctica v4's floating ice elsewhere, where the 2024 ASE mosaic is faster than 100 m/yr. Its row shows discharge and
mass balance precomputed on the 12 ASE annual mosaics (2015-2026) with BedMachine Antarctica thickness, so input-output
appears for it in the plot and the Method comparison. A year is left out where velocity covers under 80% of a basin's
gate (Smith and Pope 2015-16, Cosgrove 2015-18, Getz 2015-18 and 2025-26). Basins the mosaics cover only in part
(Kohler, Rutford, Abbot and others) have no gate. A basin's balance uses the SMB of the whole basin, which includes
the fast-thinning strip below its gate, so it loses less than ICESat-2 over the whole basin (Pine Island 2019-2026: -47
vs -68 Gt/yr); the default gate's own row compares like with like.

**GRACE (beta).** Tick **GRACE** for the GRACE/GRACE-FO mass change since 2020.0 (Gt, GIA removed with ICE-6G_D)
of all of Greenland and the regions, or the grounded Antarctic ice sheet and East, West and the Peninsula, from three solutions in one color: JPL mascons (solid) and GSFC mascons (dashed),
which in Greenland include the peripheral glaciers and ice caps and so are drawn for All of Greenland, and COST-G
GravIS (dotted; the ice sheet total only), which leaves them out and so is drawn for the Greenland Ice Sheet (no ice
caps) row. Antarctic GIA is large and uncertain, and all three use the same model. GRACE resolves about 300 km, so it is not shown for basins or gates. It shares ICESat-2's mass axis and rate
window (ticking it switches ICESat-2 to mass; choosing an ICESat-2 volume unticks it); a 12-month rate compares
directly with the mass balance. The 2017-2018 gap between the missions is left open. The totals are made offline by
`tools/makeGraceTotals.py`; display only.

**Method comparison (beta).** Under the Mass budget options, **Method comparison (beta)** opens a floating table of
mass-balance trends (Gt/yr) over a period you set with the boxes or the slider beneath it, one column per ticked area
(the ice sheet, a region or a picked basin): each GRACE solution, ICESat-2 mass, and input-output (SMB - precomputed
discharge) for each SMB model ticked; the mean of each technique's estimates (gravimetry, altimetry, input-output); and
the reconciled value, their equal-weight mean ± the standard error of the three means (not a full error). GRACE and
ICESat-2 get the slope of the Trends fit to the monthly mass change, input-output the mean of its annual values; an
estimate whose data do not span the period is left blank. In Greenland, All of Greenland includes the peripheral
glaciers and ice caps in every estimate (GRACE JPL and GSFC; ICESat-2 with their volume change at 850 kg/m3,
`tools/addAtl15IceCaps.py`; input-output with the whole SMB, as they have no discharge), and the Greenland Ice Sheet
(no ice caps) row leaves them out (GRACE COST-G; ICESat-2 and SMB over the basins). It is a quick look, not a published assessment.

A gate's date is left out (no point) when velocity covers under 80% of its cross-section (thickness times length,
all parts together), rather than filled across the gap; smaller gaps are filled along the line, and the note counts both.

**Save gates** writes the gates as GeoJSON (longitude and latitude; one MultiLineString per gate with its number, basin
and, for a default gate, its basin index), and **Open gates** adds the gates of such a file, so a set of gates (the
defaults edited, say) can be kept and opened again later, or edited in QGIS. Lines from any GeoJSON file open as gates.

Its table lists the areas: all of Greenland and the seven regions of Mouginot and Rignot (2019), or in Antarctica the
grounded ice sheet, East and West Antarctica and the Peninsula (the IMBIE regions of Rignot et al., 2019) and the
ice shelves, basins you add with
**Pick basins** (click them on the map; again to remove), and each flux gate's basin (the whole basin) with the area
upstream of each of its gates indented under it. Tick an area to plot it and outline it on the map in its color (a region as its
basins). Tick the variables: **discharge** through the gate and the **mass balance** (SMB − discharge, at the
discharge dates, the annual SMB interpolated linearly between the middles of the years so quarterly or monthly
discharge gives no step at January 1), the **SMB** and **ablation** by calendar year of the **SMB model** ticked, in Gt/yr on the
left axis: MAR v3.14, RACMO (RACMO2.3p2 downscaled to 1 km in Greenland, its ablation the runoff; RACMO2.4p1 in
Antarctica), or both, RACMO's curves then a lighter shade of MAR's; and the
**ICESat-2** ATL15 volume change since January 1, 2020, in km³ on the right axis. The menu beside it switches to the
**mass** change (Gt, right axis): the height change less the firn-air change of the GSFC-FDM v1.2.1 firn model and
the bedrock uplift, times 917 kg/m³ and the grounded ice area, by B. Smith's recipe, with its error in the hover
(for a gate's area, the firn-air error only; its mass comes from the 2.5 km grids). Either
can be shown as its rate (km³/yr on the right, or Gt/yr on the left with the other fluxes) over a window of 3 to 36
months centered on each date, the change across the window divided by its length (12 months removes the seasonal
cycle; dates closer than half the window to either end are left out). The table gives, for each area,
the first ticked of SMB, ablation, mass balance and discharge in the year shown on the map and its mean over the
plotted years. Totals for basins, regions and all of Greenland were summed beforehand at full resolution; the area
upstream of a gate is summed in the viewer. Every total uses the true cell areas (the map area corrected for
the polar stereographic scale); ice caps outside the basins count in all of Greenland only. In Antarctica the SMB
and ablation are MAR's (25 km on the 5 km grid), and the islands' basin counts in the grounded ice sheet only.

### ICESat-2 height change

**Greenland ICESat-2 ATL15 height change** comes in two collections: **monthly 2.5 km** and **quarterly 1 km**
(2019 to mid 2026, release 006). Each date is the surface height change since the January 1, 2020 surface
(**dh**, m; red where it has thinned), with its uncertainty (**dh_sigma**). Use the quarterly maps for detail;
the monthly product is better for basin averages, and with it **Basin totals** gives the volume change (km³,
the height change times the ice area of each cell) since 2020 of all of Greenland, the regions and the basins you
pick, plotted over every date. It is display only.

**Greenland ICESat-2 ATL15 mass change, firn-air corrected, monthly 2.5 km** maps the mass change since January 1,
2020 of each 2.5 km ATL15 cell (**mass**, kg/m², the same as mm of water; red where mass is lost) by B. Smith's recipe:
the height change less the firn-air change (GSFC-FDM v1.2.1) and the bedrock uplift, times 917 kg/m³ and the
cell's grounded ice fraction, per true area; **massfacsigma** is the firn-air error. The firn-air change is
interpolated to 2.5 km from the model's 12.5 km grid, and the uplift from Smith's 10 km ice-sheet grid. Summed over
the Jakobshavn basin at mid-2026 they give −72.2 Gt, as his full calculation does. These are the grids the Mass
budget sums for a gate's area. It is display only.

**Greenland ICESat-2 ATL15 mass change rate, trend 2019-2026** is the mean dM/dt of each 2.5 km cell (**massrate**,
kg/m²/yr = mm w.e./yr): a least-squares line through the monthly mass changes above, fitted with an annual cycle,
with its standard error (**massratesigma**; a lower bound, since the residuals are correlated in time). Summed over
the grid it is −152 Gt/yr, the ice sheet's −125 Gt/yr plus the peripheral ice caps. It is display only.

**Antarctica** has the same three monthly 2.5 km collections (height change, mass change and its trend), from the
four ATL15 quadrant tiles (A1-A4) joined into one grid. ATL15 has no data on the large ice shelves (Ross,
Filchner-Ronne), within about 250 km of the pole, and in places on the eastern Peninsula. The firn-air correction
uses the GSFC-FDM v1.2.1 Antarctic run and the bedrock uplift Smith's Antarctic 10 km grid. Because the Antarctic
floating mask is 1 over the ocean as well, a coastal cell's weight is its ice area, capped at its grounded area, rather than the
ice area times the grounded fraction (Smith's weighting since December 2026), so its ice is not scaled down twice.
Summed over the MEaSUREs basins, the mass grids match Smith's IMBIE 2026 basin totals at mid-2026 (e.g. A-Ap
157.6 Gt, G-H −842.4 Gt). The two Peninsula basins Hp-I and I-Ipp differ, where the MEaSUREs and IMBIE outlines differ. The grounded ice sheet
gains mass in winter and loses it in summer by several hundred Gt. Its trend over 2019-2026 is −6 Gt/yr, with
January values falling from +344 Gt (2022) to −325 Gt (2026). In the Mass budget, the totals are summed per IMBIE basin, region and glacier
basin. It is display only.

### Save a figure

The **Save map as figure** section makes a picture of part of the map at a higher resolution than the screen, for a
paper or a slide. Click **Draw box** and click two corners, then pick the **Size**: 2, 4 or 8 times the
box's size on screen, one pixel per pixel of the data, or a width in inches (e.g. 6.5 in at 300 dpi is
1950 pixels across). The map is drawn again at that size, with everything shown on it (background,
coastlines, fronts, names, your shapes, a strain map or the swipe), so lines and labels are sharp and the
images are read from finer levels of the data, down to its full resolution (the note says when the figure
is finer than the data, whose pixels are then enlarged). **Format** is PNG, JPEG (smaller) or TIFF
(lossless, for journals that ask for it; it is also a GeoTIFF in the map's projection, so it opens in
place in QGIS or ArcGIS). **Color bar, scale bar and dates** labels it. The image
stores its dpi, so it comes in at its print size in Word, PowerPoint or LaTeX. **Save the .json
sidecar** then saves a .json beside it with the box, size, product, colors and a link that reopens the
viewer with the same view and box: click **Save figure** there to make it again (the link is also stored
in the image). Up to 8192 pixels a side and
16.7 million in all; flow particles are not drawn.

<a id="plot-style"></a>**Plot style** sets how the time-series and profile plots look, on screen and when saved with **Save
plot** (PNG) or **SVG** (vector, for Illustrator or Inkscape): the saved **Size** in mm or inches at 150, 300
or 600 dpi (left empty, the plot's size on screen), the **Font** (Atkinson Hyperlegible, Helvetica/Arial or
Times) and its size in pt, a multiplier for **Lines and markers** and the background (the screen's colors,
white, or transparent when saved) under **Both plots**; then, separately for the **Time-series plot** and the
**Profile plot**, the **Title** (at left or centered), the **x axis** and **y axis** labels (for the profile, the
**left y** and **right y** axes: the right one, El. (m), carries the elevation and bed), **Grid** and **Legend in
saved plot**, and for the profile the **Legend dates**: as on the time bar (2026-JJA, the default), start to end,
or the mid-date. An empty label field shows the automatic text in gray; click into it to start from that text.
The PNG stores its dpi, so it comes in at its print size. The settings last for the page: a reload starts from
the defaults (a plot's settings link carries its own), and **Reset** brings them back.

### 3D view and fly-throughs

**Show this map in 3D**, in the **3D view** section, drapes the map as shown (the data, overlays, lines and
points) over the surface elevation for the area on screen: the GrIMP DEM (30 m) in Greenland, or REMA v2.0
(32 m) in Antarctica, with its gaps filled from BedMachine's surface. It is a snapshot: after changing the
map, close it and show it again. Drag to turn it, right-drag to move it and scroll (or **+** and **−**) to
zoom, or type the **Azimuth** (the map direction it looks toward, 0 up the map), the **Tilt** (from straight
down) and the **Vertical ×** exaggeration. The view is made on a grid of 512 cells across (256 on a phone or
tablet); **Sharpen** makes it again at twice that detail for the part in sight.

**Show** picks what is drawn: the map on the surface, the surface colored by height, a see-through surface
over the BedMachine bed (set its **Surface opacity**, or **Raise surface** to lift it off the bed), the map on
the bed, or the bed colored by height. Tick **Flow traces** for white streaks that drift over the surface with
the ice of a velocity product.

<img src="Documents/images/3d-view.jpg" width="600" alt="Jakobshavn Isbræ's annual speed draped over the GrIMP DEM in the 3D view, ten times exaggerated">

For a fly-through, pick a preset path from the list (the west and east coasts, the NEGIS and a Jakobshavn,
Kangerlussuaq and Helheim loop in Greenland; Amundsen Sea to Siple Coast, Lambert Glacier and the Amery, the
East Antarctic ice shelves and Ronne to Ross in Antarctica), or click **Draw path**, click points on the
surface and click **Done**. The view is made again around the path. **Fly** then follows it at a set height
above the highest ice on the path, with a wider view, at ¼× to 4× speed; **Hide path** hides the line.
**Video** records the view for the seconds set, turning it by the angle set or flying along the path, as an
MP4 at 30 frames/s, made frame by frame so it runs smoothly even where the computer draws the view slowly
(recording then takes longer than the video); click it again to stop early. It is at most 2560 × 1440 pixels,
scaled down from the screen's full resolution. **PNG** saves a picture, and
**Share** copies a link that opens this 3D view, path and all. The 3D view is drawn with WebGL on the
computer's graphics card, so it is slow on one without.

### 7. Make an animation

Open **Animate time series**, draw a box around the area you want (the same box as the anomaly and
stack, or animate the whole image),
and click **Load frames**. Then **Play**, change the speed, or drag the slider through the frames.
Tick **Anomaly** to animate the change from the mean, and **Color bar** to label the frames. For
long series, set **At least N days between frames** to skip dates; fewer frames allow a sharper
animation.
**Save movie** writes an MP4 that plays in QuickTime, Windows Media Player, PowerPoint and
web browsers.

<img src="Documents/images/jakobshavn-anomaly.gif" align="right" width="320" alt="Animation of Jakobshavn Isbræ speed anomalies, 2014-15 to 2024-25">

Here is Jakobshavn Isbræ from 2014-15 to 2024-25, as each year's speed minus the 11-year mean,
with the range set to ±1500 m/yr: faster than average (red) in 2014-16, slower (blue) in 2016-19,
faster again in 2020-21, and close to or a little below average since.

<br clear="right">

![The animation panel with an anomaly frame of Jakobshavn Isbræ and its color bar](Documents/images/animation.jpg)

### 8. Download data

<img src="Documents/images/panel-download.png" align="right" width="300" alt="Download panel with asset checkboxes, crop box and download buttons">

Only GrIMP products download; for the other data drawn in the viewer, see
[Other data shown in the viewer](#other-data-shown-in-the-viewer).
Tick the files you want under **Assets** (for velocity: speed, components, errors and more), then:

- **Download this product's assets** saves the ticked assets of the product on the map (one file each), from NSIDC when NSIDC
  holds that version (the browser first shows the Earthdata login, then the file downloads) and from
  the viewer's copy otherwise. With **Crop to a box** it saves just the area you draw, at the resolution
  you choose (for a product at NSIDC it saves a download file for `grimpdownload` instead).
- **Save download file** covers every product in the time range, or just the ones you have picked,
  whole or cropped to your box. It saves a small `.grimp.yaml` file; download the data with the
  `grimpdownload` command (install once with `pip install git+https://github.com/fastice/grimpPolarViewer`):

  ```
  grimpdownload nsidc-0725-v6_2026-11-20.grimp.yaml --outDir jakobshavn
  ```

  Each file comes from NSIDC when NSIDC holds that version (the archived copy the DOI refers to; NSIDC
  asks once for a free [Earthdata login](https://urs.earthdata.nasa.gov/users/new)), otherwise from the
  viewer's copy. See [Documents/grimpDownload.md](Documents/grimpDownload.md).

<br clear="right">

<img src="Documents/images/panel-sites.png" align="right" width="300" alt="Download sites panel for TerraSAR-X glacier sites">

Small glacier-site products, such as the TerraSAR-X boxes, are downloaded whole, one site box per
download file: the dates of the displayed site in the time range, or dates you pick from one site
(tick them in the list, or **Shift-click** a box on the map).

<br clear="right">

![A TerraSAR-X glacier site at Jakobshavn Isbræ, picked for download](Documents/images/tsx.jpg)

#### Save for QGIS

**Save for QGIS** saves a file for QGIS (it does not start QGIS): a project (`.qgs`, open it in QGIS) or
a layer definition (`.qlr`, added to a project already open with *Layer > Add from Layer Definition
File*) whose layers read the products straight from Kopah as you look at them in QGIS; nothing is
downloaded.

- **Collections:** tick any of this hemisphere's collections; the one on the map is ticked to begin
  with. For the collection on the map the file takes the products ticked in the list at the bottom of
  the panel (none ticked: every product in the time range); for the others, their products whose dates
  start in the time bar's range when it is narrowed, otherwise all of them.
- **Assets:** tick any of them (vv, vx, vy, the errors, dT, the browse image). Each ticked asset goes in
  wherever a collection has it.
- **Layout:** a group per collection, with a group per asset inside it and the newest product on top.
  When the file opens only one layer is drawn: the newest product of the asset on the map, in the
  collection on the map (the other groups start unticked; tick one to see it).
- **Colors:** the asset on the map gets the map's color map and range (in every collection where it has
  the same unit); the others QGIS's own stretch.
- **Time:** each layer carries its product's dates, so QGIS's **Temporal Controller** can step through
  them; tick **Every layer on** for that.
- The project opens on the map's view, in its projection, and its metadata carries each data set's
  citation. QGIS connects to every layer when it opens a file (it reads only each file's header; pixels
  are read only for ticked layers, at the zoom shown), about a tenth of a second per layer: 77 layers
  opened in 5 s, 3,633 (every asset of all 519 six- and twelve-day products) in 6 minutes; the panel
  gives the number of layers before you save. QGIS 3.

### 9. Antarctica

Switch to **Southern** for Antarctic products, drawn with the South Pole at the center:

![NISAR radar mosaic of Antarctica, 25 m resolution](Documents/images/antarctica.jpg)

## Good to know

- **Sharing a view:** the address bar holds the collection you are looking at, so you can
  bookmark or share it. The browser's Back button returns to the previous collection.
- **Maintenance:** the data are stored on UW's Kopah storage, which is offline for maintenance on
  the second Tuesday of each month, 9 a.m.-5 p.m. Pacific (24 hours in January, April, July and
  October). The viewer will not load during those windows.
- **Usage counts:** the viewer counts its use with Google Analytics (no ads): which collections, sections
  and buttons are used and which file types are saved, never where you look or what you draw. Visitors in
  Europe are asked first; anyone can turn cookies off with the link under the maintenance note.
- **Hide controls** (top left of the map) gives the map the whole window.
- <a id="measure"></a>**Measure** (in the panel): **Distance** draws a line (click points, double-click to finish) and
  **Area** a polygon (click the corners, then the first one again or double-click). Each is labeled on
  the map with its true length or area on the WGS84 ellipsoid; the panel also gives the polar
  stereographic map's own value, which differs by the projection's scale. To edit one, drag a point to
  move it, drag a side to add a point there, or double-click (or Alt-click) a point to delete it; the
  label updates as you go. **Clear** removes them.
- <a id="digitize"></a>**Digitize** (in the panel): draw **Point**s, **Line**s, **Polygon**s, **Rectangle**s and
  **Circle**s; tick **Freehand** to draw lines and polygons by dragging (or hold Shift while
  drawing). A tool stays on, so you can draw several shapes, until you click **Stop**. Each shape is
  listed with a name you can change (by default its type and number: Point 1, Point 2, Line 1, ...),
  in a color of its own (shown beside the name; shapes and time-series points take different colors
  until there are more than eight, and a plotted shape's series is drawn in its color), its true length, or its area and perimeter, and a × to delete it; a long list scrolls to the
  newest shape. Once no tool is on, edit shapes as in Measure (drag a point to move it, drag a side
  to add one, double-click or Alt-click a point to delete it), drag a circle's edge to resize it,
  and move a whole shape by dragging inside it or Ctrl-dragging (⌘-dragging on a Mac) any shape,
  lines included. **Save GeoPackage** writes a `.gpkg` in the map's projection (EPSG:3413 or
  EPSG:3031, in meters), or in longitude and latitude (EPSG:4326) if **Save in** is set to that,
  with layers `points`, `lines` and `polygons` (circles saved as 64-sided polygons), each with its
  name, shape and true length or area on the WGS84 ellipsoid (points also get lat and lon), and what it
  was drawn on: `drawn_utc` (when), and the product on the map then (`source_collection`,
  `source_item`, `source_asset`, `source_start`, `source_end`, and `source_date`, its time-bar label
  such as 2026-JJA); it opens in QGIS, ArcGIS or GDAL. Type a **File name** to save under (`.gpkg` is added), or leave it empty
  for `grimpShapes_EPSG<code>_<date>.gpkg`.
  **Open GeoPackage** reads a `.gpkg` from QGIS, ArcGIS or this viewer (up to 50 MB, 5,000 shapes
  and 250,000 points; larger files are refused with a message, so simplify or clip them first). Its
  points, lines and polygons, multi-part or with holes and in any coordinate system the file
  defines, are moved into the map's projection and added to the list, named from a `name` field
  if there is one; shapes in the other hemisphere go with that hemisphere's map. They are edited
  like drawn ones, and saved again in layers of the same names with all their fields and fids.
  Curved shapes and rows with no shape are left out, heights (Z) and measures (M) are dropped, and
  only feature layers are read (not styles, rasters or plain tables). The file name box takes the
  opened file's name. The shapes are kept separately for each hemisphere until the page is closed.
  **stats** beside a polygon, rectangle or circle gives the statistics of the image on the map
  inside it: mean, standard deviation, median, minimum, 5th and 95th percentiles and maximum, the
  pixel count and size, the share of the shape with data, and a histogram (over the 5–95% range
  widened by a fifth each way; the end bars collect the rest). They are read like a plotted shape
  (pixel centers inside it, at the finest overview that keeps it under 100,000 pixels) and redone
  when you pick another date or product or edit the shape, until you click **Close**.
- **Phones and tablets:** the controls sit below the map; hide them for a full-screen map. Tap the
  map to read a value.
- **Pixel size:** the label beside the scale bar gives the size of the pixels on the map: a coarser
  overview when zoomed out, then the product's full resolution as you zoom in (and the grid of an
  anomaly, stack or animation while one is shown). It turns amber once you have zoomed in past full
  resolution, where further zooming only enlarges the pixels.
- **Resolution of anomalies, stacks and animations:** whole ice sheets are shown at a coarser
  level; draw a box to work at full resolution.
- **Long point extractions take time:** each point reads one file per date, or five for speed with
  **Error bars** ticked (one point over the 516 six-day windows with error bars, 2,580 files, takes
  about a minute). Narrow the time range for many points.
- **Points can't be placed under the timeline** (its faint box takes the clicks); pan the map instead.

## Using your own data

Any public collection of cloud-optimized GeoTIFFs with a stac-geoparquet catalog can be opened in
the viewer, in Greenland (EPSG:3413) or Antarctic (EPSG:3031) polar stereographic. Type the catalog
link into **Catalog URL**, or put it after `?href=`:

```
https://s3.kopah.uw.edu/ianj-grimp/public/viewer/index.html?href=<your catalog URL>
```

To look at data that is not online, or not public, click **Open a folder** under Catalog URL and pick a
folder on your computer holding a catalog (`.parquet`) and its GeoTIFFs: the files are read in your
browser and nothing is uploaded. Each asset is matched to a file in the folder by its file name, so the
catalog's hrefs can be URLs or bare file names; an asset whose file is not in the folder is read from
its URL. A catalog open from a folder cannot be shared as a link, since the files are only on your
computer.

[Documents/grimpPolarViewer.md](Documents/grimpPolarViewer.md) describes the catalog format, how
to make one, how to host the files, and how the viewer works.

## For maintainers

Publishing new data, deploying the viewer, the repository layout and the design are covered in
[Documents/grimpPolarViewer.md](Documents/grimpPolarViewer.md).

## Acknowledgments

The products in the viewer were made with the NASA MEaSUREs Greenland Ice Sheet Mapping Project (GrIMP)
workflow, using one or more of the following:

- NISAR data processed by NASA/JPL-Caltech, archived at the ASF DAAC
- Copernicus Sentinel-1 data processed by ESA, archived at the ASF DAAC
- TerraSAR-X/TanDEM-X data processed and archived by DLR
- Landsat 8/9 data processed and archived by USGS

### Other data shown in the viewer

These are display-only: the viewer does not download them. Get them from their distributors:

- Glacier fronts: NSIDC-0642 v2, MEaSUREs Annual Greenland Outlet Glacier Terminus Positions from SAR
  Mosaics, <https://doi.org/10.5067/ESFWE11AVFKW>.
- Greenland glacier names: Bjørk, A. A., et al. (2015), Brief communication: Getting Greenland's glaciers
  right, a new data set of all official Greenlandic glacier names, *The Cryosphere*, 9, 2215-2218,
  <https://doi.org/10.5194/tc-9-2215-2015>.
- Antarctic grounding line, ice shelves, IMBIE basins and glacier basins, from the University of California, Irvine (UCI AIV):
  NSIDC-0709 v2, MEaSUREs Antarctic Boundaries for IPY 2007-2009 from Satellite Radar, <https://doi.org/10.5067/AXE4121732AD>.
- Greenland glacier basins, from the University of California, Irvine (UCI): Mouginot, J. and Rignot, E. (2019), Glacier catchments/basins for the Greenland Ice
  Sheet, Dryad, <https://doi.org/10.7280/D1WT11> (used in Mouginot et al. (2019), Forty-six years of Greenland
  Ice Sheet mass balance from 1972 to 2018, *PNAS*, 116, 9239-9244, <https://doi.org/10.1073/pnas.1904242116>).
- Amundsen Sea grounding lines (dated), from the University of California, Irvine (UCI AIV): NSIDC-0498 v2.1, MEaSUREs Antarctic Grounding Line from Differential Satellite Radar Interferometry, <https://doi.org/10.5067/IKBWW4RYHF1Q>.
- Antarctic place names: Secretariat SCAR (1992, updated 2025), Composite Gazetteer of Antarctica,
  Scientific Committee on Antarctic Research, <https://placenames.aq/>.
- ITS_LIVE velocities for comparison in the time series and profile plots: velocity data generated using
  auto-RIFT (Gardner et al., 2018) and provided by the NASA MEaSUREs ITS_LIVE project,
  <https://its-live.jpl.nasa.gov/> (image-pair datacubes, version 2). Annual mosaics: Gardner, A. S.,
  Fahnestock, M., Greene, C. A., Kennedy, J. H., Liukis, M., López, L. A. & Scambos, T. (2025), MEaSUREs
  ITS_LIVE Regional Glacier and Ice Sheet Surface Velocities, Version 2 (NSIDC-0776), NASA NSIDC DAAC,
  <https://doi.org/10.5067/JQ6337239C96>. Gardner, A. S., et al. (2018), Increased West Antarctic and
  unchanged East Antarctic ice discharge over the last 7 years, *The Cryosphere*, 12, 521-547,
  <https://doi.org/10.5194/tc-12-521-2018>.
- Surface mass balance and ablation (MAR): Fettweis, X., MARv3.14 ERA5 monthly outputs on the 1 km ISMIP6 Greenland grid,
  University of Liège, <http://ftp.climato.be/fettweis/MARv3.14/Greenland/ERA5-1km-monthly/>; Fettweis, X., et al. (2017),
  Reconstructions of the 1900-2015 Greenland ice sheet surface mass balance using the regional climate MAR model,
  *The Cryosphere*, 11, 1015-1033, <https://doi.org/10.5194/tc-11-1015-2017>; summed by year for the viewer.
  Antarctica: Fettweis, X., MARv3.14.3 ERA5 daily outputs on the 25 km Antarctic grid, University of Liège,
  <http://ftp.climato.be/fettweis/MARv3.14/Antarctica/>; Kittel, C., et al. (2021), Diverging future surface mass balance
  between the Antarctic ice shelves and grounded ice sheet, *The Cryosphere*, 15, 1215-1236,
  <https://doi.org/10.5194/tc-15-1215-2021>.
- Surface mass balance (RACMO, Antarctica): van Dalum, C., van de Berg, W. J., van den Broeke, M., and Hofsteenge, M.,
  Monthly RACMO2.4p1 data for Antarctica (11 km) for SMB, SEB and near-surface variables (1960-August 2026), Zenodo,
  <https://doi.org/10.5281/zenodo.24194681>; van Dalum, C. T., et al. (2025), The surface mass balance and near-surface
  climate of the Antarctic ice sheet in RACMO2.4p1, *The Cryosphere*, 19, 4061-4090, <https://doi.org/10.5194/tc-19-4061-2025>.
- Height change: Smith, B., et al., ATLAS/ICESat-2 L3B Gridded Antarctic and Arctic Land Ice Height Change (ATL15),
  NSIDC, <https://doi.org/10.5067/ATLAS/ATL15.004>; the viewer shows release 006, provided by B. Smith
  (University of Washington), who also provided the firn-air and bedrock corrections for the mass change.
- Firn air (ICESat-2 mass change): Medley, B., Neumann, T., Zwally, H. J., Smith, B. E., and Stevens, C. M., NASA GSFC
  Firn Densification Model version 1.2.1 (GSFC-FDMv1.2.1) for the Greenland and Antarctic Ice Sheets, Zenodo,
  <https://doi.org/10.5281/zenodo.17177289>; the viewer uses a run extended to July 2026.
- Ice thickness, bed and surface (also the thickness for the flux-gate discharge): Morlighem, M., et al., IceBridge
  BedMachine Greenland, Version 7, NSIDC, <https://doi.org/10.5067/7U2049INNRMP>, and MEaSUREs BedMachine Antarctica,
  Version 4, NSIDC, <https://doi.org/10.5067/POJQI54A45HX>. Morlighem, M., et al. (2017), BedMachine v3: Complete bed
  topography and ocean bathymetry mapping of Greenland from multibeam echo sounding combined with mass conservation,
  *Geophysical Research Letters*, 44, 11051-11061, <https://doi.org/10.1002/2017GL074954>. Morlighem, M., et al. (2020),
  Deep glacial troughs and stabilizing ridges unveiled beneath the margins of the Antarctic ice sheet, *Nature
  Geoscience*, 13, 132-137, <https://doi.org/10.1038/s41561-019-0510-8>.
- Basemap (Blue Marble shaded relief and bathymetry, coastlines outside Antarctica; in Antarctica, Coastlines
  draws the NSIDC-0709 grounding line and the GrIMP ice-mask front instead): we acknowledge the use of imagery
  provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science
  Data and Information System (ESDIS), <https://www.earthdata.nasa.gov/gibs>.

### Software

The viewer is built with the open-source libraries OpenLayers, geotiff.js, proj4js, hyparquet,
zarrita, mp4-muxer and qrcode-generator.
