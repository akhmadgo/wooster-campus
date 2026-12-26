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

// L.C. Boles golf course: holes 1, 2 and 9 lie in the block west of Palmer Street, holes 3 to 8 east of it
const px = (...p) => p.map(([a, b]) => [380 + a / 4, -320 + b / 4]), // traced on a picture of 4 pixels per metre
  at = (x, z, ...p) => p.map(([a, b]) => [x + a / 10.5, z + b / 10.5]); // greens east of Palmer Street: pictures of 10.5 pixels per metre
export const GOLF = {
  greens: [
    px([85, 1378], [110, 1370], [150, 1375], [162, 1395], [150, 1435], [130, 1453], [112, 1438], [95, 1408]),
    px([1380, 985], [1395, 962], [1430, 948], [1462, 955], [1471, 978], [1450, 1000], [1420, 1016], [1392, 1016]),
    // holes 3 to 8
    at(813.6, 339.8, [200, 108], [250, 116], [300, 148], [326, 195], [312, 245], [265, 292], [215, 338], [180, 362], [140, 358], [108, 330], [98, 290], [106, 230], [112, 175], [145, 128]),
    at(907.8, 13.6, [200, 84], [240, 96], [275, 135], [296, 185], [290, 260], [260, 314], [200, 320], [140, 302], [105, 250], [104, 200], [122, 140], [155, 101]),
    at(1079.2, -61.9, [210, 124], [265, 130], [306, 160], [312, 195], [282, 242], [235, 288], [185, 300], [140, 285], [112, 240], [102, 190], [120, 150], [160, 130]),
    at(833.9, -119.2, [250, 85], [287, 108], [316, 160], [318, 200], [300, 238], [270, 285], [230, 322], [180, 324], [140, 300], [131, 260], [144, 215], [160, 170], [186, 122], [215, 93]),
    at(1122.6, -257, [110, 105], [165, 95], [215, 118], [270, 163], [320, 198], [342, 235], [336, 282], [300, 303], [240, 306], [200, 285], [140, 260], [95, 240], [72, 200], [82, 148]),
    at(795.3, -170.2, [85, 145], [130, 134], [200, 135], [285, 122], [312, 140], [331, 190], [328, 222], [290, 266], [235, 311], [195, 312], [140, 276], [80, 236], [60, 205], [62, 178]),
    // hole 9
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
    [[833, 50], [868, 50], [868, 260], [857, 328], [846, 344], [822, 344], [826, 308], [833, 258]],
    [[905, 310], [935, 310], [937, 130], [941, 62], [938, 49], [917, 49], [909, 60], [906, 130]],
    [[1030, -55], [1072, -60], [1086, -52], [1086, -32], [1064, -27], [1032, -33]],
    [[866, -110], [1100, -106], [1106, -88], [1040, -76], [866, -86]],
    [[870, -266], [905, -286], [965, -293], [1045, -286], [1112, -262], [1121, -245], [1112, -240], [1060, -257], [1008, -260], [950, -241], [882, -228]],
    [[828, -168], [842, -173], [1118, -173], [1126, -146], [842, -138], [828, -142]],
  ],
  water: [[[894.8, 375], [898, 370.5], [905, 367.5], [913, 363.8], [923, 364], [935, 366.5], [942.5, 370], [945.6, 378], [945.8, 386], [941, 392.5], [934, 394.5], [922, 392], [912, 388.5], [903, 384], [896.5, 379.5]]],
  // par and position are the real ones as mapped, except that the tees of holes 3, 4, 6, 7 and 8 are moved a few metres, on to the tees the pictures show
  // or out from under the trees. n is the number on the college's card
  holes: [
    { n: 1, par: 4, tee: [401, -199.3], pin: [410.6, 32], aim: [[404, -60]] },
    { n: 2, par: 4, tee: [433.9, 25.1], pin: [737, -74], aim: [[600, -41]] },
    { n: 3, par: 4, tee: [811.5, -18.5], pin: [833.6, 359.8], aim: [[853, 177]] },
    { n: 4, par: 5, tee: [879.5, 431.5], pin: [927.8, 33.6], aim: [[919, 245.6]] },
    { n: 5, par: 3, tee: [962.6, -50.5], pin: [1099.2, -41.9], aim: [] },
    { n: 6, par: 4, tee: [1131, -79.5], pin: [853.9, -99.2], aim: [] },
    { n: 7, par: 4, tee: [829, -286], pin: [1142.6, -237], aim: [[1029, -275]] },
    { n: 8, par: 4, tee: [1131, -156.5], pin: [815.3, -150.2], aim: [] },
    { n: 9, par: 4, tee: [774.4, -139.5], pin: [506.5, -190], aim: [[549, -117]] },
  ],
  // the ball must stay inside one of these lines
  bounds: [
    px([28, 470], [168, 408], [660, 400], [690, 350], [735, 130], [985, 130], [985, 320], [1110, 330], [1190, 520], [1250, 620], [1610, 665], [1610, 1180], [1420, 1110], [1260, 1150], [990, 1185], [960, 1250], [930, 1330], [960, 1480], [560, 1495], [25, 1500]),
    [[791, -313], [1005, -313], [1062, -304], [1120, -283], [1166, -264], [1164, -180], [1150, -150], [1144, -60], [1122, -14], [1040, -12], [958, -8], [954, 60], [953, 440], [791, 442]],
  ],  trees: [],
};
GOLF.holes.forEach((h, i) => {
  h.green = GOLF.greens[i];
  h.far = h.n > 2 && h.n < 9; // across Palmer Street
  let l = 0,
    at = h.tee;
  for (const p of [...h.aim, h.pin]) {
    l += Math.hypot(p[0] - at[0], p[1] - at[1]);
    at = p;
  }
  h.yards = Math.round(l * 1.0936);
  const d = Math.atan2(...[0, 1].map((k) => (h.aim[0] || h.pin)[k] - h.tee[k]));
  h.dir = d; // heading from the tee
  h.teeBox = [
    [-4, -4.5],
    [4, -4.5],
    [4, 4.5],
    [-4, 4.5],
  ].map(([a, b]) => [h.tee[0] + Math.cos(d) * a + Math.sin(d) * b, h.tee[1] - Math.sin(d) * a + Math.cos(d) * b]);
});
// Is this on the golf course?
export const onCourse = (x, z) => GOLF.bounds.some((p) => inPoly(x, z, p));
// What the ball lies on
export const lie = (x, z) => {
  const near = (p, m) => inPoly(x, z, p) || edgeDist(x, z, p) < m;
  if (GOLF.greens.some((p) => near(p, 0.2))) return 'green';
  if (GOLF.bunkers.some((p) => inPoly(x, z, p))) return 'sand';
  if (GOLF.water.some((p) => inPoly(x, z, p))) return 'water';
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
  dirt: [
    [[784, 121.5], [850, 123], [950, 126.5]], // the old street across holes 3 and 4
    [[958, 4], [975, -2], [1000, -7], [1020, -14], [1042, -20]],
    [[791, -157], [795, -163], [802, -167]],
    [[791, -157], [794, -148], [798, -138], [804, -131]],
    [[1155, -176], [1164, -180], [1180, -184]],
  ],
  paths: [
    [[797, -309], [794, -274], [815, -271]],
    [[782, -156.5], [791, -157]],
    [[486, -221], [489.5, -212], [490, -205]], // from the courts to the ninth green
    [[693, -164], [720, -168], [750, -159], [785, -156]],
    [[736, -57], [752, -46], [768, -34], [783, -21]],
  ],
};
