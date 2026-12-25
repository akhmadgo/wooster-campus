# Makes campus-east.json: the ground, trees, streets and houses of the golf course and tennis courts east of Gasche Street.
# Inputs: USGS lidar (OH_Statewide_Phase2_8_2020) as an array of x, y, z, class, return, returns in EPSG:3857, and an Overpass extract of highways.
# usage: build-east.py points.npy streets.json out.json
import base64, json, math, sys
import numpy as np
from scipy import ndimage as N
from scipy.ndimage import watershed_ift

K = math.cos(math.radians(40.8110)); R = 6378137
OX = R * math.radians(-81.9340); OY = R * math.log(math.tan(math.pi / 4 + math.radians(40.811) / 2))
def local(lon, lat):
    return (R * math.radians(lon) - OX) * K, -(R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) - OY) * K

P = np.load(sys.argv[1])
x = (P[:, 0] - OX) * K; z = -(P[:, 1] - OY) * K; y = P[:, 2]; c = P[:, 3]; rn = P[:, 4]; nr = P[:, 5]
X0, Z0, s = 384, -324, .5
W, H = int((796 - X0) / s), int((100 - Z0) / s)
i = ((x - X0) / s).astype(int); j = ((z - Z0) / s).astype(int); m = (i >= 0) & (i < W) & (j >= 0) & (j < H)
def grid(mask, f, init):
    a = np.full(W * H, init); f.at(a, j[mask] * W + i[mask], y[mask]); return a.reshape(H, W)
top = grid(m & (c != 7), np.maximum, -1e9); bot = grid(m & (c == 2), np.minimum, 1e9)
g = np.where(bot < 1e8, bot, np.nan)
g = g[tuple(N.distance_transform_edt(np.isnan(g), return_distances=False, return_indices=True))]
g = N.gaussian_filter(g, 1.5)
dsm = np.where(top > -1e8, top, g)

# Buildings, read off the height map (x0, z0, x1, z1 in pixels of 1/3 m)
RECTS = [(725,212,805,248),(797,113,836,195),(785,67,838,100),(848,95,893,123),(914,95,950,125),(1001,98,1047,135),(1115,183,1153,254),(1113,277,1152,338),
  (1115,388,1150,430),(1118,940,1148,975),(1058,1008,1155,1040),(1118,1048,1160,1083),(1130,1100,1158,1132),(745,978,797,1032),(757,945,787,977),(830,980,857,1010),
  (860,948,915,978),(917,980,948,1010),(745,1072,815,1128),(914,1077,948,1152),(964,1192,994,1255),(770,1225,805,1262),(484,1215,512,1262),(580,1230,612,1268),(280,1195,300,1230),(30,1220,56,1262),(322,1177,350,1202)]
hh = dsm - g; hh[hh > 38] = 0
houses = []
for q, (a, b, d, e) in enumerate(RECTS):
    x0, z0, x1, z1 = 384 + a / 3, -324 + b / 3, 384 + d / 3, -324 + e / 3
    J0, J1, I0, I1 = int((z0 - Z0) / s), int((z1 - Z0) / s), int((x0 - X0) / s), int((x1 - X0) / s)
    t = hh[J0:J1, I0:I1]; ground = float(np.median(g[J0:J1, I0:I1]))
    ridge = float(np.clip(np.percentile(t[t > 2], 80) if (t > 2).any() else 4.5, 3.6, 9)); eave = max(2.6, ridge * .62)
    hh[max(0, J0 - 2):J1 + 2, max(0, I0 - 2):I1 + 2] = 0
    r2 = lambda v: round(float(v), 2)
    ring = [[r2(x0), r2(z1)], [r2(x0), r2(z0)], [r2(x1), r2(z0)], [r2(x1), r2(z1)]]
    ax = [r2(x0), r2((z0 + z1) / 2), r2(x1), r2((z0 + z1) / 2), r2((z1 - z0) / 2)] if x1 - x0 > z1 - z0 else [r2((x0 + x1) / 2), r2(z0), r2((x0 + x1) / 2), r2(z1), r2((x1 - x0) / 2)]
    E = r2(ground + eave)
    houses.append(dict(k='e%d' % q, n=None, g=r2(ground), f=r2(ground + .3), w=[[*ring[n], *ring[(n + 1) % 4], None, E, 1] for n in range(4)],
        parts=[dict(e=E, t='flat', p=ring), dict(e=E, t='gable', p=ring, r=r2(ground + ridge), ax=ax)], h=1))

# The Wooster Inn stood where the tennis courts are now; the survey is older, so nothing standing there counts. Same for the loop west of them.
def off(xa, za, xb, zb): hh[max(0, int((za - Z0) / s)):int((zb - Z0) / s), int((xa - X0) / s):int((xb - X0) / s)] = 0
off(390, -316, 556, -224)
canopy = N.grey_opening(N.grey_closing(hh, size=(7, 7)), size=(5, 5)); sm = N.gaussian_filter(canopy, 3.2)
peak = (sm == N.maximum_filter(sm, size=13)) & (sm > 2); js, is_ = np.nonzero(peak)
mk = np.zeros((H, W), np.int32); mk[js, is_] = np.arange(1, len(js) + 1); mk[(canopy < 1.8) & (mk == 0)] = -1
ws = watershed_ift((255 - np.clip(sm * 8, 0, 255)).astype(np.uint8), mk)
area = np.bincount(ws[ws > 0], minlength=len(js) + 1) * s * s
trees = []
for n, (a, b) in enumerate(zip(js, is_), 1):
    r = math.sqrt(area[n] / math.pi); ht = float(canopy[max(0, a - 3):a + 4, max(0, b - 3):b + 4].max()); X, Z = X0 + (b + .5) * s, Z0 + (a + .5) * s
    if r < .8 or ht < 2.6 or X < 429 or X > 779: continue
    trees.append([round(X, 1), round(Z, 1), round(ht, 1), round(min(r * 1.12, 8), 1)])

ways = []
for e in json.load(open(sys.argv[2]))['elements']:
    t = e.get('tags', {})
    if 'highway' not in t: continue
    w = {'residential': 7.5, 'tertiary': 8.5, 'service': 5, 'footway': 2.1}.get(t['highway'])
    pts = [local(p['lon'], p['lat']) for p in e['geometry']]; run = []
    from itertools import pairwise
    for (ax, az), (bx, bz) in pairwise(pts):
        # keep the part between x 426 and 860, z -420 and 200
        lo, hi = 0., 1.
        for o, dd, mn, mx in ((ax, bx - ax, 426, 860), (az, bz - az, -420, 200)):
            if abs(dd) < 1e-9:
                if not mn <= o <= mx: hi = -1
                continue
            u, v = sorted(((mn - o) / dd, (mx - o) / dd)); lo, hi = max(lo, u), min(hi, v)
        if hi <= lo: continue
        q = [[round(ax + (bx - ax) * u, 2), round(az + (bz - az) * u, 2)] for u in (lo, hi)]
        if run and run[-1] == q[0]: run.append(q[1])
        else:
            run = q; ways.append(dict(h=t['highway'], s='', n=t.get('name', ''), c=t.get('footway', ''), w=w, p=run))

st = 2; gx = np.arange(392, 801, st); gz = np.arange(-330, 99, st)
t = N.gaussian_filter(g, 1)[np.ix_(np.clip(((gz - Z0) / s).astype(int), 0, H - 1), np.clip(((gx - X0) / s).astype(int), 0, W - 1))]
arr = np.round((t - 290) * 100).astype('<u2')
json.dump(dict(t=dict(x0=392, z0=-330, s=st, nx=len(gx), nz=len(gz), b=base64.b64encode(arr.tobytes()).decode()), b=houses, trees=trees, ways=ways), open(sys.argv[3], 'w'), separators=(',', ':'))
print(len(trees), 'trees', len(houses), 'houses', len(ways), 'ways', arr.shape)
