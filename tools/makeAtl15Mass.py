"""ICESat-2 ATL15 mass change (Gt, firn-air corrected) of the viewer's Greenland basins, regions and ice sheet, by B. Smith's
recipe (/home/ben/notebooks/mass_change/polygon_mass_balance_howto.md; the functions of his imbie_funcs.py,
full 2.5 km route): dM(t) = 0.917 sum_i w_i [dh_i(t) - dFAC_i(t) - db_GIA,i(t) - db_el,i(t)], everything relative to
2020.0, w_i = minimum ATL15 ice_area x the grounded fraction of the cell inside the polygon; GSFC-FDM v1.2.1 (Jul26) firn
air; sigma from the 40 km height error and the FAC error (linear within a polygon). Writes
<outDir>/atl15-gl-1mo-massTotals.json: times (decimal years), and for all (the union of the basins: the ice sheet,
without peripheral ice caps), each region and each basin of src/data/greenlandBasins.json (in its order) dM and sigma.
Antarctica (src/data/antarcticBoundaries.json, its 19 MEaSUREs basins, islands included, and its 199 glacier basins;
the A1-A4 tiles; EPSG 3031) writes atl15-aa-1mo-massTotals.json, with glacierBasins as well.

His region_weights (since 2026-12-03) shares a cell's ice among all the polygons of a call, so each call gets one
partition: the basins, with the regions and the ice sheet as their groups (sums), and, for Antarctica, the glacier
basins in a second call.

Runs in Ben's environment, with its PROJ/GDAL data:

    env PROJ_DATA=/home/ben/miniforge3/envs/devel/share/proj GDAL_DATA=/home/ben/miniforge3/envs/devel/share/gdal \\
        PYTHONPATH=/home/ben/git_repos/pointCollection MPLBACKEND=Agg /home/ben/miniforge3/envs/devel/bin/python \\
        makeAtl15Mass.py ../src/data/greenlandBasins.json mar-smb-basinTotals.json <outDir>
        makeAtl15Mass.py ../src/data/antarcticBoundaries.json racmo-smb-ant-basinTotals.json <outDir>
(the SMB totals give each basin's region.)
"""
import glob
import json
import sys
import time

import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

basinFile, marFile, outDir = sys.argv[1:4]
sys.path.insert(0, '/home/ben/notebooks/mass_change')
import imbie_funcs  # his functions (the notebook's first cells now also write his 10 km grids)
ns = vars(imbie_funcs)
ns['FDM_files'] = {'GL': f'{imbie_funcs.FDM_dir}/gsfc_fdm_v1_2_1_gris_Jul26.nc', 'AA': f'{imbie_funcs.FDM_dir}/gsfc_fdm_v1_2_1_ais_Jul26.nc'}
pc, ATL15_dir = ns['pc'], ns['ATL15_dir']

bounds = json.load(open(basinFile))
ant = 'glacierBasins' in bounds
smb = json.load(open(marFile))
regionOf = [b['region'] for b in smb['basins']]


def polygons(basins, key):
    polys = {}
    for k, b in enumerate(basins):  # a basin is the area inside an odd number of its rings
        p = None
        for r in b[1:]:
            q = Polygon(np.array(r).reshape(-1, 2)).buffer(0)
            p = q if p is None else p.symmetric_difference(q)
        polys[f'{key}{k}'] = p.buffer(0)
    return polys


polys = polygons(bounds['basins'], 'b')
groups = {r: [f'b{k}' for k in range(len(polys)) if regionOf[k] == r] for r in sorted(set(regionOf) - {''})}
groups['all'] = list(polys)
gPolys = polygons(bounds['glacierBasins'], 'g') if ant else {}

t0 = time.time()
if ant:
    epsg, fdm = 3031, ns['FDM_files']['AA']
    floating = pc.grid.data().from_file('/home/ben/git_repos/ATL1415/masks/Antarctic/BedMachineAntarcticaOceanv2.tif')
    uplift = pc.grid.data().from_nc(f'{ATL15_dir}/ATL15_AA_0332_1mo_10km_006_03_dh_minus_FAC_Jul26.nc', fields=['delta_GIA', 'delta_elastic'])
    D = ns['read_ATL15'](sorted(glob.glob(f'{ATL15_dir}/south_monthly/A?/ATL15_A?_0332_1mo_2.5km_006_03.nc')), fields=['delta_h', 'ice_area'])
    D40 = ns['read_ATL15'](sorted(glob.glob(f'{ATL15_dir}/south_monthly/A?/ATL15_A?_0332_1mo_40km_006_03.nc')), fields=['delta_h_sigma'])
else:
    epsg, fdm = 3413, ns['FDM_files']['GL']
    floating = pc.grid.data().from_file('/home/ben/git_repos/ATL1415/masks/Arctic/BedMachineGreenland-2021-04-20_shelf_125m.tif')
    uplift = pc.grid.data().from_nc(f'{ATL15_dir}/ATL15_GL_0332_1mo_10km_006_02_dh_minus_FAC_Jul26.nc', fields=['delta_GIA', 'delta_elastic'])
    D = ns['read_ATL15'](f'{ATL15_dir}/GL_monthly/ATL15_GL_0332_1mo_2.5km_006_02.nc', fields=['delta_h', 'ice_area'])
    D40 = ns['read_ATL15'](f'{ATL15_dir}/GL_monthly/ATL15_GL_0332_1mo_40km_006_02.nc', fields=['delta_h_sigma'])
uplift.t = 2018 + np.asarray(uplift.t) / 365.25
print(f'loaded in {time.time() - t0:.0f} s; {len(polys)} basins, {len(groups)} groups, {len(gPolys)} glacier basins', flush=True)
t0 = time.time()
res = ns['region_mass_series'](D, D40, polys, groups, floating, epsg, fdm, uplift=uplift)
if gPolys:
    res.update(ns['region_mass_series'](D, D40, gPolys, {}, floating, epsg, fdm, uplift=uplift))
print(f'mass series in {time.time() - t0:.0f} s', flush=True)

def entry(r):
    return {'dM': [round(float(v), 4) for v in r['dM']], 'sigma': [round(float(v), 4) for v in r['sigma_dM']],
            'area': round(float(r['area']), 1), 'observed': round(float(r['area_observed']), 1), 'noFAC': round(float(r['no_FAC_fraction']), 4)}
first = next(iter(res.values()))
out = {'unit': 'Gt', 'what': 'mass change since 2020.0, ICESat-2 ATL15 rel006 corrected for firn air (GSFC-FDM v1.2.1) and bedrock uplift (B. Smith\'s recipe)',
       'times': [round(float(t), 5) for t in first['t']], 'all': entry(res['all']),
       'allName': 'the grounded ice sheet (the MEaSUREs basins, islands included)' if ant else 'the ice sheet (the union of the basins; no peripheral ice caps)',
       'regions': {r: entry(res[r]) for r in groups if r != 'all'}, 'basins': [entry(res[f'b{k}']) for k in range(len(polys))]}
if ant:
    out['glacierBasins'] = [entry(res[f'g{k}']) for k in range(len(gPolys))]
name = f'{outDir}/atl15-{"aa" if ant else "gl"}-1mo-massTotals.json'
with open(name, 'w') as fp:
    json.dump(out, fp, separators=(',', ':'))
print(f'-> {name}; ice sheet dM at the last epoch {out["all"]["dM"][-1]:.1f} +- {out["all"]["sigma"][-1]:.1f} Gt')
