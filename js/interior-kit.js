// The toolbox for interiors: wall faces with openings and soft corners, instanced furniture, colliders, and how each hall looks.
import { inside } from './layout.js';
import * as THREE from 'three';
import { Buf, col, shade } from './geo.js';
import { CELL, ROWS, material } from './interior-textures.js';
import { model } from './furniture.js';

const TONE = Object.fromEntries(
  Object.entries({
    oak: '#c9a37b',
    honey: '#ab8561',
    cherry: '#6c4436',
    walnut: '#6a4530',
    espresso: '#3d2a22',
    greyoak: '#a3917c',
    birch: '#e0c091',
    cream: '#e4ddcd',
  }).map(([k, v]) => [k, col(v)]),
);
export { TONE };

// What the published photos show for each hall. Halls without interior photos (marked guess) use plain college finishes.
const BASE = {
  wall: '#ece7da',
  accents: ['#dfae3a', '#7f97a8', '#8fa58c', '#c98d6a'],
  accent: 0.35,
  tex: 'plaster',
  floor: 'plank',
  hall: 'greycarpet',
  hallWall: '#ebe5d6',
  lounge: 'greycarpet',
  ceil: 'plaster',
  wood: TONE.oak,
  trim: TONE.honey,
  table: TONE.cherry,
  base: '#2c2826',
  closet: 'wardrobe',
  chair: 'chairWood',
  chairK: null,
  light: 'lightLinear',
  loungeLight: 'lightDisc',
  cabinet: TONE.oak,
  counter: '#6d6660',
  seats: [
    ['#7d7268', CELL.strie],
    ['#a58e6c', CELL.circles],
    ['#5d6f7c', CELL.weave],
  ],
  hutch: 0.5,
};
export const STYLE = {
  andrews: {
    floor: 'oak',
    wall: '#efe9db',
    accents: ['#e2ae2d'],
    accent: 0.6,
    ceil: 'grid',
    hall: 'greycarpet',
    panel: ['panel', '#86604a', 1],
    lounge: 'dark',
    loungePanel: ['panel', '#6a4a3a', 2.1],
    wood: TONE.oak,
    trim: col('#7d5a42'),
    table: TONE.birch,
    base: '#4a2f22',
    seats: [
      ['#8a8d90', CELL.weave],
      ['#70757a', CELL.weave],
    ],
    lowTable: 'cubeTable',
    cabinet: TONE.birch,
    counter: '#e6e3dc',
    kitchenWalls: ['#d9772f', '#e2ae2d'],
    kitchenFloor: 'grey',
    chair: 'chairWood',
    light: 'lightTroffer',
    loungeLight: 'lightBowl',
  },
  armington: {
    floor: 'grey',
    wall: '#efece4',
    accents: ['#e6b32e', '#8fa3ad'],
    accent: 0.4,
    hall: 'greycarpet',
    lounge: 'greycarpet',
    ceil: 'grid',
    trim: TONE.honey,
    cabinet: TONE.greyoak,
    counter: '#f1f0ec',
    kitchenWalls: ['#e6b32e', '#efece4'],
    kitchenFloor: 'grey',
    cage: 1,
    barK: ['#26272b', '#d9702b'],
    table: TONE.greyoak,
    seats: [
      ['#c9c2b4', CELL.blocks],
      ['#4d5a66', CELL.weave],
      ['#d9a13a', CELL.weave],
    ],
    light: 'lightTroffer',
    glassBoard: 1,
  },
  stevenson: {
    floor: 'grey',
    ceil: 'grid',
    accents: ['#6f95a8', '#e2ae2d'],
    light: 'lightTroffer',
    cabinet: TONE.birch,
    counter: '#54504c',
    kitchenFloor: 'grey',
    barK: ['#26272b'],
    seats: [
      ['#5d6f7c', CELL.strie],
      ['#b9862f', CELL.diamonds],
      ['#6b6f74', CELL.weave],
    ],
  }, // guess
  douglass: {
    floor: 'terrazzo',
    hall: 'terrazzo',
    wall: '#eeece6',
    accents: ['#5f9fb0', '#4f8a93'],
    accent: 0.7,
    base: '#1d1d20',
    chair: 'chairShell',
    chairK: '#1c1d20',
    closet: 'closet',
  },
  bissman: {
    floor: 'plank',
    tex: 'block',
    wall: '#e9e4d6',
    accents: ['#c9a24a', '#86a0a8'],
    seats: [
      ['#6e2a33', CELL.weave],
      ['#3f4d5c', CELL.weave],
    ],
  }, // guess
  babcock: {
    floor: 'parquet',
    wall: '#dfe2d3',
    accent: 0,
    hall: 'carpet',
    lounge: 'parquet',
    wood: TONE.cherry,
    trim: col('#8f6d54'),
    base: '#2a2523',
    seats: [
      ['#8b5a44', CELL.strie],
      ['#a8925e', CELL.diamonds],
      ['#6c7a5e', CELL.weave],
    ],
    lived: 1.5,
    chair: 'chairWood',
    loungeLight: 'lightBowl',
  },
  compton: {
    floor: 'darkvct',
    wall: '#ebe6d8',
    accent: 0.12,
    hall: 'carpet',
    lounge: 'parquet',
    loungePanel: ['panel', '#86604a', 0.95],
    wood: TONE.honey,
    trim: col('#83604a'),
    seats: [
      ['#9a6b43', CELL.circles],
      ['#6d5c4b', CELL.strie],
      ['#b7c0c4', CELL.diamonds],
    ],
    hutch: 0.95,
    bare: 0.35,
    cabinet: col('#9a6c46'),
    counter: '#8d8078',
    stoneBar: 1,
    kitchenWalls: ['#7d2a20', '#ece6d8'],
    kitchenFloor: 'stone',
    blackCeil: 1,
    loungeLight: 'lightBowl',
  },
  wagner: {
    floor: 'plank',
    tex: 'block',
    wall: '#eee8db',
    accents: ['#efb21f'],
    accent: 0.9,
    hall: 'vct',
    lounge: 'vct',
    ceil: 'plaster',
    closet: 'closet',
    closetK: TONE.cream,
    dresserK: TONE.cream,
    seats: [
      ['#6e2028', CELL.weave],
      ['#7a2a30', CELL.weave],
    ],
    table: TONE.espresso,
    bare: 0.2,
    motif: 1,
    loungeLight: 'lightCan',
  },
  gaultmanor: {
    floor: 'oak',
    wall: '#eee9dc',
    hall: 'greencarpet',
    lounge: 'oak',
    loungePanel: ['panel', '#efe9da', 0.95],
    trim: TONE.cream,
    accents: ['#9fb0a0', '#c9a98a'],
    seats: [
      ['#7f8f78', CELL.strie],
      ['#a8856a', CELL.circles],
    ],
    loungeLight: 'lightBowl',
  }, // guess
  brush: {
    floor: 'darkvct',
    tex: 'block',
    wall: '#ebe6da',
    accents: ['#7d98b0', '#c98f4f'],
    seats: [
      ['#44566a', CELL.weave],
      ['#8c6a3e', CELL.weave],
    ],
  }, // guess
  holden: {
    floor: 'plank',
    wall: '#eae4d5',
    hall: 'carpet',
    accents: ['#93a68d', '#d9ab45', '#8d9db3'],
    seats: [
      ['#8c5a48', CELL.strie],
      ['#a88f62', CELL.circles],
      ['#5a6a5c', CELL.weave],
    ],
    loungeLight: 'lightBowl',
  }, // guess
  kenarden: {
    floor: 'oak',
    wall: '#efe9d8',
    hall: 'carpet',
    lounge: 'walnut',
    panel: ['panel', '#7a5a45', 0.95],
    loungePanel: ['panel', '#7a5a45', 1.25],
    trim: col('#765540'),
    wood: TONE.honey,
    base: '#4a2f22',
    seats: [
      ['#5b3a30', CELL.leather],
      ['#7a6a4e', CELL.diamonds],
      ['#43524a', CELL.strie],
    ],
    loungeLight: 'lightBowl',
    closet: 'wardrobe',
  }, // guess
  luce: {
    floor: 'greycarpet',
    wall: '#efece2',
    hall: 'greycarpet',
    ceil: 'grid',
    accents: ['#b9584a', '#5f86a0', '#d3a94a'],
    seats: [
      ['#46627a', CELL.weave],
      ['#a35c42', CELL.diamonds],
      ['#8c8a80', CELL.strie],
    ],
  }, // guess
  bornhuetter: {
    floor: 'greycarpet',
    wall: '#efede4',
    hall: 'greycarpet',
    hallWall: '#efede4',
    lounge: 'greycarpet',
    ceil: 'plaster',
    accents: ['#7f9a8a', '#d6a84a'],
    closet: 'closet',
    light: 'lightTroffer',
    trim: col('#cdb27a'),
    seats: [
      ['#93a845', CELL.weave],
      ['#5d4d3c', CELL.leather],
    ],
  }, // lounges, nooks and furniture after the architects' photographs
  kauke: {
    floor: 'greycarpet',
    wall: '#eee8d8',
    hall: 'terrazzo',
    hallWall: '#efe8d6',
    panel: ['panel', '#7d5b45', 1.2],
    trim: col('#7d5b45'),
    wood: TONE.honey,
    base: '#3b281e',
    light: 'lightTroffer',
    lounge: 'walnut',
    loungePanel: ['panel', '#7d5b45', 1.2],
    loungeLight: 'lightBowl',
    ceil: 'grid',
    seats: [
      ['#3d4a3f', CELL.leather],
      ['#6b2f2c', CELL.leather],
    ],
  },
};
const cache = {};
export const styleOf = (b) => (cache[b.key] ??= { ...BASE, ...STYLE[b.key] });

// Turning a frame: model +z points along the angle. 0 looks to the window, PI to the hallway, +-PI/2 along the hallway.
export const IN = 0,
  OUT = Math.PI;

// Furniture people sit on: height of the seat, places along its width, turn if it does not face +z
const SEATS = {
  chairWood: [0.45, [0]],
  chairSlat: [0.45, [0]],
  chairShell: [0.45, [0]],
  chairSwivel: [0.52, [0]],
  armchair: [0.44, [0]],
  loveseat: [0.44, [-0.32, 0.32]],
  sofa: [0.44, [-0.6, 0.6]],
  stool: [0.76, [0]],
  tabletDesk: [0.45, [0]],
  pew: [0.44, [0], Math.PI],
};
class Frame {
  constructor(kit, x, y, z, th) {
    Object.assign(this, { kit, x, y, z, th, c: Math.cos(th), s: Math.sin(th) });
  }
  p(x = 0, z = 0) {
    return [this.x + x * this.c + z * this.s, this.z - x * this.s + z * this.c];
  }
  at(x = 0, y = 0, z = 0, a = 0) {
    const [X, Z] = this.p(x, z);
    return new Frame(this.kit, X, this.y + y, Z, this.th + a);
  }
  // Put a model here. k: colour, cell: pattern, s: scale (number or [x, y, z])
  add(name, o = {}) {
    if (!this.kit.build) {
      if (name in SEATS) this.kit.sit(this, name, o);
      return this;
    }
    const { x = 0, y = 0, z = 0, a = 0, k, cell, s = 1 } = o,
      [X, Z] = this.p(x, z),
      t = this.th + a,
      c = Math.cos(t),
      n = Math.sin(t),
      [sx, sy, sz] = s.length ? s : [s, s, s];
    this.kit.put(name, [c * sx, 0, -n * sx, 0, 0, sy, 0, 0, n * sz, 0, c * sz, 0, X, this.y + y, Z, 1], k, cell);
    return this;
  }
  // Box from corner to corner in this frame
  box(x0, y0, z0, x1, y1, z1, k, name = 'cube') {
    return this.add(name, { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, s: [Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)], k });
  }
  beam(a, b, w, h, k, name = 'cube') {
    const P = (q) => {
      const [X, Z] = this.p(q[0], q[2]);
      return [X, this.y + q[1], Z];
    };
    this.kit.beam(P(a), P(b), w, h, k, name);
    return this;
  }
  // Collider and contact shadow for the thing standing here
  block(hx, hz, h, x = 0, z = 0) {
    const P = [this.p(x - hx, z - hz), this.p(x + hx, z - hz), this.p(x + hx, z + hz), this.p(x - hx, z + hz)];
    if (this.kit.solids?.box) this.kit.solids.box(P, this.y, this.y + h);
    else for (let i = 0; i < 4; i++) this.kit.solid(P[i], P[(i + 1) % 4], this.y, this.y + h);
    this.shadow(hx, hz, x, z);
    return this;
  }
  shadow(hx, hz, x = 0, z = 0, m = 0.13) {
    if (!this.kit.build) return this;
    const P = [this.p(x - hx - m, z - hz - m), this.p(x + hx + m, z - hz - m), this.p(x + hx + m, z + hz + m), this.p(x - hx - m, z + hz + m)].map(
      (q) => [q[0], this.y + 0.017, q[1]],
    );
    this.kit.buf('blob').quad(...P, [0, 1, 0], null, [1, 1, 1]);
    return this;
  }
}

const seedOf = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
};

export class Kit {
  constructor(b, solids, build) {
    Object.assign(this, { b, solids, build, plates: [], signs: [], S: styleOf(b), CT: b.h - 0.22, seen: new Set(), floors: new Map() });
    this.seed('x');
    this.open(0);
  }
  seed(s) {
    this.r = seedOf(this.b.key + s);
  }
  // Notes a seat in b.seats: where a person sits (y is the height of the seat), which way they face, and the floor below.
  // Done once per building, with the colliders.
  sit(f, name, { x = 0, y = 0, z = 0, a = 0 }) {
    const [h, places, turn = 0] = SEATS[name],
      t = f.th + a;
    for (const q of places) {
      const [X, Z] = f.p(x + q * Math.cos(a), z - q * Math.sin(a));
      (this.b.seats ||= []).push({ x: X, y: f.y + y + h, z: Z, heading: Math.atan2(Math.sin(t + turn), Math.cos(t + turn)), floor: f.y, kind: name });
    }
  }
  rnd() {
    // mulberry32: neighbouring seeds give unrelated rooms
    let t = (this.r = (this.r + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  pick(a) {
    return a[(this.rnd() * a.length) | 0];
  }
  // Everything after this belongs to this storey, until the next call. One storey is one chunk: few draw calls.
  open(floor) {
    this.c = this.floors.get(floor);
    if (!this.c) this.floors.set(floor, (this.c = { floor, shell: {}, always: new Map(), groups: [] }));
    this.group(FAR);
    return this.c;
  }
  // Furniture after this forms a group that is drawn only when the camera is within `range` metres of it.
  group(range) {
    const g = { near: new Map(), range };
    this.g = g;
    this.c.groups.push(g);
  }
  buf(k) {
    return (this.c.shell[k] ??= new Buf());
  }
  put(name, m, k, cell = 0) {
    const set = this.keep ? this.c.always : this.g.near;
    let q = set.get(name);
    if (!q) set.set(name, (q = { m: [], k: [] }));
    q.m.push(...m);
    const c = typeof k === 'string' ? col(k) : k || [1, 1, 1];
    q.k.push(Math.min(c[0], 1.9) + cell * 2, c[1], c[2]);
  }
  beam(a, b, w, h, k, name = 'cube') {
    if (!this.build) return;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(d[0], d[2]),
      s = l < 0.001 ? [1, 0, 0] : [d[2] / l, 0, -d[0] / l],
      L = Math.hypot(...d),
      e = d.map((v) => v / L),
      u = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]];
    this.put(name, [s[0] * w, s[1] * w, s[2] * w, 0, ...d, 0, u[0] * h, u[1] * h, u[2] * h, 0, ...a, 1], k);
  }
  solid(p, q, y0, y1) {
    this.solids?.(p[0], p[1], q[0], q[1], y0, y1);
  }
  // A shared wall is reported by the rooms on both sides; keep one.
  solidOnce(p, q, y0, y1) {
    if (!this.solids) return;
    const key = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y0, Math.hypot(p[0] - q[0], p[1] - q[1])].map((v) => Math.round(v * 5)).join();
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.solid(p, q, y0, y1);
  }
  frame(x, y, z, th = 0) {
    return new Frame(this, x, y, z, th);
  }
  at(r, u, v, a = 0) {
    const fx = r.du[0] * Math.sin(a) + r.dv[0] * Math.cos(a),
      fz = r.du[1] * Math.sin(a) + r.dv[1] * Math.cos(a);
    return new Frame(this, r.c[0] + r.du[0] * u + r.dv[0] * v, r.y, r.c[1] + r.du[1] * u + r.dv[1] * v, Math.atan2(fx, fz));
  }
  // Wall face from p to q (ground plan points), looking along n, with holes [{u0, u1, y0, y1}] measured from p.
  // The corners are darkened a little, as light would leave them; day: brighter towards the end, where the window is.
  face(mat, p, q, n, y0, y1, k, { holes = [], lo = 1, hi = 1, day } = {}) {
    if (!this.build) return;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.02 || y1 - y0 < 0.02) return;
    const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
      B = this.buf(mat),
      m = 0.42,
      hs = holes
        .filter((h) => h.u1 > 0.01 && h.u0 < L - 0.01 && h.y1 > y0 + 0.01 && h.y0 < y1 - 0.01)
        .map((h) => ({ ...h, u0: Math.max(0, h.u0), u1: Math.min(L, h.u1) })),
      cuts = (a, b, list) => {
        const s = [a, b, ...(b - a > 2.2 * m ? [a + m, b - m] : [(a + b) / 2]), ...list]
          .filter((v) => v >= a - 1e-6 && v <= b + 1e-6)
          .sort((x, y) => x - y);
        return s.filter((v, i) => !i || v - s[i - 1] > 0.004);
      },
      U = cuts(
        0,
        L,
        hs.flatMap((h) => [h.u0, h.u1]),
      ),
      Y = cuts(
        y0,
        y1,
        hs.flatMap((h) => [h.y0, h.y1]),
      ),
      o = B.p.length / 3,
      W = U.length,
      flip = d[1] * n[0] - d[0] * n[1] > 0;
    for (const y of Y)
      for (const u of U) {
        const e = Math.min(u, L - u),
          f =
            (day ? 0.86 + (0.22 * u) / L : 1) *
            (1 - 0.24 * Math.exp(-e / 0.24)) *
            (1 - 0.3 * lo * Math.exp(-(y - y0) / 0.24)) *
            (1 - 0.2 * hi * Math.exp(-(y1 - y) / 0.24));
        B.p.push(p[0] + d[0] * u, y, p[1] + d[1] * u);
        B.n.push(n[0], 0, n[1]);
        B.u.push(u, y - y0);
        B.c.push(k[0] * f, k[1] * f, k[2] * f);
      }
    for (let j = 0; j < Y.length - 1; j++)
      for (let i = 0; i < W - 1; i++) {
        const mu = (U[i] + U[i + 1]) / 2,
          my = (Y[j] + Y[j + 1]) / 2;
        if (hs.some((h) => mu > h.u0 && mu < h.u1 && my > h.y0 && my < h.y1)) continue;
        const a = o + j * W + i;
        flip ? B.i.push(a, a + W + 1, a + 1, a, a + W, a + W + 1) : B.i.push(a, a + 1, a + W + 1, a, a + W + 1, a + W);
      }
  }
  // Skirting board along a wall face
  skirt(p, q, n, y, k, holes = [], h = 0.11) {
    if (!this.build) return;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
      B = this.buf('plaster');
    let a = 0;
    const run = (c) => {
      if (c - a > 0.05) {
        const P = (u, yy, o) => [p[0] + d[0] * u + n[0] * o, yy, p[1] + d[1] * u + n[1] * o];
        B.quad(P(a, y, 0.016), P(c, y, 0.016), P(c, y + h, 0.016), P(a, y + h, 0.016), [n[0], 0, n[1]], null, k);
        B.quad(P(a, y + h, 0.016), P(c, y + h, 0.016), P(c, y + h, 0), P(a, y + h, 0), [0, 1, 0], null, k);
      }
    };
    for (const o of holes.filter((o) => o.y0 < y + 0.05).sort((s, t) => s.u0 - t.u0)) {
      run(Math.min(L, o.u0));
      a = Math.max(a, o.u1);
    }
    run(L);
  }
  // Rectangle on the floor or ceiling, a little darker along the walls
  deck(mat, r, u0, v0, u1, v1, y, up, k, day) {
    if (!this.build) return;
    const B = this.buf(mat),
      cut = (a, b) => (b - a > 1.4 ? [a, a + 0.55, b - 0.55, b] : [a, (a + b) / 2, b]),
      U = cut(u0, u1),
      V = cut(v0, v1),
      o = B.p.length / 3,
      n = U.length,
      right = r.du[0] * r.dv[1] - r.du[1] * r.dv[0] > 0;
    V.forEach((v, j) =>
      U.forEach((u, i) => {
        const e = (i === 0 || i === n - 1 ? 0.2 : 0) + (j === 0 || j === V.length - 1 ? 0.17 : 0),
          f = (1 - e * (up ? 1 : 0.7)) * (day ? 0.86 + (0.24 * v) / v1 : 1);
        B.p.push(r.c[0] + r.du[0] * u + r.dv[0] * v, y, r.c[1] + r.du[1] * u + r.dv[1] * v);
        B.n.push(0, up ? 1 : -1, 0);
        // boards run along the room's own axes, continuous through a building
        const x = r.c[0] * r.du[0] + r.c[1] * r.du[1] + u,
          z = r.c[0] * r.dv[0] + r.c[1] * r.dv[1] + v;
        B.u.push(x, z);
        B.c.push(k[0] * f, k[1] * f, k[2] * f);
      }),
    );
    for (let j = 0; j < V.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = o + j * n + i;
        right === up ? B.i.push(a, a + n + 1, a + 1, a, a + n, a + n + 1) : B.i.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
  }
  // --- Turning a chunk into meshes
  *meshes(c) {
    const G = new Storey(this.b, c.floor);
    for (const k in c.shell) {
      if (c.shell[k].empty) continue;
      const m = new THREE.Mesh(c.shell[k].geometry(), material(k));
      m.receiveShadow = k !== 'blob' && k !== 'light';
      m.castShadow = k === 'plaster' || k === 'block';
      m.renderOrder = k === 'blob' ? 2 : 0;
      still(m);
      G.add(m);
      yield;
    }
    yield* this.pieces(G, c.always);
    for (const g of c.groups) {
      if (!g.near.size) continue;
      const q = new THREE.Group();
      still(q);
      q.userData.range = g.range;
      yield* this.pieces(q, g.near);
      const box = new THREE.Box3();
      for (const m of q.children) box.union(m.isInstancedMesh ? m.boundingBox : m.geometry.boundingBox);
      q.userData.box = box;
      G.add(q);
    }
    G.sort();
    return G;
  }
  // Models used many times are drawn as instances; the rest are baked into one mesh, so that they cost a single draw call.
  *pieces(G, set) {
    const few = [];
    for (const [name, q] of set) {
      const n = q.k.length / 3,
        g = model(name);
      if (n * g.attributes.position.count < BAKE || n < 3) {
        few.push([g, q, n]);
        continue;
      }
      const m = new THREE.InstancedMesh(g, material('furniture'), n);
      m.instanceMatrix.array.set(q.m);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(q.k), 3);
      m.receiveShadow = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
      still(m);
      G.add(m);
      yield;
    }
    if (!few.length) return;
    const g = yield* bake(few),
      m = new THREE.Mesh(g, material('furniture'));
    m.receiveShadow = true;
    still(m);
    G.add(m);
    yield;
  }
}
const BAKE = 1500, // vertices
  FAR = 55;
// What the furniture material does per instance (see interior-textures.js), done once per vertex instead.
function* bake(list) {
  let V = 0,
    I = 0;
  for (const [g, , n] of list) {
    V += g.attributes.position.count * n;
    I += g.index.count * n;
  }
  const P = new Float32Array(V * 3),
    N = new Float32Array(V * 3),
    U = new Float32Array(V * 2),
    C = new Float32Array(V * 3),
    E = new Float32Array(V * 4),
    X = V > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  let v = 0,
    x = 0,
    done = 0;
  for (const [g, q, n] of list) {
    const { position, normal, uv, color, extra } = g.attributes,
      p = position.array,
      o = normal.array,
      t = uv.array,
      c = color.array,
      e = extra.array,
      ix = g.index.array,
      L = position.count;
    for (let k = 0; k < n; k++) {
      const M = q.m,
        a = k * 16,
        s = [0, 4, 8].map((j) => 1 / (M[a + j] ** 2 + M[a + j + 1] ** 2 + M[a + j + 2] ** 2 || 1)),
        cell = Math.floor(q.k[k * 3] / 2),
        ic = [q.k[k * 3] - cell * 2, q.k[k * 3 + 1], q.k[k * 3 + 2]],
        cu = (cell % 8) / 8,
        cv = -Math.floor(cell / 8) / ROWS;
      for (let i = 0; i < ix.length; i++) X[x++] = ix[i] + v;
      for (let i = 0; i < L; i++, v++) {
        const x0 = p[i * 3],
          y0 = p[i * 3 + 1],
          z0 = p[i * 3 + 2],
          nx = o[i * 3] * s[0],
          ny = o[i * 3 + 1] * s[1],
          nz = o[i * 3 + 2] * s[2];
        let l = 0;
        for (let j = 0; j < 3; j++) {
          P[v * 3 + j] = M[a + j] * x0 + M[a + 4 + j] * y0 + M[a + 8 + j] * z0 + M[a + 12 + j];
          const w = M[a + j] * nx + M[a + 4 + j] * ny + M[a + 8 + j] * nz;
          N[v * 3 + j] = w;
          l += w * w;
          C[v * 3 + j] = c[i * 3 + j] * (1 + (ic[j] - 1) * e[i * 4]);
          E[v * 4 + j] = e[i * 4 + j];
        }
        l = 1 / Math.sqrt(l || 1);
        N[v * 3] *= l;
        N[v * 3 + 1] *= l;
        N[v * 3 + 2] *= l;
        E[v * 4 + 3] = e[i * 4 + 3];
        U[v * 2] = t[i * 2] + e[i * 4 + 2] * cu;
        U[v * 2 + 1] = t[i * 2 + 1] + e[i * 4 + 2] * cv;
      }
      if ((done += L) > 3000) {
        done = 0;
        yield;
      }
    }
  }
  const G = new THREE.BufferGeometry();
  for (const [k, a, n] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['uv', U, 2],
    ['color', C, 3],
    ['extra', E, 4],
  ])
    G.setAttribute(k, new THREE.BufferAttribute(a, n));
  G.setIndex(new THREE.BufferAttribute(X, 1));
  G.computeBoundingBox();
  G.computeBoundingSphere();
  return G;
}
const still = (m) => {
  m.matrixAutoUpdate = false;
  m.matrixWorldAutoUpdate = false;
};
// One storey. Furniture is only drawn when the camera is on that storey and near enough; walls and stairs always,
// except in basements, which nobody can see from above.
// Built on LOD because the renderer calls update(camera) on those by itself.
// Is the camera inside this building? Asked by each of its storeys, worked out once.
const within = (b, x, z) => {
  if (b.camX !== x || b.camZ !== z) {
    b.camX = x;
    b.camZ = z;
    b.camIn = inside(b, x, z);
  }
  return b.camIn;
};
class Storey extends THREE.LOD {
  constructor(b, floor) {
    super();
    const low = -(b.low || 0);
    this.y0 = b.f0 + floor * b.h - (floor > low ? b.h * 0.42 : 9);
    this.y1 = b.f0 + (floor + 1) * b.h - 0.1 + (floor === b.n - 1 ? 9 : 0);
    this.b = b;
    this.far = b.plan || b.cellar || b.spec.arch ? 0 : b.h * 0.9; // no storeys open into each other here
    const see = b.plan?.levels[floor]?.see; // floors that look into each other over a gallery
    if (see) see > 0 ? (this.y1 += b.h) : (this.y0 -= b.h);
    if (floor < 0) this.deep = this.y1 + b.h;
    still(this);
  }
  sort() {
    this.groups = this.children.filter((m) => m.userData.range);
    this.rest = this.children.filter((m) => !m.userData.range);
    this.first = true;
  }
  update(camera) {
    const e = camera.matrixWorld.elements,
      y = e[13],
      on = y > this.y0 && y < this.y1;
    // the first time everything is drawn, so that it reaches the graphics card before you do
    const all = this.first;
    this.first = false;
    // out of sight, but still casting shadows (layer 2, see render.js): basements from above, and from inside a
    // building the storeys more than one above or below
    const away = this.far && (y > this.y1 + this.far || y < this.y0 - this.far) && within(this.b, e[12], e[14]);
    if (this.deep || this.far) {
      const l = all || !(away || (this.deep && y >= this.deep)) ? 1 : 2;
      if (l !== this.layer) for (const m of this.rest) m.layers.set(l);
      this.layer = l;
    }
    for (const g of this.groups) g.visible = all || (on && g.userData.box.distanceToPoint(at.set(e[12], y, e[14])) < g.userData.range);
  }
}
const at = new THREE.Vector3();
export function plateMesh(plates) {
  // Room numbers: all plates of a building share one texture.
  const cw = 96,
    ch = 48,
    cols = 10,
    c = document.createElement('canvas');
  c.width = cw * cols;
  c.height = ch * Math.ceil(plates.length / cols);
  const x = c.getContext('2d'),
    B = new Buf();
  plates.forEach((p, i) => {
    const a = (i % cols) * cw,
      d = ((i / cols) | 0) * ch;
    x.fillStyle = '#2a2622';
    x.fillRect(a, d, cw, ch);
    x.fillStyle = '#f2b51d';
    x.fillRect(a, d, cw, 5);
    x.fillStyle = '#fff';
    x.font = '700 30px Georgia,serif';
    x.textAlign = 'center';
    x.fillText(p.text, a + cw / 2, d + 37);
    const [nx, nz] = p.n,
      P = (s, t) => [p.p[0] + nz * 0.11 * s, p.y + 0.055 * t, p.p[1] - nx * 0.11 * s],
      u0 = a / c.width,
      u1 = (a + cw) / c.width,
      v0 = 1 - (d + ch) / c.height,
      v1 = 1 - d / c.height;
    B.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [nx, 0, nz], [u0, v0, u1, v0, u1, v1, u0, v1], [1, 1, 1]);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(B.geometry(), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
  m.userData.own = 1;
  return m;
}
export { col, shade };
