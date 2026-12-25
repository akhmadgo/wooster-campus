// Turns a building's data plus its plan into floors, rooms, windows and doors in world coordinates.
import { B } from './plans.js';
import { inPoly } from './geo.js';

const WIDTH = { s: 2.9, d: 3.9, t: 5.2, b: 4, L: 7, K: 4.6, S: 2.9, V: 2.4, E: 3.4, o: 6, U: 4, O: 3.4, X: 2.4, G: 7, D: 8, C: 8, Q: 5.5, A: 7 };
const NAMES = {
  s: 'Single room',
  d: 'Double room',
  t: 'Triple room',
  b: 'Bathroom',
  L: 'Lounge',
  K: 'Kitchen',
  S: 'Stairs',
  V: 'Lift',
  E: 'Entrance',
  o: 'Lobby',
  U: 'Laundry',
  O: 'Office',
  X: 'Storage',
  G: 'Recreation room',
  D: 'Dining room',
  C: 'Classroom',
  Q: 'Study room',
  A: 'Staff apartment',
};
export const roomName = (r) => NAMES[r.type];
export const FL = ['First floor', 'Second floor', 'Third floor', 'Fourth floor'];
const parse = (s) => {
  const [num, type, w] = s.split(':');
  return { num, type, w: w ? +w : WIDTH[type], fixed: !!w };
};

// Fit a run of rooms into [a, b].
function fit(list, a, b, out) {
  const sum = list.reduce((s, r) => s + r.w, 0);
  if (!sum) return;
  const k = (b - a) / sum;
  let t = a;
  for (const r of list) {
    const w = r.w * k;
    out.push({ ...r, t0: t, t1: t + w });
    t += w;
  }
}
// Lay out one side of a hallway; stairs keep the same position on every floor.
function side(rooms, a, b, stairs) {
  const out = [];
  if (!stairs) {
    fit(rooms, a, b, out);
    return out;
  }
  let run = [],
    t = a,
    k = 0;
  for (const r of rooms)
    if (r.type === 'S' && stairs[k]) {
      const s = stairs[k++];
      fit(run, t, s.t0, out);
      out.push({ ...r, ...s });
      run = [];
      t = s.t1;
    } else run.push(r);
  fit(run, t, b, out);
  return out;
}

export function layout(D) {
  const S = B[D.k],
    b = { key: D.k, name: D.n, data: D, spec: S, rooms: [], stairs: [], wings: [], zones: [], winAt: [], doorAt: [], solos: [] };
  b.f0 = S.fz != null ? D.g + S.fz : D.f;
  b.n = S.n;
  const E0 = Math.max(
    ...D.parts
      .filter((p) => !p.open)
      .slice(0, 1)
      .map((p) => p.e),
  );
  b.h = S.h || (E0 - b.f0) / S.n;
  b.enter = !!(S.wings || S.zones);
  for (const w of S.wings || []) {
    const [ax, az, bx, bz, hw] = D.parts[w.part].ax,
      L = Math.hypot(bx - ax, bz - az),
      d = [(bx - ax) / L, (bz - az) / L],
      n = [-d[1], d[0]];
    const t0 = w.t0 ?? (['link', 'solo'].includes(w.endA) ? 0 : 0.3),
      t1 = w.t1 ?? L - (['link', 'solo'].includes(w.endB) ? 0 : 0.3),
      cw = w.cw || 0.95;
    const G = {
      b,
      part: w.part,
      a: [ax, az],
      d,
      n,
      L,
      hw,
      t0,
      t1,
      cw,
      endA: w.endA,
      endB: w.endB,
      floors: [],
      at: (t, s) => [ax + d[0] * t + n[0] * s, az + d[1] * t + n[1] * s],
    };
    const ref = w.floors[Math.min(1, w.floors.length - 1)],
      st = {};
    for (const k of 'PM')
      st[k] = side(ref[k].map(parse), t0, t1)
        .filter((r) => r.type === 'S')
        .map((r) => ({ t0: r.t0, t1: r.t1 }));
    w.floors.forEach((f, fi) => {
      const F = { rooms: [] };
      for (const k of 'PM') {
        const sg = k === 'P' ? 1 : -1;
        for (const r of side(f[k].map(parse), t0, t1, st[k])) {
          const c = G.at((r.t0 + r.t1) / 2, sg * cw),
            R = { ...r, wing: G, side: sg, floor: fi, y: b.f0 + fi * b.h, W: r.t1 - r.t0, D: hw - 0.3 - cw, c, du: d, dv: [n[0] * sg, n[1] * sg] };
          F.rooms.push(R);
          b.rooms.push(R);
          if (r.type === 'S') b.stairs.push(R);
          windows(b, G, R);
        }
      }
      G.floors.push(F);
      for (const [end, t, sg] of [
        [w.endA, 0, -1],
        [w.endB, L, 1],
      ]) {
        const p = G.at(t, 0),
          nn = [d[0] * sg, d[1] * sg];
        if (end === 'win') b.winAt.push({ p, n: nn, w: 1.1, k: 'end', floor: fi, y: b.f0 + fi * b.h });
        else if (end === 'door')
          fi ? b.winAt.push({ p, n: nn, w: 1.1, k: 'end', floor: fi, y: b.f0 + fi * b.h }) : b.doorAt.push({ p, n: nn, w: 1.2 });
      }
    });
    b.wings.push(G);
  }
  for (const z of S.zones || []) {
    const poly = z.poly || D.parts[z.part].p,
      fl = z.floors || S.n;
    b.zones.push({ ...z, poly, from: z.from || 0, to: fl });
  }
  for (const s of S.solos || []) {
    const [ax, az, bx, bz, hw] = D.parts[s.part].ax,
      m = [(ax + bx) / 2, (az + bz) / 2],
      L = Math.hypot(bx - ax, bz - az),
      v = [m[0] - s.from[0], m[1] - s.from[1]],
      sg = Math.sign(v[1]) || 1;
    s.nums.forEach((num, fi) => {
      const R = {
          num,
          type: 't',
          solo: 1,
          side: 1,
          floor: fi,
          y: b.f0 + fi * b.h,
          W: 2 * hw - 0.6,
          D: L - 0.4,
          c: [m[0], s.from[1] + sg * 0.1],
          du: [1, 0],
          dv: [0, sg],
          t0: 0,
          t1: 1,
        },
        P = D.parts[s.part],
        need = R.y + b.h - 0.15;
      if (P.r && need > P.e + 0.1) {
        R.attic = 1;
        R.W = 2 * hw * (1 - (need - P.e) / (P.r - P.e)) - 0.2;
      }
      b.solos.push(R);
      b.rooms.push(R);
    });
  }
  for (const d of S.doors || []) {
    const r = d.room && b.rooms.find((q) => q.num === d.room);
    if (r) r.door = 1;
    b.doorAt.push({ p: r ? r.wing.at((r.t0 + r.t1) / 2, r.side * r.wing.hw) : d.at, n: r && r.dv, w: d.w, glass: d.glass, main: d.main });
  }
  for (const d of S.doorsClosed || []) b.doorAt.push({ p: d, w: 2, closed: 1 });
  return b;
}

function windows(b, G, R) {
  const T = R.type,
    m = (R.t0 + R.t1) / 2,
    put = (t, w, k) => b.winAt.push({ p: G.at(t, R.side * G.hw), n: R.dv, w, k, floor: R.floor, y: R.y });
  if (T === 'E' && R.floor === 0) {
    b.doorAt.push({ p: G.at(m, R.side * G.hw), n: R.dv, w: 1.7, main: 1 });
    if (R.W > 7) {
      put(m - R.W * 0.33, 1.3, T);
      put(m + R.W * 0.33, 1.3, T);
    }
    return;
  }
  if (T === 'V' || T === 'X') return;
  if (T === 'S') return put(m, 1, 'S');
  if (T === 'b') return put(m, 0.8, 'b');
  const wide = b.spec.wide,
    one = wide ? 2.7 : { s: 1.15, d: 1.8, t: 1.8 }[T] || 1.5,
    step = wide ? 4.3 : T === 't' ? 2.6 : 3,
    n = Math.max(1, Math.round(R.W / step));
  for (let i = 0; i < n; i++) put(R.t0 + (R.W * (i + 0.5)) / n, Math.min(one, R.W / n - 0.5), T);
}

// Which building (if any) covers this point, and what floor heights are walkable there.
export function floorsAt(b, x, z, out) {
  let hit = false;
  for (const r of b.stairs) {
    const px = x - r.c[0],
      pz = z - r.c[1],
      u = px * r.du[0] + pz * r.du[1],
      v = px * r.dv[0] + pz * r.dv[1];
    if (Math.abs(u) > r.W / 2 || v < 0 || v > r.D) continue;
    const near = 1.25,
      far = 1.15,
      run = r.D - near - far,
      k = r.floor,
      H = b.h;
    if (v <= near) out.push(b.f0 + k * H);
    else if (v >= r.D - far) {
      if (k < b.n - 1) out.push(b.f0 + (k + 0.5) * H);
    } else {
      const f = (v - near) / run;
      if (k < b.n - 1) out.push(b.f0 + (u < 0 ? k + f * 0.5 : k + 1 - f * 0.5) * H);
    }
    hit = true;
  }
  if (hit) return;
  for (let k = 0; k < b.n; k++) out.push(b.f0 + k * b.h);
}
export const inside = (b, x, z) => b.data.parts.some((p) => !p.open && inPoly(x, z, p.p));
export function roomAt(b, x, z, y) {
  const fi = Math.max(0, Math.min(b.n - 1, Math.round((y - b.f0) / b.h - 0.2)));
  for (const r of b.rooms) {
    if (r.floor !== fi) continue;
    const px = x - r.c[0],
      pz = z - r.c[1],
      u = px * r.du[0] + pz * r.du[1],
      v = px * r.dv[0] + pz * r.dv[1];
    if (Math.abs(u) <= r.W / 2 && v >= 0 && v <= r.D) return { floor: fi, room: r };
  }
  return { floor: fi };
}
