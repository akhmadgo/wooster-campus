// Golf carts: the model, how it drives, and the hum of the motor. Each cart faces +z at heading 0.
// Electric scooters (scooter.js) and bikes (bike.js) drive by the same rules with their own measures.
import * as THREE from 'three';
import { sound } from './sound.js';
import { createCrashes, pane } from './crash.js';
import { SCOOTER, scooterModel, assemble, stance } from './scooter.js';
import { BIKE, bikeModel, assembleBike, pedals, rider } from './bike.js';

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
  for (const x of [-0.579, 0.579]) paint.block([x, 0.575, -0.3], [0.012, 0.03, 0.46], 0.004, INK); // side stripe, under the seat only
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
const CART = {
  FRONT,
  REAR,
  BASE,
  WHEEL,
  TOP,
  discs: [-0.78, 0, 0.78],
  r: 0.6,
  half: [0.6, 1.25],
  gas: 3.6,
  brake: 7.5,
  back: 2.8,
  steer: (v) => 0.56 / (1 + (v / 3.4) ** 2 * 0.62),
  bounce: 1.27,
};
const HELM = new V3(0.27, 1.05, 0.2),
  HELM_TILT = 0.82; // the wheel's face looks back and up at the driver

export function createCarts({ scene, ground, collide, spots, scooters = [], bikes = [], calm }) {
  const G = model(),
    GS = scooterModel(Kit),
    GB = bikeModel(Kit),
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
    crashes = createCrashes({ scene, G, collide, calm });
  const make = (x, z, heading, kind) => {
    const group = new THREE.Group(),
      body = new THREE.Group(),
      add = (g, m, to, sh = true) => {
        const q = new THREE.Mesh(g, m);
        q.castShadow = sh;
        q.receiveShadow = true;
        to.add(q);
        return q;
      };
    const c = { kind, x, z, y: ground.sample(x, z), floor: ground.sample(x, z), b: null, lx: x, lz: z, heading, v: 0, steer: 0, roll: 0, dip: 0, spin: 0, group, body, bump: 0, off: false, pitch: 0, bank: 0, health: 1, broken: {}, bent: [0, 0, 0, 0], kx: 0, kz: 0, kr: 0, crash: 0, shake: 0 };
    group.add(body);
    scene.add(group);
    list.push(c);
    collide.movers.push(c);
    if (kind.scooter) {
      Object.assign(c, kind.bike ? assembleBike(GB, mat, add, body) : assemble(GS, mat, add, body), { scooter: true, bike: !!kind.bike, roll: PROP, down: 1 });
      pose(c, 1);
      return c;
    }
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
    Object.assign(c, { wheels, rim, lens, tail, paint, trim, glass });
    pose(c, 1);
    return c;
  };
  // The floor under a point near the cart: the ground, a storey of a building or a stair
  const under = (c, x, z) => {
    const y = collide.standing(x, z, c.floor + 0.35).y;
    return Math.abs(y - c.floor) < 1.3 ? y : c.floor;
  };
  // Indoors, but not in the open archway of Kauke
  const roofed = (c) => !!c.b && !(c.b.spec.arch && Math.abs(c.x - c.b.spec.arch.x) < 2.4 && c.floor < c.b.f0 + 1);
  const PROP = -0.11; // a parked scooter leans on its stand
  const pose = (c, k) => {
    if (c.scooter) return poseScooter(c, k);
    // Sit the four wheels on the ground
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      h = (a, b) => under(c, c.x + s * b + o * a, c.z + o * b - s * a),
      fl = h(TRACK, FRONT),
      fr = h(-TRACK, FRONT),
      rl = h(TRACK, REAR),
      rr = h(-TRACK, REAR),
      f = (fl + fr) / 2,
      r = (rl + rr) / 2,
      y = Math.max(r + ((f - r) * -REAR) / BASE, c.floor - 0.04) + 0.02;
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
  const poseScooter = (c, k) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      { FRONT: F, REAR: B, BASE: L } = c.kind,
      f = under(c, c.x + s * F, c.z + o * F),
      r = under(c, c.x + s * B, c.z + o * B);
    c.y += (r + ((f - r) * -B) / L + 0.015 - c.y) * k;
    c.pitch += (Math.atan2(f - r, L) - c.pitch) * k;
    c.group.position.set(c.x, c.y, c.z);
    c.group.rotation.set(-c.pitch, c.heading, 0, 'YXZ');
    c.body.rotation.z = c.roll;
    c.rim.rotation.y = c.steer;
    for (const w of c.wheels) w.children[0].rotation.x = c.spin;
    c.prop.visible = !c.off;
    if (c.bike) pedals(c);
  };
  // How far the whole cart would be pushed at a pose; 0 means it fits
  const squeeze = (c, x, z, h, y) => {
    let m = 0;
    for (const d of c.kind.discs) {
      const q = collide.hull(x + Math.sin(h) * d, z + Math.cos(h) * d, c.kind.r, y, c);
      m = Math.max(m, Math.hypot(q[0], q[1]));
    }
    return m;
  };
  const free = (c, x, z, h) => squeeze(c, x, z, h, ground.sample(x, z)) < 0.01 && !collide.building(x, z);

  // Put each one at the first free place near where we want it
  for (const [kind, x, z, h] of [...spots.map((q) => [CART, ...q]), ...scooters.map((q) => [SCOOTER, ...q]), ...bikes.map((q) => [BIKE, ...q])]) {
    const probe = { kind };
    let at = null;
    for (let r = 0; r < 14 && !at; r += 0.7)
      for (let a = 0; a < 6.28 && !at; a += r ? 0.7 / r + 0.15 : 9) {
        const X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r;
        if (free(probe, X, Z, h) && Math.abs(ground.sample(X + 1, Z) - ground.sample(X - 1, Z)) < 0.35) at = [X, Z];
      }
    if (at) make(at[0], at[1], h, kind);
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
    if (Math.hypot(c.x - c.lx, c.z - c.lz) > 1) (c.floor = ground.sample(c.x, c.z)), (c.b = null); // set down somewhere else
    const indoors = roofed(c),
      top = indoors ? (Math.abs(c.pitch) > 0.2 ? 2.3 : 3.4) : 99; // slow in corridors, slower on stairs
    const K = c.kind,
      { discs, r: R } = K,
      was = c.v,
      dir = Math.sign(c.v),
      able = 0.5 + 0.5 * Math.min(1, c.health / 0.6); // a battered cart is slower
    if (c.health < 0.5 && Math.abs(c.v) > 1) turn = clamp(turn + 0.16, -1, 1); // and pulls to one side
    if (brake || (go && dir && Math.sign(go) !== dir && Math.abs(c.v) > 0.25)) c.v -= dir * Math.min(Math.abs(c.v), K.brake * dt);
    else if (go > 0 && c.health > 0) c.v += K.gas * go * Math.max(0, 1 - (c.v / ((K.TOP + 0.35) * able)) ** 2) * dt;
    else if (go < 0 && c.health > 0) c.v = Math.max(-K.back, c.v + 2.4 * go * dt);
    else c.v -= dir * Math.min(Math.abs(c.v), (0.9 + Math.abs(c.v) * 0.16) * dt);
    if (Math.abs(c.v) > 0.1 && !brake) c.v -= Math.sin(c.pitch) * (indoors ? 1.6 : 0.8) * dt; // hills
    if (c.v > top) c.v = Math.max(top, c.v - 9 * dt);
    c.v = clamp(c.v, -K.back - 0.2, K.TOP + 0.4);
    const most = Math.min(1.05, K.steer(c.v) * (indoors ? 2.1 : 1)); // tight corners indoors
    c.steer += (turn * most - c.steer) * (1 - Math.exp(-dt * (turn ? 6.5 : 8)));
    const spin = (c.v * Math.tan(c.steer)) / K.BASE,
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
      const before = squeeze(c, ox, oz, oh, c.floor);
      for (let n = 0; n < 3; n++) {
        let hit = false;
        for (const d of discs) {
          const s = Math.sin(c.heading),
            o = Math.cos(c.heading),
            [px, pz, other] = collide.hull(c.x + s * d, c.z + o * d, R, c.floor, c),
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
          const heavy = other && !other.scooter && c.scooter, // a cart stays put when a scooter runs into it
            light = other?.scooter && !c.scooter,
            push = into * (into > 1.2 ? K.bounce : 1) * (heavy ? 0.95 : light ? 0.15 : other ? 0.55 : 1);
          knock(c, nx, nz, push, d);
          if (other) knock(other, -nx, -nz, heavy ? into * 0.1 : light ? into * 0.9 : push, (at[0] - other.x) * Math.sin(other.heading) + (at[1] - other.z) * Math.cos(other.heading));
        }
        if (!hit) break;
      }
      const now = squeeze(c, c.x, c.z, c.heading, c.floor),
        on = collide.standing(c.x, c.z, c.floor + 0.1);
      if ((now > 0.05 && now > before) || on.y < c.floor - 0.7 || !ground.within(c.x, c.z, 2)) {
        c.x = ox;
        c.z = oz;
        c.heading = oh;
        c.v *= -0.1;
        c.kx = c.kz = c.kr = 0;
      } else {
        c.floor = on.y;
        c.b = on.b;
      }
    }
    c.lx = c.x;
    c.lz = c.z;
    const loss = Math.max(0, 1 - dt * 5);
    c.kx *= loss;
    c.kz *= loss;
    c.kr *= loss;
    if (Math.hypot(c.kx, c.kz) < 0.03 && Math.abs(c.kr) < 0.02) c.kx = c.kz = c.kr = 0;
    c.sore = Math.max(0, (c.sore || 0) - dt);
    if (hard > (indoors ? 3 : 1.2) && !c.sore) {
      c.sore = 0.18; // one blow, not one per frame
      const soft = c.scooter || where.other?.scooter; // a scooter is stopped by a bump, and nothing gets dented
      if (!soft) crashes.hit(c, where.at, where.n, hard);
      if (where.other && !soft) crashes.hit(where.other, where.at, [-where.n[0], -where.n[1]], hard * 0.85);
      c.crash = soft ? Math.min(2, hard * 0.4) : hard;
      if (c.scooter && !calm) c.shake = Math.min(0.35, hard * 0.06);
      if (!calm) c.dip = Math.min(0.13, hard * 0.018) * Math.sign(was || 1);
    }
    c.spin += (c.v / K.WHEEL) * dt;
    if (c.bike && go > 0 && c.v > 0) c.turn += (c.v / K.WHEEL / 2.5) * dt; // you pedal to go and coast otherwise
    const k = 1 - Math.exp(-dt * 6),
      soft = calm ? 0.4 : 1;
    if (c.scooter) {
      // into the bend, onto one foot when you wait, onto the stand when parked
      const wait = c.off && !go && Math.abs(c.v) < 0.7;
      c.down = clamp(c.down + (wait ? dt : -dt) / 0.35, 0, 1);
      c.roll += ((c.off ? -Math.atan((c.v * spin) / 9.8) * (calm ? 0.6 : 1) + 0.035 * c.down : PROP) - c.roll) * k;
    } else c.roll += (clamp(-c.v * spin * 0.016, -0.09, 0.09) * -soft - c.roll) * k;
    c.dip += (clamp(-((c.v - was) / Math.max(dt, 1e-3)) * 0.011, -0.05, 0.07) * soft - c.dip) * k;
    c.lean = clamp(c.v * spin * 0.035, -0.22, 0.22) * soft;
    c.slow = go * dir < 0 || brake;
    // rattling over steps
    const steps1 = Math.abs(c.v) > 0.2 && Math.abs(c.pitch) > 0.12 && Math.abs(collide.footing(c.x, c.z, c.floor) - c.floor) > 0.004;
    c.body.position.y = steps1 && !calm ? Math.abs(Math.sin(c.spin * K.WHEEL * 9)) * 0.022 : c.body.position.y * (1 - k);
    pose(c, 1 - Math.exp(-dt * 16));
  };
  // A parked cart rolls to a stop
  const park = (c, dt) => {
    if (!c.v && !c.kx && !c.kz && !c.kr && Math.abs(c.steer) < 0.001 && Math.abs(c.dip) < 0.001 && (!c.scooter || Math.abs(c.roll - PROP) < 0.002)) return;
    drive(c, dt, 0, 0, true);
    if (Math.abs(c.v) < 0.02 && Math.abs(c.steer) < 0.004) c.v = c.steer = 0;
  };

  // Where the driver's body goes, in the cart's own space
  const sit = { hip: new V3(0.27, 0.905, -0.3), feet: [new V3(0.37, 0.47, 0.34), new V3(0.15, 0.47, 0.36)], hands: [new V3(), new V3()], lean: 0 },
    hold = new V3();
  const seat = (c) => {
    if (c.bike) return rider(c);
    if (c.scooter) return stance(c);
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

  // A clear place to stand beside it, driver's side first
  const exit = (c) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      y = c.floor;
    const good = (a, b) => {
      const x = c.x + o * a + s * b,
        z = c.z - s * a + o * b,
        q = collide.pushOut(x, z, y),
        st = collide.standing(x, z, y + 0.2);
      if (Math.hypot(q[0] - x, q[1] - z) > 0.02 || (st.b && !c.b) || Math.abs(st.y - y) > 0.8) return null;
      return collide.sweep(c.x, y + 1, c.z, x, y + 1, z, 0.12) === 1 ? [x, z] : null;
    };
    for (const p of [
      ...(c.scooter ? [[0.62, 0], [-0.62, 0]] : []),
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
  const nearest = (x, z, max, y) => {
    let best = null;
    for (const c of list) {
      if (y != null && Math.abs(c.floor - y) > 1.2) continue;
      const dx = x - c.x,
        dz = z - c.z,
        a = Math.max(0, Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - c.kind.half[0]),
        b = Math.max(0, Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - c.kind.half[1]),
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
    beam.intensity = on ? (c.scooter ? 24 : 45) * (2 - (c.broken.lens0 || 0) - (c.broken.lens1 || 0)) : 0;
    for (const q of list) {
      q.lens.material = on && q === c ? mat.lensOn : mat.lens;
      q.tail.material = q === c && (on || q.slow) ? mat.tailOn : mat.tail;
    }
    if (!on) return;
    c.group.updateMatrixWorld();
    beam.position.set(0, c.scooter ? 0.9 : 0.72, c.scooter ? 0.6 : 1.25).applyMatrix4(c.group.matrixWorld);
    beam.target.position.set(0, -0.1, 9).applyMatrix4(c.group.matrixWorld);
  };
  return { list, drive, park, seat, exit, nearest, lights, free, TOP, looks: [mat.cracked, mat.lensOn, mat.tailOn], crashes, fix: crashes.fix };
}

// Soft electric motor: two quiet tones that rise with speed, and the tyres.
export function createMotor() {
  const low = sound.loop('motor', 'triangle', { freq: 900, ease: 0.1 }),
    whine = sound.loop('whine', 'sine', { freq: 1400, ease: 0.1 }),
    road = sound.loop('road', 'noise', { type: 'bandpass', freq: 320, q: 0.5 });
  // light: a scooter, quieter and higher than a cart
  const set = (speed, load, light, bike) => {
    const v = Math.abs(speed) / TOP;
    if (bike) {
      low.set(0);
      whine.set(0);
      return road.set(v * 0.13);
    }
    if (light) {
      low.set(0.008 + 0.02 * v, { pitch: 110 + v * 260 });
      whine.set(speed ? 0.004 + 0.018 * v + 0.01 * load : 0, { pitch: 300 + v * 900 });
      return road.set(v * 0.08);
    }
    low.set(0.03 + 0.07 * v + 0.05 * load, { pitch: 62 + v * 150 });
    whine.set(0.004 + 0.02 * v + 0.012 * load, { pitch: 190 + v * 640 });
    road.set(v * 0.16);
  };
  const stop = () => [low, whine, road].forEach((l) => l.set(0));
  return { set, stop };
}
