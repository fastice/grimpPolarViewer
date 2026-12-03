"""Pull MAR v3.14.3 Antarctica (25 km, daily, ERA5; Fettweis, http://ftp.climato.be/fettweis/MARv3.14/Antarctica/) as yearly
sums: only SMB, RU (runoff) and SU (sublimation), mmWE/day, are read, over HTTP byte ranges, summed over each calendar
year to m w.e./yr and saved per year as <outDir>/MAR_Antarctica_25km_YYYY.npz (smb, runoff, subl), with the grid
(x, y, MSK, AREA, SH) in <outDir>/MAR_Antarctica_25km_grid.npz. A partial year (the current one) is skipped.

    python pullMarAntarctica.py 1979 2025 /Volumes/insar10/ian/SMB/Antarctica/MARv3.14-ERA5-25km
"""
import argparse
import concurrent.futures
import os
import time

import netCDF4
import numpy as np

url = 'http://ftp.climato.be/fettweis/MARv3.14/Antarctica/MARv3.14.3-25km-daily-ERA5-{}.nc#mode=bytes'


def pullYear(year, outDir):
    out = os.path.join(outDir, f'MAR_Antarctica_25km_{year}.npz')
    if os.path.exists(out):
        return year
    d = netCDF4.Dataset(url.format(year))
    grid = os.path.join(outDir, 'MAR_Antarctica_25km_grid.npz')
    if not os.path.exists(grid):
        xn, yn = [n for n in d['MSK'].dimensions][::-1]
        np.savez(grid, x=d[xn][:], y=d[yn][:], MSK=np.ma.filled(d['MSK'][:], np.nan), AREA=np.ma.filled(d['AREA'][:], np.nan),
                 SH=np.ma.filled(d['SH'][:], np.nan))
    sums = {}
    for var, key in [('SMB', 'smb'), ('RU', 'runoff'), ('SU', 'subl')]:
        v = d[var]
        nt = v.shape[0]
        if nt < 365:
            raise RuntimeError(f'{year}: {var} has {nt} days, not a full year')
        a = np.zeros(v.shape[-2:])
        for s in range(0, nt, 92):  # a season at a time (memory)
            a += np.ma.filled(v[s:s + 92].astype(np.float64), np.nan).reshape(-1, *v.shape[-2:]).sum(axis=0)
        sums[key] = (a / 1000.).astype(np.float32)  # m w.e./yr
    np.savez(out, **sums, days=nt)
    return year


def tryYear(year, outDir, tries=4):
    for k in range(tries):
        try:
            return pullYear(year, outDir)
        except (OSError, RuntimeError) as e:
            if 'days, not a full year' in str(e):
                return f'{year} partial, skipped'
            print(f'{year}: try {k + 1} failed ({e})', flush=True)
            time.sleep(60)
    return f'{year} FAILED'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('first', type=int)
    parser.add_argument('last', type=int)
    parser.add_argument('outDir')
    parser.add_argument('--workers', type=int, default=2)
    args = parser.parse_args()
    os.makedirs(args.outDir, exist_ok=True)
    with concurrent.futures.ProcessPoolExecutor(args.workers) as pool:  # processes: netCDF/HDF5 is not thread safe
        for y in pool.map(tryYear, range(args.first, args.last + 1), [args.outDir] * 999):
            print(y, flush=True)


if __name__ == '__main__':
    main()
