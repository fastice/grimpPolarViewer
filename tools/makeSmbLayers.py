"""Build the viewer's Greenland surface mass balance collection (display only: not a GrIMP product).

    cog      RacmoDS-AvgSMB-YYYY.tif and RacmoDS-Runoff-YYYY.tif (m w.e./yr on the 1 km GrIMP grid, 0 off the GIMP
             ice mask) -> one float32 COG each per year, no data off the ice (where the SMB is 0; runoff is 0 on
             much of the ice), averaged overviews
    catalog  the stac-geoparquet catalog, one calendar-year item with assets smb and runoff, for the COGs as
             uploaded under baseUrl

The annual grids are RACMO2.3p2 (ERA5, 5.5 km, Noel et al., Zenodo 10.5281/zenodo.19254871) summed over each
calendar year and statistically downscaled to 1 km with the local SMB-elevation (runoff-elevation) gradient
(/Volumes/insar10/ian/SMB/RACMO2.3p2-ERA5-1940-2025/annualDownscaled/downscaleRacmo.py).

    python makeSmbLayers.py cog /Volumes/insar10/ian/SMB/RACMO2.3p2-ERA5-1940-2025/annualDownscaled /Volumes/insar1/ian/viewerLayers/cogs/smb
    python makeSmbLayers.py catalog /Volumes/insar1/ian/viewerLayers/cogs/smb https://s3.kopah.uw.edu/ianj-grimp/public/display/racmo-smb
    python makeSmbLayers.py catalog /Volumes/insar1/ian/viewerLayers/cogs/mar-smb https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb --model mar
"""
import argparse
import asyncio
import glob
import os
import re

import rustac
from osgeo import gdal

from makeGrimpLayers import cogOptions, stacItem

gdal.UseExceptions()
noData = -9999.


# model: (file name prefix, collection, description, second asset, resolution); MAR's COGs come from makeMarLayers.py,
# the Antarctic ones (-ant) from makeAntSmbLayers.py. MAR's second asset is the ablation (runoff + evaporation/sublimation),
# RACMO's the runoff (Greenland) or ablation (Antarctica)
models = {'racmo': ('RACMO2.3p2', 'racmo-smb', 'RACMO2.3p2 ERA5, downscaled to 1 km', 'runoff', '1km'), 'mar': ('MARv3.14', 'mar-smb', 'MARv3.14 ERA5, 1 km', 'ablation', '1km'),
          'mar-ant': ('MARv3.14', 'mar-smb-ant', 'MARv3.14 ERA5 Antarctica, 25 km, on a 5 km grid', 'ablation', '5km'),
          'racmo-ant': ('RACMO2.4p1', 'racmo-smb-ant', 'RACMO2.4p1 ERA5 Antarctica, 11 km, on a 5 km grid', 'ablation', '5km')}


def cogName(year, kind='SMB', model='racmo'):
    return f'{models[model][0]}_ERA5_{kind}_{models[model][4]}_{year}.tif'


def makeCogs(srcDir, outDir):
    os.makedirs(outDir, exist_ok=True)
    for src in sorted(glob.glob(os.path.join(srcDir, 'RacmoDS-AvgSMB-[0-9][0-9][0-9][0-9].tif'))):
        year = re.search(r'(\d{4})\.tif$', src).group(1)
        ds = gdal.Open(src)
        smb = ds.GetRasterBand(1).ReadAsArray()
        for kind, path in [('SMB', src), ('runoff', src.replace('AvgSMB', 'Runoff'))]:
            if not os.path.exists(path):
                continue
            a = gdal.Open(path).ReadAsArray()
            a[smb == 0] = noData
            mem = gdal.GetDriverByName('MEM').Create('', ds.RasterXSize, ds.RasterYSize, 1, gdal.GDT_Float32)
            mem.SetGeoTransform(ds.GetGeoTransform())
            mem.SetProjection(ds.GetProjection())
            mem.GetRasterBand(1).WriteArray(a)
            mem.GetRasterBand(1).SetNoDataValue(noData)
            mem.GetRasterBand(1).SetUnitType('m w.e./yr')
            out = os.path.join(outDir, cogName(year, kind))
            gdal.Translate(out, mem, options=cogOptions + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])
            print(out, flush=True)


def makeCatalog(cogDir, baseUrl, model='racmo'):
    items, (_, coll, what, second) = [], models[model][:4]
    for cog in sorted(glob.glob(os.path.join(cogDir, cogName('[0-9]' * 4, model=model)))):
        year = re.search(r'_(\d{4})\.tif$', cog).group(1)
        item = None
        for key, kind in [('smb', 'SMB'), (second, second)]:
            one = stacItem(os.path.join(cogDir, cogName(year, kind, model)), baseUrl.rstrip('/'), coll, os.path.basename(cog)[:-4], f'{year}-01-01',
                           f'{year}-12-31', key, f'{kind}, m w.e./yr ({what})')
            one.assets[key].extra_fields['raster:bands'][0]['unit'] = 'm w.e./yr'
            if item is None:
                item = one
            else:
                item.add_asset(key, one.assets[key])
        items.append(item.to_dict())

    async def write():
        await rustac.write(os.path.join(cogDir, f'{coll}.parquet'), items)
    asyncio.run(write())
    print(f'{len(items)} items -> {cogDir}/{coll}.parquet')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('step', choices=['cog', 'catalog'])
    parser.add_argument('source', help='annual grid directory (cog) or COG directory (catalog)')
    parser.add_argument('dest', help='COG output directory (cog) or public base URL (catalog)')
    parser.add_argument('--model', choices=list(models), default='racmo', help='catalog: the model whose COGs to list')
    args = parser.parse_args()
    if args.step == 'cog':
        makeCogs(args.source, args.dest)
    else:
        makeCatalog(args.source, args.dest, args.model)


if __name__ == '__main__':
    main()
