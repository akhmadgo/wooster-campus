// Lowry Student Center and Ebert Art Center. What each floor holds comes from the college's pages; the arrangement is a guess.
// Lowry's Brush Lobby, servery, Upper Commons and Alley follow photographs (schooldesigns.com, openworks.wooster.edu, hastingschivetta.com);
// MacLeod's and the round fireplace follow the renderings the college published before the building was renewed.
import { TONE } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { CAFE_ROOMS } from './cafe-room.js';
import { UG_ROOMS } from './underground-room.js';
import { pane } from './library.js';

const WHITE = '#f3f1ea',
  BLACK = '#1b1b1e',
  GOLD = '#e0ad2b',
  BUFF = [1.3, 1.9, 1.95],
  GREEN = ['#66794a', CELL.weave],
  ORANGE = ['#c4622d', CELL.weave],
  LOBBY = [0.8, 0.78, 0.76],
  HONEY = [1.35, 1.12, 0.86],
  TARTAN = '#f0c419',
  MARK = '700 1px "Old English Text MT","UnifrakturCook",Georgia,serif';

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
        ['terrazzo', [15.45, -21.3, 33, 6.9], LOBBY],
        ['terrazzo', [33, -13, 38.5, 1.2], LOBBY],
        ['terrazzo', [62, -13, 78.6, 2.6], LOBBY],
        ['terrazzo', [36.8, -1.5, 38.5, 7.2], LOBBY],
        ['terrazzo', [43.5, 7.2, 50.5, 19.5], LOBBY],
      ],
      1: [['greycarpet', [15.4, -25.1, 78.6, 11.9]]],
      '-1': [
        ['grey', [24.5, -28.5, 64.2, -19.5], HONEY],
        ['terrazzo', [15.4, -28.5, 78.6, 11.9], LOBBY],
      ],
    },
    seats: [GREEN, ORANGE, ['#4d4f54', CELL.weave], ['#2d4a9a', CELL.weave], ['#e3c21f', CELL.weave], ['#a8402c', CELL.weave]],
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

// Yellow with black bars and a thin red line, like the wall in the Brush Lobby. In front of a wall at z = 0, from x0 to x1.
function tartan(f, x0, x1, y0, y1, bars) {
  f.box(x0, y0, 0, x1, y1, 0.02, TARTAN);
  for (const [t, w, k] of bars) {
    const x = x0 + (x1 - x0) * t,
      y = y0 + (y1 - y0) * (1 - t);
    f.box(Math.max(x0, x - w / 2), y0, 0.02, Math.min(x1, x + w / 2), y1, 0.024, k);
    f.box(x0, Math.max(y0, y - w / 2), 0.02, x1, Math.min(y1, y + w / 2), 0.027, k);
  }
}
const BARS = [[0.3, 0.42, BLACK], [0.42, 0.1, BLACK], [0.72, 0.42, BLACK], [0.84, 0.1, BLACK], [0.57, 0.035, '#a8322a']];
// Tall square columns clad in pale boards. They run through both floors of the lobby.
const COLUMNS = [[23.4, -13.4], [23.4, -2.6]];
const column = (Q, F, x, z) => {
  const f = Q.at(x, z);
  f.box(-0.5, 0, -0.5, 0.5, F.k ? F.ct : F.b.h, 0.5, '#d9cdb8', 'woodcube').block(0.5, 0.5, 3);
  for (const h of [1.2, 2.4]) f.box(-0.505, h, -0.505, 0.505, h + 0.015, 0.505, '#6f675b');
  if (!F.k) f.box(-0.52, 0, -0.52, 0.52, 0.14, 0.52, '#2a2622');
};
// Flags of three bars, upright or level. They hang under the ceiling of the Upper Commons.
const FLAGS = [
  '|#0b3a8f#fff#d3202c', '|#11823b#fff#c8242f', '-#111#c8102e#f7c600', '|#169b62#fff#ff883e', '|#118a45#fff#118a45', '-#c8102e#fff#21468b', '|#118a45#fcd116#ce1126', '-#d3202c#fff#d3202c',
  '|#111#fae042#ed2939', '-#ce2939#fff#477050', '|#ce1126#fcd116#009460', '-#fdb913#006a44#c1272d', '|#d3202c#fff#d3202c', '-#fff#00966e#d62612', '|#002b7f#fcd116#ce1126', '-#009e60#fcd116#3a75c4', '-#d90012#0033a0#f2a800', '-#1eb53a#fff#0072c6',
].map((s) => [s[0], s.slice(1).match(/#[0-9a-f]+/g).map((c) => (c.length === 4 ? '#' + [...c.slice(1)].map((q) => q + q).join('') : c))]);
function flags(Q, x0, x1, z, d, n, first) {
  for (let i = 0; i < n; i++) {
    const f = Q.at(x0 + ((x1 - x0) * (i + 0.5)) / n, z, d),
      [way, c] = FLAGS[(first + i) % FLAGS.length];
    c.forEach((k, j) => (way === '|' ? f.box(-0.39 + j * 0.26, 2.6, 0, -0.13 + j * 0.26, 3.1, 0.012, k) : f.box(-0.39, 3.1 - (j + 1) / 6, 0, 0.39, 3.1 - j / 6, 0.012, k)));
  }
}
// High table with stools
function high(kit, Q, x, z, k = WHITE, n = 3) {
  const f = Q.at(x, z, 'S', kit.rnd() * 3);
  f.add(k === WHITE ? 'roundWhite' : 'roundTable', { k, s: [0.85, 1.4, 0.85] }).block(0.4, 0.4, 1.1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    f.at(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72, a + Math.PI).add('stool', { k: TONE.birch });
  }
  if (kit.rnd() < 0.5) f.add('cups', { y: 1.055 });
}
const GOODS = ['#c8372d', '#e8b62c', '#3c7a4a', '#2f6da3', '#e9e4d8', '#d2622a', '#6b3f7a', '#1f2a44'];
// Shop shelves w wide, goods on the side that faces d
function goods(kit, Q, x, z, d, w, { h = 1.5, k = '#3b3d40', cold } = {}) {
  const f = Q.at(x, z, d),
    n = Math.round(h / 0.36);
  f.box(-w / 2, 0, -0.02, w / 2, h, 0.02, cold ? '#e4e8ea' : k).box(-w / 2, 0, 0, w / 2, 0.12, 0.42, k);
  for (const s of [-1, 1]) f.box((s * w) / 2 - 0.02, 0, 0, (s * w) / 2 + 0.02, h, 0.42, k);
  for (let j = 0; j < n; j++) {
    const y = 0.12 + (j * (h - 0.12)) / n;
    f.box(-w / 2, y - 0.02, 0, w / 2, y, 0.38, cold ? '#c9cccf' : k);
    for (let u = -w / 2 + 0.06; u < w / 2 - 0.2; ) {
      const g = 0.16 + kit.rnd() * 0.24;
      f.box(u, y, 0.08, Math.min(u + g, w / 2 - 0.05), y + 0.14 + kit.rnd() * 0.1, 0.32, GOODS[(kit.rnd() * 8) | 0]);
      u += g + 0.05;
    }
  }
  if (cold) f.box(-w / 2, h, 0, w / 2, h + 0.22, 0.44, k).box(-w / 2 + 0.05, h - 0.03, 0.36, w / 2 - 0.05, h, 0.4, [1.5, 1.6, 1.7], 'glowcube');
  f.block(w / 2, 0.22, h, 0, 0.2);
}
// The lower level: a promenade along the north windows, a hall past the breakout rooms to The Alley
function* lowry0(kit, F, Q) {
  for (let i = 0; i < 6; i++) high(kit, Q, 32.6 + i * 2.3, -23.2, i % 2 ? TONE.honey : WHITE);
  for (let i = 0; i < 4; i++) booth(kit, Q, 47.6 + i * 2.55, -24, 'S', i % 2 ? '#2f5144' : '#3b3d40');
  yield;
  Q.group(61.3, -24.7, 'S', 3);
  Q.sofa(63.5, -17.6, 'W', 'armchair', 4);
  Q.sofa(63.5, -15.6, 'W', 'armchair', 3);
  Q.at(76.4, -9.8).box(-1.8, 0, -1.6, 1.8, 0.012, 1.6, '#2f3033');
  Q.plant(77.7, -12.1, 1.3);
  Q.plant(77.7, -7.5, 1.3);
  Q.sofa(74.4, 0.98, 'S', 'loveseat', 0);
  Q.notice(24.56, -15, 'E', 2.4);
  Q.notice(24.56, -6, 'E', 2);
  Q.at(27, -27.8, 'S').add('credenza', { k: TONE.walnut }).block(0.76, 0.24, 0.6);
  Q.group(26.6, 5.1, 'N', 1);
  yield;
  // on the closed walls: the tartan, pictures, a screen
  tartan(Q.at(33.9, -4.53, 'S'), -1, 1, 0.5, 2.6, BARS);
  for (const [i, x] of [40.4, 44, 53.6, 57].entries()) Q.at(x, -4.53, 'S').add('frame', { y: 1.15, s: [1.3, 0.95, 1], cell: poster(i * 3 + 1), k: BLACK });
  Q.hang(46.6, -4.53, 'S', 'tv', { y: 1.3, s: 1.1 });
  Q.at(62, 5.4, 'N').add('extinguisher', { y: 0.75 });
  if (kit.build)
    for (const [x, z, n, text, w] of [
      [24.57, -10.4, [1, 0], "← The Alley   WOO 91\nMacLeod's   Bookstore →", 2.6],
      [60.075, -8, [1, 0], 'Bookstore ↑\nMail and Package Center →', 2.4],
    ])
      kit.signs.push({ p: [x, z], y: F.y + 2.1, n, w, h: 0.46, text, bg: '#22201d', fg: '#f0c419', font: '600 1px sans-serif' });
}
function* lowry1(kit, F, Q) {
  // the Brush Lobby, two floors high: yellow tartan wall with a long bench, a round desk, a walk-off mat inside the doors
  Q.at(17.7, -7.8).box(-1.9, 0, -4.4, 1.9, 0.012, 4.4, '#2b2c2f');
  const H = F.b.h + 3.1,
    w = Q.at(19.4, -18.68, 'S');
  w.box(-2.9, 0, -0.3, 2.9, H, 0, '#efeade');
  tartan(w, -2.9, 2.9, 0.5, H, BARS);
  tartan(Q.at(19.4, -18.98, 'N'), -2.9, 2.9, 0.1, F.ct, BARS);
  w.block(2.9, 0.16, H, 0, -0.15);
  w.box(-2.9, 0, 0, 2.9, 0.22, 1.5, TONE.honey, 'woodcube').box(-2.9, 0.22, 0, 2.9, 0.46, 0.8, TONE.honey, 'woodcube').block(2.9, 0.75, 0.5, 0, 0.75);
  for (let i = 0; i < 9; i++) w.add('frame', { x: -1.5 + (i % 3) * 0.98, y: 3.2 + ((i / 3) | 0) * 0.98, z: 0.03, s: [0.9, 0.9, 1], cell: poster(i + 2), k: '#55524c' });
  Q.sign(19.8, 2.5, -18.64, 'S', 'Wooster should be not only\na place of all studies; it should be\na place of studies for all.', 2.7, 0.78, { fg: '#1b1b1e', bg: TARTAN, font: '600 1px sans-serif' });
  for (const [x, z] of COLUMNS) column(Q, F, x, z);
  yield;
  // the desk: a ring of short panels with the letters on its front
  const d = Q.at(27.6, -10.4, 'W');
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36,
      g = d.at(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5 - 0.4, a);
    g.box(-0.29, 0.12, -0.12, 0.29, 1.0, 0, TARTAN).box(-0.31, 1.0, -0.5, 0.31, 1.05, 0.05, '#efeade', 'marblecube').box(-0.28, 0, -0.12, 0.28, 0.12, -0.03, BLACK);
    if (!kit.build) for (const s of [-0.3, 0.3]) kit.solid(g.p(s, 0), g.p(-s, -0.5), F.y, F.y + 1.1);
    const p = g.p(0, 0.012),
      n = [Math.sin(g.th), Math.cos(g.th)];
    if (kit.build && 'INFO'[i + 2]) kit.signs.push({ p, y: F.y + 0.58, n, w: 0.5, h: 0.62, text: 'INFO'[i + 2], fg: '#1b1b1e', font: '800 1px monospace' });
  }
  d.add('chairSwivel', { k: BLACK, a: 0.3 }).at(0.5, 0, 0.75, Math.PI).add('monitor', { y: 1.05 });
  yield;
  // yellow chairs behind it, and a screen of upright slats towards the dining room
  for (let i = 0; i < 5; i++) Q.sofa(28 + Math.sin(i * 1.257) * 1.7, -17.4 + Math.cos(i * 1.257) * 1.7, i * 1.257 + Math.PI, 'armchair', 4);
  Q.low(28, -17.4);
  for (let i = 0; i < 16; i++) Q.at(32.4, -21.4 + i * 0.36).box(-0.03, 0, -0.07, 0.03, F.ct, 0.07, TONE.walnut, 'woodcube');
  kit.solid([32.4, -21.5], [32.4, -15.9], F.y, F.y + 3);
  Q.sofa(17, -0.6, 'E', 'armchair', 1);
  Q.sofa(17, 1, 'E', 'armchair', 0);
  Q.group(20.6, 5, 'N', 0);
  Q.at(47, 17.8).box(-1.5, 0, -1.2, 1.5, 0.012, 1.2, '#2f3033');
  Q.notice(33 - 0.07, -10.3, 'W', 2);
  Q.hang(28.6, 1.27, 'S', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(9), k: TONE.walnut });
  Q.hang(31.6, -2.07, 'N', 'tv', { y: 1.3, s: 1.2 });
  yield;
  // buff brick piers carry the building
  for (const [x, z] of [[37.4, -14.6], [46.4, -14.6], [55.4, -14.6], [64.4, -14.6], [70.8, -12.4], [70.8, -3], [33.4, 9.2], [42.4, 9.2], [51.4, 9.2], [60.4, 9.2], [69.4, 9.2]]) pier(Q, F, x, z);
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
  yield* eat(kit, Q, F, [33.6, -22, 46.6, -15.8], 3.25, 3);
  yield;
  yield* eat(kit, Q, F, [54, -22, 63.5, -15.8], 3.2, 3);
  yield;
  // the round fireplace of the north dining room, under a copper hood
  const o = Q.at(50.4, -19.4);
  o.box(-1.3, 0, -1.3, 1.3, 0.3, 1.3, '#efeade', 'pipe').box(-1, 0.3, -1, 1, 0.42, 1, BLACK, 'pipe');
  for (let i = 0; i < 9; i++) o.at(Math.sin(i * 2.4) * 0.6, 0.42, Math.cos(i * 2.4) * 0.6, i, 1).box(-0.09, 0, -0.03, 0.09, 0.28 + (i % 3) * 0.1, 0.03, i % 2 ? [1.9, 0.75, 0.15] : [1.8, 1.1, 0.3], 'glowcube');
  for (let i = 0; i < 8; i++) o.box(-1.25 + i * 0.12, 1.5 + i * 0.07, -1.25 + i * 0.12, 1.25 - i * 0.12, 1.5 + (i + 1) * 0.07, 1.25 - i * 0.12, '#c07a55', 'pipe');
  o.box(-0.3, 2.06, -0.3, 0.3, F.ct, 0.3, '#c07a55', 'pipe').box(-1.1, F.ct - 0.16, -1.1, 1.1, F.ct, 1.1, '#f3f1ea', 'pipe').block(1.15, 1.15, 1.8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.5;
    Q.sofa(50.4 + Math.sin(a) * 2.35, -19.4 + Math.cos(a) * 2.35, a, 'armchair', 0);
  }
  yield;
  // the lounge in the east: chairs under wooden slats
  if (kit.build) for (let i = 0; i < 22; i++) Q.at(71, -20.4 + i * 0.36).box(-6.4, F.ct - 0.24, -0.05, 6.8, F.ct - 0.04, 0.05, TONE.oak, 'woodbar');
  for (const [x, z] of [[67.4, -17.6], [71.6, -17.6], [75.8, -17.6]]) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.78;
      Q.sofa(x + Math.sin(a) * 1.25, z + Math.cos(a) * 1.25, a + Math.PI, 'armchair', 1);
    }
    Q.low(x, z);
  }
  for (let i = 0; i < 6; i++) Q.round(66 + (i % 3) * 4.2, -8.6 + ((i / 3) | 0) * 3.6, { k: TONE.honey, ck: BLACK, chair: 'chairSlat' });
  Q.plant(77.6, -13.4, 1.4);
  Q.plant(16.6, 5.8, 1.4);
  // the kitchen wall, with coloured panels
  for (const [z, k] of [[-10, '#7f8f5a'], [-5, '#c98a3a']])
    Q.at(62.07, z, 'E').box(-1.6, 0.3, 0, 1.6, 2.7, 0.04, k);
  for (const [i, x] of [42, 47, 52, 57].entries()) Q.at(x, -13.07, 'N').box(-1.7, 0.3, 0, 1.7, 2.7, 0.04, ['#7f8f5a', '#c98a3a', '#8e3b2a', '#5e7a86'][i]).add('frame', { y: 1.1, z: 0.05, s: [1.1, 0.8, 1], cell: poster(i + 8), k: BLACK });
  Q.at(38.42, -4.6, 'W').box(-1.5, 0.3, 0, 1.5, 2.7, 0.04, '#5e7a86').add('frame', { y: 1.1, z: 0.05, s: [1.4, 1, 1], cell: poster(12), k: BLACK });
  if (kit.build) {
    kit.signs.push({ p: [38.42, 3], y: F.y + 2.62, n: [-1, 0], w: 1.9, h: 0.3, text: 'Lowry Dining', fg: '#2a2622' });
    kit.signs.push({ p: [62.08, 3], y: F.y + 2.62, n: [1, 0], w: 1.9, h: 0.3, text: 'Lowry Dining', fg: '#2a2622' });
    kit.signs.push({ p: [27.94, -0.4], y: F.y + 2.95, n: [-1, 0], w: 2.2, h: 0.34, text: 'Upper Commons ↑\nThe Alley, MacLeod\u2019s, mail ↓', bg: '#22201d', fg: '#f0c419', font: '600 1px sans-serif' });
  }
}
function* lowry2(kit, F, Q) {
  // west: chairs along the rail over the lobby
  for (const [x, z] of COLUMNS) column(Q, F, x, z);
  for (const [x, z] of [[24.5, 5.2], [37.4, -16], [60.2, -16], [60.2, 6.4], [46, 6.4], [36, 6.4]]) pier(Q, F, x, z);
  for (const [i, z] of [-17, -15.4, -10.4, -8.8, -7.2, -5.6].entries()) Q.sofa(24, z, 'E', 'armchair', [4, 0, 1, 4, 0, 1][i]);
  Q.group(19.6, 5.6, 'N', 0);
  Q.group(27, -21.6, 'S', 3);
  Q.plant(16.6, 5.4, 1.4);
  Q.at(24.2, -24.8).add('floorPlant', { s: 1.3 });
  yield;
  // the Upper Commons: a fire behind glass in the middle, sofas at both ends of it, long tables beside, flags all round
  const h = Q.at(48.6, -12);
  h.box(-1.3, 0, -0.75, 1.3, 0.62, 0.75, '#efeade', 'marblecube').box(-1.05, 0.62, -0.5, 1.05, 0.68, 0.5, BLACK).box(-1.45, 2.0, -0.9, 1.45, F.ct, 0.9, TONE.oak, 'woodcube').box(-1.5, 1.94, -0.95, 1.5, 2.0, 0.95, '#efeade');
  for (let i = 0; i < 11; i++) h.at(-0.85 + i * 0.17, 0.68, (i % 3) * 0.12 - 0.12, i).box(-0.08, 0, -0.03, 0.08, 0.2 + (i % 4) * 0.08, 0.03, i % 2 ? [1.9, 0.75, 0.15] : [1.8, 1.1, 0.3], 'glowcube');
  h.block(1.35, 0.8, 2);
  if (kit.build)
    for (const [p, q] of [[[-1.15, -0.6], [1.15, -0.6]], [[1.15, -0.6], [1.15, 0.6]], [[1.15, 0.6], [-1.15, 0.6]], [[-1.15, 0.6], [-1.15, -0.6]]]) pane(kit, h.p(...p), h.p(...q), F.y + 0.62, F.y + 1.94);
  for (const s of [-1, 1]) {
    const x = 48.6 + s * 4;
    for (const q of [-1, 1]) Q.sofa(x, -12 + q * 1.7, q > 0 ? 'N' : 'S', 'sofa', 3);
    Q.low(x, -12);
    for (const q of [-1, 1]) Q.sofa(x + s * 3, -12 + q * 0.7, s > 0 ? 'W' : 'E', 'armchair', q > 0 ? 5 : 2);
    for (const q of [-1, 1]) Q.table(48.6 + s * 10.6, -12 + q * 1.75, 'S', { w: 3.2, depth: 1.1, n: 4, k: WHITE, ck: '#e9e6dc', chair: 'chairShell', load: 0.4 });
  }
  yield;
  flags(Q, 31.4, 36.4, -17.52, 'S', 4, 0);
  flags(Q, 39, 50, -17.52, 'S', 8, 4);
  flags(Q, 53, 58, -17.52, 'S', 4, 12);
  flags(Q, 41, 57.6, -6.68, 'N', 12, 7);
  // arched nooks, each with its own colour
  for (const [i, x] of [43.4, 47.4, 51.4, 55.4].entries()) {
    const f = Q.at(x, -6.66, 'N'),
      k = ['#c96a2b', '#2f7f74', '#b8352c', '#d9a520'][i];
    f.box(-0.95, 0, 0, 0.95, 2.2, 0.03, k);
    for (const s of [-1, 1]) f.box(s * 0.95 - 0.04, 0, 0, s * 0.95 + 0.04, 2, 0.95, TONE.walnut, 'woodcube').box(s * 0.8 - 0.12, 2, 0, s * 0.8 + 0.12, 2.12, 0.95, TONE.walnut, 'woodcube');
    f.box(-0.74, 2.12, 0, 0.74, 2.24, 0.95, TONE.walnut, 'woodcube');
    Q.sofa(x, -7.15, 'N', 'loveseat', [1, 0, 5, 4][i]);
  }
  if (kit.build) kit.signs.push({ p: [40.42, -5], y: F.y + 2.2, n: [-1, 0], w: 2.2, h: 0.3, text: 'Upper Commons', fg: '#2a2622' });
  yield;
  for (const [i, x] of [31.6, 35.4].entries()) Q.round(x, 9.4 - i * 0.8, { k: TONE.honey, ck: BLACK });
  Q.group(32.8, -7.4, 'E', 1);
  yield* eat(kit, Q, F, [38.6, 2, 59, 5.6], 3.6, 3);
  for (let i = 0; i < 3; i++) Q.table(65.4 + i * 4.4, -7.4, 'S', { w: 2.4, n: 3, k: WHITE, ck: '#8b8f93', chair: 'chairSwivel', load: 0.7 });
  for (let i = 0; i < 3; i++) Q.table(65.4 + i * 4.4, -3.4, 'S', { w: 2.4, n: 3, k: WHITE, ck: '#8b8f93', chair: 'chairSwivel', load: 0.7 });
  Q.computers(74, 10.9, 'N', 4);
  Q.group(69, 8.4, 'N', 1);
  yield;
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
  ...UG_ROOMS,
  "MacLeod's coffee bar"(kit, Q, { a, c, e, g, X, F }) {
    // the yellow wall at the corner with the name, a long counter, menus over it
    const y = Q.at(a + 1.5, c + 0.3, 'N');
    y.box(-1.5, 0, -0.3, 1.5, F.ct, 0, TARTAN).box(-1.5, 0, 0, 1.5, 0.12, 0.02, BLACK).block(1.5, 0.15, 3, 0, -0.15);
    Q.sign(a + 1.5, 2, c + 0.28, 'N', 'MacLeod\u2019s', 2.5, 0.62, { fg: '#1b1b1e', font: MARK });
    Q.sign(a + 1.5, 1.55, c + 0.28, 'N', 'THE COLLEGE OF WOOSTER', 2, 0.16, { fg: '#1b1b1e' });
    Q.at(X, g, 'N').box(-(e - a) / 2, 0, 0, (e - a) / 2, F.ct, 0.03, '#e9bd1c');
    Q.counter(a + 3.6, c + 2, e - 1.3, c + 2.7, { front: TONE.walnut, top: '#efeade' });
    const f = Q.at(X + 1.1, c + 2.35, 'N');
    f.box(-4.5, 2.35, -0.6, 4.5, 2.95, 0.3, TARTAN).box(-4.5, 2.3, -0.6, 4.5, 2.35, 0.3, TONE.oak, 'woodbar');
    for (const [i, t] of ['Coffee\nEspresso\nTea', 'Bagels\nSandwiches\nSoup', 'Smoothies\nIce cream\nSnacks'].entries()) {
      const p = f.p(2.6 - i * 2.6, 0.31);
      Q.sign(p[0], 2.65, p[1], 'N', t, 1.5, 0.46, { bg: '#22201d', fg: '#f3e6c4' });
    }
    for (const x of [-3, -1, 1, 3]) f.box(x - 0.06, 2.24, 0, x + 0.06, 2.3, 0.12, [1.8, 1.6, 1.2], 'glowcube');
    f.add('monitor', { x: 3.4, y: 1.06, a: Math.PI, s: 0.7 }).add('cups', { x: 2.4, y: 1.06 });
    // glass case with cakes
    f.box(-1.2, 1.06, -0.3, 1.2, 1.1, 0.3, '#c9cccf', 'steelcube').box(-1.2, 1.44, -0.3, 1.2, 1.47, 0.22, BLACK);
    for (let i = 0; i < 10; i++) f.box(-1.1 + i * 0.22, 1.1, -0.1, -0.95 + i * 0.22, 1.18 + (i % 3) * 0.03, 0.12, ['#c98a45', '#8a4e28', '#e2c48c', '#a83a30'][i % 4]);
    if (kit.build) pane(kit, f.p(-1.2, 0.3), f.p(1.2, 0.3), F.y + 1.1, F.y + 1.44);
    // machines at the back
    Q.counter(a + 3, g - 0.75, e - 0.4, g - 0.1, { h: 0.94, front: TONE.walnut, top: '#4d4a45' });
    const m = Q.at(X + 1.2, g - 0.42, 'N');
    for (const x of [-2.6, 0.4]) m.box(x - 0.45, 0.98, -0.24, x + 0.45, 1.5, 0.24, '#b9bcbf', 'steelcube').box(x - 0.4, 1.12, 0.24, x + 0.4, 1.32, 0.25, BLACK).add('cups', { x, y: 1.5 });
    for (const x of [-1.4, -1.1, 1.8, 2.1, 2.4]) m.box(x - 0.1, 0.94, -0.1, x + 0.1, 1.3, 0.1, '#dfe1e2', 'pipe').box(x - 0.1, 1.3, -0.1, x + 0.1, 1.35, 0.1, BLACK, 'pipe');
    m.add('fridgeTall', { x: 4.6, z: 0.7 }).block(0.4, 0.4, 2, 4.6, 0.7);
  },
  "MacLeod's store"(kit, Q, { a, c, e, g, X, Z, F }) {
    // coolers along the back, shelves in rows, a till by the way in
    for (let i = 0; i < 4; i++) goods(kit, Q, X - 5.1 + i * 3.4, g - 0.1, 'N', 3.2, { h: 2, cold: 1, k: '#26282b' });
    for (const x of [X - 5, X - 1.7, X + 1.7]) for (const s of [-1, 1]) goods(kit, Q, x + s * 0.03, Z + 0.6, s > 0 ? 'E' : 'W', 3.4, {});
    for (const z of [Z - 0.6, Z + 1.4]) goods(kit, Q, a + 0.05, z, 'E', 1.8, { h: 1.8 });
    Q.counter(e - 3.4, c + 1.2, e - 1.2, c + 1.9, { front: TARTAN, top: '#4d4a45' });
    Q.at(e - 2, c + 1.5, 'N').add('monitor', { y: 1.06, a: Math.PI, s: 0.7 });
    Q.at(e - 2.4, c + 2.6, 'N').add('chairSwivel', { k: BLACK });
    Q.sign(52, 2.7, c - 0.13, 'N', 'MacLeod\u2019s', 2.2, 0.42, { fg: '#1b1b1e', bg: TARTAN, font: MARK });
  },
  'Mayer Bookstore'(kit, Q, { a, c, e, g, X, Z, W: w }) {
    // clothes on rails and tables in black and gold, mugs, books along the west wall
    Q.sign(68, 2.68, g + 0.14, 'S', 'Mayer Bookstore', 2.6, 0.36, { fg: '#fff', bg: '#22201d' });
    const rail = (x, z, d) => {
      const f = Q.at(x, z, d);
      f.box(-0.8, 1.42, -0.015, 0.8, 1.45, 0.015, '#8c9094', 'steelcube');
      for (const s of [-0.8, 0.8]) f.box(s - 0.02, 0, -0.02, s + 0.02, 1.45, 0.02, '#8c9094', 'steelcube').box(s - 0.025, 0, -0.3, s + 0.025, 0.04, 0.3, '#8c9094', 'steelcube');
      for (let i = 0; i < 13; i++) f.box(-0.7 + i * 0.115, 0.66, -0.23, -0.66 + i * 0.115, 1.38, 0.23, [BLACK, BLACK, GOLD, '#55585c', '#e9e4d8'][(i / 3 + x) % 5 | 0]);
      f.block(0.85, 0.3, 1.4);
    };
    for (const [x, z] of [[X - 0.6, c + 2.2], [X + 2, c + 2.2], [X + 4.6, c + 2.2], [X + 2, Z + 0.4], [X + 4.6, Z + 0.4]]) rail(x, z, 'S');
    for (const z of [Z - 1.6, Z + 1.4]) {
      const f = Q.table(X - 2.6, z, 'E', { w: 1.7, n: 0, k: TONE.oak });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.box(-0.7 + i * 0.37, 0.746 + j * 0.05, -0.2, -0.42 + i * 0.37, 0.79 + j * 0.05, 0.2, [BLACK, GOLD, '#8a8d92', '#efeade'][(i + (j > 1)) % 4]);
    }
    for (const x of [X - 5.4, X - 4.3, X - 3.2, X - 2.1]) Q.shelf(x, c + 0.18, 'S', { h: 2 });
    goods(kit, Q, e - 0.05, Z + 1.2, 'W', 2.6, { h: 1.6, k: TONE.oak });
    Q.counter(e - 5, g - 2.4, e - 1.6, g - 1.7, { front: BLACK, top: '#c9a37b' });
    for (const x of [e - 4.2, e - 2.6]) Q.at(x, g - 2, 'N').add('monitor', { y: 1.06, s: 0.7 });
    Q.at(e - 3.4, g - 1.2, 'N').add('chairSwivel', { k: BLACK });
  },
  'Mail and Package Center'(kit, Q, { a, c, e, g, X, Z }) {
    // boxes in the wall beside the door, a counter, shelves of parcels behind it
    const f = Q.at(a, Z - 1, 'E'),
      n = 14;
    f.box(-2, 0.3, 0, 2, 2.2, 0.12, '#8b7a55').box(-2.05, 2.2, 0, 2.05, 2.28, 0.15, TONE.walnut, 'woodcube').box(-2.05, 0, 0, 2.05, 0.3, 0.15, TONE.walnut, 'woodcube');
    for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) f.box(-1.96 + i * 0.281, 0.33 + j * 0.232, 0.12, -1.7 + i * 0.281, 0.54 + j * 0.232, 0.135, '#c0a765', 'steelcube');
    f.block(2, 0.08, 2.2);
    Q.counter(a + 3.4, Z + 0.5, e - 0.1, Z + 1.2, { front: TONE.walnut, top: '#4d4a45' });
    for (const x of [X - 0.4, X + 3.4]) Q.at(x, Z + 0.85, 'S').add('monitor', { y: 1.06, s: 0.7 });
    Q.at(X + 1.4, Z + 0.8).box(-0.3, 1.06, -0.2, 0.3, 1.1, 0.2, '#b9bcbf', 'steelcube').box(-0.22, 1.1, -0.15, 0.2, 1.36, 0.15, '#b98d5a');
    for (let i = 0; i < 5; i++) {
      const s = Q.at(X - 2.6 + i * 1.95, g - 0.05, 'N');
      for (const h of [0.1, 0.75, 1.4, 2.05]) {
        s.box(-0.9, h - 0.04, 0, 0.9, h, 0.55, '#8c9094', 'steelcube');
        if (h < 2) for (let q = 0; q < 3; q++) s.box(-0.85 + q * 0.58, h, 0.08, -0.4 + q * 0.58, h + 0.2 + kit.rnd() * 0.32, 0.5, ['#b98d5a', '#c79b68', '#a87c4c', '#e9e4d8'][(kit.rnd() * 4) | 0]);
      }
      for (const q of [-0.9, 0.9]) s.box(q - 0.02, 0, 0, q + 0.02, 2.1, 0.55, '#8c9094', 'steelcube');
      s.block(0.9, 0.28, 2, 0, 0.27);
    }
    Q.sign(68, 2.68, c - 0.14, 'N', 'Mail and Package Center', 3, 0.34, { fg: '#fff', bg: '#22201d' });
    Q.notice(X + 1, c + 0.02, 'S', 1.6);
  },
  'Breakout room'(kit, Q, { a, c, e, g, X, Z }) {
    table(Q, X + 0.2, Z - 0.7, 2, 2, { depth: 1.1, k: WHITE, ck: '#77736a', ends: 0 });
    Q.hang(X + 0.2, c, 'S', 'tv', { y: 1.15, s: 1.1 });
    Q.hang(e, Z - 0.2, 'W', 'whiteboard', { y: 0.95, s: [2.4, 1.15, 1] });
  },
  'The Alley'(kit, Q, { a, c, e, g, X, Z, F }) {
    // once the bowling alley: dark slats under the ceiling, a patchwork of colours along the back wall, a small stage
    if (kit.build) for (let x = a + 0.3; x < e - 0.1; x += 0.3) Q.at(x, Z).box(-0.035, F.ct - 0.2, -(g - c) / 2, 0.035, F.ct - 0.06, (g - c) / 2, '#4a2e20', 'woodcube');
    for (let i = 0; i < 9; i++) for (const z of [Z - 4, Z, Z + 4]) Q.at(a + 2 + i * 3.7 + (z === Z ? 1.2 : 0), z, i % 2 ? 'S' : 'E').add('lightLinear', { y: F.ct - 0.2 });
    const P = ['#b8352c', '#e0ad2b', '#8d9092', '#d9d6cd', '#55585c', '#c9502e', '#a3a6a8'];
    for (let x = a + 0.3, i = 0; x < e - 5.5; i++) {
      const w = 0.7 + ((i * 7) % 5) * 0.22;
      for (let y = 0.15, j = 0; y < 2.7; j++) {
        const h = Math.min(2.75 - y, 0.4 + ((i * 3 + j * 5) % 4) * 0.2);
        Q.at(x + w / 2, g, 'N').box(-w / 2, y, 0, w / 2, y + h, 0.02, P[(i * 4 + j * 3 + ((i * j) % 3)) % 7]);
        y += h;
      }
      x += w;
    }
    for (const x of [38, 47, 56]) for (const z of [Z - 2, Z + 3.4]) Q.pier(x, z, 0.36, '#b5ab98');
    // bar and arcade machines in the west
    Q.counter(a + 3.6, Z - 1, a + 4.4, Z + 3, { front: '#d9a520', top: TONE.oak });
    for (const z of [Z - 0.2, Z + 1, Z + 2.2]) Q.at(a + 5, z, 'W').add('stool', { k: '#a8322a' });
    for (const [i, z] of [Z + 0.4, Z + 1.6, Z + 2.8].entries()) {
      const f = Q.at(a + 0.55, z, 'E'),
        k = ['#26324f', '#7a2622', '#2b2b2f'][i];
      f.box(-0.36, 0, -0.38, 0.36, 1.0, 0.38, k).box(-0.36, 1.0, -0.38, 0.36, 1.75, 0.02, k).box(-0.36, 1.75, -0.38, 0.36, 1.98, 0.2, k);
      f.box(-0.29, 1.08, 0.02, 0.29, 1.6, 0.035, [[0.3, 0.9, 1.5], [1.5, 0.5, 0.3], [0.5, 1.4, 0.5]][i], 'glowcube').box(-0.32, 1.79, 0.2, 0.32, 1.94, 0.21, [1.6, 1.2, 0.4], 'glowcube');
      f.box(-0.03, 1, 0.16, 0.03, 1.1, 0.22, '#c8372d').box(0.12, 1, 0.16, 0.17, 1.03, 0.21, '#e8b62c').block(0.36, 0.38, 1.9);
    }
    // games
    for (const x of [42.6, 51.6]) Q.at(x, Z - 3.6).add(x < 50 ? 'poolBare' : 'pool', { k: TONE.walnut }).block(1.27, 0.71, 0.86);
    Q.at(47, Z - 0.2 + 1).add('pingpong').block(1.37, 0.76, 0.76);
    Q.at(41.6, Z + 0.4, 'E').add('foosball', { k: TONE.walnut }).block(0.7, 0.5, 0.86);
    // tables and red and orange chairs
    for (const [x, z] of [[53, Z + 0.4], [58.4, Z - 2.2], [58.2, Z + 1.2], [36.8, Z + 0.8]]) Q.round(x, z, { ck: '#77736a' });
    for (let i = 0; i < 5; i++) {
      const x = 39.6 + i * 3.4;
      if (Math.abs(x - 47) < 0.6) continue;
      for (const s of [-0.75, 0.75]) Q.sofa(x + s, g - 1.3, s > 0 ? 'W' : 'E', 'armchair', i % 2 ? 1 : 5, s * 0.3);
    }
    // on the stage
    Q.hang(e, 14.7, 'W', 'screen', { y: 0.75, s: [2.6, 1.5, 1] });
    Q.at(62.4, 12.2, 'W').add('lectern', { k: TONE.walnut }).block(0.3, 0.2, 1.1);
    for (const z of [11.6, 17.7]) Q.at(63.8, z, 'W').box(-0.25, 0, -0.2, 0.25, 1.1, 0.2, BLACK).block(0.25, 0.2, 1.1);
    for (const x of [35, 58]) Q.sign(x, 2.66, c - 0.14, 'N', 'The Alley', 1.7, 0.36, { fg: '#fff', bg: '#a8322a', font: '700 1px sans-serif' });
  },
  'WOO 91 radio'(kit, Q, { a, c, e, g, X, Z, F }) {
    // the studio desk with microphones, records along the wall, a sofa for guests
    const f = Q.at(a + 4.2, Z + 0.4, 'E');
    f.box(-1.5, 0.7, -0.5, 1.5, 0.76, 0.5, TONE.walnut, 'woodcube').box(-1.4, 0, -0.4, -1.3, 0.7, 0.4, BLACK).box(1.3, 0, -0.4, 1.4, 0.7, 0.4, BLACK).block(1.5, 0.5, 0.8);
    f.box(-0.6, 0.76, -0.3, 0.6, 0.86, 0.25, '#2b2c30');
    for (let i = 0; i < 12; i++) f.box(-0.54 + i * 0.095, 0.86, -0.22 + ((i * 5) % 7) * 0.05, -0.5 + i * 0.095, 0.885, -0.17 + ((i * 5) % 7) * 0.05, ['#e9e6dc', '#c8372d', '#e8b62c'][i % 3]);
    for (const s of [-1, 1]) {
      f.beam([s * 1.2, 0.76, 0.3], [s * 1.0, 1.3, 0.1], 0.02, 0.02, '#8c9094').beam([s * 1.0, 1.3, 0.1], [s * 0.6, 1.12, -0.2], 0.02, 0.02, '#8c9094').box(s * 0.6 - 0.035, 1.02, -0.24, s * 0.6 + 0.035, 1.18, -0.16, BLACK, 'pipe');
      f.at(s * 0.6, 0, -0.95, 0).add('chairSwivel', { k: BLACK });
      f.add('monitor', { x: s * 1.0, y: 0.76, a: Math.PI, s: 0.8 });
    }
    f.at(0, 0, 0.95, Math.PI).add('chairSwivel', { k: BLACK });
    for (let i = 0; i < 6; i++) Q.shelf(a + 1 + i * 1.05, g - 0.2, 'N', { h: 1.9, k: TONE.walnut });
    if (kit.build) for (const [x, z, d] of [[a, Z - 1.4, 'E'], [a, Z + 0.4, 'E'], [a, Z + 2, 'E']]) Q.at(x, z, d).box(-0.6, 0.9, 0, 0.6, 2.1, 0.06, '#3f4247');
    Q.sofa(e - 0.6, Z + 1.2, 'W', 'sofa', 5);
    Q.low(e - 1.8, Z + 1.2, 'E');
    Q.at(a + 7.6, c, 'S').box(-0.4, 2.2, 0, 0.4, 2.45, 0.05, [1.7, 0.25, 0.15], 'glowcube');
    Q.sign(a + 7.6, 2.325, c + 0.056, 'S', 'ON AIR', 0.7, 0.2, { fg: '#fff', font: '800 1px sans-serif' });
    Q.hang(X + 2.6, g, 'N', 'frame', { y: 1.2, s: [1.4, 1, 1], cell: poster(5), k: BLACK });
    Q.sign(73, 2.6, c - 0.14, 'N', 'WOO 91', 1.4, 0.34, { fg: '#fff', bg: '#a8322a', font: '800 1px sans-serif' });
  },
  Servery(kit, Q, { a, c, e, X }) {
    // hot food along the kitchen wall, an oven of brick, then islands with salad, bread and drinks
    const line = (x, z, d, n, name, k) => {
      const f = Q.at(x, z, d);
      for (let i = 0; i < n; i++) f.add('serving', { x: (i - (n - 1) / 2) * 1.2, k: TONE.walnut });
      f.block(n * 0.6, 0.55, 1.3, 0, 0.12);
      if (!name) return;
      f.box(-n * 0.6, 2.3, 0.2, n * 0.6, 2.75, 0.26, k);
      const p = f.p(0, 0.27);
      Q.sign(p[0], 2.52, p[1], d, name, 1.5, 0.24, { fg: '#fff' });
      for (let i = 0; i < n; i += 2) f.add('pendant', { x: (i - (n - 1) / 2) * 1.2, y: 3.4, z: 0.2 });
    };
    line(a + 4.4, c + 1.7, 'S', 6, 'lemongrass', '#d9705a');
    line(e - 5.2, c + 1.7, 'S', 5, 'Kitchen Table', '#2f6da3');
    const o = Q.at(X - 0.6, c + 0.55, 'S');
    o.box(-1.3, 0, -0.5, 1.3, 3.3, 0.45, '#a4553a', 'stonecube').box(-0.55, 1.05, 0.45, 0.55, 1.6, 0.46, '#161412').box(-0.4, 1.08, 0.455, 0.4, 1.16, 0.47, [1.6, 0.7, 0.2], 'glowcube').box(-1.35, 0.95, -0.5, 1.35, 1.03, 0.7, '#4d4a45', 'marblecube').block(1.35, 0.6, 2).box(-1.5, 2.5, 0.46, 1.5, 3.05, 0.6, TARTAN);
    Q.sign(X - 0.6, 2.77, c + 1.16, 'S', 'HEARTH66', 1.9, 0.36, { fg: '#2a2622', font: '800 1px sans-serif' });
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
export const COMMONS = { lowry: { '-1': lowry0, 0: lowry1, 1: lowry2 }, ebert: { 0: ebert1, 1: ebert2 } };
