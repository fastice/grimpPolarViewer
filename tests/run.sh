#!/bin/bash
# Headless browser tests of the viewer. Builds it from src/ with a test hook that exposes its state as
# window.grimpViewer, serves it on 127.0.0.1 and runs each test (default: every tests/*.test.mjs).
# The data are read from Kopah, so the tests need the network.
#
#   tests/run.sh [test.mjs ...]      (env: CHROME = Chrome binary, PORT = local port, default 8767,
#                                     JOBS = tests run at once, default 4; each test's output is printed
#                                     when it ends, in the order given; JOBS=1 streams it as it runs)
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$here")
[ -d "$here/node_modules" ] || (cd "$here" && npm install --silent) || exit 1
mkdir -p "$here/serve" "$here/out"
bash "$repo/tools/buildViewer.sh" "$here/serve/built.html" > /dev/null || exit 1
hook='window.grimpViewer = { map, pf: () => { const a = pfA, e = a?.elev; return { pfLine: a?.line ?? null, pfKey, pfCurves: pfCurves.map(c => ({ ...c, ...(a?.vals.get(c.href) ?? {}) })), pfIts: a?.its ?? null, pfFlow: a?.flow ?? null, pfOff: a?.off ?? 0, pfAx: { x: a?.ax ?? {}, y: pfAx.y }, pfLegendHits, pfSer, pfRef, pfChange, pfElev: e ? { n: e.v.length, lo: Math.min(...e.v.filter(Number.isFinite)), hi: Math.max(...e.v.filter(Number.isFinite)) } : null, pfBed: a?.bed ? { n: a.bed.v.length, lo: Math.min(...a.bed.v.filter(Number.isFinite)), hi: Math.max(...a.bed.v.filter(Number.isFinite)) } : null, pfLines: pfLines.map(l => ({ n: l.n, color: l.color, line: l.line, flow: !!l.flow, read: pfCurves.filter(c => l.vals.get(c.href)).length, off: l.off })), pfActive: a?.n ?? null, pfPanelHits: pfPanelHits.map(h => ({ n: h.pl.n, x: h.x, y: h.y, w: h.w, h: h.h })) }; }, ts: () => ({ tsPoints, tsLegendHits, tsLayerOff: [...tsLayerOff], nMarkers: tsSource.getFeatures().length, geom: tsPlotInfo?.geom, trends: tsPlotInfo?.trends, trendBox: tsTrendBox, trendMin: tsTrendMin, selectedId: selected?.id, yTyped: tsYTyped }), sa: () => ({ saShown, saCache }), ms: () => msSource.getFeatures().map(f => ({ label: f.get("label"), full: f.get("full"), type: f.getGeometry().getType(), coords: f.getGeometry().getCoordinates() })), dg: () => dgFeatures().map(f => { const g = f.getGeometry(); return { name: f.get("name"), color: f.get("color"), shape: f.get("shape"), type: dgGeom(g).getType(), coords: dgGeom(g).getCoordinates(), circle: g.getType() === "Circle" ? [g.getCenter(), g.getRadius()] : null, layer: f.get("layer"), fid: f.get("fid"), attrs: f.get("attrs") }; }), gpkg: async latlon => Array.from(await gpkgBytes(dgFeatures(), viewCode, latlon)), viewCode: () => viewCode, fc: (vals, lo, hi, log) => [...frameCanvas({ values: Float32Array.from(vals) }, vals.length, 1, buildLut(cmaps.gray), lo, hi, "", null, log).getContext("2d").getImageData(0, 0, vals.length, 1).data].filter((_, k) => k % 4 === 0), cmp: () => ({ compareItem, swipeAt, compareLayer }), fig: () => ({ figBox, size: map.getSize(), ratio: map.getPixelRatio(), center: map.getView().getCenter(), res: map.getView().getResolution() }), dgx: () => ({ dgEncode, dgDecode, dgShareParams, dgSource }), periodLabel, gates: () => mbGateList.map(g => ({ n: g.n, idx: g.idx, parts: g.parts, ext: g.ext, region: g.region ? { res: g.region.res, n: g.region.mask.reduce((a, b) => a + b, 0) } : null, km2: g.km2, dirs: g.dirs, flux: [...(g.flux ?? [])].map(([it, r]) => ({ id: it.id, q: r.q, e: r.e, cover: r.cover, ice: r.ice })), smb: [...(g.mbSmb?.mar ?? [])], smbR: [...(g.mbSmb?.racmo ?? [])], is2m: [...(g.mbIs2M ?? [])] })), mb: () => ({ drawing: !!mbDrawI, drawGate: mbDrawGate?.n ?? null, off: [...mbOff], legend: mbLegendHits, trends: mbTrends.map(x => ({ id: x.s.area.key + String.fromCharCode(124) + x.s.v, rate: x.f.rate, se: x.f.se, amp: x.f.amp })), means: mbMeans.map(x => ({ id: x.s.area.key + String.fromCharCode(124) + x.s.v, mean: x.mean, n: x.n })), hatched: mbSource.getFeatures().filter(f => f.get("hatch")).map(f => f.get("color")), loaded: !!mbMar, picked: [...mbPicked], on: [...mbOn], vars: [...mbVarOn], plot: !document.getElementById("mbPlot").hidden, series: mbSeries().map(s => ({ key: s.area.key, v: s.v, pts: s.pts, right: s.right })) }), fx: () => ({ fpCross, pfMarks: pfA?.marks ?? [], nParticles: pParts.length, particlesRunning: !!pRaf, contourLevels: refreshSpeedContours.source.getFeatures().map(f => f.get("level")), demContourLevels: refreshDemContours.source.getFeatures().map(f => f.get("level")) }) };'
sed "s|^window.grimpViewer = { map };\$|$hook|" "$here/serve/built.html" > "$here/serve/index.html"
grep -q 'pf: () =>' "$here/serve/index.html" || { echo "run.sh: could not insert the test hook"; exit 1; }

export PORT=${PORT:-8767}
node "$here/rangeServer.mjs" "$here/serve" "$PORT" &
server=$!
trap 'kill $server' EXIT
sleep 0.5

[ $# -gt 0 ] || set -- "$here"/*.test.mjs
failed=()
tests=()
for t in "$@"; do [ -f "$t" ] && tests+=("$t") || tests+=("$here/$t"); done
jobs=${JOBS:-4}
if [ "$jobs" -le 1 ]; then
  for t in "${tests[@]}"; do
    echo "== $(basename "$t")"
    node "$t" || failed+=("$(basename "$t")")
  done
else
  logs=$(mktemp -d)
  trap 'kill $server; rm -r "$logs"' EXIT
  printf '%s\n' "${tests[@]}" | xargs -P "$jobs" -I{} bash -c 'node "$1" > "$2/$(basename "$1").log" 2>&1 || touch "$2/$(basename "$1").fail"' _ {} "$logs"
  for t in "${tests[@]}"; do
    b=$(basename "$t")
    echo "== $b"; cat "$logs/$b.log"
    [ -e "$logs/$b.fail" ] && failed+=("$b")
  done
fi
if [ ${#failed[@]} -gt 0 ]; then echo "FAILED: ${failed[*]}"; exit 1; fi
echo "All tests passed"
