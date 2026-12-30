// Turns a building's data plus its plan into floors, rooms, windows and doors in world coordinates.
import { curl, loftFlight, onLoft } from './brush.js';
import { B } from './plans.js';
import { inPoly } from './geo.js';
import { addPlan, planFloors } from './library-plans.js';
import { cellar } from './cafe.js';
import { bar } from './underground.js';
import { FLAT_ROOMS } from './apartment.js';

const WIDTH = {
  s: 2.9,
  d: 3.9,
  t: 5.2,
  b: 4,
  L: 7,
  K: 4.6,
  S: 2.9,
  V: 2.4,
  E: 3.4,
  o: 6,
  U: 4,
  O: 3.4,
  X: 2.4,
  G: 7,
  D: 8,
  C: 8,
  Q: 5.5,
  A: 7,
  H: 2,
  Y: 3.1,
};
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
  H: 'Hallway',
  Y: 'Lift lobby',
};
// Room numbers as on the door: without the letter the plans add, but with a leading zero
export const numOf = (n) => (parseInt(n) ? /^\d+/.exec(n)[0] : n);
export const roomName = (r) => r.name || NAMES[r.type];
export const FL = Object.assign(['First floor', 'Second floor', 'Third floor', 'Fourth floor'], { '-1': 'Lower level 1', '-2': 'Lower level 2' });
// "number:type:width" plus flags, see the key at the top of plans.js.
const parse = (s) => {
  const [m, flags = ''] = s.split(/(?=[!@~<>^])(.*)/),
    [num, type = num, w] = m.split(':'),
    deep = /@([\d.]+)(?:\/([\d.]+))?/.exec(flags);
  if (num === '_' || num === '#') return { num, type: num, w: +type };
  return {
    num,
    type,
    w: w ? +w : WIDTH[type],
    open: 'EoHY'.includes(type) || flags.includes('!'),
    ensuite: flags.includes('~'),
    shut: flags.includes('^'),
    door: flags.includes('<') ? -1 : flags.includes('>') ? 1 : 0,
    deep: deep && +deep[1],
    split: deep && (deep[2] ? +deep[2] : 0.5),
  };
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

// One-storey pieces the map outline leaves out (bay windows, a lounge wing): cut the walls they touch and add their own.
function annexes(b, S, D) {
  for (const A of S.annex || []) {
    const e = b.f0 + (A.h || b.h + 0.3),
      own = D.parts.length,
      m = [0, 1].map((i) => A.p.reduce((s, q) => s + q[i], 0) / A.p.length);
    D.parts.push({ p: A.p, e, t: 'flat', annex: 1 });
    A.p.forEach((q, i) => {
      let p0 = q,
        p1 = A.p[(i + 1) % A.p.length];
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]),
        d = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L];
      const host = D.w.find((w) => {
        const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
          f = [(w[2] - w[0]) / l, (w[3] - w[1]) / l],
          off = (r) => Math.abs((r[0] - w[0]) * f[1] - (r[1] - w[1]) * f[0]),
          al = (r) => (r[0] - w[0]) * f[0] + (r[1] - w[1]) * f[1];
        return (
          w[4] == null && w[6] !== own && off(p0) < 0.4 && off(p1) < 0.4 && Math.min(al(p0), al(p1)) > -0.4 && Math.max(al(p0), al(p1)) < l + 0.4
        );
      });
      if (host) {
        const [x0, z0, x1, z1, , top, part] = host,
          l = Math.hypot(x1 - x0, z1 - z0),
          at = (u) => [x0 + ((x1 - x0) * u) / l, z0 + ((z1 - z0) * u) / l],
          al = (r) => Math.max(0, Math.min(l, ((r[0] - x0) * (x1 - x0) + (r[1] - z0) * (z1 - z0)) / l)),
          u0 = Math.min(al(p0), al(p1)),
          u1 = Math.max(al(p0), al(p1)),
          cut = [];
        if (u0 > 0.05) cut.push([x0, z0, ...at(u0), null, top, part]);
        if (u1 < l - 0.05) cut.push([...at(u1), x1, z1, null, top, part]);
        cut.push([...at(u0), ...at(u1), e, top, part]);
        D.w.splice(D.w.indexOf(host), 1, ...cut);
        return;
      }
      // Walls run so that [d1, -d0] points outwards.
      const n = [d[1], -d[0]],
        c = [(p0[0] + p1[0]) / 2 - m[0], (p0[1] + p1[1]) / 2 - m[1]];
      if (n[0] * c[0] + n[1] * c[1] < 0) [p0, p1] = [p1, p0];
      D.w.push([...p0, ...p1, null, e, own]);
      if (A.win?.[i] === 0) return;
      const nn = [(p1[1] - p0[1]) / L, -(p1[0] - p0[0]) / L],
        k = A.win?.[i] ?? Math.max(1, Math.floor((L - 0.5) / 1.25));
      for (let j = 0; j < k; j++) {
        const f = (j + 0.5) / k;
        b.winAt.push({
          p: [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f],
          n: nn,
          w: Math.min(A.ww || 0.95, L / k - 0.25),
          k: 'annex',
          floor: 0,
          y: b.f0,
        });
      }
    });
    b.zones.push({ kind: A.kind || 'annex', poly: A.p, from: 0, to: 1, annex: 1, low: A.h && A.h - 0.2 });
  }
}

// Boxes that hang on a wall one or more floors up (Bornhuetter's study nooks): their own three walls, and a way in through the wall behind.
function nooks(b, S, D) {
  for (const q of S.nooks || []) {
    const y = b.f0 + q.f * b.h,
      [x0, z0, x1, z1] = q.at,
      own = D.parts.length,
      P = [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ], // clockwise from the north-west corner: sides N E S W
      c = [(x0 + x1) / 2, (z0 + z1) / 2];
    D.parts.push({ p: P, e: y + b.h, t: 'flat', annex: 1, hang: y });
    P.forEach((p, i) => {
      const r = P[(i + 1) % 4],
        side = 'NESW'[i];
      if (side === q.back) return;
      const L = Math.hypot(r[0] - p[0], r[1] - p[1]),
        n = [(r[1] - p[1]) / L, -(r[0] - p[0]) / L];
      D.w.push([...p, ...r, y, y + b.h, own]);
      if (q.blank !== side) b.winAt.push({ p: [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2], n, w: L - 0.75, k: 'nook', floor: q.f, y });
    });
    const V = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[q.back],
      e = V[0] ? [V[0] < 0 ? x0 : x1, q.way[0]] : [q.way[0], V[1] < 0 ? z0 : z1];
    b.doorAt.push({ p: e, n: [-V[0], -V[1]], w: q.way[1], floor: q.f, gap: 1 });
    // the floor runs in under the wall
    const poly = P.map((p) => p.map((v, i) => v + (V[i] && Math.sign(v - c[i]) === V[i] ? V[i] * 0.34 : 0)));
    b.zones.push({ kind: 'nook', poly, from: q.f, to: q.f + 1, way: { c: e, n: V, w: q.way[1] }, blank: q.blank });
  }
}

export function layout(D) {
  const S = B[D.k],
    b = { key: D.k, name: D.n, data: D, spec: S, rooms: [], stairs: [], wings: [], zones: [], winAt: [], doorAt: [], solos: [], cells: [] };
  for (const i in S.trimmed) D.parts[i].p = S.trimmed[i];
  b.f0 = S.fz != null ? D.g + S.fz : D.f;
  b.n = S.n;
  const E0 = Math.max(
    ...D.parts
      .filter((p) => !p.open)
      .slice(0, 1)
      .map((p) => p.e),
  );
  b.h = S.h || (E0 - b.f0) / S.n;
  b.enter = !!(S.wings || S.zones || S.plan);
  if (S.plan) addPlan(b);
  if (S.wings?.some((w) => w.base)) {
    // a basement: floor -1, under some of the wings
    b.low = 1;
    S.names ||= { ...FL, '-1': 'Basement' };
  }
  if (S.court != null) {
    // open to the sky: the map counts it as part of the building
    D.parts[S.court].open = 1;
    D.w = D.w.filter((w) => w[6] !== S.court).concat(S.courtWalls);
  }
  annexes(b, S, D);
  nooks(b, S, D);
  for (const [x0, z0, x1, z1, f, own, n] of S.glazed || []) {
    // a wall of glass on one floor only
    const y = b.f0 + f * b.h,
      L = Math.hypot(x1 - x0, z1 - z0);
    D.w.push([x0, z0, x1, z1, y, y + b.h, own]);
    for (let i = 0; i < n; i++)
      b.winAt.push({
        p: [x0 + ((x1 - x0) * (i + 0.5)) / n, z0 + ((z1 - z0) * (i + 0.5)) / n],
        n: [(z1 - z0) / L, -(x1 - x0) / L],
        w: L / n - 0.28,
        k: 'pane',
        floor: f,
        y,
      });
  }
  for (const [x, z, n, w, floor] of S.gaps || []) b.doorAt.push({ p: [x, z], n, w, floor, gap: 1 });
  const frame = (part) => {
    const [ax, az, bx, bz, hw] = D.parts[part].ax,
      L = Math.hypot(bx - ax, bz - az),
      d = [(bx - ax) / L, (bz - az) / L];
    return { a: [ax, az], L, hw, d, n: [-d[1], d[0]] };
  };
  for (const w of S.wings || []) {
    const { a, L, hw, d, n } = frame(w.part),
      off = w.off || 0,
      t0 = w.t0 ?? (['link', 'solo'].includes(w.endA) ? 0 : 0.3),
      t1 = w.t1 ?? L - (['link', 'solo'].includes(w.endB) ? 0 : 0.3),
      cw = w.cw || 0.95;
    const G = {
      b,
      part: w.part,
      a,
      d,
      n,
      L,
      hw,
      t0,
      t1,
      cw,
      off,
      inner: w.inner,
      stop: w.stop,
      endA: w.endA,
      endB: w.endB,
      floors: [],
      at: (t, s) => [a[0] + d[0] * t + n[0] * (s + off), a[1] + d[1] * t + n[1] * (s + off)],
    };
    const ref = w.floors[Math.min(1, w.floors.length - 1)],
      st = {};
    for (const k of 'PM')
      st[k] = side(ref[k].map(parse), t0, t1)
        .filter((r) => r.type === 'S')
        .map((r) => ({ t0: r.t0, t1: r.t1 }));
    const storeys = w.floors.map((f, fi) => [f, fi]);
    if (w.base) storeys.push([w.base, -1]);
    // Stairs stand under the ones they lead to, also where a floor has one more or less.
    const under = (list, k, fi) => {
      const S0 = side(list, t0, t1).filter((r) => r.type === 'S');
      return S0.map((r) => {
        const m = (r.t0 + r.t1) / 2,
          up = fi < 0 ? G.floors[0].rooms.filter((q) => q.type === 'S' && q.side === (k === 'P' ? 1 : -1)) : st[k],
          q = up.find((q) => Math.abs((q.t0 + q.t1) / 2 - m) < 5);
        return q || { t0: r.t0, t1: r.t1 };
      });
    };
    storeys.forEach(([f, fi]) => {
      const F = { rooms: [] };
      for (const k of 'PM') {
        const sg = k === 'P' ? 1 : -1,
          inner = w.inner === k,
          out = hw - off * sg, // corridor centre to the outside wall
          full = inner ? off * -sg - cw : out - 0.3 - cw;
        const row = f[k].map(parse);
        const list = side(row, t0, t1, fi < 0 || row.filter((r) => r.type === 'S').length !== st[k].length ? under(row, k, fi) : st[k]).map((r) => ({
          ...r,
          wing: G,
          side: sg,
          floor: fi,
          y: b.f0 + fi * b.h,
          W: r.t1 - r.t0,
          D: r.deep ? r.deep * full : full,
          c: G.at((r.t0 + r.t1) / 2, sg * cw),
          du: d,
          dv: [n[0] * sg, n[1] * sg],
          out,
          inner,
        }));
        list.forEach((R, i) => {
          R.dx = doorAt(R);
          if (R.type === '_' || R.type === '#') {
            F.rooms.push(R); // a gap or solid masonry, not a room
            return;
          }
          if (R.deep) {
            // Neighbours take the space behind a shallow room.
            const m = R.t0 + R.W * R.split,
              ext = (q, a, c) =>
                q && !q.deep && (q.ext = [...(q.ext || []), { u0: a - (q.t0 + q.t1) / 2, u1: c - (q.t0 + q.t1) / 2, v0: R.D, v1: full }]);
            ext(list[i - 1], R.t0, m);
            ext(list[i + 1], m, R.t1);
            R.back = 1;
          }
          if (R.ensuite)
            for (const [q, s] of [
              [list[i - 1], 1],
              [list[i + 1], -1],
            ])
              if (q && R.door !== s) q.suite = (q.suite || []).concat(s);
          F.rooms.push(R);
          b.rooms.push(R);
          if (R.type === 'S') b.stairs.push(R);
          if (!inner) windows(b, G, R);
        });
      }
      G.floors[fi] = F;
      if (fi >= 0) for (const [end, t, sg] of [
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
    // A stair across the end of the hallway
    if (w.endStair) {
      const { nums, len } = w.endStair;
      [...nums, ...(w.endStair.base ? [w.endStair.base] : [])].forEach((num, i) => {
        const fi = i < nums.length ? i : -1;
        const R = {
          num,
          type: 'S',
          wing: G,
          side: 1,
          floor: fi,
          y: b.f0 + fi * b.h,
          W: 2 * cw,
          D: len,
          c: G.at(t1 - len, 0),
          du: [-n[0], -n[1]],
          dv: d,
          dx: 0,
          hall: 1,
        };
        b.rooms.push(R);
        b.stairs.push(R);
      });
      G.stairAt = t1 - len;
    }
    b.wings.push(G);
  }
  for (const z of S.zones || []) {
    let poly = z.poly || (z.box ? null : D.parts[z.part].p);
    if (z.box) {
      const F = frame(z.in),
        [t0, s0, t1, s1] = z.box;
      poly = [
        [t0, s0],
        [t1, s0],
        [t1, s1],
        [t0, s1],
      ].map(([t, s]) => [F.a[0] + F.d[0] * t + F.n[0] * s, F.a[1] + F.d[1] * t + F.n[1] * s]);
    }
    b.zones.push({ ...z, poly, from: z.from || 0, to: z.floors || S.n, curl: z.curl && curl(...z.curl) });
    if (z.rake) {
      // A floor that slopes down towards a stage, level again at a side door
      const { at, sink, r0, r1, door } = z.rake,
        k = (v) => Math.max(0, Math.min(1, v));
      b.sink = sink;
      b.rake = {
        ...z.rake,
        y: (x, q) =>
          b.f0 - sink * (1 - Math.max(k((Math.hypot(x - at[0], q - at[1]) - r0) / (r1 - r0)), k(1.25 - Math.hypot(x - door[0], q - door[1]) / 10))),
      };
    }
  }
  // Halls without a plan are one open space: their side parts get the same floor.
  if (S.zones && !S.wings)
    D.parts.forEach((P, i) => {
      const mid = P.p.reduce((m, q) => [m[0] + q[0] / P.p.length, m[1] + q[1] / P.p.length], [0, 0]);
      if (!P.open && !b.zones.some((z) => z.part === i || inPoly(...mid, z.poly || D.parts[z.part ?? 0].p)))
        b.zones.push({
          kind: b.zones[0].kind,
          plain: 1,
          part: i,
          poly: P.p,
          from: 0,
          to: Math.max(1, Math.min(S.n, Math.floor((P.e - b.f0 + 0.6) / b.h))),
        });
    });
  for (const s of S.solos || []) {
    const [ax, az, bx, bz, hw] = D.parts[s.part].ax,
      m = [(ax + bx) / 2, (az + bz) / 2],
      L = Math.hypot(bx - ax, bz - az),
      v = [m[0] - s.from[0], m[1] - s.from[1]],
      sg = Math.sign(v[1]) || 1;
    const nums = s.nums.map((num, fi) => [num, fi]);
    if (s.base) nums.unshift([s.base, -1]);
    nums.forEach(([num, fi]) => {
      const R = {
          num: num.split(':')[0],
          type: num.split(':')[1] || 't',
          solo: 1,
          side: 1,
          floor: fi,
          y: b.f0 + fi * b.h,
          W: 2 * hw - 0.6,
          D: L - 0.4,
          c: [m[0], s.from[1] + sg * 0.1],
          du: [1, 0],
          dv: [0, sg],
          dx: 0,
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
  // Rooms placed one by one, where a hallway bends or ends: door at (t, s) on a part's axes, facing along dir.
  for (const [fi, num, type, part, t, s, dt, ds, W, Dp, dx = 0] of S.cells || []) {
    const F = frame(part),
      l = Math.hypot(dt, ds),
      dv = [(F.d[0] * dt + F.n[0] * ds) / l, (F.d[1] * dt + F.n[1] * ds) / l],
      R = {
        num,
        type,
        cell: 1,
        side: 1,
        floor: fi,
        y: b.f0 + fi * b.h,
        W,
        D: Dp,
        c: [F.a[0] + F.d[0] * t + F.n[0] * s, F.a[1] + F.d[1] * t + F.n[1] * s],
        du: [dv[1], -dv[0]],
        dv,
        dx,
      };
    b.cells.push(R);
    b.rooms.push(R);
  }
  if (S.apartment) {
    const F = frame(S.apartment.part),
      at = (t, s) => [F.a[0] + F.d[0] * t + F.n[0] * s, F.a[1] + F.d[1] * t + F.n[1] * s];
    b.flat = { at, d: F.d, n: F.n };
    for (const [t, w] of S.apartment.windows) b.winAt.push({ p: at(t, F.hw), n: F.n, w, k: 'L', floor: 0, y: b.f0 });
    for (const [num, name, c, W, D] of FLAT_ROOMS) b.rooms.push({ num, name, type: 'A', flat: 1, side: 1, floor: 0, y: b.f0, W, D, c: at(...c), du: F.d, dv: F.n, dx: 0 });
  }
  // Single flights inside a room, up to the room above it. They climb from v0 to v1, straight towards the hallway.
  for (const r of b.rooms) if (S.roomNames?.[r.num]) r.name = S.roomNames[r.num];
  b.flights = (S.flights || []).map(([num, k, sd, v0, v1]) => {
    const r = b.rooms.find((q) => q.num === num),
      w = 1.1,
      u = sd * (r.W / 2 - 0.06 - w / 2),
      f = { r, k, sd, w, u, v0, v1, y: r.y };
    for (const q of b.rooms) if (q.wing === r.wing && q.side === r.side && (q.floor === k || q.floor === k + 1) && Math.abs(q.t0 - r.t0) < 0.3 && Math.abs(q.t1 - r.t1) < 0.3) q.flight = f;
    return f;
  });
  for (const num in S.lofts || {}) {
    const r = b.rooms.find((q) => q.num === num),
      sd = S.lofts[num];
    r.dx = -sd * (r.W / 2 - 0.75); // the door is beside the flight
    b.flights.push((r.flight = loftFlight(r, sd, b)));
  }
  for (const r of b.stairs)
    if (!r.plan) {
      r.base = !b.stairs.some((q) => q.floor === r.floor - 1 && Math.hypot(q.c[0] - r.c[0], q.c[1] - r.c[1]) < 0.3); // nothing below it
      r.last = r.floor === b.n - 1 || (b.low && !b.stairs.some((q) => q.floor === r.floor + 1 && Math.hypot(q.c[0] - r.c[0], q.c[1] - r.c[1]) < 0.3)); // no flight going up
    }
  if (S.cellar) {
    b.low = 1;
    b.cellar = (S.cellar === 'ug' ? bar : cellar)(b, addPlan);
  }
  for (const d of S.doors || []) {
    const r = d.room && b.rooms.find((q) => q.num === d.room);
    if (r) r.way = 1;
    b.doorAt.push({ p: r ? r.wing.at((r.t0 + r.t1) / 2 + (d.du || 0), r.side * r.out) : d.at, n: r && r.dv, w: d.w, glass: d.glass, main: d.main, floor: d.floor, fill: d.fill });
  }
  for (const d of S.doorsClosed || []) b.doorAt.push({ p: d, w: 2, closed: 1 });
  if (S.called) for (const r of b.rooms) if (S.called[r.num]) r.name = S.called[r.num];
  return b;
}

// Where the hallway door sits along a room: at a side in narrow rooms, where a closet takes the other half, else in the middle.
function doorAt(R) {
  const e = R.W / 2 - 0.68;
  if (R.door) return R.door * Math.max(0, e);
  if (R.type === 's' && R.W > 2.3 && R.W < 3.6) return (Math.round(R.t0 * 3) % 2 ? 1 : -1) * e;
  return 0;
}

function windows(b, G, R) {
  const T = R.type,
    m = (R.t0 + R.t1) / 2,
    put = (t, w, k) => b.winAt.push({ p: G.at(t, R.side * R.out), n: R.dv, w, k, floor: R.floor, y: R.y });
  if (T === 'E' && R.floor === 0) {
    b.doorAt.push({ p: G.at(m, R.side * R.out), n: R.dv, w: 1.7, main: 1 });
    if (R.W > 7) {
      put(m - R.W * 0.33, 1.3, T);
      put(m + R.W * 0.33, 1.3, T);
    }
    return;
  }
  if (T === 'V' || T === 'X' || T === 'Y' || (R.ensuite && R.deep)) return;
  if (T === 'S') return put(m, 1, 'S');
  if (T === 'b' && !R.deep) return put(m, 0.8, 'b');
  if (T === 'L' && b.spec.tall?.pane) {
    // glass from wall to wall
    const n = Math.max(2, Math.round(R.W / 1.4));
    for (let i = 0; i < n; i++) put(R.t0 + (R.W * (i + 0.5)) / n, R.W / n - 0.28, 'pane');
    return;
  }
  const wide = b.spec.wide,
    one = wide ? 2.7 : { s: 1.15, d: 1.8, t: 1.8 }[T] || 1.5,
    step = wide ? 4.3 : T === 't' ? 2.6 : 3,
    n = Math.max(1, Math.round(R.W / step));
  for (let i = 0; i < n; i++) put(R.t0 + (R.W * (i + 0.5)) / n, Math.min(one, R.W / n - 0.5), T);
}

// Which building (if any) covers this point, and what floor heights are walkable there.
export function floorsAt(b, x, z, out) {
  let hit = false;
  if (b.cellar) floorsAt(b.cellar, x, z, out);
  if (b.plan) planFloors(b, x, z, out);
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
      if (!r.last) out.push(b.f0 + (k + 0.5) * H);
    } else {
      const f = (v - near) / run;
      if (!r.last) out.push(b.f0 + (u < 0 ? k + f * 0.5 : k + 1 - f * 0.5) * H);
    }
    if (r.last) for (let i = k + 1; i < b.n; i++) out.push(b.f0 + i * H); // the stair ends here, rooms go on above
    hit = true;
  }
  if (hit || b.plan) return;
  for (const { curl: c } of b.zones)
    if (c?.open(x, z)) {
      const f = c.climb(x, z);
      out.push(f == null ? b.f0 : b.f0 + f * b.h);
      return;
    }
  for (const f of b.flights) {
    const px = x - f.r.c[0],
      pz = z - f.r.c[1],
      v = px * f.r.dv[0] + pz * f.r.dv[1];
    if (f.loft && onLoft(f, x, z)) out.push(f.top);
    if (Math.abs(px * f.r.du[0] + pz * f.r.du[1] - f.u) > f.w / 2 || v > f.v0 || v < f.v1) continue;
    if (out[out.length - 1] === f.top) out.pop();
    for (let k = 0; k < b.n; k++) if (k !== f.k + 1) out.push(k === f.k ? f.y + ((f.v0 - v) / (f.v0 - f.v1)) * b.h : b.f0 + k * b.h);
    return;
  }
  if (b.rake) return void out.push(b.rake.y(x, z));
  for (let k = -(b.low || 0); k < b.n; k++) out.push(b.f0 + k * b.h);
}
// y: how high you are; under a box that hangs on the wall you are still outside
export const inside = (b, x, z, y = 1e9) => b.data.parts.some((p) => !p.open && !(p.hang > y + 1) && inPoly(x, z, p.p));
export function roomAt(b, x, z, y) {
  if (b.cellar && y < b.f0 - 1.1) return { ...roomAt(b.cellar, x, z, y), floor: -1 };
  const fi = Math.max(-(b.low || 0), Math.min(b.n - 1, Math.round((y - b.f0) / b.h - 0.2)));
  for (const r of b.rooms) {
    if (r.floor !== fi) continue;
    const px = x - r.c[0],
      pz = z - r.c[1],
      u = px * r.du[0] + pz * r.du[1],
      v = px * r.dv[0] + pz * r.dv[1];
    if ((Math.abs(u) <= r.W / 2 && v >= 0 && v <= r.D) || r.ext?.some((e) => u >= e.u0 && u <= e.u1 && v >= e.v0 && v <= e.v1))
      return { floor: fi, room: r };
  }
  return { floor: fi };
}
