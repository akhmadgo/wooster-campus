// The rooms of Taylor Hall. The physics rooms follow photographs of the department (physics.wooster.edu/facilities/taylor-hall):
// black bench tops on oak, blue stools, the lecture hall with Saturn on a black wall, the reading room behind glass, the optical table.
// Which room stands where is explained in taylor-plan.js; computer lab, classrooms and offices are typical, not copied.
import { TONE, col } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { addModels } from './furniture.js';
import { DIR } from './library-plans.js';
import { pane, rail } from './library.js';
import { SPIRAL } from './taylor-plan.js';

const WHITE = '#f3f1ea',
  BLACK = '#1b1b1e',
  BLUE = '#2f86b5',
  OAK = '#c98f4e',
  STEEL = '#a9adb0',
  W1 = [1, 1, 1],
  dark = col('#17181a'),
  grey = col('#8f9498'),
  pale = col('#d9d8d0'),
  navy = col('#333c55');

export const TAYLOR_LOOK = {
  wall: '#ece6d2',
  base: '#33302c',
  trim: TONE.oak,
  frame: '#8a6238',
  floor: 'terrazzo',
  floorK: [1.06, 1.02, 0.93],
  lamp: 'lightTroffer',
  ceil: 'grid',
  seats: [['#8a4a22', CELL.leather], ['#35516e', CELL.weave], ['#8c3b2c', CELL.weave]],
  table: TONE.oak,
  loungePanel: null,
};

// A flat ellipse ring on the wall, for Saturn
const ring = (m, x, y, rx, ry, w, a, z, from = 0, to = 1) =>
  m.cloth(
    40,
    1,
    (u, v) => {
      const t = (from + (to - from) * u) * 6.2832,
        k = 1 - w * v,
        X = Math.cos(t) * rx * k,
        Y = Math.sin(t) * ry * k;
      return [x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a), z];
    },
    true,
  );
addModels({
  // Bench of 1.8 x 0.76 m: black top, oak frame with a row of drawers
  labBench(m) {
    m.mat(dark, 0, { r: 0.35 }).box(-0.92, 0.87, -0.39, 0.92, 0.91, 0.39, 0.008);
    m.mat(W1, CELL.wood, { t: 1, r: 0.5 }).box(-0.86, 0.7, -0.34, 0.86, 0.87, 0.34);
    for (const x of [-0.82, 0.82]) for (const z of [-0.3, 0.3]) m.box(x - 0.045, 0, z - 0.045, x + 0.045, 0.7, z + 0.045);
    m.box(-0.8, 0.14, -0.33, 0.8, 0.2, -0.28);
    m.mat(grey, 0, { r: 0.3, m: 1 });
    for (const x of [-0.42, 0.42]) m.box(x - 0.06, 0.78, 0.34, x + 0.06, 0.795, 0.365);
  },
  // Oscilloscope with a trace on the screen
  scope(m) {
    m.mat(pale, 0, { r: 0.5 }).box(-0.19, 0.01, -0.13, 0.19, 0.2, 0.13, 0.012);
    m.mat(col('#0d1f1a'), 0, { r: 0.2, g: 0.25 }).box(-0.165, 0.045, 0.128, 0.03, 0.175, 0.134);
    m.mat(col('#7dff9a'), 0, { g: 1.5 });
    for (let i = 0; i < 16; i++) m.bar([-0.155 + i * 0.011, 0.11 + Math.sin(i * 0.8) * 0.045, 0.136], [-0.144 + i * 0.011, 0.11 + Math.sin((i + 1) * 0.8) * 0.045, 0.136], 0.004);
    m.mat(dark, 0, { r: 0.5 });
    for (let i = 0; i < 9; i++) m.box(0.055 + (i % 3) * 0.042, 0.05 + ((i / 3) | 0) * 0.045, 0.13, 0.08 + (i % 3) * 0.042, 0.075 + ((i / 3) | 0) * 0.045, 0.148);
  },
  // Power supply: black box, red figures
  supply(m) {
    m.mat(col('#2f6f72'), 0, { r: 0.5 }).box(-0.15, 0, -0.13, 0.15, 0.14, 0.13, 0.01);
    m.mat(col('#ff4a2a'), 0, { g: 1.4 }).box(-0.11, 0.08, 0.131, -0.02, 0.115, 0.134);
    m.mat(dark, 0, {}).box(0.03, 0.03, 0.13, 0.07, 0.07, 0.15).box(0.09, 0.03, 0.13, 0.13, 0.07, 0.15);
  },
  // Optical table, 2.4 x 1.2 m: a laser, posts with lenses and mirrors, the beam between them
  opticalTable(m) {
    m.mat(col('#23262a'), 0, { r: 0.35, m: 1 }).box(-1.2, 0.72, -0.6, 1.2, 0.92, 0.6, 0.01);
    m.mat(pale, 0, { r: 0.4 });
    for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) m.box(x - 0.08, 0, z - 0.08, x + 0.08, 0.72, z + 0.08, 0.01);
    m.mat(grey, 0, { r: 0.5 });
    for (let i = 0; i < 23; i++) for (let j = 0; j < 11; j++) m.at(-1.1 + i * 0.1, 0.9205, -0.5 + j * 0.1).box(-0.006, 0, -0.006, 0.006, 0.001, 0.006);
    m.at().mat(pale, 0, { r: 0.4 }).box(-1.12, 0.97, -0.36, -0.62, 1.09, -0.22, 0.01);
    const P = [[-0.62, -0.29], [0.95, -0.29], [0.95, 0.05], [-0.3, 0.05], [-0.3, 0.36], [0.7, 0.36]];
    m.mat(col('#ff2418'), 0, { g: 1.8 });
    for (let i = 0; i < 5; i++) m.bar([P[i][0], 1.03, P[i][1]], [P[i + 1][0], 1.03, P[i + 1][1]], 0.006);
    const post = (x, z, a) => {
      m.at(x, 0.92, z, a).mat(dark, 0, { r: 0.4 }).box(-0.035, 0, -0.035, 0.035, 0.02, 0.035).box(-0.008, 0, -0.008, 0.008, 0.07, 0.008);
      m.box(-0.035, 0.07, -0.01, 0.035, 0.15, 0.01, 0.004).mat(col('#b9dbe8'), 0, { r: 0.1 }).box(-0.024, 0.082, 0.01, 0.024, 0.138, 0.013);
      m.at();
    };
    P.slice(1).forEach(([x, z], i) => post(x, z, 0.8 + i));
    for (const [x, z] of [[-0.25, -0.29], [0.3, -0.29], [0.62, 0.05], [0.12, 0.05], [0.2, 0.36]]) post(x, z, 1.57);
  },
  // Open steel shelves full of instruments
  rack(m) {
    m.mat(col('#c3c6c8'), 0, { r: 0.3, m: 1 });
    for (const x of [-0.58, 0.58]) for (const z of [-0.2, 0.2]) m.box(x - 0.012, 0, z - 0.012, x + 0.012, 1.85, z + 0.012);
    for (let i = 0; i < 5; i++) m.box(-0.6, 0.12 + i * 0.42, -0.22, 0.6, 0.145 + i * 0.42, 0.22);
    const K = ['#d9d8d0', '#4f7f86', '#2b2d31', '#b8b2a0', '#9aa0a4'].map(col);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const x = -0.38 + j * 0.38,
          h = 0.14 + ((i * 7 + j * 5) % 4) * 0.05,
          y = 0.145 + i * 0.42;
        m.mat(K[(i * 3 + j * 2) % 5], 0, { r: 0.6 }).box(x - 0.15, y, -0.16, x + 0.15, y + h, 0.17, 0.008);
        m.mat(dark, 0, {}).box(x - 0.1, y + 0.03, 0.17, x + 0.02, y + h - 0.03, 0.175);
      }
  },
  // Van de Graaff generator, 0.8 m high
  vandegraaff(m) {
    m.mat(col('#a33a2a'), 0, { r: 0.5 }).box(-0.15, 0, -0.15, 0.15, 0.12, 0.15, 0.01);
    m.mat(col('#d7dfe0'), 0, { r: 0.15 }).tube(0, 0, 0.045, 0.12, 0.56, 12);
    const P = Array.from({ length: 23 }, (_, i) => [Math.max(0.004, Math.sin((i / 22) * Math.PI) * 0.16), 0.68 - Math.cos((i / 22) * Math.PI) * 0.16]);
    m.mat(col('#cfd3d6'), 0, { r: 0.12, m: 1 }).turn(0, 0, P, 20);
  },
  // Refracting telescope on a tripod
  telescope(m) {
    m.mat(col('#8a5a34'), CELL.wood, { r: 0.5 });
    for (let i = 0; i < 3; i++) m.bar([Math.cos(i * 2.094) * 0.5, 0, Math.sin(i * 2.094) * 0.5], [0, 1.15, 0], 0.045);
    m.at(0, 1.25, 0, 0, 1.05).mat(col('#eceae2'), 0, { r: 0.35 }).tube(0, 0, 0.065, -0.75, 0.75, 16);
    m.mat(dark, 0, {}).tube(0, 0, 0.078, 0.6, 0.82, 16).tube(0, 0, 0.028, -0.95, -0.75, 10);
    m.at();
  },
  // The college's refractor of 1876 on its black pier, in a frame of oak; the wall is at z = 0
  cooke(m) {
    const brass = col('#c08a35'),
      oak = col('#b9783a'),
      A = [Math.PI / 2, 1.1]; // points up to the right
    m.mat(oak, CELL.wood, { r: 0.5 });
    m.box(-1.32, 1.18, 0, -1.24, 2.72, 0.46, 0.01).box(1.24, 1.18, 0, 1.32, 2.72, 0.46, 0.01).box(-1.32, 2.64, 0, 1.32, 2.72, 0.46, 0.01);
    m.box(-1.12, 1.34, 0, -0.72, 1.38, 0.2).box(0.62, 1.38, 0, 1.12, 1.42, 0.2);
    m.mat(dark, 0, { r: 0.4 }).box(-0.24, 0, 0, 0.24, 0.05, 0.34, 0.01).box(-0.08, 0.05, 0.02, 0.08, 1.05, 0.2, 0.01).box(-0.15, 0.88, 0.02, 0.15, 1.08, 0.26, 0.01).box(-0.27, 1.08, 0, 0.27, 1.12, 0.36);
    // mount and clock drive
    m.box(-0.1, 1.12, 0.1, 0.1, 1.42, 0.3, 0.02).bar([-0.28, 1.5, 0.2], [0.12, 1.72, 0.2], 0.1).bar([-0.02, 1.86, 0.2], [0.24, 1.36, 0.2], 0.075).box(0.16, 1.28, 0.12, 0.32, 1.38, 0.28, 0.02);
    m.at(-0.92, 1.38, 0.1, Math.PI / 2, Math.PI / 2).tube(0, -0.1, 0.09, -0.14, 0.14, 14);
    // tube, eyepiece and finder
    m.at(0, 1.98, 0.22, ...A).mat(brass, 0, { r: 0.22, m: 1 }).tube(0, 0, 0.068, -0.72, 0.8, 20).tube(0, 0, 0.042, -0.95, -0.72, 14).tube(0, -0.13, 0.02, -0.72, -0.18, 10);
    m.mat(dark, 0, { r: 0.4 }).tube(0, 0, 0.09, 0.8, 0.93, 20).tube(0, 0, 0.026, -1.03, -0.95, 10).tube(0, 0, 0.076, -0.62, -0.56, 16).tube(0, 0, 0.076, 0.02, 0.08, 16).tube(0, 0, 0.076, 0.6, 0.65, 16);
    m.at();
  },
  // Round armchair, back towards -z
  tubChair(m) {
    const R = (r, u) => {
        const t = (u - 0.5) * 4.3;
        return [Math.sin(t) * r, -Math.cos(t) * r];
      },
      side = (r) => (u, v) => {
        const [x, z] = R(r, u);
        return [x, 0.1 + v * 0.62, z];
      };
    m.mat(navy, CELL.weave, { r: 1 }).cloth(20, 2, side(0.42), true).cloth(20, 2, side(0.31), true);
    m.cloth(20, 1, (u, v) => { const [x, z] = R(0.42 - v * 0.11, u); return [x, 0.72, z]; }, true);
    for (const u of [0, 1]) {
      const p = R(0.31, u), q = R(0.42, u);
      m.cloth(1, 1, (i, v) => [p[0] + (q[0] - p[0]) * i, 0.1 + v * 0.62, p[1] + (q[1] - p[1]) * i], true);
    }
    m.tube(0, 0, 0.32, 0.1, 0.42, 22);
    m.mat(dark, 0, {}).tube(0, 0, 0.37, 0, 0.1, 22);
  },
  tubTable(m) {
    m.mat(navy, CELL.weave, { r: 1 }).box(-0.25, 0.1, -0.22, 0.25, 0.44, 0.22, 0.02);
    m.mat(col('#d9a868'), CELL.wood, { r: 0.4 }).box(-0.27, 0.44, -0.24, 0.27, 0.48, 0.24, 0.01);
    m.mat(dark, 0, {}).box(-0.24, 0, -0.21, 0.24, 0.1, 0.21);
  },
  puff(m) {
    m.mat(navy, CELL.weave, { r: 1 }).turn(0, 0, [[0.29, 0.08], [0.3, 0.38], [0.26, 0.42], [0.002, 0.43]], 22);
    m.mat(dark, 0, {}).tube(0, 0, 0.27, 0, 0.08, 20);
  },
  // Drill press on a bench, 0.9 m high
  drill(m) {
    m.mat(col('#3f6a55'), 0, { r: 0.5 }).box(-0.14, 0, -0.2, 0.14, 0.04, 0.2, 0.01).box(-0.12, 0.62, -0.2, 0.12, 0.86, 0.22, 0.03);
    m.mat(grey, 0, { r: 0.3, m: 1 }).tube(0, -0.13, 0.03, 0, 0.7, 10).tube(0, 0.12, 0.018, 0.42, 0.62, 8).box(-0.12, 0.26, -0.05, 0.12, 0.29, 0.2);
    m.bar([0.12, 0.72, 0.1], [0.3, 0.62, 0.16], 0.014);
  },
  // Empty boards, 1 x 1 m, to write on
  slate(m) {
    m.mat(col('#25292a'), CELL.leather, { r: 0.85 }).box(-0.5, 0, 0, 0.5, 1, 0.02);
    m.mat(col('#b98a4f'), CELL.wood, {}).box(-0.5, -0.03, 0, 0.5, 0, 0.09).box(-0.5, 1, 0, 0.5, 1.03, 0.03);
  },
  dryboard(m) {
    m.mat(col('#fbfbf9'), 0, { r: 0.25 }).box(-0.5, 0, 0, 0.5, 1, 0.02);
    m.mat(grey, 0, { r: 0.3, m: 1 }).box(-0.5, -0.025, 0, 0.5, 0, 0.07).box(-0.5, 1, 0, 0.5, 1.02, 0.028);
  },
  // The wall painting in the lecture hall: 1 unit = 1 m
  saturn(m) {
    m.ao = 0;
    m.mat(col('#c9a466'), 0, { r: 0.9 });
    ring(m, 0, 0, 1.25, 0.34, 0.22, 0.3, 0.006, 0, 0.5);
    m.mat(col('#8f7347'), 0, { r: 0.9 });
    ring(m, 0, 0, 0.93, 0.25, 0.2, 0.3, 0.006, 0, 0.5);
    for (const [y0, y1, k] of [[-0.62, -0.3, '#9a7440'], [-0.3, -0.12, '#c49a58'], [-0.12, 0.1, '#e0bd80'], [0.1, 0.26, '#cfa565'], [0.26, 0.62, '#b08a50']])
      m.mat(col(k), 0, { r: 0.9 }).cloth(18, 10, (u, v) => {
        const y = y0 + (y1 - y0) * v,
          r = Math.sqrt(Math.max(0, 0.3844 - y * y));
        return [(u * 2 - 1) * r * Math.cos(0.3) - y * Math.sin(0.3), (u * 2 - 1) * r * Math.sin(0.3) + y * Math.cos(0.3), 0.01];
      }, true);
    m.mat(col('#d9b577'), 0, { r: 0.9 });
    ring(m, 0, 0, 1.25, 0.34, 0.22, 0.3, 0.016, 0.5, 1);
    m.mat(col('#8f7347'), 0, { r: 0.9 });
    ring(m, 0, 0, 0.93, 0.25, 0.2, 0.3, 0.016, 0.5, 1);
    m.mat(col('#f4f1e4'), 0, { g: 0.9 });
    for (let i = 0; i < 60; i++) {
      const x = ((i * 0.618) % 1) * 7.6 - 3.8,
        y = ((i * 0.377 + 0.13) % 1) * 2.6 - 1.4,
        s = 0.006 + (i % 4) * 0.003;
      if (Math.hypot(x / 1.4, y / 0.75) > 1) m.box(x - s, y - s, 0.003, x + s, y + s, 0.005);
    }
  },
});

// The spiral staircase of the atrium: dark open treads round a post, a cream band along the outside, thin cream bars
function spiral(kit, s, F) {
  const H = F.b.h,
    y = F.y,
    [cx, cz] = s.c,
    n = Math.round(H / 0.182),
    m = 54,
    cream = '#e6dabd',
    P = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r],
    beam = (a0, h0, a1, h1, r, w, h, k) => {
      const p = P(a0, r),
        q = P(a1, r);
      kit.beam([p[0], y + h0, p[1]], [q[0], y + h1, q[1]], w, h, k);
    };
  kit.keep = true;
  kit.frame(cx, y, cz).box(-0.055, 0, -0.055, 0.055, H + 1.05, 0.055, cream).box(-0.055, 0, -0.055, 0.055, H + 1.05, 0.055, cream);
  for (let i = 0; i < n; i++) {
    const a = s.a0 + (s.turn * (i + 0.5)) / n,
      h = ((i + 1) / n) * H,
      f = kit.frame(cx, y, cz, -a),
      half = (s.turn / n) * 0.5;
    // two pieces, so that the tread widens outwards
    f.box(0.05, h - 0.045, -half * 0.62 - 0.03, 0.6, h, half * 0.62 + 0.03, '#4a4038').box(0.55, h - 0.045, -half * 1.02 - 0.02, s.r - 0.01, h, half * 1.02 + 0.02, '#4a4038');
  }
  for (let i = 0; i < m; i++) {
    const a0 = s.a0 + (s.turn * i) / m,
      a1 = s.a0 + (s.turn * (i + 1)) / m,
      h0 = (H * i) / m,
      h1 = (H * (i + 1)) / m,
      R = s.r + 0.02;
    beam(a0, h0 - 0.02, a1, h1 - 0.02, R, 0.035, 0.27, cream);
    beam(a0, h0 + 0.98, a1, h1 + 0.98, R, 0.045, 0.06, cream);
    const p = P(a0, R);
    kit.beam([p[0], y + h0 + 0.1, p[1]], [p[0], y + h0 + 0.96, p[1]], 0.014, 0.014, cream);
    // nobody falls off the side or walks in under the low turns; the foot is open
    if (a0 - s.a0 > 0.85) kit.solid(p, P(a1, R), y + Math.max(0, h0 - 1.7), y + h1 + 1.05);
  }
  kit.keep = false;
  const under = s.a0 + (s.turn * 1.75) / H;
  kit.solid(P(under, 0.08), P(under, s.r), y, y + 1.4);
  kit.frame(cx, y, cz).block(0.055, 0.055, H + 1);
}

// What is written on the boards
const NOTES = {
  calculus: '∫ₐᵇ f′(x) dx = f(b) − f(a)\n∫ x eˣ dx = x eˣ − eˣ + C\nHW: §7.1  # 3, 9, 17, 22',
  proof: 'Claim: √2 is irrational.\nSuppose √2 = p/q,  gcd(p, q) = 1\n⇒ p² = 2q²  ⇒ p even  ⇒ q even  ⇒⇐',
  linear: 'A v = λ v\ndet(A − λI) = 0\nλ² − 5λ + 6 = 0   ⇒   λ = 2, 3',
  euler: 'e^(iπ) + 1 = 0\nΣ 1/n² = π²/6',
  stats: 'x̄ ± z · s/√n\nH₀: μ = 0     p = 0.03\nP(A|B) = P(B|A) P(A) / P(B)',
  algo: 'T(n) = 2 T(n/2) + O(n)\n⇒  T(n) = O(n log n)\nmerge sort:  split, sort, merge',
  code: 'def fib(n):\n    a, b = 0, 1\n    for _ in range(n): a, b = b, a + b\n    return a',
  graph: 'BFS:  queue     O(V + E)\nDFS:  stack\nDijkstra:  O((V + E) log V)',
  forces: 'ΣF = m a\nx(t) = x₀ + v₀t + ½at²\nE = ½mv² + mgh',
  maxwell: '∇·E = ρ/ε₀        ∇·B = 0\n∇×E = −∂B/∂t\n∇×B = μ₀J + μ₀ε₀ ∂E/∂t',
  quantum: 'iħ ∂ψ/∂t = Ĥψ\nΔx Δp ≥ ħ/2\nλ′ − λ = (h/mc)(1 − cos θ)',
  waves: 'y = A sin(kx − ωt)\nv = fλ\nn₁ sin θ₁ = n₂ sin θ₂',
  circuit: 'V = I R\nZ = R + i(ωL − 1/ωC)\nf₀ = 1 / 2π√(LC)',
  help: 'Math help tonight  7 – 9\nThm: every tree has n − 1 edges\nπ ≈ 3.14159 26535 89793',
};
// Board on a wall that faces d; its middle is at (x, z)
function board(kit, Q, x, z, d, w, note, { chalk = 1, y = 0.95, h = 1.2 } = {}) {
  Q.at(x, z, d).add(chalk ? 'slate' : 'dryboard', { y, s: [w, h, 1] });
  if (kit.build && note)
    kit.signs.push({
      p: [x + DIR[d][0] * 0.03, z + DIR[d][1] * 0.03],
      y: Q.y + y + h / 2,
      n: DIR[d],
      w: Math.min(w - 0.2, 2.6),
      h: h - 0.2,
      text: NOTES[note],
      fg: chalk ? '#e9ece6' : kit.pick(['#1d3f8a', '#1c1c20', '#8a1f24']),
      font: '1px "Bradley Hand","Segoe Print","Comic Sans MS",cursive',
      res: 170,
    });
}
// Is this place clear of the doors of the room?
const free = (r, x, z, m = 1.35) =>
  r.doors.every((o) => {
    const [dx, dz] = DIR[o.side],
      p = dx ? [dx > 0 ? r.at[2] : r.at[0], o.u] : [o.u, dz > 0 ? r.at[3] : r.at[1]];
    return Math.hypot(x - p[0], z - p[1]) > m;
  });
const picture = (Q, x, z, d, i, w = 0.8, h = 1.05) => Q.hang(x, z, d, 'frame', { y: 1.2, s: [w, h, 1], cell: poster(i), k: BLACK });

// Lab bench with stools on one side and things on it. f faces the people.
function bench(kit, f, { stools = 2, load = [], both = 0 } = {}) {
  f.add('labBench', { k: OAK }).block(0.92, 0.39, 0.92);
  for (const s of both ? [1, -1] : [1]) for (let i = 0; i < stools; i++) f.at((i - (stools - 1) / 2) * 0.85, 0, s * 0.62, s > 0 ? Math.PI : 0).add('stool', { k: BLUE, s: [1, 0.86, 1] });
  load.forEach((n, i) => n && f.add(n, { x: (i - (load.length - 1) / 2) * (1.6 / load.length), y: 0.91, z: -0.08 }));
}
// Rows of seats towards a front wall. f stands on that wall and looks into the room.
function rows(kit, r, f, { from, to, wide, pitch = 1.05, step = 0.66, aisle = 0.55, chair = BLACK }) {
  const n = Math.floor((wide / 2 - aisle) / step);
  for (let v = from; v <= to; v += pitch)
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const u = s * (aisle + (i + 0.5) * step),
          [x, z] = f.p(u, v);
        if (free(r, x, z)) f.at(u, 0, v, Math.PI + (kit.rnd() - 0.5) * 0.12).add('tabletDesk', { k: chair }).block(0.26, 0.26, 0.8);
      }
}
// The same with tables for two
function tables(kit, r, f, { from, to, wide, pitch = 1.5, aisle = 0.55, ck = BLUE }) {
  const n = Math.max(1, Math.floor((wide / 2 - aisle) / 1.6));
  for (let v = from; v <= to; v += pitch)
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const u = s * (aisle + (i + 0.5) * 1.6),
          [x, z] = f.p(u, v);
        if (!free(r, x, z, 1.7)) continue;
        const g = f.at(u, 0, v);
        g.add('tableWhite', { k: '#d9c7a3', s: [1, 1, 0.75] }).block(0.75, 0.3, 0.8);
        for (const q of [-0.38, 0.38]) g.at(q, 0, 0.6, Math.PI + (kit.rnd() - 0.5) * 0.3).add('chairShell', { k: ck });
        if (kit.rnd() < 0.3) g.add(kit.pick(['laptop', 'bookstack']), { x: kit.rnd() < 0.5 ? -0.35 : 0.35, y: 0.75, a: 0 });
      }
}
const lectern = (f, u, v) => f.at(u, 0, v).add('lectern', { k: TONE.oak }).block(0.32, 0.24, 1.1);
// Screens over the board, projectors on the ceiling
function project(f, F, us, v = 3.6, w = 2.2) {
  for (const u of us) {
    f.add('screen', { x: u, y: F.ct - 1.75, z: 0.08, s: [w, 1.5, 1] });
    if (F.ct > 2.6) f.at(u, 0, v, Math.PI).add('projector', { y: F.ct });
  }
}

function office(kit, Q, o, i) {
  const { a, c, e, g, W, D, F, r } = o,
    door = r.doors[0],
    north = door.side === 'S', // the desk is at the far end
    far = north ? c : g,
    d = north ? 'S' : 'N',
    s = door.u < o.X ? 1 : -1, // side away from the door
    wall = s > 0 ? e : a,
    q = s > 0 ? 'W' : 'E',
    v = (t) => far + (north ? t : -t);
  const f = Q.at(wall - s * 1.1, v(1.5), d);
  f.add('desk', { k: TONE.oak }).block(0.56, 0.3, 0.8).add('monitor', { y: 0.756, x: 0.15, z: -0.05, a: Math.PI }).add('clutter', { y: 0.756, x: -0.32 });
  f.at(0, 0, -0.65).add('chairSwivel', { k: BLACK });
  if (D > 4.4) f.at(0.1, 0, 0.95, Math.PI).add('chairWood', { k: TONE.honey });
  for (let j = 0; j < (W > 4 ? 3 : 2); j++) Q.shelf(wall - s * 0.18, v(2.9 + j * 1.02), q, { w: 1, h: 2, k: TONE.oak });
  board(kit, Q, s > 0 ? a : e, v(2.6), s > 0 ? 'E' : 'W', 1.7, ['linear', 'algo', 'proof', 'quantum', 'stats', 'euler', 'graph'][i % 7], { chalk: i % 2 });
  if (W > 4 && D > 5) {
    Q.round(s > 0 ? a + 1.15 : e - 1.15, v(4.2), { k: TONE.oak, ck: TONE.honey, chair: 'chairWood', n: 2 });
    picture(Q, s > 0 ? a : e, v(5), s > 0 ? 'E' : 'W', i * 5 + 2, 0.7, 0.9);
  }
  if (F.k === 2 || i % 3 === 0) Q.plant(s > 0 ? a + 0.4 : e - 0.4, v(0.5), 1);
}
const group = (kit, Q, x, z, d = 'S', o = {}) => Q.table(x, z, d, { w: 1.8, depth: 1.1, n: 2, k: WHITE, ck: BLUE, chair: 'chairShell', load: 0.45, ...o });

const ROOM = {
  // --- lower level
  '009'(kit, Q, { a, c, e, g, X, Z, F }) {
    board(kit, Q, a, Z - 1.4, 'E', 2.6, 'waves');
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) if (i || s < 0) bench(kit, Q.at(X + s * 1.2 - 0.2, c + 2 + i * 1.75, 'S'), { load: [['scope', 'supply'], ['monitor'], ['supply', 'scope']][i] });
    Q.at(e - 0.3, g - 1.4, 'W').add('rack').block(0.6, 0.24, 1.8);
    Q.at(e - 0.3, g - 2.8, 'W').add('rack').block(0.6, 0.24, 1.8);
  },
  '010'(kit, Q, { a, c, e, X, Z, F, r }) {
    const f = Q.at(e, Z, 'W');
    board(kit, Q, e, Z, 'W', 4, 'calculus');
    project(f, F, [1.9], 3.4, 1.8);
    lectern(f, -2.4, 0.8);
    rows(kit, r, f, { from: 2.2, to: 5, wide: 6 });
  },
  'Electronics lab'(kit, Q, { a, c, e, g, X, Z }) {
    // benches along the walls, as in the photograph, and an island
    for (let i = 0; i < 4; i++) bench(kit, Q.at(a + 1.3 + i * 1.86, g - 0.42, 'N'), { stools: 1, load: ['scope', i % 2 ? 'monitor' : 'laptop', 'supply'] });
    for (let i = 0; i < 2; i++) bench(kit, Q.at(a + 0.42, c + 1.4 + i * 1.86, 'E'), { stools: 1, load: ['supply', 'scope', 'supply'] });
    for (const s of [-0.93, 0.93]) bench(kit, Q.at(X + s, Z - 0.6, 'S'), { both: 1, stools: 2, load: ['scope', 'supply', 'monitor'] });
    board(kit, Q, e, Z, 'W', 3, 'circuit', { chalk: 0 });
    Q.shelf(X - 2.4, c + 0.2, 'S', { w: 1.6, h: 2 });
  },
  'Junior I.S. lab'(kit, Q, { a, c, e, g, X, Z, r }) {
    for (let i = 0; i < 5; i++) bench(kit, Q.at(a + 1.4 + i * 1.86, g - 0.42, 'N'), { stools: 1, load: [['monitor', 'scope'], ['supply', 'monitor'], ['vandegraaff', 'laptop']][i % 3] });
    for (const x of [X - 4, X - 1.2, X + 2.6]) bench(kit, Q.at(x, Z - 0.4, 'S'), { both: 1, load: ['laptop', 'scope'] });
    board(kit, Q, a, Z, 'E', 3, 'quantum');
    for (let i = 0; i < 3; i++) Q.shelf(X - 5 + i * 1.3, c + 0.2, 'S', { w: 1.2, h: 2.1 });
    board(kit, Q, e, Z + 0.8, 'W', 2.4, 'maxwell', { chalk: 0 });
  },
  'Machine shop'(kit, Q, { a, c, e, g, X, Z }) {
    // work benches with a drill press and vices, cabinets of small parts
    const work = (x, z, d, k) => {
      const f = Q.at(x, z, d);
      f.box(-1.2, 0.84, -0.4, 1.2, 0.92, 0.4, '#a87443', 'woodcube').box(-1.12, 0, -0.32, -1, 0.84, 0.32, '#5c666c').box(1, 0, -0.32, 1.12, 0.84, 0.32, '#5c666c').box(-1.1, 0.24, -0.3, 1.1, 0.28, 0.3, '#5c666c').block(1.2, 0.4, 0.95);
      if (k) f.add('drill', { x: -0.8, y: 0.92 });
      f.box(0.6, 0.92, 0.1, 0.8, 1.08, 0.42, '#3a4248').box(0.66, 0.99, 0.42, 0.74, 1.03, 0.6, STEEL, 'steelcube').add('clutter', { y: 0.92, x: 0.1 });
    };
    for (const [i, z] of [Z - 1.6, Z + 1.1, Z + 3.6].entries()) work(e - 0.45, z, 'W', i !== 1);
    for (const s of [-1.6, 1.2]) work(X + s, g - 0.45, 'N', s > 0);
    work(X - 0.4, Z + 0.4, 'S', 1);
    for (let i = 0; i < 3; i++) {
      // drawers of screws
      const f = Q.at(X - 0.6 + i * 1.15, c + 0.25, 'S');
      f.box(-0.5, 0, -0.22, 0.5, 1.8, 0.2, ['#51606a', '#8c2f28', '#51606a'][i]).block(0.5, 0.24, 1.8);
      for (let j = 0; j < 40; j++) f.box(-0.46 + (j % 5) * 0.185, 0.1 + ((j / 5) | 0) * 0.21, 0.2, -0.3 + (j % 5) * 0.185, 0.26 + ((j / 5) | 0) * 0.21, 0.215, '#b9bdbf');
    }
    const p = Q.at(a, Z + 2, 'E'); // tools on a board
    p.box(-1.3, 0.95, 0, 1.3, 2.1, 0.03, '#b98f5e');
    for (let i = 0; i < 14; i++) p.box(-1.18 + i * 0.18, 1.15 + (i % 3) * 0.12, 0.03, -1.12 + i * 0.18, 1.7 + (i % 4) * 0.08, 0.06, i % 3 ? STEEL : '#8c2f28');
  },
  'Senior I.S. lab'(kit, Q, { a, c, e, g, X, Z }) {
    for (let i = 0; i < 3; i++) bench(kit, Q.at(a + 2.6 + i * 1.86, g - 0.42, 'N'), { stools: 1, load: [['monitor', 'supply'], ['scope', 'laptop'], ['monitor', 'scope']][i] });
    bench(kit, Q.at(X, Z - 0.7, 'S'), { both: 1, load: ['laptop', 'supply', 'scope'] });
    bench(kit, Q.at(X + 1.86, Z - 0.7, 'S'), { both: 1, load: ['scope', 'monitor'] });
    for (const s of [-2, -0.7]) Q.at(X + s, c + 0.3, 'S').add('rack').block(0.6, 0.24, 1.8);
    board(kit, Q, a, c + 2, 'E', 2.2, 'maxwell', { chalk: 0 });
  },
  'Liquid crystal lab'(kit, Q, { a, c, e, g, X, Z }) {
    for (let i = 0; i < 4; i++) bench(kit, Q.at(a + 0.5, c + 1.5 + i * 1.86, 'E'), { stools: i % 2, load: [['supply', 'scope'], ['monitor'], ['scope', 'supply'], ['laptop', 'scope']][i] });
    for (const z of [Z - 3.4, Z + 0.6]) for (const s of [-0.93, 0.93]) bench(kit, Q.at(X + 1.1, z + s, 'E'), { both: 1, stools: 1, load: ['supply', 'monitor', 'scope'] });
    for (let i = 0; i < 3; i++) Q.shelf(e - 0.2, c + 1.2 + i * 1.3, 'W', { w: 1.2, h: 2.1 });
    board(kit, Q, e, Z + 1.4, 'W', 2.6, 'waves', { chalk: 0 });
    Q.at(X - 1.4, g - 0.35, 'N').add('rack').block(0.6, 0.24, 1.8);
  },
  'Optics lab'(kit, Q, { a, c, e, g, X, Z }) {
    // the optical table in the middle, dim walls round it
    Q.at(X - 0.6, Z - 1.4, 'S').add('opticalTable', { s: [1.25, 1, 1.15] }).block(1.5, 0.7, 1.1);
    Q.at(X - 1.6, Z + 1.9, 'S').add('opticalTable').block(1.2, 0.6, 1.1);
    for (let i = 0; i < 3; i++) bench(kit, Q.at(a + 1.3 + i * 1.86, c + 0.42, 'S'), { stools: 1, load: ['monitor', 'supply', 'scope'] });
    Q.at(a + 0.3, Z - 0.6, 'E').add('rack').block(0.6, 0.24, 1.8);
    Q.at(a + 0.3, Z + 0.9, 'E').add('rack').block(0.6, 0.24, 1.8);
    board(kit, Q, e, Z - 1.6, 'W', 2.4, 'waves', { chalk: 0 });
    if (kit.build) kit.signs.push({ p: [e + 0.13, 76.4], y: Q.y + 2.05, n: [1, 0], w: 0.9, h: 0.24, text: 'LASER IN USE', bg: '#a3231c', fg: '#fff', font: '700 1px sans-serif' });
  },
  'Equipment store'(kit, Q, { a, c, e, g, X }) {
    for (let i = 0; i < 5; i++) for (const [z, d] of [[c + 0.3, 'S'], [g - 0.3, 'N']]) Q.at(a + 0.9 + i * 1.3, z, d).add(i % 3 === 2 ? 'mapcase' : 'rack').block(0.6, 0.24, 1.8);
  },
  'Research lab'(kit, Q, { a, c, e, g, X, Z }) {
    // microscopes and computers along the windows, instrument racks, a heavy table for the scanning probe microscope
    for (let i = 0; i < 6; i++) bench(kit, Q.at(a + 1.4 + i * 1.9, c + 0.42, 'S'), { stools: 0, load: i % 2 ? ['monitor', 'monitor'] : ['scope', 'monitor'] });
    for (let i = 0; i < 6; i++) Q.at(a + 1.4 + i * 1.9, c + 1.25, 'N').add('chairSwivel', { k: '#a8322c' });
    for (const x of [X - 5, X - 1.8, X + 1.6]) for (const s of [-0.65, 0.65]) Q.at(x + s, Z + 0.7, 'S').add('rack').block(0.6, 0.24, 1.8);
    const f = Q.at(X - 3.4, Z + 0.9, 'S');
    f.box(-0.5, 0, -0.4, 0.5, 0.75, 0.4, '#26282b').box(-0.55, 0.75, -0.45, 0.55, 0.84, 0.45, '#33363a', 'marblecube').box(-0.34, 0.84, -0.3, 0.34, 1.2, 0.3, '#d9dadb').box(-0.24, 0.9, 0.3, 0.24, 1.14, 0.31, '#23262a').block(0.55, 0.45, 1.2);
    board(kit, Q, X, g, 'N', 3, 'quantum', { chalk: 0 });
    bench(kit, Q.at(X + 4.4, Z + 0.6, 'S'), { both: 1, load: ['laptop', 'supply'] });
  },
  'Instrument room'(kit, Q, { a, c, e, g, X, F }) {
    const n = Math.floor((g - c - 1.6) / 1.3);
    for (let i = 0; i < n; i++) Q.at(a + 0.3, c + 0.8 + i * 1.3, 'E').add('rack').block(0.6, 0.24, 1.8);
    for (let i = 0; i < n; i++) Q.shelf(e - 0.2, c + 0.8 + i * 1.3, 'W', { w: 1.2, h: 2.1 });
  },
  // --- first floor
  101(kit, Q, { a, c, e, g, X, Z, F }) {
    const f = Q.at(a, Z - 0.3, 'E');
    board(kit, Q, a, Z - 0.3, 'E', 4.6, 'forces', { chalk: 0 });
    project(f, F, [2], 4, 2);
    bench(kit, f.at(-1.9, 0, 1.5, Math.PI), { stools: 1, load: ['vandegraaff', 'monitor'] });
    // six benches with two computers each
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) bench(kit, f.at(s * 1.75, 0, 3.9 + i * 2.5), { load: ['monitor', 'monitor'] });
    for (let i = 0; i < 6; i++) Q.at(X - 5.2 + i * 1.3, g - 0.16, 'N').add('upperCabinet', { k: OAK, y: 1.45 });
    for (const [i, x] of [X + 3.6, X + 4.8].entries()) picture(Q, x, g, 'N', i + 3);
  },
  102(kit, Q, { a, c, e, g, X, Z }) {
    const f = Q.at(e - 3.4, g - 1.1, 'N');
    f.add('desk', { k: TONE.oak }).block(0.56, 0.3, 0.8).add('monitor', { y: 0.756, a: Math.PI }).at(0, 0, -0.6).add('chairSwivel', { k: BLACK });
    for (let i = 0; i < 4; i++) bench(kit, Q.at(a + 4.2 + i * 1.86, c + 0.42, 'S'), { stools: 0, load: [['supply', 'scope', 'supply'], ['vandegraaff', 'supply']][i % 2] });
    for (let i = 0; i < 5; i++) Q.shelf(a + 1 + i * 1.3, g - 0.2, 'N', { w: 1.2, h: 2.2 });
    board(kit, Q, e - 2.6, c, 'S', 2, 'forces', { chalk: 0 });
  },
  103(kit, Q, { a, c, e, g, X, Z }) {
    // glass-fronted oak cabinets along the wall, benches with blue stools
    for (let i = 0; i < 5; i++) {
      const f = Q.at(X - 2.5 + i * 1.25, g - 0.24, 'N');
      f.box(-0.61, 0, -0.22, 0.61, 0.95, 0.2, '#8a4f22', 'woodcube').box(-0.61, 0.95, -0.22, 0.61, 2.5, -0.18, '#5f3516', 'woodcube').box(-0.64, 2.5, -0.24, 0.64, 2.62, 0.18, '#8a4f22', 'woodcube').block(0.61, 0.24, 2.5);
      for (const x of [-0.6, 0, 0.6]) f.box(x - 0.035, 0.95, 0.08, x + 0.035, 2.5, 0.13, '#8a4f22', 'woodcube');
      for (const y of [1.4, 1.9]) f.box(-0.58, y, -0.18, 0.58, y + 0.025, 0.08, '#8a4f22', 'woodcube');
      for (let j = 0; j < 6; j++) f.box(-0.5 + (j % 3) * 0.36, [0.96, 1.43][(j / 3) | 0], -0.12, -0.28 + (j % 3) * 0.36, [1.22, 1.72][(j / 3) | 0], 0.04, ['#2b2d31', '#b8b2a0', '#4f7f86', '#d9d8d0'][(i + j) % 4]);
    }
    for (const z of [Z - 1.9, Z + 0.2]) for (const s of [-1.15, 1.15]) bench(kit, Q.at(X + s + 0.6, z, 'S'), { both: 1, load: z < Z ? ['scope', 'supply'] : ['vandegraaff', 'scope'] });
    board(kit, Q, a, Z - 0.9, 'E', 2.6, 'quantum');
  },
  104(kit, Q, { a, c, e, g, X, Z, F, r }) {
    const f = Q.at(X, c, 'S');
    board(kit, Q, X + 0.5, c, 'S', 6, 'forces');
    project(f, F, [1.6], 4);
    bench(kit, f.at(-1.2, 0, 1.4, Math.PI), { stools: 0, load: ['laptop', '', 'vandegraaff'] });
    tables(kit, r, f, { from: 3.6, to: 8.6, wide: 8 });
  },
  110(kit, Q, { a, c, e, g, X, F, r }) {
    const f = Q.at(X, c, 'S');
    board(kit, Q, X, c, 'S', 6.4, 'maxwell');
    project(f, F, [1.8], 4);
    bench(kit, f.at(-1.4, 0, 1.4, Math.PI), { stools: 0, load: ['supply', '', 'laptop'] });
    rows(kit, r, f, { from: 3.4, to: 9, wide: 7.2 });
    picture(Q, e, 73, 'W', 4);
    picture(Q, e, 74.4, 'W', 9);
  },
  111(kit, Q, { a, c, e, g, X, F, r }) {
    // the lecture hall: seats rise towards the back, planets on a black wall
    const f = Q.at(X, g, 'N');
    Q.at(a, 75.2, 'E').box(-4.2, 0.02, 0, 4.2, F.ct - 0.02, 0.02, '#121317').at(0, 0, 0.02).add('saturn', { y: 2.35 });
    f.add('screen', { x: -2.4, y: F.ct - 2.35, z: 0.1, s: [2.8, 2.1, 1] }).at(-2.4, 0, 4.4, Math.PI).add('projector', { y: F.ct });
    f.add('tv', { x: -0.2, y: 2.35, z: 0.05, s: 0.8 });
    board(kit, Q, X + 0.2, g, 'N', 1.5, 'waves', { y: 0.95 });
    // demonstration table
    f.at(0.9, 0, 1.55, 0).box(-1.5, 0, -0.38, 1.5, 0.9, 0.38, '#7a4520', 'woodcube').box(-1.55, 0.9, -0.42, 1.55, 0.95, 0.42, '#23262a').block(1.55, 0.42, 0.95).add('vandegraaff', { x: 0.9, y: 0.95 }).add('laptop', { x: -0.8, y: 0.95, a: Math.PI });
    for (let i = 0; i < 5; i++) {
      const z = 76 - i * 1.2;
      for (const s of [-1, 1])
        for (let j = 0; j < 5; j++) {
          const u = s * (0.55 + (j + 0.5) * 0.66),
            q = Q.at(X + u, z - Math.abs(u) * 0.02, 'S', (kit.rnd() - 0.5) * 0.1);
          if (free(r, X + u, z, 1.5) && !(z < 72 && u > 2.6)) q.add('tabletDesk', { k: '#26272b' }).block(0.24, 0.24, 0.8);
        }
    }
  },
  109(kit, Q, { a, c, e, g, X, Z }) {
    Q.counter(a + 1.9, Z - 0.9, e, Z - 0.3, { front: TONE.oak, top: '#4d4a45' });
    const f = Q.at(X + 0.6, Z + 1.5, 'N');
    f.add('desk', { k: TONE.oak }).block(0.56, 0.3, 0.8).add('monitor', { y: 0.756, a: Math.PI }).at(0, 0, -0.65).add('chairSwivel', { k: BLACK });
    Q.copier(e - 0.5, g - 1.2, 'W');
    for (let i = 0; i < 3; i++) Q.shelf(a + 0.18, Z + 0.6 + i * 1.02, 'E', { h: 1.9 });
    // pigeonholes for the mail
    Q.at(e - 0.2, c + 1.2, 'W').box(-0.7, 0.8, -0.15, 0.7, 1.9, 0.12, TONE.oak, 'woodcube');
    for (let i = 0; i < 24; i++) Q.at(e - 0.2, c + 1.2, 'W').box(-0.66 + (i % 6) * 0.225, 0.84 + ((i / 6) | 0) * 0.265, 0.121, -0.47 + (i % 6) * 0.225, 1.06 + ((i / 6) | 0) * 0.265, 0.125, i % 3 ? '#3b2d20' : '#e9e6dc');
    Q.plant(a + 0.5, g - 0.5);
  },
  113(kit, Q, { a, c, e, g, X, Z }) {
    // table and brown leather chairs behind a wall of glass
    Q.table(X - 0.2, Z + 0.3, 'S', { w: 2.2, depth: 1.3, n: 2, ends: 1, k: '#d8d8da', ck: '#3c4a5c', chair: 'chairShell', load: 0.6 });
    for (const [x, z, d, t] of [[a + 0.7, g - 0.9, 'E', -0.6], [a + 0.7, Z - 0.8, 'E', 0], [e - 0.7, g - 0.9, 'W', 0.6], [e - 0.7, Z + 0.4, 'W', 0]]) Q.sofa(x, z, d, 'armchair', 0, t);
    board(kit, Q, a, c + 1.3, 'E', 1.8, 'quantum', { chalk: 0 });
    board(kit, Q, e, c + 1.6, 'W', 2, 'maxwell', { chalk: 0 });
    for (let i = 0; i < 4; i++) picture(Q, e, Z + 0.5 + i * 0.62, 'W', i + 5, 0.5, 0.6);
    for (let i = 0; i < 2; i++) Q.shelf(X - 0.6 + i * 1.05, g - 0.2, 'N', { h: 1.1, k: TONE.oak });
  },
  114(kit, Q, { a, c, e, g, X, Z, F }) {
    Q.table(X - 0.1, Z - 0.3, 'E', { w: 3.6, depth: 1.5, n: 4, ends: 1, k: '#7b7671', ck: BLACK, chair: 'chairSwivel', load: 0.4 });
    board(kit, Q, e, Z - 0.4, 'W', 3.2, 'waves', { chalk: 0 });
    Q.hang(X, c, 'S', 'tv', { y: 1.2, s: 0.9 });
    picture(Q, a, Z + 0.4, 'E', 12);
  },
  // --- second floor
  200(kit, Q, { a, c, e, g, X, F, r }) {
    const f = Q.at(X, g, 'N');
    board(kit, Q, X - 3, g, 'N', 4.4, 'linear');
    board(kit, Q, X + 2.4, g, 'N', 4.4, 'proof');
    project(f, F, [-3.6, 3.6], 4, 2.2);
    lectern(f, 0.2, 1.1);
    tables(kit, r, f, { from: 3, to: 7.6, wide: 13.6 });
  },
  205(kit, Q, { a, c, e, g, X, Z }) {
    Q.computers(a + 3, c + 0.5, 'S', 4, { w: 1.2 });
    Q.sofa(X + 1.4, c + 0.6, 'S', 'sofa', 1);
    Q.low(X + 1.4, c + 1.7);
    Q.hang(e - 2.4, c, 'S', 'tv', { y: 1.15, s: 1.2 });
    // a 3D printer and headsets
    const f = Q.at(a + 1.4, g - 0.5, 'N');
    f.add('tableWhite', { k: WHITE, s: [1.3, 1, 0.8] }).block(0.98, 0.34, 0.8).box(-0.7, 0.75, -0.2, -0.3, 1.25, 0.2, '#26282b').box(-0.64, 0.85, 0.2, -0.36, 1.16, 0.21, '#8fb7c4').box(-0.56, 0.9, 0.205, -0.44, 1, 0.22, '#d9662c').box(0.1, 0.75, -0.08, 0.32, 0.87, 0.1, BLACK).box(0.5, 0.75, -0.08, 0.72, 0.87, 0.1, WHITE);
  },
  '205A'(kit, Q, { a, c, e, g, X, Z, F }) {
    // four rows towards the screen, three machines on either side of the aisle; a wall of glass to the atrium
    const f = Q.at(X, c, 'S');
    f.add('screen', { x: -1.6, y: F.ct - 2.1, z: 0.08, s: [2.6, 1.6, 1] }).at(-1.6, 0, 4, Math.PI).add('projector', { y: F.ct });
    board(kit, Q, X - 1.9, c, 'S', 3, 'code', { chalk: 0 });
    Q.computers(X + 2.4, c + 1.7, 'N', 1, { w: 1.5 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) Q.computers(X + s * 1.95, c + 3.9 + i * 1.9, 'S', 2, { w: 1.2 });
    board(kit, Q, X + 1.6, g, 'N', 2.6, 'graph', { chalk: 0 });
  },
  Atrium(kit, Q, { a, c, F }) {
    // the telescope on the north wall, round blue armchairs before it, as in the photograph
    const f = Q.at(-310.5, c, 'S');
    f.add('cooke').block(0.2, 0.2, 1.2, 0, 0.15);
    if (kit.build) {
      pane(kit, f.p(-1.24, 0.42), f.p(1.24, 0.42), Q.y + 1.2, Q.y + 2.62);
      kit.signs.push({ p: f.p(1.62, 0.012), y: Q.y + 1.36, n: [0, 1], w: 0.34, h: 0.2, text: 'Cooke telescope\n1876', bg: '#efe6c4', fg: '#2a2622', font: '600 1px serif' });
    }
    const chair = (x, z, t) => Q.at(x, z, 'S', t).add('tubChair').block(0.36, 0.36, 0.72);
    for (const [x, s] of [[-312.35, 1], [-308.75, -1]]) {
      chair(x - 0.72, c + 0.78, 0.25);
      chair(x + 0.72, c + 0.78, -0.25);
      Q.at(x, c + 0.56, 'S').add('tubTable').block(0.26, 0.24, 0.5);
      Q.at(x + s * 0.25, c + 2.15).add('puff').block(0.27, 0.27, 0.42);
    }
    chair(-312.9, 73.6, 2.6);
    chair(-311.5, 73.75, -2.8);
    Q.at(-312.2, 73.95, 'N').add('tubTable').block(0.26, 0.24, 0.5);
    Q.plant(a + 0.45, 78.9, 1.5);
    spiral(kit, SPIRAL, F);
  },
  206(kit, Q, { a, c, e, g, X, F, r }) {
    const f = Q.at(X, g, 'N');
    board(kit, Q, X - 0.4, g, 'N', 6, 'stats');
    project(f, F, [-1.8], 3.6);
    lectern(f, 1.4, 0.9);
    rows(kit, r, f, { from: 2.2, to: 5.8, wide: 8 });
  },
  207(kit, Q, { a, c, e, g, X, F, r }) {
    const f = Q.at(X, c, 'S');
    board(kit, Q, X + 0.5, c, 'S', 6, 'calculus');
    project(f, F, [1.8], 4);
    lectern(f, -1.4, 0.9);
    rows(kit, r, f, { from: 2.6, to: 8.6, wide: 8 });
  },
  209(kit, Q, { a, c, e, g, X, F, r }) {
    // a long room with two projectors
    const f = Q.at(X, c, 'S');
    board(kit, Q, X - 2.8, c, 'S', 4.6, 'algo');
    board(kit, Q, X + 2.6, c, 'S', 4.6, 'graph');
    project(f, F, [-4, 4], 3.6);
    lectern(f, 0, 0.9);
    tables(kit, r, f, { from: 2.4, to: 5.6, wide: 17 });
  },
  210(kit, Q, { a, c, e, g, X, Z, F, r }) {
    const f = Q.at(a, Z - 1.1, 'E');
    board(kit, Q, a, Z - 1.1, 'E', 4, 'proof');
    project(f, F, [-1], 3.6, 2);
    for (const [x, z] of [[X - 0.9, Z - 1.4], [X - 0.9, Z + 1.7], [X + 2.2, Z + 1.7]]) group(kit, Q, x, z, 'S', { n: 2, ends: 1 });
    board(kit, Q, e, Z + 1.4, 'W', 2.4, 'euler', { chalk: 0 });
  },
  // --- third floor
  301(kit, Q, { a, c, e, g, X, Z }) {
    // tutors' tables between boards
    for (const [i, x] of [a + 2, a + 5.6, a + 9.2, a + 12.6].entries()) for (const z of [c + 2.2, c + 5.8]) if (i < 3 || z < Z) group(kit, Q, x, z, 'S', { load: 0.7 });
    board(kit, Q, X - 3.4, g, 'N', 4, 'help');
    board(kit, Q, X + 1.6, g, 'N', 4, 'calculus');
    board(kit, Q, a, Z, 'E', 4, 'linear', { chalk: 0 });
    for (let i = 0; i < 4; i++) Q.shelf(X - 5 + i * 1.05, c + 0.2, 'S', { h: 1.9 });
    if (kit.build) kit.signs.push({ p: [X + 2.6, c + 0.02], y: Q.y + 1.9, n: [0, 1], w: 2.6, h: 0.4, text: 'Math Center', fg: '#2a2622' });
    for (const [i, x] of [X + 1, X + 4.4, X + 5.6].entries()) picture(Q, x, c, 'S', i * 3 + 1, 0.7, 0.9);
  },
  'Student lounge'(kit, Q, { a, c, e, g, X, Z }) {
    Q.group(X - 1.4, c + 2.4, 'S', 0);
    Q.group(X - 1.4, Z + 1.6, 'S', 1);
    Q.at(X + 2, c + 3.2, 'E').add('foosball').block(0.75, 0.45, 0.9);
    for (const z of [Z + 0.6, Z + 2.8]) Q.round(e - 1.5, z, { k: TONE.oak, ck: BLUE });
    board(kit, Q, X - 1.4, c, 'S', 3, 'euler');
    Q.at(e - 0.4, c + 0.9, 'W').add('fridgeTall').block(0.36, 0.36, 1.8);
    for (const [i, z] of [Z - 2.6, Z - 1.6, Z - 0.6].entries()) picture(Q, e, z, 'W', i * 2 + 3, 0.7, 0.9);
    Q.shelf(a + 0.2, Z + 4, 'E', { w: 1.2, h: 1.9 });
    Q.shelf(a + 0.2, Z + 5.2, 'E', { w: 1.2, h: 1.9 });
    Q.plant(a + 0.5, c + 0.5);
  },
  'Senior study room'(kit, Q, { a, c, e, g }) {
    Q.carrelRow(e - 0.42, c + 0.4, e - 0.42, g - 0.3, 'W');
    Q.carrelRow(a + 0.4, c + 0.42, e - 2, c + 0.42, 'S');
    group(kit, Q, (a + e) / 2 - 0.6, g - 2.3);
    board(kit, Q, (a + e) / 2 + 0.4, g, 'N', 2.6, 'graph', { chalk: 0 });
  },
  302(kit, Q, { a, c, e, g, X, Z, r }) {
    // group tables, a television for each
    for (const [i, [x, z]] of [[X + 1.6, c + 2.4], [X - 1.6, Z + 0.6], [X + 1.6, Z + 0.6], [X - 1.6, g - 1.8], [X + 1.6, g - 1.8]].entries()) group(kit, Q, x, z, 'S', { n: 2, ends: 1, load: 0.6 });
    for (const z of [c + 2.2, Z + 0.6, g - 1.8]) Q.hang(e, z, 'W', 'tv', { y: 1.05, s: 1.1 });
    for (const z of [Z + 0.4, g - 1.8]) Q.hang(a, z, 'E', 'tv', { y: 1.05, s: 1.1 });
    board(kit, Q, X + 0.6, c, 'S', 4.4, 'stats', { chalk: 0 });
    board(kit, Q, X, g, 'N', 4.4, 'code', { chalk: 0 });
  },
  308(kit, Q, { a, c, e, g, X, Z }) {
    Q.table(X - 0.6, Z + 0.4, 'S', { w: 4.2, depth: 1.4, n: 5, ends: 1, k: TONE.oak, ck: BLACK, chair: 'chairSwivel', load: 0.4 });
    board(kit, Q, X - 0.6, g, 'N', 4.4, 'proof');
    Q.hang(a, Z + 0.4, 'E', 'tv', { y: 1.05, s: 1.1 });
    for (let i = 0; i < 3; i++) Q.shelf(a + 0.8 + i * 1.05, c + 0.2, 'S', { h: 1.8 });
  },
};
const restroom = (kit, Q, { a, c, e, g, X }, men) => {
  // one cubicle at the far end, a basin beside the door
  const z = men ? c : g,
    s = men ? 1 : -1;
  Q.at(X, z + s * 0.12, men ? 'S' : 'N').add('toilet').block(0.2, 0.34, 0.8, 0, 0.3);
  for (const u of [-0.5, 0.5]) {
    const f = Q.at(X + u, z + s * 0.75, 'E');
    f.add('stallPanel', { k: '#7d8a86', s: [1.4, 1, 1] });
    kit.solid(f.p(-0.7, 0), f.p(0.7, 0), f.y, f.y + 1.8);
  }
  const f = men ? Q.at(X, g, 'N') : Q.at(a, c + 1.6, 'E');
  f.add('vanity', { k: '#d8d4c8' }).add('mirror', { y: 1.15, s: [0.8, 0.9, 1] }).block(0.45, 0.28, 0.9, 0, 0.28);
};
export function taylorRoom(kit, Q, o) {
  const { r, F } = o;
  if (r.name === 'Faculty office') return office(kit, Q, o, (F.k * 5 + Math.round(-r.at[0])) % 11);
  if (/restroom/.test(r.name)) return restroom(kit, Q, o, r.name[0] === 'M');
  return (ROOM[r.num] || ROOM[r.name])?.(kit, Q, o);
}

// --- Hallways: notice boards, posters of student research, instruments in glass cases ----------------------------------------
const S0 = 83.44, // the south wall of the long hallway
  N0 = 79.66, // the north wall
  E0 = -302.51, // the east wall of the short one
  I0 = -305.54;
const show = (Q, x, z, d, models) => {
  const f = Q.at(x, z, d);
  f.box(-0.62, 0, -0.3, 0.62, 0.8, 0.3, TONE.oak, 'woodcube').box(-0.64, 0.8, -0.32, 0.64, 0.84, 0.32, BLACK).block(0.64, 0.32, 1.8);
  for (const s of [-1, 1]) for (const v of [-1, 1]) f.box(s * 0.62 - 0.012, 0.84, v * 0.3 - 0.012, s * 0.62 + 0.012, 1.78, v * 0.3 + 0.012, STEEL, 'steelcube');
  f.box(-0.64, 1.76, -0.32, 0.64, 1.8, 0.32, TONE.oak, 'woodcube');
  pane(f.kit, f.p(-0.62, 0.3), f.p(0.62, 0.3), Q.y + 0.84, Q.y + 1.76);
  models.forEach((n, i) => f.add(n, { x: (i - (models.length - 1) / 2) * 0.5, y: 0.84 }));
};
const bin = (Q, x, z) => Q.at(x, z).add('trash').block(0.2, 0.2, 0.7);
const seatBench = (Q, x, z, d) => Q.at(x, z, d).box(-0.8, 0.4, -0.2, 0.8, 0.46, 0.2, TONE.oak, 'woodcube').box(-0.7, 0, -0.16, -0.62, 0.4, 0.16, BLACK).box(0.62, 0, -0.16, 0.7, 0.4, 0.16, BLACK).block(0.8, 0.2, 0.5);
function common(Q) {
  Q.at(E0, 72.8, 'W').add('fountain').block(0.2, 0.2, 1, 0, 0.18);
  Q.hang(I0, 73.6, 'E', 'clock', { y: 2.15 });
}
export const TAYLOR_FLOORS = {
  '-1': function* (kit, F, Q) {
    common(Q);
    Q.notice(-312, S0, 'N', 2.2);
    for (const [i, x] of [-321, -319.4, -313.6].entries()) picture(Q, x, S0, 'N', i + 4);
    for (const [i, x] of [-320.4, -318.8, -312, -310.4, -308.8].entries()) picture(Q, x, N0, 'S', i + 9);
    show(Q, -310.4, N0 + 0.4, 'S', ['scope', 'supply']);
    seatBench(Q, -319.6, N0 + 0.3, 'S');
    bin(Q, -314.4, N0 + 0.3);
    yield;
  },
  0: function* (kit, F, Q) {
    common(Q);
    // the entrance: a mat, the names of the departments, old instruments
    Q.at(-313.05, 88.8).box(-1.3, 0, -1.2, 1.3, 0.012, 1.2, '#2f3033');
    show(Q, -314.75, 86.4, 'E', ['scope', 'supply']);
    show(Q, -311.35, 86.4, 'W', ['vandegraaff', 'scope']);
    Q.notice(-315.14, 88.6, 'E', 1.6);
    picture(Q, -310.96, 88.4, 'W', 3, 0.9, 1.1);
    if (kit.build)
      for (const [text, y, w, h] of [['TAYLOR HALL', 3.1, 3.4, 0.5], ['Mathematical & Computational Sciences  ·  Physics', 2.68, 4.2, 0.24]]) kit.signs.push({ p: [-313.05, N0 + 0.02], y: F.y + y, n: [0, 1], w, h, text, fg: '#2a2622' });
    yield;
    for (const [i, x] of [-311, -309.6, -308.2, -320.6, -319.2, -317.8].entries()) picture(Q, x, N0, 'S', i + 1, 0.8, 0.7);
    Q.notice(-318.4, S0, 'N', 1.8);
    Q.notice(-307.2, S0, 'N', 1.6);
    Q.at(-331.2, 82, 'E').add('telescope').block(0.35, 0.35, 1.4);
    seatBench(Q, -319.2, N0 + 0.3, 'S');
    seatBench(Q, -298.6, 65.2, 'W');
    bin(Q, -314.2, N0 + 0.3);
    Q.plant(-314.85, 89.8, 1.3);
  },
  1: function* (kit, F, Q) {
    common(Q);
    Q.notice(-318, S0, 'N', 2.2);
    Q.notice(-312.6, S0, 'N', 2.2);
    for (const [i, x] of [-317.4, -315.8].entries()) picture(Q, x, N0, 'S', i + 6);
    seatBench(Q, -316.4, N0 + 0.3, 'S');
    bin(Q, -314.4, N0 + 0.3);
    seatBench(Q, -298.6, 65.2, 'W');
    yield;
  },
  2: function* (kit, F, Q) {
    common(Q);
    Q.notice(-314.9, S0, 'N', 1.4);
    for (const [i, x] of [-320.4, -318.8].entries()) picture(Q, x, N0, 'S', i + 2, 0.8, 0.9);
    Q.notice(-319.2, S0, 'N', 1.4);
    // the railing round the atrium; the stairs arrive at the gap in it
    const [[x0, z0, x1, z1], [, , x2, z2]] = F.L.voids;
    for (const q of [[x1, z0 + 0.06, x1, z1], [x2, z1, x2, z2], [x0 + 0.06, z2, x2, z2]]) rail(kit, F, q);
    bin(Q, -317, N0 + 0.3);
    yield;
  },
};
