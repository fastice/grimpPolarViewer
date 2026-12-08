#!/bin/bash
# REMA v2.0 (PGC's Reference Elevation Model of Antarctica, heights above the WGS84 ellipsoid) as one COG for the
# viewer's Antarctic 3D view: the 1,523 32 m mosaic tiles from PGC's public AWS bucket (about 40 GB), joined in a VRT
# and written as a Float32 COG laid out like the GrIMP DEM's (DEFLATE, predictor 3, 512 x 512 blocks, nodata -9999,
# overviews down to a few hundred pixels, made here: the tiles' own, seen through the VRT, stop at two levels).
#
#   tools/makeRemaCog.sh [dir]      (default /Volumes/insar1/ian/viewerLayers/raw/rema; tiles in dir/32m, skipping
#                                    ones already there; writes dir/REMA_32m_v2.0_dem.tif)
#
# Then, to publish it:  s3cmd put dir/REMA_32m_v2.0_dem.tif s3://ianj-grimp/public/rema/v2.0/REMA_32m_v2.0_dem.tif
set -euo pipefail

dir=${1:-/Volumes/insar1/ian/viewerLayers/raw/rema}
bucket=https://pgc-opendata-dems.s3.us-west-2.amazonaws.com
mkdir -p "$dir/32m"
cd "$dir"
# the tile list, from the bucket's listing (1,000 keys a page)
python3 - "$bucket" > tiles32m.txt <<'EOF'
import re, sys, urllib.parse, urllib.request
tok = None
while True:
    x = urllib.request.urlopen(f'{sys.argv[1]}/?list-type=2&prefix=rema/mosaics/v2.0/32m/'
                               + (f'&continuation-token={urllib.parse.quote(tok)}' if tok else '')).read().decode()
    print(''.join(k + '\n' for k in re.findall(r'<Key>([^<]*)</Key>', x) if k.endswith('_dem.tif')), end='')
    m = re.search(r'<NextContinuationToken>([^<]*)<', x)
    if not m: break
    tok = m.group(1)
EOF
xargs -P 16 -I{} sh -c 'f=32m/$(basename {}); [ -s "$f" ] || curl -sfS --retry 5 -o "$f.part" "'"$bucket"'/{}" && { [ -s "$f" ] || mv "$f.part" "$f"; }' < tiles32m.txt
n=$(ls 32m/*_dem.tif | wc -l); want=$(wc -l < tiles32m.txt)
[ "$n" -eq "$want" ] || { echo "makeRemaCog: $n of $want tiles downloaded; run again"; exit 1; }

ls 32m/*_dem.tif | sort > local32m.txt
gdalbuildvrt -q -input_file_list local32m.txt REMA_32m_v2.0_dem.vrt
GDAL_CACHEMAX=8192 gdal_translate -q -of COG -co COMPRESS=DEFLATE -co PREDICTOR=3 -co BLOCKSIZE=512 -co BIGTIFF=YES \
  -co NUM_THREADS=ALL_CPUS -co OVERVIEWS=IGNORE_EXISTING -co OVERVIEW_RESAMPLING=AVERAGE -a_nodata -9999 REMA_32m_v2.0_dem.vrt REMA_32m_v2.0_dem.tif
gdalinfo REMA_32m_v2.0_dem.tif | grep -E 'Size is|Pixel Size|LAYOUT|Overviews'
ls -l REMA_32m_v2.0_dem.tif
