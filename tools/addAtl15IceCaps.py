"""Adds Greenland's peripheral glaciers and ice caps to the ICESat-2 ATL15 totals, so the Mass budget's All of Greenland
row can include them: the volume change (dh times ice_area, km3) of the ATL15 cells outside the Mouginot and Rignot (2019)
regions (the ice sheet) and on Greenland land (BedMachine v7 mask 1-3 less Ellesmere Island, as in makeGraceTotals.py),
and its mass at 850 kg/m3 (Huss, 2013; glaciers, no firn model), both relative to 2020.0. Writes `iceCaps`
({dV} in atl15-gl-1mo-basinTotals.json, {dM, sigma (0: not estimated), rho, areaKm2} in atl15-gl-1mo-massTotals.json),
in place, on the files' own dates; upload both after.

    ~/miniforge3/bin/python addAtl15IceCaps.py /Volumes/insar1/ian/viewerLayers/cogs/atl15-gl-1mo
"""
import json
import os
import sys

import netCDF4
import numpy as np
from matplotlib.path import Path
from osgeo import gdal
from scipy import ndimage

here = os.path.dirname(os.path.abspath(__file__))
atl15 = '/Volumes/ice1/ben/ATL15/rel006/0332_v2/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc'
bm = '/Volumes/insar1/ian/viewerLayers/raw/bedmachine/BedMachineGreenland-v7.nc'
basinFile = os.path.join(here, '../src/data/greenlandBasins.json')
rho = 850.
gdal.UseExceptions()


def greenlandLand(res=2000.):
    """Greenland land at res (bool grid, geotransform): Ellesmere and the islets nearer it dropped."""
    ds = gdal.Warp('', f'NETCDF:"{bm}":mask', format='MEM', xRes=res, yRes=res, resampleAlg='mode', dstSRS='EPSG:3413')
    m, gt = ds.ReadAsArray(), ds.GetGeoTransform()
    land = (m >= 1) & (m <= 3)
    lab, n = ndimage.label(land)
    big = np.argsort(ndimage.sum(land, lab, range(1, n + 1)))[::-1][:2] + 1
    dG, dE = ndimage.distance_transform_edt(lab != big[0]), ndimage.distance_transform_edt(lab != big[1])
    near = ndimage.mean(dG < dE, lab, range(1, n + 1)) > 0.5
    return land & near[np.maximum(lab, 1) - 1], gt


def main():
    outDir = sys.argv[1]
    gl, gt = greenlandLand()
    d = netCDF4.Dataset(atl15)['delta_h']
    xx, yy = np.meshgrid(d['x'][:], d['y'][:])
    col = np.clip(((xx - gt[0]) / gt[1]).astype(int), 0, gl.shape[1] - 1)
    row = np.clip(((yy - gt[3]) / gt[5]).astype(int), 0, gl.shape[0] - 1)
    pts = np.column_stack([xx.ravel(), yy.ravel()])
    sheet = np.zeros(len(pts), bool)
    for r in json.load(open(basinFile))['regions']:
        inside = np.zeros(len(pts), bool)
        for ring in r[1:]:
            inside ^= Path(np.array(ring).reshape(-1, 2)).contains_points(pts)
        sheet |= inside
    caps = gl[row, col] & ~sheet.reshape(xx.shape)
    t = 2018 + d['time'][:] / 365.25
    vol = np.zeros(len(t))
    for k in range(len(t)):
        dh = np.ma.filled(d['delta_h'][k], np.nan)
        a = np.ma.filled(d['ice_area'][k], 0.)
        vol[k] = np.where(np.isfinite(dh) & (a > 0), dh * a, 0.)[caps].sum() * 1e-9
    area = float(np.ma.filled(d['ice_area'][0], 0.)[caps].sum() / 1e6)
    vol -= np.interp(2020.0, t, vol)
    vf, mf = (os.path.join(outDir, f'atl15-gl-1mo-{k}Totals.json') for k in ('basin', 'mass'))
    V, M = json.load(open(vf)), json.load(open(mf))
    tv = np.array([2018 + (np.datetime64(s) - np.datetime64('2018-01-01')).astype(int) / 365.25 for s in V['times']])
    V['iceCaps'] = {'dV': [round(float(v), 3) for v in np.interp(tv, t, vol)],
                    'what': 'peripheral glaciers and ice caps: ATL15 cells on Greenland land outside the regions (addAtl15IceCaps.py)'}
    dM = np.interp(np.array(M['times']), t, vol) * rho / 1000.
    M['iceCaps'] = {'dM': [round(float(v), 3) for v in dM], 'sigma': [0.] * len(dM), 'rho': rho, 'areaKm2': round(area),
                    'what': 'peripheral glaciers and ice caps: ATL15 volume change on Greenland land outside the regions, at 850 kg/m3 '
                            '(no firn model; sigma not estimated) (addAtl15IceCaps.py)'}
    for f, j in ((vf, V), (mf, M)):
        json.dump(j, open(f, 'w'), separators=(',', ':'))
    s = (np.array(M['times']) >= 2019) & (np.array(M['times']) <= 2026.01)
    print(f'ice caps {area:,.0f} km2; 2019-2026 trend {np.polyfit(np.array(M["times"])[s], dM[s], 1)[0]:.1f} Gt/yr -> {vf}, {mf}')


if __name__ == '__main__':
    main()
