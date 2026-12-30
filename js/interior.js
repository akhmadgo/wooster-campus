// Interiors: walls, floors, ceilings, doors and stairs from the plan, then furniture. Built when you come close.
import { curledStairs, loft } from './brush.js';
import * as THREE from 'three';
import { inPoly, edgeDist } from './geo.js';
import { Kit, IN, OUT, TONE, col, shade, plateMesh } from './interior-kit.js';
import { poster, prepareMaterials } from './interior-textures.js';
import { prepareModels } from './furniture.js';
import { furnish, loftRoom, windows } from './rooms.js';
import { hall, archway, HALLS } from './halls.js';
import { library } from './library.js';
import { slots } from './cafe.js';
import { signMesh } from './signs.js';
import { apartment } from './apartment.js';

const T = 0.055, // half a partition
  CEIL = [1.16, 1.14, 1.08],
  TILE = { Y: 'vct', b: 'tile', U: 'tile', V: 'darkvct', S: 'terrazzo', X: 'darkvct' },
  LOUNGE = 'LQGoD',
  OPEN = 'LGDoEHSVY';

// Colliders only.
export function colliders(b, solids) {
  const it = steps(new Kit(b, solids, false));
  while (!it.next().done);
}
// Builds an interior a little at a time: next() until done; the value is then a THREE.Group ready to add to the scene.
// Each step takes a millisecond or so, except that the first interior of a session also paints the shared textures.
export function* interiorSteps(b) {
  yield* prepareInteriors();
  const kit = new Kit(b, null, true),
    chunks = yield* steps(kit),
    G = new THREE.Group();
  for (const c of chunks) {
    G.add(yield* kit.meshes(c));
    yield;
  }
  if (kit.plates.length) G.add(plateMesh(kit.plates));
  if (kit.signs.length) G.add(yield* signMesh(kit.signs));
  return G;
}
// Textures and furniture models, shared by all buildings and kept. Optional: call early to have them ready.
export function* prepareInteriors() {
  yield* prepareMaterials();
  yield* prepareModels();
}
export function buildInterior(b) {
  const it = interiorSteps(b);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
// Frees what belongs to this interior; materials, textures and furniture models stay for the next one.
export function dropInterior(G) {
  G.removeFromParent();
  G.traverse((m) => {
    if (m.isInstancedMesh) m.dispose();
    else if (m.isMesh) {
      m.geometry.dispose();
      if (m.userData.own) {
        m.material.map.dispose();
        m.material.dispose();
      }
    }
  });
}

function* steps(kit) {
  const { b } = kit,
    chunks = [],
    open = (fi) => {
      const c = kit.open(fi);
      if (!chunks.includes(c)) chunks.push(c);
    };
  if (b.plan) {
    yield* library(kit, open);
    return chunks;
  }
  for (const s of b.segs) s.claim = [];
  for (const w of b.wings)
    for (let fi = w.floors[-1] ? -1 : 0; fi < w.floors.length; fi++) {
      open(fi);
      const rs = w.floors[fi].rooms;
      let was = null;
      for (const sg of [1, -1]) {
        const row = rs.filter((r) => r.side === sg);
        let from = -99;
        for (let i = 0; i < row.length; i++) {
          // rooms behind doors are only furnished for the eye when you are near
          const far = OPEN.includes(row[i].type) || row[i].open;
          if (far !== was || row[i].t0 - from > 11) {
            kit.group(far ? 45 : 13);
            from = row[i].t0;
            was = far;
          }
          room(kit, row[i], row[i - 1], row[i + 1], w);
          yield;
        }
      }
      kit.group(45);
      corridor(kit, w, fi, rs);
      yield;
    }
  for (const r of b.stairs)
    if (r.hall) {
      open(r.floor);
      room(kit, r, null, null, r.wing);
      yield;
    }
  for (let fi = -(b.low || 0); fi < b.n; fi++) {
    const own = [...b.solos, ...b.cells].filter((r) => r.floor === fi);
    if (own.length) open(fi);
    for (const r of own) {
      room(kit, r, null, null, null);
      yield;
    }
  }
  if (b.flat) {
    open(0);
    apartment(kit, b.flat);
    yield;
  }
  for (const z of b.zones)
    for (let fi = z.from; fi < z.to; fi++) {
      open(fi);
      yield* zone(kit, z, fi);
      yield;
    }
  if (b.spec.arch) {
    open(0);
    archway(kit);
  }
  if (kit.build)
    for (let fi = -(b.low || 0); fi < b.n; fi++) {
      open(fi);
      for (const s of b.segs) if (fi >= 0 || b.wings.some((w) => w.part === s.own && w.floors[fi]) || b.zones.some((z) => z.part === s.own && z.from <= fi)) outside(kit, s, fi);
      yield;
    }
  if (b.cellar) {
    // the lower level is drawn like a library, with its own floor height
    const { S, CT } = kit;
    b.cellar.slots = slots(b, b.cellar);
    Object.assign(kit, { b: b.cellar, CT: b.cellar.h - 0.22 });
    yield* library(kit, () => open(-1));
    Object.assign(kit, { b, S, CT });
  }
  return chunks;
}

// Is the line p-q (inner face, n pointing out) backed by an outside wall? Returns the covered part and the openings.
function outer(b, p, q, n, y, claim) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
    d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
    cover = [],
    holes = [],
    fi = Math.round((y - b.f0) / b.h);
  for (const s of b.segs) {
    if (s.n[0] * n[0] + s.n[1] * n[1] < 0.85 || (s.y0 != null && s.y0 > y + 0.6) || s.y1 < y + 1) continue;
    const off = (s.a[0] - p[0]) * n[0] + (s.a[1] - p[1]) * n[1],
      off2 = (s.b[0] - p[0]) * n[0] + (s.b[1] - p[1]) * n[1];
    if (Math.abs((off + off2) / 2 - 0.3) > 0.45) continue;
    const at = (r) => (r[0] - p[0]) * d[0] + (r[1] - p[1]) * d[1],
      a = at(s.a),
      c = at(s.b),
      lo = Math.max(0, Math.min(a, c)),
      hi = Math.min(L, Math.max(a, c));
    if (hi - lo < 0.15) continue;
    cover.push([lo, hi]);
    if (claim) s.claim.push([fi, ...[lo, hi].map((u) => Math.abs(u - a)).sort((x, z) => x - z)]);
    for (const o of s.open) {
      const u = a < c ? a + o.u : a - o.u;
      if (o.y1 > y + 0.2 && o.y0 < y + b.h - 0.2 && u + o.w / 2 > 0 && u - o.w / 2 < L)
        holes.push({ u0: u - o.w / 2, u1: u + o.w / 2, y0: o.y0, y1: o.y1, type: o.type, floor: o.floor, well: o.well });
    }
  }
  cover.sort((x, z) => x[0] - z[0]);
  let total = 0,
    t = 0;
  const bare = []; // stretches without an outside wall
  for (const [lo, hi] of cover) {
    if (lo > t + 0.25) bare.push([t, lo]);
    total += Math.max(0, hi - Math.max(t, lo));
    t = Math.max(t, hi);
  }
  if (L > t + 0.25) bare.push([t, L]);
  return { outside: total > L * 0.5, bare, holes };
}

// A partition: collider on its centre line, minus the doorways
function barrier(kit, p, q, holes, y0, y1) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
    at = (u) => [p[0] + ((q[0] - p[0]) * u) / L, p[1] + ((q[1] - p[1]) * u) / L];
  let a = 0;
  for (const h of [...holes].sort((s, t) => s.u0 - t.u0)) {
    if (h.u0 - a > 0.03) kit.solidOnce(at(a), at(h.u0), y0, y1);
    a = Math.max(a, h.u1);
  }
  if (L - a > 0.03) kit.solidOnce(at(a), q, y0, y1);
}

// What the walls of a room look like: [material, colour, up to height] from the floor up
function finish(kit, r) {
  const S = kit.S,
    t = r.type,
    wall = col(t === 'K' && S.kitchenWalls ? S.kitchenWalls[1] : S.wall);
  if (t === 'b') return { low: ['subway', col('#f4f4ef'), 1.95], wall: col('#e8ece8'), tex: 'plaster' };
  if ((LOUNGE.includes(t) || t === 'E') && S.loungePanel)
    return { low: [S.loungePanel[0], col(S.loungePanel[1]), S.loungePanel[2]], wall, tex: 'plaster' };
  if (t === 'C' && S.panel) return { low: ['panel', col(S.panel[1]), 0.95], wall, tex: 'plaster' };
  return { wall, tex: S.tex };
}
// Finish of the open space around a point: a lounge between wings, a large hall, or plain hallway
function beyond(kit, p, fi) {
  const { b, S } = kit,
    z = b.zones.find((q) => q.from <= fi && q.to > fi && inPoly(...p, q.poly)),
    special = z && HALLS[z.kind];
  if (z && ['lounge', 'bend', 'formal', 'bay'].includes(z.kind) && S.loungePanel)
    return { low: [S.loungePanel[0], col(S.loungePanel[1]), S.loungePanel[2]], wall: col(S.wall), tex: 'plaster' };
  if (z && S.panel && !special) return { low: [S.panel[0], col(S.panel[1]), S.panel[2]], wall: col(S.hallWall), tex: 'plaster' };
  return { wall: col(special ? special.wall : S.hallWall), tex: special ? 'plaster' : S.tex };
}
function paint(kit, fin, p, q, n, y0, y1, holes, wall = fin.wall, base, day) {
  if (!kit.build) return;
  if (fin.low) {
    const m = Math.min(y1, y0 + fin.low[2]);
    kit.face(fin.low[0], p, q, n, y0, m, fin.low[1], { holes, hi: 0, day });
    if (y1 > m) kit.face(fin.tex, p, q, n, m, y1, wall, { holes, lo: 0, day });
    if (fin.low[0] !== 'subway')
      kit.skirt(
        p,
        q,
        n,
        m - 0.03,
        shade(fin.low[1], 1.15),
        holes.map((h) => (h.y0 < m && h.y1 > m ? { ...h, y0: m - 1 } : { ...h, y0: 1e9 })),
        0.07,
      );
  } else kit.face(fin.tex, p, q, n, y0, y1, wall, { holes, day });
  if (base) kit.skirt(p, q, n, y0, base, holes);
}

function room(kit, r, prev, next, w) {
  const { b, S, CT } = kit,
    t = r.type,
    y = r.y,
    H = t === 'S' && r.floor < b.n - 1 && !r.last ? b.h : CT,
    { W, D } = r,
    P = (u, v) => [r.c[0] + r.du[0] * u + r.dv[0] * v, r.c[1] + r.du[1] * u + r.dv[1] * v],
    N = (u, v) => [r.du[0] * u + r.dv[0] * v, r.du[1] * u + r.dv[1] * v];
  kit.seed(r.num + r.floor);
  r.flip = Math.sign(r.du[0] * r.dv[1] - r.du[1] * r.dv[0]);
  if (t === '_') return;
  const solidMass = t === '#' || t === 'V';
  r.nodoor = r.ensuite || r.shut || r.solo || r.hall;
  const opens = r.open || r.hall || r.solo,
    joined = [prev, next].map((q) => q && q.open && r.open && !r.deep && !q.deep);
  // Which sides are outside walls?
  const probe = [-1, 1].map((s) => !(s < 0 ? prev : next) && !r.attic && outer(b, P((s * W) / 2, 0.2), P((s * W) / 2, D - 0.1), N(s, 0), y)),
    rear = r.inner ? { outside: false, bare: [[0, W]], holes: [] } : outer(b, P(-W / 2, D), P(W / 2, D), N(0, 1), y);
  r.wall = [0, 1].map((i) => W / 2 - (joined[i] ? 0 : probe[i]?.outside ? 0.008 : T));
  r.back = D - (rear.outside ? 0.008 : T);
  r.ceil = CT;
  r.lights = [0, 1].map((i) => !!probe[i]?.holes?.length); // a window in the side wall of a corner room
  r.plain = [0, 1].map((i) => !joined[i] && !probe[i]?.holes?.length && !r.suite?.includes(i ? 1 : -1));
  // Doorway
  const gate = opens
      ? null
      : 'LDG'.includes(t)
        ? [Math.min(2.4, W - 1), Math.min(2.4, CT - 0.2)]
        : t === 'S'
          ? [Math.min(W - 0.3, 2.5), Math.min(2.3, CT - 0.2)]
          : [0.95, 2.12],
    door = gate && !r.nodoor && !solidMass ? { u0: r.dx - gate[0] / 2, u1: r.dx + gate[0] / 2, y0: y, y1: y + gate[1] } : null;
  if (door && gate[0] > 1) ((door.u0 -= r.dx), (door.u1 -= r.dx));
  const along = (h, a) => (h ? [{ ...h, u0: h.u0 - a, u1: h.u1 - a }] : []);
  // The hallway side of the wall
  if (!opens) {
    if (r.wing || r.cell) {
      const hf = S.panel
        ? { low: [S.panel[0], col(S.panel[1]), S.panel[2]], wall: col(S.hallWall), tex: 'plaster' }
        : { wall: col(S.hallWall), tex: S.tex };
      const a = -W / 2 - (prev ? 0 : T);
      paint(kit, hf, P(a, -T), P(W / 2 + (next ? 0 : T), -T), N(0, -1), y, y + CT, along(door, a), hf.wall, S.panel ? null : col(S.base));
    }
    barrier(kit, P(-W / 2, 0), P(W / 2, 0), along(door, -W / 2), y, y + CT);
    if (door) {
      if (gate[0] === 0.95) {
        doorway(kit, r, b, S);
      } else {
        const f = kit.at(r, (door.u0 + door.u1) / 2, 0, IN),
          g = gate[0];
        for (const s of [-1, 1]) f.box((s * g) / 2 - 0.06, 0, -0.085, (s * g) / 2 + 0.06, gate[1] + 0.06, 0.085, S.trim, 'woodcube');
        f.box(-g / 2 - 0.06, gate[1], -0.085, g / 2 + 0.06, gate[1] + 0.12, 0.085, S.trim, 'woodbar');
      }
    }
    if (r.num && !'SV#'.includes(t) && !r.nodoor && !/^K/.test(r.num) && kit.build) {
      const s = r.dx > 0 ? -1 : 1,
        u = r.dx + s * (gate[0] / 2 + 0.26);
      if (Math.abs(u) < W / 2) kit.plates.push({ text: r.num.replace(/^(\d+)[A-Z]$/, '$1'), p: P(u, -T - 0.012), n: N(0, -1), y: y + 1.52 });
    }
  }
  const fin = finish(kit, r),
    [w0, w1] = r.wall,
    v0 = opens ? 0 : T,
    B = r.back,
    home = 'sdt'.includes(t);
  if (solidMass) {
    if (t === 'V') furnish(kit, r);
    for (const i of [0, 1]) {
      const nb = i ? next : prev,
        s = i ? 1 : -1,
        q = (s * W) / 2;
      if ((nb && nb.type !== '_') || probe[i]?.outside) continue;
      barrier(kit, P(q, 0), P(q, D), [], y, y + CT);
      paint(kit, beyond(kit, P(q + s * 0.7, D / 2), r.floor), P(q + s * T, -T), P(q + s * T, D + T), N(s, 0), y, y + CT, [], undefined, col(S.base));
    }
    if (r.cell) {
      barrier(kit, P(-W / 2, D), P(W / 2, D), [], y, y + CT);
      paint(kit, beyond(kit, P(0, D + 0.7), r.floor), P(-W / 2 - T, D + T), P(W / 2 + T, D + T), N(0, 1), y, y + CT, [], undefined, col(S.base));
    }
    return;
  }
  const accent = kit.rnd() < (home ? S.accent : 0) ? 1 + ((kit.rnd() * 3) | 0) : 0,
    paintK = col(kit.pick(S.accents)),
    kitchen2 = t === 'K' && S.kitchenWalls ? col(S.kitchenWalls[0]) : null,
    base = col(S.base),
    tint = (i) => (accent === i + 1 ? paintK : kitchen2 && i === 1 ? kitchen2 : fin.wall),
    edge = (a, c, n, holes, i) =>
      paint(kit, fin, P(...a), P(...c), N(...n), y, y + H, holes, tint(i), t === 'S' || fin.low?.[0] === 'subway' ? null : base, i < 2);
  // Hallway wall, from inside
  if (!opens) edge([-w0, T], [w1, T], [0, 1], along(door, -w0), 3);
  // Side walls; behind a shallow neighbour the room widens
  const ends = [];
  for (const i of [0, 1]) {
    const s = i ? 1 : -1,
      u = s * (i ? w1 : w0),
      nb = i ? next : prev,
      e = r.ext?.find((q) => Math.sign(q.u0 + q.u1) === s),
      holes = [];
    ends[i] = u;
    if (joined[i]) continue;
    const suite = r.suite?.includes(s) && nb,
      own = r.ensuite && nb && !nb.deep && (!r.door || r.door === s);
    if (suite || own) {
      const m = (r.ensuite ? D : nb.D) / 2;
      holes.push({ u0: m - v0 - 0.475, u1: m - v0 + 0.475, y0: y, y1: y + 2.12 });
      if (own) {
        const f = kit.at(r, (s * W) / 2, m, Math.PI / 2);
        f.add('doorFrame', { k: S.trim });
      }
    }
    const v1 = e ? e.v0 + T : B;
    // Where the wall meets a window it runs on to the glass, or daylight would show round its end.
    if (kit.build && !e && rear.outside && (i || !nb) && glazed(b, P((s * W) / 2, D), y))
      kit.at(r, (s * W) / 2, D + 0.12, IN).box(-T, 0, -0.14, T, CT, 0.12, fin.wall, 'cube');
    // doors of rooms at the end of the wing that open off this one
    if (!nb && !probe[i]?.outside)
      for (const q of b.cells) {
        const m = [q.c[0] + q.du[0] * q.dx, q.c[1] + q.du[1] * q.dx],
          e2 = P((s * W) / 2, 0),
          v = (m[0] - e2[0]) * r.dv[0] + (m[1] - e2[1]) * r.dv[1],
          far = Math.abs((m[0] - e2[0]) * r.du[0] + (m[1] - e2[1]) * r.du[1]);
        if (q.floor === r.floor && q !== r && far < 0.3 && v > 0.4 && v < D - 0.4)
          holes.push({ u0: v - v0 - 0.475, u1: v - v0 + 0.475, y0: y, y1: y + 2.12 });
      }
    if (probe[i]?.outside) {
      const o = outer(b, P(u, v0), P(u, v1), N(s, 0), y, 1);
      edge([u, v0], [u, v1], [-s, 0], o.holes, i);
      // where the outside wall stops short, a partition stands between the room and what adjoins it
      if (!opens)
        for (const [a, c] of o.bare) {
          const x = (s * W) / 2;
          barrier(kit, P(x, v0 + a), P(x, v0 + c), [], y, y + CT);
          paint(kit, beyond(kit, P(x + s * 0.7, v0 + (a + c) / 2), r.floor), P(x + s * T, v0 + a), P(x + s * T, v0 + c), N(s, 0), y, y + CT, [], undefined, base);
        }
    } else {
      edge([u, v0], [u, v1], [-s, 0], holes, i);
      barrier(
        kit,
        P((s * W) / 2, 0),
        P((s * W) / 2, e ? e.v0 : D),
        holes.map((h) => ({ u0: h.u0 + v0, u1: h.u1 + v0 })),
        y,
        y + CT,
      );
      if (!nb || nb.type === '_') {
        // seen from the open space beyond
        const o = (s * W) / 2 + s * T;
        paint(
          kit,
          beyond(kit, P(o + s * 0.6, D / 2), r.floor),
          P(o, opens ? 0 : -T),
          P(o, D),
          N(s, 0),
          y,
          y + CT,
          holes.map((h) => ({ ...h, u0: h.u0 + v0 + (opens ? 0 : T), u1: h.u1 + v0 + (opens ? 0 : T) })),
          undefined,
          base,
        );
      }
    }
    if (e) {
      const far = i ? e.u1 - T : e.u0 + T;
      edge([u, v1], [far, v1], [0, 1], [], 3);
      edge([far, v1], [far, B], [-s, 0], [], i);
      barrier(kit, P((s * W) / 2, e.v0), P(i ? e.u1 : e.u0, e.v0), [], y, y + CT);
      barrier(kit, P(i ? e.u1 : e.u0, e.v0), P(i ? e.u1 : e.u0, D), [], y, y + CT);
      ends[i] = far;
    }
    // the end of a wall between an open space and its neighbour
    if (r.open && !r.solo) kit.at(r, (s * W) / 2, 0.03).box(-0.07, 0, -0.07, 0.07, CT, 0.07, S.loungePanel ? S.trim : S.wall);
  }
  const o = r.inner ? rear : outer(b, P(ends[0], B), P(ends[1], B), N(0, 1), y, 1);
  // Where a one-storey bay or wing adjoins, the wall is open
  rear.bare = rear.bare.filter(([a, c]) => {
    if (r.open && !r.inner && !r.deep && !r.solo && c - a > 0.9) {
      // another wing's hallway or an entrance runs in here; its rooms bring their own walls
      const u0 = a < 0.1 ? a - W / 2 : a - W / 2 + 0.3,
        u1 = c > W - 0.1 ? c - W / 2 : c - W / 2 - 0.3;
      o.holes.push({ u0: u0 - ends[0], u1: u1 - ends[0], y0: y - 1, y1: y + H + 1, type: 'gap' });
      kit.deck(S.lounge, r, u0, D, u1, D + 0.42, y, true, [1, 1, 1]);
      kit.deck('plaster', r, u0, D, u1, D + 0.42, y + CT, false, CEIL);
      for (const [u, s] of [
        [u0, -1],
        [u1, 1],
      ])
        kit.at(r, u + s * 0.04, D + 0.19, IN).box(-0.05, 0, -0.21, 0.05, CT, 0.21, S.trim, 'woodcube');
      if (u1 - u0 > (r.wayW || 0)) Object.assign(r, { way: 1, wayAt: (u0 + u1) / 2, wayW: u1 - u0 });
      return false;
    }
    const m = P((a + c) / 2 - W / 2, D + 0.9),
      z = b.zones.find((q) => q.annex && q.from <= r.floor && q.to > r.floor && inPoly(...m, q.poly));
    if (!z) return true;
    const gap = { u0: a - W / 2 + 0.3, u1: c - W / 2 - 0.3, h: Math.min(CT, z.low || CT) - 0.25 };
    o.holes.push({ u0: gap.u0 - ends[0], u1: gap.u1 - ends[0], y0: y - 1, y1: y + gap.h, type: 'gap' });
    const f = kit.at(r, (gap.u0 + gap.u1) / 2, D + 0.14, IN),
      g = (gap.u1 - gap.u0) / 2;
    for (const s of [-1, 1]) f.box(s * g - 0.07, 0, -0.2, s * g + 0.07, gap.h, 0.2, S.trim, 'woodcube');
    f.box(-g - 0.07, gap.h, -0.2, g + 0.07, gap.h + 0.16, 0.2, S.trim, 'woodbar');
    if (kit.build) {
      const q = [P(gap.u0, D - 0.05), P(gap.u1, D - 0.05), P(gap.u1, D + 0.4), P(gap.u0, D + 0.4)];
      kit.buf(S.lounge).quad(...q.map((p) => [p[0], y - 0.003, p[1]]), [0, 1, 0], q.flat(), [1, 1, 1]);
    }
    return false;
  });
  edge([ends[0], B], [ends[1], B], [0, -1], o.holes, 2);
  for (const [a, c] of rear.bare) {
    if (r.deep) continue;
    barrier(kit, P(a - W / 2, D), P(c - W / 2, D), [], y, y + CT);
    paint(
      kit,
      beyond(kit, P((a + c) / 2 - W / 2, D + 0.7), r.floor),
      P(a - W / 2, D + T),
      P(c - W / 2, D + T),
      N(0, 1),
      y,
      y + CT,
      [],
      undefined,
      base,
    );
  }
  const holes = o.holes.map((h) => ({ ...h, u0: h.u0 + ends[0], u1: h.u1 + ends[0] })),
    way = holes.find((h) => h.type === 'door');
  if (way) {
    Object.assign(r, { way: 1, wayAt: (way.u0 + way.u1) / 2, wayW: way.u1 - way.u0 });
  }
  // Floor and ceiling
  const floor = TILE[t] || (t === 'K' ? S.kitchenFloor || 'tile' : LOUNGE.includes(t) || t === 'E' ? S.lounge : t === 'C' ? 'vct' : S.floor),
    dark = S.blackCeil && (t === 'K' || t === 'G');
  if (t === 'S') return void stairs(kit, r);
  const decks = [[-W / 2, r.solo ? -0.35 : 0, W / 2, D], ...(r.ext || []).map((e) => [e.u0, e.v0, e.u1, e.v1])];
  const F = r.flight,
    cut = (up) => (F && r.floor === F.k + up ? decks.flatMap((q) => around(q, [F.u - F.w / 2, F.v1, F.u + F.w / 2, F.v0])) : decks);
  for (const q of cut(1)) kit.deck(floor, r, ...q, y, true, [1, 1, 1], 1);
  for (const q of cut(0)) kit.deck(LOUNGE.includes(t) ? 'plaster' : S.ceil, r, ...q, y + CT, false, dark ? col('#1b1a1c') : CEIL, 1);
  if (F) {
    // the furniture keeps to the rest of the room
    if (r.floor === F.k) flight(kit, F);
    windows(kit, r, holes);
    const m = F.w + 0.1,
      i = F.sd > 0 ? 1 : 0,
      c = P((-F.sd * m) / 2, 0),
      wall = [...r.wall];
    wall[1 - i] -= m / 2;
    wall[i] = (W - m) / 2;
    const part = { ...r, c, W: W - m, wall, plain: r.plain.map((q, j) => q && j !== i) }; // nothing hangs over the flight
    lights(kit, part);
    if (F.loft) {
      loftRoom(kit, r, F.sd);
      loft(kit, F, around);
    } else furnish(kit, part);
    return;
  }
  lights(kit, r);
  if (r.type !== 'V') windows(kit, r, holes);
  furnish(kit, r);
}
// A rectangle without the hole in it
const around = ([a, c, e, g], [p, q, s, t]) =>
  [
    [a, c, p, g],
    [s, c, e, g],
    [p, c, s, q],
    [p, t, s, g],
  ].filter((r) => r[2] - r[0] > 0.01 && r[3] - r[1] > 0.01);
// The flight between two rooms, with rails round the opening in the floor above
function flight(kit, F) {
  const { b, S, CT } = kit,
    H = b.h,
    L = F.v0 - F.v1,
    h = F.w / 2,
    n = Math.round(H / 0.19),
    X = F.r.flip,
    f = kit.at(F.r, 0, 0, IN),
    at = (u, v) => [F.r.c[0] + F.r.du[0] * (F.u + u) + F.r.dv[0] * v, F.r.c[1] + F.r.du[1] * (F.u + u) + F.r.dv[1] * v],
    box = (u0, y0, v0, u1, y1, v1, c, m) => f.box((F.u + u0) * X, y0, v0, (F.u + u1) * X, y1, v1, c, m),
    beam = (u, a, v, c, w, t, q, k, m) => f.beam([(F.u + u) * X, a, v], [(F.u + u) * X, c, w], t, q, k, m),
    iron = '#2b2c30',
    rail = S.trim;
  kit.keep = true;
  for (let i = 0; i < n; i++) {
    const v = F.v0 - (L * i) / n,
      y = ((i + 1) / n) * H;
    box(-h, y - H / n - 0.02, v - L / n - 0.02, h, y, v, '#a9a49a');
    box(-h, y - 0.012, v - 0.035, h, y + 0.003, v + 0.012, '#2b2a2c');
  }
  beam(0, -0.12, F.v0 + 0.02, H - 0.12, F.v1, F.w, 0.16, S.wall);
  // the edge of the floor above, and its rails: along the open side and across the far end
  const o = -F.sd * h;
  for (const u of [-h, h]) box(u - 0.012, CT, F.v1, u + 0.012, H + 0.01, F.v0, S.wall);
  box(-h, CT, F.v0 - 0.012, h, H + 0.01, F.v0 + 0.012, S.wall);
  box(-h, CT, F.v1 - 0.012, h, H + 0.01, F.v1 + 0.012, S.wall);
  beam(o, 0.92, F.v0, H + 0.92, F.v1, 0.05, 0.05, rail, 'woodcube');
  beam(o, 0.05, F.v0, H + 0.05, F.v1, 0.04, 0.26, iron);
  box(o - 0.03, H + 0.98, F.v1, o + 0.03, H + 1.04, F.v0, rail, 'woodbar');
  box(-h, H + 0.98, F.v0 - 0.03, h, H + 1.04, F.v0 + 0.03, rail, 'woodbar');
  for (let v = F.v1; v <= F.v0 + 0.001; v += L / Math.round(L / 0.13)) {
    const y = ((F.v0 - v) / L) * H;
    if (y > 0.05 && y < H - 0.95) box(o - 0.007, y, v - 0.007, o + 0.007, y + 0.92, v + 0.007, iron);
    box(o - 0.007, H, v - 0.007, o + 0.007, H + 1, v + 0.007, iron);
  }
  for (let u = -h + 0.12; u < h; u += 0.13) box(u - 0.007, H, F.v0 - 0.007, u + 0.007, H + 1, F.v0 + 0.007, iron);
  for (const u of [-h, h]) kit.solid(at(u, F.v0), at(u, F.v1), F.y, F.y + H + 1.1);
  kit.solid(at(-h, F.v1), at(h, F.v1), F.y, F.y + H - 0.5);
  kit.solid(at(-h, F.v0), at(h, F.v0), F.y + H + 0.1, F.y + H + 1.1);
  kit.keep = false;
}
export function doorway(kit, r, b, S) {
  const f = kit.at(r, r.dx, 0, IN);
  f.add('doorFrame', { k: S.trim });
  const s = r.dx ? Math.sign(r.dx) : kit.rnd() < 0.5 ? 1 : -1;
  if (r.type === 'b') return;
  // Leaf hinged on the side nearest the wall, standing open
  const P = kit.at(r, r.dx + s * 0.45, 0.03),
    a = 0.02 + kit.rnd() * 0.2,
    dir = [r.dv[0] * Math.cos(a) - s * r.du[0] * Math.sin(a), r.dv[1] * Math.cos(a) - s * r.du[1] * Math.sin(a)];
  P.th = Math.atan2(-dir[1], dir[0]);
  P.c = Math.cos(P.th);
  P.s = Math.sin(P.th);
  P.add('doorLeaf', { k: S.trim });
  if (kit.solids?.screen) kit.solids.screen(P.x, P.z, P.x + dir[0] * 0.9, P.z + dir[1] * 0.9, r.y, r.y + 2.06);
  // Name tags and notes on the hallway wall beside student rooms
  if ('sdt'.includes(r.type) && kit.rnd() < 0.75) {
    const g = kit.at(r, r.dx - (r.dx > 0 ? 1 : r.dx < 0 ? -1 : 1) * (r.dx ? 0.74 : -0.74), -0.058, OUT);
    for (let i = 0; i < (r.type === 's' ? 1 : 2); i++)
      g.box(-0.09, 1.3 - i * 0.12, 0, 0.09, 1.4 - i * 0.12, 0.004, kit.pick(['#e9b52c', '#5d8fa8', '#c9573d', '#efece2', '#6f9a5c']));
    if (kit.rnd() < 0.3) g.add('whiteboard', { y: 0.86, s: [0.26, 0.2, 0.6] });
  }
}
function lights(kit, r) {
  const { W, D, type: t } = r,
    S = kit.S,
    y = r.ceil,
    lounge = LOUNGE.includes(t) || t === 'E';
  if (lounge) {
    const can = S.loungeLight === 'lightCan',
      n = Math.max(1, Math.round(W / (can ? 2 : 3.2))),
      m = can && D > 4 ? 2 : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) kit.at(r, -W / 2 + (W * (i + 0.5)) / n, (D * (j + 0.6)) / (m + 0.2)).add(S.loungeLight, { y });
    return;
  }
  const name = t === 'K' || t === 'b' || t === 'C' || t === 'U' ? 'lightTroffer' : S.light,
    n = Math.max(1, Math.round(W / 4)),
    m = Math.max(1, Math.round(D / 4.4));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) kit.at(r, -W / 2 + (W * (i + 0.5)) / n, (D * (j + 0.5)) / m, W / n < 2.4 ? Math.PI / 2 : 0).add(name, { y });
}

function corridor(kit, w, fi, rs) {
  const { b, S, CT } = kit,
    { at, cw, hw, d, n } = w,
    y = b.f0 + fi * b.h,
    t0 = w.t0,
    t1 = w.stop?.[fi] ?? w.stairAt ?? w.t1,
    m = (t0 + t1) / 2,
    r = { c: at(m, 0), du: d, dv: n, y, W: t1 - t0, D: 0 };
  kit.seed('hall' + w.part + fi + w.off);
  const e0 = -r.W / 2 - (w.endA === 'link' || w.endA === 'solo' ? 0.1 : 0),
    e1 = r.W / 2 + (w.endB === 'link' || w.endB === 'solo' ? 0.1 : 0);
  // in strips, so that the shading along the walls stays even
  kit.deck(S.hall, r, e0, -cw, e1, cw, y, true, [1, 1, 1]);
  kit.deck(cw > 1.1 ? 'grid' : S.ceil, r, e0, -cw, e1, cw, y + CT, false, CEIL);
  const k = Math.max(1, Math.round(r.W / 3.7));
  for (let i = 0; i < k; i++)
    kit
      .at(r, -r.W / 2 + (r.W * (i + 0.5)) / k, 0, 0)
      .add(S.light === 'lightTroffer' ? 'lightTroffer' : 'lightLinear', { y: CT, s: cw < 0.8 ? [0.7, 1, 0.7] : 1 });
  // End walls
  for (const [end, t, sg] of [
    [w.endA, t0, -1],
    [w.endB, w.stairAt == null ? t1 : null, 1],
  ]) {
    if (t == null || end === 'none' || end === 'link') continue;
    if (end === 'solo') {
      const h = [{ u0: hw - 0.3 - 0.475, u1: hw - 0.3 + 0.475, y0: y, y1: y + 2.12 }];
      for (const q of [-1, 1]) {
        const tt = t - sg * (0.2 - q * T);
        paint(
          kit,
          { wall: col(S.hallWall), tex: S.tex },
          at(tt, -hw + 0.3),
          at(tt, hw - 0.3),
          [d[0] * q, d[1] * q],
          y,
          y + CT,
          h,
          undefined,
          col(S.base),
        );
      }
      barrier(kit, at(t - sg * 0.2, -hw + 0.3), at(t - sg * 0.2, hw - 0.3), h, y, y + CT);
      const p = at(t - sg * 0.2, 0);
      kit.frame(p[0], y, p[1], Math.atan2(d[0], d[1])).add('doorFrame', { k: S.trim });
      continue;
    }
    const p = at(t - sg * 0.008, -cw),
      q = at(t - sg * 0.008, cw),
      o = outer(b, p, q, [d[0] * sg, d[1] * sg], y, 1);
    paint(kit, { wall: col(S.hallWall), tex: S.tex }, p, q, [-d[0] * sg, -d[1] * sg], y, y + CT, o.holes, undefined, col(S.base));
    if (!o.outside) barrier(kit, at(t, -cw), at(t, cw), [], y, y + CT);
    for (const h of o.holes)
      if (h.type === 'win')
        kit
          .at(r, sg * (r.W / 2 - 0.02), h.u0 + (h.u1 - h.u0) / 2 - cw, (-sg * Math.PI) / 2)
          .add('blind', { y: h.y1 - y + 0.06, s: [h.u1 - h.u0 + 0.1, 0.3, 1], k: '#efeade' });
  }
  // Things on the walls
  let last = -99;
  for (const q of rs) {
    if (!q.dv || q.open || '_#'.includes(q.type)) continue;
    const u0 = (q.t0 + q.t1) / 2 - m,
      f = (u) => kit.at(r, u0 + u, q.side * (cw - T - 0.004), q.side > 0 ? OUT : IN);
    if (q.type === 'S') {
      const g = kit.at(r, Math.min(u0 + q.W / 2 + 0.3, r.W / 2 - 0.4), 0, Math.PI / 2);
      g.add('exit', { y: CT - 0.3 }).box(-0.01, CT - 0.12, -0.01, 0.01, CT, 0.01, '#888');
      // so that you find them from far down the hallway, and from in front
      kit.at(r, u0, 0, Math.PI / 2).add('stairs', { y: CT - 0.27 }).box(-0.01, CT - 0.12, -0.01, 0.01, CT, 0.01, '#888');
      kit.at(r, u0, q.side * (cw - 0.1), q.side > 0 ? OUT : IN).add('stairs', { y: CT - 0.21 });
      f(q.W / 2 - 0.02 < 1.3 ? q.W / 2 - 0.02 : 1.35).add('extinguisher', { y: 0.75 });
    } else if (q.type === 'b' && q.W > 3 && cw > 0.9) f(-q.W / 2 + 0.45).add('fountain');
    else if (q.W > 3.5 && cw > 0.9 && Math.abs(u0 - last) > 7) {
      const s = q.dx > 0 ? -1 : 1,
        u = s * (q.W / 2 - 0.75);
      if (Math.abs(u - q.dx) > 1.25) {
        last = u0;
        kit.rnd() < 0.6
          ? f(u).add('corkboard', { y: 1.0, s: [1.2, 0.95, 1], k: S.trim })
          : f(u).add('frame', { y: 1.3, s: [0.8, 0.62, 1], cell: poster(kit.rnd() * 16 | 0), k: S.trim });
      }
    }
  }
}

export function stairs(kit, r) {
  const { b, S, CT } = kit,
    { W, D } = r,
    near = 1.25,
    far = 1.15,
    run = D - near - far,
    H = b.h,
    n = Math.max(8, Math.round(H / 2 / 0.175)),
    k = r.floor,
    y = r.y,
    top = r.last,
    tread = '#a9a49a',
    nose = '#2b2a2c',
    rail = TONE.honey,
    iron = '#2b2c30',
    w = W / 2 - T,
    f = kit.at(r, 0, 0, IN),
    X = r.flip; // the frame's x runs along u only when the room is not mirrored
  kit.keep = true;
  const box = (u0, y0, v0, u1, y1, v1, c, m) => f.box(u0 * X, y0, v0, u1 * X, y1, v1, c, m),
    beam = (a, c, t, h, q, m) => f.beam([a[0] * X, a[1], a[2]], [c[0] * X, c[1], c[2]], t, h, q, m);
  kit.deck('terrazzo', r, -W / 2, 0, W / 2, r.base ? D : near, y, true, [1, 1, 1]);
  if (top) kit.deck(S.ceil, r, -W / 2, 0, W / 2, D, y + CT, false, CEIL);
  else kit.deck('plaster', r, -W / 2, 0, W / 2, near, y + CT, false, CEIL); // underside of the landing above
  f.add('lightDisc', { y: CT, z: near / 2 });
  if (top) f.add('lightDisc', { y: CT, z: D - far });
  if (!r.base) box(-w, -0.22, near - 0.02, w, 0.002, near + 0.02, nose);
  if (!top) {
    for (let i = 0; i < n; i++) {
      const v = near + (run * i) / n,
        h = ((i + 1) / n) * (H / 2),
        v2 = D - far - (run * (i + 1)) / n,
        h2 = H / 2 + h,
        rise = H / 2 / n;
      box(-w, h - rise - 0.03, v, -0.05, h, v + run / n + 0.02, tread);
      box(-w, h - 0.012, v - 0.012, -0.05, h + 0.003, v + 0.035, nose);
      box(0.05, h2 - rise - 0.03, v2 - 0.02, w, h2, v2 + run / n, tread);
      box(0.05, h2 - 0.012, v2 + run / n - 0.035, w, h2 + 0.003, v2 + run / n + 0.012, nose);
    }
    // sloping soffits and strings
    const slab = 0.16;
    beam([-(w + 0.05) / 2, -slab, near - 0.02], [-(w + 0.05) / 2, H / 2 - slab, D - far], w - 0.05, slab, S.wall);
    beam([(w + 0.05) / 2, H / 2 - slab, D - far], [(w + 0.05) / 2, H - slab, near], w - 0.05, slab, S.wall);
    for (const [s, a, c] of [
      [-1, 0, H / 2],
      [1, H, H / 2],
    ]) {
      beam([s * 0.05, a, near], [s * 0.05, c, D - far], 0.035, 0.3, iron);
      // handrails: at the well and along the wall
      beam([s * 0.05, a + 0.93, near - 0.02], [s * 0.05, c + 0.93, D - far + 0.02], 0.055, 0.045, rail, 'woodcube');
      beam([s * (w - 0.07), a + 0.9, near - 0.1], [s * (w - 0.07), c + 0.9, D - far + 0.1], 0.045, 0.045, rail, 'woodcube');
      const m = Math.round(run / 0.13);
      for (let i = 1; i < m; i++) {
        const v = near + (run * i) / m,
          h = a + ((c - a) * i) / m;
        box(s * 0.05 - 0.007, h, v - 0.007, s * 0.05 + 0.007, h + 0.92, v + 0.007, iron);
      }
      for (const [v, h] of [
        [near, a],
        [D - far, c],
      ])
        box(s * 0.05 - 0.03, h, v - 0.03, s * 0.05 + 0.03, h + 1.02, v + 0.03, iron);
    }
    // half landing
    box(-w, H / 2 - 0.2, D - far, w, H / 2, D, tread);
    box(-0.02, H / 2 + 0.9, D - far - 0.03, 0.02, H / 2 + 0.96, D - far + 0.03, rail);
    const p = f.p(0, near),
      c = f.p(0, D - far);
    kit.solid(p, c, y + 0.3, y + H * 0.98);
  }
  if (r.base) {
    // cupboard under the upper flight
    const p = f.p(0.05 * X, near),
      c = f.p(w * X, near);
    kit.face(S.tex, p, c, [-r.dv[0], -r.dv[1]], y, y + CT, col(S.wall));
    kit.solid(p, c, y, y + CT);
    if (!top) f.add('extinguisher', { x: 0.4 * X, z: near - 0.005, y: 0.7, a: Math.PI });
  }
  if (top) {
    // guard rail where no further flight goes up
    box(-w, 0.98, near - 0.03, 0, 1.04, near + 0.03, rail, 'woodbar');
    box(-w, 0.08, near - 0.015, 0, 0.11, near + 0.015, iron);
    for (let u = -w + 0.06; u < 0; u += 0.12) box(u - 0.007, 0.1, near - 0.007, u + 0.007, 0.98, near + 0.007, iron);
    kit.solid(f.p(-w * X, near), f.p(0, near), y, y + 1.4);
  }
  kit.keep = false;
}

function* zone(kit, z, fi) {
  const { b, S } = kit,
    y = b.f0 + fi * b.h,
    P = z.poly,
    k = z.kind,
    lounge = ['lounge', 'bend', 'formal', 'bay'].includes(k),
    F = HALLS[k] || {
      floor: lounge ? S.lounge : k === 'porch' ? 'terrazzo' : S.hall,
      ceil: S.ceil,
      light: lounge ? S.loungeLight : 'lightDisc',
      step: lounge ? 3 : 3.2,
    },
    ceil = Math.min(kit.CT, z.low ?? 99, z.part != null ? b.data.parts[z.part].e - y - 0.06 : 99);
  kit.seed(k + fi + (z.part ?? P[0][0]));
  if (kit.build) {
    if (b.rake) yield* raked(kit, P);
    else kit.buf(F.floor).poly(z.curl && fi ? z.curl.upper : P, y + (z.poly.length && k === 'landing' ? -0.002 : 0), true, F.floorK ? col(F.floorK) : [1, 1, 1], 1);
    kit.buf(F.ceil).poly(z.curl && !fi ? z.curl.upper : P, y + ceil, false, F.ceilK ? col(F.ceilK) : CEIL, 1);
  }
  const X = P.map((p) => p[0]),
    Z = P.map((p) => p[1]),
    [x0, x1, z0, z1] = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)],
    nx = Math.max(1, Math.round((x1 - x0) / F.step)),
    nz = Math.max(1, Math.round((z1 - z0) / F.step));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / nx,
        q = z0 + ((z1 - z0) * (j + 0.5)) / nz;
      if (inPoly(x, q, P) && edgeDist(x, q, P) > 0.5 && !(z.curl?.open(x, q) && !fi)) kit.frame(x, y + ceil, q).add(F.light, { s: ['gym', 'track', 'pool'].includes(k) ? [2.6, 2, 2.6] : 1 });
    }
  if (z.curl && !fi) curledStairs(kit, z.curl, y);
  if (!z.plain) hall(kit, z.curl ? { ...z, poly: z.curl.room } : z, y, fi, ceil);
}
// A sloping floor, cut to the outline of the hall
function* raked(kit, P) {
  const b = kit.b,
    B = kit.buf('carpet'),
    X = P.map((p) => p[0]),
    Z = P.map((p) => p[1]),
    st = 0.8,
    pull = (x, z) => {
      if (inPoly(x, z, P)) return [x, z];
      let best = [x, z],
        bd = 1e9;
      P.forEach((a, i) => {
        const c = P[(i + 1) % P.length],
          l = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2,
          t = Math.max(0, Math.min(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / l)),
          q = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
          e = Math.hypot(q[0] - x, q[1] - z);
        if (e < bd) {
          bd = e;
          best = q;
        }
      });
      return best;
    };
  for (let x = Math.min(...X); x < Math.max(...X); x += st) {
    yield;
    for (let z = Math.min(...Z); z < Math.max(...Z); z += st) {
      const q = [
        [x, z],
        [x + st, z],
        [x + st, z + st],
        [x, z + st],
      ];
      if (!q.some((p) => inPoly(...p, P))) continue;
      const r = q.map((p) => pull(...p));
      B.quad(...r.map((p) => [p[0], b.rake.y(...p), p[1]]), [0, 1, 0], r.flat(), [1, 1, 1]);
    }
  }
}

// How much further the inner face runs where the building turns outwards at this end of a wall.
// Walls of neighbouring parts end up to 0.1 m apart in campus.json.
export function turn(b, s, end) {
  const e = end ? s.b : s.a,
    q =
      b.segs.find(
        (o) => o !== s && (o.y0 == null || o.y0 < s.y1 - 1) && Math.hypot((end ? o.a : o.b)[0] - e[0], (end ? o.a : o.b)[1] - e[1]) < 0.15,
      ) || b.segs.find((o) => o !== s && Math.hypot((end ? o.b : o.a)[0] - e[0], (end ? o.b : o.a)[1] - e[1]) < 0.15);
  if (!q) return 0;
  const away = (end ? 1 : -1) * (q.n[0] * s.d[0] + q.n[1] * s.d[1]); // the neighbour's outside faces back along this wall
  if (away > -0.05) return 0;
  const f = Math.acos(Math.max(-1, Math.min(1, q.n[0] * s.n[0] + q.n[1] * s.n[1])));
  return Math.min(0.5, 0.3 * Math.tan(f / 2) + 0.1);
}
// Is there a window in the outside wall at p?
const glazed = (b, p, y) =>
  b.segs.some((s) => {
    const x = p[0] - s.a[0],
      z = p[1] - s.a[1],
      u = x * s.d[0] + z * s.d[1];
    return Math.abs(x * s.n[0] + z * s.n[1]) < 0.5 && s.open.some((o) => o.type === 'win' && Math.abs(o.u - u) < o.w / 2 && o.y0 < y + 3 && o.y1 > y + 0.3);
  });
// Outside walls seen from inside: window casings everywhere, and the wall itself where no room has drawn it
function outside(kit, s, fi) {
  const { b, S } = kit,
    top = b.f0 + (fi + 1) * b.h,
    y0 = Math.max(b.f0 + fi * b.h - (fi ? 0 : b.sink || 0), s.y0 ?? -1e9),
    y1 = Math.min(s.y1, top),
    at = (u, o) => [s.a[0] + s.d[0] * u - s.n[0] * o, s.a[1] + s.d[1] * u - s.n[1] * o],
    n = [-s.n[0], -s.n[1]];
  if (y1 - y0 < 0.4) return;
  const holes = s.open.map((o) => ({ u0: o.u - o.w / 2, u1: o.u + o.w / 2, y0: o.y0, y1: o.y1 })),
    fin = beyond(kit, at(s.L / 2, 1), fi);
  let a = 0;
  const claims = s.claim.filter((c) => c[0] === fi).sort((p, q) => p[1] - q[1]),
    run = (u0, u1) => {
      if (u1 - u0 < 0.12) return;
      paint(
        kit,
        fin,
        at(u0, 0.3),
        at(u1, 0.3),
        n,
        y0,
        y1,
        holes.map((h) => ({ ...h, u0: h.u0 - u0, u1: h.u1 - u0 })),
        fin.wall,
        Math.abs(y0 - b.f0 - fi * b.h) < 0.05 && !(fi && b.zones.some((z) => z.curl?.open(...at((u0 + u1) / 2, 0.4)))) ? col(S.base) : null,
      );
    };
  for (const [, u0, u1] of claims) {
    run(a - (a ? 0 : turn(b, s, 0)), u0);
    a = Math.max(a, u1);
  }
  run(a - (a ? 0 : turn(b, s, 0)), s.L + turn(b, s, 1));
  const k = S.trim,
    ry = Math.atan2(n[0], n[1]);
  for (const o of s.open) {
    if ((o.type !== 'win' && o.type !== 'door') || o.y0 < y0 - 0.3 || o.y0 > y1 - 0.5) continue;
    const [x, z] = at(o.u, 0.3),
      f = kit.frame(x, o.y0, z, ry),
      w = o.w / 2,
      h = o.y1 - o.y0,
      e = 0.075,
      win = o.type === 'win';
    for (const g of [-1, 1]) f.box(g * (w + e / 2) - e / 2, 0, -0.02, g * (w + e / 2) + e / 2, h + e, 0.022, k, 'woodcube');
    f.box(-w - e, h, -0.02, w + e, h + e + 0.02, 0.026, k, 'woodbar');
    if (win) f.box(-w - e - 0.03, -0.04, -0.1, w + e + 0.03, 0, 0.06, k, 'woodbar').box(-w - e, -0.11, -0.01, w + e, -0.04, 0.02, k, 'woodbar');
  }
}
