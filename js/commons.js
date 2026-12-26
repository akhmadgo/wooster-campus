// Lowry Student Center and Ebert Art Center. What each floor holds comes from the college's pages; the arrangement is a guess.
import { TONE } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { CAFE_ROOMS } from './cafe-room.js';

const WHITE = '#f3f1ea',
  BLACK = '#1b1b1e',
  GOLD = '#e0ad2b',
  BUFF = [1.3, 1.9, 1.95],
  GREEN = ['#66794a', CELL.weave],
  ORANGE = ['#c4622d', CELL.weave];

export const COMMONS_LOOK = {
  lowry: {
    wall: '#ece5d3',
    base: '#3a3029',
    trim: TONE.walnut,
    frame: '#3a3431',
    floor: 'grey',
    lamp: 'lightTroffer',
    areas: {
      0: [
        ['terrazzo', [15.45, -13, 38.5, 1.2], [0.86, 0.62, 0.5]],
        ['terrazzo', [62, -13, 78.6, 2.6], [0.86, 0.62, 0.5]],
        ['terrazzo', [36.8, -1.5, 38.5, 7.2], [0.86, 0.62, 0.5]],
        ['terrazzo', [43.5, 7.2, 50.5, 19.5], [0.86, 0.62, 0.5]],
      ],
      1: [['greycarpet', [15.4, -17.6, 40.5, 11.9]]],
    },
    seats: [GREEN, ORANGE, ['#4d4f54', CELL.weave]],
    table: TONE.walnut,
    loungePanel: null,
  },
  ebert: {
    wall: '#f1eee6',
    base: '#2f2925',
    trim: TONE.oak,
    frame: '#6b4a30',
    floor: 'terrazzo',
    lamp: 'lightLinear',
    ceil: 'plaster',
    areas: {
      1: [
        ['plaster', [-215.3, -105.5, -200.4, -85.3], [0.42, 0.42, 0.43]],
        ['plaster', [-189.6, -105.5, -175.2, -92.6], [0.42, 0.42, 0.43]],
      ],
    },
    seats: [['#3b4a5c', CELL.weave], GREEN],
    table: TONE.birch,
    loungePanel: null,
  },
};

// Calls f(x, z, i, j) on a grid over a rectangle, where there is floor to stand on
function* grid(F, [x0, z0, x1, z1], sx, sz, f, m = 1.2) {
  const nx = Math.max(1, Math.round((x1 - x0) / sx)),
    nz = Math.max(1, Math.round((z1 - z0) / sz));
  for (let j = 0; j < nz; j++) {
    yield;
    for (let i = 0; i < nx; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / nx,
        z = z0 + ((z1 - z0) * (j + 0.5)) / nz;
      if ([-m, m].every((d) => F.inside(x + d, z) && F.inside(x, z + d)) && !F.rooms.some((r) => x > r.at[0] - m && x < r.at[2] + m && z > r.at[1] - m && z < r.at[3] + m)) f(x, z, i, j);
    }
  }
}
// Two benches with a table between them; the wall is behind, the open end faces d
function booth(kit, Q, x, z, d, k) {
  const f = Q.at(x, z, d);
  for (const s of [-1, 1]) {
    f.box(s * 0.62, 0.08, -0.65, s * 1.08, 0.45, 0.6, k, 'woodcube').box(s * 1.0, 0.08, -0.65, s * 1.12, 1.15, 0.6, k, 'woodcube');
    f.box(s * 1.12, 0, -0.67, s * 1.16, 1.22, 0.62, TONE.walnut, 'woodcube');
    if (!kit.build) for (const q of [-0.3, 0.3]) kit.sit(f.at(s * 0.84, 0, q, (-s * Math.PI) / 2), 'chairWood', {});
  }
  f.box(-0.38, 0.72, -0.65, 0.38, 0.76, 0.5, TONE.honey, 'woodcube').box(-0.04, 0, -0.1, 0.04, 0.72, -0.02, BLACK);
  f.block(1.14, 0.64, 1.15);
  if (kit.rnd() < 0.35) f.add('cups', { y: 0.76, z: 0.1, a: kit.rnd() });
}
// A square pier of buff brick
const pier = (Q, F, x, z, r = 0.42) => {
  const f = Q.at(x, z),
    kit = f.kit;
  for (const [n, p, q] of [
    [[0, 1], [-r, r], [r, r]],
    [[0, -1], [-r, -r], [r, -r]],
    [[1, 0], [r, -r], [r, r]],
    [[-1, 0], [-r, -r], [-r, r]],
  ])
    kit.face('brick', [x + p[0], z + p[1]], [x + q[0], z + q[1]], n, F.y, F.y + F.ct, BUFF);
  f.box(-r - 0.03, 0, -r - 0.03, r + 0.03, 0.12, r + 0.03, '#4a3a2e').block(r, r, 3);
};
function* eat(kit, Q, F, q, sx, sz, m) {
  yield* grid(
    F,
    q,
    sx,
    sz,
    (x, z, i, j) => {
      const t = (i * 2 + j * 3) % 7;
      if (t === 2 || t === 5) Q.round(x, z, { k: TONE.honey, ck: t === 2 ? BLACK : TONE.walnut, chair: 'chairSlat' });
      else Q.table(x, z, 'S', { w: t === 3 ? 2.4 : 1.5, n: t === 3 ? 3 : 2, k: TONE.honey, ck: j % 2 ? BLACK : TONE.walnut, chair: 'chairSlat', load: 0 });
      if (kit.rnd() < 0.4) Q.at(x + 0.2, z, 'S', kit.rnd() * 6).add('cups', { y: 0.752 });
    },
    m,
  );
}

function* lowry1(kit, F, Q) {
  // west entrance hall: a desk, armchairs in green and orange, notice boards
  Q.group(20.6, -1.6, 'N', 0);
  Q.group(24.4, -16.4, 'S', 1);
  Q.sofa(17, -13.6, 'E', 'armchair', 1);
  Q.sofa(17, -15.2, 'E', 'armchair', 0);
  Q.counter(30, -12.4, 32.4, -11.6, { front: TONE.walnut, top: '#4d4a45' });
  Q.at(31.2, -13.1, 'S').add('chairSwivel', { k: BLACK });
  Q.at(31.4, -12, 'N').add('monitor', { y: 1.06 });
  Q.at(17.2, -8).box(-1.3, 0, -1.6, 1.3, 0.012, 1.6, '#2f3033');
  Q.at(77, -10).box(-1.3, 0, -1.6, 1.3, 0.012, 1.6, '#2f3033');
  Q.at(47, 17.8).box(-1.5, 0, -1.2, 1.5, 0.012, 1.2, '#2f3033');
  Q.notice(33 - 0.07, -10.3, 'W', 2);
  Q.hang(28.6, 1.27, 'S', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(9), k: TONE.walnut });
  Q.hang(31.6, -2.07, 'N', 'tv', { y: 1.3, s: 1.2 });
  yield;
  // buff brick piers carry the building
  for (const [x, z] of [[24.5, -12.4], [24.5, -4.2], [37.4, -14.6], [46.4, -14.6], [55.4, -14.6], [64.4, -14.6], [70.8, -12.4], [70.8, -3], [33.4, 9.2], [42.4, 9.2], [51.4, 9.2], [60.4, 9.2], [69.4, 9.2]]) pier(Q, F, x, z);
  // booths along the south and north windows, tables between
  for (let i = 0; i < 5; i++) {
    booth(kit, Q, 31.4 + i * 2.5, 18.2, 'N', i % 2 ? '#7a3f2a' : '#5d6b45');
    booth(kit, Q, 52.4 + i * 2.5, 18.2, 'N', i % 2 ? '#5d6b45' : '#7a3f2a');
  }
  yield;
  for (let i = 0; i < 9; i++) booth(kit, Q, 33 + i * 2.55, -24.1, 'S', i % 2 ? '#7a3f2a' : '#5d6b45');
  yield;
  yield* eat(kit, Q, F, [30, 10.4, 43, 16.4], 3.2, 2.9);
  yield;
  yield* eat(kit, Q, F, [51, 10.4, 64, 16.4], 3.2, 2.9);
  yield* eat(kit, Q, F, [64.5, 6.8, 76.2, 11.7], 3.4, 2.4);
  yield;
  yield* eat(kit, Q, F, [25.4, -22, 45, -15.8], 3.3, 3);
  yield;
  yield* eat(kit, Q, F, [45, -22, 63.5, -15.8], 3.3, 3);
  yield;
  // the lounge by the east door: orange chairs under wooden slats
  if (kit.build) for (let i = 0; i < 22; i++) Q.at(71, -20.4 + i * 0.36).box(-6.4, F.ct - 0.24, -0.05, 6.8, F.ct - 0.04, 0.05, TONE.oak, 'woodbar');
  for (const [x, z] of [[67.4, -17.6], [71.6, -17.6], [75.8, -17.6]]) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.78;
      Q.sofa(x + Math.sin(a) * 1.25, z + Math.cos(a) * 1.25, a + Math.PI, 'armchair', 1);
    }
    Q.low(x, z);
  }
  for (let i = 0; i < 4; i++) Q.round(66 + (i % 2) * 3.4, -8.6 + ((i / 2) | 0) * 3.6, { k: TONE.honey, ck: BLACK, chair: 'chairSlat' });
  Q.plant(77.6, -13.4, 1.4);
  Q.plant(16.6, -4.4, 1.4);
  // the kitchen wall, with coloured panels
  for (const [z, k] of [[-10, '#7f8f5a'], [-5, '#c98a3a']])
    Q.at(62.07, z, 'E').box(-1.6, 0.3, 0, 1.6, 2.7, 0.04, k);
  for (const [i, x] of [42, 47, 52, 57].entries()) Q.at(x, -13.07, 'N').box(-1.7, 0.3, 0, 1.7, 2.7, 0.04, ['#7f8f5a', '#c98a3a', '#8e3b2a', '#5e7a86'][i]).add('frame', { y: 1.1, z: 0.05, s: [1.1, 0.8, 1], cell: poster(i + 8), k: BLACK });
  Q.at(38.42, -4.6, 'W').box(-1.5, 0.3, 0, 1.5, 2.7, 0.04, '#5e7a86').add('frame', { y: 1.1, z: 0.05, s: [1.4, 1, 1], cell: poster(12), k: BLACK });
  if (kit.build) {
    kit.signs.push({ p: [38.42, 3], y: F.y + 2.62, n: [-1, 0], w: 1.9, h: 0.3, text: 'Lowry Dining', fg: '#2a2622' });
    kit.signs.push({ p: [62.08, 3], y: F.y + 2.62, n: [1, 0], w: 1.9, h: 0.3, text: 'Lowry Dining', fg: '#2a2622' });
  }
}
function* lowry2(kit, F, Q) {
  // the main lounge in the west, a flexible workspace in the south-east
  for (const [x, z] of [[24.5, -8], [24.5, 2.6], [37.4, -14.4], [60.4, -14.4], [60.2, -2], [60.2, 6.4], [46, 6.4], [36, 6.4]]) pier(Q, F, x, z);
  Q.group(19.6, -14, 'S', 0);
  Q.group(19.6, -8.4, 'S', 1);
  Q.group(19.6, -2, 'S', 0);
  Q.group(27, -20.6, 'S', 1);
  Q.group(28.6, -13.4, 'S', 0);
  Q.group(32.8, -7.4, 'E', 1);
  Q.plant(16.6, 5.4, 1.4);
  yield;
  for (const [i, x] of [31.6, 35.4].entries()) Q.round(x, 9.4 - i * 0.8, { k: TONE.honey, ck: BLACK });
  if (kit.build) for (let i = 0; i < 30; i++) Q.at(20.4, -17 + i * 0.4).box(-4, F.ct - 0.24, -0.05, 3.6, F.ct - 0.04, 0.05, TONE.oak, 'woodbar');
  Q.at(27.2, -25.2).add('floorPlant', { s: 1.3 });
  yield;
  yield* eat(kit, Q, F, [38.6, 2, 59, 5.6], 3.6, 3);
  for (let i = 0; i < 3; i++) Q.table(65.4 + i * 4.4, -7.4, 'S', { w: 2.4, n: 3, k: WHITE, ck: '#8b8f93', chair: 'chairSwivel', load: 0.7 });
  for (let i = 0; i < 3; i++) Q.table(65.4 + i * 4.4, -3.4, 'S', { w: 2.4, n: 3, k: WHITE, ck: '#8b8f93', chair: 'chairSwivel', load: 0.7 });
  Q.computers(74, 10.9, 'N', 4);
  Q.group(69, 8.4, 'N', 1);
  yield;
  for (const [i, x] of [42.5, 47, 51.5, 56].entries()) Q.at(x, -10.57, 'N').add('frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(i + 3), k: BLACK });
  Q.notice(57, 0.67, 'S', 2.2);
  Q.notice(49, 0.67, 'S', 2.2);
  // the college plaid is black and gold
  for (const x of [30.2, 32.2]) Q.at(x, 1.27, 'S').add('frame', { y: 1.1, s: [1.5, 1.2, 1], cell: CELL.plaid, k: BLACK });
}
function* ebert1(kit, F, Q) {
  // lobby between the galleries
  Q.counter(-196.4, -89.4, -193.6, -88.6, { front: '#f4f2ee', top: '#4d4a45' });
  Q.at(-195, -90.1, 'S').add('chairSwivel', { k: BLACK });
  Q.at(-195, -89, 'N').add('monitor', { y: 1.06 });
  Q.display(-190.0, -92, 'W', 2);
  Q.plant(-199, -86.2, 1.5);
  Q.plant(-191, -86.2, 1.5);
  if (kit.build) {
    kit.signs.push({ p: [-200.33, -88.5], y: F.y + 2.8, n: [1, 0], w: 2.2, h: 0.34, text: 'Sussel Gallery', fg: '#1c1a18' });
    kit.signs.push({ p: [-189.67, -88.5], y: F.y + 2.8, n: [-1, 0], w: 2.2, h: 0.34, text: 'Morgan Gallery', fg: '#1c1a18' });
  }
  for (const [x, z, d] of [[-189.67, -99.6, 'W'], [-189.67, -103.4, 'W'], [-197.12, -103.6, 'E']]) Q.at(x, z, d).add('frame', { y: 1.1, s: [2, 2.2, 1], cell: poster(((z * -3) | 0) % 16), k: BLACK });
  yield;
  // sculpture and ceramics in the wing behind
  for (let i = 0; i < 4; i++) Q.table(-212 + i * 4.2, -116.8, 'S', { w: 2.4, depth: 1.2, n: 3, k: TONE.birch, ck: TONE.birch, chair: 'stool', load: 0 });
  yield;
  for (const [i, x] of [-207, -203.2, -199.4, -195.6].entries()) {
    const f = Q.at(x, -121.8);
    f.box(-0.4, 0, -0.4, 0.4, 0.9, 0.4, '#d9d2c2', 'woodcube').block(0.4, 0.4, 1.4);
    i % 2 ? f.add('marblecube', { y: 0.9, s: [0.36, 0.5, 0.3], k: '#d8c9b2' }) : f.box(-0.14, 0.9, -0.14, 0.14, 1.5, 0.14, '#a8613c', 'stonecube').box(-0.24, 1.5, -0.1, 0.2, 1.68, 0.1, '#a8613c', 'stonecube');
  }
  for (const x of [-212, -210.7, -186.6, -185.3]) Q.shelf(x, -114.5, 'N', { w: 1.2, h: 2, k: TONE.birch });
}
function* ebert2(kit, F, Q) {
  Q.group(-195, -88.4, 'N', 0);
  Q.notice(-197.12, -96.5, 'E', 2.4);
  Q.display(-190.1, -98.8, 'W', 1);
  yield;
  yield* grid(F, [-214, -122, -192, -116.6], 3.4, 2.7, (x, z, i, j) => ((i + j) % 2 ? easel(kit, Q, x, z, i + j) : Q.table(x, z, 'S', { w: 1.8, depth: 1, k: TONE.birch, ck: '#4a4d52', load: 0.7 })));
}
function easel(kit, Q, x, z, i, a = kit.rnd() * 6) {
  const f = Q.at(x, z, a);
  f.add('easel', { cell: poster(i * 3 + ((kit.rnd() * 16) | 0)) }).block(0.35, 0.35, 1.5);
  f.at(0.1, 0, 1.1, Math.PI).add('stool', { k: TONE.birch, s: [1, 0.85, 1] });
}
function gallery(kit, Q, { a, c, e, g, X, Z, F }, first) {
  // white walls standing in the room, plinths between them, pictures all round. The pictures are invented.
  let n = first;
  const pics = (f, xs, y = 1.2) => xs.forEach((x, i) => f.add('frame', { x, y, s: [i % 2 ? 0.75 : 1.15, 0.95, 1], cell: poster(n++), k: i % 2 ? TONE.honey : BLACK }));
  for (const [x, z, d] of [[X - 2.6, Z - 5, 'S'], [X + 2.6, Z, 'S'], [X - 2.6, Z + 5, 'S']]) {
    const f = Q.at(x, z, d);
    f.box(-2.2, 0, -0.12, 2.2, 3, 0.12, '#f4f2ee').block(2.2, 0.12, 3);
    pics(f.at(0, 0, 0.12), [-1.1, 0.9]);
    pics(f.at(0, 0, -0.12, Math.PI), [-1.1, 0.9]);
  }
  for (const [i, [x, z]] of [[X + 3.4, Z - 5], [X - 3.4, Z], [X + 3.4, Z + 5]].entries()) {
    const f = Q.at(x, z);
    f.box(-0.4, 0, -0.4, 0.4, 0.95, 0.4, '#f4f2ee').block(0.4, 0.4, 1.4);
    if (i === 1) f.box(-0.16, 0.95, -0.12, 0.16, 1.17, 0.12, '#3f4a50').box(-0.06, 1.17, -0.06, 0.06, 1.6, 0.06, '#8a4b2a').box(-0.24, 1.6, -0.07, 0.16, 1.74, 0.07, '#b98a3c');
    else f.add('tableLamp', { y: 0.95, k: i ? '#51606a' : '#8a4b2a', s: 1.1 }).add('cube', { y: 0.95, s: [0.34, 0.04, 0.34], k: '#2a2a2c' });
  }
  for (const s of [-1, 1]) Q.at(X + s * 0.4, Z + s * 2.5).box(-0.9, 0.4, -0.22, 0.9, 0.46, 0.22, TONE.walnut, 'woodcube').box(-0.8, 0, -0.18, -0.72, 0.4, 0.18, BLACK).box(0.72, 0, -0.18, 0.8, 0.4, 0.18, BLACK).block(0.9, 0.22, 0.5);
  // on the inner wall, clear of the door
  const door = X < -195 ? 'W' : 'E';
  for (const z of [c + 2.2, c + 5.4, c + 8.6]) pics(Q.at(door === 'W' ? e : a, z, door), [0]);
}
const table = (Q, X, Z, w, n, o = {}) => Q.table(X, Z, 'S', { w, depth: 1.25, n, ends: 1, k: TONE.walnut, ck: '#2b3340', chair: 'chairSwivel', load: 0.35, ...o });
const office = (kit, Q, { a, c, e, g, X, Z, W }, i) => {
  // front desk, easy chairs, desks behind
  Q.counter(X - 1.4, g - 2.6, X + 1.4, g - 1.9, { front: TONE.walnut, top: '#4d4a45' });
  Q.at(X, g - 3.2, 'S').add('chairSwivel', { k: BLACK });
  Q.at(X + 0.4, g - 2.25, 'N').add('monitor', { y: 1.06 });
  for (const s of [-1, 1]) {
    Q.table(X + s * (W / 2 - 2), c + 1.7, 'S', { w: 1.7, n: 1, k: TONE.oak, ck: '#4a4d52', chair: 'chairSwivel', load: 1 });
    Q.shelf(X + s * (W / 2 - 3.8), c + 0.18, 'S', { h: 1.8 });
  }
  Q.sofa(a + 0.6, g - 1.6, 'E', 'loveseat', i);
  Q.sofa(e - 0.6, g - 1.6, 'W', 'armchair', i + 1);
  Q.plant(e - 0.5, g - 3.2);
};
export const commonsRoom = {
  ...CAFE_ROOMS,
  Servery(kit, Q, { a, c, e, X }) {
    // hot food along the kitchen wall, an oven of brick, then islands with salad, bread and drinks
    const line = (x, z, d, n, name) => {
      const f = Q.at(x, z, d);
      for (let i = 0; i < n; i++) f.add('serving', { x: (i - (n - 1) / 2) * 1.2, k: TONE.walnut });
      f.block(n * 0.6, 0.55, 1.3, 0, 0.12);
      if (!name) return;
      f.box(-n * 0.6, 2.3, 0.2, n * 0.6, 2.75, 0.26, '#2a2622');
      const p = f.p(0, 0.27);
      Q.sign(p[0], 2.52, p[1], d, name, 1.5, 0.24, { fg: '#fff' });
      for (let i = 0; i < n; i += 2) f.add('pendant', { x: (i - (n - 1) / 2) * 1.2, y: 3.4, z: 0.2 });
    };
    line(a + 4.4, c + 1.7, 'S', 6, 'Grill');
    line(e - 5.2, c + 1.7, 'S', 5, 'Home plate');
    const o = Q.at(X - 0.6, c + 0.55, 'S');
    o.box(-1.3, 0, -0.5, 1.3, 3.3, 0.45, '#a4553a', 'stonecube').box(-0.55, 1.05, 0.45, 0.55, 1.6, 0.46, '#161412').box(-0.4, 1.08, 0.455, 0.4, 1.16, 0.47, [1.6, 0.7, 0.2], 'glowcube').box(-1.35, 0.95, -0.5, 1.35, 1.03, 0.7, '#4d4a45', 'marblecube').block(1.35, 0.6, 2);
    for (const s of [-1, 1]) {
      const x = X + s * 7;
      for (const d of ['N', 'S']) line(x, c + 5.1 + (d === 'S' ? 0.42 : -0.42), d, 3);
    }
    const f = Q.at(X - 0.6, c + 5.1);
    f.box(-1.8, 0, -0.45, 1.8, 0.92, 0.45, TONE.walnut, 'woodcube').box(-1.85, 0.92, -0.5, 1.85, 0.97, 0.5, '#4d4a45', 'marblecube').block(1.85, 0.5, 1.4);
    for (const x of [-1.3, -0.6, 0.1]) f.box(x - 0.2, 0.97, -0.25, x + 0.2, 1.5, 0.2, '#b9bcbf', 'steelcube').box(x - 0.15, 1.2, 0.2, x + 0.15, 1.4, 0.21, BLACK);
    for (let i = 0; i < 6; i++) f.add('cups', { x: 0.75 + (i % 3) * 0.42, y: 0.97, z: i < 3 ? -0.2 : 0.2 });
    for (const x of [a + 0.5, e - 0.5]) for (const z of [c + 7.4]) Q.at(x, z, x < X ? 'E' : 'W').add('vending', { k: '#e9e6dc' }).block(0.46, 0.4, 1.9);
  },
  'Dean of Students': (kit, Q, o) => office(kit, Q, o, 0),
  'Residence Life and Student Activities': (kit, Q, o) => office(kit, Q, o, 1),
  'Center for Diversity and Inclusion'(kit, Q, { a, c, e, g, X, Z }) {
    Q.group(X - 3.6, Z - 1.6, 'S', 0);
    Q.group(X + 4.2, Z - 1.6, 'S', 1);
    Q.table(X + 0.4, g - 1.9, 'S', { w: 2.6, n: 3, depth: 1.1, k: TONE.honey, ck: BLACK });
    for (const [i, s] of [-1.1, 0, 1.1].entries()) Q.shelf(X + 0.2 + s, c + 0.18, 'S', { h: 1.8, k: TONE.honey, i });
    Q.at(X + 3.8, g, 'N').add('frame', { y: 1.2, s: [1.6, 1.1, 1], cell: poster(13), k: BLACK });
    Q.at(X - 3.4, g, 'N').add('frame', { y: 1.2, s: [1.6, 1.1, 1], cell: poster(10), k: BLACK });
    Q.plant(a + 0.5, c + 0.6);
  },
  'Meeting room'(kit, Q, { a, c, e, g, X, Z }) {
    table(Q, X, Z + 0.4, 4.6, 5);
    Q.hang(e, Z + 0.4, 'W', 'tv', { y: 1.1, s: 1.3 });
    Q.hang(a, Z + 0.4, 'E', 'whiteboard', { y: 0.95, s: [2.6, 1.15, 1] });
    for (const s of [-1, 1]) Q.plant(X + s * 4.6, g - 0.5);
  },
  'Student organizations'(kit, Q, { a, c, e, g, X, Z }) {
    for (const s of [-1, 1]) table(Q, X + s * 2.7, Z + 1.2, 2, 2, { ends: 0, depth: 1, k: WHITE });
    Q.notice(e - 0.02, Z, 'W', 2.2);
    Q.hang(a, Z + 1, 'E', 'whiteboard', { y: 0.95, s: [2.2, 1.15, 1] });
    Q.sofa(X + 3.6, c + 1.5, 'S', 'loveseat', 1);
  },
  'Sussel Gallery': (kit, Q, o) => gallery(kit, Q, o, 0),
  'Morgan Gallery': (kit, Q, o) => gallery(kit, Q, o, 7),
  'Painting studio'(kit, Q, { a, c, e, g, X, Z }) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if (i !== 3 || j < 3) easel(kit, Q, a + 2 + i * 3.2, c + 2.2 + j * 3.7, i + j * 4);
    for (const z of [c + 3, c + 5]) Q.shelf(e - 0.2, z, 'W', { w: 1.6, h: 1.9, k: TONE.birch });
  },
  'Drawing studio'(kit, Q, { X, Z, a, e, c }) {
    // easels round a platform with a still life
    Q.at(X, Z).box(-1, 0, -1, 1, 0.35, 1, '#8a8276', 'woodcube').add('cube', { x: -0.3, y: 0.35, s: [0.4, 0.4, 0.4], k: '#f4f2ee' }).add('floorPlant', { x: 0.4, y: 0.35, s: 0.7 }).block(1, 1, 1);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * 6.283 + 0.3;
      easel(kit, Q, X + Math.sin(t) * 4, Z + Math.cos(t) * 3.6, i * 5, t);
    }
  },
  'Seminar room'(kit, Q, { X, Z, e, c }) {
    table(Q, X + 0.6, Z, 4.6, 5, { k: TONE.birch });
    Q.hang(X + 0.6, c, 'S', 'screen', { y: 0.95, s: [2.4, 1.5, 1] });
  },
};
export const COMMONS = { lowry: { 0: lowry1, 1: lowry2 }, ebert: { 0: ebert1, 1: ebert2 } };
