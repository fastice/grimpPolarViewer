"""ICESat-2 ATL15 mass change (Gt, firn-air corrected) of the viewer's Greenland basins, regions and ice sheet, by B. Smith's
recipe (/home/ben/notebooks/mass_change/polygon_mass_balance_howto.md; the functions of IMBIE_mass_change_2026.ipynb,
full 2.5 km route): dM(t) = 0.917 sum_i w_i [dh_i(t) - dFAC_i(t) - db_GIA,i(t) - db_el,i(t)], everything relative to
2020.0, w_i = minimum ATL15 ice_area x the grounded fraction of the cell inside the polygon; GSFC-FDM v1.2.1 (Jul26) firn
air; sigma from the 40 km height error and the FAC error (linear within a polygon). Writes
<outDir>/atl15-gl-1mo-massTotals.json: times (decimal years), and for all (the union of the basins: the ice sheet,
without peripheral ice caps), each region and each basin of src/data/greenlandBasins.json (in its order) dM and sigma.

Runs in Ben's environment, with its PROJ/GDAL data:

    env PROJ_DATA=/home/ben/miniforge3/envs/devel/share/proj GDAL_DATA=/home/ben/miniforge3/envs/devel/share/gdal \\
        PYTHONPATH=/home/ben/git_repos/pointCollection MPLBACKEND=Agg /home/ben/miniforge3/envs/devel/bin/python \\
        makeAtl15Mass.py ../src/data/greenlandBasins.json mar-smb-basinTotals.json <outDir>
(mar-smb-basinTotals.json gives each basin's region.)
"""
import json
import sys
import time

import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

basinFile, marFile, outDir = sys.argv[1:4]
nb = json.load(open('/home/ben/notebooks/mass_change/IMBIE_mass_change_2026.ipynb'))
ns = {}
for c in nb['cells']:  # his loader: every cell before the first plotting cell
    if c['cell_type'] != 'code':
        continue
    src = ''.join(c['source'])
    if src.startswith('mass_color'):
        break
    exec('\n'.join(l for l in src.split('\n') if not l.startswith('%')), ns)
pc, ATL15_dir = ns['pc'], ns['ATL15_dir']

basins = json.load(open(basinFile))['basins']
regionOf = [b['region'] for b in json.load(open(marFile))['basins']]
polys = {}
for k, b in enumerate(basins):  # a basin is the area inside an odd number of its rings
    p = None
    for r in b[1:]:
        q = Polygon(np.array(r).reshape(-1, 2)).buffer(0)
        p = q if p is None else p.symmetric_difference(q)
    polys[f'b{k}'] = p.buffer(0)
for r in sorted(set(regionOf)):
    polys[r] = unary_union([polys[f'b{k}'] for k in range(len(basins)) if regionOf[k] == r]).buffer(0)
polys['all'] = unary_union([polys[f'b{k}'] for k in range(len(basins))]).buffer(0)

t0 = time.time()
floating = pc.grid.data().from_file('/home/ben/git_repos/ATL1415/masks/Arctic/BedMachineGreenland-2021-04-20_shelf_125m.tif')
uplift = pc.grid.data().from_nc(f'{ATL15_dir}/ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc', fields=['delta_GIA', 'delta_elastic'])
uplift.t = 2018 + np.asarray(uplift.t) / 365.25
D = ns['read_ATL15'](f'{ATL15_dir}/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc', fields=['delta_h', 'ice_area'])
D40 = ns['read_ATL15'](f'{ATL15_dir}/GL_monthly/ATL15_GL_0332_1mo_40km_006_02.nc', fields=['delta_h_sigma'])
print(f'loaded in {time.time() - t0:.0f} s; {len(polys)} polygons', flush=True)
t0 = time.time()
res = ns['region_mass_series'](D, D40, polys, {}, floating, 3413, ns['FDM_files']['GL'], uplift=uplift)
print(f'mass series in {time.time() - t0:.0f} s', flush=True)

def entry(r):
    return {'dM': [round(float(v), 4) for v in r['dM']], 'sigma': [round(float(v), 4) for v in r['sigma_dM']],
            'area': round(float(r['area']), 1), 'observed': round(float(r['area_observed']), 1), 'noFAC': round(float(r['no_FAC_fraction']), 4)}
first = next(iter(res.values()))
out = {'unit': 'Gt', 'what': 'mass change since 2020.0, ICESat-2 ATL15 rel006 corrected for firn air (GSFC-FDM v1.2.1) and bedrock uplift (B. Smith\'s recipe)',
       'times': [round(float(t), 5) for t in first['t']], 'all': entry(res['all']), 'allName': 'the ice sheet (the union of the basins; no peripheral ice caps)',
       'regions': {r: entry(res[r]) for r in sorted(set(regionOf))}, 'basins': [entry(res[f'b{k}']) for k in range(len(basins))]}
name = f'{outDir}/atl15-gl-1mo-massTotals.json'
with open(name, 'w') as fp:
    json.dump(out, fp, separators=(',', ':'))
print(f'-> {name}; ice sheet dM at the last epoch {out["all"]["dM"][-1]:.1f} +- {out["all"]["sigma"][-1]:.1f} Gt')
