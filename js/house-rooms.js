// What stands in the rooms of the student houses. Things go along the walls, one after the other, wherever there is space that is
// not in front of a door, on the stairs or taken. All of it is a guess; how many beds a bedroom has is not.
import { TONE } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { DIR, within } from './library-plans.js';
import { bed, bookcase, counterRun, desk, dresser, hearth, seat, tableSet, tvWall, uppers, vanities } from './rooms.js';

const TH = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 },
  WHITE = '#efede6';

export function houseRoom(kit, F, r, box) {
  const { b, y } = F,
    [a, c, e, g] = box,
    W = e - a,
    D = g - c,
    busy = [], // [x0, z0, x1, z1]
    placed = [],
    gates = [];
  if (r.staff) return;
  // the way through every door that opens into this room
  const way = (x, z, w) => {
    for (const s of 'NESW') {
      const [dx, dz] = DIR[s],
        off = dx ? Math.abs(x - (dx > 0 ? r.at[2] : r.at[0])) : Math.abs(z - (dz > 0 ? r.at[3] : r.at[1])),
        on = dx ? z > r.at[1] - 0.1 && z < r.at[3] + 0.1 : x > r.at[0] - 0.1 && x < r.at[2] + 0.1;
      if (off > 0.35 || !on) continue;
      const h = w / 2 + 0.12,
        d = 1.15;
      gates.push(dx ? [dx > 0 ? e - 0.4 : a + 0.4, z] : [x, dz > 0 ? g - 0.4 : c + 0.4]);
      busy.push(dx ? [dx > 0 ? e - d : a, z - h, dx > 0 ? e : a + d, z + h] : [x - h, dz > 0 ? g - d : c, x + h, dz > 0 ? g : c + d]);
    }
  };
  for (const q of F.rooms) for (const d of q.doors) way(...(DIR[d.side][0] ? [d.side === 'E' ? q.at[2] : q.at[0], d.u] : [d.u, d.side === 'S' ? q.at[3] : q.at[1]]), d.w);
  for (const o of b.doors) if (o.floor === F.k) way(o.seg.a[0] + o.seg.d[0] * o.u, o.seg.a[1] + o.seg.d[1] * o.u, o.w);
  for (const f of b.plan.flights || []) {
    const [dx, dz] = DIR[f.up],
      q = f.at;
    busy.push([q[0] - 0.05, q[1] - 0.05, q[2] + 0.05, q[3] + 0.05]);
    // and the way to the lowest step, from either side
    const m = 0.9;
    busy.push(dx ? [dx > 0 ? q[0] - 1.3 : q[2], q[1] - m, dx > 0 ? q[0] : q[2] + 1.3, q[3] + m] : [q[0] - m, dz > 0 ? q[1] - 1.3 : q[3], q[2] + m, dz > 0 ? q[1] : q[3] + 1.3]);
  }
  const hits = (q, m = 0.02) => busy.some((o) => q[0] < o[2] - m && q[2] > o[0] + m && q[1] < o[3] - m && q[3] > o[1] + m);
  // Can you still walk from every door of the room to every other one with these things in it?
  const open = (rects) => {
    if (gates.length < 2) return true;
    const st = 0.15,
      nx = Math.ceil(W / st),
      nz = Math.ceil(D / st),
      free = (i, j) => {
        const x = a + i * st,
          z = c + j * st;
        return !rects.some((o) => x > o[0] - 0.32 && x < o[2] + 0.32 && z > o[1] - 0.32 && z < o[3] + 0.32);
      },
      id = ([x, z]) => [Math.round((x - a) / st), Math.round((z - c) / st)],
      seen = new Set(),
      todo = [id(gates[0])];
    while (todo.length) {
      const [i, j] = todo.pop(),
        k = i * 1000 + j;
      if (i < 1 || j < 1 || i >= nx || j >= nz || seen.has(k) || !free(i, j)) continue;
      seen.add(k);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    return gates.every((q) => ((q = id(q)), seen.has(q[0] * 1000 + q[1])));
  };
  const put = (q) => (busy.push(q), placed.push(q));
  // A place for something w wide and d deep with its back to a wall and `front` metres free before it
  const spot = (w, d, front = 0.3, sides = kit.rnd() < 0.5 ? 'NESW' : 'WSEN', middle) => {
    for (const s of sides) {
      const [dx] = DIR[s],
        lo = (dx ? c : a) + w / 2 + 0.02,
        hi = (dx ? g : e) - w / 2 - 0.02,
        n = Math.floor((hi - lo) / 0.12);
      if (hi < lo || d + front > (dx ? W : D)) continue;
      const us = [];
      for (let i = 0; i <= n; i++) us.push(lo + ((hi - lo) * i) / Math.max(1, n));
      const mid = (lo + hi) / 2;
      us.sort((p, q) => (middle ? 1 : -1) * (Math.abs(p - mid) - Math.abs(q - mid)));
      for (const u of us) {
        const rect = (t) => ({ W: [a, u - w / 2, a + t, u + w / 2], E: [e - t, u - w / 2, e, u + w / 2], N: [u - w / 2, c, u + w / 2, c + t], S: [u - w / 2, g - t, u + w / 2, g] })[s];
        if (hits(rect(d + front)) || (d > 0.1 && !open([...placed, rect(d)]))) continue;
        d > 0.1 ? put(rect(d)) : busy.push(rect(d));
        const at = { W: [a, u], E: [e, u], N: [u, c], S: [u, g] }[s],
          f = kit.frame(at[0], y, at[1], TH[{ N: 'S', S: 'N', E: 'W', W: 'E' }[s]]);
        f.wall = s;
        return f;
      }
    }
    return null;
  };
  const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' },
    inner = [...'NESW'].filter((s) => F.inside((a + e) / 2 + DIR[s][0] * (W / 2 + 0.7), (c + g) / 2 + DIR[s][1] * (D / 2 + 0.7))).join('');
  const picture = (n) => {
    for (let i = 0; i < n; i++) {
      const f = spot(0.8, 0.04, 0, inner);
      if (f) f.add('frame', { y: 1.3, z: 0.012, s: [0.7, 0.55, 1], cell: poster((kit.rnd() * 16) | 0), k: TONE.walnut });
    }
  };
  const rug = (w, d) => {
    if (Math.min(W, D) > 2.6) kit.frame((a + e) / 2, y, (c + g) / 2, W > D ? 0 : Math.PI / 2).add('rug', { k: kit.pick(['#ffffff', '#a56a50', '#54718a']), cell: kit.pick([CELL.persian, CELL.strie, CELL.lattice]), s: [w, 0.012, d] });
  };
  const fire = () => {
    if (!r.fire) return;
    const [s, x, z] = r.fire,
      f = kit.frame(s === 'W' ? a : s === 'E' ? e : x, y, s === 'N' ? c : s === 'S' ? g : z, TH[OPP[s]]),
      [px, pz] = f.p(0, 0.45);
    if (hits([px - 0.4, pz - 0.4, px + 0.4, pz + 0.4])) return;
    hearth(kit, f, 0);
    const [q0, q1] = [f.p(-1.2, 0), f.p(1.2, 1.3)];
    put([Math.min(q0[0], q1[0]), Math.min(q0[1], q1[1]), Math.max(q0[0], q1[0]), Math.max(q0[1], q1[1])]);
  };
  if (r.beds) {
    fire();
    for (let i = 0; i < r.beds; i++) {
      let f = spot(2.12, 1.04, 0.45);
      if (f) bed(kit, f.at(0, 0, 0.53, i % 2 ? Math.PI / 2 : -Math.PI / 2));
      else if ((f = spot(1.04, 2.12, 0.3))) bed(kit, f.at(0, 0, 1.07));
    }
    for (let i = 0; i < r.beds; i++) {
      const f = spot(1.16, 0.64, 0.75);
      if (f) desk(kit, f.at(0, 0, 0.33));
    }
    for (let i = 0; i < r.beds; i++) {
      const f = spot(0.86, 0.52, 0.5);
      if (f) dresser(kit, f.at(0, 0, 0.27));
    }
    if (kit.rnd() < 0.6) {
      const f = spot(0.86, 0.32, 0.5);
      if (f) bookcase(kit, f.at(0, 0, 0.17));
    }
    rug(1.5, 1);
    return picture(2);
  }
  switch (r.name) {
    case 'Living room':
    case 'Lounge': {
      fire();
      const f = spot(2.1, 0.95, 1.5, undefined, 1);
      if (f) {
        seat(kit, f.at(0, 0, 0.46), 'sofa', 0);
        const t = f.at(0, 0, 1.55),
          [x, z] = t.p();
        const q = [x - 0.6, z - 0.6, x + 0.6, z + 0.6];
        if (!hits(q) && open([...placed, q])) {
          t.add('lowTable', { k: kit.S.table }).block(0.55, 0.32, 0.45).add(kit.pick(['bookstack', 'laptop', 'clutter']), { y: 0.425 });
          put(q);
        }
        rug(2.6, 1.8);
      } else {
        const q = spot(1.5, 0.9, 0.7);
        if (q) seat(kit, q.at(0, 0, 0.44), 'loveseat', 0);
      }
      const tv = r.fire ? null : spot(1.6, 0.52, 0.7, f ? OPP[f.wall] + 'NESW' : undefined, 1);
      if (tv) tvWall(kit, tv);
      for (let i = 0; i < 2; i++) {
        const q = spot(0.98, 0.9, 0.5);
        if (q) seat(kit, q.at(0, 0, 0.44), 'armchair', 1);
      }
      const q = spot(0.86, 0.32, 0.5);
      if (q) bookcase(kit, q.at(0, 0, 0.17));
      const l = spot(0.58, 0.58, 0);
      if (l) l.at(0, 0, 0.29).add('sideTable', { k: kit.S.table }).add('tableLamp', { y: 0.54, k: '#e2ddd0' }).block(0.28, 0.28, 0.6);
      return picture(3);
    }
    case 'Dining room': {
      const x = (a + e) / 2,
        z = (c + g) / 2,
        f = kit.frame(x, y, z, W > D ? 0 : Math.PI / 2);
      tableSet(kit, f, { n: 4, load: 0.8 });
      f.at(0, F.ct, 0).add('pendant');
      return picture(2);
    }
    case 'Study':
      for (let i = 0; i < 2; i++) {
        const f = spot(1.16, 0.64, 0.75);
        if (f) desk(kit, f.at(0, 0, 0.33));
      }
      return;
    case 'Kitchen': {
      for (const [L, items] of [
        [4.1, [['fridge', 0.88], ['plain', 0.6], ['range', 0.76], ['stuff', 0.56], ['sink', 0.7], ['micro', 0.6]]],
        [3.3, [['fridge', 0.88], ['range', 0.76], ['stuff', 0.5], ['sink', 0.66], ['micro', 0.5]]],
        [2.5, [['fridge', 0.86], ['range', 0.76], ['sink', 0.88]]],
        [1.7, [['range', 0.76], ['sink', 0.94]]],
      ]) {
        const f = spot(L, 0.68, 0.6, inner + 'NESW');
        if (!f) continue;
        counterRun(kit, f, L, items);
        if (inner.includes(f.wall)) uppers(kit, f, [L / 2 - 0.5]);
        if (L < 2) {
          const q = spot(0.9, 0.7, 0.6);
          if (q) counterRun(kit, q, 0.88, [['fridge', 0.88]]);
        }
        break;
      }
      const q = spot(1.3, 0.68, 0.5);
      if (q) counterRun(kit, q, 1.2, [['stuff', 0.6], ['plain', 0.6]]);
      const x = (a + e) / 2,
        z = (c + g) / 2;
      if (!hits([x - 0.95, z - 0.95, x + 0.95, z + 0.95], 0)) tableSet(kit, kit.frame(x, y, z, 0), { name: 'roundTable', n: 3 });
      return;
    }
    case 'Bathroom': {
      const t = spot(1.62, 0.76, 0.4);
      if (t) {
        // a bathtub with a shower curtain
        const f = t.at(0, 0, 0.38);
        f.box(-0.8, 0, -0.37, 0.8, 0.5, -0.31, WHITE).box(-0.8, 0, 0.31, 0.8, 0.5, 0.37, WHITE).box(-0.8, 0, -0.37, -0.72, 0.5, 0.37, WHITE).box(0.72, 0, -0.37, 0.8, 0.5, 0.37, WHITE).box(-0.75, 0, -0.33, 0.75, 0.16, 0.33, WHITE);
        f.block(0.8, 0.37, 0.52);
        f.at(-0.5, 0, 0.36).add('curtain', { s: [0.6, 1.75, 0.5], y: 0.25, k: '#d9e2e4' });
        f.box(-0.8, 2, 0.34, 0.8, 2.03, 0.37, '#b9bcbf', 'steelcube');
      }
      const w = spot(0.56, 0.72, 0.4);
      if (w) w.at(0, 0, 0.02).add('toilet').block(0.2, 0.33, 0.8, 0, 0.33);
      const v = spot(0.84, 0.54, 0.5);
      if (v) vanities(kit, v, 1, 0.8);
      return;
    }
    case 'Entry': {
      const f = spot(0.8, 0.4, 0.2);
      if (f) f.at(0, 0, 0.2).add('sideTable', { k: kit.S.table }).block(0.28, 0.2, 0.6);
    }
  }
}

// Wooden stairs with a handrail and square balusters
export function houseFlight(kit, F, f) {
  const { b, S, y } = F,
    H = b.h,
    [dx, dz] = DIR[f.up],
    [x0, z0, x1, z1] = f.at,
    len = dx ? x1 - x0 : z1 - z0,
    w = (dx ? z1 - z0 : x1 - x0) / 2,
    foot = [dx ? (dx > 0 ? x0 : x1) : (x0 + x1) / 2, dz ? (dz > 0 ? z0 : z1) : (z0 + z1) / 2],
    g = kit.frame(foot[0], y, foot[1], Math.atan2(dx, dz)),
    n = Math.round(H / 0.19),
    rise = H / n,
    run = len / n,
    room = (s, t) => {
      // is there a wall right beside the stairs here?
      const [x, z] = g.p(s * (w + 0.12), t);
      return F.rooms.some((r) => ['at'].some(() => within(r.at, x, z, -0.02) && !within(r.at, ...g.p(0, t))));
    };
  kit.keep = true;
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * rise,
      z = run * i;
    g.box(-w + 0.03, h - 0.035, z - 0.025, w - 0.03, h, z + run, TONE.honey, 'woodbar').box(-w + 0.03, h - rise, z, w - 0.03, h - 0.035, z + 0.02, S.trim, 'cube');
  }
  for (const s of [-1, 1]) {
    g.beam([s * (w - 0.02), 0.02, 0], [s * (w - 0.02), H + 0.02, len], 0.04, 0.34, S.trim, 'cube');
    if (!room(s, len * 0.3)) {
      for (let i = 0; i < n; i++) g.box(s * (w - 0.05) - 0.016, (i + 1) * rise, run * (i + 0.5) - 0.016, s * (w - 0.05) + 0.016, (i + 1) * rise + 0.84, run * (i + 0.5) + 0.016, S.trim, 'cube');
      g.beam([s * (w - 0.05), rise + 0.84, 0], [s * (w - 0.05), H + rise + 0.84, len], 0.06, 0.05, TONE.walnut, 'woodcube');
      g.box(s * (w - 0.05) - 0.05, 0, -0.08, s * (w - 0.05) + 0.05, 1.15, 0.02, TONE.walnut, 'woodcube');
    }
    // the rail round the opening upstairs
    if (!room(s, len * 0.5)) {
      g.box(s * w - 0.03, H + 0.9, 0, s * w + 0.03, H + 0.95, len, TONE.walnut, 'woodcube');
      for (let i = 0; i <= Math.round(len / 0.14); i++) g.box(s * w - 0.014, H, (len * i) / Math.round(len / 0.14) - 0.014, s * w + 0.014, H + 0.9, (len * i) / Math.round(len / 0.14) + 0.014, S.trim, 'cube');
    }
    kit.solid(g.p(s * w, 0.02), g.p(s * w, len), y + 0.2, y + H + 1);
  }
  g.box(-w, H + 0.9, -0.03, w, H + 0.95, 0.03, TONE.walnut, 'woodcube');
  for (let i = 0; i <= 6; i++) g.box(-w + (w * i) / 3 - 0.014, H, -0.014, -w + (w * i) / 3 + 0.014, H + 0.9, 0.014, S.trim, 'cube');
  kit.keep = false;
  kit.solid(g.p(-w, 0), g.p(w, 0), y + H - 0.1, y + H + 1);
  kit.solid(g.p(-w, len), g.p(w, len), y, y + H - 0.5);
}
