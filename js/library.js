// Builds the inside of the libraries from library-plans.js: walls, glass, floors with openings, stairs, then the furniture of each floor.
import { TONE, col, shade } from './interior-kit.js';
import { inPoly } from './geo.js';
import { DIR, boxes, doorsOf, within } from './library-plans.js';
import { doorway, stairs, turn } from './interior.js';
import { LOOK, furnishFloor, furnishRoom } from './library-rooms.js';
import { houseFlight } from './house-rooms.js';

const T = 0.055, // half a partition
  IN = 0.315, // thickness of the outside walls
  CEIL = [1.16, 1.14, 1.08];

export function* library(kit, open) {
  const { b } = kit,
    P = b.plan,
    S = (kit.S = { ...kit.S, ...LOOK[b.key] });
  for (let k = b.low ? -b.low : 0; k < b.n; k++) {
    open(k);
    b.area = P.levels[k]?.area; // the parts of the building this floor has, if not all
    const L = floorPlan(b, k),
      y = b.f0 + k * b.h,
      F = { b, k, L, S, y, ct: L.ct || b.h - 0.25, rooms: L.rooms, inside: (x, z) => footAt(b, L, x, z) };
    const lines = wallLines(F);
    decks(kit, F, lines);
    yield;
    for (const l of lines) {
      wall(kit, F, l);
      yield;
    }
    yield* lining(kit, F, lines);
    for (const r of b.rooms.filter((q) => q.floor === k && 'SV'.includes(q.type))) {
      if (r.last && P.lid) kit.CT = P.lid;
      if (r.type === 'S') {
        r.flip = Math.sign(r.du[0] * r.dv[1] - r.du[1] * r.dv[0]);
        // under a roof that is lower than a full storey
        const CT = kit.CT;
        if (P.pits && r.last) kit.CT = F.ct;
        stairs(kit, r);
        kit.CT = CT;
      }
      yield;
    }
    for (const v of L.voids) if (v[5] === 'rail') for (const s of v[4]) rail(kit, F, sideLine(v, s));
    for (const f of P.flights || []) if (f.k === k) (b.spec.house ? houseFlight : flight)(kit, F, f);
    for (const [q, h] of L.decks) deckEdge(kit, F, q, h);
    kit.seed('lib' + k);
    for (const r of L.rooms)
      if (r.name && !r.staff) {
        furnishRoom(kit, F, r);
        yield;
      }
    yield* furnishFloor(kit, F);
  }
}

const covers = (b, x, z) => (b.area ? b.area.some((q) => within(q, x, z)) : b.plan.boxes ? b.data.parts.some((q) => inPoly(x, z, q.p)) : boxes(b).some((q) => within(q, x, z)));
const footAt = (b, L, x, z) => (L.foot ? L.foot.some((q) => within(q, x, z)) : covers(b, x, z));
function floorPlan(b, k) {
  const L = b.plan.levels[k] || {},
    rooms = L.rooms.map(([num, name, at, doors, o = {}]) => ({ num, name, at, doors: doorsOf(doors), ...o }));
  for (const s of b.plan.shafts)
    if (k >= s.from && k <= s.to)
      rooms.push({
        at: s.at,
        shaft: 1,
        lift: s.lift,
        doors: s.lift ? [{ side: s.enter, u: 0, w: 1.1, lift: 1 }] : [{ side: s.enter, u: 0, w: (DIR[s.enter][0] ? s.at[3] - s.at[1] : s.at[2] - s.at[0]) - 0.34, bare: 1 }],
        tall: k < s.to,
      });
  for (const r of rooms)
    for (const d of r.doors)
      if ((r.shaft && r.name == null) || !d.u) d.u = DIR[d.side][0] ? (r.at[1] + r.at[3]) / 2 : (r.at[0] + r.at[2]) / 2;
  return { ct: L.ct, foot: L.foot, voids: L.voids || [], decks: L.decks || [], rooms };
}
const sideLine = (q, s) => {
  const [x0, z0, x1, z1] = q;
  return { N: [x0, z0, x1, z0], S: [x0, z1, x1, z1], W: [x0, z0, x0, z1], E: [x1, z0, x1, z1] }[s];
};
export const roomOf = (F, x, z) => F.rooms.find((r) => within(r.at, x, z));

// Sides of rooms become wall lines; two rooms side by side share one. axis 0: the wall runs along x at z = c.
function wallLines(F) {
  const lines = [],
    put = (axis, c, a, e, o) => {
      let l = lines.find((q) => q.axis === axis && Math.abs(q.c - c) < 0.28 && q.pieces.some((p) => p.a < e + 0.4 && p.e > a - 0.4));
      if (!l) lines.push((l = { axis, c, pieces: [], doors: [] }));
      l.pieces.push({ a, e, ...o });
      return l;
    },
    { b, L } = F;
  for (const r of F.rooms) {
    const [x0, z0, x1, z1] = r.at,
      m = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const s of 'NESW') {
      if (r.open?.includes(s)) continue;
      const [a0, c0, a1, c1] = sideLine(r.at, s),
        d = DIR[s],
        axis = d[0] ? 1 : 0;
      if (!L.foot && !F.inside(m[0] + d[0] * ((x1 - x0) / 2 + 0.7), m[1] + d[1] * ((z1 - z0) / 2 + 0.7))) continue; // the outside wall
      const l = put(axis, axis ? a0 : c0, axis ? c0 : a0, axis ? c1 : a1, { glass: r.glass?.includes(s), tall: r.tall, panes: axis ? null : r.panes });
      for (const o of r.doors) if (o.side === s) l.doors.push({ ...o, r, s });
    }
  }
  for (const v of F.L.voids)
    if (v[5] === 'glass')
      for (const s of v[4]) {
        const [x0, z0, x1, z1] = sideLine(v, s),
          axis = DIR[s][0] ? 1 : 0;
        put(axis, axis ? x0 : z0, axis ? z0 : x0, axis ? z1 : x1, { glass: 1 });
      }
  if (b.spec.house) {
    // a wall ends in the middle of the one it meets, or its end would show on the other side
    const meet = (l, u) => lines.find((q) => q.axis !== l.axis && Math.abs(q.c - u) < 0.3 && q.pieces.some((p) => p.a < l.c + 0.3 && p.e > l.c - 0.3))?.c ?? u;
    for (const l of lines) for (const p of l.pieces) [p.a, p.e] = [meet(l, p.a), meet(l, p.e)];
  }
  for (const l of lines) {
    // stop at the inner face of the outside walls
    const pt = (u) => (l.axis ? [l.c, u] : [u, l.c]);
    for (const p of l.pieces) {
      if (!L.foot && !F.inside(...pt(p.a - 0.45))) p.a = Math.max(p.a, edgeOf(b, pt, p.a, -1) + IN);
      if (!L.foot && !F.inside(...pt(p.e + 0.45))) p.e = Math.min(p.e, edgeOf(b, pt, p.e, 1) - IN);
    }
    const cuts = [...new Set(l.pieces.flatMap((p) => [p.a, p.e, ...(p.panes || []).flat()]))].sort((p, q) => p - q);
    l.runs = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const [a, e] = [cuts[i], cuts[i + 1]],
        m = (a + e) / 2,
        on = l.pieces.filter((p) => p.a < m && p.e > m);
      if (!on.length || e - a < 0.02) continue;
      const glass = on.some((p) => p.glass || p.panes?.some((q) => m > q[0] && m < q[1])),
        tall = on.some((p) => p.tall),
        last = l.runs.at(-1);
      if (last && last.glass === glass && last.tall === tall && Math.abs(last.e - a) < 0.02) last.e = e;
      else l.runs.push({ a, e, glass, tall });
    }
  }
  return lines;
}
const edgeOf = (b, pt, u, s) => {
  // where the building ends along this line, near u
  for (let t = -0.5; t < 0.6; t += 0.05) if (!covers(b, ...pt(u + s * t))) return u + s * (t - 0.05);
  return u;
};

// Is this point over an opening in the floor?
const hangs = (F, x, z) => F.L.voids.some((q) => within(q, x, z));
// Wall colour towards a point
function finish(F, x, z) {
  const r = roomOf(F, x, z);
  return (r && !r.shaft && r.wall) || F.S.wall;
}
function wall(kit, F, l) {
  const { b, S, y } = F,
    P = l.axis ? (u, o = 0) => [l.c + o, u] : (u, o = 0) => [u, l.c + o],
    N = (s) => (l.axis ? [s, 0] : [0, s]);
  for (const d of l.doors) {
    d.top = y + (d.w > 1.25 ? 2.35 : 2.12);
    // both rooms may ask for the same door
    const [cx, cz] = P(d.u),
      n = DIR[d.s];
    const r = { c: [cx, cz], dv: [-n[0], -n[1]], du: [-n[1], n[0]], dx: 0, y, type: 'Q', num: '', flip: 1 };
    if (d.lift) {
      const f = kit.at(r, 0, -T - 0.005, Math.PI);
      f.box(-0.62, 0, 0, 0.62, 2.18, 0.05, '#8c9094', 'steelcube');
      f.box(-0.54, 0, 0.05, -0.004, 2.1, 0.06, '#b4b8bb', 'steelcube').box(0.004, 0, 0.05, 0.54, 2.1, 0.06, '#b4b8bb', 'steelcube');
      f.box(0.76, 1.0, 0, 0.86, 1.22, 0.015, '#9a9ea1', 'steelcube').box(0.79, 1.13, 0.015, 0.83, 1.17, 0.02, [1.4, 1.1, 0.5], 'glowcube');
      if (kit.build) kit.signs.push({ p: f.p(0, 0.02), y: y + 2.36, n: [n[0], n[1]], w: 0.9, h: 0.2, text: 'Elevator', fg: '#3a3530' });
      continue;
    }
    const f = kit.at(r, 0, 0, 0);
    if (d.closed) {
      f.add('doorFrame', { k: S.trim });
      f.box(-0.45, 0, -0.03, 0.45, 2.06, 0.03, S.trim, 'woodcube');
      for (const s of [-1, 1]) f.box(0.32, 0.98, s * 0.03, 0.4, 1.02, s * 0.09, '#b9bcbf', 'steelcube');
    } else if (d.w < 1.25) {
      if (d.bare) {
        for (const s of [-1, 1]) f.box(s * (d.w / 2 + 0.03) - 0.05, 0, -0.08, s * (d.w / 2 + 0.03) + 0.05, d.top - y + 0.08, 0.08, S.trim, 'woodcube');
        f.box(-d.w / 2 - 0.08, d.top - y, -0.08, d.w / 2 + 0.08, d.top - y + 0.1, 0.08, S.trim, 'woodbar');
      } else if (!d.glass) doorway(kit, { ...r, type: 'O' }, b, S);
      else {
        f.add('doorFrame', { k: S.trim });
        leaf(kit, f.at(0.45, 0, 0.03, -Math.PI / 2 + 0.1), 0.88, 2.04, S);
      }
    } else {
      const g = d.w / 2,
        h = d.top - y,
        big = d.r.name === 'Reading Room',
        e = big ? 0.2 : 0.07;
      for (const s of [-1, 1]) f.box(s * g - e, 0, -0.1, s * g + e, h + e, 0.1, S.trim, 'woodcube');
      f.box(-g - e, h, -0.1, g + e, h + 2 * e, 0.1, S.trim, 'woodbar');
      if (d.glass) for (const s of [-1, 1]) leaf(kit, f.at(s * (g - 0.06), 0, 0.06, s > 0 ? -Math.PI / 2 + 0.1 : -Math.PI / 2 - 0.1), g - 0.08, h - 0.04, S);
    }
    // the name of the room beside its door
    if (d.r.name && kit.build && !d.bare) {
      const text = b.spec.house ? d.r.num : [d.r.num, d.r.name].filter(Boolean).join('\n'),
        s = [1, -1].find((q) => !l.doors.some((o) => o !== d && Math.abs(o.u - d.u - q * (d.w / 2 + 0.45)) < o.w / 2 + 0.3)) || 1,
        u = d.u + s * (d.w / 2 + 0.42),
        p = P(u, 0);
      kit.signs.push({ p: [p[0] + n[0] * 0.075, p[1] + n[1] * 0.075], y: y + 1.55, n, w: b.spec.house ? 0.2 : 0.42, h: d.r.num && !b.spec.house ? 0.24 : 0.12, text, bg: '#2a2622', fg: '#fff', font: '600 1px sans-serif' });
    }
  }
  const crossing = (u) => kit.lines?.some((q) => q !== l && q.axis !== l.axis && Math.abs(q.c - u) < 0.2);
  for (const r of l.runs) {
    const holes = l.doors
        .filter((d) => !d.lift && d.u > r.a && d.u < r.e)
        .map((d) => ({ u0: d.u - d.w / 2 - r.a, u1: d.u + d.w / 2 - r.a, y0: y - 1, y1: d.top, closed: d.closed }))
        .concat((l.axis || Math.abs(l.c - 0.8) > 0.1 ? [] : b.slots || []).map((q) => ({ u0: q.c - q.w / 2 - r.a, u1: q.c + q.w / 2 - r.a, y0: q.y0, y1: q.y1, closed: 1 }))),
      top = y + (r.tall ? b.h : F.ct),
      L = r.e - r.a;
    let a = 0;
    for (const h of holes.filter((h) => !h.closed).sort((p, q) => p.u0 - q.u0)) {
      if (h.u0 - a > 0.03) kit.solid(P(r.a + a), P(r.a + h.u0), y, y + F.ct);
      a = h.u1;
    }
    if (L - a > 0.03) kit.solid(P(r.a + a), P(r.e), y, y + F.ct);
    if (!kit.build) continue;
    if (r.glass) glass(kit, F, P, r, holes, l);
    else
      for (const s of [-1, 1]) {
        // the colour changes where another room begins
        const cut = [r.a, ...new Set([...F.rooms.map((q) => q.at), ...F.L.voids].flatMap((q) => (l.axis ? [q[1], q[3]] : [q[0], q[2]])).filter((u) => u > r.a + 0.1 && u < r.e - 0.1)), r.e].sort((p, q) => p - q);
        let from = 0;
        for (let i = 1; i < cut.length; i++) {
          const tone = (j) => finish(F, ...P((cut[j - 1] + cut[j]) / 2, s * 0.35));
          const over = (j) => hangs(F, ...P((cut[j - 1] + cut[j]) / 2, s * 0.6));
          if (i < cut.length - 1 && tone(i) === tone(i + 1) && over(i) === over(i + 1)) continue;
          const u0 = cut[from] - (from ? 0 : T),
            u1 = cut[i] + (i === cut.length - 1 ? T : 0),
            hs = holes.map((h) => ({ ...h, u0: h.u0 + r.a - u0, u1: h.u1 + r.a - u0 }));
          // over an opening the wall runs down past the edge of the floor
          kit.face('plaster', P(u0, s * T), P(u1, s * T), N(s), over(i) ? y - b.h + (b.plan.levels[F.k - 1]?.ct || b.h - 0.25) : y, top, col(tone(i)), { holes: hs, lo: over(i) ? 0 : 1 });
          if (hangs(F, ...P((u0 + u1) / 2, s * 0.6))) {
            from = i;
            continue;
          }
          kit.skirt(P(u0, s * T), P(u1, s * T), N(s), y, col(S.base), hs);
          if (S.rail) kit.skirt(P(u0, s * T), P(u1, s * T), N(s), y + 0.86, col(S.rail), hs.filter((h) => h.y0 < y + 0.8).map((h) => ({ ...h, y0: 0 })), 0.09);
          from = i;
        }
      }
    // ends that stand free
    if (!r.glass)
      for (const [u, s] of [
        [r.a, -1],
        [r.e, 1],
      ]) {
        const d = l.axis ? [0, s] : [s, 0],
          t = b.spec.house ? T - 0.012 : T; // behind the face of the wall it meets
        kit.face('plaster', P(u + s * t, -T), P(u + s * t, T), d, y, top, col(S.wall));
      }
  }
}
// A glazed door leaf, hinged at the frame's origin, reaching along +x
function leaf(kit, f, w, h, S) {
  const k = S.glassK || S.trim,
    m = !S.glassK ? 'woodcube' : 'cube';
  f.box(0, 0, -0.02, 0.07, h, 0.02, k, m).box(w - 0.07, 0, -0.02, w, h, 0.02, k, m);
  f.box(0.07, 0, -0.02, w - 0.07, 0.16, 0.02, k, m).box(0.07, h - 0.08, -0.02, w - 0.07, h, 0.02, k, m);
  f.box(w - 0.14, 0.9, 0.02, w - 0.11, 1.2, 0.06, '#c9cccf', 'steelcube');
  pane(kit, f.p(0.07), f.p(w - 0.07), f.y + 0.16, f.y + h - 0.08);
  const p = f.p(0),
    q = f.p(w);
  kit.solids?.screen?.(...p, ...q, f.y, f.y + h);
}
function pane(kit, p, q, y0, y1, k = [1, 1, 1], m = 'glass') {
  if (!kit.build) return;
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  kit
    .buf(m)
    .quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l], [0, y0, l, y0, l, y1, 0, y1], k);
}
function glass(kit, F, P, r, holes, l) {
  const { y, S } = F,
    top = y + F.ct,
    f = kit.frame(...[P(0)[0], y, P(0)[1]], l.axis ? -Math.PI / 2 : 0), // +x runs along the wall
    k = S.glassK || S.trim;
  let a = r.a;
  const bar = (u0, u1, y0, y1, t = 0.035) => f.box(u0, y0 - y, -t, u1, y1 - y, t, k, !S.glassK ? 'woodcube' : 'cube'),
    bay = (u0, u1, y0, y1) => {
      const n = Math.max(1, Math.round((u1 - u0) / 1.35));
      if (u1 - u0 < 0.05) return;
      pane(kit, P(u0), P(u1), y0, y1);
      for (let i = 1; i < n; i++) bar(u0 + ((u1 - u0) * i) / n - 0.018, u0 + ((u1 - u0) * i) / n + 0.018, y0, y1);
    };
  bar(r.a - T, r.e + T, top - 0.09, top, 0.05);
  for (const u of [r.a, r.e]) bar(u - 0.05, u + 0.05, y, top, 0.05);
  for (const h of [...holes, null].sort((p, q) => (p ? p.u0 : 1e9) - (q ? q.u0 : 1e9))) {
    const u1 = h ? r.a + h.u0 : r.e;
    if (u1 - a > 0.05) {
      bay(a, u1, y + 0.1, top - 0.09);
      bar(a, u1, y, y + 0.1, 0.045);
    }
    if (h) {
      bay(r.a + h.u0, r.a + h.u1, h.y1 + 0.08, top - 0.09);
      a = r.a + h.u1;
    }
  }
}
// Glass balustrade along the edge of an opening
function rail(kit, F, [x0, z0, x1, z1], frosted) {
  const { y } = F,
    p = [x0, z0],
    q = [x1, z1],
    L = Math.hypot(x1 - x0, z1 - z0);
  kit.solid(p, q, y, y + 1.15);
  if (!kit.build || L < 0.1) return;
  kit.keep = true;
  pane(kit, p, q, y + 0.06, y + 1.02, [1, 1, 1], frosted ? 'frost' : 'glass');
  kit.beam([p[0], y + 1.04, p[1]], [q[0], y + 1.04, q[1]], 0.06, 0.05, frosted ? '#cfd2d0' : TONE.honey, frosted ? 'steelcube' : 'woodcube');
  kit.beam([p[0], y + 0.04, p[1]], [q[0], y + 0.04, q[1]], 0.05, 0.06, '#9a9d9f', 'steelcube');
  const n = Math.max(1, Math.round(L / 1.5));
  for (let i = 0; i <= n; i++) kit.beam([x0 + ((x1 - x0) * i) / n, y, z0 + ((z1 - z0) * i) / n], [x0 + ((x1 - x0) * i) / n, y + 1.04, z0 + ((z1 - z0) * i) / n], 0.035, 0.035, '#9a9d9f', 'steelcube');
  kit.keep = false;
}

// Floors and ceilings: the storey is cut along every edge, then cells of the same finish are joined into strips.
function decks(kit, F, lines) {
  if (!kit.build) return;
  const { b, k, L, S, y } = F,
    foot = L.foot || b.area || boxes(b),
    up = b.plan.levels[k + 1],
    flights = (b.plan.flights || []).filter((f) => f.k === k - 1).map((f) => f.at),
    over = (b.plan.flights || []).filter((f) => f.k === k).map((f) => f.at),
    areas = S.areas?.[k] || [],
    shafts = L.rooms.filter((r) => r.shaft && !r.lift).map((r) => r.at),
    all = [...foot, ...L.voids, ...(up?.voids || []), ...flights, ...over, ...areas.map((a) => a[1]), ...L.rooms.map((r) => r.at), ...L.decks.map((d) => d[0])],
    cut = (i) => [...new Set(all.flatMap((q) => [q[i], q[i + 2]]).map((v) => Math.round(v * 50) / 50))].sort((p, q) => p - q),
    X = cut(0),
    Z = cut(1),
    any = (list, x, z) => list.some((q) => within(q, x, z)),
    sheet = (what, h, face, tint) => {
      for (let j = 0; j < Z.length - 1; j++) {
        let from = 0,
          was = null;
        const z = (Z[j] + Z[j + 1]) / 2;
        for (let i = 0; i <= X.length - 1; i++) {
          const m = i < X.length - 1 && any(foot, (X[i] + X[i + 1]) / 2, z) ? what((X[i] + X[i + 1]) / 2, z) : null,
            // a strip ends where the building beside it does
            key = m && [m[0], m[1], m[2] || 0, any(foot, (X[i] + X[i + 1]) / 2, Z[j] - 0.2), any(foot, (X[i] + X[i + 1]) / 2, Z[j + 1] + 0.2)].join('|');
          if (key === was) continue;
          if (was) {
            const [mat, c, dy = 0] = was.split('|'),
              e = h + +dy,
              q = [X[from], Z[j], X[i], Z[j + 1]];
            // a little short of the outside walls, so that no floor shows on the facade
            const g = [
              foot.some((f) => Math.abs(f[0] - q[0]) < 0.05 && within(f, f[0] + 0.1, z)) && !any(foot, q[0] - 0.2, z) ? 0.1 : 0,
              foot.some((f) => Math.abs(f[1] - q[1]) < 0.05) && !any(foot, (q[0] + q[2]) / 2, q[1] - 0.2) ? 0.1 : 0,
              foot.some((f) => Math.abs(f[2] - q[2]) < 0.05) && !any(foot, q[2] + 0.2, z) ? 0.1 : 0,
              foot.some((f) => Math.abs(f[3] - q[3]) < 0.05) && !any(foot, (q[0] + q[2]) / 2, q[3] + 0.2) ? 0.1 : 0,
            ];
            const [x0, z0, x1, z1] = [q[0] + g[0], q[1] + g[1], q[2] - g[2], q[3] - g[3]];
            kit.buf(mat).quad([x0, e, z0], [x1, e, z0], [x1, e, z1], [x0, e, z1], [0, face, 0], [x0, z0, x1, z0, x1, z1, x0, z1], c === '-' ? tint : c.split(',').map(Number));
          }
          was = key;
          from = i;
        }
      }
    };
  sheet(
    (x, z) => {
      if (any(L.voids, x, z) || any(shafts, x, z) || any(flights, x, z)) return null;
      const r = roomOf(F, x, z),
        a = areas.find((q) => within(q[1], x, z)),
        d = L.decks.find((q) => within(q[0], x, z));
      if (r?.shaft && !r.lift) return null;
      const own = r && !r.staff && r.floor;
      return [own || a?.[0] || S.floor, (own ? r.floorK : a ? a[2] : S.floorK) || '-', d ? d[1] : 0];
    },
    y,
    1,
    [1, 1, 1],
  );
  sheet(
    (x, z) => {
      if (any(shafts, x, z) || any(over, x, z)) return null;
      if (!up?.foot && any(up?.voids || [], x, z)) return null;
      return [S.ceil || 'grid', '-'];
    },
    y + F.ct,
    -1,
    CEIL,
  );
  // where the outline is not square: the same floor and ceiling out to the walls, a finger's breadth behind
  if (b.plan.boxes)
    for (const i of b.plan.outline) {
      const q = b.data.parts[i];
      if (q.e < y + 2.2) continue;
      const own = shafts.filter((h) => inPoly((h[0] + h[2]) / 2, (h[1] + h[3]) / 2, q.p)),
        ring = (list) =>
          own.concat(list || []).map(([x0, z0, x1, z1]) => [
            [x0, z0],
            [x1, z0],
            [x1, z1],
            [x0, z1],
          ]);
      kit.buf(S.floor).poly(q.p, y - 0.02, true, S.floorK || [1, 1, 1], 1, ring(L.voids));
      kit.buf(S.ceil || 'grid').poly(q.p, y + F.ct + 0.02, false, CEIL, 1, ring(up?.voids));
    }
  // edges of the floor round an opening, seen from below
  for (const q of [...L.voids, ...flights])
    for (const s of 'NESW') {
      const [x0, z0, x1, z1] = sideLine(q, s),
        d = DIR[s],
        m = [(x0 + x1) / 2 + d[0] * 0.2, (z0 + z1) / 2 + d[1] * 0.2];
      if (any(L.voids, ...m) || !any(foot, m[0] + d[0] * 0.5, m[1] + d[1] * 0.5)) continue;
      kit.face('plaster', [x0, z0], [x1, z1], [-d[0], -d[1]], y - (b.h - (b.plan.levels[k - 1]?.ct || b.h - 0.25)), y, col('#ece7da'), { lo: 0, hi: 0 });
    }
}

// The inner side of the outside walls, with window frames; tall windows are cut by the floors
function* lining(kit, F, lines) {
  const { b, k, S, y, L } = F;
  if (!kit.build || L.foot) return;
  const top = y + (k === b.n - 1 && b.plan.lid ? b.plan.lid : b.plan.pits && k === b.n - 1 ? F.ct + 0.05 : b.h);
  for (const s of b.segs) {
    if (s.y0 != null && s.y0 > y + 0.5) continue;
    if (b.area && s.y1 < y + 1.2) continue; // the wall of a lower part
    const at = (u, o) => [s.a[0] + s.d[0] * u - s.n[0] * o, s.a[1] + s.d[1] * u - s.n[1] * o],
      n = [-s.n[0], -s.n[1]],
      long = s.d[0] ? 0 : 1,
      open = s.open
        .filter((o) => o.y1 > y + 0.3 && o.y0 < y + F.ct - 0.15)
        .map((o) => ({ o, u0: o.u - o.w / 2, u1: o.u + o.w / 2, y0: o.type === 'win' ? Math.max(o.y0, y + 0.1) : y - 1, y1: Math.min(o.y1, y + F.ct - 0.06) })),
      // at an inner corner the wall runs on, at an outer one it stops
      ext = (e, g) => (covers(b, e[0] + s.d[0] * g * 0.6 - s.n[0] * 0.15, e[1] + s.d[1] * g * 0.6 - s.n[1] * 0.15) ? 0.36 : -0.24),
      u0 = -(b.plan.boxes ? turn(b, s, 0) : ext(s.a, -1)),
      u1 = s.L + (b.plan.boxes ? turn(b, s, 1) : ext(s.b, 1)),
      cuts = [u0, ...lines.filter((l) => l.axis !== long).map((l) => (l.c - s.a[long]) * s.d[long]).filter((u) => u > u0 + 0.2 && u < u1 - 0.2), u1].sort((p, q) => p - q);
    let from = 0;
    const tone = (i) => finish(F, ...at((cuts[i - 1] + cuts[i]) / 2, 0.8));
    for (let i = 1; i < cuts.length; i++) {
      if (i < cuts.length - 1 && tone(i) === tone(i + 1)) continue;
      const a = cuts[from],
        hs = open.map((h) => ({ u0: h.u0 - a, u1: h.u1 - a, y0: h.y0, y1: h.y1 }));
      kit.face('plaster', at(a, IN), at(cuts[i], IN), n, y, top, col(tone(i)), { holes: hs });
      if (!hangs(F, ...at((a + cuts[i]) / 2, 0.8))) kit.skirt(at(a, IN), at(cuts[i], IN), n, y, col(S.base), hs);
      from = i;
    }
    for (const h of open) {
      const f = kit.frame(...[at(h.o.u, IN)[0], h.y0, at(h.o.u, IN)[1]], Math.atan2(n[0], n[1])),
        w = h.o.w / 2,
        H = h.y1 - h.y0,
        e = 0.075,
        k = S.frame || S.trim,
        deep = h.o.type === 'win' ? 0.02 : IN;
      if (h.o.type === 'gap') {
        const g = f.at(0, y - h.y0, 0),
          H2 = h.y1 - y;
        for (const q of [-1, 1]) g.box(q * w - 0.05, 0, -IN - 0.04, q * w + 0.05, H2 + 0.05, 0.02, k, 'woodcube');
        g.box(-w - 0.05, H2, -IN - 0.04, w + 0.05, H2 + 0.09, 0.02, k, 'woodbar').box(-w, -0.04, -IN - 0.04, w, 0.004, 0.02, '#8d877c');
        continue;
      }
      for (const q of [-1, 1]) f.box(q * (w + e / 2) - e / 2, h.o.type === 'win' ? 0 : 1, -deep, q * (w + e / 2) + e / 2, H + e, 0.022, k, 'woodcube');
      f.box(-w - e, H, -deep, w + e, H + e + 0.02, 0.026, k, 'woodbar');
      if (h.o.type === 'win') f.box(-w - e - 0.03, -0.05, -deep, w + e + 0.03, 0, 0.06, k, 'woodbar');
    }
    yield;
  }
}

// A single straight flight
function flight(kit, F, f) {
  const { b, S, y } = F,
    H = b.h,
    [dx, dz] = DIR[f.up],
    [x0, z0, x1, z1] = f.at,
    len = dx ? x1 - x0 : z1 - z0,
    w = (dx ? z1 - z0 : x1 - x0) / 2,
    foot = [dx ? (dx > 0 ? x0 : x1) : (x0 + x1) / 2, dz ? (dz > 0 ? z0 : z1) : (z0 + z1) / 2],
    g = kit.frame(foot[0], y, foot[1], Math.atan2(dx, dz)),
    n = Math.round(H / 0.175);
  kit.keep = true;
  for (let i = 0; i < n; i++) {
    const h = ((i + 1) / n) * H,
      z = (len * i) / n;
    g.box(-w + 0.04, h - 0.05, z, w - 0.04, h, z + len / n + 0.03, S.tread || '#a9a49a').box(-w + 0.04, h - 0.012, z - 0.012, w - 0.04, h + 0.003, z + 0.035, '#2b2a2c');
  }
  for (const s of [-1, 1]) {
    g.beam([s * w, -0.02, 0], [s * w, H - 0.02, len], 0.05, 0.3, '#c9ccca', 'steelcube');
    g.beam([s * w, 0.93, 0], [s * w, H + 0.93, len], 0.05, 0.05, '#b4b8bb', 'steelcube');
    if (kit.build)
      kit.buf(b.key === 'timken' ? 'frost' : 'glass').quad(
        ...[
          [0, 0.12],
          [len, H + 0.12],
          [len, H + 0.88],
          [0, 0.88],
        ].map(([v, h]) => {
          const p = g.p(s * w, v);
          return [p[0], y + h, p[1]];
        }),
        [Math.cos(g.th) * s, 0, -Math.sin(g.th) * s],
        [0, 0, len, H, len, H + 0.8, 0, 0.8],
        [1, 1, 1],
      );
    kit.solid(g.p(s * w, 0.05), g.p(s * w, len), y + 0.2, y + H + 1);
  }
  kit.keep = false;
  // nobody walks under the low part or off the top end
  kit.solid(g.p(-w, len), g.p(w, len), y, y + H - 0.4);
}
// The step up to a raised part of the floor
function deckEdge(kit, F, q, h) {
  const { y, S } = F;
  for (const s of 'NESW') {
    const [x0, z0, x1, z1] = sideLine(q, s),
      d = DIR[s];
    if (!F.inside((x0 + x1) / 2 + d[0] * 0.5, (z0 + z1) / 2 + d[1] * 0.5)) continue;
    if (kit.build) kit.face('plaster', [x0, z0], [x1, z1], d, y, y + h, col('#6d6a5c'), { lo: 0.4, hi: 0 });
    kit.beam([x0, y + h - 0.012, z0], [x1, y + h - 0.012, z1], 0.07, 0.035, S.trim, 'woodcube');
  }
}
export { rail, pane, sideLine, shade };
