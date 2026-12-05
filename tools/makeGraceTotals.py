"""GRACE/GRACE-FO mass totals for the viewer's Mass budget (Greenland): the monthly mass change, in Gt relative to
2020.0 (interpolated between the months either side, as ICESat-2's is), over all of Greenland and each Mouginot and
Rignot (2019) region of src/data/greenlandBasins.json, from three solutions, all with GIA removed (ICE-6G_D):

- jpl: JPL RL06.3 v04 mascons with the Coastline Resolution Improvement (3-degree caps on a 0.5-degree grid). Each
  Greenland land cell (BedMachine mask 1-3, on a 2 km grid, true areas) takes its grid cell's land value; no gain
  (scale) factors, which are for hydrology.
- gsfc: GSFC RL06 v2.0 mascons (1 arc-degree). Every mascon GSFC labels Greenland (location 1) counts whole, and each
  coastal land mascon (location 80) by the fraction of it that is Greenland land (ice caps, ice-free land); a region
  gets each mascon's mass in proportion to the mascon's Greenland land in it.
- costg: COST-G GravIS RL02 (AWI forward-model inversion), its Greenland total only (its basins 301-307 are not
  matched to the regions). Its trend is about 35 Gt/yr smaller than the mascons', the size of the peripheral glaciers'
  loss, so it is taken to be the ice sheet alone (not stated in its file or web page).

GRACE weighs the peripheral glaciers and ice caps with the ice sheet, so the JPL and GSFC totals include them
(ICESat-2's do not). Land outside the regions (ice-free land, ice caps) goes to the nearest region. Errors (1 sigma): JPL and GSFC,
their per-mascon noise added in quadrature over the mascons (GSFC's 2-sigma halved; leakage not included); COST-G,
its calibrated error. Months missing (the 2017-2018 gap between the missions) are simply absent.

    python makeGraceTotals.py /Volumes/insar1/ian/viewerLayers/raw/grace \\
        /Volumes/insar1/ian/viewerLayers/raw/bedmachine/BedMachineGreenland-v7.nc ../src/data/greenlandBasins.json

writes <graceDir>/grace-gl-massTotals.json, uploaded to s3://ianj-grimp/public/display/grace/.
"""
import argparse
import datetime
import glob
import json
import os

import h5py
import netCDF4
import numpy as np
import pyproj
from matplotlib.path import Path
from osgeo import gdal
from scipy import ndimage

gdal.UseExceptions()
res = 2000.  # m, the land grid
tRef = 2020.0


def decYear(d):
    y = d.year
    return y + (d - datetime.datetime(y, 1, 1)).total_seconds() / (datetime.datetime(y + 1, 1, 1) - datetime.datetime(y, 1, 1)).total_seconds()


def landGrid(bedMachine, basinFile):
    """Greenland land (BedMachine mask 1-3, mode of each 2 km cell): x, y, lat, lon, true area (m2) and region of
    every land cell; cells outside every region take the nearest region's."""
    ds = gdal.Warp('', f'NETCDF:"{bedMachine}":mask', format='MEM', xRes=res, yRes=res, resampleAlg='mode', dstSRS='EPSG:3413')
    m, gt = ds.ReadAsArray(), ds.GetGeoTransform()
    ny, nx = m.shape
    x = gt[0] + (np.arange(nx) + 0.5) * gt[1]
    y = gt[3] + (np.arange(ny) + 0.5) * gt[5]
    xx, yy = np.meshgrid(x, y)
    land = (m >= 1) & (m <= 3)
    # BedMachine v7 labels no land as non-Greenland: Ellesmere Island (the second largest piece, in the grid's NW corner)
    # and the islets nearer it than Greenland are dropped
    lab, n = ndimage.label(land)
    big = np.argsort(ndimage.sum(land, lab, range(1, n + 1)))[::-1][:2] + 1
    r, c = np.nonzero(lab == big[1])
    assert x[c].max() < -200e3 and y[r].min() > -1100e3, 'the second largest land piece is not Ellesmere'
    dG = ndimage.distance_transform_edt(lab != big[0])
    dE = ndimage.distance_transform_edt(lab != big[1])
    near = ndimage.mean(dG < dE, lab, range(1, n + 1)) > 0.5
    canada = ~near[np.maximum(lab, 1) - 1] & land
    print(f'land dropped as Canadian: {canada.sum() * res * res / 1e6:,.0f} km2 (map)', flush=True)
    land &= ~canada
    regions = json.load(open(basinFile))['regions']
    names = [r[0] for r in regions]
    reg = np.full(m.shape, -1)
    pts = np.column_stack([xx.ravel(), yy.ravel()])
    for k, r in enumerate(regions):
        inside = np.zeros(len(pts), bool)
        for ring in r[1:]:
            inside ^= Path(np.array(ring).reshape(-1, 2)).contains_points(pts)
        reg.ravel()[inside] = k
    nearest = ndimage.distance_transform_edt(reg < 0, return_distances=False, return_indices=True)
    reg = reg[tuple(nearest)]
    lat, lon = pyproj.Transformer.from_crs('EPSG:3413', 'EPSG:4326').transform(xx[land], yy[land])
    area = res * res / pyproj.Proj(pyproj.CRS(3413)).get_factors(lon, lat).areal_scale
    print(f'land grid: {land.sum()} cells of {res / 1e3:.0f} km, {area.sum() / 1e6:,.0f} km2', flush=True)
    return {'lat': lat, 'lon': lon % 360, 'area': area, 'reg': reg[land], 'names': names}


def toRef(t, v):
    """v less its value at tRef (linear between the months either side)."""
    return v - np.interp(tRef, t, v)


def jplTotals(fn, L):
    d = netCDF4.Dataset(fn)
    lat, lon = d['lat'][:], d['lon'][:]
    i = np.clip(np.round((L['lat'] - lat[0]) / (lat[1] - lat[0])).astype(int), 0, len(lat) - 1)
    j = np.clip(np.round((L['lon'] - lon[0]) / (lon[1] - lon[0])).astype(int), 0, len(lon) - 1)
    t0 = datetime.datetime(2002, 1, 1)
    t = np.array([decYear(t0 + datetime.timedelta(days=float(x))) for x in d['time'][:]])
    rows = slice(i.min(), i.max() + 1)  # read Greenland's rows, then pick the cells
    i -= i.min()
    # a land cell on a JPL ocean cell (the coast at 0.5 degrees) takes the nearest JPL land cell's value, not the ocean's
    off = d['land_mask'][rows, :] < 1
    print(f'JPL: GIA {d.GIA_removed[:8]}; Greenland land on JPL ocean cells {L["area"][off[i, j]].sum() / 1e6:,.0f} km2 (moved to the nearest land cell)', flush=True)
    ni, nj = ndimage.distance_transform_edt(off, return_distances=False, return_indices=True)
    i, j = ni[i, j], nj[i, j]
    lwe, unc = (np.ma.filled(d[v][:, rows, :], np.nan)[:, i, j] for v in ('lwe_thickness', 'uncertainty'))  # cm, per land cell
    mid = np.ma.filled(d['mascon_ID'][rows, :], -1)[i, j].astype(int)
    w = L['area'] * 1e-11  # Gt per cm
    out = {}
    for k, name in [(-1, 'all')] + list(enumerate(L['names'])):
        s = slice(None) if k < 0 else L['reg'] == k
        dm = (lwe[:, s] * w[s]).sum(1)
        # noise: correlated within a mascon (its cells share one value), independent between mascons
        ids, inv = np.unique(mid[s], return_inverse=True)
        per = np.zeros((len(t), len(ids)))
        np.add.at(per.T, inv, (unc[:, s] * w[s]).T)
        out[name] = {'dM': toRef(t, dm), 'sigma': np.sqrt((per ** 2).sum(1))}
    return t, out


def gsfcTotals(fn, L):
    h = h5py.File(fn)
    g = {k: h[f'mascon/{k}'][0] for k in ('lat_center', 'lon_center', 'lat_span', 'lon_span', 'area_km2', 'location')}
    cm, noise = h['solution/cmwe'][()], h['uncertainty/noise_2sigma'][()] / 2  # (mascons, months), cm
    t = h['time/yyyy_doy_yrplot_middle'][2]
    gr = np.flatnonzero(g['location'] == 1)  # GSFC's Greenland mascons
    # the mascon (of all) holding each land cell
    owner = np.full(len(L['lat']), -1)
    for k in range(len(g['area_km2'])):
        if abs(g['lat_center'][k] - 72) > 14:
            continue
        dl = (L['lon'] - g['lon_center'][k] + 180) % 360 - 180
        inb = (np.abs(L['lat'] - g['lat_center'][k]) <= g['lat_span'][k] / 2) & (np.abs(dl) <= g['lon_span'][k] / 2) & (owner < 0)
        owner[inb] = k
    # land mascons (location 80) on the coast holding Greenland land (ice caps, ice-free land) count in proportion to
    # the Greenland land in them; ocean mascons (90) holding some coast do not
    coast = np.unique(owner[(owner >= 0) & ~np.isin(owner, gr)])
    coast = coast[g['location'][coast] == 80]
    wt = np.r_[np.ones(len(gr)), [L['area'][owner == k].sum() / 1e6 / g['area_km2'][k] for k in coast]]
    lost = L['area'][(owner < 0) | ~np.isin(owner, np.r_[gr, coast])].sum() / 1e6
    gr = np.r_[gr, coast]
    print(f'GSFC: {len(gr) - len(coast)} Greenland mascons, plus {len(coast)} coastal land mascons (Greenland land '
          f'{(wt[-len(coast):] * g["area_km2"][coast]).sum():,.0f} km2); Greenland land in ocean mascons {lost:,.0f} km2', flush=True)
    massM = cm[gr] * (wt * g['area_km2'][gr])[:, None] * 1e-5  # Gt per mascon and month
    sigM = noise[gr] * (wt * g['area_km2'][gr])[:, None] * 1e-5
    # each Greenland mascon's share in each region: by its land area there (no land: the nearest land cell's region)
    nR = len(L['names'])
    share = np.zeros((len(gr), nR))
    for q, k in enumerate(gr):
        sel = owner == k
        if sel.any():
            np.add.at(share[q], L['reg'][sel], L['area'][sel])
        else:
            dl = (L['lon'] - g['lon_center'][k] + 180) % 360 - 180
            share[q, L['reg'][np.argmin((L['lat'] - g['lat_center'][k]) ** 2 + (dl * np.cos(np.radians(L['lat']))) ** 2)]] = 1
    share /= share.sum(1, keepdims=True)
    out = {'all': {'dM': toRef(t, massM.sum(0)), 'sigma': np.sqrt((sigM ** 2).sum(0))}}
    for r, name in enumerate(L['names']):
        out[name] = {'dM': toRef(t, (massM * share[:, r, None]).sum(0)), 'sigma': np.sqrt(((sigM * share[:, r, None]) ** 2).sum(0))}
    return t, out


def costgTotals(fn):
    head = [ln for ln in open(fn) if ln.startswith('#')]
    print('COST-G:', next(ln.split('=')[1].strip().strip('";') for ln in head if ln.startswith('#gia_model')), flush=True)
    a = np.loadtxt(fn, comments='#')
    nB = (a.shape[1] - 1) // 2  # total + basins, then their errors
    t = a[:, 0]
    return t, {'all': {'dM': toRef(t, a[:, 1]), 'sigma': a[:, 1 + nB]}}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('graceDir')
    parser.add_argument('bedMachine')
    parser.add_argument('basinFile')
    args = parser.parse_args()
    one = lambda pat: sorted(glob.glob(os.path.join(args.graceDir, pat)))[-1]
    files = {'jpl': one('GRCTellus.JPL.*.MSCNv04CRI.nc'), 'gsfc': one('GSFC.glb_.*_RL06v2.0_OBP-ICE6GD.h5'),
             'costg': one('GRAVIS-3_COSTG_*_GIS_BAVE_AWI_*.asc')}
    L = landGrid(args.bedMachine, args.basinFile)
    runs = {'jpl': ('JPL RL06.3 v04 mascons (CRI)', lambda: jplTotals(files['jpl'], L)),
            'gsfc': ('GSFC RL06 v2.0 mascons', lambda: gsfcTotals(files['gsfc'], L)),
            'costg': ('COST-G GravIS RL02 (AWI)', lambda: costgTotals(files['costg']))}
    out = {'unit': 'Gt', 'ref': tRef, 'what': 'GRACE/GRACE-FO mass change since 2020.0 (GIA removed, ICE-6G_D); iceCaps: whether a source includes the peripheral glaciers and ice caps',
           'allName': 'all of Greenland (ice sheet and peripheral glaciers and ice caps)', 'basinFile': 'data/greenlandBasins.json',
           'made': datetime.date.today().isoformat(), 'sources': {}}
    for key, (name, run) in runs.items():
        t, tot = run()
        rnd = lambda v: [round(float(x), 2) for x in v]
        src = {'name': name, 'file': os.path.basename(files[key]), 'iceCaps': key != 'costg', 'times': [round(float(x), 4) for x in t],
               'all': {k: rnd(v) for k, v in tot['all'].items()}}
        if len(tot) > 1:
            src['regions'] = {r: {k: rnd(v) for k, v in tot[r].items()} for r in L['names']}
        out['sources'][key] = src
        s = (t >= 2002.25) & (t < 2024.33)
        rate = np.polyfit(t[s], tot['all']['dM'][s], 1)[0]
        print(f'{name}: {len(t)} months {t[0]:.2f}-{t[-1]:.2f}; Apr 2002 - Apr 2024 trend {rate:.1f} Gt/yr'
              + (f"; regions sum to all within {np.abs(sum(tot[r]['dM'] for r in L['names']) - tot['all']['dM']).max():.2f} Gt" if len(tot) > 1 else ''), flush=True)
    fn = os.path.join(args.graceDir, 'grace-gl-massTotals.json')
    with open(fn, 'w') as fp:
        json.dump(out, fp, separators=(',', ':'))
    print('->', fn)


if __name__ == '__main__':
    main()
