"""Default flux gates for the Greenland basins (Mouginot and Rignot, 2019), or with --sheet aa the Antarctic glacier
basins (MEaSUREs) inside an Antarctic velocity mosaic (the Amundsen Sea annual mosaics), and their ice discharge.

A gate is the line a fixed distance d inland of the ocean, the floating ice and each glacier's latest front
(NSIDC-0642 v2, the newest winter, 2020-21), kept where the ice is grounded and flows faster than --minSpeed,
following Mankoff et al. (2020). Its discharge is the speed across the line times the BedMachine v7 thickness,
summed every --step metres in ice (917 kg/m3), as the viewer's Draw gate does. Running several distances shows
how much a basin's discharge depends on where its gate is.

    python makeDefaultGates.py <vx.tif> <BedMachineGreenland-v7.nc> <outDir> [--dist 2 3 4 5 6 8] [--minSpeed 100]
    python makeDefaultGates.py --sheet aa <ASE annual vx.tif> <BedMachineAntarctica v4 .nc> <outDir> --dist 5

In Antarctica the sea is the ocean and floating ice of BedMachine Antarctica v4 and the newest NSIDC-0498 v2.1 grounding
line of each Amundsen Sea glacier (src/data/aseGroundingLines.json), in place of the fronts; a basin gets a gate only
when its whole gate lies inside the mosaic (--minCover of its grounded-ice gate samples inside the mosaic's footprint,
its gaps filled; the gaps along a gate are filled when its discharge is summed).

Writes <outDir>/gates_<d>km.json (per basin: discharge, error and the gate's parts as flat [x0, y0, ...] lines
in EPSG:3413 metres), <outDir>/discharge.csv (basin by distance) and prints the totals. The vy and ex/ey files are
found beside the vx file. The ± adds the velocity error across the gate and the BedMachine thickness error, each
summed along the gate as if fully correlated (an upper bound), as in the viewer.
"""
import argparse
import csv
import json
import os

import contourpy
import numpy as np
from osgeo import gdal, ogr, osr
from scipy import ndimage

gdal.UseExceptions()
here = os.path.dirname(os.path.abspath(__file__))
rhoIce = 917.
cogs = '/Volumes/insar1/ian/viewerLayers/cogs'
sheets = {
    'gl': {'epsg': 3413, 'key': 'basins', 'basins': os.path.join(here, '../src/data/greenlandBasins.json'), 'thickness': 'BedMachine v7',
           'termini': os.path.join(here, '../src/data/greenlandTermini.json'), 'names': f'{cogs}/mar-smb/mar-smb-basinTotals.json',
           'seaText': 'the NSIDC-0642 v2 2020-21 fronts, ocean and floating ice (BedMachine v7)'},
    'aa': {'epsg': 3031, 'key': 'glacierBasins', 'basins': os.path.join(here, '../src/data/antarcticBoundaries.json'), 'thickness': 'BedMachine Antarctica v4',
           'termini': os.path.join(here, '../src/data/aseGroundingLines.json'), 'names': f'{cogs}/mar-smb-ant/mar-smb-ant-basinTotals.json',
           'seaText': 'the newest NSIDC-0498 v2.1 grounding lines, ocean and floating ice (BedMachine Antarctica v4)'},
}


def readBand(path, like=None, alg='near'):
    """A band as float32 (no data NaN), warped onto the grid of like (a GDAL dataset) if given."""
    ds = gdal.Open(path)
    if like is not None:
        gt = like.GetGeoTransform()
        ds = gdal.Warp('', ds, format='MEM', outputBounds=(gt[0], gt[3] + like.RasterYSize * gt[5], gt[0] + like.RasterXSize * gt[1], gt[3]),
                       width=like.RasterXSize, height=like.RasterYSize, dstSRS=like.GetProjection(), resampleAlg=alg)
    b = ds.GetRasterBand(1)
    a = b.ReadAsArray().astype(np.float32)
    nd = b.GetNoDataValue()
    if nd is not None:
        a[a == nd] = np.nan
    return a, ds.GetGeoTransform()


def rasterize(geoms, like, values, allTouched=False):
    """Burn OGR geometries (in the grid's projection) into an int32 grid like the dataset given."""
    srs = osr.SpatialReference(wkt=like.GetProjection())
    mem = ogr.GetDriverByName('Memory').CreateDataSource('')
    lyr = mem.CreateLayer('g', srs)
    lyr.CreateField(ogr.FieldDefn('v', ogr.OFTInteger))
    for g, v in zip(geoms, values):
        f = ogr.Feature(lyr.GetLayerDefn()); f.SetGeometry(g); f.SetField('v', int(v)); lyr.CreateFeature(f)
    out = gdal.GetDriverByName('MEM').Create('', like.RasterXSize, like.RasterYSize, 1, gdal.GDT_Int32)
    out.SetGeoTransform(like.GetGeoTransform()); out.SetProjection(like.GetProjection())
    gdal.RasterizeLayer(out, [1], lyr, options=['ATTRIBUTE=v'] + (['ALL_TOUCHED=TRUE'] if allTouched else []))
    return out.GetRasterBand(1).ReadAsArray()


def ring(xy):
    r = ogr.Geometry(ogr.wkbLinearRing)
    for k in range(0, len(xy), 2):
        r.AddPoint_2D(xy[k], xy[k + 1])
    r.CloseRings()
    return r


class Sampler:
    """Bilinear (or nearest) samples of a grid with geotransform gt at map coordinates."""

    def __init__(self, a, gt):
        self.a, self.gt = a, gt

    def __call__(self, x, y, order=1):
        col = (x - self.gt[0]) / self.gt[1] - 0.5
        row = (y - self.gt[3]) / self.gt[5] - 0.5
        return ndimage.map_coordinates(self.a, [row, col], order=order, mode='constant', cval=np.nan)


def densify(x, y, step):
    """Points every step metres along a polyline, with each point's unit tangent."""
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    if s[-1] < step:
        return None
    t = np.arange(step / 2, s[-1], step)
    if len(t) < 2:
        return None
    xs, ys = np.interp(t, s, x), np.interp(t, s, y)
    tx, ty = np.gradient(xs), np.gradient(ys)
    n = np.hypot(tx, ty); n[n == 0] = 1
    return xs, ys, tx / n, ty / n


def gateFlux(xs, ys, nx, ny, step, f):
    """Discharge (Gt/yr) and its error at each sample, with the normal (nx, ny) pointing downstream."""
    vn = f['vx'](xs, ys) * nx + f['vy'](xs, ys) * ny
    en = np.abs(f['ex'](xs, ys) * nx) + np.abs(f['ey'](xs, ys) * ny)
    h, eh = f['h'](xs, ys), f['eh'](xs, ys)
    q = rhoIce * vn * h * step * 1e-12
    e = rhoIce * (np.abs(en * h) + np.abs(vn * eh)) * step * 1e-12
    return q, e


def latestLines(termini):
    """Each glacier's latest front (greenlandTermini.json: [year, glacier, ..., x0, y0, ...]) or, from
    aseGroundingLines.json ([year, date, sensor, glacier, piece, ...]), its newest grounding line, as OGR lines."""
    T = json.load(open(termini))
    rows = [(fr[0], fr[1], [fr[4:]]) for fr in T['fronts']] if 'fronts' in T else [(ln[0], ln[3], ln[4:]) for ln in T['lines']]
    latest = {}
    for year, name, pieces in rows:
        if name not in latest or year > latest[name][0]:
            latest[name] = (year, pieces)
        elif year == latest[name][0]:
            latest[name][1].extend(pieces)
    lines = []
    for _, pieces in latest.values():
        for xy in pieces:
            g = ogr.Geometry(ogr.wkbLineString)
            for k in range(0, len(xy) - 1, 2):
                g.AddPoint_2D(xy[k], xy[k + 1])
            lines.append(g)
    print(f'{len(latest)} glaciers, newest line {max(v[0] for v in latest.values())}', flush=True)
    return lines


def seaDistance(mask, vel, gt, termini):
    """The sea (ocean, floating ice, each glacier's latest front or grounding line and the ice cut off below it) and
    every cell's distance from it (m), on the velocity grid."""
    # the latest front of each glacier, cutting the ice downstream of it off from the ice sheet
    lines = latestLines(termini)
    frontPix = rasterize(lines, vel, [1] * len(lines), allTouched=True) > 0
    cellKm2 = (gt[1] / 1000) ** 2
    ice = (mask == 2) & ~frontPix
    lab, n = ndimage.label(ice)  # 4-connected: a front burnt with ALL_TOUCHED blocks it
    size = np.bincount(lab.ravel())
    size[0] = 0
    sea = (mask == 0) | (mask == 3) | frontPix
    touch = np.unique(lab[ndimage.binary_dilation(sea) & (lab > 0)])
    cut = np.isin(lab, touch[(size[touch] < 0.2 * size.max()) & (size[touch] * cellKm2 < 300)])  # fjord pieces under 300 km2
    sea |= cut
    print(f'{cut.sum() * cellKm2:.0f} km2 of BedMachine ice downstream of the latest fronts', flush=True)
    dist = ndimage.distance_transform_edt(~sea).astype(np.float32) * gt[1]
    return sea, dist


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('vx'); ap.add_argument('bedMachine'); ap.add_argument('outDir')
    ap.add_argument('--sheet', choices=['gl', 'aa'], default='gl', help='Greenland or Antarctica (the glacier basins)')
    ap.add_argument('--minCover', type=float, default=0.95, help='Antarctica: a basin\'s gate must lie inside the mosaic over this fraction of it')
    ap.add_argument('--dist', type=float, nargs='+', default=[2, 3, 4, 5, 6, 8], help='gate distances inland (km)')
    ap.add_argument('--minSpeed', type=float, default=100, help='keep gate samples faster than this (m/yr)')
    ap.add_argument('--step', type=float, default=50, help='sample spacing along a gate (m)')
    ap.add_argument('--basins'); ap.add_argument('--termini'); ap.add_argument('--names')
    a = ap.parse_args()
    S = sheets[a.sheet]
    a.basins, a.termini, a.names = a.basins or S['basins'], a.termini or S['termini'], a.names or S['names']
    os.makedirs(a.outDir, exist_ok=True)

    vel = gdal.Open(a.vx)
    vx, gt = readBand(a.vx)
    vy, _ = readBand(a.vx.replace('_vx_', '_vy_'))
    ex, _ = readBand(a.vx.replace('_vx_', '_ex_'))
    ey, _ = readBand(a.vx.replace('_vx_', '_ey_'))
    bm = lambda v: f'NETCDF:"{a.bedMachine}":{v}'
    mask, _ = readBand(bm('mask'), vel, 'mode')  # 0 ocean, 1 land, 2 grounded ice, 3 floating ice, 4 other land
    h, hgt = readBand(bm('thickness'))
    eh, _ = readBand(bm('errbed'))
    f = {'vx': Sampler(vx, gt), 'vy': Sampler(vy, gt), 'ex': Sampler(ex, gt), 'ey': Sampler(ey, gt),
         'h': Sampler(h, hgt), 'eh': Sampler(eh, hgt), 'mask': Sampler(mask, gt)}

    sea, dist = seaDistance(mask, vel, gt, a.termini)
    foot = Sampler(ndimage.binary_fill_holes(np.isfinite(vx)).astype(np.float32), gt)  # the mosaic's footprint, its gaps filled
    dRow, dCol = np.gradient(dist)
    gx, gy = Sampler(dCol / gt[1], gt), Sampler(dRow / gt[5], gt)  # dD/dx, dD/dy in map coordinates

    B = json.load(open(a.basins))[S['key']]
    names = json.load(open(a.names))[S['key']]
    geoms = []
    for b in B:
        g = ogr.Geometry(ogr.wkbMultiPolygon)
        for r in b[1:]:
            p = ogr.Geometry(ogr.wkbPolygon); p.AddGeometry(ring(r)); g.AddGeometry(p)
        geoms.append(g)
    bIdx = rasterize(geoms, vel, range(1, len(B) + 1))
    fb = Sampler(bIdx.astype(np.float32), gt)

    gen = contourpy.contour_generator(z=dist)
    table = {}
    for d in a.dist:
        per, cover = {}, {}
        for ln in gen.lines(d * 1000):
            xs0 = gt[0] + (ln[:, 0] + 0.5) * gt[1]
            ys0 = gt[3] + (ln[:, 1] + 0.5) * gt[5]
            s = densify(xs0, ys0, a.step)
            if s is None:
                continue
            xs, ys, tx, ty = s
            nx, ny = ty, -tx
            flip = nx * gx(xs, ys) + ny * gy(xs, ys) > 0  # point downstream: toward the sea, where the distance falls
            nx[flip], ny[flip] = -nx[flip], -ny[flip]
            spd = np.hypot(f['vx'](xs, ys), f['vy'](xs, ys))
            bk = np.nan_to_num(fb(xs, ys, order=0)).astype(int)
            grounded = (f['mask'](xs, ys, order=0) == 2) & (bk > 0) & np.isfinite(f['h'](xs, ys))
            for k in np.unique(bk[grounded]):  # the gate's grounded samples inside the mosaic, per basin (Antarctic mosaic edges)
                c = cover.setdefault(int(k) - 1, [0, 0]); m = grounded & (bk == k)
                c[0] += int(m.sum()); c[1] += int((m & (foot(xs, ys, order=0) > 0)).sum())
            keep = (spd >= a.minSpeed) & grounded
            q, e = gateFlux(xs, ys, nx, ny, a.step, f)
            keep &= np.isfinite(q) & np.isfinite(e)
            # runs of kept samples in one basin are the gate's parts
            edges = np.flatnonzero(np.diff(np.concatenate([[0], keep.astype(int), [0]])))
            for i0, i1 in zip(edges[::2], edges[1::2]):
                for k in np.unique(bk[i0:i1]):
                    m = np.arange(i0, i1)[bk[i0:i1] == k]
                    r = per.setdefault(int(k) - 1, {'q': 0., 'e': 0., 'parts': []})
                    r['q'] += float(q[m].sum()); r['e'] += float(e[m].sum())
                    if len(m) > 1:
                        r['parts'].append([round(float(v)) for xy in zip(xs[m], ys[m]) for v in xy])
        if a.sheet == 'aa':  # only basins wholly inside the mosaic
            short = [k for k in per if cover[k][1] < a.minCover * cover[k][0]]
            print(f'd = {d:g} km: dropped {len(short)} basins the mosaic covers in part: ' + ', '.join(f"{names[k]['name']} {cover[k][1] / cover[k][0]:.0%}" for k in short), flush=True)
            per = {k: r for k, r in per.items() if k not in short}
        out = {str(k): {'name': names[k]['name'], 'region': names[k].get('region', ''), 'discharge': round(r['q'], 3),
                        'error': round(r['e'], 3), 'parts': r['parts']} for k, r in sorted(per.items())}
        json.dump({'distanceKm': d, 'minSpeed': a.minSpeed, 'velocity': os.path.basename(a.vx), 'thickness': S['thickness'], 'epsg': S['epsg'], 'sheet': a.sheet,
                   'basins': out}, open(os.path.join(a.outDir, f'gates_{d:g}km.json'), 'w'))
        for k, r in per.items():
            table.setdefault(k, {})[d] = r['q']
        tot = sum(r['q'] for r in per.values())
        print(f'd = {d:g} km: {len(per)} basins with gates, discharge {tot:.1f} Gt/yr '
              f'(± {sum(r["e"] for r in per.values()):.1f}, upper bound)', flush=True)
    with open(os.path.join(a.outDir, 'discharge.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['basin', 'name', 'region'] + [f'{d:g}km' for d in a.dist])
        for k in sorted(table):
            w.writerow([k, names[k]['name'], names[k].get('region', '')] + [f'{table[k].get(d, 0):.3f}' for d in a.dist])


def viewerGates(src, dst, tolerance=50., minLength=500.):
    """The viewer's default gates (data/greenlandGates.json) from one distance's gates_<d>km.json: per basin index,
    its parts simplified (Douglas-Peucker, tolerance m), dropping parts shorter than minLength m."""
    from shapely.geometry import LineString
    G = json.load(open(src))
    out = {}
    for k, b in G['basins'].items():
        parts = []
        for p in b['parts']:
            ln = LineString(list(zip(p[::2], p[1::2])))
            if ln.length >= minLength:
                parts.append([round(v) for xy in ln.simplify(tolerance).coords for v in xy])
        if parts:
            out[k] = parts
    S = sheets[G.get('sheet', 'gl')]
    json.dump({'source': f"makeDefaultGates.py: {G['distanceKm']:g} km inland of {S['seaText']}, where {G['velocity']} is faster than {G['minSpeed']:g} m/yr",
               'epsg': S['epsg'], 'distanceKm': G['distanceKm'], 'basins': out}, open(dst, 'w'), separators=(',', ':'))
    print(f'{len(out)} basins, {sum(len(v) for v in out.values())} parts -> {dst} ({os.path.getsize(dst) / 1e3:.0f} kB)')


def viewerAreas(vx, bedMachine, dst, sheet='gl', tolerance=100.):
    """Adds to the viewer's default gates (dst, data/greenlandGates.json) each gated basin's area above its gate: the
    basin outline less the ice within the gates' distance of the sea (the strip below the gate, the floating ice and the
    ocean), as rings (even-odd: holes are rings too) simplified to tolerance m; and the land-terminating basins, those
    whose grounded ice touches no sea anywhere (BedMachine mask, the latest fronts) and that have no gate."""
    S = sheets[sheet]
    from shapely.geometry import Polygon, MultiPolygon, shape
    from shapely.ops import unary_union
    G = json.load(open(dst))
    d = G['distanceKm'] * 1000.
    vel = gdal.Open(vx)
    gt = vel.GetGeoTransform()
    mask, _ = readBand(f'NETCDF:"{bedMachine}":mask', vel, 'mode')
    sea, dist = seaDistance(mask, vel, gt, S['termini'])
    B = json.load(open(S['basins']))[S['key']]
    polys = [unary_union([Polygon(list(zip(r[::2], r[1::2]))).buffer(0) for r in b[1:]]) for b in B]
    geoms = [ogr.CreateGeometryFromWkb(p.wkb) for p in polys]
    bIdx = rasterize(geoms, vel, range(1, len(B) + 1))
    contact = ndimage.binary_dilation(sea) & (mask == 2) & ~sea  # grounded ice beside the sea
    nContact = np.bincount(bIdx[contact], minlength=len(B) + 1)[1:]
    # (Antarctica: none, since the mosaic covers only some of the basins)
    land = [] if sheet == 'aa' else [k for k in range(len(B)) if nContact[k] == 0 and str(k) not in G['basins']]
    below = (dist < d).astype(np.uint8)
    areas = {}
    for k in map(int, G['basins']):
        x0, y0, x1, y1 = polys[k].bounds
        c0, r0 = max(0, int((x0 - gt[0]) / gt[1]) - 2), max(0, int((y1 - gt[3]) / gt[5]) - 2)
        c1, r1 = min(vel.RasterXSize, int((x1 - gt[0]) / gt[1]) + 3), min(vel.RasterYSize, int((y0 - gt[3]) / gt[5]) + 3)
        win = gdal.GetDriverByName('MEM').Create('', c1 - c0, r1 - r0, 1, gdal.GDT_Byte)
        win.SetGeoTransform((gt[0] + c0 * gt[1], gt[1], 0, gt[3] + r0 * gt[5], 0, gt[5]))
        win.GetRasterBand(1).WriteArray(below[r0:r1, c0:c1])
        srs = osr.SpatialReference(); srs.ImportFromEPSG(S['epsg'])
        mem = ogr.GetDriverByName('Memory').CreateDataSource('')
        lyr = mem.CreateLayer('b', srs); lyr.CreateField(ogr.FieldDefn('v', ogr.OFTInteger))
        gdal.Polygonize(win.GetRasterBand(1), win.GetRasterBand(1), lyr, 0)
        strip = unary_union([shape(json.loads(f.GetGeometryRef().ExportToJson())) for f in lyr]).simplify(tolerance / 2)
        above = polys[k].difference(strip).simplify(tolerance)
        above = [q for q in (above.geoms if hasattr(above, 'geoms') else [above]) if isinstance(q, Polygon) and q.area > 1e6]
        areas[str(k)] = [[round(v) for xy in r.coords[:-1] for v in xy] for q in above for r in [q.exterior, *q.interiors]]
    G['areas'] = areas
    G['landTerminating'] = land
    G['source'] += (f"; a gated basin's area is its outline less the ice within {G['distanceKm']:g} km of the sea; land-terminating "
                    "basins: no grounded ice beside the sea")
    json.dump(G, open(dst, 'w'), separators=(',', ':'))
    print(f'{len(areas)} areas, {len(land)} land-terminating basins -> {dst} ({os.path.getsize(dst) / 1e3:.0f} kB)')


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == 'viewer':  # python makeDefaultGates.py viewer gates_5km.json src/data/greenlandGates.json
        viewerGates(*sys.argv[2:4])
    elif len(sys.argv) > 1 and sys.argv[1] == 'areas':  # python makeDefaultGates.py areas <vx.tif> <BedMachine.nc> src/data/greenlandGates.json [aa]
        viewerAreas(*sys.argv[2:6])
    else:
        main()
