"""Per-epoch COGs for the viewer's gate mass change (Mass budget, an arbitrary polygon): from B. Smith's precomputed 10 km
grid (ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc; his how-to's quick route, about 3% low for a basin against
the full 2.5 km route) the mass change per unit true area, kg/m2,

    m = 917 x delta_ice_eq_thickness x w / A,   w = minimum ice_area over the epochs x the grounded fraction

(A the cell's true area; the grounded fraction from his BedMachine floating mask, averaged to 10 km), and likewise the
FAC error 917 x delta_FAC_sigma x w / A, so that a polygon's mass change is the sum of m times the true areas of the
cells inside it (polySum), and its FAC error the same sum of the error (linear, as within a basin). No data is 0.

    python makeAtl15MassGrid.py /Volumes/ice1/ben/ATL15/rel006/0332_v2/ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc \\
        /home/ben/git_repos/ATL1415/masks/Arctic/BedMachineGreenland-2021-04-20_shelf_125m.tif /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
"""
import datetime
import os
import sys

import netCDF4
import numpy as np
import pyproj
from osgeo import gdal

from makeGrimpLayers import cogOptions

gdal.UseExceptions()
ncFile, floatFile, outDir = sys.argv[1:4]
nc = netCDF4.Dataset(ncFile)
x, y = nc['x'][:], nc['y'][:]
dx, dy = x[1] - x[0], y[1] - y[0]
flip = dy > 0
gt = (x[0] - dx / 2, dx, 0, (y[-1] if flip else y[0]) + abs(dy) / 2, 0, -abs(dy))
nx, ny = len(x), len(y)
# grounded fraction: the floating mask (1 floating) averaged to the 10 km cells
fl = gdal.Warp('', floatFile, format='MEM', outputBounds=(gt[0], gt[3] - ny * abs(dy), gt[0] + nx * dx, gt[3]), width=nx, height=ny,
               resampleAlg='average', dstSRS='EPSG:3413', outputType=gdal.GDT_Float32).ReadAsArray()
grounded = 1 - np.nan_to_num(fl)
grounded = grounded[::-1] if flip else grounded  # to the file's row order
xx, yy = np.meshgrid(x, y)
lat, lon = pyproj.Transformer.from_crs('EPSG:3413', 'EPSG:4326').transform(xx, yy)
A = abs(dx * dy) / pyproj.Proj('EPSG:3413').get_factors(lon, lat).areal_scale
w = np.nan_to_num(np.ma.filled(nc['ice_area'][:], np.nan).min(axis=0)) * grounded
days = [datetime.date(2018, 1, 1) + datetime.timedelta(days=float(t)) for t in nc['time'][:]]
print(f'{len(days)} epochs, {days[0]} to {days[-1]}; weighted area {w.sum() / 1e12:.4f} M km2', flush=True)

def write(a, name):
    a = np.where(np.isfinite(a), a, 0).astype(np.float32)
    a = a[::-1] if flip else a
    mem = gdal.GetDriverByName('MEM').Create('', nx, ny, 1, gdal.GDT_Float32)
    mem.SetGeoTransform(gt)
    mem.GetRasterBand(1).WriteArray(a)
    mem.GetRasterBand(1).SetUnitType('kg/m2')
    opts = [o for o in cogOptions] + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE']
    gdal.Translate(os.path.join(outDir, name), mem, options=opts)

for k, day in enumerate(days):
    m = 917 * np.ma.filled(nc['delta_ice_eq_thickness'][k], np.nan) * w / A
    s = 917 * np.ma.filled(nc['delta_FAC_sigma'][k], np.nan) * w / A
    write(m, f'ATL15_GL_0332_1mo_10km_006_02_mass_{day.isoformat()}.tif')
    write(s, f'ATL15_GL_0332_1mo_10km_006_02_massfacsigma_{day.isoformat()}.tif')
    if k in (0, len(days) - 1):
        print(day, f'grid mass change {np.nansum(m * A) * 1e-12:.1f} Gt', flush=True)
