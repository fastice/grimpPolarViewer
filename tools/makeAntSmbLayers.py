"""Antarctic surface mass balance for the viewer (display only: not a GrIMP product): yearly SMB and ablation COGs on a
5 km EPSG:3031 grid, and their totals over the IMBIE basins and the glacier basins of src/data/antarcticBoundaries.json
(NSIDC-0709 v2), for

    mar    MARv3.14.3 ERA5 25 km daily (Fettweis; yearly sums from pullMarAntarctica.py): ablation = RU + SU (runoff and
           sublimation), ice where MSK >= 50%
    racmo  RACMO2.4p1 ERA5 ANT11 (~11 km, rotated pole; Zenodo 10.5281/zenodo.24194681), monthly kg/m2 summed over each
           calendar year: ablation = totrunoff - subltot + sndivgl (runoff, drifting-snow sublimation, which the file
           gives as negative, and drifting-snow divergence: erosion), ice where IceMask >= 0.5

Each model's ice cells are extended over its non-ice cells by nearest neighbor, interpolated linearly (on the model's
cell centers in EPSG:3031) to the 5 km cells inside the MEaSUREs grounded basins or ice shelves, and set to no data
elsewhere, so the model's coarse coast does not bleed into the edge. Values in m w.e./yr. Totals (Gt/yr) use each
5 km cell's true area (the map area over the polar stereographic scale factor squared); a cell is in a basin when its
center is inside an odd number of the basin's rings, as the viewer draws them. Regions (Rignot et al., 2019): West
(Ep-F, F-G, G-H, H-Hp, J-Jpp), Peninsula (Hp-I, I-Ipp, Ipp-J), East (the rest); the unnamed first basin (islands)
counts in all only; a glacier basin is in the region of the IMBIE basin holding most of its cells. 'all' is the grounded
ice sheet, 'shelves' the ice shelves. A partial last year is skipped. --totals sums the COGs already in outDir again
(srcDir is not read), rewriting only the totals.

    python makeAntSmbLayers.py mar /Volumes/insar10/ian/SMB/Antarctica/MARv3.14-ERA5-25km /Volumes/insar1/ian/viewerLayers/cogs/mar-smb-ant
    python makeAntSmbLayers.py racmo /Volumes/insar10/ian/SMB/Antarctica/RACMO2.4p1-ERA5-1960-2026 /Volumes/insar1/ian/viewerLayers/cogs/racmo-smb-ant
    python makeAntSmbLayers.py racmo - /Volumes/insar1/ian/viewerLayers/cogs/racmo-smb-ant --totals
    python makeSmbLayers.py catalog /Volumes/insar1/ian/viewerLayers/cogs/mar-smb-ant https://s3.kopah.uw.edu/ianj-grimp/public/display/mar-smb-ant --model mar-ant

writes the COGs and <cogDir>/<collection>-basinTotals.json.
"""
import argparse
import glob
import json
import os
import re

import netCDF4
import numpy as np
import pyproj
from matplotlib.path import Path
from osgeo import gdal, osr
from scipy.spatial import Delaunay, cKDTree

from makeGrimpLayers import cogOptions
from makeSmbLayers import cogName, models, noData

gdal.UseExceptions()
here = os.path.dirname(os.path.abspath(__file__))
res = 5000.
regionOf = {**{b: 'West' for b in ('Ep-F', 'F-G', 'G-H', 'H-Hp', 'J-Jpp')}, **{b: 'Peninsula' for b in ('Hp-I', 'I-Ipp', 'Ipp-J')}}
racmoName = '{}_monthlyS_ANT11_RACMO24p1_ERA5_196001_202608.nc'


def inside(rings, xx, yy):
    """Cells whose centers are inside an odd number of the rings (flat x, y lists)."""
    rings = [np.array(r).reshape(-1, 2) for r in rings]
    out = np.zeros(xx.shape, bool)
    x0, y0 = min(r[:, 0].min() for r in rings), min(r[:, 1].min() for r in rings)
    x1, y1 = max(r[:, 0].max() for r in rings), max(r[:, 1].max() for r in rings)
    box = (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
    pts = np.column_stack([xx[box], yy[box]])
    hit = np.zeros(len(pts), bool)
    for r in rings:
        hit ^= Path(r).contains_points(pts)
    out[box] = hit
    return out


def targetGrid():
    """The 5 km grid over the boundaries: geotransform, cell centers, basin index per cell (-1 none), shelf mask, true area
    (m2), basin names, glacier basin index per cell (-1 none) and glacier basin names."""
    d = json.load(open(os.path.join(here, '..', 'src', 'data', 'antarcticBoundaries.json')))
    allXY = np.concatenate([np.array(r).reshape(-1, 2) for b in d['basins'] + d['iceShelves'] for r in b[1:]])
    x0, y0 = np.floor(allXY.min(axis=0) / res) * res - res
    x1, y1 = np.ceil(allXY.max(axis=0) / res) * res + res
    nx, ny = int((x1 - x0) / res), int((y1 - y0) / res)
    gt = (x0, res, 0, y1, 0, -res)
    xx, yy = np.meshgrid(x0 + (np.arange(nx) + 0.5) * res, y1 - (np.arange(ny) + 0.5) * res)
    basin = np.full(xx.shape, -1, np.int16)
    for k, b in enumerate(d['basins']):
        basin[inside(b[1:], xx, yy) & (basin < 0)] = k
    shelf = np.zeros(xx.shape, bool)
    for s in d['iceShelves']:
        shelf |= inside(s[1:], xx, yy)
    shelf &= basin < 0
    glacier = np.full(xx.shape, -1, np.int16)
    for k, b in enumerate(d['glacierBasins']):
        glacier[inside(b[1:], xx, yy) & (glacier < 0)] = k
    lat, lon = pyproj.Transformer.from_crs('EPSG:3031', 'EPSG:4326').transform(xx, yy)
    area = res * res / pyproj.Proj(pyproj.CRS(3031)).get_factors(lon, lat).areal_scale
    return gt, xx, yy, basin, shelf, area, [b[0] for b in d['basins']], glacier, [b[0] for b in d['glacierBasins']]


def marYears(srcDir):
    """(x, y of the cell centers in EPSG:3031 m, ice, native Gt factor per m w.e.), then (year, smb, ablation) per year."""
    g = np.load(os.path.join(srcDir, 'MAR_Antarctica_25km_grid.npz'))
    xx, yy = np.meshgrid(g['x'] * 1e3, g['y'] * 1e3)
    msk = np.nan_to_num(g['MSK'])
    grid = (xx, yy, msk >= 50, g['AREA'] * msk / 100 * 1e-3)  # km2 x 1e6 m2/km2 x 1000 kg/m3 / 1e12 kg/Gt
    def years():
        for f in sorted(glob.glob(os.path.join(srcDir, 'MAR_Antarctica_25km_[0-9][0-9][0-9][0-9].npz'))):
            a = np.load(f)
            yield int(re.search(r'_(\d{4})\.npz$', f).group(1)), a['smb'], a['runoff'] + a['subl']
    return grid, years()


def racmoYears(srcDir):
    m = netCDF4.Dataset(os.path.join(srcDir, 'ANT11_masks.nc'))
    lat, lon = np.ma.filled(m['lat'][:].astype(float), np.nan), np.ma.filled(m['lon'][:].astype(float), np.nan)
    xx, yy = pyproj.Transformer.from_crs('EPSG:4326', 'EPSG:3031').transform(lat, lon)
    ice = np.nan_to_num(np.ma.filled(m['IceMask'][:].astype(float), np.nan))
    grid = (xx, yy, ice >= 0.5, np.ma.filled(m['Area'][:].astype(float), 0) * ice * 1e-3)
    ds = {v: netCDF4.Dataset(os.path.join(srcDir, racmoName.format(v))) for v in ('smbgl', 'totrunoff', 'subltot', 'sndivgl')}
    t = ds['smbgl']['time']
    yrs = np.array([x.year for x in netCDF4.num2date(t[:], t.units)])
    def years():
        for y in sorted(set(yrs)):
            k = np.flatnonzero(yrs == y)
            if len(k) < 12:
                print(f'{y}: {len(k)} months, skipped', flush=True)
                continue
            s = {v: np.ma.filled(d[v][k[0]:k[-1] + 1, 0].astype(np.float64), np.nan).sum(axis=0) / 1000. for v, d in ds.items()}  # m w.e./yr
            yield int(y), s['smbgl'], s['totrunoff'] - s['subltot'] + s['sndivgl']
    return grid, years()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('model', choices=['mar', 'racmo'])
    parser.add_argument('srcDir')
    parser.add_argument('outDir')
    parser.add_argument('--totals', action='store_true', help='sum the COGs already in outDir (srcDir is not read)')
    args = parser.parse_args()
    model = f'{args.model}-ant'
    os.makedirs(args.outDir, exist_ok=True)
    gt, xx, yy, basin, shelf, area, names, glacier, gNames = targetGrid()
    onIce = (basin >= 0) | shelf
    print(f'grid {xx.shape[1]} x {xx.shape[0]}; grounded {area[basin >= 0].sum() / 1e12:.3f}, shelves {area[shelf].sum() / 1e12:.3f} M km2', flush=True)
    if args.totals:
        def cogYears():
            for f in sorted(glob.glob(os.path.join(args.outDir, cogName('[0-9][0-9][0-9][0-9]', 'SMB', model)))):
                year = int(re.search(r'_(\d{4})\.tif$', f).group(1))
                yield year, *(gdal.Open(os.path.join(args.outDir, cogName(year, k, model))).ReadAsArray().astype(np.float64) for k in ('SMB', 'ablation'))
        years = cogYears()
    else:
        (mx, my, mIce, mGt), years = (marYears if args.model == 'mar' else racmoYears)(args.srcDir)
        # nearest ice cell for every model cell, and the interpolation weights at the 5 km ice cells
        src = np.column_stack([mx.ravel(), my.ravel()])
        iceIdx = np.flatnonzero(mIce.ravel())
        fill = iceIdx[cKDTree(src[iceIdx]).query(src)[1]]
        tri = Delaunay(src)
        tgt = np.column_stack([xx[onIce], yy[onIce]])
        simp = tri.find_simplex(tgt)
        assert (simp >= 0).all(), 'ice cells outside the model grid'
        T = tri.transform[simp]
        bary = np.einsum('ijk,ik->ij', T[:, :2], tgt - T[:, 2])
        w = np.column_stack([bary, 1 - bary.sum(axis=1)])
        vert = tri.simplices[simp]
    srs = osr.SpatialReference()
    srs.ImportFromEPSG(3031)
    regions = sorted(set(regionOf.values()) | {'East'})
    regionK = [regionOf.get(n, 'East') if n else '' for n in names]
    gRegion = []
    for k in range(len(gNames)):
        inB = basin[(glacier == k) & (basin >= 0)]
        gRegion.append(regionK[np.bincount(inB).argmax()] if len(inB) else '')
    out = {'years': [], 'smb': {'all': [], 'shelves': [], 'regions': {r: [] for r in regions}, 'basins': [[] for _ in names],
                                'glacierBasins': [[] for _ in gNames]}}
    out['ablation'] = json.loads(json.dumps(out['smb']))
    for year, smb, abl in years:
        out['years'].append(year)
        for kind, v in (('SMB', smb), ('ablation', abl)):
            if args.totals:
                a = v
            else:
                vf = np.nan_to_num(v.ravel())[fill]
                a = np.full(xx.shape, noData, np.float32)
                a[onIce] = (vf[vert] * w).sum(axis=1)
                mem = gdal.GetDriverByName('MEM').Create('', xx.shape[1], xx.shape[0], 1, gdal.GDT_Float32)
                mem.SetGeoTransform(gt)
                mem.SetProjection(srs.ExportToWkt())
                mem.GetRasterBand(1).WriteArray(a)
                mem.GetRasterBand(1).SetNoDataValue(noData)
                mem.GetRasterBand(1).SetUnitType('m w.e./yr')
                opts = [o if o != 'EPSG:3413' else 'EPSG:3031' for o in cogOptions]  # cogOptions assigns Greenland's projection
                gdal.Translate(os.path.join(args.outDir, cogName(year, kind, model)), mem,
                               options=opts + ['-co', 'PREDICTOR=FLOATING_POINT', '-co', 'OVERVIEW_RESAMPLING=AVERAGE'])
            g = np.where(onIce, a, 0.) * area * 1e-9  # Gt/yr per cell (m w.e. x 1000 kg/m3 / 1e12)
            s = out['smb' if kind == 'SMB' else 'ablation']
            tot = np.bincount(basin[basin >= 0], g[basin >= 0], minlength=len(names))
            for k, t in enumerate(tot):
                s['basins'][k].append(round(float(t), 4))
            for k, t in enumerate(np.bincount(glacier[glacier >= 0], g[glacier >= 0], minlength=len(gNames))):
                s['glacierBasins'][k].append(round(float(t), 4))
            s['all'].append(round(float(tot.sum()), 3))
            s['shelves'].append(round(float(g[shelf].sum()), 3))
            for r in regions:
                s['regions'][r].append(round(float(sum(t for t, rr in zip(tot, regionK) if rr == r)), 3))
            if kind == 'SMB' and not args.totals:
                native = np.nansum(np.where(mIce, smb, 0) * mGt)
        sm, ab = out['smb'], out['ablation']
        own = '' if args.totals else f" (model's own ice {native:.1f})"
        print(f"{year}: SMB grounded {sm['all'][-1]:.1f}, shelves {sm['shelves'][-1]:.1f}{own}; "
              f"ablation grounded {ab['all'][-1]:.1f}, shelves {ab['shelves'][-1]:.1f} Gt/yr", flush=True)
    prefix, coll, what, second = models[model][:4]
    sm, ab = out['smb'], out['ablation']
    js = {'unit': 'Gt/yr', 'what': f'surface mass balance and ablation summed over each basin ({what})',
          'basinFile': 'data/antarcticBoundaries.json', 'years': out['years'], 'all': sm['all'],
          'allName': 'the grounded ice sheet (the MEaSUREs basins, islands included)', 'shelves': sm['shelves'], 'regions': sm['regions'],
          'ablation': {'all': ab['all'], 'shelves': ab['shelves'], 'regions': ab['regions']},
          'basins': [{'name': n or 'islands', 'region': r, 'total': t, 'ablation': q} for n, r, t, q in zip(names, regionK, sm['basins'], ab['basins'])],
          'glacierBasins': [{'name': n.replace('_', ' '), 'region': r, 'total': t, 'ablation': q}
                            for n, r, t, q in zip(gNames, gRegion, sm['glacierBasins'], ab['glacierBasins'])]}
    name = os.path.join(args.outDir, f'{coll}-basinTotals.json')
    with open(name, 'w') as fp:
        json.dump(js, fp, separators=(',', ':'))
    print(f'{len(names)} basins, {len(gNames)} glacier basins, {len(out["years"])} years -> {name}')


if __name__ == '__main__':
    main()
