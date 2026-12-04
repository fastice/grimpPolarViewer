"""The trend of the ICESat-2 mass change grids (makeAtl15MassGrid.py: firn-air corrected, kg/m2 per true area, 2.5 km
or 10 km, monthly) for the viewer (display only): per cell, a least-squares line plus an annual cycle (sin, cos) over every
epoch, giving the rate (kg/m2/yr = mm w.e./yr) and its standard error from the fit's residuals (which are
correlated in time, so the error is a lower bound). Cells with no ice (0 at every epoch) are no data. Writes
ATL15_GL_0332_1mo_<res>_006_02_massrate_<first>_<last>.tif and ..._massratesigma_... COGs and a one-item catalog,
atl15-gl-1mo-massrate.parquet, beside them (Antarctica, from a folder named atl15-aa-1mo: ATL15_AA_0332_1mo_<res>_006_03_...,
atl15-aa-1mo-massrate.parquet).

    python makeAtl15MassTrend.py /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo https://s3.kopah.uw.edu/ianj-grimp/public/display/atl15-gl-1mo [2.5km]
"""
import asyncio
import datetime
import glob
import os
import re
import sys

import numpy as np
import pyproj
import rustac
from osgeo import gdal

from makeGrimpLayers import cogOptions, stacItem

gdal.UseExceptions()
noData = -9999.
cogDir, baseUrl = sys.argv[1:3]
res = sys.argv[3] if len(sys.argv) > 3 else '2.5km'
coll = os.path.basename(os.path.normpath(cogDir))  # atl15-gl-1mo or atl15-aa-1mo
ant = '-aa-' in coll
pre = f'ATL15_AA_0332_1mo_{res}_006_03' if ant else f'ATL15_GL_0332_1mo_{res}_006_02'
epsg = 'EPSG:3031' if ant else 'EPSG:3413'
files = sorted(glob.glob(os.path.join(cogDir, f'{pre}_mass_[0-9]*.tif')))
days = [datetime.date.fromisoformat(re.search(r'_(\d{4}-\d\d-\d\d)\.tif$', f).group(1)) for f in files]
t = np.array([d.year + (d - datetime.date(d.year, 1, 1)).days / (datetime.date(d.year + 1, 1, 1) - datetime.date(d.year, 1, 1)).days for d in days])
ref = gdal.Open(files[0])
m = np.stack([gdal.Open(f).ReadAsArray().astype(np.float64) for f in files])  # epoch, row, col
ice = np.any(m != 0, axis=0)
# m = a + b (t - tm) + c sin(2 pi t) + d cos(2 pi t), per cell
tm = t.mean()
G = np.column_stack([np.ones_like(t), t - tm, np.sin(2 * np.pi * t), np.cos(2 * np.pi * t)])
y = m[:, ice]
coef, *_ = np.linalg.lstsq(G, y, rcond=None)
res = y - G @ coef
dof = len(t) - G.shape[1]
cov = np.linalg.inv(G.T @ G)
rate = np.full(ice.shape, noData, np.float32)
sigma = np.full(ice.shape, noData, np.float32)
rate[ice] = coef[1]
sigma[ice] = np.sqrt((res ** 2).sum(axis=0) / dof * cov[1, 1])

gt = ref.GetGeoTransform()
xx, yy = np.meshgrid(gt[0] + (np.arange(ref.RasterXSize) + 0.5) * gt[1], gt[3] + (np.arange(ref.RasterYSize) + 0.5) * gt[5])
lat, lon = pyproj.Transformer.from_crs(epsg, 'EPSG:4326').transform(xx, yy)
area = gt[1] * -gt[5] / pyproj.Proj(epsg).get_factors(lon, lat).areal_scale
print(f'{len(files)} epochs, {days[0]} to {days[-1]}; {ice.sum()} ice cells; grid total {np.sum(np.where(ice, rate, 0) * area) * 1e-12:.1f} Gt/yr')

span = f'{days[0].isoformat()}_{days[-1].isoformat()}'
names = {}
for key, a in (('massrate', rate), ('massratesigma', sigma)):
    mem = gdal.GetDriverByName('MEM').Create('', ref.RasterXSize, ref.RasterYSize, 1, gdal.GDT_Float32)
    mem.SetGeoTransform(gt)
    mem.GetRasterBand(1).WriteArray(a)
    mem.GetRasterBand(1).SetNoDataValue(noData)
    mem.GetRasterBand(1).SetUnitType('kg/m2/yr')
    names[key] = os.path.join(cogDir, f'{pre}_{key}_{span}.tif')
    gdal.Translate(names[key], mem, options=[o if o != 'EPSG:3413' else epsg for o in cogOptions] + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])

item = None
for key, title in (('massrate', f'mass change rate, firn-air corrected: trend {days[0].year}-{days[-1].year} with an annual cycle (kg/m2/yr = mm w.e./yr, {res})'),
                   ('massratesigma', 'standard error of the trend (kg/m2/yr; residuals correlated in time, so a lower bound)')):
    one = stacItem(names[key], baseUrl.rstrip('/'), f'{coll}-massrate', f'{pre}_massrate_{span}',
                   days[0].isoformat(), days[-1].isoformat(), key, title)
    one.assets[key].extra_fields['raster:bands'][0]['unit'] = 'kg/m2/yr'
    if item is None:
        item = one
    else:
        item.add_asset(key, one.assets[key])
name = os.path.join(cogDir, f'{coll}-massrate.parquet')


async def write():
    await rustac.write(name, [item.to_dict()])
asyncio.run(write())
print(f'-> {name}')
