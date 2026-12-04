"""Build the viewer's ICESat-2 ATL15 height-change collections (display only: not GrIMP products) from the gridded
ATL15 NetCDF (Smith et al.; e.g. release 006 Greenland, monthly at 2.5 km, quarterly at 1 km). ncFile is one file,
or a quoted glob of tiles mosaicked into one grid (Antarctica's quadrants A1-A4, named AA in the outputs; the tiles
share their edge rows and columns, which take the first tile's values).

    cog      every epoch of group delta_h -> COGs of delta_h (dh: height change from the Jan 1, 2020 datum
             surface) and delta_h_sigma (dh_sigma), m, no data where the product has none
    catalog  the stac-geoparquet catalog, one item per epoch (start = end = the epoch), for the COGs as
             uploaded under baseUrl
    totals   <name>-basinTotals.json beside the catalog: per epoch, for each basin of src/data/greenlandBasins.json,
             each Mouginot and Rignot region and the whole grid, the volume change (km3, dh times the product's
             ice_area summed over the cells whose centers are inside) for the viewer's Basin totals; Antarctica:
             the basins and glacierBasins of src/data/antarcticBoundaries.json, their regions taken from an SMB
             totals JSON (makeAntSmbLayers.py) in place of the shapefile, and the grounded ice sheet (the basins)

    python makeAtl15Layers.py cog .../0332_v2/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
    python makeAtl15Layers.py catalog .../ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo \\
        https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo
    python makeAtl15Layers.py totals .../ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo \\
        ../src/data/greenlandBasins.json /Volumes/insar9/ian/Sentinel1/GreenlandBasins_Mouginot2019/Greenland_Basins_PS_v1.4.2.shp
    python makeAtl15Layers.py cog '.../0332_v2/south_monthly/A?/ATL15_A?_0332_1mo_2.5km_006_03.nc' /Volumes/insar1/ian/viewerLayers/cogs/atl15-aa-1mo
    python makeAtl15Layers.py totals '.../south_monthly/A?/ATL15_A?_0332_1mo_2.5km_006_03.nc' /Volumes/insar1/ian/viewerLayers/cogs/atl15-aa-1mo \\
        ../src/data/antarcticBoundaries.json racmo-smb-ant-basinTotals.json
"""
import argparse
import asyncio
import datetime
import glob
import json
import os
import re

import netCDF4
import numpy as np
import rustac
from matplotlib.path import Path
from osgeo import gdal

from makeGrimpLayers import cogOptions, stacItem
from makeSmbBasinTotals import basinNames

gdal.UseExceptions()
noData = -9999.
assets = [('dh', 'delta_h', 'height change from Jan 1, 2020 (m)'), ('dh_sigma', 'delta_h_sigma', 'height change uncertainty (m)')]


def epochs(nc):
    t = nc['delta_h']['time'][:]
    return [datetime.date(2018, 1, 1) + datetime.timedelta(days=float(d)) for d in t]


def prefix(ncFile):
    """The outputs' name: the file's (ATL15_GL_0332_1mo_2.5km_006_02), or for tiles their mosaic's (ATL15_AA_...)."""
    return re.sub(r'^ATL15_A\d_', 'ATL15_AA_', os.path.basename(sorted(glob.glob(ncFile))[0])[:-3])


def cogName(ncFile, key, day):
    return f"{prefix(ncFile)}_{key}_{day.isoformat()}.tif"


def collection(ncFile):
    b = prefix(ncFile)  # ATL15_GL_0332_1mo_2.5km_006_02
    return f"atl15-{b.split('_')[1].lower()}-{b.split('_')[3]}"


def openGrid(ncFile):
    """The product's datasets (one file, or the tiles of a glob), its grid's x and y (increasing, as ATL15's are) and
    where each dataset's first column and row fall in it."""
    ncs = [netCDF4.Dataset(f) for f in sorted(glob.glob(ncFile))]
    xs, ys = [n['delta_h']['x'][:] for n in ncs], [n['delta_h']['y'][:] for n in ncs]
    d = xs[0][1] - xs[0][0]
    assert all(a[1] > a[0] for a in xs + ys)
    x = np.arange(min(a[0] for a in xs), max(a[-1] for a in xs) + d / 2, d)
    y = np.arange(min(a[0] for a in ys), max(a[-1] for a in ys) + d / 2, d)
    return ncs, x, y, [(int(round((a[0] - x[0]) / d)), int(round((b[0] - y[0]) / d))) for a, b in zip(xs, ys)]


def layer(G, var, k):
    """Epoch k of a delta_h group variable on the grid of openGrid, NaN where there is none."""
    ncs, x, y, at = G
    out = np.full((len(y), len(x)), np.nan)
    for n, (c, r) in zip(ncs, at):
        a = np.ma.filled(n['delta_h'][var][k].astype(np.float64), np.nan)
        a[np.abs(a) > 1e30] = np.nan
        s = out[r:r + a.shape[0], c:c + a.shape[1]]
        s[np.isnan(s)] = a[np.isnan(s)]
    return out


def makeCogs(ncFile, outDir):
    os.makedirs(outDir, exist_ok=True)
    G = openGrid(ncFile)
    x, y = G[1], G[2]
    dx, dy = x[1] - x[0], y[1] - y[0]
    gt = (x[0] - dx / 2, dx, 0, y[-1] + dy / 2, 0, -dy)  # rows north first in the COG
    epsg = 'EPSG:3031' if '_AA_' in prefix(ncFile) else 'EPSG:3413'
    opts = [o if o != 'EPSG:3413' else epsg for o in cogOptions]  # cogOptions assigns Greenland's projection
    for k, day in enumerate(epochs(G[0][0])):
        for key, var, _ in assets:
            a = layer(G, var, k).astype(np.float32)[::-1]
            a[~np.isfinite(a)] = noData
            mem = gdal.GetDriverByName('MEM').Create('', a.shape[1], a.shape[0], 1, gdal.GDT_Float32)
            mem.SetGeoTransform(gt)
            mem.GetRasterBand(1).WriteArray(a)
            mem.GetRasterBand(1).SetNoDataValue(noData)
            mem.GetRasterBand(1).SetUnitType('m')
            gdal.Translate(os.path.join(outDir, cogName(ncFile, key, day)), mem,
                           options=opts + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])
        print(day, flush=True)


def makeCatalog(ncFile, cogDir, baseUrl):
    nc, items = netCDF4.Dataset(sorted(glob.glob(ncFile))[0]), []
    res = prefix(ncFile).split('_')[4]
    for day in epochs(nc):
        item = None
        for key, _, title in assets:
            one = stacItem(os.path.join(cogDir, cogName(ncFile, key, day)), baseUrl.rstrip('/'), collection(ncFile),
                           f"{prefix(ncFile)}_{day.isoformat()}", day.isoformat(), day.isoformat(), key, f'{title} ({res})')
            one.assets[key].extra_fields['raster:bands'][0]['unit'] = 'm'
            if item is None:
                item = one
            else:
                item.add_asset(key, one.assets[key])
        d = item.to_dict()
        d['properties']['end_datetime'] = d['properties']['start_datetime']  # an epoch, not a day
        items.append(d)
    name = os.path.join(cogDir, f'{collection(ncFile)}.parquet')

    async def write():
        await rustac.write(name, items)
    asyncio.run(write())
    print(f'{len(items)} items -> {name}')


def insideMasks(basins, xx, yy):
    """Per basin ([name, ring, ...], inside an odd number of its rings) the cells whose centers are inside."""
    masks = []
    for b in basins:
        inside = np.zeros(xx.shape, bool)
        for r in b[1:]:
            r = np.array(r).reshape(-1, 2)
            box = (xx >= r[:, 0].min()) & (xx <= r[:, 0].max()) & (yy >= r[:, 1].min()) & (yy <= r[:, 1].max())
            inside[box] ^= Path(r).contains_points(np.column_stack([xx[box], yy[box]]))
        masks.append(inside)
    return masks


def makeTotals(ncFile, cogDir, basinFile, shapefile):
    G = openGrid(ncFile)
    xx, yy = np.meshgrid(G[1], G[2])
    bounds = json.load(open(basinFile))
    ant = 'glacierBasins' in bounds
    if ant:  # names and regions as the SMB totals have them
        smb = json.load(open(shapefile))
        names = [(b['name'], b['region']) for b in smb['basins']]
        gNames = [(b['name'], b['region']) for b in smb['glacierBasins']]
        assert len(names) == len(bounds['basins']) and len(gNames) == len(bounds['glacierBasins'])
    else:
        names = basinNames(shapefile, len(bounds['basins']))
    masks = insideMasks(bounds['basins'], xx, yy)
    gMasks = insideMasks(bounds['glacierBasins'], xx, yy) if ant else []
    regions = sorted({r for _, r in names if r})
    days = epochs(G[0][0])
    sheet, perBasin, perGlacier, perRegion = [], [[] for _ in masks], [[] for _ in gMasks], {r: [] for r in regions}
    for k in range(len(days)):
        dh, area = layer(G, 'delta_h', k), layer(G, 'ice_area', k)
        dv = np.where(np.isfinite(dh) & np.isfinite(area), dh * area, 0.) * 1e-9  # km3
        tot = [dv[m].sum() for m in masks]
        sheet.append(round(sum(tot) if ant else dv.sum(), 3))
        for j, t in enumerate(tot):
            perBasin[j].append(round(t, 4))
        for j, m in enumerate(gMasks):
            perGlacier[j].append(round(dv[m].sum(), 4))
        for r in regions:
            perRegion[r].append(round(sum(t for t, (_, rr) in zip(tot, names) if rr == r), 3))
        print(days[k], f'{"ice sheet" if ant else "grid"} {sheet[-1]:.1f} km3', flush=True)
    out = {'unit': 'km3', 'what': 'volume change since Jan 1, 2020 (ICESat-2 ATL15 height change times ice area)',
           'basinFile': f'data/{os.path.basename(basinFile)}', 'times': [d.isoformat() for d in days], 'all': sheet,
           'allName': 'the grounded ice sheet (the MEaSUREs basins, islands included)' if ant else 'all of Greenland (the product grid)',
           'regions': perRegion, 'basins': [{'name': n, 'region': r, 'total': t} for (n, r), t in zip(names, perBasin)]}
    if ant:
        out['glacierBasins'] = [{'name': n, 'region': r, 'total': t} for (n, r), t in zip(gNames, perGlacier)]
    name = os.path.join(cogDir, f'{collection(ncFile)}-basinTotals.json')
    with open(name, 'w') as fp:
        json.dump(out, fp, separators=(',', ':'))
    print(f'{len(masks) + len(gMasks)} basins, {len(days)} epochs -> {name}')


def makeMassCatalog(ncFile, cogDir, baseUrl, res='2.5km'):
    """The catalog of the mass-change COGs of makeAtl15MassGrid.py (firn-air corrected, kg/m2 = mm w.e., per true area;
    assets mass and massfacsigma; res 2.5km or 10km), one item per epoch of ncFile (the monthly 2.5 km product):
    atl15-gl-1mo-mass, atl15-aa-1mo-mass."""
    nc, items, coll = netCDF4.Dataset(sorted(glob.glob(ncFile))[0]), [], collection(ncFile) + '-mass'
    pre = prefix(ncFile).replace('_2.5km_', f'_{res}_')
    for day in epochs(nc):
        item = None
        for key, title in [('mass', f'mass change since 2020.0, firn-air corrected (kg/m2 = mm w.e., {res})'),
                           ('massfacsigma', f'firn-air error of the mass change (kg/m2, {res})')]:
            cog = os.path.join(cogDir, f'{pre}_{key}_{day.isoformat()}.tif')
            one = stacItem(cog, baseUrl.rstrip('/'), coll, f'{pre}_mass_{day.isoformat()}', day.isoformat(), day.isoformat(), key, title)
            one.assets[key].extra_fields['raster:bands'][0]['unit'] = 'kg/m2'
            if item is None:
                item = one
            else:
                item.add_asset(key, one.assets[key])
        d = item.to_dict()
        d['properties']['end_datetime'] = d['properties']['start_datetime']  # an epoch, not a day
        items.append(d)
    name = os.path.join(cogDir, f'{coll}.parquet')

    async def write():
        await rustac.write(name, items)
    asyncio.run(write())
    print(f'{len(items)} items -> {name}')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('step', choices=['cog', 'catalog', 'masscatalog', 'totals'])
    parser.add_argument('ncFile')
    parser.add_argument('cogDir')
    parser.add_argument('more', nargs='*', help='catalog: base URL; masscatalog: base URL [res, 2.5km]; totals: basin file, shapefile')
    args = parser.parse_args()
    if args.step == 'cog':
        makeCogs(args.ncFile, args.cogDir)
    elif args.step == 'catalog':
        makeCatalog(args.ncFile, args.cogDir, *args.more)
    elif args.step == 'masscatalog':
        makeMassCatalog(args.ncFile, args.cogDir, *args.more)
    else:
        makeTotals(args.ncFile, args.cogDir, *args.more)


if __name__ == '__main__':
    main()
