// Brush Hall's two kinds of stairs, after the architects' drawings (2015): a curved flight in the two-storey
// space at each end of the building, and a small flight from every second-floor triple to a loft under the roof.
// Drawn on the plan: where the flights are, which way they turn, the edge of the opening and the depth of the lofts.
// Guessed: rails, colours, number of steps, height of the lofts and what stands in them.

import { bed } from './rooms.js';
import { poster } from './interior-textures.js';

// ---- curved flights ----
// Across the end of the wing at z0, outwards along s. The flight turns round (cx, q = 1.7) from the entrance to the landing.
const CX = 70.6,
  Q0 = 1.7,
  R0 = 1.3,
  R1 = 2.45,
  END = 2.45, // angle at the foot, measured from east
  WEST = 66.4; // the floor above stops here
export const curl = (z0, s) => {
  const at = (x, q) => [x, z0 + s * q],
    on = (r, a) => at(CX + r * Math.cos(a), Q0 + r * Math.sin(a));
  return {
    z0,
    s,
    at,
    on,
    // the floor above: a strip along the wing and the west side
    upper: [[61.5, 0], [74.8, 0], [74.05, Q0], [67.2, Q0], [WEST, Q0 + 0.8], [WEST, 5.2], [65.6, 5.2], [63.2, 3.1]].map((p) => at(...p)),
    // where furniture may stand, below and above
    room: [[61.6, 0.2], [66.5, 0.2], [66.5, 5], [65.6, 5], [63.2, 3]].map((p) => at(...p)),
    open(x, z) {
      const q = (z - z0) * s;
      return q > Q0 && x > WEST && x + q > WEST + 0.8 + Q0;
    },
    // share of the climb at a point, or null beside the flight
    climb(x, z) {
      const u = x - CX,
        v = (z - z0) * s - Q0,
        r = Math.hypot(u, v),
        a = Math.atan2(v, u);
      return r > R0 - 0.05 && r < R1 + 0.05 && a >= 0 && a <= END ? 1 - a / END : null;
    },
  };
};

export function curledStairs(kit, c, y) {
  const { b, S, CT } = kit,
    H = b.h,
    n = Math.round(H / 0.18),
    iron = '#2b2c30',
    f = kit.frame(0, 0, 0),
    beam = (p, y0, q, y1, w, h, k, m) => f.beam([p[0], y0, p[1]], [q[0], y1, q[1]], w, h, k, m);
  kit.keep = true;
  for (let i = 0; i < n; i++) {
    const a = END * (1 - (i + 0.5) / n),
      p = c.on((R0 + R1) / 2, a),
      e = c.on(R1, a),
      g = kit.frame(p[0], y + ((i + 1) / n) * H, p[1], Math.atan2(e[0] - p[0], e[1] - p[1])), // z looks outwards
      t = ((END / n) * R1) / 2 + 0.012,
      w = (R1 - R0) / 2;
    g.box(-t, -0.24, -w, t, 0, w, '#a9a49a');
    const out = c.s * 1; // the nose is on the lower side
    g.box(out * t - 0.02, -0.01, -w, out * t + 0.02, 0.004, w, '#2b2a2c');
  }
  // bands, rails and bars along both edges
  const m = 26;
  for (const r of [R0, R1])
    for (let i = 0; i < m; i++) {
      const a = END * (1 - i / m),
        e = END * (1 - (i + 1) / m),
        p = c.on(r, a),
        q = c.on(r, e),
        h0 = y + (H * i) / m + 0.1,
        h1 = y + (H * (i + 1)) / m + 0.1;
      beam(p, h0 - 0.14, q, h1 - 0.14, 0.05, 0.34, iron);
      beam(p, h0 + 0.88, q, h1 + 0.88, 0.055, 0.05, S.trim, 'woodcube');
      f.box(p[0] - 0.008, h0, p[1] - 0.008, p[0] + 0.008, h0 + 0.9, p[1] + 0.008, iron);
      const k = c.on(r, (a + e) / 2),
        j = (h0 + h1) / 2;
      f.box(k[0] - 0.008, j, k[1] - 0.008, k[0] + 0.008, j + 0.9, k[1] + 0.008, iron);
      kit.solid(p, q, y - 0.1, y + H + 1.1);
    }
  // nobody walks in under the landing
  kit.solid(c.on(R0, 0), c.on(R1, 0), y, y + H - 0.6);
  // the edge of the floor above with its rail, open where the flight arrives
  const P = [[74.05, Q0], [67.2, Q0], [WEST, Q0 + 0.8], [WEST, 5.05]].map((p) => c.at(...p)),
    rail = (p, q) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 0.1) return;
      kit.solid(p, q, y + H, y + H + 1.1);
      beam(p, y + H + 1, q, y + H + 1, 0.055, 0.05, S.trim, 'woodcube');
      beam(p, y + H + 0.08, q, y + H + 0.08, 0.03, 0.03, iron);
      const k = Math.max(1, Math.round(L / 0.13));
      for (let i = 0; i <= k; i++) {
        const x = p[0] + ((q[0] - p[0]) * i) / k,
          z = p[1] + ((q[1] - p[1]) * i) / k;
        f.box(x - 0.007, y + H, z - 0.007, x + 0.007, y + H + 1, z + 0.007, iron);
      }
    };
  for (let i = 0; i < 3; i++) beam(P[i], y + (CT + H) / 2 - 0.01, P[i + 1], y + (CT + H) / 2 - 0.01, 0.05, H - CT + 0.04, S.wall);
  rail(P[0], c.on(R1, 0));
  rail(c.on(R0, 0), P[1]);
  rail(P[1], P[2]);
  rail(P[2], P[3]);
  // the outside walls run on between the two storeys
  for (const s of b.segs)
    if (s.y0 == null) {
      const A = [s.a[0] - s.n[0] * 0.31, s.a[1] - s.n[1] * 0.31],
        k = Math.ceil(s.L / 0.1),
        P = (i) => [A[0] + (s.d[0] * s.L * i) / k, A[1] + (s.d[1] * s.L * i) / k];
      let from = null;
      for (let i = 0; i <= k; i++) {
        const o = i < k && c.open(...P(i + 0.5).map((v, j) => v - s.n[j] * 0.05));
        if (o) from ??= i;
        else if (from != null) {
          beam(P(from), y + (CT + H) / 2, P(i), y + (CT + H) / 2, 0.04, H - CT + 0.04, S.wall);
          from = null;
        }
      }
    }
  kit.keep = false;
  for (const k of [0, 1]) {
    const p = c.at(68.15, 0.35);
    kit.frame(p[0], y + k * H, p[1]).add('stairs', { y: CT - 0.27 }).box(-0.01, CT - 0.12, -0.01, 0.01, CT, 0.01, '#888');
  }
}

// ---- lofts ----
const V0 = 2.9, // the flight starts this far from the hallway wall and climbs back towards it
  V1 = 0.35,
  WIDE = 0.95;
export const loftFlight = (r, sd, b) => {
  const f = { r, k: r.floor, sd, w: WIDE, u: sd * (r.W / 2 - 0.06 - WIDE / 2), v0: V0, v1: V1, y: r.y, loft: 1 };
  f.top = r.y + b.h;
  f.cw = r.wing.cw;
  return f;
};
// Over the hallway up to the middle of the building, and over the near part of the room
export const onLoft = (f, x, z) => {
  const px = x - f.r.c[0],
    pz = z - f.r.c[1],
    u = px * f.r.du[0] + pz * f.r.du[1],
    v = px * f.r.dv[0] + pz * f.r.dv[1];
  return Math.abs(u) < f.r.W / 2 && v > -f.cw && v < V0;
};
export function loft(kit, f, around) {
  const { b, S } = kit,
    r = f.r,
    P = b.data.parts[r.wing.part],
    y = f.top,
    W = r.W / 2,
    a = -f.cw + 0.06,
    fall = (P.r - P.e) / r.wing.hw,
    roof = (v) => Math.min(2.4, P.r - (v + f.cw) * fall - 0.3 - y),
    flat = V0 - (roof(-f.cw) - roof(V0)) / fall,
    at = (u, v) => [r.c[0] + r.du[0] * u + r.dv[0] * v, r.c[1] + r.du[1] * u + r.dv[1] * v],
    q3 = (u, v, h) => {
      const p = at(u, v);
      return [p[0], y + h, p[1]];
    },
    up = { ...r, y },
    wall = [1.04, 1.02, 0.97],
    hole = [f.u - f.w / 2, f.v1, f.u + f.w / 2, f.v0];
  kit.seed('loft' + r.num);
  if (kit.build) {
    for (const q of around([-W, a, W, V0], hole)) kit.deck('carpet', up, ...q, y, true, [1, 1, 1], 1);
    kit.deck(S.ceil, up, -W, a, W, flat, y + roof(a), false, [1.12, 1.1, 1.05], 1);
    const B = kit.buf('plaster'),
      face = (pts, n, k = wall) => B.quad(...pts, n, pts.map((p) => [p[0] + p[2], p[1]]).flat(), k),
      dv = [r.dv[0], 0, r.dv[1]],
      du = [r.du[0], 0, r.du[1]];
    const slope = [dv[0] * -fall, -1, dv[2] * -fall].map((v) => v / Math.hypot(1, fall));
    face([q3(-W, flat, roof(flat)), q3(W, flat, roof(flat)), q3(W, V0, roof(V0)), q3(-W, V0, roof(V0))], slope, [1.1, 1.08, 1.03]);
    face([q3(-W, a, 0), q3(W, a, 0), q3(W, a, roof(a)), q3(-W, a, roof(a))], dv);
    face([q3(-W, V0, 0), q3(W, V0, 0), q3(W, V0, roof(V0)), q3(-W, V0, roof(V0))], dv.map((v) => -v));
    for (const s of [-1, 1]) {
      const u = s * (W - 0.05),
        n = du.map((v) => -s * v);
      face([q3(u, a, -0.22), q3(u, flat, -0.22), q3(u, flat, roof(flat)), q3(u, a, roof(a))], n);
      face([q3(u, flat, -0.22), q3(u, V0, -0.22), q3(u, V0, roof(V0)), q3(u, flat, roof(flat))], n);
    }
  }
  const c = [at(-W, a), at(W, a), at(W, V0), at(-W, V0)];
  for (let i = 0; i < 4; i++) kit.solid(c[i], c[(i + 1) % 4], y + (i === 2 ? 0.4 : 0), y + 2.4);
  // a mattress bed, a small table with a lamp, a rug and a light
  const s = -f.sd,
    g = (u, v, t = 0) => {
      const m = kit.at(r, u, v, t);
      m.y = y;
      return m;
    };
  g(s * 0.4, 0.9).add('lightDisc', { y: roof(a) });
  if (b.spec.loftBeds) {
    // three beds: two side by side under the slope, one along the back
    bed(kit, g(s * (W - 0.57), 1.8));
    bed(kit, g(s * (W - 1.64), 1.8));
    bed(kit, g(s * (W - 1.1), a + 0.53, Math.PI / 2));
    g(s * (W - 0.055), 1.5, (-s * Math.PI) / 2).add('poster', { y: 0.95, s: [0.42, 0.58, 1], cell: poster((kit.rnd() * 16) | 0), k: '#1b1b1e' });
    g(s * (W - 1.1), a + 0.008).add('lights', { y: 1.5, s: [1.6, 1.6, 1] });
    return;
  }
  bed(kit, g(s * (W - 0.6), 1.25));
  g(s * (W - 0.055), 1.9, (-s * Math.PI) / 2).add('poster', { y: 1.15, s: [0.42, 0.58, 1], cell: poster((kit.rnd() * 16) | 0), k: '#1b1b1e' });
  g(s * (W - 0.32), -0.15).add('nightstand', { k: S.wood }).add('deskLamp', { y: 0.55 });
  g(s * (W - 1.7), 1.2).add('rug', { s: [0.9, 0.012, 1.5], k: kit.pick(['#7d8a96', '#a5543f', '#d2b46a']) });
}
