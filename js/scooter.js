// Stand-up electric scooters: the model, its measures and where the rider's hands and feet go. cart.js drives them.
import * as THREE from 'three';

const V3 = THREE.Vector3,
  INK = '#1b1c1f',
  GREY = '#33363b',
  GOLD = '#d39a2a',
  STEEL = '#a5a9ad',
  R = 0.115,
  HEAD = new V3(0, 0.25, 0.455), // the steering axis starts here and leans back
  TILT = -0.14,
  BAR = 0.82, // from there to the handlebar
  GRIP = 0.205,
  DECK = 0.152;

export const SCOOTER = {
  scooter: true,
  FRONT: 0.5,
  REAR: -0.47,
  BASE: 0.97,
  WHEEL: R,
  TOP: 7,
  discs: [-0.4, 0, 0.4],
  r: 0.26,
  half: [0.25, 0.6], // half its width and length
  gas: 2.7,
  brake: 6,
  back: 1.3,
  steer: (v) => 0.62 / (1 + (v / 2.6) ** 2 * 0.95),
  bounce: 1.04,
};

export function scooterModel(Kit) {
  const body = new Kit(),
    helm = new Kit(),
    wheel = new Kit(),
    lens = new Kit(),
    tail = new Kit(),
    stand = new Kit(),
    flat = (r, h, c) => new THREE.CylinderGeometry(r, r, h, 20).rotateZ(Math.PI / 2).translate(...c);
  // deck with a rubber mat, the neck up to the steering head, and the rear fender
  body.block([0, 0.116, -0.055], [0.17, 0.06, 0.6], 0.028, INK);
  body.block([0, 0.122, -0.055], [0.178, 0.014, 0.56], 0.006, GOLD);
  body.block([0, 0.147, -0.06], [0.142, 0.01, 0.52], 0.004, GREY);
  for (let i = 0; i < 9; i++) body.block([0, 0.1515, -0.27 + i * 0.053], [0.12, 0.003, 0.012], 0.001, '#232529');
  body.tube([0, 0.125, 0.22], [0, 0.265, 0.425], 0.03, INK);
  body.tube([0, 0.115, 0.23], [0, 0.2, 0.36], 0.024, INK);
  body.tube(HEAD.toArray(), [0, 0.34, 0.442], 0.031, INK);
  for (const x of [-0.05, 0.05]) body.tube([x, 0.115, -0.33], [x, R, -0.47], 0.014, INK);
  const fender = new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.075, 18, 1, true, 0, 1.9).rotateZ(Math.PI / 2);
  for (const flip of [1, -1]) {
    const g = fender.clone().rotateX(-0.35).translate(0, R, -0.47).toNonIndexed();
    if (flip < 0) {
      const p = g.attributes.position.array,
        n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + k], p[i + 3 + k]] = [p[i + 3 + k], p[i + k]];
      for (let i = 0; i < n.length; i++) n[i] = -n[i];
    }
    body.add(g, INK);
  }
  // steering: fork, stem, handlebar with grips, brake lever, bell and display
  for (const x of [-0.045, 0.045]) helm.tube([x, 0, 0.012], [x, -0.14, 0.026], 0.013, INK);
  helm.block([0, 0.005, 0.012], [0.12, 0.04, 0.05], 0.012, INK);
  helm.tube([0, 0, 0], [0, BAR, 0], 0.021, INK);
  helm.tube([0, 0.13, 0], [0, 0.17, 0], 0.028, GOLD);
  helm.tube([-0.25, BAR, 0], [0.25, BAR, 0], 0.0125, INK);
  for (const s of [-1, 1]) {
    helm.tube([s * 0.15, BAR, 0], [s * 0.262, BAR, 0], 0.0175, GREY);
    helm.add(flat(0.021, 0.008, [s * 0.274, BAR, 0]), GOLD);
  }
  helm.tube([0.135, BAR - 0.012, 0.03], [0.24, BAR - 0.02, 0.06], 0.006, STEEL);
  helm.block([0, BAR + 0.012, -0.004], [0.075, 0.03, 0.06], 0.01, GREY);
  helm.add(new THREE.SphereGeometry(0.021, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.1, BAR + 0.012, 0), STEEL);
  helm.block([0, 0.68, 0.032], [0.05, 0.05, 0.035], 0.014, INK);
  lens.add(new THREE.SphereGeometry(0.021, 14, 8).scale(1, 1, 0.5).translate(0, 0.68, 0.051), '#fffaf0');
  tail.block([0, 0.2, -0.578], [0.05, 0.03, 0.018], 0.006, '#8d1a16');
  // wheels
  const prof = [
    [0.07, -0.022],
    [R - 0.012, -0.026],
    [R, -0.011],
    [R, 0.011],
    [R - 0.012, 0.026],
    [0.07, 0.022],
  ].map((p) => new THREE.Vector2(...p));
  wheel.add(new THREE.LatheGeometry(prof, 26).rotateZ(Math.PI / 2), '#17171a');
  wheel.add(flat(0.072, 0.034, [0, 0, 0]), GREY);
  wheel.add(flat(0.024, 0.075, [0, 0, 0]), STEEL);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wheel.add(new THREE.BoxGeometry(0.004, 0.036, 0.013).translate(s * 0.018, 0.046, 0).rotateX((i * Math.PI * 2) / 5), STEEL);
  stand.tube([0.06, 0.1, -0.02], [0.17, 0.018, -0.05], 0.008, STEEL);
  return { body: body.geometry(), helm: helm.geometry(), wheel: wheel.geometry(), lens: lens.geometry(), tail: tail.geometry(), stand: stand.geometry() };
}

// Puts one together. add(geometry, material, parent, shadow) makes a mesh.
export function assemble(G, mat, add, body) {
  const helm = new THREE.Group(),
    hub = (to, y, z) => {
      const h = new THREE.Group();
      h.position.set(0, y, z);
      h.add(add(G.wheel, mat.trim, h));
      to.add(h);
      return h;
    };
  helm.position.copy(HEAD);
  helm.rotation.set(TILT, 0, 0);
  body.add(helm);
  add(G.helm, mat.trim, helm);
  return {
    rim: helm,
    paint: add(G.body, mat.trim, body),
    lens: add(G.lens, mat.lens, helm, false),
    tail: add(G.tail, mat.tail, body, false),
    prop: add(G.stand, mat.trim, body, false),
    wheels: [hub(helm, -0.14, 0.026), hub(body, R, -0.47)],
  };
}

// Where the rider stands, in the scooter's own space: left foot ahead, right foot behind it or on the ground when you wait
const ride = { ride: true, deck: DECK, feet: [new V3(0.035, DECK, 0.12), new V3()], yaw: [0.12, -0.42], hands: [new V3(), new V3()], lean: 0, tilt: 0, down: 0 };
export function stance(c) {
  const u = c.down * c.down * (3 - 2 * c.down);
  c.rim.updateMatrix();
  [1, -1].forEach((s, i) => ride.hands[i].set(s * GRIP, BAR, 0).applyMatrix4(c.rim.matrix));
  ride.feet[1].set(-0.036 - 0.2 * u, DECK * (1 - u) + 0.09 * Math.sin(Math.PI * u), -0.185 + 0.13 * u);
  ride.yaw[1] = -0.42 + 0.25 * u;
  ride.down = u;
  ride.lean = c.roll;
  ride.tilt = -c.dip;
  return ride;
}
