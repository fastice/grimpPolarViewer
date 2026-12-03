"""Build the viewer's BedMachine collections (display only: not GrIMP products), one item per ice sheet.

    cog      thickness, bed, surface, errbed and mask from the BedMachine NetCDF -> COGs. Thickness is no data
             off the ice (mask ocean or ice-free land), surface over the ocean; the mask keeps BedMachine's
             values (0 ocean, 1 ice-free land, 2 grounded ice, 3 floating ice, 4 Lake Vostok) as classes.
    catalog  the stac-geoparquet catalog, for the COGs as uploaded under baseUrl

    python makeBedMachine.py cog greenland /Volumes/insar1/ian/viewerLayers/raw/bedmachine/BedMachineGreenland-v7.nc /Volumes/insar1/ian/viewerLayers/cogs/bedmachine-greenland
    python makeBedMachine.py catalog greenland /Volumes/insar1/ian/viewerLayers/cogs/bedmachine-greenland https://s3.kopah.uw.edu/ianj-grimp/public/display/bedmachine-greenland/v7

Elevations (bed, surface) are BedMachine's, relative to the EIGEN-6C4 geoid.
"""
import argparse
import asyncio
import os

import numpy as np
import rustac
from osgeo import gdal

from makeGrimpLayers import cogOptions, stacItem

gdal.UseExceptions()
noData = -9999
sheets = {
    'greenland': {'epsg': 3413, 'version': 'v7', 'name': 'BedMachineGreenland_v7', 'dates': ('1988-01-01', '2019-05-16'), 'res': 150},
    'antarctica': {'epsg': 3031, 'version': 'v4.1', 'name': 'BedMachineAntarctica_v4.1', 'dates': ('1970-01-01', '2019-10-01'), 'res': 500},
}
# asset, title, unit
layers = [('thickness', 'ice thickness (m)', 'm'), ('bed', 'bed elevation (m, EIGEN-6C4 geoid)', 'm'),
          ('surface', 'surface elevation (m, EIGEN-6C4 geoid)', 'm'), ('errbed', 'bed / thickness error (m)', 'm'),
          ('mask', 'class: 0 ocean, 1 ice-free land, 2 grounded ice, 3 floating ice, 4 Lake Vostok', None)]
maskClasses = [(0, 'ocean', (30, 90, 160)), (1, 'ice-free land', (140, 115, 85)), (2, 'grounded ice', (225, 233, 242)),
               (3, 'floating ice', (150, 200, 235)), (4, 'Lake Vostok', (60, 140, 200))]


def cogName(sheet, layer):
    return f"{sheets[sheet]['name']}_{layer}.tif"


def makeCogs(sheet, ncFile, outDir):
    os.makedirs(outDir, exist_ok=True)
    epsg = sheets[sheet]['epsg']
    mask = gdal.Open(f'NETCDF:"{ncFile}":mask').ReadAsArray()
    for layer, _, unit in layers:
        src = gdal.Open(f'NETCDF:"{ncFile}":{layer}')
        a = src.ReadAsArray()
        if layer == 'thickness':
            a[mask <= 1] = noData
        elif layer == 'surface':
            a[mask == 0] = noData
        gdalType = {np.dtype('float32'): gdal.GDT_Float32, np.dtype('int16'): gdal.GDT_Int16,
                    np.dtype('int8'): gdal.GDT_Byte, np.dtype('uint8'): gdal.GDT_Byte}[a.dtype]
        mem = gdal.GetDriverByName('MEM').Create('', src.RasterXSize, src.RasterYSize, 1, gdalType)
        mem.SetGeoTransform(src.GetGeoTransform())
        mem.GetRasterBand(1).WriteArray(a.astype(np.uint8) if layer == 'mask' else a)
        if layer != 'mask':
            mem.GetRasterBand(1).SetNoDataValue(noData)
            mem.GetRasterBand(1).SetUnitType(unit)
        opts = [o if o != 'EPSG:3413' else f'EPSG:{epsg}' for o in cogOptions]
        opts += ['-co', 'OVERVIEW_RESAMPLING=MODE'] if layer == 'mask' else \
            ['-co', 'OVERVIEW_RESAMPLING=AVERAGE'] + (['-co', 'PREDICTOR=FLOATING_POINT'] if a.dtype == np.float32 else ['-co', 'PREDICTOR=2'])
        out = os.path.join(outDir, cogName(sheet, layer))
        gdal.Translate(out, mem, options=opts)
        print(out, flush=True)


def makeCatalog(sheet, cogDir, baseUrl):
    s, item = sheets[sheet], None
    classes = [{'value': v, 'name': n, 'color_hint': '%02x%02x%02x' % c} for v, n, c in maskClasses if sheet == 'antarctica' or v < 4]
    for layer, title, unit in layers:
        one = stacItem(os.path.join(cogDir, cogName(sheet, layer)), baseUrl.rstrip('/'), f'bedmachine-{sheet}', s['name'],
                       *s['dates'], layer, f"{title} ({s['res']}m)", {'classification:classes': classes} if layer == 'mask' else None)
        if unit:
            one.assets[layer].extra_fields['raster:bands'][0]['unit'] = unit
        if item is None:
            item = one
        else:
            item.add_asset(layer, one.assets[layer])
    name = os.path.join(cogDir, f'bedmachine-{sheet}.parquet')

    async def write():
        await rustac.write(name, [item.to_dict()])
    asyncio.run(write())
    print(f'1 item, {len(item.assets)} assets -> {name}')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('step', choices=['cog', 'catalog'])
    parser.add_argument('sheet', choices=list(sheets))
    parser.add_argument('source', help='BedMachine NetCDF (cog) or COG directory (catalog)')
    parser.add_argument('dest', help='COG output directory (cog) or public base URL (catalog)')
    args = parser.parse_args()
    if args.step == 'cog':
        makeCogs(args.sheet, args.source, args.dest)
    else:
        makeCatalog(args.sheet, args.source, args.dest)


if __name__ == '__main__':
    main()
