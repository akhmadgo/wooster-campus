// Inside The Underground. From photographs: the stage in two steps under teal carpet, the red shopfront with three openings and a mirror ball,
// orange walls that turn black above two metres, black joists, square columns, the LED strip, the booths under the painted sign, the bar.
// Guessed: the size of the room, how many tables there are, the back of the bar, the popcorn machine, posters and notices.
import { col } from './geo.js';
import { TONE } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { addModels } from './furniture.js';
import { pane } from './library.js';
import { UG, ROOM, DECK, RISER, DOOR } from './underground.js';

const BLACK = '#17171a',
  SOOT = '#1d1c20',
  OXIDE = '#6b2219',
  ORANGE = '#bd7048',
  RED = '#a51f22',
  CYAN = [0.1, 0.85, 0.95],
  TEAL = [0.42, 0.72, 0.68],
  FLOOR = [1.25, 1.25, 1.3],
  STEEL = '#b9bcbf';

export const UG_LOOK = {
  wall: ORANGE,
  base: '#1a1718',
  trim: col('#2b2422'),
  frame: '#2b2422',
  floor: 'darkvct',
  floorK: FLOOR,
  ceil: 'plaster',
  lamp: 'lightCan',
  areas: { 0: [['greencarpet', [RISER[0], DECK[1], DECK[2], DECK[3]], TEAL]] },
  seats: [[RED, CELL.weave]],
  table: TONE.espresso,
  loungePanel: null,
};

const ring = (r, y, t, n = 0) => Array.from({ length: 7 + n }, (_, i) => [r + Math.sin((i / (6 + n)) * 6.283) * t, y - Math.cos((i / (6 + n)) * 6.283) * t]);
addModels({
  ugStool(m) {
    // round red seat on a chrome foot
    m.mat([1, 1, 1], 0, { r: 0.25, m: 1 }).turn(0, 0, [[0.21, 0], [0.2, 0.025], [0.035, 0.06], [0.03, 0.7]], 14, false).turn(0, 0, ring(0.16, 0.26, 0.011), 12, false);
    m.turn(0, 0, [[0.17, 0.69], [0.185, 0.72], [0.18, 0.735]], 14, false);
    m.mat([1, 1, 1], CELL.leather, { t: 1, r: 0.5 }).turn(0, 0, [[0.185, 0.73], [0.19, 0.765], [0.17, 0.79], [0.02, 0.795]], 14);
  },
  ugHigh(m) {
    // small round table to stand at
    m.mat(col('#33343a'), 0, { r: 0.35 }).turn(0, 0, [[0.05, 1.02], [0.37, 1.03], [0.38, 1.05], [0.37, 1.065]], 20);
    m.mat(col('#141416'), 0, { r: 0.4, m: 1 }).turn(0, 0, [[0.26, 0], [0.25, 0.02], [0.04, 0.05], [0.035, 1.02]], 14, false);
  },
  ugLamp(m) {
    // small white glass lamp on a wire, hung from y = 0
    m.ao = 0;
    m.mat(col('#d8d8d4'), 0, {}).tube(0, 0, 0.004, -0.95, 0, 4).turn(0, 0, [[0.03, -1.02], [0.03, -0.95]], 8);
    m.mat(col('#ffe9b8'), 0, { g: 1.5 }).turn(0, 0, [[0.002, -1.26], [0.045, -1.25], [0.07, -1.19], [0.066, -1.1], [0.032, -1.02]], 12, false);
  },
  ugBall(m) {
    // mirror ball: facets in rings, a few of them catching the light
    m.ao = 0;
    const R = 0.21,
      n = 24,
      k = 12,
      P = (i, j) => {
        const a = (i / n) * 6.283,
          b = (j / k) * Math.PI;
        return [Math.sin(b) * Math.cos(a) * R, Math.cos(b) * R, Math.sin(b) * Math.sin(a) * R];
      };
    const C = ['#ffffff', '#9fe8ff', '#ff9ce6', '#8f9aa8', '#c3ccd6', '#5d6873'].map(col);
    for (let j = 0; j < k; j++)
      for (let i = 0; i < n; i++) {
        const h = (i * 7 + j * 13 + ((i * j) % 5) * 3) % 17,
          a = ((i + 0.5) / n) * 6.283,
          b = ((j + 0.5) / k) * Math.PI;
        m.mat(C[h % 6], 0, { r: 0.15, m: 1, g: h < 3 ? 1.1 : 0.12 }).quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)].reverse(), [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    m.mat(col('#77797c'), 0, {}).tube(0, 0, 0.005, R, 0.62, 4).turn(0, 0, [[0.04, R - 0.01], [0.04, R + 0.05]], 8);
  },
  ugDrums(m) {
    // five-piece kit; the audience is at +z, the stool at the back
    const SHELL = col('#17181b'),
      HEAD = col('#efeee8'),
      CHROME = col('#c4c8cb'),
      BRASS = col('#c79a3a'),
      drum = (x, y, z, r, h, rx = 0) => {
        m.at(x, y, z, 0, rx);
        m.mat(SHELL, 0, { r: 0.3 }).turn(0, 0, [[r, 0], [r, h]], 20, false);
        m.mat(CHROME, 0, { r: 0.25, m: 1 }).turn(0, 0, ring(r + 0.004, 0.012, 0.009), 20, false).turn(0, 0, ring(r + 0.004, h - 0.012, 0.009), 20, false);
        m.mat(HEAD, 0, { r: 0.8 }).turn(0, 0, [[r, h - 0.004], [r - 0.004, h]], 20);
        m.at();
      },
      cym = (x, y, z, r, t) => {
        m.at(x, y, z, 0, t);
        m.mat(BRASS, 0, { r: 0.3, m: 1 }).turn(0, 0, [[r, 0], [0.05, 0.02], [0.03, 0.04], [0.002, 0.045]], 20, false).turn(0, 0, [[0.002, 0.04], [0.05, 0.016], [r, -0.003]], 20, false);
        m.at();
      },
      stand = (x, z, y) => {
        m.mat(CHROME, 0, { r: 0.3, m: 1 }).tube(x, z, 0.012, 0.2, y, 6);
        for (let i = 0; i < 3; i++) m.bar([x, 0.24, z], [x + Math.cos(i * 2.09 + 0.5) * 0.24, 0.01, z + Math.sin(i * 2.09 + 0.5) * 0.24], 0.016);
      };
    // bass drum, lying on its side
    drum(0, 0.29, -0.03, 0.28, 0.42, Math.PI / 2);
    m.mat(col('#101113'), 0, {}).at(0, 0.29, 0.394, 0, Math.PI / 2).turn(0, 0, [[0.15, 0], [0.145, 0.001]], 20).at();
    m.mat(CHROME, 0, { r: 0.3, m: 1 });
    for (const s of [-1, 1]) m.bar([s * 0.24, 0.2, 0.28], [s * 0.36, 0.01, 0.36], 0.016);
    drum(-0.2, 0.68, 0.1, 0.14, 0.18, -0.25);
    drum(0.18, 0.66, 0.1, 0.155, 0.2, -0.25);
    drum(0.52, 0.3, -0.28, 0.2, 0.36);
    drum(-0.42, 0.52, -0.3, 0.175, 0.14);
    stand(-0.42, -0.3, 0.52);
    m.mat(CHROME, 0, { r: 0.3, m: 1 }).bar([0, 0.56, 0.12], [0, 0.78, 0.1], 0.02).bar([-0.12, 0.76, 0.1], [0.12, 0.76, 0.1], 0.02);
    for (const x of [0.42, 0.62]) m.tube(x, -0.12, 0.009, 0, 0.5, 6);
    stand(-0.76, -0.12, 0.86);
    cym(-0.76, 0.84, -0.12, 0.18, 0);
    cym(-0.76, 0.87, -0.12, 0.18, 0.04);
    stand(-0.56, 0.3, 1.14);
    cym(-0.56, 1.14, 0.3, 0.21, -0.2);
    stand(0.62, 0.22, 1.1);
    cym(0.62, 1.1, 0.22, 0.25, -0.2);
    // stool
    m.mat(CHROME, 0, { r: 0.3, m: 1 }).tube(0, -0.62, 0.015, 0.1, 0.46, 6);
    for (let i = 0; i < 3; i++) m.bar([0, 0.2, -0.62], [Math.cos(i * 2.09) * 0.2, 0.01, -0.62 + Math.sin(i * 2.09) * 0.2], 0.018);
    m.mat(col('#141416'), CELL.leather, { r: 0.5 }).turn(0, -0.62, [[0.15, 0.45], [0.165, 0.48], [0.15, 0.51]], 14);
  },
  ugMic(m) {
    // stand with a round foot, clip and microphone; you sing from -z
    m.mat(col('#1b1c1f'), 0, { r: 0.4, m: 1 }).turn(0, 0, [[0.15, 0], [0.15, 0.02], [0.02, 0.035], [0.012, 0.05]], 16, false).tube(0, 0, 0.012, 0.04, 0.95, 6).tube(0, 0, 0.018, 0.85, 0.97, 8).tube(0, 0, 0.008, 0.95, 1.46, 6);
    m.bar([0, 1.46, 0.05], [0, 1.5, -0.11], 0.028);
    m.mat(col('#8d9297'), 0, { r: 0.35, m: 1 }).at(0, 1.505, -0.135).turn(0, 0, [[0.002, -0.028], [0.022, -0.02], [0.029, 0], [0.022, 0.02], [0.002, 0.028]], 10, false).at();
  },
  ugTable(m) {
    // 2.54 x 1.27 m between the cushions; y = 0 is the floor, the cloth is at 0.79
    const W = { t: 1, r: 0.35 },
      a = 1.27,
      c = 0.635,
      e = 0.135,
      T = 0.79;
    m.mat([1, 1, 1], CELL.wood, W);
    for (const s of [-1, 1]) {
      m.box(-a - e, 0.62, s * (c + 0.045), a + e, T + 0.045, s * (c + e), 0.02);
      m.box(s * (a + 0.045), 0.62, -c - 0.05, s * (a + e), T + 0.045, c + 0.05, 0.02);
    }
    m.box(-a, 0.5, -c, a, 0.72, c);
    for (const x of [-0.98, 0.98]) for (const z of [-0.45, 0.45]) m.box(x - 0.09, 0, z - 0.09, x + 0.09, 0.52, z + 0.09, 0.02);
    const G = col('#157a5c');
    m.ao = 0;
    m.mat(G, CELL.weave, { r: 1 }).box(-a - 0.045, 0.72, -c - 0.045, a + 0.045, T, c + 0.045);
    // cushions, open at the six pockets
    const D = col('#0f6048');
    m.mat(D, CELL.weave, { r: 1 });
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) m.box(q * 0.075, T, s * c, q * (a - 0.07), T + 0.04, s * (c + 0.05));
      m.box(s * a, T, -c + 0.07, s * (a + 0.05), T + 0.04, c - 0.07);
    }
    m.mat(col('#08080a'), 0, { r: 1 });
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) m.turn(x * (a + 0.022), z * (c + (x ? 0.022 : 0.05)), [[0.062, T], [0.062, T + 0.0475], [0.06, T + 0.048]], 16);
    // spots on the rails
    m.mat(col('#efe6cf'), 0, { r: 0.3 });
    for (let i = 1; i < 8; i++) if (i !== 4) for (const s of [-1, 1]) m.box(-a + i * 0.3175 - 0.008, T + 0.045, s * (c + 0.09) - 0.008, -a + i * 0.3175 + 0.008, T + 0.0462, s * (c + 0.09) + 0.008);
    for (let i = 1; i < 4; i++) for (const s of [-1, 1]) m.box(s * (a + 0.09) - 0.008, T + 0.045, -c + i * 0.3175 - 0.008, s * (a + 0.09) + 0.008, T + 0.0462, -c + i * 0.3175 + 0.008);
  },
  ugPoolLamp(m) {
    // long shade on two chains, hung from y = 0
    m.ao = 0;
    m.mat(col('#8d9094'), 0, { r: 0.3, m: 1 });
    for (const x of [-0.7, 0.7]) m.tube(x, 0, 0.006, -1.02, 0, 4);
    m.mat(col('#15442f'), 0, { r: 0.35 });
    for (const s of [-1, 1]) {
      m.quad([[-0.85, -1.02, s * 0.06], [0.85, -1.02, s * 0.06], [0.85, -1.2, s * 0.22], [-0.85, -1.2, s * 0.22]], [0, 0.6, s * 0.8], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      m.box(s * 0.85 - 0.01, -1.2, -0.2, s * 0.85 + 0.01, -1.02, 0.2);
    }
    m.box(-0.85, -1.03, -0.06, 0.85, -1.01, 0.06);
    m.mat(col('#fff1cf'), 0, { g: 1.7 }).box(-0.83, -1.19, -0.19, 0.83, -1.17, 0.19);
  },
  ugAmp(m) {
    m.mat(col('#18181b'), 0, { r: 0.8 }).box(-0.33, 0.02, -0.14, 0.33, 0.56, 0.14, 0.015);
    m.mat(col('#8f8a7c'), CELL.weave, { r: 1 }).box(-0.29, 0.05, 0.14, 0.29, 0.42, 0.146);
    m.mat(col('#b9bcbf'), 0, { r: 0.3, m: 1 }).box(-0.29, 0.44, 0.14, 0.29, 0.52, 0.146);
    m.mat(col('#141416'), 0, {});
    for (let i = 0; i < 7; i++) m.box(-0.25 + i * 0.075, 0.465, 0.146, -0.225 + i * 0.075, 0.495, 0.16);
    m.mat(col('#ff4530'), 0, { g: 1.6 }).box(0.25, 0.47, 0.146, 0.27, 0.49, 0.152);
    m.mat(col('#141416'), 0, {}).box(-0.12, 0.56, -0.02, 0.12, 0.585, 0.02);
  },
  ugSpeaker(m) {
    // big loudspeaker: tweeter horn above a cone
    m.ao = 0;
    m.mat(col('#141417'), 0, { r: 0.7 }).box(-0.22, 0, -0.2, 0.22, 0.68, 0.18, 0.015);
    m.mat(col('#26272b'), CELL.dots, { r: 1 }).box(-0.2, 0.03, 0.18, 0.2, 0.65, 0.188);
    m.mat(col('#c9ccd0'), 0, { r: 0.3, m: 1 }).box(-0.05, 0.05, 0.188, 0.05, 0.07, 0.192);
  },
  ugFan(m) {
    m.ao = 0;
    m.mat(col('#1f1d1e'), 0, { r: 0.6 }).tube(0, 0, 0.012, -0.3, 0, 6).turn(0, 0, [[0.03, -0.42], [0.1, -0.4], [0.11, -0.33], [0.04, -0.28]], 14);
    for (let i = 0; i < 5; i++) m.at(0, -0.37, 0, i * 1.2566).box(-0.07, 0, 0.12, 0.07, 0.008, 0.62, 0.003);
    m.at();
  },
});

// Coloured light on a floor: the same floor once more, a finger's breadth higher, tinted by the lamps [x, z, radius, colour] above it
function glow(kit, mat, [x0, z0, x1, z1], y, base, lamps) {
  if (!kit.build) return;
  const B = kit.buf(mat),
    o = B.p.length / 3,
    n = Math.round((x1 - x0) / 0.3),
    m = Math.round((z1 - z0) / 0.3),
    lit = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        z = z0 + ((z1 - z0) * j) / m,
        k = [...base];
      let on = 0;
      for (const [a, c, r, q] of lamps) {
        const t = Math.max(0, 1 - ((x - a) ** 2 + (z - c) ** 2) / (r * r)),
          f = t * t * (3 - 2 * t);
        on += t;
        for (let e = 0; e < 3; e++) k[e] += q[e] * f;
      }
      lit.push(on > 0);
      B.p.push(x, y, z);
      B.n.push(0, 1, 0);
      B.u.push(x, z);
      B.c.push(...k);
    }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        q = [a, a + 1, a + n + 1, a + n + 2];
      if (q.some((e) => lit[e])) B.i.push(o + q[0], o + q[2], o + q[3], o + q[0], o + q[3], o + q[1]);
    }
}
// Disc or ring on a wall; f is a frame on it, x to the right and h up
function round(kit, f, x, h, r0, r1, z, k, wob = 0) {
  if (!kit.build) return;
  const n = 40,
    q = (t, r) => {
      const [X, Z] = f.p(x + Math.cos(t) * r, z);
      return [X, f.y + h + Math.sin(t) * r, Z];
    },
    e = (i, r) => r * (1 + wob * (Math.sin(i * 1.7) + Math.sin(i * 0.9 + 1)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832,
      j = (i + 1) % n;
    kit.buf('plaster').quad(q(a, e(i, r0)), q(b, e(j, r0)), q(b, e(j, r1)), q(a, e(i, r1)), [f.s, 0, f.c], null, col(k));
  }
}

export const UG_ROOMS = {
  'The Underground'(kit, Q, { F }) {
    const { y, ct } = F,
      [x0, z0, x1, z1] = ROOM,
      [W, N, E, S] = [x0 + 0.056, z0 + 0.056, x1 - 0.056, z1 - 0.056],
      S0 = UG.stage,
      up = (x, h, z, d) => {
        const f = Q.at(x, z, d);
        f.y = y + h;
        return f;
      },
      stool = (x, z, d, k = RED) => {
        const f = Q.at(x, z, d);
        f.add('ugStool', { k });
        if (!kit.build) kit.sit(f, 'stool', {});
      };
    if (kit.build) {
      // black above, with a lid that keeps the sun out
      kit.buf('plaster').poly([[x0 - 0.5, z0 - 0.5], [x1 + 0.05, z0 - 0.5], [x1 + 0.05, z1 + 0.5], [x0 - 0.5, z1 + 0.5]], y + ct + 0.2, false, [1, 1, 1], 1);
      kit.buf('plaster').poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y + ct - 0.01, false, [0.03, 0.03, 0.04], 1);
      const mid = up((x0 + x1) / 2, 0, (z0 + z1) / 2, 'S'),
        [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
      for (let x = -w + 0.7; x < w; x += 1.42) mid.box(x - 0.06, ct - 0.26, -d, x + 0.06, ct - 0.01, d, SOOT);
      for (const z of [-279, -270.6]) mid.box(-w, ct - 0.42, z - mid.z - 0.13, w, ct - 0.01, z - mid.z + 0.13, SOOT);
      for (const [z, r, k] of [[-281.9, 0.11, '#2a2a2f'], [-272.3, 0.09, '#232327'], [-272.05, 0.05, '#3a3a40'], [-266, 0.07, '#26262b']]) mid.box(-w, ct - 0.4, z - mid.z - r / 2, w, ct - 0.4 + r, z - mid.z + r / 2, k);
      // walls black above two metres
      const band = (x, z, q, a) => up(x, 0, z, q).box(-a, 2.12, 0, a, ct, 0.012, SOOT).box(-a, 2.08, 0, a, 2.13, 0.02, '#120f10');
      band((x0 + x1) / 2, N, 'S', w - 0.06);
      band((x0 + x1) / 2, S, 'N', w - 0.06);
      band(W, (z0 + z1) / 2, 'E', d - 0.06);
      for (const [a, b] of [[z0 + 0.06, DOOR - 0.62], [DOOR + 0.62, z1 - 0.06]]) band(E, (a + b) / 2, 'W', (b - a) / 2);
      up(E, 0, DOOR, 'W').box(-0.62, 2.2, 0, 0.62, ct, 0.012, SOOT);
    }
    for (const [x, z] of [[66.5, -279], [66.5, -270.6], [75.6, -279], [75.6, -270.6]]) {
      const f = Q.at(x, z);
      f.box(-0.25, 0, -0.25, 0.25, ct, 0.25, '#cfc8ba').box(-0.265, 0, -0.265, 0.265, 0.13, 0.265, BLACK).block(0.25, 0.25, 3);
    }

    // --- the stage: black edges, the shopfront, neon, mirror ball
    if (kit.build) {
      const e = up(0, 0, 0, 'S'); // plain world axes
      e.x = e.z = 0;
      e.box(DECK[2] - 0.01, 0, DECK[1], DECK[2] + 0.012, 0.33, DECK[3], '#24504b').box(DECK[2] - 0.03, 0.325, DECK[1], DECK[2] + 0.02, 0.365, DECK[3], '#0c0c0e');
      e.box(RISER[2] - 0.01, 0.36, RISER[1], RISER[2] + 0.012, 0.6, RISER[3], '#24504b').box(RISER[2] - 0.03, 0.595, RISER[1], RISER[2] + 0.02, 0.625, RISER[3], '#0c0c0e');
      for (const s of [DECK[1], DECK[3]]) e.box(RISER[0], 0, s - 0.012, DECK[2], 0.33, s + 0.012, '#1f4642');
      for (const s of [DECK[1], DECK[3]]) e.box(RISER[0], 0.36, s - 0.012, RISER[2], 0.61, s + 0.012, '#1f4642');
    }
    {
      const f = Q.at(60.45, S0.z, 'E'),
        t = 1.92; // from the upper step to the top of the front
      f.box(-3.3, 0, -0.1, 3.3, 0.82, 0.05, OXIDE, 'woodbar').box(-3.3, t - 0.38, -0.1, 3.3, t, 0.08, OXIDE, 'woodbar').box(-3.36, t, -0.12, 3.36, t + 0.05, 0.12, '#431410', 'woodbar');
      for (const x of [-3.2, -1.15, 1.15, 3.2]) f.box(x - 0.1, 0, -0.1, x + 0.1, t - 0.3, 0.07, '#5a1b14', 'woodcube');
      f.box(-3.1, 0.82, -0.06, 3.1, 0.87, 0.14, '#3a1210', 'woodbar');
      // behind the openings: a lit pegboard with cables and tools
      f.box(-3.2, 0.5, -0.78, 3.2, t + 0.1, -0.74, '#d9cdb4');
      for (let i = 0; i < 16; i++) f.box(-2.9 + i * 0.37, 1.0 + ((i * 5) % 4) * 0.12, -0.74, -2.84 + i * 0.37 + (i % 3) * 0.05, 1.22 + ((i * 3) % 5) * 0.06, -0.7, [BLACK, '#7a2a22', '#33485c', '#8d9094'][i % 4]);
      f.box(-2.6, t - 0.16, -0.6, 2.6, t - 0.12, -0.5, [1.5, 1.35, 1.0], 'glowcube');
      f.block(3.3, 0.12, 2);
      // the name in tubes of light over the middle opening
      for (const h of [t - 0.35, t - 0.045]) f.box(-1.05, h, 0.08, 1.05, h + 0.016, 0.095, CYAN, 'glowcube');
      if (kit.build) kit.signs.push({ p: f.p(0, 0.085), y: f.y + t - 0.19, n: [1, 0], w: 2, h: 0.3, text: 'The Underground', fg: '#d9feff', font: 'italic 700 1px "Brush Script MT","Snell Roundhand",cursive', res: 420 });
      up(63.4, ct - 0.55, S0.z, 'E').add('ugBall', { s: 1.25 });
    }
    {
      const f = Q.at(UG.drums.x, UG.drums.z, 'E');
      f.add('ugDrums').box(-0.95, 0.002, -0.85, 0.95, 0.012, 0.55, '#4a2424').block(0.62, 0.42, 1.1, 0, -0.05);
      for (const [z, d, a] of [[-277.85, 'E', -0.35], [-271.75, 'E', 0.35]]) {
        Q.at(64.1, z, d, a).add('ugAmp', { s: 1.1 }).block(0.35, 0.16, 0.6);
        Q.at(64.95, z, d, a).add('ugAmp', { s: 0.85 }).block(0.28, 0.14, 0.5);
      }
      for (const { x, z } of UG.mics) Q.at(x, z, 'E').add('ugMic').block(0.1, 0.1, 1.4);
      // monitors on the floor of the stage, tipped back
      for (const z of [-275.75, -273.85]) {
        const g = Q.at(66.02, z, 'W');
        g.box(-0.24, 0, -0.14, 0.24, 0.1, 0.16, BLACK).beam([0, 0.08, 0.1], [0, 0.3, -0.1], 0.48, 0.12, BLACK).beam([0, 0.12, 0.17], [0, 0.32, -0.02], 0.42, 0.01, '#3a3b40');
      }
      // cables
      const w = Q.at(0, 0);
      w.x = w.z = 0;
      w.y = y + 0.36;
      for (const [z, q] of [[-276.7, -277.6], [-274.8, -276.4], [-272.9, -272.1]]) w.beam([65.55, 0.01, z], [64.8, 0.01, (z + q) / 2 + 0.2], 0.012, 0.008, '#0b0b0c').beam([64.8, 0.01, (z + q) / 2 + 0.2], [63.4, 0.01, q], 0.012, 0.008, '#0b0b0c');
      // loudspeakers under the ceiling, bass boxes on the floor
      for (const s of [-1, 1]) {
        up(66.9, ct - 1.02, S0.z + s * 3.85, 'E', 0).at(0, 0, 0, s * 0.35).add('ugSpeaker');
        up(66.9, ct - 0.34, S0.z + s * 3.85, 'E').box(-0.02, 0, -0.1, 0.02, 0.33, -0.06, '#55585c');
        const g = Q.at(65.7, S0.z + s * 4.5, 'E');
        g.box(-0.3, 0, -0.34, 0.3, 0.62, 0.34, BLACK).box(-0.27, 0.03, 0.34, 0.27, 0.59, 0.348, '#2b2c30').block(0.3, 0.34, 0.6);
      }
    }
    // LED strip round the stage and lamps along it
    {
      const g = up(0, ct - 0.46, 0, 'S'),
        P = [[60, -279.25], [67.1, -279.25], [67.1, -270.35], [60, -270.35]];
      g.x = g.z = 0;
      for (let i = 0; i < 3; i++) {
        const [a, b] = [P[i], P[i + 1]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.round(l / 0.16);
        g.beam([a[0], 0.02, a[1]], [b[0], 0.02, b[1]], 0.05, 0.03, '#2b2b30');
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n,
            [X, Z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          g.box(X - 0.03, -0.012, Z - 0.03, X + 0.03, 0.006, Z + 0.03, [1.1, 1.55, 1.7], 'glowcube');
        }
      }
      [[-278.4, [0.9, 0.06, 0.6]], [-277, [0.08, 0.2, 1.0]], [-275.5, [0.03, 0.75, 0.6]], [-274.1, [0.9, 0.06, 0.6]], [-272.6, [0.95, 0.4, 0.04]], [-271.2, [0.08, 0.2, 1.0]]].forEach(([z, k]) => {
        g.box(67.05, -0.1, z - 0.01, 67.15, 0, z + 0.01, '#3a3a40');
        g.beam([67.1, -0.08, z], [66.92, -0.26, z], 0.16, 0.16, BLACK, 'pipe').beam([66.92, -0.26, z], [66.905, -0.275, z], 0.11, 0.11, k, 'glowcube');
      });
    }
    // coloured light on the carpet and on the dance floor
    const [PINK, BLUE, SEA, AMBER, WHITE] = [[1.7, 0.1, 1.4], [0.15, 0.5, 2.2], [0.05, 1.5, 1.4], [2, 0.8, 0.1], [2.2, 1.9, 1.4]];
    glow(kit, 'greencarpet', DECK, y + 0.365, TEAL, [[64.6, -277.2, 1.9, PINK], [65, -275.4, 1.8, SEA], [64.4, -273.6, 1.8, BLUE], [65, -271.9, 1.6, PINK]]);
    glow(kit, 'greencarpet', [60.6, RISER[1], RISER[2], RISER[3]], y + 0.625, TEAL, [[61.9, -274.8, 1.9, SEA], [61.6, -277.6, 1.5, BLUE], [61.6, -272, 1.5, PINK]]);
    const dance = (q) => q.map((v) => v * 2.1),
      T0 = UG.table;
    glow(kit, 'darkvct', [66.35, z0 + 0.1, x1 - 0.1, z1 - 0.1], y + 0.005, FLOOR, [
      [68.4, -277.2, 2.3, dance(PINK)], [70.2, -275.2, 2.4, dance(BLUE)], [68.6, -273.4, 2.2, dance(SEA)], [70.8, -272.2, 2.2, dance(PINK)], [71.4, -277.4, 2.0, dance(AMBER)],
      [T0.x, T0.z, 2.6, WHITE], [80.4, -267.6, 2.4, WHITE], [72.6, -280, 3.2, [0.9, 0.7, 0.45]], [81.6, -280.7, 2.4, [1.2, 0.8, 0.45]],
    ]);
    glow(kit, 'darkvct', [63, z1 - 5.3, 66.35, z1 - 0.1], y + 0.005, FLOOR, [[65.6, T0.z, 2.6, WHITE]]);
    for (let i = 0; i < 70; i++) {
      // sparks of the mirror ball
      const a = kit.rnd() * 6.283,
        r = 2.6 + kit.rnd() * 3.6,
        X = 66.9 + Math.abs(Math.cos(a)) * r,
        Z = S0.z + Math.sin(a) * r * 0.75;
      if (Math.abs(Z - S0.z) < 3.9) up(X, 0, Z, 'S').at(0, 0, 0, a).box(-0.035, 0.007, -0.025, 0.035, 0.0085, 0.025, [[0.75, 0.85, 1.0], [0.7, 0.3, 0.8], [0.3, 0.75, 0.85]][i % 3], 'glowcube');
    }

    // --- the bar along the north wall
    {
      const [a, b] = [67.8, 77.4],
        f = Q.at((a + b) / 2, -281, 'S'),
        w = (b - a) / 2;
      // old barn boards, as in the first bar here
      const wood = ['#6d5846', '#7f6a55', '#5a4638', '#8a7763', '#64503f'];
      f.box(-w + 0.03, 0.1, -0.3, w - 0.03, 1.04, 0.28, '#3a2c24').box(-w + 0.06, 0, -0.27, w - 0.06, 0.1, 0.24, BLACK);
      for (let i = 0, x = -w; x < w - 0.05; i++) {
        const l = Math.min(w - x, 0.14 + ((i * 7) % 5) * 0.022);
        f.box(x + 0.003, 0.1, 0.28, x + l - 0.003, 1.03 - ((i * 3) % 4) * 0.006, 0.296 + (i % 3) * 0.005, wood[(i * 3) % 5], 'woodcube');
        x += l;
      }
      f.box(-w - 0.06, 1.04, -0.36, w + 0.06, 1.1, 0.42, '#d5cdbd', 'marblecube').block(w, 0.36, 1.1);
      f.beam([-w, 0.2, 0.42], [w, 0.2, 0.42], 0.045, 0.045, '#b58a3c', 'steelcube');
      for (let i = 0; i < 7; i++) stool(a + 1 + i * 1.28, -280.15, 'N', i % 2 ? '#1f1f23' : RED);
      // taps
      const t = f.at(0.9, 1.1, -0.1);
      t.box(-0.42, 0, -0.06, 0.42, 0.02, 0.2, '#8c9094', 'steelcube').box(-0.05, 0, -0.05, 0.05, 0.3, 0.05, STEEL, 'pipe').box(-0.4, 0.28, -0.06, 0.4, 0.38, 0.06, STEEL, 'steelcube');
      ['#a51f22', '#1f3f8a', '#d9a520', '#e9e6dc', '#2f6b3d'].forEach((k, i) => t.box(-0.34 + i * 0.17 - 0.012, 0.2, 0.06, -0.34 + i * 0.17 + 0.012, 0.3, 0.09, STEEL, 'steelcube').box(-0.34 + i * 0.17 - 0.024, 0.38, -0.016, -0.34 + i * 0.17 + 0.024, 0.62, 0.016, k));
      f.add('monitor', { x: 3.6, y: 1.1, z: -0.12, a: Math.PI, s: 0.62 }).add('cups', { x: -0.6, y: 1.1, z: 0.05 }).add('cups', { x: 2.2, y: 1.1, z: 0.1, a: 1 });
      for (let i = 0; i < 9; i++) f.box(-3.9 + (i % 5) * 0.1, 1.1, -0.2 + ((i / 5) | 0) * 0.1, -3.83 + (i % 5) * 0.1, 1.24, -0.13 + ((i / 5) | 0) * 0.1, '#e9eef0', 'pipe');
      for (const x of [-3.6, -1.6, 0.4, 2.4, 4.2]) up(f.x + x, ct - 0.1, -280.95, 'S').add('ugLamp', { s: [1, 0.86, 1] });
      // behind it: coolers with soda, shelves with glasses, a screen, what there is
      const g = up(f.x, 0, N + 0.01, 'S');
      g.box(-w, 0.08, 0, w, 0.88, 0.56, '#2a2b2f').box(-w, 0.88, 0, w, 0.93, 0.6, '#8c9094', 'steelcube').box(-w, 0, 0, w, 0.08, 0.5, BLACK).block(w, 0.3, 1, 0, 0.3);
      for (const [i, x] of [-3.7, -2.4, 2.6].entries()) {
        g.box(x - 0.6, 0.12, 0.56, x + 0.6, 0.86, 0.565, '#0e1013').box(x - 0.55, 0.8, 0.566, x + 0.55, 0.82, 0.575, [1.2, 1.5, 1.7], 'glowcube').box(x - 0.01, 0.12, 0.565, x + 0.01, 0.86, 0.585, STEEL, 'steelcube');
        for (let r = 0; r < 2; r++) for (let q = 0; q < 10; q++) g.box(x - 0.54 + q * 0.112, 0.16 + r * 0.33, 0.565, x - 0.47 + q * 0.112, 0.34 + r * 0.33, 0.578, ['#c8372d', '#2f7d4b', '#e8b62c', '#d8dde0', '#2d5aa8', '#e2762b'][(q + i * 2 + r) % 6]);
      }
      for (const h of [1.38, 1.78]) {
        g.box(-4.5, h, 0, -1.7, h + 0.03, 0.26, '#6d5846', 'woodbar').box(-4.45, h - 0.012, 0.22, -1.75, h, 0.25, [0.5, 0.1, 0.8], 'glowcube');
        for (let q = 0; q < 17; q++) g.box(-4.4 + q * 0.16, h + 0.03, 0.08, -4.33 + q * 0.16, h + 0.17 + (q % 3) * 0.02, 0.15, h < 1.5 ? '#dfe8ea' : ['#e9e4d8', '#c8372d', '#33485c', '#e0ad2b'][q % 4], 'pipe');
      }
      g.box(-0.72, 1.2, 0, 0.72, 2.05, 0.05, BLACK).box(-0.68, 1.24, 0.05, 0.68, 2.01, 0.053, [0.12, 0.22, 0.42], 'glowcube');
      g.add('microwave', { x: 3.9, y: 0.93, z: 0.3 });
      if (kit.build) {
        const s = (x, h, W0, H0, text, o) => kit.signs.push({ p: [f.x + x, N + (o.z || 0.02)], y: y + h, n: [0, 1], w: W0, h: H0, text, ...o });
        s(0, 1.64, 1.3, 0.62, 'KARAOKE\nsign up at the bar', { z: 0.075, fg: '#ffe27a', font: '800 1px sans-serif' });
        s(2.9, 1.6, 2, 0.85, 'Soda   free\nPopcorn   free\nPool balls: ask here', { bg: '#15181a', fg: '#e8f0ea', font: '600 1px "Chalkboard","Comic Sans MS",cursive' });
      }
      // string of small lights over the bar, hung in bows
      const e = up(0, 0, 0, 'S');
      e.x = e.z = 0;
      for (let i = 0; i < 84; i++) {
        const u = i / 84,
          v = (u * 7) % 1,
          X = a - 0.6 + u * (b - a + 1.6),
          h = ct - 0.36 - Math.sin(v * Math.PI) * 0.2,
          k = [[0.08, 0.25, 1.0], [0.8, 0.85, 0.95], [0.05, 0.8, 0.7]][i % 3];
        e.box(X - 0.014, h, -279.46, X + 0.014, h + 0.03, -279.43, k, 'glowcube');
      }
      for (const [x, r] of [[69.5, 0.13], [71.3, 0.17], [73.8, 0.14], [76.2, 0.17]]) up(x, ct - 0.5 - r, -279.6, 'S').box(-r, -r * 0.5, -r, r, r * 0.5, r, '#17171c', 'pipe').box(-0.004, r * 0.5, -0.004, 0.004, 0.5 + r - 0.26, 0.004, BLACK);
    }

    // --- popcorn machine on a red cart, next to the bar
    {
      const f = Q.at(79.5, -282.8, 'S');
      f.box(-0.34, 0.12, -0.26, 0.34, 0.82, 0.26, RED).box(-0.36, 0.82, -0.28, 0.36, 0.87, 0.28, STEEL, 'steelcube').block(0.36, 0.28, 1.8);
      for (const s of [-0.26, 0.26]) f.beam([s - 0.03, 0.12, 0.27], [s + 0.03, 0.12, 0.27], 0.24, 0.24, BLACK, 'pipe');
      for (const x of [-0.31, 0.31]) for (const z of [-0.23, 0.23]) f.box(x - 0.015, 0.87, z - 0.015, x + 0.015, 1.5, z + 0.015, STEEL, 'steelcube');
      f.box(-0.35, 1.5, -0.27, 0.35, 1.72, 0.27, RED).box(-0.38, 1.72, -0.3, 0.38, 1.76, 0.3, '#e8b62c').box(-0.26, 1.47, -0.18, 0.26, 1.5, 0.18, [1.9, 1.6, 1.0], 'glowcube').box(-0.31, 0.87, -0.25, 0.31, 1.5, -0.235, '#d9dcde', 'steelcube');
      f.box(-0.1, 1.24, -0.1, 0.1, 1.4, 0.1, STEEL, 'pipe').box(-0.01, 1.4, -0.01, 0.01, 1.5, 0.01, STEEL);
      for (let i = 0; i < 90; i++) {
        const X = (kit.rnd() - 0.5) * 0.56,
          Z = (kit.rnd() - 0.5) * 0.4,
          h = 0.87 + Math.max(0, 0.24 - Math.hypot(X, Z) * 0.6) * (0.4 + kit.rnd() * 0.6),
          q = 0.018 + kit.rnd() * 0.014;
        f.at(X, h, Z, kit.rnd() * 3).box(-q, 0, -q, q, q * 1.6, q, i % 4 ? '#f7edcf' : '#f0cf78');
      }
      if (kit.build) {
        pane(kit, f.p(-0.31, 0.24), f.p(0.31, 0.24), y + 0.87, y + 1.5);
        for (const s of [-0.32, 0.32]) pane(kit, f.p(s, -0.23), f.p(s, 0.23), y + 0.87, y + 1.5);
        kit.signs.push({ p: f.p(0, 0.275), y: y + 1.61, n: [0, 1], w: 0.62, h: 0.15, text: 'POPCORN', fg: '#ffe27a', font: '800 1px Georgia,serif' });
      }
    }

    // --- red booths under the painted sign, in the north-east corner
    {
      const bench = (z, d) => {
        const f = Q.at(E - 0.98, z, d);
        f.box(-0.86, 0, -0.2, 0.86, 0.3, 0.26, BLACK).box(-0.87, 0.3, -0.22, 0.87, 0.47, 0.3, RED).box(-0.87, 0.47, -0.24, 0.87, 1.18, -0.1, RED).block(0.87, 0.24, 1.1, 0, 0.02);
        if (!kit.build) kit.sit(f, 'loveseat', {});
      };
      for (const z of [-281.95, -279.55]) {
        bench(z - 0.86, 'S');
        bench(z + 0.86, 'N');
        const f = Q.at(E - 0.8, z, 'W');
        f.box(-0.36, 0.73, -0.8, 0.36, 0.775, 0.72, '#3d4046', 'marblecube').box(-0.05, 0, -0.35, 0.05, 0.73, -0.25, BLACK).box(-0.05, 0, 0.25, 0.05, 0.73, 0.35, BLACK).block(0.36, 0.76, 0.78);
        f.add('cups', { y: 0.776, x: 0.1, z: 0.1 });
        up(E - 0.85, ct - 0.1, z, 'W').add('ugLamp');
      }
      if (kit.build) {
        // painted bricks with light joints
        const f = up(E, 0, -280.75, 'W'),
          K = ['#8a2f22', '#9c3a28', '#7a261c', '#a8462f', '#8f3324'];
        f.box(-2.55, 0.1, 0, 2.55, 2.08, 0.008, '#d9cfb8');
        for (let j = 0; j < 11; j++)
          for (let i = -1; i < 12; i++) {
            const a = Math.max(-2.54, -2.55 + i * 0.44 + (j % 2) * 0.22 + 0.012),
              b = Math.min(2.54, -2.55 + (i + 1) * 0.44 + (j % 2) * 0.22 - 0.012);
            if (b - a > 0.03) f.box(a, 0.112 + j * 0.179, 0.006, b, 0.267 + j * 0.179, 0.014, K[(i * 3 + j * 7 + 15) % 5]);
          }
        // black cloud, ring of a wet glass, and the letters
        const g = f.at(1.2, 0, 0);
        round(kit, g, 0, 1.46, 0, 0.86, 0.017, '#1c1b1d', 0.035);
        round(kit, g, 0, 1.46, 0.66, 0.71, 0.021, '#cfcabd', 0.012);
        const C = '#3fc6cd',
          b = (a, h, c, i) => g.box(a, h, 0.02, c, i, 0.028, C);
        b(-0.5, 1.42, -0.36, 1.92);
        b(-0.5, 1.32, -0.02, 1.44);
        b(-0.16, 1.42, -0.02, 1.92);
        b(-0.2, 0.88, -0.07, 1.36);
        b(-0.2, 1.3, 0.24, 1.42);
        b(-0.2, 0.86, 0.24, 0.98);
        b(0.12, 0.92, 0.24, 1.17);
        b(0.02, 1.08, 0.24, 1.17);
        for (const [x, h, W0, H0, text, fg] of [[0.2, 1.62, 0.4, 0.2, 'NDER', C], [0.42, 1.36, 0.36, 0.19, 'ROUND', C], [-0.42, 1.98, 0.24, 0.1, 'the', '#cfcabd']]) kit.signs.push({ p: g.p(x, 0.03), y: y + h, n: [-1, 0], w: W0, h: H0, text, fg, font: '800 1px sans-serif' });
      }
    }

    // --- high tables with stools between the door and the dance floor
    for (const [i, [x, z]] of [[77.7, -277.6], [74.4, -276.6], [77.6, -272.9], [74.2, -273], [80.6, -273.2]].entries()) {
      Q.at(x, z).add('ugHigh').block(0.3, 0.3, 1.1);
      for (let q = 0; q < 3; q++) {
        const a = i * 1.3 + q * 2.094,
          f = Q.at(x + Math.sin(a) * 0.66, z + Math.cos(a) * 0.66, a + Math.PI);
        f.add('ugStool', { k: '#232327' });
        if (!kit.build) kit.sit(f, 'stool', {});
      }
      if (i % 2) Q.at(x, z).box(0.05, 1.066, 0.02, 0.12, 1.18, 0.09, '#c8372d', 'pipe').box(-0.2, 1.066, -0.16, -0.05, 1.13, -0.01, '#f4eedd');
    }

    // --- games along the south wall. The balls and cues of the first table are not part of this model (UG.table)
    {
      const T = UG.table,
        f = Q.at(T.x, T.z, 'S', T.turn - Math.PI / 2);
      f.add('ugTable', { k: TONE.espresso }).block(1.4, 0.77, 0.83);
      up(T.x, ct - 0.02, T.z, 'S').add('ugPoolLamp');
      Q.at(65.6, T.z).add('pool', { k: TONE.walnut }).block(1.27, 0.71, 0.86);
      up(65.6, ct - 0.02, T.z, 'S').add('ugPoolLamp', { s: [0.9, 1, 1] });
      const p = Q.at(80.4, -267.6, 'E');
      p.add('pingpong').block(1.37, 0.76, 0.76);
      p.at(0.9, 0.76, 0.3, 0.6).box(-0.075, 0, -0.08, 0.075, 0.012, 0.08, '#b8352c', 'pipe').box(-0.013, 0, 0.07, 0.013, 0.018, 0.17, TONE.oak);
      p.at(-1.0, 0.76, -0.25, 2.4).box(-0.075, 0, -0.08, 0.075, 0.012, 0.08, '#1d2026', 'pipe').box(-0.013, 0, 0.07, 0.013, 0.018, 0.17, TONE.oak);
      p.box(0.5, 0.762, 0.05, 0.54, 0.8, 0.09, '#fdfdf6', 'pipe');
      up(80.4, ct - 0.02, -267.6, 'E').add('ugPoolLamp', { s: [1, 0.72, 1] });
      // rack on the wall by the second table, and a board for the names
      const r = up(63.2, 0, S, 'N');
      r.box(-0.45, 0.35, 0, 0.45, 0.43, 0.1, '#3d2a22', 'woodcube').box(-0.45, 1.4, 0, 0.45, 1.47, 0.08, '#3d2a22', 'woodcube');
      for (let i = 0; i < 5; i++) r.box(-0.33 + i * 0.165 - 0.011, 0.43, 0.04, -0.33 + i * 0.165 + 0.011, 1.85, 0.062, i % 2 ? '#d9b27a' : '#8a5a34', 'pipe');
    }

    // --- pictures and notices
    for (const [x, z, d, i, h] of [[67.6, S, 'N', 2, 1], [69.2, S, 'N', 9, 1], [77.4, S, 'N', 12, 1], [W, -281.4, 'E', 5, 1], [W, -268.4, 'E', 7, 1], [W, -266.6, 'E', 14, 1], [E, -272.4, 'W', 10, 1], [E, -270.4, 'W', 4, 1]]) up(x, 0, z, d).add('poster', { y: 1.0, z: 0.012, s: [0.62 * h, 0.9 * h, 1], cell: poster(i) });
    if (kit.build) {
      const s = (p, h, n, w, H0, text, o = {}) => kit.signs.push({ p, y: y + h, n, w, h: H0, text, font: '800 1px sans-serif', ...o });
      s([72.6, S - 0.03], 1.55, [0, -1], 2.2, 0.8, 'COVERS\nlive bands, every month', { bg: '#1b1b1f', fg: '#ffd23e' });
      s([80.4, S - 0.03], 1.5, [0, -1], 1.5, 0.9, 'THIS WEEK\nTrivia\nOpen mic\nKaraoke', { bg: '#23303a', fg: '#f3efe2' });
      s([62.6, N + 0.03], 1.7, [0, 1], 0.5, 0.12, 'Restrooms', { bg: '#1b1b1f', fg: '#fff' });
      s([64.6, N + 0.03], 1.7, [0, 1], 0.5, 0.12, 'Staff only', { bg: '#1b1b1f', fg: '#fff' });
    }
    up(E - 0.02, 0, DOOR, 'W').add('exit', { y: 2.24 });
    Q.at(E - 0.02, DOOR + 1.0, 'W').add('extinguisher', { y: 0.75 });
    Q.at(E - 1, DOOR).box(-0.8, 0, -0.55, 0.8, 0.012, 0.55, '#26272b');
    // fans and a projector between the joists
    for (const [x, z] of [[70.6, -276.6], [78.6, -275.2]]) up(x, ct - 0.02, z, 'S').add('ugFan');
    up(71.4, ct - 0.55, -273.4, 'W').box(-0.2, 0, -0.16, 0.2, 0.14, 0.16, '#d9dadb').box(0.05, 0.04, 0.16, 0.13, 0.11, 0.18, [0.4, 0.7, 1.6], 'glowcube').box(-0.02, 0.14, -0.02, 0.02, 0.54, 0.02, BLACK);
    // strips of light where the wall turns black
    for (const [x, z, d, a, k] of [[72.5, S - 0.03, 'N', 10.4, [0.8, 0.06, 0.65]], [E - 0.03, -269.8, 'W', 5, [0.08, 0.2, 0.95]], [W + 0.03, -267.6, 'E', 2.9, [0.04, 0.65, 0.7]], [W + 0.03, -281.2, 'E', 2, [0.04, 0.65, 0.7]]]) up(x, 0, z, d).box(-a, 2.14, 0, a, 2.155, 0.012, k, 'glowcube');
  },
};
