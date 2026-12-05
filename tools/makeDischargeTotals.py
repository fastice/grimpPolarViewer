"""Precomputed ice discharge of the Greenland basins for the viewer's Mass budget table and plot: every default gate
(src/data/greenlandGates.json, makeDefaultGates.py) integrated on every annual velocity mosaic (NSIDC-0725) as the
viewer's gates are (speed across the line times the BedMachine v7 thickness, 917 kg/m3, every --step m; velocity gaps
along a part filled from its neighbors), summed per basin, per Mouginot and Rignot (2019) region and over all basins.
Each part's downstream side is the sign of its flux summed over the mosaics, as in the viewer. A gate picked or drawn in
the viewer is still computed on the fly; these totals are only for the all-Greenland, region and basin rows.

Rerun with all the mosaics whenever a new annual mosaic is added to the NSIDC-0725 catalog (the file is rewritten),
then upload it next to the SMB totals:

    python makeDischargeTotals.py /Volumes/insar1/ian/viewerLayers/cogs/discharge/discharge-basinTotals.json \\
        /Volumes/insar9/ian/Sentinel1/Release/annualMosaics/Vel-*/release/GL_vel_mosaic_Annual_*_vx_v06.0.tif
    s3cmd put -P <that file> s3://ianj-grimp/public/display/discharge/

The vy, ex and ey files are found beside each vx file. With --sheet aa, the Amundsen Sea default gates
(src/data/aseGates.json) on the ASE annual mosaics with BedMachine Antarctica v4, per glacier basin only (no all or
region totals, since the mosaics cover only part of West Antarctica):

    python makeDischargeTotals.py --sheet aa /Volumes/insar1/ian/viewerLayers/cogs/discharge/discharge-ase-basinTotals.json \\
        /Volumes/insar10/ian/SentinelPIG/Release/annual/Vel-*/release/ASE_vel_mosaic_Annual_*_vx_v0*.tif
"""
import argparse
import datetime
import json
import os
import re

import numpy as np

from makeDefaultGates import Sampler, densify, gateFlux, readBand, sheets

here = os.path.dirname(os.path.abspath(__file__))


def fillGaps(v):
    """NaNs of a 1-D series interpolated from the finite samples on either side (held at the ends)."""
    ok = np.isfinite(v)
    if ok.all() or not ok.any():
        return v
    i = np.arange(len(v))
    return np.interp(i, i[ok], v[ok])


def partFlux(xy, f, step):
    """Discharge (Gt/yr) and its error across one part (flat [x0, y0, ...], map metres), the normal to the left of
    its direction, with velocity gaps filled along it; and the fraction of its ice samples with velocity."""
    p = np.array(xy, float).reshape(-1, 2)
    s = densify(p[:, 0], p[:, 1], step)
    if s is None:
        return 0., 0., 1.
    xs, ys, tx, ty = s
    nx, ny = -ty, tx
    h, eh = f['h'](xs, ys), f['eh'](xs, ys)
    ice = np.isfinite(h) & (h > 0)
    if not ice.any():
        return 0., 0., 1.
    vx, vy, ex, ey = (fillGaps(np.where(ice, f[k](xs, ys), np.nan)) for k in ('vx', 'vy', 'ex', 'ey'))
    cover = float(np.isfinite(f['vx'](xs, ys)[ice]).mean())
    g = {'vx': lambda *_: vx, 'vy': lambda *_: vy, 'ex': lambda *_: ex, 'ey': lambda *_: ey,
         'h': lambda *_: np.where(ice, h, 0.), 'eh': lambda *_: np.where(ice, eh, 0.)}
    q, e = gateFlux(xs, ys, nx, ny, step, g)
    return float(np.nansum(q)), float(np.nansum(e)), cover


def productId(vx):
    return os.path.basename(vx).replace('_vx_', '_')[:-4]


def productDates(pid):
    """GL_vel_mosaic_Annual_01Dec24_30Nov25_v06.0 -> ('2024-12-01', '2025-11-30')."""
    d = re.findall(r'_(\d\d[A-Z][a-z]{2}\d\d)', pid)
    return tuple(datetime.datetime.strptime(x, '%d%b%y').date().isoformat() for x in d[:2])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out')
    ap.add_argument('vx', nargs='+')
    ap.add_argument('--sheet', choices=['gl', 'aa'], default='gl', help='Greenland or the Amundsen Sea (Antarctic glacier basins)')
    ap.add_argument('--gates'); ap.add_argument('--bedMachine'); ap.add_argument('--names')
    ap.add_argument('--step', type=float, default=50, help='sample spacing along a gate (m)')
    ap.add_argument('--minCover', type=float, help='a basin\'s product is left out (null) when velocity covers less than this '
                    'fraction of its gate, weighted by each part\'s largest flux (default 0 Greenland, 0.8 Antarctica, as the viewer\'s gates)')
    a = ap.parse_args()
    S = sheets[a.sheet]
    a.minCover = (0.8 if a.sheet == 'aa' else 0.) if a.minCover is None else a.minCover
    raw = '/Volumes/insar1/ian/viewerLayers/raw/bedmachine/'
    a.gates = a.gates or os.path.join(here, '../src/data/', 'aseGates.json' if a.sheet == 'aa' else 'greenlandGates.json')
    a.bedMachine = a.bedMachine or raw + ('NSIDC-0756_BedMachineAntarctica_19700101-20191001_V04.1.nc' if a.sheet == 'aa' else 'BedMachineGreenland-v7.nc')
    a.names = a.names or S['names']
    G = json.load(open(a.gates))
    names = json.load(open(a.names))[S['key']]
    bm = lambda v: f'NETCDF:"{a.bedMachine}":{v}'
    h, hgt = readBand(bm('thickness'))
    eh, _ = readBand(bm('errbed'))
    f = {'h': Sampler(h, hgt), 'eh': Sampler(eh, hgt)}
    vxs = sorted(a.vx, key=lambda v: productDates(productId(v))[0])
    parts = [(int(k), p) for k, ps in G['basins'].items() for p in ps]
    q, e, cover = (np.zeros((len(parts), len(vxs))) for _ in range(3))
    for j, vx in enumerate(vxs):
        for k in ('vx', 'vy', 'ex', 'ey'):
            arr, gt = readBand(vx.replace('_vx_', f'_{k}_'))
            f[k] = Sampler(arr, gt)
        for i, (_, p) in enumerate(parts):
            q[i, j], e[i, j], cover[i, j] = partFlux(p, f, a.step)
        print(f'{productId(vx)}: {abs(q[:, j]).sum():.1f} Gt/yr before signs', flush=True)
    sign = np.sign(q.sum(1)); sign[sign == 0] = 1
    q *= sign[:, None]
    nB = len(names)
    bq, be = np.zeros((nB, len(vxs))), np.zeros((nB, len(vxs)))
    bc, bw = np.zeros((nB, len(vxs))), np.zeros(nB)
    w = np.abs(q).max(1)  # each part's weight in its basin's cover: its largest flux
    for i, (k, _) in enumerate(parts):
        bq[k] += q[i]; be[k] += e[i]; bc[k] += w[i] * cover[i]; bw[k] += w[i]
    bc /= np.where(bw > 0, bw, 1)[:, None]
    gap = (bc < a.minCover) & (bw > 0)[:, None]  # gated basins only
    bq[gap] = be[gap] = np.nan
    if gap.any():
        print(f'left out (velocity over less than {a.minCover:.0%} of the gate): ' + ', '.join(
            f"{names[k]['name']} {productDates(productId(vxs[j]))[0][:4]}" for k, j in zip(*np.nonzero(gap))), flush=True)
    regions = sorted({b.get('region', '') for b in names} - {''})
    rnd = lambda x: [round(float(v), 3) if np.isfinite(v) else None for v in x]
    mosaics = 'ASE annual mosaic' if a.sheet == 'aa' else 'NSIDC-0725 annual mosaic'
    out = {'source': f"makeDischargeTotals.py: the default gates ({G['distanceKm']:g} km inland; {os.path.basename(a.gates)}) on each "
                     f"{mosaics}, {S['thickness']} thickness; Gt/yr, error summed as correlated (upper bound)",
           'made': datetime.date.today().isoformat(),
           'products': [{'id': productId(v), 'start': productDates(productId(v))[0], 'end': productDates(productId(v))[1]} for v in vxs],
           'all': rnd(bq.sum(0)), 'allError': rnd(be.sum(0)),
           'regions': {r: rnd(bq[[b.get('region') == r for b in names]].sum(0)) for r in regions},
           'basins': [{'name': names[k]['name'], 'region': names[k].get('region', ''), 'gated': str(k) in G['basins'],
                       'discharge': rnd(bq[k]), 'error': rnd(be[k]), **({'cover': rnd(bc[k])} if str(k) in G['basins'] else {})} for k in range(nB)],
           'minCover': rnd(cover.min(0))}
    if a.sheet == 'aa':  # the mosaics cover only part of West Antarctica: basins only
        del out['all'], out['allError'], out['regions']
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    json.dump(out, open(a.out, 'w'), separators=(',', ':'))
    for p, t in zip(out['products'], np.nansum(bq, 0)):
        print(f"{p['id']}: {t:.1f} Gt/yr")
    print(f'-> {a.out} ({os.path.getsize(a.out) / 1e3:.0f} kB)')


if __name__ == '__main__':
    main()
