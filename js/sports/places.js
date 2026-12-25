// Where the sports grounds are, in campus metres (x east, z south). Traced from aerial pictures and map data; see README.
import { inPoly, edgeDist } from '../geo.js';

// Running track around Papp Stadium: a straight of 2L and two half circles make exactly 400 m, 30 cm out from the inner edge.
// Its middle, direction, width and straights are measured. The real bends are a little flatter, so ours reach 3 m further out.
const R = 33.2,
  LANES = 8,
  WIDE = 1.07;
export const TRACK = { x: 272.04, z: 27.93, a: 0.54915, r: R, half: (400 - 2 * Math.PI * (R + 0.3)) / 4, lanes: LANES, wide: WIDE, y: 320.06 };
{
  const s = Math.sin(TRACK.a),
    c = Math.cos(TRACK.a);
  // u runs along the home straight in running direction, v points to the stand
  TRACK.at = (u, v) => [TRACK.x + c * u - s * v, TRACK.z + s * u + c * v];
  TRACK.uv = (x, z) => [(x - TRACK.x) * c + (z - TRACK.z) * s, -(x - TRACK.x) * s + (z - TRACK.z) * c];
  // Distance from the inner edge of lane 1 (negative on the field)
  TRACK.out = (x, z) => {
    const [u, v] = TRACK.uv(x, z);
    return Math.hypot(Math.max(0, Math.abs(u) - TRACK.half), v) - R;
  };
  // Running line of a lane (0 to 7): s metres past the finish line, which is at the end of the home straight.
  const line = (lane) => R + lane * WIDE + (lane ? 0.2 : 0.3) + 0.22;
  TRACK.lap = (lane) => 4 * TRACK.half + 2 * Math.PI * (R + lane * WIDE + (lane ? 0.2 : 0.3));
  TRACK.run = (lane, s) => {
    const r = line(lane),
      m = R + lane * WIDE + (lane ? 0.2 : 0.3), // distances are measured on this radius
      L = TRACK.half,
      bend = Math.PI * m,
      lap = TRACK.lap(lane);
    s = ((s % lap) + lap) % lap;
    let u, v, h;
    if (s < bend) {
      const t = s / m;
      u = L + r * Math.sin(t);
      v = r * Math.cos(t);
      h = -t;
    } else if (s < bend + 2 * L) {
      u = L - (s - bend);
      v = -r;
      h = Math.PI;
    } else if (s < 2 * bend + 2 * L) {
      const t = (s - bend - 2 * L) / m;
      u = -L - r * Math.sin(t);
      v = -r * Math.cos(t);
      h = Math.PI - t;
    } else {
      u = -L + (s - 2 * bend - 2 * L);
      v = r;
      h = 0;
    }
    const [x, z] = TRACK.at(u, v);
    // heading as the person uses it: 0 faces +z, growing towards +x
    return { x, z, h: Math.PI / 2 - TRACK.a - h, bend: s < bend || (s > bend + 2 * L && s < 2 * bend + 2 * L) };
  };
}

// Outline of the track with a little margin
export const TRACK_EDGE = Array.from({ length: 90 }, (_, i) => {
  const a = (i / 90) * Math.PI * 2,
    r = R + LANES * WIDE + 0.6;
  return TRACK.at(r * Math.cos(a) + Math.sign(Math.cos(a)) * TRACK.half, r * Math.sin(a));
});

// Twelve courts in two fenced blocks, long side north to south
export const COURTS = { y: 332.4, pad: [421, -300, 531, -226], blocks: [[429, -299.5, 519.5, -265.75], [430, -261.5, 520.5, -226.75]], list: [] };
[-281.5, -243.2].forEach((z, k) => {
  for (let i = 0; i < 6; i++) COURTS.list.push({ x: 438 + k * 0.5 + i * 14.72, z, n: k * 6 + i + 1 });
});

// L.C. Boles golf course, holes 1, 2 and 9: the block west of Palmer Street
const px = (...p) => p.map(([a, b]) => [380 + a / 4, -320 + b / 4]); // traced on a picture of 4 pixels per metre
export const GOLF = {
  greens: [
    px([85, 1378], [110, 1370], [150, 1375], [162, 1395], [150, 1435], [130, 1453], [112, 1438], [95, 1408]),
    px([1380, 985], [1395, 962], [1430, 948], [1462, 955], [1471, 978], [1450, 1000], [1420, 1016], [1392, 1016]),
    px([465, 482], [490, 472], [520, 482], [542, 505], [546, 545], [530, 570], [505, 575], [485, 555], [468, 515]),
  ],
  bunkers: [
    px([170, 1360], [188, 1355], [212, 1345], [250, 1327], [259, 1332], [240, 1350], [208, 1364], [180, 1369]),
    px([469, 1232], [514, 1213], [519, 1221], [474, 1240]),
    px([555, 492], [572, 486], [582, 500], [592, 530], [590, 558], [575, 567], [560, 552], [553, 520]),
    px([826, 142], [840, 137], [850, 160], [856, 190], [845, 202], [832, 195], [824, 170]),
  ],
  fairways: [
    px([88, 640], [182, 640], [186, 900], [180, 1200], [160, 1310], [96, 1310], [86, 1100]),
    px([655, 1100], [900, 1035], [1130, 985], [1350, 962], [1372, 1022], [1150, 1080], [900, 1130], [715, 1168], [640, 1165]),
    px([1135, 738], [700, 738], [655, 715], [605, 640], [548, 590], [500, 600], [512, 645], [590, 775], [640, 850], [700, 872], [1135, 872]),
  ],
  // par and length are the real ones as mapped; n is the number on the college's card
  holes: [
    { n: 1, par: 4, tee: [401, -199.3], pin: [410.6, 32], aim: [[404, -60]] },
    { n: 2, par: 4, tee: [433.9, 25.1], pin: [737, -74], aim: [[600, -41]] },
    { n: 9, par: 4, tee: [774.4, -139.5], pin: [506.5, -190], aim: [[549, -117]] },
  ],
  // the ball must stay inside this line
  bounds: px([28, 470], [168, 408], [660, 400], [690, 350], [735, 130], [985, 130], [985, 320], [1110, 330], [1190, 520], [1250, 620], [1610, 665], [1610, 1180], [1420, 1110], [1260, 1150], [990, 1185], [960, 1250], [930, 1330], [960, 1480], [560, 1495], [25, 1500]),
  trees: [],
};
GOLF.holes.forEach((h, i) => {
  h.green = GOLF.greens[i];
  let l = 0,
    at = h.tee;
  for (const p of [...h.aim, h.pin]) {
    l += Math.hypot(p[0] - at[0], p[1] - at[1]);
    at = p;
  }
  h.yards = Math.round(l * 1.0936);
  const d = Math.atan2(h.aim[0][0] - h.tee[0], h.aim[0][1] - h.tee[1]);
  h.dir = d; // heading from the tee
  h.teeBox = [
    [-4, -4.5],
    [4, -4.5],
    [4, 4.5],
    [-4, 4.5],
  ].map(([a, b]) => [h.tee[0] + Math.cos(d) * a + Math.sin(d) * b, h.tee[1] - Math.sin(d) * a + Math.cos(d) * b]);
});
// What the ball lies on
export const lie = (x, z) => {
  const near = (p, m) => inPoly(x, z, p) || edgeDist(x, z, p) < m;
  if (GOLF.greens.some((p) => near(p, 0.2))) return 'green';
  if (GOLF.bunkers.some((p) => inPoly(x, z, p))) return 'sand';
  if (GOLF.holes.some((h) => inPoly(x, z, h.teeBox))) return 'tee';
  if (GOLF.fairways.some((p) => inPoly(x, z, p)) || GOLF.greens.some((p) => near(p, 2))) return 'fairway';
  return 'rough';
};
// Hard ground around the courts and paths across the course
export const PAVED = {
  asphalt: [
    px([75, 148], [103, 120], [107, 80], [138, 80], [165, 86], [165, 345], [118, 372], [60, 372], [60, 366], [92, 352], [104, 325], [104, 200], [88, 184], [62, 182], [62, 150]),
    px([606, 122], [682, 122], [682, 380], [606, 380]),
    px([632, 10], [668, 10], [662, 122], [622, 122]),
  ],
  concrete: [px([165, 86], [196, 86], [200, 385], [660, 385], [660, 393], [230, 397], [160, 420], [28, 470], [28, 455], [160, 405], [165, 380]), px([558, 223], [606, 223], [606, 231], [558, 231])],
  gravel: [px([558, 82], [606, 82], [606, 380], [562, 380])],
  paths: [
    [[486, -221], [489.5, -212], [490, -205]], // from the courts to the ninth green
    [[693, -164], [720, -168], [750, -159], [785, -156]],
    [[736, -57], [752, -46], [768, -34], [783, -21]],
  ],
};
