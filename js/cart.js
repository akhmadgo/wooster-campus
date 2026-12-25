// Golf carts: the model, how it drives, and the hum of the motor. Each cart faces +z at heading 0.
import * as THREE from 'three';
import { createCrashes, pane } from './crash.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  V3 = THREE.Vector3,
  BASE = 1.66, // between the axles
  TRACK = 0.47,
  WHEEL = 0.235,
  TOP = 9;

// --- Model ---
class Kit {
  // collects pieces with a colour each, then makes one geometry
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  add(geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    const k = new THREE.Color(color),
      P = g.attributes.position.array,
      N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]);
      this.n.push(N[i], N[i + 1], N[i + 2]);
      this.c.push(k.r, k.g, k.b);
    }
    return this;
  }
  tube(a, b, r, color) {
    const A = new V3(...a),
      d = new V3(...b).sub(A),
      l = d.length();
    return this.add(
      new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, l / 2, 0),
      color,
      new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1)),
    );
  }
  // rounded block: centre, full size, corner radius, tilt about x
  block([x, y, z], [w, h, d], r, color, tilt = 0) {
    const s = new THREE.Shape(),
      a = w / 2 - r,
      b = d / 2 - r,
      e = Math.min(r, h / 2 - 0.001);
    const R = Math.max(0.001, r - e + 0.004);
    s.absarc(a, b, R, 0, Math.PI / 2);
    s.absarc(-a, b, R, Math.PI / 2, Math.PI);
    s.absarc(-a, -b, R, Math.PI, Math.PI * 1.5);
    s.absarc(a, -b, R, Math.PI * 1.5, Math.PI * 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * e, bevelThickness: e, bevelSize: r - R, bevelSegments: 4, curveSegments: 6 });
    g.translate(0, 0, -(h - 2 * e) / 2).rotateX(-Math.PI / 2);
    return this.add(g, color, new THREE.Matrix4().makeRotationX(tilt).setPosition(x, y, z));
  }
  // side view [z, y] pulled across the width
  side(shape, w, bevel, color) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 14 });
    g.translate(0, 0, -(w - 2 * bevel) / 2).rotateY(-Math.PI / 2);
    return this.add(g, color);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const FRONT = 0.84,
  REAR = FRONT - BASE,
  GOLD = '#c08a22',
  INK = '#19191b',
  CREAM = '#e6dfcf',
  STEEL = '#8e9296',
  SEAT = '#d2c6ab';

function model() {
  const paint = new Kit(),
    trim = new Kit(),
    s = new THREE.Shape();
  // body in side view: nose, dash, floor, seat base, rear deck, wheel arches
  s.moveTo(1.2, 0.3);
  s.quadraticCurveTo(1.27, 0.5, 1.12, 0.66);
  s.quadraticCurveTo(1.0, 0.8, 0.8, 0.86);
  s.lineTo(0.7, 0.87);
  s.quadraticCurveTo(0.64, 0.86, 0.63, 0.78);
  s.lineTo(0.53, 0.42);
  s.quadraticCurveTo(0.5, 0.335, 0.42, 0.33);
  s.lineTo(0.08, 0.33);
  s.quadraticCurveTo(0.02, 0.33, 0, 0.4);
  s.lineTo(-0.05, 0.64);
  s.lineTo(-0.62, 0.64);
  s.lineTo(-0.66, 0.74);
  s.lineTo(-1.16, 0.74);
  s.quadraticCurveTo(-1.26, 0.72, -1.25, 0.6);
  s.lineTo(-1.2, 0.32);
  s.lineTo(REAR - 0.3, 0.3);
  s.absarc(REAR, 0.25, 0.3, Math.PI, 0, true);
  s.lineTo(FRONT - 0.3, 0.24);
  s.absarc(FRONT, 0.25, 0.3, Math.PI, 0, true);
  s.closePath();
  paint.side(s, 1.16, 0.045, GOLD);
  trim.block([0, 0.27, 0], [0.8, 0.14, 2.1], 0.04, INK); // underside
  trim.block([0, 0.345, 0.26], [1.02, 0.03, 0.5], 0.012, '#2c2c2e'); // floor mat
  trim.block([0, 0.36, 1.235], [0.98, 0.09, 0.07], 0.03, INK); // bumpers
  trim.block([0, 0.36, -1.25], [0.98, 0.09, 0.06], 0.028, INK);
  trim.block([0, 0.775, 0.68], [1.04, 0.2, 0.1], 0.03, INK, -0.25); // dash
  trim.block([-0.27, 0.8, 0.622], [0.3, 0.1, 0.02], 0.008, '#3b3b3e', -0.25);
  trim.block([0, 0.735, -0.31], [1.04, 0.17, 0.52], 0.06, SEAT, -0.05); // seat
  for (const x of [-0.265, 0.265]) trim.block([x, 1.08, -0.62], [0.49, 0.13, 0.46], 0.055, SEAT, -Math.PI / 2 + 0.16);
  trim.tube([-0.5, 1.05, -0.69], [0.5, 1.05, -0.69], 0.018, INK);
  for (const x of [-0.545, 0.545]) {
    // arm rests, roof posts
    trim.tube([x, 0.7, -0.56], [x, 0.94, -0.5], 0.016, INK);
    trim.tube([x, 0.94, -0.5], [x, 0.94, -0.18], 0.02, INK);
    trim.tube([x, 0.94, -0.18], [x, 0.68, -0.12], 0.016, INK);
    trim.tube([x * 0.97, 0.8, 0.82], [x * 0.93, 1.86, 0.5], 0.019, INK);
    trim.tube([x * 0.97, 0.7, -0.76], [x * 0.93, 1.86, -0.72], 0.019, INK);
  }
  // rear cargo rail
  for (const x of [-0.5, 0.5]) {
    trim.tube([x, 0.74, -1.2], [x, 0.92, -1.2], 0.013, INK);
    trim.tube([x, 0.92, -1.2], [x, 0.92, -0.76], 0.013, INK);
  }
  trim.tube([-0.5, 0.92, -1.2], [0.5, 0.92, -1.2], 0.013, INK);
  paint.block([0, 1.9, -0.13], [1.24, 0.085, 1.62], 0.042, CREAM); // roof
  paint.block([0, 0.52, -1.245], [0.34, 0.12, 0.02], 0.009, CREAM); // plate
  paint.block([0, 0.555, 0.02], [1.168, 0.045, 1.2], 0.004, INK); // side stripe
  trim.tube([0.27, 0.8, 0.62], [0.27, 1.03, 0.235], 0.022, INK); // steering column
  trim.block([0.1, 0.36, 0.45], [0.09, 0.02, 0.13], 0.008, STEEL, -0.7); // pedals
  trim.block([0.33, 0.36, 0.45], [0.09, 0.02, 0.13], 0.008, STEEL, -0.7);
  const glass = new THREE.PlaneGeometry(0.98, 0.94).rotateX(-0.3).translate(0, 1.35, 0.665);
  const lens = new Kit(),
    tail = new Kit();
  for (const x of [-0.4, 0.4]) {
    trim.add(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 20).rotateX(Math.PI / 2).translate(x, 0.58, 1.155), INK);
    lens.add(new THREE.SphereGeometry(0.066, 18, 10).scale(1, 1, 0.45).translate(x, 0.58, 1.178), '#fffaf0');
    tail.block([x * 1.1, 0.63, -1.238], [0.12, 0.07, 0.03], 0.014, '#8d1a16');
  }
  // wheels: rounded tyre, dished hub with five spokes so that you can see them turn
  const wheel = new Kit(),
    r = WHEEL,
    prof = [
      [0.12, -0.085],
      [r - 0.03, -0.095],
      [r - 0.008, -0.075],
      [r, -0.045],
      [r, 0.045],
      [r - 0.008, 0.075],
      [r - 0.03, 0.095],
      [0.12, 0.085],
    ].map((p) => new THREE.Vector2(...p));
  wheel.add(new THREE.LatheGeometry(prof, 28).rotateZ(Math.PI / 2), '#1a1a1b');
  wheel.add(new THREE.CylinderGeometry(0.135, 0.135, 0.1, 24).rotateZ(Math.PI / 2), '#3a3b3d');
  for (const sd of [-1, 1]) {
    wheel.add(new THREE.TorusGeometry(0.128, 0.012, 8, 28).rotateY(Math.PI / 2).translate(0.078 * sd, 0, 0), '#c9c8c4');
    wheel.add(new THREE.CylinderGeometry(0.036, 0.042, 0.03, 14).rotateZ(Math.PI / 2).translate(0.074 * sd, 0, 0), '#c9c8c4');
    for (let i = 0; i < 5; i++) wheel.add(new THREE.BoxGeometry(0.02, 0.1, 0.03).translate(0.066 * sd, 0.075, 0).rotateX((i * Math.PI * 2) / 5), '#c9c8c4');
  }
  const helm = new Kit();
  helm.add(new THREE.TorusGeometry(0.168, 0.0145, 10, 36), '#222224');
  helm.add(new THREE.CylinderGeometry(0.045, 0.05, 0.035, 18).rotateX(Math.PI / 2), '#222224');
  for (const a of [Math.PI / 2, Math.PI * 1.17, Math.PI * 1.83]) helm.tube([0, 0, 0], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0], 0.011, STEEL);
  return { paint: paint.geometry(), trim: trim.geometry(), glass, lens: lens.geometry(), tail: tail.geometry(), wheel: wheel.geometry(), helm: helm.geometry() };
}
const HELM = new V3(0.27, 1.05, 0.2),
  HELM_TILT = 0.82; // the wheel's face looks back and up at the driver

export function createCarts({ scene, ground, collide, spots, calm }) {
  const G = model(),
    screen = (b) => new THREE.MeshStandardMaterial({ map: pane(b), roughness: 0.04, metalness: 0.1, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.8, ...o }),
    mat = {
      paint: std({ roughness: 0.32, metalness: 0.08 }),
      trim: std({ roughness: 0.62 }),
      glass: screen(false),
      cracked: screen(true),
      lens: std({ roughness: 0.15, emissive: '#000000' }),
      lensOn: std({ roughness: 0.15, emissive: '#fff0cf', emissiveIntensity: 3 }),
      tail: std({ roughness: 0.3 }),
      tailOn: std({ roughness: 0.3, emissive: '#ff2a1a', emissiveIntensity: 1.6 }),
    };
  const list = [],
    crashes = createCrashes({ scene, G, ground, calm });
  const make = (x, z, heading) => {
    const group = new THREE.Group(),
      body = new THREE.Group(),
      add = (g, m, to, sh = true) => {
        const q = new THREE.Mesh(g, m);
        q.castShadow = sh;
        q.receiveShadow = true;
        to.add(q);
        return q;
      };
    const paint = add(G.paint, mat.paint, body),
      trim = add(G.trim, mat.trim, body),
      glass = add(G.glass, mat.glass, body, false),
      lens = add(G.lens, mat.lens, body, false),
      tail = add(G.tail, mat.tail, body, false),
      helm = new THREE.Group(),
      rim = add(G.helm, mat.trim, helm);
    helm.position.copy(HELM);
    helm.rotation.x = HELM_TILT;
    body.add(helm);
    group.add(body);
    const wheels = [
      [TRACK, FRONT],
      [-TRACK, FRONT],
      [TRACK, REAR],
      [-TRACK, REAR],
    ].map(([a, b]) => {
      const hub = new THREE.Group();
      hub.position.set(a, WHEEL, b);
      hub.add(add(G.wheel, mat.trim, hub));
      group.add(hub);
      return hub;
    });
    scene.add(group);
    const c = { x, z, y: ground.sample(x, z), heading, v: 0, steer: 0, roll: 0, dip: 0, spin: 0, group, body, wheels, rim, lens, tail, bump: 0, off: false, pitch: 0, bank: 0, paint, trim, glass, health: 1, broken: {}, bent: [0, 0, 0, 0], kx: 0, kz: 0, kr: 0, crash: 0, shake: 0 };
    list.push(c);
    collide.movers.push(c);
    pose(c, 1);
    return c;
  };
  // Sit the four wheels on the ground
  const pose = (c, k) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      h = (a, b) => ground.sample(c.x + s * b + o * a, c.z + o * b - s * a),
      fl = h(TRACK, FRONT),
      fr = h(-TRACK, FRONT),
      rl = h(TRACK, REAR),
      rr = h(-TRACK, REAR),
      f = (fl + fr) / 2,
      r = (rl + rr) / 2,
      y = Math.max(r + ((f - r) * -REAR) / BASE, ground.sample(c.x, c.z) - 0.04) + 0.02;
    c.y += (y - c.y) * k;
    c.pitch += (Math.atan2(f - r, BASE) - c.pitch) * k;
    c.bank += (Math.atan2((fl + rl - fr - rr) / 2, TRACK * 2) - c.bank) * k;
    c.group.position.set(c.x, c.y, c.z);
    c.group.rotation.set(-c.pitch, c.heading, c.bank, 'YXZ');
    c.body.rotation.set(c.dip, 0, c.roll);
    c.wheels.forEach((w, i) => {
      w.rotation.set(0, (i < 2 ? c.steer : 0) + c.bent[i], c.bent[i] * 0.8, 'YXZ');
      w.children[0].rotation.x = c.spin;
    });
    c.rim.rotation.z = -c.steer * 1.8;
    c.glass.material = c.cracked ? mat.cracked : mat.glass;
  };
  const DISCS = [-0.78, 0, 0.78],
    R = 0.6;
  // How far the whole cart would be pushed at a pose; 0 means it fits
  const squeeze = (c, x, z, h, y) => {
    let m = 0;
    for (const d of DISCS) {
      const q = collide.hull(x + Math.sin(h) * d, z + Math.cos(h) * d, R, y, c);
      m = Math.max(m, Math.hypot(q[0], q[1]));
    }
    return m;
  };
  const free = (c, x, z, h) => squeeze(c, x, z, h, ground.sample(x, z)) < 0.01 && !collide.building(x, z);

  // Put each cart at the first free place near where we want it
  for (const [x, z, h] of spots) {
    let at = null;
    for (let r = 0; r < 14 && !at; r += 0.7)
      for (let a = 0; a < 6.28 && !at; a += r ? 0.7 / r + 0.15 : 9) {
        const X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r;
        if (free(null, X, Z, h) && Math.abs(ground.sample(X + 1, Z) - ground.sample(X - 1, Z)) < 0.35) at = [X, Z];
      }
    if (at) make(at[0], at[1], h);
  }

  // Changes a cart's motion by a push of p m/s along n, d metres ahead of its middle
  const knock = (c, nx, nz, p, d) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      X = s * c.v + c.kx + nx * p,
      Z = o * c.v + c.kz + nz * p;
    c.v = s * X + o * Z; // the wheels take the part along the cart, the rest is a skid
    c.kx = X - s * c.v;
    c.kz = Z - o * c.v;
    c.kr = clamp(c.kr + d * (o * nx - s * nz) * p * 0.5, -2.4, 2.4);
  };
  // go: -1 to 1 (back, forward), turn: -1 to 1 (right, left), brake: true for the brake
  const drive = (c, dt, go, turn, brake) => {
    const was = c.v,
      dir = Math.sign(c.v),
      able = 0.5 + 0.5 * Math.min(1, c.health / 0.6); // a battered cart is slower
    if (c.health < 0.5 && Math.abs(c.v) > 1) turn = clamp(turn + 0.16, -1, 1); // and pulls to one side
    if (brake || (go && dir && Math.sign(go) !== dir && Math.abs(c.v) > 0.25)) c.v -= dir * Math.min(Math.abs(c.v), 7.5 * dt);
    else if (go > 0 && c.health > 0) c.v += 3.6 * go * Math.max(0, 1 - (c.v / ((TOP + 0.35) * able)) ** 2) * dt;
    else if (go < 0 && c.health > 0) c.v = Math.max(-2.8, c.v + 2.4 * go * dt);
    else c.v -= dir * Math.min(Math.abs(c.v), (0.9 + Math.abs(c.v) * 0.16) * dt);
    if (Math.abs(c.v) > 0.1 && !brake) c.v -= Math.sin(c.pitch) * 1.6 * dt; // hills
    c.v = clamp(c.v, -3, TOP + 0.4);
    const most = 0.56 / (1 + (c.v / 3.4) ** 2 * 0.62);
    c.steer += (turn * most - c.steer) * (1 - Math.exp(-dt * (turn ? 6.5 : 8)));
    const spin = (c.v * Math.tan(c.steer)) / BASE,
      steps = Math.max(1, Math.ceil((Math.abs(c.v) * dt) / 0.1));
    let hard = 0,
      where = null;
    for (let i = 0; i < steps; i++) {
      const t = dt / steps,
        ox = c.x,
        oz = c.z,
        oh = c.heading;
      c.heading += (spin + c.kr) * t;
      c.x += (Math.sin(c.heading) * c.v + c.kx) * t;
      c.z += (Math.cos(c.heading) * c.v + c.kz) * t;
      const before = squeeze(c, ox, oz, oh, c.y);
      for (let n = 0; n < 3; n++) {
        let hit = false;
        for (const d of DISCS) {
          const s = Math.sin(c.heading),
            o = Math.cos(c.heading),
            [px, pz, other] = collide.hull(c.x + s * d, c.z + o * d, R, c.y, c),
            l = Math.hypot(px, pz);
          if (l < 1e-4) continue;
          hit = true;
          c.x += px;
          c.z += pz;
          // a push on the nose turns the cart along the wall
          c.heading += clamp(((d * (o * px - s * pz)) / 0.6) * 0.8, -0.05, 0.05);
          const nx = px / l,
            nz = pz / l,
            os = other ? Math.sin(other.heading) * other.v + other.kx : 0,
            oc = other ? Math.cos(other.heading) * other.v + other.kz : 0,
            into = -((s * c.v + c.kx - os) * nx + (o * c.v + c.kz - oc) * nz); // closing speed
          if (into <= 0) continue;
          const at = [c.x + s * d - nx * R, c.z + o * d - nz * R];
          if (into > hard) {
            hard = into;
            where = { at, n: [nx, nz], other };
          }
          // bounce: walls and trees throw the cart back, another cart takes half of the blow
          const push = into * (into > 1.2 ? 1.27 : 1) * (other ? 0.55 : 1);
          knock(c, nx, nz, push, d);
          if (other) knock(other, -nx, -nz, push, (at[0] - other.x) * Math.sin(other.heading) + (at[1] - other.z) * Math.cos(other.heading));
        }
        if (!hit) break;
      }
      const now = squeeze(c, c.x, c.z, c.heading, c.y);
      if ((now > 0.05 && now > before) || collide.building(c.x, c.z) || Math.abs(c.x) > 418 || Math.abs(c.z) > 512) {
        c.x = ox;
        c.z = oz;
        c.heading = oh;
        c.v *= -0.1;
        c.kx = c.kz = c.kr = 0;
      }
    }
    const loss = Math.max(0, 1 - dt * 5);
    c.kx *= loss;
    c.kz *= loss;
    c.kr *= loss;
    if (Math.hypot(c.kx, c.kz) < 0.03 && Math.abs(c.kr) < 0.02) c.kx = c.kz = c.kr = 0;
    c.sore = Math.max(0, (c.sore || 0) - dt);
    if (hard > 1.2 && !c.sore) {
      c.sore = 0.18; // one blow, not one per frame
      crashes.hit(c, where.at, where.n, hard);
      if (where.other) crashes.hit(where.other, where.at, [-where.n[0], -where.n[1]], hard * 0.85);
      c.crash = hard;
      if (!calm) c.dip = Math.min(0.13, hard * 0.018) * Math.sign(was || 1);
    }
    c.spin += (c.v / WHEEL) * dt;
    const k = 1 - Math.exp(-dt * 6),
      soft = calm ? 0.4 : 1;
    c.roll += (clamp(-c.v * spin * 0.016, -0.09, 0.09) * -soft - c.roll) * k;
    c.dip += (clamp(-((c.v - was) / Math.max(dt, 1e-3)) * 0.011, -0.05, 0.07) * soft - c.dip) * k;
    c.lean = clamp(c.v * spin * 0.035, -0.22, 0.22) * soft;
    c.slow = go * dir < 0 || brake;
    pose(c, 1 - Math.exp(-dt * 16));
  };
  // A parked cart rolls to a stop
  const park = (c, dt) => {
    if (!c.v && !c.kx && !c.kz && !c.kr && Math.abs(c.steer) < 0.001 && Math.abs(c.dip) < 0.001) return;
    drive(c, dt, 0, 0, true);
    if (Math.abs(c.v) < 0.02 && Math.abs(c.steer) < 0.004) c.v = c.steer = 0;
  };

  // Where the driver's body goes, in the cart's own space
  const sit = { hip: new V3(0.27, 0.905, -0.3), feet: [new V3(0.37, 0.47, 0.34), new V3(0.15, 0.47, 0.36)], hands: [new V3(), new V3()], lean: 0 },
    hold = new V3();
  const seat = (c) => {
    c.rim.parent.updateMatrix();
    c.rim.updateMatrix();
    [0.25, Math.PI - 0.25].forEach((a, i) => {
      const s = i ? -1 : 1;
      // the rim's own x points to the driver's left
      hold.set(Math.cos(a) * 0.168, Math.sin(a) * 0.168, 0).applyMatrix4(c.rim.matrix).applyMatrix4(c.rim.parent.matrix);
      sit.hands[i].copy(hold).add(new V3(s * 0.012, 0.035, -0.085));
    });
    sit.lean = -(c.lean || 0) * 0.6;
    return sit;
  };

  // A clear place to stand beside the cart, driver's side first
  const exit = (c) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      y = ground.sample(c.x, c.z);
    const good = (a, b) => {
      const x = c.x + o * a + s * b,
        z = c.z - s * a + o * b,
        q = collide.pushOut(x, z, ground.sample(x, z)),
        st = collide.standing(x, z, ground.sample(x, z) + 0.2);
      if (Math.hypot(q[0] - x, q[1] - z) > 0.02 || st.b || Math.abs(st.y - y) > 0.8) return null;
      return collide.sweep(c.x, y + 1, c.z, x, y + 1, z, 0.12) === 1 ? [x, z] : null;
    };
    for (const p of [
      [1.05, -0.2],
      [1.05, 0.5],
      [1.05, -0.9],
      [-1.05, -0.2],
      [-1.05, 0.5],
      [-1.05, -0.9],
      [0, -1.85],
      [0, 1.85],
    ]) {
      const g = good(...p);
      if (g) return g;
    }
    for (let r = 1.9; r < 9; r += 0.45)
      for (let a = 0; a < 6.28; a += 0.4) {
        const g = good(Math.cos(a) * r, Math.sin(a) * r);
        if (g) return g;
      }
    return null;
  };
  const nearest = (x, z, max) => {
    let best = null;
    for (const c of list) {
      const dx = x - c.x,
        dz = z - c.z,
        a = Math.max(0, Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - 0.6),
        b = Math.max(0, Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - 1.25),
        d = Math.hypot(a, b);
      if (d < max) {
        max = d;
        best = c;
      }
    }
    return best;
  };

  // One lamp shared by whichever cart is being driven
  const beam = new THREE.SpotLight('#fff1d4', 0, 34, 0.5, 0.65, 1.2);
  beam.castShadow = false;
  scene.add(beam, beam.target);
  const lights = (c, night) => {
    const on = !!(c && night);
    beam.intensity = on ? 45 * (2 - (c.broken.lens0 || 0) - (c.broken.lens1 || 0)) : 0;
    for (const q of list) {
      q.lens.material = on && q === c ? mat.lensOn : mat.lens;
      q.tail.material = q === c && (on || q.slow) ? mat.tailOn : mat.tail;
    }
    if (!on) return;
    c.group.updateMatrixWorld();
    beam.position.set(0, 0.72, 1.25).applyMatrix4(c.group.matrixWorld);
    beam.target.position.set(0, -0.1, 9).applyMatrix4(c.group.matrixWorld);
  };
  return { list, drive, park, seat, exit, nearest, lights, free, TOP, looks: [mat.cracked, mat.lensOn, mat.tailOn], crashes, fix: crashes.fix };
}

// Soft electric motor: two quiet tones that rise with speed, plus tyre noise. Never starts by itself.
export function createMotor() {
  let ctx = null,
    n = null,
    muted = false;
  try {
    muted = localStorage.getItem('campus-mute') === '1';
  } catch {}
  const start = () => {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const out = ctx.createGain(),
          low = ctx.createBiquadFilter(),
          a = ctx.createOscillator(),
          b = ctx.createOscillator(),
          whine = ctx.createGain(),
          tone = ctx.createGain(),
          hiss = ctx.createBufferSource(),
          band = ctx.createBiquadFilter(),
          road = ctx.createGain(),
          buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
          d = buf.getChannelData(0);
        for (let i = 0, v = 0; i < d.length; i++) d[i] = (v = v * 0.96 + (Math.random() * 2 - 1) * 0.04) * 6;
        hiss.buffer = buf;
        hiss.loop = true;
        a.type = 'triangle';
        b.type = 'sine';
        low.type = 'lowpass';
        low.frequency.value = 900;
        band.type = 'bandpass';
        band.frequency.value = 320;
        band.Q.value = 0.5;
        out.gain.value = 0;
        whine.gain.value = 0.25;
        a.connect(tone).connect(low);
        b.connect(whine).connect(low);
        hiss.connect(band).connect(road).connect(low);
        low.connect(out).connect(ctx.destination);
        a.start();
        b.start();
        hiss.start();
        const N = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
          w = N.getChannelData(0);
        for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
        n = { noise: N, out, a, b, tone, whine, road };
      }
      ctx.resume?.()?.catch?.(() => {});
    } catch {
      ctx = n = null; // sound is refused here; the cart still drives
    }
  };
  const set = (speed, load) => {
    if (!n) return;
    const t = ctx.currentTime,
      v = Math.abs(speed) / TOP,
      to = (p, x, k = 0.08) => p.setTargetAtTime(x, t, k);
    to(n.a.frequency, 62 + v * 150);
    to(n.b.frequency, 190 + v * 640);
    to(n.tone.gain, 0.16 + 0.3 * load);
    to(n.whine.gain, 0.02 + 0.07 * v + 0.05 * load);
    to(n.road.gain, v * 0.5);
    to(n.out.gain, muted ? 0 : 0.05 + 0.13 * v + 0.05 * load, 0.12);
  };
  // Thud, crunch and a rattle of metal; hard is the closing speed
  const crash = (hard) => {
    if (!n || muted) return;
    const t = ctx.currentTime,
      loud = Math.min(1, hard / 7),
      voice = (node, type, freq, q, gain, len, delay = 0) => {
        const f = ctx.createBiquadFilter(),
          g = ctx.createGain();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        g.gain.setValueAtTime(0, t + delay);
        g.gain.linearRampToValueAtTime(gain * loud, t + delay + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, t + delay + len);
        node.connect(f).connect(g).connect(ctx.destination);
        node.start(t + delay, node.buffer ? Math.random() : undefined);
        node.stop(t + delay + len + 0.05);
      },
      grit = () => Object.assign(ctx.createBufferSource(), { buffer: n.noise }),
      thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(120, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    voice(thud, 'lowpass', 400, 0.5, 0.5, 0.26);
    voice(grit(), 'bandpass', 900, 0.6, 0.5, 0.22);
    if (hard > 2.4) {
      voice(grit(), 'bandpass', 2600, 5, 1.0, 0.35, 0.02);
      voice(grit(), 'bandpass', 4300, 9, 1.1, 0.5, 0.06);
    }
  };
  const stop = () => {
    if (!n) return;
    n.out.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
  };
  const mute = (m) => {
    muted = m;
    try {
      localStorage.setItem('campus-mute', m ? '1' : '0');
    } catch {}
    if (m) stop();
  };
  return { start, set, stop, mute, crash, get muted() { return muted; }, get running() { return !!n && ctx.state === 'running'; } };
}
