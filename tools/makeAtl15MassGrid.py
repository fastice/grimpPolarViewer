"""Per-epoch COGs for the viewer's ICESat-2 mass change (the map, and the Mass budget's sums over a gate's area): the
mass change per unit true area, kg/m2 (= mm w.e.), of each ATL15 cell since 2020.0, and its FAC error, by B. Smith's
recipe (/home/ben/notebooks/mass_change/polygon_mass_balance_howto.md):

    m = 917 x w x (dh - dFAC - dGIA - delastic) / A,   w = minimum ice_area over the epochs x the grounded fraction

(A the cell's true area; the grounded fraction from his BedMachine floating mask; Antarctica's mask is 1 over ocean
too, so there w = min(minimum ice_area, grounded fraction x A), his region_weights of 2026-12-03 for a cell in one
polygon, which keeps a coastal cell's ice from being scaled down twice), and likewise the FAC error
917 x sigma_FAC x w / A, so that a polygon's mass change is the sum of m times the true areas of the cells inside it
(regionSum), and its FAC error the same sum of the error (linear, as within a basin). No data is 0.

    full   the ATL15 2.5 km cells: dh from the 2.5 km product; the GSFC-FDM firn air (Jul26) at the epochs relative to
           2020.0 (his FAC_at_epochs) and the ice-sheet GIA and elastic uplift of his 10 km grid, both interpolated
           bilinearly to 2.5 km (interp_to_grid); cells without model FAC get no correction, as in his sums
    quick  his precomputed 10 km grid (delta_ice_eq_thickness of ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc;
           his how-to's quick route, about 3% low for a basin)

full takes one ATL15 file, or a quoted glob of tiles (Antarctica's A1-A4, mosaicked by his read_ATL15; outputs named
ATL15_AA_..., EPSG 3031). It needs B. Smith's pointCollection and imbie_funcs.py (PYTHONPATH=/home/ben/git_repos/pointCollection; the GDAL COG
writer here needs this repo's environment, not his):

    python makeAtl15MassGrid.py full /Volumes/ice1/ben/ATL15/rel006/0332_v2/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc \\
        /Volumes/ice1/ben/MERRA2_hybrid/v1.2.1/gsfc_fdm_v1_2_1_gris_Jul26.nc \\
        /Volumes/ice1/ben/ATL15/rel006/0332_v2/ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc \\
        /home/ben/git_repos/ATL1415/masks/Arctic/BedMachineGreenland-2021-04-20_shelf_125m.tif /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
    python makeAtl15MassGrid.py full '/Volumes/ice1/ben/ATL15/rel006/0332_v2/south_monthly/A?/ATL15_A?_0332_1mo_2.5km_006_03.nc' \\
        /Volumes/ice1/ben/MERRA2_hybrid/v1.2.1/gsfc_fdm_v1_2_1_ais_Jul26.nc \\
        /Volumes/ice1/ben/ATL15/rel006/0332_v2/ATL15_AA_0332_1mo_10km_006_03_dh_minus_FAC_Jul26.nc \\
        /home/ben/git_repos/ATL1415/masks/Antarctic/BedMachineAntarcticaOceanv2.tif /Volumes/insar1/ian/viewerLayers/cogs/atl15-aa-1mo
    python makeAtl15MassGrid.py quick /Volumes/ice1/ben/ATL15/rel006/0332_v2/ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc \\
        /home/ben/git_repos/ATL1415/masks/Arctic/BedMachineGreenland-2021-04-20_shelf_125m.tif /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
"""
import datetime
import glob
import os
import re
import sys

import netCDF4
import numpy as np
import pyproj
from osgeo import gdal

from makeGrimpLayers import cogOptions

gdal.UseExceptions()


def writeGrid(a, gt, name, outDir, epsg=3413):
    """One (row north first) grid as a float32 COG in kg/m2, no data 0."""
    a = np.where(np.isfinite(a), a, 0).astype(np.float32)
    mem = gdal.GetDriverByName('MEM').Create('', a.shape[1], a.shape[0], 1, gdal.GDT_Float32)
    mem.SetGeoTransform(gt)
    mem.GetRasterBand(1).WriteArray(a)
    mem.GetRasterBand(1).SetUnitType('kg/m2')
    opts = [o if o != 'EPSG:3413' else f'EPSG:{epsg}' for o in cogOptions] + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE']
    gdal.Translate(os.path.join(outDir, name), mem, options=opts)


def full(atl15File, fdmFile, upliftFile, floatFile, outDir):
    sys.path.insert(0, '/home/ben/notebooks/mass_change')
    import pointCollection as pc
    from imbie_funcs import read_ATL15, FAC_at_epochs, interp_to_grid, grounded_fraction, true_cell_area
    files = sorted(glob.glob(atl15File))
    pre = re.sub(r'^ATL15_A\d_', 'ATL15_AA_', os.path.basename(files[0])[:-3])  # ATL15_GL_0332_1mo_2.5km_006_02
    ant = '_AA_' in pre
    epsg = 3031 if ant else 3413
    D = read_ATL15(files, fields=['delta_h', 'ice_area'])  # (y, x, t), t in decimal years
    with netCDF4.Dataset(files[0]) as nc:
        days = [datetime.date(2018, 1, 1) + datetime.timedelta(days=float(t)) for t in nc['delta_h']['time'][:]]
    F = FAC_at_epochs(fdmFile, D.t, bounds=D.bounds(pad=5e4))
    dFAC, sFAC = (interp_to_grid(F, k, D.x, D.y) for k in ('delta_FAC', 'sigma_FAC'))
    noFAC = ~np.all(np.isfinite(dFAC), axis=2)
    U = pc.grid.data().from_nc(upliftFile, fields=['delta_GIA', 'delta_elastic'])
    U.t = 2018 + np.asarray(U.t) / 365.25  # his 10 km grid keeps ATL15's days
    assert len(U.t) == len(D.t) and np.allclose(U.t, D.t)
    up = np.nan_to_num(interp_to_grid(U, 'delta_GIA', D.x, D.y)) + np.nan_to_num(interp_to_grid(U, 'delta_elastic', D.x, D.y))
    A = true_cell_area(D.x, D.y, epsg)
    I, g = np.nan_to_num(np.min(D.ice_area, axis=2)), grounded_fraction(pc.grid.data().from_file(floatFile), D.x, D.y)  # I 0 where missing at an epoch
    w = np.minimum(I, g * A) if ant else I * g
    print(f'{len(days)} epochs, {days[0]} to {days[-1]}; grid {len(D.x)} x {len(D.y)}; weighted area {w.sum() / 1e12:.4f} M km2; '
          f'{np.sum(w[noFAC]) / w.sum():.4f} of it without model FAC', flush=True)
    dx = D.x[1] - D.x[0]
    flip = D.y[1] > D.y[0]  # rows north first in the COG
    gt = (D.x[0] - dx / 2, dx, 0, (D.y[-1] if flip else D.y[0]) + abs(D.y[1] - D.y[0]) / 2, 0, -abs(D.y[1] - D.y[0]))
    k_ = 917 * w / A
    for k, day in enumerate(days):
        m = k_ * (D.delta_h[:, :, k] - np.nan_to_num(dFAC[:, :, k]) - up[:, :, k])
        s = k_ * np.nan_to_num(sFAC[:, :, k])
        m[w == 0] = 0
        for a, key in ((m, 'mass'), (s, 'massfacsigma')):
            writeGrid(a[::-1] if flip else a, gt, f'{pre}_{key}_{day.isoformat()}.tif', outDir, epsg)
        if k in (0, len(days) - 1):
            print(day, f'grid mass change {np.nansum(m * A) * 1e-12:.1f} Gt', flush=True)


if sys.argv[1] == 'full':
    full(*sys.argv[2:7])
    sys.exit()
ncFile, floatFile, outDir = sys.argv[2:5]  # quick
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
