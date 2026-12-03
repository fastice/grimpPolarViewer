"""Write the viewer's Greenland basin file from the Mouginot and Rignot (2019) glacier drainage basins
(Mouginot, J. and Rignot, E., 2019, Glacier catchments/basins for the Greenland Ice Sheet, Dryad,
doi:10.7280/D1WT11), shapefile Greenland_Basins_PS_v1.4.2.shp.

Example:

    python makeGreenlandBasins.py Greenland_Basins_PS_v1.4.2.shp src/data/greenlandBasins.json --tolerance 100

The output has the layout of makeAntarcticBoundaries.py ('basins': [name, ring, ring, ...] with rings as flat
[x0, y0, x1, y1, ...] in EPSG:3413 metres, simplified with the Douglas-Peucker tolerance given). Names are left
empty: the viewer labels glaciers from its Glacier names layer. The seven ICE_CAPS_<region> features
(outlines of the peripheral ice caps, not ice-sheet basins) and rings smaller than --minArea km2 (islands, nunatak
holes) are dropped: thousands of them speckle the coast. 'regions' holds the seven regions of the same file
(SUBREGION1: NW, NO, NE, CE, SE, SW, CW), each the union of its basins, as [code, ring, ...]: the regional basins.
"""
import argparse
import json
import os

from osgeo import ogr, osr

from makeAntarcticBoundaries import readLayer


def ringArea(xy):
    return abs(sum(xy[i] * xy[i + 3] - xy[i + 2] * xy[i + 1] for i in range(0, len(xy) - 2, 2))) / 2e6


def readRegions(path, tolerance, minArea):
    """The union of each region's basins (no ICE_CAPS), simplified, as [code, ring, ...] in EPSG:3413 metres."""
    ds = ogr.Open(path)
    target = osr.SpatialReference()
    target.ImportFromEPSG(3413)
    target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    groups = {}
    for f in ds.GetLayer():
        if (f.GetField('NAME') or '').startswith('ICE_CAPS'):
            continue
        g = f.GetGeometryRef().Clone()
        g.TransformTo(target)
        groups.setdefault((f.GetField('SUBREGION1') or '').strip(), ogr.Geometry(ogr.wkbMultiPolygon))
        for p in ([g.GetGeometryRef(i) for i in range(g.GetGeometryCount())] if g.GetGeometryType() == ogr.wkbMultiPolygon else [g]):
            groups[(f.GetField('SUBREGION1') or '').strip()].AddGeometry(p)
    out = []
    for code in sorted(groups):
        u = groups[code].UnionCascaded().SimplifyPreserveTopology(tolerance)
        polys = [u.GetGeometryRef(i) for i in range(u.GetGeometryCount())] if u.GetGeometryType() == ogr.wkbMultiPolygon else [u]
        rings = [[round(v) for i in range(r.GetPointCount()) for v in r.GetPoint_2D(i)] for p in polys for r in (p.GetGeometryRef(k) for k in range(p.GetGeometryCount()))]
        out.append([code] + [r for r in rings if ringArea(r) >= minArea])
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('shapefile', help='Greenland_Basins_PS_v1.4.2.shp')
    parser.add_argument('output', help='output .json')
    parser.add_argument('--tolerance', type=float, default=100, help='simplification tolerance (m)')
    parser.add_argument('--minArea', type=float, default=10, help='smallest ring kept (km2)')
    args = parser.parse_args()
    basins, _ = readLayer(args.shapefile, args.tolerance, epsg=3413)
    basins = [b for b in ([b[0]] + [r for r in b[1:] if ringArea(r) >= args.minArea] for b in basins if not b[0].startswith('ICE_CAPS')) if len(b) > 1]
    n = sum(len(r) // 2 for b in basins for r in b[1:])
    regions = readRegions(args.shapefile, args.tolerance, args.minArea)
    out = {'source': 'Mouginot, J. and Rignot, E. (2019). Glacier catchments/basins for the Greenland Ice Sheet, Dryad, '
                     'doi:10.7280/D1WT11 (Greenland_Basins_PS_v1.4.2)',
           'epsg': 3413, 'tolerance': args.tolerance, 'basins': [[''] + b[1:] for b in basins], 'regions': regions}
    with open(args.output, 'w') as fp:
        json.dump(out, fp, separators=(',', ':'))
    print(f'basins: {len(basins)} features, {n} vertices -> {args.output} '
          f'(rings >= {args.minArea} km2) ({os.path.getsize(args.output) / 1e6:.2f} MB)')


if __name__ == '__main__':
    main()
