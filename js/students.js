// The other students: who is about, what they are doing, how they walk and how they keep out of the way. Nobody has a name.
//
// students.list                      everyone who is about: { x, y, z, heading, doing, ... }
// students.near(x, z, r)             the closest one within r metres, or null
// students.add({ path | spot, activity, look, pace, loop, drive })   someone extra, for example a jogger on a track. See `add` below.
import * as THREE from 'three';
import { createRig } from './avatar.js';
import { createCrowd } from './crowd.js';
import { sound } from './sound.js';
import { roomAt } from './layout.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)),
  rnd = (a, b) => a + Math.random() * (b - a),
  pick = (a) => a[(Math.random() * a.length) | 0],
  // pick by weight: { a: 3, b: 1 }
  odds = (o) => {
    let r = Math.random() * Object.values(o).reduce((s, v) => s + v, 0);
    for (const k in o) if ((r -= o[k]) < 0) return k;
    return Object.keys(o)[0];
  };

const FAR = 250, // beyond this from you people are sent somewhere closer
  AWAY = 75; // at least this far from you when they turn up in plain sight

// How many are out, by season and time of day
const CROWD = {
  spring: { day: 60, gold: 56, night: 20 },
  summer: { day: 60, gold: 56, night: 20 },
  fall: { day: 60, gold: 56, night: 20 },
  winter: { day: 34, gold: 28, night: 10 },
};
// What they wear
const WEAR = {
  spring: { wear: { tee: 7, crew: 2, hoodie: 5, jacket: 0.3 }, low: { shorts: 8, jeans: 3, slacks: 1, leggings: 1.5, skirt: 1.5 } },
  rain: { wear: { jacket: 3, hoodie: 7, coat: 1.5 }, low: { shorts: 3, jeans: 5, slacks: 2, leggings: 2 } },
  summer: { wear: { tee: 9, crew: 1, hoodie: 1 }, low: { shorts: 11, jeans: 1.5, slacks: 0.5, leggings: 0.7, skirt: 2 } },
  fall: { wear: { hoodie: 7, crew: 3, jacket: 1, tee: 4 }, low: { shorts: 6, jeans: 5, slacks: 1.5, leggings: 2 } },
  winter: { wear: { coat: 9, jacket: 1 }, low: { shorts: 0.6, jeans: 6, slacks: 2, leggings: 2 } },
};
let wet = false; // rain: hoods and jackets
const dressed = (season, inside) => {
  const W = WEAR[inside && season === 'winter' ? 'fall' : wet && !inside && season !== 'winter' ? 'rain' : season],
    body = Math.random() < 0.5 ? 'fem' : 'masc',
    fem = body === 'fem',
    low = odds(W.low),
    cold = season === 'winter' && !inside,
    skin = odds({ fair: 3, light: 4, tan: 3, brown: 2, deep: 2, dark: 1 }),
    darkSkin = skin === 'deep' || skin === 'dark';
  return {
    body,
    build: 'medium',
    skin,
    hair: cold ? odds(fem ? { beanieLong: 5, beanie: 2, long: 2, scarf: 1, ponytail: 1 } : { beanie: 6, short: 2, curls: 1, wavy: 1 }) : fem ? odds({ long: 5, ponytail: 4, bob: 3, bun: 2, curls: 1, afro: darkSkin ? 5 : 0, scarf: 0.8, capTail: 0.7 }) : odds({ short: 5, wavy: darkSkin ? 0 : 3, buzz: darkSkin ? 4 : 1, curls: 2.5, afro: darkSkin ? 3 : 0, cap: 1.6, bun: 0.3 }),
    hairColor: darkSkin || skin === 'brown' ? odds({ black: 5, brown: 1 }) : odds({ black: 3, brown: 5, chestnut: 3, blond: 3, red: 1 }),
    wear: odds(W.wear),
    top: odds({ black: 4, navy: 3, grey: 3, white: 3, green: 2, sky: 2, maroon: 1.6, cream: 1.6, rust: 1.2, gold: 1.2, lilac: fem ? 1.6 : 0.4, pink: fem ? 1.8 : 0.8, rose: fem ? 1.2 : 0.3 }),
    low: low === 'skirt' && !fem ? 'shorts' : low === 'leggings' && !fem ? 'slacks' : low,
    legs: low === 'leggings' ? odds({ black: 5, grey: 1, navy: 1 }) : low === 'jeans' ? odds({ denim: 5, black: 2, navy: 2 }) : odds({ khaki: 3, black: 3, grey: 2, olive: 2, navy: 1 }),
    extra: inside ? odds({ none: 3, glasses: 1 }) : odds({ none: 5, bag: 4, glasses: 1, both: 0.8 }),
    size: rnd(0.955, 1.05),
    logo: Math.random() < 0.12 ? 'w' : 'none', // a few wear the college's W
  };
};

// Quiet voices without words
sound.define('murmur', (s) => {
  const f = pick([115, 128, 185, 205, 225]),
    n = 3 + ((Math.random() * 5) | 0);
  let t = 0;
  for (let i = 0; i < n; i++) {
    const k = f * rnd(0.88, 1.16) * (1 - i * 0.012),
      len = rnd(0.08, 0.17);
    s.tone(k, len, { end: k * rnd(0.86, 1.06), wave: 'sawtooth', type: 'bandpass', freq: rnd(380, 900), to: rnd(350, 1000), q: 2.4, gain: 0.05, attack: 0.03, delay: t });
    t += len + rnd(0.01, 0.07);
  }
});
sound.define('laugh', (s) => {
  const f = pick([170, 250, 290]);
  for (let i = 0; i < 4; i++) {
    s.tone(f * (1.25 - i * 0.07), 0.09, { end: f * (1.05 - i * 0.07), wave: 'sawtooth', type: 'bandpass', freq: 900, q: 1.8, gain: 0.05 * (1 - i * 0.15), attack: 0.025, delay: i * 0.15 });
    s.noise(0.07, { freq: 1500, gain: 0.012, attack: 0.02, delay: i * 0.15 + 0.03 });
  }
});

export function createStudents({ scene, cam, ways, ground, collide, list, doors, benches, isGrass, me, carts, coarse, when, sun, posing }) {
  const MAX = 84,
    crowd = createCrowd(scene, MAX),
    free = Array.from({ length: MAX }, (_, i) => MAX - 1 - i),
    all = [];
  let [season, time] = when(),
    clock = 0;

  // --- The network of footpaths ---
  const nodes = [], // [x, z, [[neighbour, length, clear?], ...]]
    walks = ways.filter((w) => /footway|path|cycleway|steps/.test(w.h) || (/residential/.test(w.h) && w.s === 'paving_stones'));
  {
    const at = new Map(),
      node = (x, z) => {
        const k = `${Math.round(x * 2)},${Math.round(z * 2)}`;
        if (!at.has(k)) {
          at.set(k, nodes.length);
          nodes.push([x, z, []]);
        }
        return at.get(k);
      },
      segs = [];
    for (const w of walks) for (let i = 1; i < w.p.length; i++) segs.push([node(...w.p[i - 1]), node(...w.p[i]), []]);
    // ends that stop just short of another path are joined to it
    for (const w of walks)
      for (const p of [w.p[0], w.p[w.p.length - 1]]) {
        const n = node(...p);
        let best = null,
          bd = 3.2;
        for (const s of segs) {
          if (s[0] === n || s[1] === n) continue;
          const a = nodes[s[0]],
            b = nodes[s[1]],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
            d = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
          if (d < bd) {
            bd = d;
            best = [s, t];
          }
        }
        if (best) best[0][2].push([best[1], n]);
      }
    const link = (a, b) => {
      if (a === b) return;
      const l = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]),
        e = { l, ok: undefined };
      nodes[a][2].push([b, e]);
      nodes[b][2].push([a, e]);
    };
    for (const [a, b, mid] of segs) {
      let last = a;
      for (const [, n] of mid.sort((p, q) => p[0] - q[0])) {
        link(last, n);
        last = n;
      }
      link(last, b);
    }
  }
  const stepped = (x, z, y) => collide.standing(x, z, y).y,
    // is the straight line from a to b free of walls, trees, lamp posts and steep steps?
    open = (ax, az, bx, bz, r = 0.12) => {
      const L = Math.hypot(bx - ax, bz - az),
        n = Math.max(1, Math.ceil(L / 0.8));
      for (let i = 0; i <= n; i++) {
        const x = ax + ((bx - ax) * i) / n,
          z = az + ((bz - az) * i) / n,
          q = collide.pushOut(x, z, ground.sample(x, z));
        if (Math.hypot(q[0] - x, q[1] - z) > r) return false;
        if (i % 3 === 0 && collide.building(x, z)) return false;
      }
      return true;
    };
  // Which nodes hang together (blocked paths are found out as people use them)
  {
    const seen = new Int32Array(nodes.length).fill(-1);
    let best = -1,
      most = 0;
    for (let i = 0; i < nodes.length; i++) {
      if (seen[i] >= 0) continue;
      const Q = [i];
      seen[i] = i;
      for (const q of Q) for (const [n] of nodes[q][2]) if (seen[n] < 0) (seen[n] = i), Q.push(n);
      if (Q.length > most) [most, best] = [Q.length, i];
    }
    nodes.forEach((n, i) => (n[3] = seen[i] === best));
  }
  const nodeNear = (x, z, r = 40) => {
    let b = -1,
      bd = r;
    for (let i = 0; i < nodes.length; i++) {
      if (!nodes[i][3]) continue;
      const d = Math.abs(nodes[i][0] - x) + Math.abs(nodes[i][1] - z);
      if (d < bd * 1.4) {
        const e = Math.hypot(nodes[i][0] - x, nodes[i][1] - z);
        if (e < bd) (bd = e), (b = i);
      }
    }
    return b;
  };
  // Every stretch of path that hangs together, with the length up to its end, to pick places on it evenly
  const reach = [];
  let total = 0;
  nodes.forEach((n, i) => {
    if (n[3] && Math.abs(n[0]) < 340 && Math.abs(n[1]) < 430) for (const [m, e] of n[2]) if (m > i) reach.push([(total += e.l), i, m, e]);
  });
  // Shortest way along the paths from node a to node b; a few edges are checked for obstacles as they are met
  const cost = new Float64Array(nodes.length),
    from = new Int32Array(nodes.length);
  const route = (a, b) => {
    cost.fill(Infinity);
    from.fill(-1);
    cost[a] = 0;
    const heap = [[0, a]],
      [gx, gz] = nodes[b];
    while (heap.length) {
      // small binary heap
      const top = heap[0],
        end = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= end[0]) break;
          heap[i] = heap[c];
          i = c;
        }
        heap[i] = end;
      }
      const n = top[1];
      if (n === b) break;
      if (top[0] > cost[n] + Math.hypot(nodes[n][0] - gx, nodes[n][1] - gz) + 0.01) continue;
      for (const [m, e] of nodes[n][2]) {
        const c = cost[n] + e.l;
        if (c >= cost[m]) continue;
        e.ok ??= open(nodes[n][0], nodes[n][1], nodes[m][0], nodes[m][1], 0.5);
        if (!e.ok) continue;
        cost[m] = c;
        from[m] = n;
        const h = [c + Math.hypot(nodes[m][0] - gx, nodes[m][1] - gz), m];
        let i = heap.length;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= h[0]) break;
          heap[i] = heap[p];
          i = p;
        }
        heap[i] = h;
      }
    }
    if (from[b] < 0 && a !== b) return null;
    const P = [];
    for (let n = b; n >= 0; n = from[n]) P.push([nodes[n][0], nodes[n][1]]);
    return P.reverse();
  };
  // Keep to one side of the path and round the corners off
  const smoothPath = (P, side) => {
    const Q = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        k = i && i < P.length - 1 ? side : side * 0.3,
        q = [P[i][0] - ((b[1] - a[1]) / l) * k, P[i][1] + ((b[0] - a[0]) / l) * k];
      Q.push(collide.pushOut(q[0], q[1], ground.sample(...q)));
    }
    const out = [Q[0]];
    for (let i = 1; i < Q.length - 1; i++) {
      const [a, b, c] = [Q[i - 1], Q[i], Q[i + 1]],
        u = Math.min(0.5, 1.6 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)),
        v = Math.min(0.5, 1.6 / (Math.hypot(b[0] - c[0], b[1] - c[1]) || 1));
      out.push([b[0] + (a[0] - b[0]) * u, b[1] + (a[1] - b[1]) * u], [b[0] + (a[0] + c[0] - 2 * b[0]) * 0.18 * Math.min(u, v) * 2, b[1] + (a[1] + c[1] - 2 * b[1]) * 0.18 * Math.min(u, v) * 2], [b[0] + (c[0] - b[0]) * v, b[1] + (c[1] - b[1]) * v]);
    }
    if (Q.length > 1) out.push(Q[Q.length - 1]);
    return out;
  };

  // --- Places to be ---
  // Doors people go in and out of
  const gates = [];
  for (const d of doors) {
    const nx = Math.sin(d.g.rotation.y - d.sg * 0) || 0,
      b = d.b;
    if (!b || gates.some((g) => Math.hypot(g.x - d.x, g.z - d.z) < 1)) continue;
    gates.push({ d, b, x: d.x, z: d.z, n: d.n, y: d.y, node: undefined, path: undefined, nx });
  }
  // The way from a gate to the nearest path, found when first needed: [inside, threshold, outside..., node]
  const gateWay = (g) => {
    if (g.path !== undefined) return g.path;
    g.path = null;
    const at = (k) => [g.x + g.n[0] * k, g.z + g.n[1] * k],
      foot = g.b.ramps.find((r) => Math.hypot(r.c[0] - g.x, r.c[1] - g.z) < 1.2),
      out = Math.max(2.6, foot ? foot.land + foot.run + 0.8 : 0),
      o = at(out);
    const near = nodes
      .map((n, i) => [Math.hypot(n[0] - o[0], n[1] - o[1]), i, n[3]])
      .filter((e) => e[2] && e[0] < 34)
      .sort((p, q) => p[0] - q[0])
      .slice(0, 6)
      .find((e) => open(...o, nodes[e[1]][0], nodes[e[1]][1]));
    if (near) {
      g.node = near[1];
      g.path = [at(-1.9), at(0), at(out * 0.55), o];
    }
    return g.path;
  };
  // Standing groups beside the paths, people on benches and on the grass. The same places every time you visit.
  const spots = [];
  {
    let h = 7;
    const r = () => (h = (h * 16807) % 2147483647) / 2147483647;
    for (const [x, y, z, a] of benches) {
      const at = (u) => [x - Math.cos(a) * u - Math.sin(a) * 0.02, z + Math.sin(a) * u - Math.cos(a) * 0.02],
        n = r() < 0.45 ? 2 : 1;
      spots.push({ kind: 'bench', x, z, y, r: r(), who: n === 2 ? [[...at(-0.38), a - 0.25], [...at(0.38), a + 0.25]] : [[...at(r() < 0.5 ? -0.4 : 0.35), a]], seat: 0.47 });
    }
    const ring = (x, z, n, R, turn) => Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * Math.PI * 2;
      return [x + Math.sin(a) * R, z + Math.cos(a) * R, a + Math.PI];
    });
    const spare = (x, z, R) => !collide.building(x, z) && [0, 1, 2, 3].every((i) => {
      const X = x + Math.sin(i * 1.57) * R,
        Z = z + Math.cos(i * 1.57) * R,
        q = collide.pushOut(X, Z, ground.sample(X, Z));
      return q[0] === X && q[1] === Z;
    });
    // groups stand on the grass edge of a path, off the paving
    for (let i = 0; i < nodes.length; i++) {
      const [x, z, E, big] = nodes[i];
      if (!big || r() > 0.34 || E.length < 2) continue;
      const a = r() * 6.28,
        X = x + Math.sin(a) * 2.3,
        Z = z + Math.cos(a) * 2.3,
        n = r() < 0.55 ? 2 : r() < 0.6 ? 3 : 4;
      if (Math.abs(x) > 330 || Math.abs(z) > 420 || !isGrass(X, Z) || !spare(X, Z, 1.2) || spots.some((s) => Math.hypot(s.x - X, s.z - Z) < 9)) continue;
      spots.push({ kind: 'group', x: X, z: Z, r: r(), who: ring(X, Z, n, n === 2 ? 0.5 : 0.42 + n * 0.1, r() * 6) });
    }
    for (let i = 0; i < 900 && spots.length < 400; i++) {
      const x = -300 + r() * 330,
        z = -300 + r() * 500;
      if (!isGrass(x, z) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 11)) continue;
      const m = nodeNear(x, z, 26);
      if (m < 0 || Math.hypot(nodes[m][0] - x, nodes[m][1] - z) < 5 || !spare(x, z, 1.7)) continue;
      const n = r() < 0.5 ? 2 : r() < 0.6 ? 1 : 3;
      spots.push({ kind: 'lawn', x, z, r: r(), who: ring(x, z, n, n === 1 ? 0 : 0.62, r() * 6) });
    }
    for (const s of spots) s.in = [];
  }

  // --- People ---
  const seen = new THREE.Frustum(),
    pm = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), 1.15);
  const nearBuilding = (x, z) => list.some((b) => x > b.box[0] - 9 && x < b.box[2] + 9 && z > b.box[1] - 9 && z < b.box[3] + 9);
  const make = (o) => {
    if (!free.length) return null;
    const look = o.look || dressed(season, o.inside),
      rig = createRig(look),
      row = free.pop(),
      s = {
        row,
        rig,
        look,
        kit: crowd.dress(row, look),
        x: 0,
        y: 0,
        z: 0,
        heading: 0,
        vx: 0,
        vz: 0,
        r: 0.28,
        doing: 'walk', // walk, stand, bench, lawn, seat, jog or whatever was asked for
        path: null,
        i: 0,
        pace: rnd(1.15, 1.6) * (season === 'winter' ? 1.06 : 1),
        side: rnd(0.35, 0.85),
        act: undefined,
        rest: undefined,
        turn: 0,
        wait: 0,
        flee: 0,
        near: true,
        d: 1e9,
        lag: 0,
        skip: 0,
        dark: 1,
        calm: rnd(0, 10),
        floor: null,
      };
    rig.state.own = rnd(0, 9);
    rig.state.t = rnd(0, 20);
    rig.bones.head.scale.set(rnd(0.96, 1.03), rnd(0.97, 1.035), 1);

    s.o = { floor: (x, z, y) => (s.near ? collide.footing(x, z, y) : ground.sample(x, z)) };
    all.push(s);
    return s;
  };
  const drop = (s) => {
    s.spot?.in.splice(s.spot.in.indexOf(s), 1);
    s.spot = null;
    all.splice(all.indexOf(s), 1);
    free.push(s.row);
    s.rig.group.removeFromParent();
    s.gone = true;
  };
  const put = (s, x, z, heading, y) => {
    s.x = x;
    s.z = z;
    s.near = nearBuilding(x, z);
    s.y = y ?? (s.near ? stepped(x, z, ground.sample(x, z) + 0.6) : ground.sample(x, z));
    if (heading !== undefined) s.heading = heading;
    s.vx = s.vz = 0;
    s.rig.still();
  };
  const inView = (x, z, d) => {
    ball.center.set(x, ground.sample(x, z) + 0.9, z);
    return d < 160 && seen.intersectsSphere(ball);
  };

  // Send someone walking: from a door, or from out of sight, to a door somewhere else
  const goTo = (s, a, head, gate) => {
    const b = gate.node,
      P = a === b ? [nodes[a].slice(0, 2)] : route(a, b);
    if (!P) return false;
    const tail = [...gate.path].reverse();
    s.path = smoothPath([...head, ...P, ...tail.slice(0, 2)], s.side).concat(tail.slice(2));
    s.i = 1;
    s.gate = gate;
    s.doing = 'walk';
    s.rest = undefined;
    s.act = s.look.extra === 'bag' && Math.random() < 0.25 ? 'straps' : Math.random() < 0.12 ? 'phone' : undefined;
    s.pace = rnd(1.15, 1.6) * (s.act === 'phone' ? 0.8 : 1);
    s.stuck = 0;
    return true;
  };
  const target = (x, z, lo, hi) => {
    for (let i = 0; i < 14; i++) {
      const g = pick(gates),
        d = Math.hypot(g.x - x, g.z - z);
      if (d > lo && d < hi && gateWay(g)) return g;
    }
    return null;
  };
  let budget = 0; // route searches left this frame
  const walkOn = (s) => {
    if (budget <= 0) return false;
    budget--;
    const a = nodeNear(s.x, s.z),
      g = a >= 0 && target(me.x, me.z, 20, 230);
    return !!g && goTo(s, a, [[s.x, s.z]], g);
  };
  // Someone new on foot. `first`: anywhere will do, because nobody saw the place before
  const newWalker = (first, inside) => {
    if (budget <= 0) return null;
    budget--;
    if (!first && Math.random() < 0.6) {
      // out of a door
      const g = target(me.x, me.z, 12, 130);
      if (!g || g.b === me.b || g.d.hold > clock) return null;
      const t = target(me.x, me.z, 15, 220);
      if (!t || t === g || !gateWay(t)) return null;
      const s = make({});
      if (!s) return null;
      if (!goTo(s, g.node, g.path, t)) return drop(s), null;
      s.path.splice(0, 4, ...g.path);
      put(s, ...g.path[0], Math.atan2(g.n[0], g.n[1]), g.y);
      return s;
    }
    const wide = Math.random() < 0.6 ? 70 : 200;
    for (let i = 0; i < 60; i++) {
      const at = Math.random() * total;
      let lo = 0,
        hi = reach.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        reach[m][0] < at ? (lo = m + 1) : (hi = m);
      }
      const [, p, q, e] = reach[lo],
        k = Math.random(),
        x = nodes[p][0] + (nodes[q][0] - nodes[p][0]) * k,
        z = nodes[p][1] + (nodes[q][1] - nodes[p][1]) * k,
        d = Math.hypot(x - me.x, z - me.z);
      if (d > wide || d < 3 || (!first && (d < 30 || (d < 170 && inView(x, z, d))))) continue;
      e.ok ??= open(nodes[p][0], nodes[p][1], nodes[q][0], nodes[q][1], 0.5);
      const t = e.ok && target(me.x, me.z, 15, 220);
      if (!t) continue;
      const s = make({});
      if (!s) return null;
      if (!goTo(s, Math.random() < 0.5 ? p : q, [[x, z]], t) || s.path.length < 2) return drop(s), null;
      put(s, ...s.path[0], Math.atan2(s.path[1][0] - s.path[0][0], s.path[1][1] - s.path[0][1]));
      s.vx = Math.sin(s.heading) * s.pace;
      s.vz = Math.cos(s.heading) * s.pace;
      return s;
    }
    return null;
  };
  const settle = (s, spot, i) => {
    s.spot = spot;
    spot.in.push(s);
    s.home = spot.who[i];
    s.path = null;
    s.doing = spot.kind === 'group' ? 'stand' : spot.kind;
    s.o.seat = spot.seat || 0;
    s.pose = spot.kind === 'bench' || spot.kind === 'seat' ? 'chair' : spot.kind === 'lawn' ? (Math.random() < 0.5 ? 'cross' : 'lawn') : undefined;
    s.rest = s.pose;
    s.act = spot.who.length > 1 ? undefined : Math.random() < 0.55 ? 'phone' : spot.kind === 'bench' || spot.kind === 'seat' ? 'lap' : undefined;
  };
  const fill = (spot) => {
    spot.who.forEach((w, i) => {
      if (spot.in.length >= spot.who.length) return;
      const s = make({ inside: spot.kind === 'seat' });
      if (!s) return;
      put(s, w[0], w[1], w[2], spot.kind === 'seat' || spot.kind === 'bench' ? spot.y : undefined);
      settle(s, spot, i);
    });
  };
  const want = () => Math.round(CROWD[season][time] * (coarse ? 0.55 : 1));
  // How keen people are on each kind of place right now
  const keen = (k) => {
    const cold = season === 'winter' ? 0 : 1,
      dark = time === 'night' ? 0.25 : 1;
    return k === 'group' ? 0.9 * dark * (cold ? 1 : 0.5) : k === 'bench' ? 0.75 * cold * dark : k === 'lawn' ? (season === 'summer' ? 0.16 : 0.08) * cold * (time === 'night' ? 0 : 1) : 0;
  };
  const tend = (first) => {
    // those too far off are needed closer by
    for (const s of [...all]) {
      if (s.own) continue;
      const d = Math.hypot(s.x - me.x, s.z - me.z);
      if (d > FAR || (s.done && !(inView(s.x, s.z, d) && d < 60))) drop(s);
    }
    const out = all.filter((s) => !s.own && s.doing !== 'seat'),
      n = want(),
      still = out.filter((s) => s.spot).length;
    if (out.length > n + 4) {
      const s = out.find((q) => q.d > 60 && !inView(q.x, q.z, q.d));
      if (s) drop(s);
      return;
    }
    if (still < n * 0.45) {
      let best = null,
        bd = 1e9;
      for (const p of spots) {
        if (p.in.length || p.r > keen(p.kind)) continue;
        const d = Math.hypot(p.x - me.x, p.z - me.z);
        if (d > 190 || (!first && (d < AWAY || (d < 150 && inView(p.x, p.z, d))) && !(d > 25 && !inView(p.x, p.z, d)))) continue;
        const score = d + ((p.r * 997) % 1) * 60;
        if (score < bd) (bd = score), (best = p);
      }
      if (best) fill(best);
      if (best && !first) return;
    }
    if (out.length < n) newWalker(first);
  };
  // Everybody anew, for a new place, season or hour; the last few arrive over the next frames
  let filling = 0;
  const reseed = () => {
    for (const s of [...all]) if (!s.own) drop(s);
    filling = 90;
    fillUp(9);
  };
  const fillUp = (ms) => {
    const t = performance.now();
    while (filling > 0 && all.length < want() && performance.now() - t < ms) {
      filling--;
      budget = 9;
      tend(true);
    }
    if (all.length >= want()) filling = 0;
  };

  // --- Indoors: some of the seats in lounges, dining rooms and libraries near you ---
  const SEATS = { armchair: [[0, 0.06]], loveseat: [[-0.29, 0.06], [0.29, 0.06]], sofa: [[-0.58, 0.06], [0, 0.06], [0.58, 0.06]], chairSlat: [[0, 0.02]], chairWood: [[0, 0.02]], chairShell: [[0, 0.02]] },
    ROOMS = 'LGDQo';
  let hallBusy = null;
  const indoors = () => {
    const b = me.b?.mesh?.visible ? me.b : null;
    if (hallBusy && hallBusy !== b) {
      for (const s of [...all]) if (s.doing === 'seat' || s.spot?.kind === 'seat') drop(s);
      hallBusy = null;
    }
    if (!b) return;
    if (!b.places || b.seatsOf !== b.mesh) {
      b.seatsOf = b.mesh;
      // seats listed with the plan, or else read off the furniture
      b.places = (b.seats || []).map((q) => ({ kind: 'seat', x: q.x, z: q.z, y: q.floor, seat: q.y - q.floor, who: [[q.x, q.z, q.heading]], in: [], r: Math.random() }));
      const m = new THREE.Matrix4(),
        v = new THREE.Vector3();
      if (!b.places.length) b.mesh.traverse((q) => {
        const S = q.isInstancedMesh && SEATS[q.geometry.name];
        if (!S) return;
        for (let i = 0; i < q.count; i++) {
          m.fromArray(q.instanceMatrix.array, i * 16);
          const e = m.elements,
            a = Math.atan2(e[8], e[10]);
          for (const [x, z] of S) {
            v.set(x, 0, z).applyMatrix4(m);
            const y = v.y,
              room = roomAt(b, v.x, v.z, y + 0.2).room;
            // library halls and other big rooms are not in the list of rooms
            if (room && !ROOMS.includes(room.type)) continue;
            b.places.push({ kind: 'seat', x: v.x, z: v.z, y, seat: /arm|sofa|love/.test(q.geometry.name) ? 0.42 : 0.45, who: [[v.x, v.z, a]], in: [], r: Math.random() });
          }
        }
      });
      b.places.sort((p, q) => p.r - q.r);
    }
    hallBusy = b;
    const now = all.filter((s) => s.spot?.kind === 'seat').length,
      most = coarse ? 5 : time === 'night' ? 6 : 11;
    if (now >= most) return;
    const rise = (p) => Math.abs(p.y - me.y) < 1.2;
    const p = b.places.find((q) => rise(q) && !q.in.length && Math.hypot(q.x - me.x, q.z - me.z) > (b.fresh ? 5 : 2.4) && (b.fresh !== me.b || !inViewAt(q)) && !b.places.some((o) => o.in.length && Math.hypot(o.x - q.x, o.z - q.z) < 0.5));
    if (p) fill(p);
    else b.fresh = b;
  };
  const inViewAt = (q) => {
    ball.center.set(q.x, q.y + 0.9, q.z);
    return seen.intersectsSphere(ball);
  };

  // --- Moving ---
  const danger = [0, 0]; // which way to leap
  const threatened = (s) => {
    for (const c of carts) {
      const v = Math.abs(c.v);
      if (v < 0.7 || Math.abs(c.x - s.x) > 24 || Math.abs(c.z - s.z) > 24 || Math.abs(c.y - s.y) > 2) continue;
      const g = Math.sign(c.v),
        sn = Math.sin(c.heading) * g,
        cs = Math.cos(c.heading) * g,
        dx = s.x - c.x,
        dz = s.z - c.z,
        ahead = dx * sn + dz * cs,
        side = dx * cs - dz * sn; // to the cart's left
      if (ahead < -1.9 || ahead > 2.6 + v * (s.rest ? 2 : 1.45) || Math.abs(side) > 1.75 + Math.max(0, ahead - 3) * 0.05) continue;
      // the side they are already on, unless something is in the way there
      let d = Math.abs(side) < 0.35 ? (s.dodge || 1) : Math.sign(side);
      const X = s.x + cs * d * 1.1,
        Z = s.z - sn * d * 1.1,
        q = collide.pushOut(X, Z, s.y);
      if (!s.flee && Math.hypot(q[0] - X, q[1] - Z) > 0.3 && Math.abs(side) < 0.9) d = -d;
      s.dodge = d;
      danger[0] = cs * d;
      danger[1] = -sn * d;
      s.scare = c;
      return true;
    }
    return false;
  };
  // Whatever happens, nobody is ever inside a moving cart
  const clear = (s) => {
    for (const c of carts) {
      if (Math.abs(c.x - s.x) > 3 || Math.abs(c.z - s.z) > 3 || Math.abs(c.v) < 0.05) continue;
      const sn = Math.sin(c.heading),
        cs = Math.cos(c.heading),
        dx = s.x - c.x,
        dz = s.z - c.z,
        ahead = dx * sn + dz * cs,
        side = dx * cs - dz * sn,
        W = c.scooter ? 0.6 : 1.0,
        L = c.scooter ? 0.95 : 1.62;
      if (Math.abs(ahead) > L || Math.abs(side) > W) continue;
      const k = (W - Math.abs(side)) * (Math.sign(side) || 1);
      let x = s.x + cs * k,
        z = s.z - sn * k,
        q = collide.pushOut(x, z, s.y);
      if (Math.hypot(q[0] - x, q[1] - z) > 0.05) {
        // a wall on that side: over to the other
        const o = -(W + Math.abs(side)) * (Math.sign(side) || 1);
        const X = s.x + cs * o,
          Z = s.z - sn * o,
          p = collide.pushOut(X, Z, s.y);
        if (Math.hypot(p[0] - X, p[1] - Z) < 0.05) [x, z] = [X, Z];
        else [x, z] = [c.x + sn * (ahead >= 0 ? L + 0.3 : -L - 0.3), c.z + cs * (ahead >= 0 ? L + 0.3 : -L - 0.3)];
      }
      s.x = x;
      s.z = z;
      s.flee = Math.max(s.flee, 0.5);
      s.scare = c;
    }
  };
  // Room between people: a push sideways for those walking, away for those standing
  const push = [0, 0, 1]; // and how much of the pace is left
  const crowding = (s, vx, vz) => {
    push[0] = push[1] = 0;
    push[2] = 1;
    const sp = Math.hypot(vx, vz),
      fx = sp > 0.1 ? vx / sp : 0,
      fz = sp > 0.1 ? vz / sp : 0;
    const from = (x, z, ox, oz, you) => {
      const dx = x - s.x,
        dz = z - s.z,
        d = Math.hypot(dx, dz);
      if (d > 2.6 || d < 1e-4) return;
      const f = dx * fx + dz * fz,
        w = dx * fz - dz * fx; // to the left of where s is heading
      if (sp > 0.1) {
        if (f > -0.2 && Math.abs(w) < 0.85) {
          // pass on the right when face to face, otherwise on the freer side
          const meets = ox * fx + oz * fz < -0.2,
            g = (1 - d / 2.6) * (you ? 2.6 : 1.9),
            side = meets ? (w > -0.45 ? -1 : 1) : w > 0 ? -1 : 1;
          push[0] += fz * side * g;
          push[1] -= fx * side * g;
          if (f > 0 && d < 1.1 && Math.abs(w) < 0.5) push[2] = Math.min(push[2], 0.35 + d * 0.35);
        }
      }
      if (d < 0.62) {
        push[0] -= (dx / d) * (0.62 - d) * 5;
        push[1] -= (dz / d) * (0.62 - d) * 5;
      }
    };
    for (const q of all) if (q !== s && Math.abs(q.x - s.x) < 2.6 && Math.abs(q.z - s.z) < 2.6 && Math.abs(q.y - s.y) < 1.5) from(q.x, q.z, q.vx, q.vz, false);
    if (!me.cart && Math.abs(me.y - s.y) < 1.5) from(me.x, me.z, me.vx, me.vz, true);
  };

  // People are solid. Nobody gets closer to anybody than this, and who is closer already may only move away.
  const room = (s) => (s.rest ? 0.4 : 0.5),
    out = [0, 0];
  const block = (x, z) => {
    let hit = false;
    for (let n = 0; n < 2; n++)
      for (const s of all) {
        const dx = x - s.x,
          dz = z - s.z,
          R = room(s);
        if (Math.abs(dx) > R || Math.abs(dz) > R || Math.abs(s.y - me.y) > 1.2) continue;
        const was = Math.hypot(me.x - s.x, me.z - s.z),
          d = Math.hypot(dx, dz),
          least = Math.min(R, was);
        if (d >= least - 1e-4 || was < 1e-3) continue;
        const ux = d > 0.02 ? dx / d : (me.x - s.x) / was,
          uz = d > 0.02 ? dz / d : (me.z - s.z) / was;
        x = s.x + ux * least;
        z = s.z + uz * least;
        hit = true;
        bump(s, -ux, -uz);
      }
    out[0] = x;
    out[1] = z;
    return hit ? out : null;
  };
  // You walked into someone: a thud, and they take a step back and look at you
  const bump = (s, x, z) => {
    const v = me.vx * x + me.vz * z; // how hard
    if (v < 0.5) return;
    if (!(s.hurt > clock)) {
      sound.play('bump', { at: [s.x, s.y + 1.1, s.z], power: clamp(v / 7, 0.15, 1) });
      if (v > 1.2) sound.play('murmur', { at: [s.x, s.y + 1.5, s.z], gain: 0.9 });
    }
    s.hurt = clock + 1.2;
    if (s.rest) return;
    // away from you, and a little to the side they are on already
    const w = me.vx * z - me.vz * x > 0 ? -0.45 : 0.45,
      k = clamp(v * 0.5, 0.9, 2.8);
    s.shove = 0.22;
    s.sx = (x + z * w) * k;
    s.sz = (z - x * w) * k;
  };

  const step = (s, dt) => {
    if (s.led) return s.led(dt, s); // in a game: it moves them itself
    let gx = 0,
      gz = 0,
      face = null,
      quick = 5;
    const dMe = Math.hypot(s.x - me.x, s.z - me.z);
    s.look2 = undefined;
    s.nod = 0;
    if (threatened(s)) {
      s.flee = 1.1;
      s.fx = danger[0];
      s.fz = danger[1];
    } else if (s.flee > 0) {
      s.flee -= dt;
      s.fx = s.fz = 0;
    }
    if (s.flee > 0) {
      // up and out of the way, eyes on the cart
      s.rest = undefined;
      s.act = undefined;
      gx = s.fx * 3.6;
      gz = s.fz * 3.6;
      quick = 14;
      face = Math.atan2(s.scare.x - s.x, s.scare.z - s.z);
      s.look2 = face;
    } else if (s.path) {
      const P = s.path;
      let t = P[s.i],
        dx = t[0] - s.x,
        dz = t[1] - s.z,
        d = Math.hypot(dx, dz);
      const a = P[s.i - 1] || P[0],
        l = Math.hypot(t[0] - a[0], t[1] - a[1]) || 1,
        along = ((s.x - a[0]) * (t[0] - a[0]) + (s.z - a[1]) * (t[1] - a[1])) / l;
      if (d < 0.45 || along > l - 0.15) {
        s.i++;
        s.stuck = 0;
        if (s.i >= P.length) {
          if (s.loop) s.i = 0;
          else {
            s.path = null;
            s.arrived?.(s);
            if (s.gate) {
              s.done = true; // indoors now, out of the story
              s.gate = null;
            }
          }
        }
        if (s.path) {
          t = P[s.i];
          dx = t[0] - s.x;
          dz = t[1] - s.z;
          d = Math.hypot(dx, dz);
        }
      }
      if (s.path) {
        // steer to a point a little ahead on the line, so that a sidestep is corrected gently
        const u = clamp(along + 1.5, 0, l) / l,
          ax = a[0] + (t[0] - a[0]) * u - s.x,
          az = a[1] + (t[1] - a[1]) * u - s.z,
          q = Math.hypot(ax, az) || 1,
          near = u < 1 && d > 1.5;
        gx = ((near ? ax / q : dx / (d || 1)) * s.pace);
        gz = ((near ? az / q : dz / (d || 1)) * s.pace);
        crowding(s, gx, gz);
        gx = gx * push[2] + push[0];
        gz = gz * push[2] + push[1];
        const v = Math.hypot(gx, gz),
          m = s.pace * 1.15;
        if (v > m) (gx *= m / v), (gz *= m / v);
        // a glance at you in passing
        if (dMe < 5 && !me.cart && s.act !== 'phone') s.look2 = Math.atan2(me.x - s.x, me.z - s.z);
        if (s.gate && s.i >= P.length - 3) s.gate.d.hold = clock + 1.1;
        if (s.i < 4 && !s.own) for (const g of gates) if (Math.abs(g.x - s.x) + Math.abs(g.z - s.z) < 2.4) g.d.hold = clock + 0.8;
        if (s.act === 'phone') s.nod = -0.5;
      }
    } else if (s.home) {
      const dx = s.home[0] - s.x,
        dz = s.home[1] - s.z,
        d = Math.hypot(dx, dz);
      if (!s.rest) {
        crowding(s, 0, 0);
        const crowded = !me.cart && dMe < 0.95 && Math.abs(me.y - s.y) < 1;
        if (crowded) {
          // make room for you
          gx = ((s.x - me.x) / dMe) * 1.5;
          gz = ((s.z - me.z) / dMe) * 1.5;
          s.wait = 1.2;
        } else if ((s.wait -= dt) < 0 && d > 0.12) {
          const v = Math.min(1.1, d * 2.2);
          gx = (dx / d) * Math.max(0.34, v);
          gz = (dz / d) * Math.max(0.34, v);
        } else if (d < 0.3) {
          if (s.pose && d < 0.16) {
            s.rest = s.pose;
            put(s, s.home[0], s.home[1], undefined, s.spot?.kind === 'seat' || s.spot?.kind === 'bench' ? s.spot.y : undefined);
          }
        }
        gx += push[0] * 0.6;
        gz += push[1] * 0.6;
        if (Math.hypot(gx, gz) < 0.3) gx = gz = 0;
        if (!s.pose || d > 0.5) face = Math.hypot(gx, gz) > 0.5 && !crowded ? Math.atan2(gx, gz) : s.home[2];
        else face = s.home[2];
      } else {
        s.vx = s.vz = 0;
        face = s.home[2];
      }
      converse(s, dt, dMe);
    }
    s.drive?.(dt, s);
    if (s.hurt > clock) s.look2 = Math.atan2(me.x - s.x, me.z - s.z);
    if (s.shove > 0 && !(s.flee > 0)) {
      s.shove -= dt;
      gx = s.sx;
      gz = s.sz;
      quick = 14;
      face = s.heading;
    }
    if (s.rest) {
      s.heading += clamp(wrap((face ?? s.heading) - s.heading), -3 * dt, 3 * dt);
      return;
    }
    const k = 1 - Math.exp(-dt * quick);
    s.vx += (gx - s.vx) * k;
    s.vz += (gz - s.vz) * k;
    const v = Math.hypot(s.vx, s.vz);
    if (v > 0.02 || s.flee > 0) {
      let x = s.x + s.vx * dt,
        z = s.z + s.vz * dt;
      const ox = s.x,
        oz = s.z;
      if (!me.cart && dMe < 1.5 && Math.abs(s.y - me.y) < 1.2) {
        // nor do they walk into you
        const a = x - me.x,
          b = z - me.z,
          d = Math.hypot(a, b),
          least = Math.min(room(s), dMe);
        if (d < least && d > 1e-3) (x = me.x + (a / d) * least), (z = me.z + (b / d) * least);
      }
      if (s.d < 70) [x, z] = collide.pushOut(x, z, s.y);
      s.x = x;
      s.z = z;
      s.turn -= dt;
      if (s.turn < 0) {
        s.turn = 0.4;
        s.near = nearBuilding(x, z);
      }
      const y = s.near ? stepped(x, z, s.y) : ground.sample(x, z);
      if (y < -1e8) (s.x = ox), (s.z = oz);
      else s.y += clamp(y - s.y, -2.2 * dt, 2.6 * dt);
      const got = Math.hypot(s.x - ox, s.z - oz);
      if (got < v * dt * 0.6) {
        s.vx = (s.x - ox) / dt;
        s.vz = (s.z - oz) / dt;
      }
      // getting nowhere: take another way
      if (s.path && !s.own) {
        s.stuck = got < s.pace * dt * 0.3 ? s.stuck + dt : Math.max(0, s.stuck - dt);
        if (s.stuck > 2.5 && walkOn(s)) s.stuck = 0;
      }
    }
    if (face === null) face = v > 0.25 ? Math.atan2(s.vx, s.vz) : s.heading;
    s.heading += clamp(wrap(face - s.heading) * (1 - Math.exp(-dt * 8)), -5 * dt, 5 * dt);
  };

  // Talking: one speaks for a while, the others look at them and nod
  const converse = (s, dt, dMe) => {
    const g = s.spot;
    if (!g || s.flee > 0) return;
    if (g.in.length < 2) {
      s.nod = s.act === 'phone' ? -0.5 : s.act === 'lap' ? -0.35 : Math.sin(clock * 0.3 + s.calm) * 0.08;
      if (dMe < 3 && !me.cart && s.calm % 1 > 0.4) (s.look2 = Math.atan2(me.x - s.x, me.z - s.z)), (s.nod = 0);
      else s.look2 = s.heading + Math.sin(clock * 0.23 + s.calm * 7) * 0.45;
      return;
    }
    if (g.in[0] === s && (g.turn = (g.turn ?? 0) - dt) < 0) {
      g.turn = rnd(2.5, 6.5);
      g.says = pick(g.in);
      g.at = pick(g.in.filter((q) => q !== g.says));
      const [x, y, z] = [g.x, s.y + 1.5, g.z];
      if (dMe < 22) {
        if (Math.random() < 0.13) sound.play('laugh', { at: [x, y, z], gain: 0.55, wait: 0.4 });
        else if (Math.random() < 0.62) sound.play('murmur', { at: [x, y, z], gain: 0.6 });
      }
    }
    const to = g.says === s ? g.at : g.says;
    if (!to || to.gone) return;
    s.look2 = Math.atan2(to.x - s.x, to.z - s.z);
    s.nod = g.says === s ? 0 : Math.max(0, Math.sin(clock * 5 + s.calm)) * Math.max(0, Math.sin(clock * 0.9 + s.calm * 3)) * -0.16;
    s.act = g.says === s ? 'talk' : s.pose === 'chair' ? 'lap' : s.look.wear === 'hoodie' || s.look.wear === 'coat' || s.look.wear === 'jacket' ? (s.calm > 5 && !s.pose ? 'pockets' : undefined) : undefined;
  };

  // --- Soft shadows for those too far away for real ones ---
  const blob = (() => {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      m = new THREE.MeshBasicMaterial({ color: '#0b0f14', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz*2.;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <color_fragment>', 'diffuseColor.a*=smoothstep(1.,.25,length(vQ));');
    };
    const q = new THREE.InstancedMesh(g, m, MAX);
    q.frustumCulled = false;
    q.count = 0;
    q.renderOrder = 1;
    crowd.group.add(q);
    return q;
  })();
  const shade = (s, n) => {
    // a long oval lying away from the sun
    const v = sun(),
      l = Math.hypot(v.x, v.z) || 1,
      ux = -v.x / l,
      uz = -v.z / l,
      tall = s.rest ? 0.9 : 1.65,
      len = Math.min(3.4, (tall * l) / Math.max(0.2, v.y)),
      cx = s.x + (ux * len) / 2,
      cz = s.z + (uz * len) / 2,
      y0 = ground.sample(s.x, s.z),
      rise = (ground.sample(s.x + ux * len, s.z + uz * len) - y0) / Math.max(len, 0.3),
      e = blob.instanceMatrix.array,
      o = n * 16,
      L = len + 0.55;
    // x axis across, z axis along the shadow and the slope of the ground
    e.set([-uz * 0.62, 0, ux * 0.62, 0, 0, 1, 0, 0, ux * L, rise * L, uz * L, 0, cx, y0 + (rise * len) / 2 + 0.05, cz, 1], o);
  };

  // --- Every frame ---
  let aside = false, // you are having your picture taken: nobody walks through it
    mx = 1e9,
    mz = 1e9,
    beat = 0,
    ready = false;
  const update = (dt) => {
    clock += dt;
    budget = 1;
    aside = posing();
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    seen.setFromProjectionMatrix(pm);
    const [S, T, rainy] = when();
    if (S !== season || T !== time || !!rainy !== wet || !ready || Math.hypot(me.x - mx, me.z - mz) > 40) {
      // another season, or you are suddenly somewhere else
      season = S;
      time = T;
      wet = !!rainy;
      ready = true;
      for (const b of list) b.fresh = null;
      reseed();
    }
    else if (filling > 0) fillUp(3);
    mx = me.x;
    mz = me.z;
    if ((beat += dt) > 0.12) {
      beat = 0;
      tend(false);
      indoors();
    }
    for (const s of all) s.d = Math.hypot(s.x - me.x, s.z - me.z);
    all.sort((a, b) => a.d - b.d);
    crowd.begin();
    let n = 0;
    const day = time !== 'night';
    for (let i = 0; i < all.length; i++) {
      const s = all[i];
      s.lag += dt;
      ball.center.set(s.x, s.y + 0.9, s.z);
      const vis = s.d < 420 && seen.intersectsSphere(ball),
        camD = Math.hypot(s.x - cam.position.x, s.z - cam.position.z),
        every = s.d < 24 ? 1 : vis ? (camD < 45 ? 1 : camD < 90 ? 2 : 4) : 5;
      if (!(s.d < 24) && (s.skip = (s.skip + 1) % every) && s.posed) {
        if (vis) draw(s, camD, false), day && s.d > 15 && s.y < 1e4 && !me.b && shade(s, n++);
        continue;
      }
      const t = Math.min(s.lag, 0.12);
      s.lag = 0;
      step(s, t);
      if (s.hi) answer(s, t);
      clear(s);
      const show = vis || s.d < 24;
      if (!show) s.away = true;
      if (show || !s.posed) {
        if (s.away) s.rig.still(); // the feet were left behind while nobody looked
        s.away = false;
        const o = s.o;
        o.x = s.x;
        o.y = s.y;
        o.z = s.z;
        o.heading = s.heading;
        o.vx = s.vx;
        o.vz = s.vz;
        o.act = s.act;
        o.rest = s.rest;
        o.lookYaw = s.look2 ?? s.heading;
        o.lookPitch = s.nod;
        s.rig.update(t, o);
        s.rig.group.updateMatrixWorld(true);
        crowd.pose(s.row, s.rig, s.kit);
        s.posed = true;
        if (s.d < 8) footfall(s);
      }
      if (show) {
        draw(s, camD, s.d < 18.5);
        if (day && s.d > 15 && !me.b && vis && !(aside && camD < 11)) shade(s, n++);
      }
    }
    crowd.end();
    blob.count = n;
    if (n) {
      blob.instanceMatrix.needsUpdate = true;
      blob.material.opacity = season === 'winter' ? 0.2 : 0.3;
    }
  };
  const draw = (s, camD, shadow) => !(aside && camD < 11) && crowd.draw(s.row, s.kit, camD, shadow, s.act === 'phone');
  const footfall = (s) => {
    s.rig.feet.forEach((f, i) => {
      const on = f.on && !s.rest;
      if (on && !s['on' + i] && Math.hypot(s.vx, s.vz) > 0.5) sound.play(me.b ? 'step-tile' : season === 'winter' ? 'step-snow' : isGrass(f.x, f.z) ? 'step-grass' : 'step-stone', { at: [f.x, f.y, f.z], power: 0.2, gain: 0.3 });
      s['on' + i] = on;
    });
  };

  // Someone extra, who stays until removed.
  //   path: [[x, z], ...] to follow, once or round and round with loop: true
  //   spot: [x, z, heading] to stand at
  //   activity: 'jog' (faster), 'stand', 'walk', or your own word
  //   look: as in person.js, pace: metres per second, act: 'phone' | 'talk' | 'straps' | 'pockets'
  //   drive(dt, s): called every step, for poses and movement of your own; s.o is what the rig gets, s.rig has the bones
  // Returns the person; call students.remove(s) to send them off.
  const add = ({ path, spot, activity = path ? 'walk' : 'stand', look, pace, loop = false, act, drive, arrived } = {}) => {
    const s = make({ look: look && { ...dressed(season), ...look } });
    if (!s) return null;
    s.own = true;
    scene.add(s.rig.group); // so that things can be put in their hands
    s.doing = activity;
    s.pace = pace ?? (activity === 'jog' ? rnd(2.8, 3.6) : s.pace);
    s.loop = loop;
    s.act = act;
    s.drive = drive;
    s.arrived = arrived;
    if (path) {
      s.path = path;
      s.i = 1 % path.length;
      put(s, path[0][0], path[0][1], path[1] ? Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]) : 0);
    } else {
      s.home = spot;
      put(s, spot[0], spot[1], spot[2] ?? 0);
    }
    return s;
  };
  // You wave: whoever is near and sees you waves back. Returns how many
  const greet = (hello) => {
    let n = 0;
    for (const s of all) {
      if (s.d > 13 || s.led || s.flee > 0 || Math.abs(s.y - me.y) > 1.5 || s.hi) continue;
      if (n > 5) break;
      s.hi = { wait: 0.35 + s.d * 0.05 + Math.random() * 0.5, left: 1.7, act: hello() };
      s.hi.act.left = 1.7;
      n++;
    }
    return n;
  };
  const answer = (s, dt) => {
    const h = s.hi;
    s.look2 = Math.atan2(me.x - s.x, me.z - s.z);
    s.nod = 0;
    if ((h.wait -= dt) > 0) return;
    if (!h.said) {
      h.said = true;
      h.old = s.act;
      sound.play('hello', { at: [s.x, s.y + 1.5, s.z], power: s.look.body === 'fem' ? 1 : 0.3, gain: 0.9 });
    }
    s.act = h.act;
    if (!s.path && !s.rest && !s.vx) s.heading += wrap(s.look2 - s.heading) * (1 - Math.exp(-dt * 5));
    if ((h.act.left = h.left -= dt) <= 0) (s.act = h.old), (s.hi = null);
  };
  return {
    list: all,
    greet,
    update,
    block,
    add,
    remove: (s) => s && !s.gone && drop(s),
    // Footpaths from place to place, as one smooth line
    way(points) {
      const P = [];
      let n = nodeNear(...points[0], 60);
      for (const q of points.slice(1)) {
        const m = nodeNear(...q, 60),
          r = m >= 0 && n >= 0 && route(n, m);
        if (!r) continue;
        P.push(...(P.length ? r.slice(1) : r));
        n = m;
      }
      return smoothPath(P, 0);
    },
    near(x, z, r) {
      let b = null;
      for (const s of all) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < r) (r = d), (b = s);
      }
      return b;
    },
    spots,
    gates,
    crowd,
    reseed,
    get clock() {
      return clock;
    },
  };
}
