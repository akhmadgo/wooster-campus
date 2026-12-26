// A horse and buggy on Beall Avenue. Wayne County has one of the largest Amish settlements anywhere, and their black
// buggies are a common sight in Wooster. It keeps to the right-hand lane, waits for anyone in front of it, and goes on.
import * as THREE from 'three';
import { smin, limb, chain as links, egg, mirror, polygonise } from './surface.js';
import { sound } from './sound.js';

const ROAD = -29, // Beall runs straight north and south here
  LANE = 4,
  FROM = -300,
  TO = 238,
  PACE = 3.4, // metres per second, an easy trot
  STRIDE = 2.5, // metres from one step of a hoof to its next
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);

sound.define('hoof', (s, p) => {
  s.tone(620 + 260 * p, 0.05, { end: 300, wave: 'triangle', gain: 0.3 });
  s.noise(0.035, { type: 'bandpass', freq: 1500 + 700 * p, q: 2, gain: 0.35 });
});

// Many pieces with colours of their own, drawn as one
const merge = (list) => {
  const P = [], N = [], C = [], I = [];
  for (const [geo, color, m] of list) {
    const g = geo.clone();
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position,
      n = g.attributes.normal,
      c = new THREE.Color(color),
      o = P.length / 3;
    for (let i = 0; i < p.count; i++) P.push(p.getX(i), p.getY(i), p.getZ(i)), N.push(n.getX(i), n.getY(i), n.getZ(i)), C.push(c.r, c.g, c.b);
    if (g.index) for (const i of g.index.array) I.push(i + o);
    else for (let i = 0; i < p.count; i++) I.push(i + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
};
const chain = (...p) => links(...p.map(([x, y, z, r]) => [[x, y, z], r]));
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const bar = (a, b, r, r2 = r) => {
  const A = V(...a),
    d = V(...b).sub(A),
    g = new THREE.CylinderGeometry(r2, r, d.length(), 7);
  return g.applyMatrix4(new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), V(1, 1, 1)));
};
const solid = (f, b, cell) => {
  const m = polygonise(f, b, cell),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
  g.setIndex([...m.idx]);
  return g;
};
const COAT = '#2b1a11',
  DARK = '#0e0b0a',
  STRAP = '#0b0b0c';

// --- The horse: forward is +z, the withers 1.58 m high ---
function horse(M) {
  const union = (k, ...f) => (x, y, z) => f.reduce((d, q) => smin(d, q(x, y, z), k), 1e3);
  const body = mirror(union(0.09,
    egg([0, 1.2, 0.02], [0.27, 0.31, 0.7]),
    egg([0.06, 1.2, 0.5], [0.2, 0.32, 0.3]),
    egg([0.07, 1.27, -0.55], [0.21, 0.29, 0.36]),
    egg([0.13, 1.05, 0.5], [0.1, 0.26, 0.17]),
    egg([0.14, 1.02, -0.58], [0.115, 0.32, 0.22]),
    limb([0, 1.42, 0.35], [0, 1.48, 0.12], 0.13, 0.09)));
  const neck = mirror(union(0.06, limb([0, 1.36, 0.52], [0, 1.86, 0.98], 0.17, 0.1), limb([0, 1.2, 0.6], [0, 1.68, 0.96], 0.14, 0.075)));
  const head = mirror(union(0.035,
    limb([0, 1.93, 1.03], [0, 1.6, 1.39], 0.1, 0.062),
    egg([0.035, 1.8, 1.09], [0.065, 0.12, 0.1]),
    egg([0.02, 1.585, 1.4], [0.052, 0.055, 0.06]),
    limb([0.065, 2.0, 0.97], [0.075, 2.13, 0.985], 0.032, 0.01)));
  const all = (x, y, z) => smin(smin(body(x, y, z), neck(x, y, z), 0.12), head(x, y, z), 0.05),
    S = solid(all, [-0.42, 0.65, -1.05, 0.42, 2.18, 1.52], 0.034);
  // black mane, muzzle and points
  const c = new THREE.Color(COAT),
    k = new THREE.Color(DARK),
    p = S.attributes.position,
    C = [];
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      q = c.clone().lerp(k, Math.min(1, Math.max(0, (z - 1.27) / 0.1)) * 0.8);
    C.push(q.r, q.g, q.b);
  }
  S.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const root = new THREE.Group(),
    torso = new THREE.Group(),
    add = (g, m, to = torso) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = true;
      to.add(q);
      return q;
    };
  root.add(torso);
  add(S, M.coat);
  const mane = solid(chain([0.015, 1.6, 0.42, 0.045], [0.02, 1.83, 0.66, 0.06], [0.02, 2.03, 0.9, 0.05], [0.0, 2.05, 1.03, 0.04], [0, 1.94, 1.13, 0.022]), [-0.12, 1.48, 0.3, 0.12, 2.14, 1.2], 0.024);
  // straps lie around the body: rings scaled to it
  const hoop = (x, y, z, rx, ry, w, tilt = 0) => [new THREE.TorusGeometry(1, 0.02, 5, 28).scale(rx, ry, w), STRAP, at(x, y, z, tilt)];
  add(merge([
    [mane, DARK],
    hoop(0, 1.21, 0.2, 0.292, 0.335, 1.3), // girth
    hoop(0, 1.24, -0.2, 0.275, 0.31, 0.9),
    hoop(0, 1.83, 1.13, 0.108, 0.135, 0.5, 0.85), // bridle
    hoop(0, 1.69, 1.28, 0.083, 0.095, 0.4, 0.85),
    [bar([0, 1.545, 0.3], [0, 1.575, -0.75], 0.014), STRAP],
    ...[1, -1].flatMap((s) => [
      [box(0.012, 0.075, 0.075), STRAP, at(s * 0.108, 1.87, 1.13, 0, s * 0.25)], // blinkers
      [bar([s * 0.29, 1.18, 0.2], [s * 0.2, 1.2, 0.72], 0.018), STRAP],
      [bar([s * 0.2, 1.2, 0.72], [0, 1.19, 0.835], 0.018), STRAP],
      [bar([s * 0.29, 1.2, 0.2], [s * 0.29, 1.18, -0.62], 0.013), STRAP],
      [new THREE.SphereGeometry(0.016, 8, 6), '#020202', at(s * 0.088, 1.87, 1.155)],
    ]),
  ]), M.gear);
  const tail = new THREE.Group();
  tail.position.set(0, 1.42, -0.88);
  add(merge([[solid(chain([0, 0, 0, 0.045], [0, -0.14, -0.13, 0.06], [0, -0.45, -0.17, 0.075], [0, -0.78, -0.13, 0.03]), [-0.12, -0.9, -0.3, 0.12, 0.08, 0.1], 0.026), DARK]]), M.gear, tail);
  torso.add(tail);
  // legs: two parts each, set so that the hoof stands still on the road
  const upper = (a, r1, r2) => merge([[solid(limb([0, 0, 0], [0, -a, 0], r1, r2), [-0.15, -a - 0.09, -0.15, 0.15, 0.15, 0.15], 0.026), COAT]]),
    lower = (b) => merge([
      [solid(chain([0, 0, 0, 0.052], [0, -0.1, 0, 0.036], [0, -b + 0.2, 0, 0.031], [0, -b + 0.14, 0, 0.042], [0, -b + 0.06, 0.035, 0.034]), [-0.08, -b, -0.09, 0.08, 0.08, 0.11], 0.017), DARK],
      [new THREE.CylinderGeometry(0.045, 0.064, 0.085, 12), '#1d1814', at(0, -b + 0.042, 0.05)],
    ]);
  const F = [upper(0.46, 0.105, 0.052), lower(0.53)],
    H = [upper(0.5, 0.13, 0.055), lower(0.56)];
  const legs = [[1, 0.5, 0], [-1, 0.5, 0.5], [1, -0.6, 0.5], [-1, -0.6, 0]].map(([s, z, ph]) => {
    const fore = z > 0,
      g = new THREE.Group(),
      low = new THREE.Group(),
      a = fore ? 0.46 : 0.5,
      b = fore ? 0.53 : 0.56;
    g.position.set(s * 0.15, 0.965, z);
    low.position.y = -a;
    add((fore ? F : H)[0], M.coat, g);
    add((fore ? F : H)[1], M.coat, low);
    g.add(low);
    root.add(g);
    return { g, low, a, b, z, ph, fore, y0: 0.965, down: true };
  });
  // d: the way gone, k: 0 standing to 1 trotting. Returns the hooves that touched down
  const step = (d, k) => {
    const hits = [],
      duty = 0.46,
      reach = (STRIDE * duty) / 2,
      bob = 0.03 * k * Math.cos((d / STRIDE) * 4 * Math.PI + 0.6);
    torso.position.y = bob;
    torso.rotation.x = -bob * 0.25;
    tail.rotation.x = 0.12 * k + 0.05 * Math.sin(d * 2.1);
    tail.rotation.z = 0.09 * Math.sin(d * 1.3 + 0.4);
    for (const l of legs) {
      const u = (((d / STRIDE + l.ph) % 1) + 1) % 1,
        stance = u < duty,
        w = stance ? u / duty : (u - duty) / (1 - duty),
        e = w * w * (3 - 2 * w),
        fz = (stance ? reach - 2 * reach * w : -reach + 2 * reach * e) * k,
        fy = (stance ? 0 : 0.2 * Math.sin(Math.PI * w)) * k;
      if (stance && !l.down && k > 0.3) hits.push(l);
      l.down = stance;
      const y = l.y0 + bob - fy,
        L = Math.min(l.a + l.b - 0.002, Math.hypot(y, fz)),
        A = Math.acos(Math.min(1, (l.a * l.a + L * L - l.b * l.b) / (2 * l.a * L))),
        B = Math.PI - Math.acos(Math.max(-1, Math.min(1, (l.a * l.a + l.b * l.b - L * L) / (2 * l.a * l.b)))),
        dir = Math.atan2(-fz, y),
        s = l.fore ? 1 : -1; // knees bend forward, hocks back
      l.g.position.y = l.y0 + bob;
      l.g.rotation.x = dir - s * A;
      l.low.rotation.x = s * B;
    }
    return hits;
  };
  return { root, step };
}

// --- The buggy ---
function buggy(M) {
  const g = new THREE.Group(),
    BLACK = '#0c0c0e',
    add = (geo, m, to = g) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = true;
      to.add(q);
      return q;
    },
    w = 0.58,
    z0 = -3.35, // back
    z1 = -1.62; // front
  add(merge([
    [box(w * 2, 0.06, z1 - z0 + 0.3), BLACK, at(0, 0.78, (z0 + z1) / 2 + 0.15)],
    [box(w * 2 - 0.06, 0.42, 0.04), BLACK, at(0, 1.0, z1 + 0.28, -0.22)], // dash
    ...[1, -1].flatMap((s) => [
      [box(0.035, 0.5, z1 - z0), BLACK, at(s * w, 1.05, (z0 + z1) / 2)],
      [box(0.035, 0.68, 0.86), BLACK, at(s * w, 1.62, z0 + 0.43)],
      [box(0.045, 0.72, 0.05), BLACK, at(s * w, 1.62, z1)],
      [box(0.036, 0.1, z1 - z0), BLACK, at(s * w, 1.93, (z0 + z1) / 2)],
      [box(0.01, 0.025, 0.7), '#d8d8d4', at(s * (w + 0.02), 0.84, z0 + 0.5)], // reflecting tape
      [bar([s * 0.42, 1.02, -1.35], [s * 0.36, 1.06, 0.42], 0.021, 0.017), '#17120e'], // shafts
      [bar([s * 0.4, 0.62, -1.7], [s * 0.42, 1.02, -1.35], 0.021), '#17120e'],
      [bar([s * 0.05, 1.42, -1.55], [s * 0.1, 1.72, 1.24], 0.006), STRAP], // reins
      [new THREE.CylinderGeometry(0.05, 0.05, 0.06, 14), '#1a1a1c', at(s * (w + 0.05), 1.18, z1 + 0.04, Math.PI / 2)],
    ]),
    [box(w * 2, 1.12, 0.035), BLACK, at(0, 1.36, z0)],
    [box(0.4, 0.26, 0.04), '#23282d', at(0, 1.72, z0 - 0.004)], // small rear window
    [box(w * 2 + 0.1, 0.04, z1 - z0 + 0.26), BLACK, at(0, 1.98, (z0 + z1) / 2 + 0.05)],
    [box(w * 1.5, 0.035, z1 - z0 + 0.22), BLACK, at(0, 2.01, (z0 + z1) / 2 + 0.05)],
    [box(w * 2 - 0.08, 0.1, 0.42), '#1c1a1c', at(0, 1.12, z0 + 1.02)], // seat
    [box(w * 2 - 0.08, 0.5, 0.08), '#1c1a1c', at(0, 1.38, z0 + 0.8)],
    [box(0.9, 0.022, 0.012), '#d8d8d4', at(0, 0.87, z0 - 0.022)],
    ...[-1.85, -3.02].flatMap((z) => [
      [bar([-0.72, z < -2 ? 0.56 : 0.5, z], [0.72, z < -2 ? 0.56 : 0.5, z], 0.02), BLACK],
      ...[1, -1].map((s) => [new THREE.TorusGeometry(0.2, 0.014, 5, 20).scale(1, 0.42, 1), BLACK, at(s * 0.3, 0.66, z)]),
    ]),
  ]), M.gear);
  // the triangle for slow vehicles
  const tri = (r) => {
    const s = new THREE.Shape([0, 1, 2].map((i) => new THREE.Vector2(Math.sin((i * 2 * Math.PI) / 3) * r, Math.cos((i * 2 * Math.PI) / 3) * r)));
    return new THREE.ShapeGeometry(s);
  };
  add(merge([[tri(0.235), '#a3161a', at(0, 1.16, z0 - 0.024, 0, Math.PI)], [tri(0.17), '#ff5a12', at(0, 1.16, z0 - 0.028, 0, Math.PI)]]), M.sign);
  const lens = (r) => new THREE.CylinderGeometry(r, r, 0.03, 14);
  add(merge([1, -1].map((s) => [lens(0.038), '#ffffff', at(s * 0.46, 1.42, z0 - 0.03, Math.PI / 2)])), M.red);
  add(merge([1, -1].map((s) => [lens(0.04), '#ffffff', at(s * (w + 0.05), 1.18, z1 + 0.08, Math.PI / 2)])), M.white);
  // the driver: straw hat, beard, blue shirt, dark vest
  const y = 1.17,
    z = z0 + 1.06,
    x = 0.2;
  add(merge([
    [new THREE.SphereGeometry(1, 16, 12).scale(0.19, 0.3, 0.14), '#2a4a6b', at(x, y + 0.27, z)],
    [new THREE.SphereGeometry(1, 16, 12).scale(0.194, 0.24, 0.13), '#121214', at(x, y + 0.23, z - 0.016)],
    [new THREE.SphereGeometry(1, 18, 14).scale(0.082, 0.11, 0.095), '#d0a07c', at(x, y + 0.65, z + 0.02)],
    [new THREE.SphereGeometry(1, 14, 10).scale(0.07, 0.085, 0.06), '#4a2f1c', at(x, y + 0.565, z + 0.06)],
    [new THREE.SphereGeometry(1, 14, 10).scale(0.088, 0.085, 0.08), '#4a2f1c', at(x, y + 0.665, z - 0.012)],
    [new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24), '#c9a865', at(x, y + 0.71, z + 0.01, 0.05)],
    [new THREE.CylinderGeometry(0.082, 0.098, 0.085, 20), '#c9a865', at(x, y + 0.755, z + 0.01)],
    [new THREE.CylinderGeometry(0.1, 0.1, 0.022, 20), '#17171a', at(x, y + 0.725, z + 0.01)],
    ...[1, -1].flatMap((s) => [
      [bar([x + s * 0.17, y + 0.42, z], [x + s * 0.2, y + 0.18, z + 0.12], 0.05, 0.043), '#2a4a6b'],
      [bar([x + s * 0.2, y + 0.18, z + 0.12], [x + s * 0.06, y + 0.24, z + 0.36], 0.042, 0.034), '#2a4a6b'],
      [new THREE.SphereGeometry(0.043, 10, 8), '#d0a07c', at(x + s * 0.05, y + 0.25, z + 0.39)],
      [bar([x + s * 0.09, y + 0.03, z + 0.02], [x + s * 0.1, y + 0.05, z + 0.42], 0.075, 0.06), '#17171a'],
      [bar([x + s * 0.1, y + 0.05, z + 0.42], [x + s * 0.1, y - 0.33, z + 0.5], 0.058, 0.045), '#17171a'],
    ]),
  ]), M.gear);
  // wheels with sixteen spokes
  const wheel = (r) => {
    const L = [[new THREE.TorusGeometry(r, 0.02, 7, 44), '#19191b'], [new THREE.TorusGeometry(r + 0.012, 0.014, 6, 44), '#55555a'], [new THREE.CylinderGeometry(0.05, 0.05, 0.13, 12), '#19191b', at(0, 0, 0, Math.PI / 2)]];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      L.push([bar([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], 0.014, 0.01), '#19191b']);
    }
    return merge(L).rotateY(Math.PI / 2);
  };
  const front = wheel(0.476),
    back = wheel(0.536),
    wheels = [];
  for (const s of [1, -1])
    for (const [geo, r, wz] of [[front, 0.5, -1.85], [back, 0.56, -3.02]]) {
      const q = add(geo, M.gear);
      q.position.set(s * 0.73, r, wz);
      wheels.push([q, r]);
    }
  return { root: g, roll: (d) => wheels.forEach(([q, r]) => (q.rotation.x = d / r)) };
}

export function createBuggy({ scene, ground, me, students, night }) {
  let rig = null,
    go = 1, // 1: south, -1: north
    z = -70,
    v = PACE,
    gone = 0,
    wait = 0;
  const build = () => {
    const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
      M = { coat: std({ roughness: 0.5 }), gear: std({ roughness: 0.55 }), sign: std({ roughness: 0.6, emissive: '#ff4a10', emissiveIntensity: 0.18 }), red: std({ color: '#7a0d0d', emissive: '#ff1a10', emissiveIntensity: 0.3 }), white: std({ color: '#e8e2d0', emissive: '#fff0cf', emissiveIntensity: 0.2 }) },
      root = new THREE.Group(),
      h = horse(M),
      b = buggy(M);
    root.add(h.root, b.root);
    root.rotation.order = 'YXZ';
    scene.add(root);
    rig = { root, h, b, M };
  };
  // whoever stands ahead in the lane: how far off
  const ahead = () => {
    let best = 99;
    const see = (q) => {
      const a = (q.z - z) * go,
        x = (q.x - (ROAD - LANE * go)) * go;
      if (a > 1 && a < 14 && Math.abs(x) < 1.5) best = Math.min(best, a);
    };
    if (!me.b) see(me.cart || me);
    for (const s of students.list || []) if (Math.abs(s.x - ROAD) < 9) see(s);
    return best;
  };
  return {
    get at() {
      return { x: ROAD - LANE * go, z, go, rig };
    },
    // for filming and tests
    set(where, way = 1) {
      go = way;
      z = where;
      wait = 0;
      v = PACE;
    },
    update(dt) {
      if (wait > 0) {
        if (rig) rig.root.visible = false;
        if ((wait -= dt) > 0) return;
        go = -go;
        z = go > 0 ? FROM : TO;
      }
      const a = ahead(),
        want = a < 3.6 ? 0 : Math.min(PACE, (a - 3.4) * 0.7);
      v += Math.max(-4 * dt, Math.min(1.3 * dt, want - v));
      if (v < 0.03 && !want) v = 0;
      z += v * go * dt;
      gone += v * dt;
      if (go > 0 ? z > TO : z < FROM) wait = 20 + Math.random() * 30;
      const x = ROAD - LANE * go,
        d = Math.hypot(me.x - x, me.z - z),
        near = d < 230;
      if (!rig) {
        if (!near) return;
        build();
      }
      rig.root.visible = near;
      if (!near) return;
      const y = ground.sample(x, z),
        y2 = ground.sample(x, z - 3 * go);
      rig.root.position.set(x, y, z);
      rig.root.rotation.set(-Math.atan2(y - y2, 3), go > 0 ? 0 : Math.PI, 0);
      const hits = rig.h.step(gone, Math.min(1, v / 2.2));
      rig.b.roll(gone);
      rig.b.root.position.y = 0;
      if (d < 60) for (const l of hits) sound.play('hoof', { at: [x, y, z + l.z * go], power: l.fore ? 0.7 : 0.35, gain: 0.9 });
      const n = night();
      rig.M.red.emissiveIntensity = n ? 2.4 : 0.3;
      rig.M.white.emissiveIntensity = n ? 2.6 : 0.2;
      // nobody walks through it
      if (!me.b && !me.cart && Math.abs(me.y - y) < 1.6) {
        const u = (me.z - z) * go,
          w = me.x - x;
        if (u > -3.7 && u < 1.6 && Math.abs(w) < 1) {
          if (u > 1.1) me.z = z + 1.6 * go;
          else me.x = x + Math.sign(w || 1);
        }
      }
    },
  };
}
