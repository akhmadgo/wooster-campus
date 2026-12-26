// Kauke's lower level: the Old Main Café, the hallway between the two stairs, and the sunken terrace under the entrance.
// From photographs: the counter with its pastry case, the amber room, the terrace, its stairs, the bridge and the glass door.
// Guessed: the size of the room, where the tables stand, the hallway and the depth (3.2 m).
import { col } from './geo.js';

export const X0 = -195.4, // middle of the arch
  H = 3.2, // from the first floor down to the café
  CT = 2.84, // ceiling
  B = 3.45, // half the bridge
  W = 10.6, // half the terrace
  Z0 = 13.1,
  Z1 = 16.4, // front of the building
  Z2 = 17.05, // front of the masses either side of the arch
  Z3 = 22.4, // front wall of the terrace
  F1 = [8.9, 10.4, 19.7], // upper flight: x from, x to, foot
  F2 = [5.9, 17.1, 18.6], // lower flight: foot, z from, z to
  DROP = (H * 9) / 19; // the upper flight has 9 of the 19 steps
export const HALL = [-227.4, 0.8, -163, 3.9],
  ROOM = [-201.4, 3.9, -189.4, 12.9],
  BAY = [X0 - 3.66, 12.9, X0 + 3.66, Z1];

const shut = (x0, x1, d) => ['', '', [x0, 3.9, x1, 7.6], `N${d}x N${(x0 + x1) / 2 + 2}x`, { staff: 1 }];
export const CAFE_PLAN = {
  low: 0,
  shafts: [],
  levels: {
    0: {
      ct: CT,
      foot: [],
      rooms: [
        ['', 'Old Main Café', ROOM, `N-193.4/2.4o S${X0}/6.9o`, { wall: '#dcab4e', floor: 'vct', floorK: [1.5, 1.02, 0.56] }],
        ['', 'Old Main Café, garden side', BAY, '', { open: 'NS', wall: '#dcab4e', floor: 'vct', floorK: [1.5, 1.02, 0.56] }],
        shut(-219.4, -211, -217.2),
        shut(-211, -202.6, -209),
        shut(-188.2, -179.8, -186.2),
        shut(-179.8, -171.4, -177.8),
      ],
    },
  },
};
// The lower level is a small building of its own under Kauke: same methods, own floor height.
export function cellar(b, addPlan) {
  const L = {
    key: 'kaukecafe', name: b.name, data: b.data, spec: b.spec, enter: true, f0: b.f0 - H, h: H, n: 1,
    rooms: [], stairs: [], wings: [], zones: [], solos: [], cells: [], segs: [], doorAt: [], doors: [], seats: (b.seats ||= []),
  };
  const lv = CAFE_PLAN.levels[0],
    fixed = lv.rooms.filter((r) => !r[4]?.end),
    shafts = [],
    foot = [HALL, ROOM, BAY, ...fixed.filter((r) => r[4].staff).map((r) => r[2])],
    own = [];
  // Kauke's two stairs go on down
  for (const r of b.stairs.filter((r) => r.floor === 0)) {
    const e = [r.c[0] + r.dv[0] * r.D, r.c[1]],
      q = [Math.min(r.c[0], e[0]), r.c[1] - r.W / 2, Math.max(r.c[0], e[0]), r.c[1] + r.W / 2],
      west = r.dv[0] < 0;
    shafts.push({ num: r.num, at: q, enter: west ? 'E' : 'W', from: 0, to: 1 });
    const lobby = west ? [q[2], 0.8, q[2] + 3, q[3]] : [q[0] - 3, 0.8, q[0], q[3]];
    foot.push(q, lobby);
    own.push(['', 'Lower hallway', lobby, `${west ? 'E' : 'W'}2.35/2.95o`, { open: west ? 'W' : 'E', end: 1 }]);
    HALL[west ? 0 : 2] = west ? lobby[2] : lobby[0];
  }
  own.push(['', 'Lower hallway', HALL, '', { open: 'EW', end: 1 }]);
  lv.foot = foot.map((q) => (q[1] === 0.8 ? [q[0], 0.6, q[2], q[3]] : q)); // in under the north wall, so that no daylight shows
  lv.rooms = [...own, ...fixed];
  CAFE_PLAN.shafts = shafts;
  addPlan(L);
  for (const r of L.stairs) Object.assign(r, { last: false, du: b.stairs.find((q) => q.num === r.num).du });
  L.stairs = L.stairs.filter((r) => r.floor === 0);
  L.rooms = L.rooms.filter((r) => r.floor === 0);
  for (const r of b.stairs) if (r.floor === 0) r.base = false;
  const f = b.f0,
    lid = f - 0.4,
    P = (x0, z0, x1, z1, y0 = -1e3, y1 = 1e3) => [X0 + x0, z0, X0 + x1, z1, y0, y1];
  L.pits = [...b.data.parts.slice(0, 4).map((q) => [...q.p.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1])], [1e9, 1e9]), ...q.p.reduce((m, p) => [Math.max(m[0], p[0]), Math.max(m[1], p[1])], [-1e9, -1e9])]), [X0 - W, Z0, X0 + W, Z3]];
  L.walls = [
    ...[-B, B].map((x) => P(x, Z1, x, Z3, lid)), // parapets of the bridge
    P(-B, Z3, B, Z3, -1e3, lid),
    P(-W, Z3, -B, Z3),
    P(B, Z3, F1[0], Z3),
    P(F1[1], Z3, W, Z3),
    ...[-W, W].map((x) => P(x, Z0, x, Z3)),
    ...[-3.66, 3.66].map((x) => P(x, Z1, x, Z2, -1e3, lid)),
    P(-3.66, Z1 + 0.1, -0.52, Z1 + 0.1, -1e3, lid),
    P(0.52, Z1 + 0.1, 3.66, Z1 + 0.1, -1e3, lid),
    P(F1[0], F1[2], F1[0], Z3),
    P(F1[0], F2[2], F1[0], F1[2]),
    P(F2[0], F2[2], F1[0], F2[2]),
    P(7.35, F2[1], W, F2[1]),
  ];
  L.flat = { box: [X0 - W - 2, 16, X0 + W + 2, 24], y: f - 0.004 };
  L.gate = [X0 + F1[0], Z3, X0 + F1[1], Z3];
  L.doors = [{ u: 0, w: 1.04, y0: L.f0, y1: L.f0 + 2.2, floor: 0, type: 'door', glass: 1, low: 1, seg: { a: [X0, Z1 + 0.26], d: [1, 0], n: [0, 1], L: 1 } }];
  L.well = {
    covers: (x, z, m = 0) => Math.abs(x - X0) < W + m && z < Z3 + m && z > Z0 - m && (z > Z1 - 0.01 || Math.abs(x - X0) > 7.35 - m),
    heights(x, z, out) {
      const u = x - X0;
      out.push(L.f0);
      if (Math.abs(u) <= B) out.push(f);
      if (u < F1[0]) {
        if (u > F2[0] && z > F2[1] && z < F2[2]) out.push(f - DROP - ((F1[0] - u) / (F1[0] - F2[0])) * (H - DROP));
      } else if (u < F1[1] + 0.2 && z > F2[1]) out.push(z < F1[2] ? f - DROP : f - DROP * Math.min(1, (Z3 - z) / (Z3 - F1[2])));
    },
  };
  L.go = { key: 'cafe', name: 'Old Main Café (Kauke Hall)', go: 'Go to the café', at: [X0 + 0.6, 14.6, 0], y: L.f0 };
  L.go.note = 'Coffee, bagels and sandwiches under Kauke arch. On foot: down the steps on the right of the arch, or down either staircase inside Kauke.';
  L.go.src = 'The counter, the terrace, its steps and the glass door follow photographs. The size of the room, the tables and the hallway are guessed.';
  Object.assign(L.go, { venue: true, enter: false, rooms: [], spec: { note: L.go.note }, data: { parts: [] }, box: [X0, 8, X0, 8] });
  return L;
}

// High windows in the north wall of the hallway, where the outside has its basement windows
export function slots(b, L) {
  const o = [];
  for (const s of b.segs)
    if (s.n[1] < -0.9 && Math.abs(s.a[1] - 0.47) < 0.2)
      for (const q of s.open)
        if (q.type === 'win' && q.y0 > L.f0 + 0.5 && q.y1 < L.f0 + CT) o.push({ c: s.a[0] + s.d[0] * q.u, w: q.w, y0: q.y0, y1: q.y1 });
  return o;
}

// The terrace, seen from outside: always there, unlike the room
export function terrace({ b, M, TR, BR }) {
  const L = b.cellar,
    f = b.f0,
    y = L.f0,
    E = [1, 0],
    SLATE = col('#777b7a'),
    SLATE2 = col('#a3a6a2'),
    BUFF = col('#cdb98a'),
    WHITE = col('#e6e4dc'),
    INK = col('#17181a'),
    box = (m, x0, z0, x1, z1, y0, y1, k, t = 1.6, skip = '') => M[m].box(X0 + (x0 + x1) / 2, (z0 + z1) / 2, E, (x1 - x0) / 2, (z1 - z0) / 2, y0, y1, k, t, skip);
  // slate floor, laid cornerwise
  box('floor', -W, Z1 - 0.1, W, Z3, y - 0.2, y, SLATE, 1.6, 'b');
  for (const s of [-1, 1]) box('floor', ...(s < 0 ? [-W, Z0 - 0.1, -7.3] : [7.3, Z0 - 0.1, W]), Z1, y - 0.2, y, SLATE, 1.6, 'b');
  {
    const p = 1.0;
    for (const s of [1, -1])
      for (let c = -40; c < 40; c += p) {
        // lines x*s + z = c inside the floor
        let a = -W,
          e = W;
        const zAt = (x) => c + 20 - s * x;
        const lim = [Z2, Z3].map((z) => s * (c + 20 - z)).sort((m, n) => m - n);
        a = Math.max(a, lim[0]);
        e = Math.min(e, lim[1]);
        if (e - a > 0.1) M.floor.beam([X0 + a, y + 0.002, zAt(a)], [X0 + e, y + 0.002, zAt(e)], 0.018, SLATE2, 0.004);
      }
  }
  // walls of buff block round it, with a stone coping
  const wall = (x0, z0, x1, z1, cap = 1, top = f) => {
    box('brick', x0, z0, x1, z1, y - 0.3, top, BUFF, 1.4, 'b');
    if (cap) box('trim', x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, top, top + 0.16, TR);
  };
  wall(-W - 0.25, Z3, -B, Z3 + 0.25);
  wall(B, Z3, F1[0], Z3 + 0.25);
  wall(F1[1], Z3, W + 0.25, Z3 + 0.25);
  wall(F1[0], Z3, F1[1], Z3 + 0.25, 0, f - 0.01);
  wall(-B, Z3, B, Z3 + 0.25, 0, f - 0.01);
  for (const s of [-1, 1]) wall(...(s < 0 ? [-W - 0.25, Z0, -W] : [W, Z0, W + 0.25]), Z3 + 0.25);
  // the bridge to the arch, slate between two stone cheeks
  box('trim', -B, Z1, B, Z3 + 0.24, f - 0.34, f + 0.004, col('#8d9496'), 1.2);
  box('trim', -B, Z1 + 0.22, B, Z3, f - 0.36, f - 0.34, col('#5c5e60'), 1.2, 't');
  for (const s of [-1, 1]) {
    const [a, c] = [s * B - 0.2, s * B + 0.2];
    box('trim', a, Z2 - 0.1, c, Z3 + 0.45, f - 0.5, f + 0.85, TR);
    box('trim', a - 0.06, Z2 - 0.1, c + 0.06, Z3 + 0.5, f + 0.85, f + 0.98, TR);
  }
  // white railings
  const rail = (x0, z0, x1, z1, y0 = f + 0.16, y1 = y0) => {
    const l = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(l / 0.24)),
      P = (t, h) => [X0 + x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + h, z0 + (z1 - z0) * t];
    for (const h of [0.1, 0.8, 0.95]) M.dark.beam(P(0, h), P(1, h), 0.04, WHITE);
    for (let i = 0; i <= n; i++) {
      const p = P(i / n, 0),
        r = i % 7 && i < n ? 0.011 : 0.04;
      M.dark.box(p[0], p[2], E, r, r, p[1], p[1] + (r > 0.02 ? 1.06 : 0.95), WHITE, 1, 'tb');
    }
  };
  const zr = Z3 + 0.12;
  rail(-W - 0.12, zr, -B - 0.25, zr);
  rail(B + 0.25, zr, F1[0] - 0.05, zr);
  rail(-W - 0.12, Z0, -W - 0.12, zr);
  rail(W + 0.12, Z0, W + 0.12, zr);
  // steps: down to the north, a landing, then west along the front
  const STEP = col('#c9c3b4'),
    n1 = 9,
    n2 = 10,
    l1 = (Z3 - F1[2]) / n1,
    l2 = (F1[0] - F2[0]) / n2,
    r = H / 19;
  for (let i = 0; i < n1; i++) box('trim', F1[0], Z3 - (i + 1) * l1, F1[1], Z3 - i * l1 + 0.02, y - 0.1, f - (i + 1) * r + 0.02, STEP, 1.6, 'b');
  box('trim', F1[0], F2[1], F1[1], F1[2] + 0.02, y - 0.1, f - DROP + 0.004, STEP, 1.6, 'b');
  for (let i = 0; i < n2 - 1; i++) box('trim', F1[0] - (i + 1) * l2, F2[1], F1[0] - i * l2 + 0.02, F2[2], y - 0.1, f - DROP - (i + 1) * r + 0.02, STEP, 1.6, 'b');
  rail(F1[0], Z3, F1[0], F1[2], f + 0.02, f - DROP + 0.02);
  rail(F1[1] + 0.08, Z3, F1[1] + 0.08, F1[2], f + 0.02, f - DROP + 0.02);
  rail(F1[0], F1[2], F1[0], F2[2], f - DROP, f - DROP);
  rail(F1[0], F2[2], F2[0], F2[2], f - DROP, y);
  rail(F1[1], F2[1], F1[0] - 0.1, F2[1], f - DROP, f - DROP);
  // the café front under the bridge: rough stone, a dressed frame, black metal and glass
  const z = Z1 + 0.05,
    zf = Z1 + 0.36,
    top = f - 0.36;
  for (const s of [-1, 1]) {
    const q = (a, c) => (s < 0 ? [-c, -a] : [a, c]),
      [a, c] = q(2.2, 3.66);
    box('trim', a, z, c, zf, y - 0.1, top, col('#b9a688'), 1.1);
    const [d, e] = q(2.0, 2.45);
    box('trim', d, z, e, zf + 0.05, y - 0.1, top, TR);
    const [g, h] = q(0.6, 2.05);
    box('trim', g, z, h, zf + 0.03, y - 0.1, y + 0.42, TR);
    box('dark', ...[g, z + 0.12, h, z + 0.2], y + 0.42, y + 0.5, INK);
    box('dark', ...[g, z + 0.12, h, z + 0.2], y + 2.2, y + 2.3, INK);
    box('dark', ...[g, z + 0.12, h, z + 0.2], y + 1.0, y + 1.05, INK);
    for (const x of [0.58, 1.55, 2.02]) box('dark', ...[s * x - 0.045, z + 0.1, s * x + 0.045, z + 0.22], y + (x < 1 ? 0 : 0.42), y + 2.3, INK);
    M.lit.quad([X0 + g, y + 0.5, z + 0.16], [X0 + h, y + 0.5, z + 0.16], [X0 + h, y + 2.2, z + 0.16], [X0 + g, y + 2.2, z + 0.16], [0, 0, 1], null, [1, 1, 1]);
  }
  box('dark', -0.62, z + 0.1, 0.62, z + 0.22, y + 2.2, y + 2.3, INK);
  box('trim', -2.45, z, 2.45, zf + 0.05, y + 2.3, top, TR);
  for (const s of [-1, 1]) box('lit', s * 1.8 - 0.12, 19.4, s * 1.8 + 0.12, 19.64, f - 0.4, f - 0.36, [1.2, 1.05, 0.85]);
  // small windows low in the masses beside the arch, and lamps on the walls
  for (const s of [-1, 1]) {
    const m = s * 5.5;
    box('trim', m - 0.55, Z2 - 0.05, m + 0.55, Z2 + 0.1, y + 1.62, y + 2.5, TR);
    box('dark', m - 0.4, Z2, m + 0.4, Z2 + 0.11, y + 1.75, y + 2.4, INK);
  }
  for (const [x, zz, dx, dz] of [[-6, Z3, 0, -1], [6, Z3, 0, -1], [-W, 19.6, 1, 0], [-W, 15, 1, 0]]) {
    const [p, q] = [x + dx * 0.12, zz + dz * 0.12];
    box('dark', p - 0.07, q - 0.07, p + 0.07, q + 0.07, y + 1.95, y + 2.0, col('#6b4a2a'));
    box('lit', p - 0.06, q - 0.06, p + 0.06, q + 0.06, y + 1.68, y + 1.95, [1.2, 1, 0.8]);
  }
}
// Iron tables on the terrace
export const TABLES = [[-5.4, 20.6], [-8.6, 21], [-8.9, 18.4], [-9, 15], [5.4, 20.9]].map(([x, z]) => [X0 + x, z]);
// The brick apron in front of the steps
export const APRON = [[-24, 17.4], [24, 17.4], [24, 25.4], [9, 26.4], [3, 30.2], [-3, 30.2], [-9, 26.4], [-24, 25.4]].map(([x, z]) => [X0 + x, z]);
