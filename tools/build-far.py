# Makes campus-far.json: the ground, trees and streets of golf holes 3 to 8, east of Palmer Street. Same survey and method as build-east.py.
# usage: build-far.py points.npy osm.json out.json
import base64, json, math, sys
import numpy as np
from itertools import pairwise
from scipy import ndimage as N
from scipy.ndimage import watershed_ift

K = math.cos(math.radians(40.8110)); R = 6378137
OX = R * math.radians(-81.9340); OY = R * math.log(math.tan(math.pi / 4 + math.radians(40.811) / 2))
def local(lon, lat):
    return (R * math.radians(lon) - OX) * K, -(R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) - OY) * K

P = np.load(sys.argv[1])
x = (P[:, 0] - OX) * K; z = -(P[:, 1] - OY) * K; y = P[:, 2]; c = P[:, 3]
X0, Z0, s = 772, -348, .5
W, H = int((1214 - X0) / s), int((478 - Z0) / s)
i = ((x - X0) / s).astype(int); j = ((z - Z0) / s).astype(int); m = (i >= 0) & (i < W) & (j >= 0) & (j < H)
def grid(mask, f, init):
    a = np.full(W * H, init); f.at(a, j[mask] * W + i[mask], y[mask]); return a.reshape(H, W)
top = grid(m & (c != 7), np.maximum, -1e9); bot = grid(m & (c == 2), np.minimum, 1e9)
g = np.where(bot < 1e8, bot, np.nan)
g = g[tuple(N.distance_transform_edt(np.isnan(g), return_distances=False, return_indices=True))]
g = N.gaussian_filter(g, 1.5)
hh = np.where(top > -1e8, top, g) - g; hh[hh > 38] = 0
def off(xa, za, xb, zb): hh[max(0, int((za - Z0) / s)):int((zb - Z0) / s), int((xa - X0) / s):int((xb - X0) / s)] = 0
off(1118, 180, 1214, 478)  # yard full of trucks
off(780, 446, 1214, 478)   # factory
off(814, -273, 823, -265)  # shelter by the seventh tee
canopy = N.grey_opening(N.grey_closing(hh, size=(7, 7)), size=(5, 5)); sm = N.gaussian_filter(canopy, 3.2)
peak = (sm == N.maximum_filter(sm, size=13)) & (sm > 2); js, is_ = np.nonzero(peak)
mk = np.zeros((H, W), np.int32); mk[js, is_] = np.arange(1, len(js) + 1); mk[(canopy < 1.8) & (mk == 0)] = -1
ws = watershed_ift((255 - np.clip(sm * 8, 0, 255)).astype(np.uint8), mk)
area = np.bincount(ws[ws > 0], minlength=len(js) + 1) * s * s
# deep in the woods only one tree in three is kept: from the course you see the edge
open_ = N.distance_transform_edt(N.gaussian_filter((canopy > 2).astype(float), 12) > .72) * s
trees = []
for n, (a, b) in enumerate(zip(js, is_), 1):
    r = math.sqrt(area[n] / math.pi); ht = float(canopy[max(0, a - 3):a + 4, max(0, b - 3):b + 4].max()); X, Z = X0 + (b + .5) * s, Z0 + (a + .5) * s
    if r < .8 or ht < 2.6 or X <= 779 or X > 1186 or Z < -328: continue
    if open_[a, b] > 26 and n % 3: continue
    trees.append([round(X, 1), round(Z, 1), round(ht, 1), round(min(r * 1.12, 8), 1)])

ways = []
for e in json.load(open(sys.argv[2]))['elements']:
    t = e.get('tags', {})
    if t.get('highway') not in ('residential', 'tertiary', 'service') or t.get('service') == 'driveway': continue
    w = {'residential': 7.5, 'tertiary': 8.5, 'service': 5}[t['highway']]
    pts = [local(p['lon'], p['lat']) for p in e['geometry']]; run = []
    # what build-east.py kept is there already: Palmer Street north of z 200, the rest west of x 860
    x0, x1, z0, z1 = (770, 860, 200, 474) if t.get('name') == 'Palmer Street' else (770 if t['highway'] == 'service' else 860, 1184, -334, 474)
    for (ax, az), (bx, bz) in pairwise(pts):
        lo, hi = 0., 1.
        for o, dd, mn, mx in ((ax, bx - ax, x0, x1), (az, bz - az, z0, z1)):
            if abs(dd) < 1e-9:
                if not mn <= o <= mx: hi = -1
                continue
            u, v = sorted(((mn - o) / dd, (mx - o) / dd)); lo, hi = max(lo, u), min(hi, v)
        if hi <= lo: continue
        q = [[round(ax + (bx - ax) * u, 2), round(az + (bz - az) * u, 2)] for u in (lo, hi)]
        if run and run[-1] == q[0]: run.append(q[1])
        else: run = q; ways.append(dict(h=t['highway'], s='', n=t.get('name', ''), c='', w=w, p=run))

# Heights in centimetres, each as the difference from the one before it: one byte apiece. A step too large for a byte is caught up in the next ones.
st = 2; gx = np.arange(776, 1181, st); gz = np.arange(-330, 471, st)
t = np.round((N.gaussian_filter(g, 1)[np.ix_(np.clip(((gz - Z0) / s).astype(int), 0, H - 1), np.clip(((gx - X0) / s).astype(int), 0, W - 1))] - 290) * 100).astype(int)
first = [int(v) for v in t[:, 0]]; d = np.zeros((len(gz), len(gx)), np.int8); worst = 0
for a in range(len(gz)):
    v = first[a]
    for b in range(1, len(gx)):
        q = max(-127, min(127, int(t[a, b]) - v)); d[a, b] = q; v += q; worst = max(worst, abs(v - int(t[a, b])))
json.dump(dict(t=dict(x0=776, z0=-330, s=st, nx=len(gx), nz=len(gz), a=first, d=base64.b64encode(d.tobytes()).decode()), trees=trees, ways=ways), open(sys.argv[3], 'w'), separators=(',', ':'))
print(len(trees), 'trees', len(ways), 'ways', t.shape, 'largest error', worst, 'cm', 'heights', t.min() / 100 + 290, t.max() / 100 + 290)
if len(sys.argv) > 4: np.savez(sys.argv[4], g=g.astype('f4'), c=canopy.astype('f4'))
