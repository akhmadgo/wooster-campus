// Campus bikes: the model, its measures and where the rider sits, steps and holds on. cart.js moves them like the scooters.
import * as THREE from 'three';

const V3 = THREE.Vector3,
  INK = '#1a1b1e',
  GOLD = '#d39a2a',
  STEEL = '#a9adb1',
  R = 0.335,
  REAR = -0.5,
  FRONT = 0.54,
  HEAD = new V3(0, 0.72, 0.42), // the steering axis starts here and leans back
  TILT = -0.3,
  CRANK = new V3(0, 0.285, -0.07),
  ARM = 0.165,
  SADDLE = 0.89,
  HIP = -0.27;

export const BIKE = {
  scooter: true, // light, on two wheels, falls into the bends, is not dented
  bike: true,
  FRONT,
  REAR,
  BASE: FRONT - REAR,
  WHEEL: R,
  TOP: 8.6,
  discs: [-0.5, 0, 0.5],
  r: 0.28,
  half: [0.28, 0.85],
  gas: 2.6,
  brake: 6,
  back: 1.1,
  steer: (v) => 0.62 / (1 + (v / 2.8) ** 2 * 0.95),
  bounce: 1.04,
};

export function bikeModel(Kit) {
  const body = new Kit(),
    helm = new Kit(),
    wheel = new Kit(),
    crank = new Kit(),
    pedal = new Kit(),
    lens = new Kit(),
    tail = new Kit(),
    stand = new Kit(),
    C = CRANK.toArray(),
    seat = [0, 0.66, -0.2],
    neck = [0, 0.86, 0.377],
    disc = (r, h, x = 0) => new THREE.CylinderGeometry(r, r, h, 28).rotateZ(Math.PI / 2).translate(x, 0, 0);
  // frame, low enough to step over
  body.tube(C, seat, 0.017, GOLD);
  body.tube(seat, neck, 0.016, GOLD);
  body.tube(C, [0, 0.745, 0.412], 0.02, GOLD);
  body.tube([0, 0.715, 0.4215], neck, 0.023, GOLD);
  for (const s of [-1, 1]) {
    body.tube([s * 0.02, C[1], C[2]], [s * 0.056, R, REAR], 0.01, GOLD);
    body.tube([s * 0.016, seat[1], seat[2]], [s * 0.056, R, REAR], 0.0085, GOLD);
  }
  body.tube(seat, [0, SADDLE - 0.05, HIP + 0.02], 0.0135, STEEL);
  body.add(disc(0.028, 0.075).translate(...C), INK);
  // saddle: broad behind, a nose in front
  body.add(new THREE.SphereGeometry(1, 20, 12).scale(0.08, 0.03, 0.1).translate(0, SADDLE - 0.022, HIP - 0.02), INK);
  body.add(new THREE.SphereGeometry(1, 16, 10).scale(0.03, 0.024, 0.14).translate(0, SADDLE - 0.022, HIP + 0.09), INK);
  // chain and mudguards
  for (const y of [0.062, -0.062]) body.tube([-0.045, C[1] + y, C[2]], [-0.045, R + y * 0.5, REAR], 0.0045, '#3c3e42');
  body.add(disc(0.034, 0.012, -0.045).translate(0, R, REAR), STEEL);
  {
    const n = 9,
      from = 0.75,
      to = 2.75;
    for (let i = 0; i < n; i++) {
      const p = (k) => {
        const a = from + ((to - from) * k) / n;
        return [R + Math.sin(a) * (R + 0.026), REAR + Math.cos(a) * (R + 0.026)];
      };
      const [y0, z0] = p(i),
        [y1, z1] = p(i + 1);
      body.block([0, (y0 + y1) / 2, (z0 + z1) / 2], [0.05, 0.006, Math.hypot(y1 - y0, z1 - z0) + 0.008], 0.002, INK, -Math.atan2(y1 - y0, z1 - z0));
    }
  }
  // fork, stem, bars with grips, levers and a bell
  for (const s of [-1, 1]) helm.tube([s * 0.045, -0.03, 0], [s * 0.05, -0.3985, 0.002], 0.012, GOLD);
  helm.block([0, -0.03, 0], [0.12, 0.035, 0.045], 0.012, GOLD);
  helm.tube([0, -0.03, 0], [0, 0.27, 0], 0.014, STEEL);
  helm.tube([0, 0.265, 0], [0, 0.285, 0.06], 0.014, STEEL);
  for (const s of [-1, 1]) {
    helm.tube([0, 0.285, 0.06], [s * 0.16, 0.315, 0.05], 0.0115, STEEL);
    helm.tube([s * 0.16, 0.315, 0.05], [s * 0.29, 0.315, -0.02], 0.0115, STEEL);
    helm.tube([s * 0.2, 0.315, 0.028], [s * 0.3, 0.315, -0.026], 0.0165, INK);
    helm.tube([s * 0.17, 0.303, 0.075], [s * 0.26, 0.295, 0.04], 0.005, STEEL);
  }
  helm.add(new THREE.SphereGeometry(0.024, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.1, 0.318, 0.055), STEEL);
  helm.block([0, 0.19, 0.045], [0.05, 0.05, 0.05], 0.015, INK);
  lens.add(new THREE.SphereGeometry(0.022, 14, 8).scale(1, 1, 0.5).translate(0, 0.19, 0.072), '#fffaf0');
  tail.block([0, 0.72, HIP - 0.02], [0.04, 0.03, 0.02], 0.006, '#8d1a16');
  // wheel: tyre, rim, spokes, hub
  wheel.add(new THREE.TorusGeometry(R - 0.018, 0.018, 10, 44).rotateY(Math.PI / 2), '#17171a');
  wheel.add(new THREE.TorusGeometry(R - 0.042, 0.009, 6, 44).rotateY(Math.PI / 2), STEEL);
  wheel.add(disc(0.018, 0.09), STEEL);
  for (let i = 0; i < 20; i++) wheel.add(new THREE.CylinderGeometry(0.0013, 0.0013, R - 0.05, 4, 1, true).translate(0, (R - 0.05) / 2, 0).rotateZ((i % 2 ? 1 : -1) * 0.09).rotateX((i * Math.PI * 2) / 20), '#c4c7ca');
  // cranks turn about the bottom bracket; the pedals stay level
  crank.add(new THREE.TorusGeometry(0.078, 0.006, 6, 30).rotateY(Math.PI / 2).translate(-0.045, 0, 0), STEEL);
  for (let i = 0; i < 4; i++) crank.tube([-0.045, 0, 0], [-0.045, Math.cos((i * Math.PI) / 2) * 0.076, Math.sin((i * Math.PI) / 2) * 0.076], 0.006, STEEL);
  crank.tube([0.062, 0, 0], [0.068, ARM, 0], 0.0105, STEEL);
  crank.tube([-0.062, 0, 0], [-0.068, -ARM, 0], 0.0105, STEEL);
  crank.add(disc(0.012, 0.13), STEEL);
  pedal.block([0, 0, 0], [0.09, 0.022, 0.09], 0.008, INK);
  stand.tube([0.05, 0.3, -0.36], [0.2, 0.02, -0.31], 0.008, STEEL);
  return { body: body.geometry(), helm: helm.geometry(), wheel: wheel.geometry(), crank: crank.geometry(), pedal: pedal.geometry(), lens: lens.geometry(), tail: tail.geometry(), stand: stand.geometry() };
}

export function assembleBike(G, mat, add, body) {
  const helm = new THREE.Group(),
    crank = new THREE.Group(),
    hub = (to, y, z) => {
      const h = new THREE.Group();
      h.position.set(0, y, z);
      h.add(add(G.wheel, mat.trim, h));
      to.add(h);
      return h;
    };
  helm.position.copy(HEAD);
  helm.rotation.set(TILT, 0, 0);
  crank.position.copy(CRANK);
  body.add(helm, crank);
  add(G.helm, mat.trim, helm);
  add(G.crank, mat.trim, crank);
  return {
    rim: helm,
    crank,
    pedals: [1, -1].map((s) => add(G.pedal, mat.trim, body)),
    turn: 0.9,
    paint: add(G.body, mat.paint, body),
    lens: add(G.lens, mat.lens, helm, false),
    tail: add(G.tail, mat.tail, body, false),
    prop: add(G.stand, mat.trim, body, false),
    wheels: [hub(helm, -0.3985, 0.002), hub(body, R, REAR)],
  };
}
// c.turn: angle of the cranks, 0 with the left pedal on top
export function pedals(c) {
  c.crank.rotation.x = c.turn;
  c.pedals.forEach((p, i) => {
    const s = i ? -1 : 1;
    p.position.set(s * 0.12, CRANK.y + s * ARM * Math.cos(c.turn), CRANK.z + s * ARM * Math.sin(c.turn));
  });
}

const ride = { bike: true, feet: [new V3(), new V3()], pitch: [0, 0], hands: [new V3(), new V3()], hip: new V3(), lean: 0, down: 0 };
export function rider(c) {
  const u = c.down * c.down * (3 - 2 * c.down);
  c.rim.updateMatrix();
  [1, -1].forEach((s, i) => {
    ride.hands[i].set(s * 0.255, 0.335, -0.035).applyMatrix4(c.rim.matrix);
    // the ball of the foot is on the pedal, so the ankle is behind and above it
    const p = c.pedals[i].position,
      a = c.turn + (i ? Math.PI : 0);
    ride.pitch[i] = 0.16 - 0.2 * Math.sin(a + 0.6);
    ride.feet[i].set(p.x + s * 0.005, p.y + 0.1, p.z - 0.1);
  });
  // waiting: off the saddle, the right foot on the ground
  const g = ride.feet[1];
  g.set(g.x + (-0.2 - g.x) * u, g.y + (0.09 - g.y) * u + 0.05 * Math.sin(Math.PI * u), g.z + (-0.02 - g.z) * u);
  ride.pitch[1] *= 1 - u;
  ride.hip.set(-0.035 * u, SADDLE + 0.085 - 0.1 * u, HIP + 0.02 + 0.22 * u);
  ride.down = u;
  ride.lean = c.roll;
  return ride;
}
