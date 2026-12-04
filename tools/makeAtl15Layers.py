"""Build the viewer's ICESat-2 ATL15 height-change collections (display only: not GrIMP products) from the gridded
ATL15 NetCDF (Smith et al.; e.g. release 006 Greenland, monthly at 2.5 km, quarterly at 1 km).

    cog      every epoch of group delta_h -> COGs of delta_h (dh: height change from the Jan 1, 2020 datum
             surface) and delta_h_sigma (dh_sigma), m, no data where the product has none
    catalog  the stac-geoparquet catalog, one item per epoch (start = end = the epoch), for the COGs as
             uploaded under baseUrl
    totals   <name>-basinTotals.json beside the catalog: per epoch, for each basin of src/data/greenlandBasins.json,
             each Mouginot and Rignot region and the whole grid, the volume change (km3, dh times the product's
             ice_area summed over the cells whose centers are inside) for the viewer's Basin totals

    python makeAtl15Layers.py cog .../0332_v2/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
    python makeAtl15Layers.py catalog .../ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo \\
        https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo
    python makeAtl15Layers.py totals .../ATL15_GL_0332_1mo_2.5km_006_02.nc /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo \\
        ../src/data/greenlandBasins.json /Volumes/insar9/ian/Sentinel1/GreenlandBasins_Mouginot2019/Greenland_Basins_PS_v1.4.2.shp
"""
import argparse
import asyncio
import datetime
import json
import os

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


def cogName(ncFile, key, day):
    return f"{os.path.basename(ncFile)[:-3]}_{key}_{day.isoformat()}.tif"


def collection(ncFile):
    b = os.path.basename(ncFile)  # ATL15_GL_0332_1mo_2.5km_006_02.nc
    return f"atl15-{b.split('_')[1].lower()}-{b.split('_')[3]}"


def makeCogs(ncFile, outDir):
    os.makedirs(outDir, exist_ok=True)
    nc = netCDF4.Dataset(ncFile)
    g = nc['delta_h']
    x, y = g['x'][:], g['y'][:]
    dx, dy = x[1] - x[0], y[1] - y[0]
    flip = dy > 0  # rows north first in the COG
    gt = (x[0] - dx / 2, dx, 0, (y[-1] if flip else y[0]) + abs(dy) / 2, 0, -abs(dy))
    for k, day in enumerate(epochs(nc)):
        for key, var, _ in assets:
            a = np.ma.filled(g[var][k].astype(np.float32), noData)
            a[~np.isfinite(a) | (np.abs(a) > 1e30)] = noData
            if flip:
                a = a[::-1]
            mem = gdal.GetDriverByName('MEM').Create('', a.shape[1], a.shape[0], 1, gdal.GDT_Float32)
            mem.SetGeoTransform(gt)
            mem.GetRasterBand(1).WriteArray(a)
            mem.GetRasterBand(1).SetNoDataValue(noData)
            mem.GetRasterBand(1).SetUnitType('m')
            gdal.Translate(os.path.join(outDir, cogName(ncFile, key, day)), mem,
                           options=cogOptions + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])
        print(day, flush=True)


def makeCatalog(ncFile, cogDir, baseUrl):
    nc, items = netCDF4.Dataset(ncFile), []
    res = os.path.basename(ncFile).split('_')[4]
    for day in epochs(nc):
        item = None
        for key, _, title in assets:
            one = stacItem(os.path.join(cogDir, cogName(ncFile, key, day)), baseUrl.rstrip('/'), collection(ncFile),
                           f"{os.path.basename(ncFile)[:-3]}_{day.isoformat()}", day.isoformat(), day.isoformat(), key, f'{title} ({res})')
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


def makeTotals(ncFile, cogDir, basinFile, shapefile):
    nc = netCDF4.Dataset(ncFile)
    g = nc['delta_h']
    x, y = g['x'][:], g['y'][:]
    xx, yy = np.meshgrid(x, y)
    basins = json.load(open(basinFile))['basins']
    names = basinNames(shapefile, len(basins))
    pts = np.column_stack([xx.ravel(), yy.ravel()])
    masks = []
    for b in basins:
        inside = np.zeros(len(pts), bool)
        for r in b[1:]:
            inside ^= Path(np.array(r).reshape(-1, 2)).contains_points(pts)
        masks.append(inside.reshape(xx.shape))
    regions = sorted({r for _, r in names if r})
    days = epochs(nc)
    sheet, perBasin, perRegion = [], [[] for _ in basins], {r: [] for r in regions}
    for k in range(len(days)):
        dh = np.ma.filled(g['delta_h'][k].astype(np.float64), np.nan)
        area = np.ma.filled(g['ice_area'][k].astype(np.float64), 0.)
        dv = np.where(np.isfinite(dh) & (np.abs(dh) < 1e30), dh, 0.) * area * 1e-9  # km3
        sheet.append(round(dv.sum(), 3))
        tot = [dv[m].sum() for m in masks]
        for j, t in enumerate(tot):
            perBasin[j].append(round(t, 4))
        for r in regions:
            perRegion[r].append(round(sum(t for t, (_, rr) in zip(tot, names) if rr == r), 3))
        print(days[k], f'grid {sheet[-1]:.1f} km3', flush=True)
    out = {'unit': 'km3', 'what': 'volume change since Jan 1, 2020 (ICESat-2 ATL15 height change times ice area)',
           'basinFile': 'data/greenlandBasins.json', 'times': [d.isoformat() for d in days], 'all': sheet,
           'allName': 'all of Greenland (the product grid)', 'regions': perRegion,
           'basins': [{'name': n, 'region': r, 'total': t} for (n, r), t in zip(names, perBasin)]}
    name = os.path.join(cogDir, f'{collection(ncFile)}-basinTotals.json')
    with open(name, 'w') as fp:
        json.dump(out, fp, separators=(',', ':'))
    print(f'{len(basins)} basins, {len(days)} epochs -> {name}')


def makeMassCatalog(ncFile, cogDir, baseUrl, res='2.5km'):
    """The catalog of the mass-change COGs of makeAtl15MassGrid.py (firn-air corrected, kg/m2 = mm w.e., per true area;
    assets mass and massfacsigma; res 2.5km or 10km), one item per epoch of ncFile (the monthly product):
    atl15-gl-1mo-mass."""
    nc, items, coll = netCDF4.Dataset(ncFile), [], collection(ncFile) + '-mass'
    for day in epochs(nc):
        item = None
        for key, title in [('mass', f'mass change since 2020.0, firn-air corrected (kg/m2 = mm w.e., {res})'),
                           ('massfacsigma', f'firn-air error of the mass change (kg/m2, {res})')]:
            cog = os.path.join(cogDir, f'ATL15_GL_0332_1mo_{res}_006_02_{key}_{day.isoformat()}.tif')
            one = stacItem(cog, baseUrl.rstrip('/'), coll, f'ATL15_GL_0332_1mo_{res}_006_02_mass_{day.isoformat()}', day.isoformat(), day.isoformat(), key, title)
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
