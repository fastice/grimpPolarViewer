"""Make the viewer's MAR surface mass balance COGs (display only: not a GrIMP product) from MARv3.14 ERA5 monthly 1 km
(Fettweis, http://ftp.climato.be/fettweis/MARv3.14/Greenland/ERA5-1km-monthly/), read over HTTP byte ranges: only
SMBcorr, RUcorr and EE (mmWE/month) are fetched, one chunk per variable and year. Each calendar year's sum, m w.e./yr,
is written as MARv3.14_ERA5_SMB_1km_YYYY.tif, MARv3.14_ERA5_runoff_1km_YYYY.tif and MARv3.14_ERA5_ablation_1km_YYYY.tif
(runoff + evaporation/sublimation, RUcorr + EE: with SF + RF - RUcorr - EE = SMBcorr, the surface loss; MAR has no
separate drifting-snow erosion) on the same 1 km grid as the
RACMO collection, with no data where that collection has none (the GIMP ice mask). Then makeSmbLayers.py catalog
--model mar and makeSmbBasinTotals.py --model mar make the catalog and the basin totals.

    python makeMarLayers.py 1940 2025 /Volumes/insar1/ian/viewerLayers/cogs/mar-smb /Volumes/insar1/ian/viewerLayers/cogs/smb
"""
import argparse
import concurrent.futures
import os
import time

import netCDF4
import numpy as np
from osgeo import gdal

from makeGrimpLayers import cogOptions

gdal.UseExceptions()
noData = -9999.
url = 'http://ftp.climato.be/fettweis/MARv3.14/Greenland/ERA5-1km-monthly/MARv3.14-monthly-ERA5-{}.nc#mode=bytes'


def makeYear(year, outDir, racmoDir):
    ref = gdal.Open(os.path.join(racmoDir, f'RACMO2.3p2_ERA5_SMB_1km_{year}.tif'))
    off = ref.ReadAsArray() == noData
    d = netCDF4.Dataset(url.format(year))
    gt = ref.GetGeoTransform()  # the RACMO grid's origin is within a metre of MAR's (-720500.06, -569500.25)
    assert abs(d['x'][0] - gt[0] - 500) < 1 and abs(d['y'][-1] - gt[3] + 500) < 1 and len(d['x']) == ref.RasterXSize, 'not the RACMO grid'
    def yearSum(var):
        m = d[var][:]
        assert m.shape[0] == 12, (year, var, m.shape)
        return (np.ma.filled(m.astype(np.float64), np.nan).sum(axis=0) / 1000.)[::-1]  # m w.e./yr; y ascending in the file
    for var, kind in [('SMBcorr', 'SMB'), ('RUcorr', 'runoff'), (('RUcorr', 'EE'), 'ablation')]:
        out = os.path.join(outDir, f'MARv3.14_ERA5_{kind}_1km_{year}.tif')
        if os.path.exists(out):
            continue
        if kind == 'ablation':  # the runoff already written, plus EE
            ru = gdal.Open(os.path.join(outDir, f'MARv3.14_ERA5_runoff_1km_{year}.tif')).ReadAsArray().astype(np.float64)
            a = (np.where(ru == noData, np.nan, ru) + yearSum('EE')).astype(np.float32)
        else:
            a = yearSum(var).astype(np.float32)
        a[off | ~np.isfinite(a) | (np.abs(a) > 1e6)] = noData
        mem = gdal.GetDriverByName('MEM').Create('', a.shape[1], a.shape[0], 1, gdal.GDT_Float32)
        mem.SetGeoTransform(ref.GetGeoTransform())
        mem.SetProjection(ref.GetProjection())
        mem.GetRasterBand(1).WriteArray(a)
        mem.GetRasterBand(1).SetNoDataValue(noData)
        mem.GetRasterBand(1).SetUnitType('m w.e./yr')
        gdal.Translate(out, mem, options=cogOptions + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])
    return year


def tryYear(year, outDir, racmoDir, tries=4):
    for k in range(tries):  # a byte-range read sometimes fails; start the year again
        try:
            return makeYear(year, outDir, racmoDir)
        except (OSError, RuntimeError) as e:
            print(f'{year}: try {k + 1} failed ({e})', flush=True)
            time.sleep(30)
    return f'{year} FAILED'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('first', type=int)
    parser.add_argument('last', type=int)
    parser.add_argument('outDir')
    parser.add_argument('racmoDir', help='the RACMO COGs (makeSmbLayers.py), for the grid and the ice mask')
    parser.add_argument('--workers', type=int, default=4)
    args = parser.parse_args()
    os.makedirs(args.outDir, exist_ok=True)
    # processes, not threads: netCDF/HDF5 (and its HTTP byte-range driver) is not thread safe
    with concurrent.futures.ProcessPoolExecutor(args.workers) as pool:
        for y in pool.map(tryYear, range(args.first, args.last + 1), [args.outDir] * 999, [args.racmoDir] * 999):
            print(y, flush=True)


if __name__ == '__main__':
    main()
