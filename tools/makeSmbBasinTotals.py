"""Basin totals of the viewer's SMB collection (makeSmbLayers.py): for every year, the SMB and runoff summed over each basin of
src/data/greenlandBasins.json, over each Mouginot and Rignot (2019) region and over the whole grid, in Gt/yr, from the
full-resolution COGs with each 1 km cell's true area (the polar stereographic cell area over the scale factor
squared). A cell counts in a basin when its center is inside an odd number of the basin's rings, as the viewer
draws them. Basin names and regions come from the shapefile the basin file was made from, matched by order.

    python makeSmbBasinTotals.py /Volumes/insar1/ian/viewerLayers/cogs/smb ../src/data/greenlandBasins.json \\
        /Volumes/insar9/ian/Sentinel1/GreenlandBasins_Mouginot2019/Greenland_Basins_PS_v1.4.2.shp

writes <cogDir>/racmo-smb-basinTotals.json (with --model mar, mar-smb-basinTotals.json), uploaded next to the catalog.
"""
import argparse
import glob
import json
import os
import re

import numpy as np
import pyproj
from matplotlib.path import Path
from osgeo import gdal, ogr

from makeGreenlandBasins import ringArea
from makeSmbLayers import models

gdal.UseExceptions()


def basinNames(shapefile, nBasins, minArea=10):
    """(name, region) per basin of the viewer file: the shapefile's features in order, without the ICE_CAPS ones
    or those left with no ring of minArea km2 (as makeGreenlandBasins.py writes them)."""
    ds = ogr.Open(shapefile)
    out = []
    for f in ds.GetLayer():
        name = (f.GetField('NAME') or '').strip()
        if name.startswith('ICE_CAPS'):
            continue
        g = f.GetGeometryRef()
        polys = [g.GetGeometryRef(i) for i in range(g.GetGeometryCount())] if g.GetGeometryType() == ogr.wkbMultiPolygon else [g]
        big = any(ringArea([v for i in range(r.GetPointCount()) for v in r.GetPoint_2D(i)]) >= minArea
                  for p in polys for r in (p.GetGeometryRef(k) for k in range(p.GetGeometryCount())))
        if big:
            out.append((name.replace('_', ' '), (f.GetField('SUBREGION1') or '').strip()))
    assert len(out) == nBasins, (len(out), nBasins)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('cogDir')
    parser.add_argument('basinFile')
    parser.add_argument('shapefile')
    parser.add_argument('--model', choices=list(models), default='racmo')
    args = parser.parse_args()
    prefix, coll, what, second = models[args.model][:4]
    cogs = sorted(glob.glob(os.path.join(args.cogDir, f'{prefix}_ERA5_SMB_1km_[0-9][0-9][0-9][0-9].tif')))
    ds = gdal.Open(cogs[0])
    gt, nx, ny = ds.GetGeoTransform(), ds.RasterXSize, ds.RasterYSize
    x = gt[0] + (np.arange(nx) + 0.5) * gt[1]
    y = gt[3] + (np.arange(ny) + 0.5) * gt[5]
    xx, yy = np.meshgrid(x, y)
    lat, lon = pyproj.Transformer.from_crs('EPSG:3413', 'EPSG:4326').transform(xx, yy)
    cellArea = gt[1] * -gt[5] / pyproj.Proj(pyproj.CRS(3413)).get_factors(lon, lat).areal_scale  # m2
    basins = json.load(open(args.basinFile))['basins']
    names = basinNames(args.shapefile, len(basins))
    masks = []
    for b in basins:
        rings = [np.array(r).reshape(-1, 2) for r in b[1:]]
        x0, y0 = min(r[:, 0].min() for r in rings), min(r[:, 1].min() for r in rings)
        x1, y1 = max(r[:, 0].max() for r in rings), max(r[:, 1].max() for r in rings)
        c0, c1 = max(0, int((x0 - gt[0]) / gt[1])), min(nx, int((x1 - gt[0]) / gt[1]) + 1)
        r0, r1 = max(0, int((y1 - gt[3]) / gt[5])), min(ny, int((y0 - gt[3]) / gt[5]) + 1)
        pts = np.column_stack([xx[r0:r1, c0:c1].ravel(), yy[r0:r1, c0:c1].ravel()])
        inside = np.zeros(len(pts), bool)
        for r in rings:
            inside ^= Path(r).contains_points(pts)
        masks.append((r0, r1, c0, c1, inside.reshape(r1 - r0, c1 - c0)))
    regions = sorted({r for _, r in names if r})
    years = []
    sums = {kind: {'all': [], 'regions': {r: [] for r in regions}, 'basins': [[] for _ in basins]} for kind in ('SMB', second)}
    for cog in cogs:
        years.append(int(re.search(r'_(\d{4})\.tif$', cog).group(1)))
        for kind, s in sums.items():
            a = gdal.Open(cog.replace('_SMB_', f'_{kind}_')).ReadAsArray().astype(np.float64)
            gt_ = np.where(a > -9000, a, 0.) * cellArea * 1e-9  # Gt/yr per cell
            s['all'].append(round(gt_.sum(), 3))
            tot = [gt_[r0:r1, c0:c1][m].sum() for r0, r1, c0, c1, m in masks]
            for k, t in enumerate(tot):
                s['basins'][k].append(round(t, 4))
            for r in regions:
                s['regions'][r].append(round(sum(t for t, (_, rr) in zip(tot, names) if rr == r), 3))
        print(years[-1], f"SMB grid {sums['SMB']['all'][-1]:.1f}, {second} grid {sums[second]['all'][-1]:.1f} Gt/yr", flush=True)
    smb, ro = sums['SMB'], sums[second]
    out = {'unit': 'Gt/yr', 'what': f'surface mass balance and {second} summed over each basin ({what})',
           'basinFile': 'data/greenlandBasins.json', 'years': years, 'all': smb['all'],
           'allName': 'all of Greenland (ice sheet and peripheral ice caps on the GIMP ice mask)', 'regions': smb['regions'],
           second: {'all': ro['all'], 'regions': ro['regions']},
           'basins': [{'name': n, 'region': r, 'total': t, second: q} for (n, r), t, q in zip(names, smb['basins'], ro['basins'])]}
    name = os.path.join(args.cogDir, f'{coll}-basinTotals.json')
    with open(name, 'w') as fp:
        json.dump(out, fp, separators=(',', ':'))
    print(f'{len(basins)} basins, {len(regions)} regions, {len(years)} years -> {name}')


if __name__ == '__main__':
    main()
