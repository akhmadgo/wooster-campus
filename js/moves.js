// Whole-body movements for sports: hips, back, arms and hands around a golf club or a tennis racket.
// An action is { hips(rig, dt), body(rig, dt) }: hips runs before the legs are solved, body after them, so the feet stay planted.
// Space is the person's own: +z is the front, +x the left hand side, y up.
import * as THREE from 'three';
import { REST, ARM } from './person.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion(),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (t) => t * t * (3 - 2 * t),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  q1 = Q(),
  q2 = Q(),
  d1 = V(),
  d2 = V(),
  v1 = V(),
  v2 = V(),
  v3 = V(),
  root = V(),
  pole = V(),
  FWD = V(0, 0, 1),
  FINGERS = { L: V(...ARM.dir), R: V(-ARM.dir[0], ARM.dir[1], 0) },
  // from the wrist to the middle of a closed fist, in the hand's rest frame
  FIST = { L: V(...ARM.dir).multiplyScalar(0.078).add(V(-0.02, -0.008, 0)), R: V(-ARM.dir[0], ARM.dir[1], 0).multiplyScalar(0.078).add(V(0.02, -0.008, 0)) };

// Lean of the back (forward) and turn (to the left), as one rotation
export const back = (out, lean, turn, side = 0) => out.setFromAxisAngle(X, lean).multiply(q1.setFromAxisAngle(FWD, side)).multiply(q1.setFromAxisAngle(Y, turn));

// Close a hand round a shaft: at is the grip point, along the direction from the little finger to the thumb
// slack: how far (radians) the shaft may lie across the palm so that the wrist stays straight
export const hold = (rig, S, at, along, out, slack = 0) => {
  const s = S === 'L' ? 1 : -1,
    c = rig.B.chest.userData;
  root.copy(rig.B['arm' + S].position).applyQuaternion(c.q).add(c.p);
  // the fingers point on from the forearm, square to the shaft
  v1.subVectors(at, root).normalize();
  v1.addScaledVector(along, -v1.dot(along));
  if (v1.lengthSq() < 0.02) v1.set(-s, 0, 0).addScaledVector(along, s * along.x);
  v1.normalize();
  rig.aim(q2, FWD, FINGERS[S], along, v1);
  v2.copy(FIST[S]).applyQuaternion(q2);
  v3.subVectors(at, v2); // wrist
  pole.set(s * out[0], out[1], out[2]);
  rig.reach(root, v3, ARM.up, ARM.fore, pole, d1, d2);
  // now the forearm is known: turn the hand round the shaft to follow it, and settle
  if (slack)
    for (let i = 0; i < 3; i++) {
      v1.copy(d2).addScaledVector(along, -d2.dot(along));
      if (v1.lengthSq() < 0.004) break;
      v1.normalize();
      const off = Math.atan2(d2.dot(along), d2.dot(v1)), // how far the wrist would have to bend sideways
        a = clamp(off, -slack, slack);
      v2.copy(v1).multiplyScalar(-Math.sin(a)).addScaledVector(along, Math.cos(a));
      v1.multiplyScalar(Math.cos(a)).addScaledVector(along, Math.sin(a));
      rig.aim(q2, FWD, FINGERS[S], v2, v1);
      v3.copy(FIST[S]).applyQuaternion(q2);
      v3.subVectors(at, v3);
      pole.set(s * out[0], out[1], out[2]);
      rig.reach(root, v3, ARM.up, ARM.fore, pole, d1, d2);
    }
  pole.negate();
  rig.arm(S, s, d1, d2, pole, null);
  rig.setFrom('hand' + S, q2);
  rig.curl(S, 0.75);
};
// How far a grip may be from the shoulder; pulls it in if it is too far
export const inReach = (rig, S, at, most) => {
  const c = rig.B.chest.userData;
  root.copy(rig.B['arm' + S].position).applyQuaternion(c.q).add(c.p);
  v1.subVectors(at, root);
  const l = v1.length();
  if (l > most) at.addScaledVector(v1, most / l - 1);
};
export const headTo = (rig, turn, down) => {
  const h = back(Q0, down * 0.45, turn * 0.5);
  rig.setFrom('neck', h);
  rig.setFrom('head', back(Q0, down, turn));
};
const Q0 = Q();
// One tool per hand space: a group that follows the grip. Its own -y points down the shaft, +z is the face.
export const seat = (tool, at, dir, face) => {
  v1.copy(dir).negate();
  v2.copy(face).addScaledVector(v1, -face.dot(v1)).normalize();
  v3.crossVectors(v1, v2);
  tool.matrix.makeBasis(v3, v1, v2);
  tool.matrix.setPosition(at);
  tool.matrixWorldNeedsUpdate = true;
};

// --- Golf ---
// Keys of a full swing: hip turn, hip shift towards the target, back turn, lean, hands along their arc, reach, wrist angle
const GOLF = {
  stand: [0, 0, 0, 0.5, 0, 0.6, 0],
  top: [-0.62, -0.05, -1.5, 0.46, -2.35, 0.53, -1.65],
  hit: [0.5, 0.07, 0.12, 0.5, 0.04, 0.6, 0],
  end: [1.4, 0.12, 1.75, 0.04, 2.5, 0.42, 1.95],
};
// t: -1 (top of the backswing) to 0 (address); 0 to 1 the downswing from wherever it stopped; 1 to 2 the follow-through
export function golfer(tool) {
  const g = V(),
    dir = V(),
    ball = V(),
    v = V(),
    s0 = V(),
    c = V(),
    k = GOLF.stand.slice(),
    from = GOLF.stand.slice();
  const a = {
    wide: 0.12, // feet apart
    phase: 'back', // back, down, through
    t: 0, // 0 to 1 within the phase
    putt: false,
    length: 1, // of the club
    face: V(1, 0, 0),
    low: V(), // where the lower hand holds
    head: V(), // where the club head is, in the person's space
    look: 0,
    // the ball lies here in front of the feet when the club rests behind it
    reach(len, putt) {
      const y = putt ? 0.72 : 0.77;
      return (putt ? 0.33 : 0.4) + Math.sqrt(Math.max(0.01, (len - 0.09) ** 2 - (y - 0.03) ** 2));
    },
    hips(rig) {
      const T = GOLF,
        w = a.putt ? 0.13 : 1;
      for (let i = 0; i < 7; i++) {
        const u = a.t;
        if (a.phase === 'back') k[i] = mix(T.stand[i], T.top[i], ease(u) * w);
        else if (a.phase === 'down') {
          // hips lead, wrists come last
          const p = a.putt ? u * u : i < 2 ? Math.sin((u * Math.PI) / 2) : i === 6 ? u ** 3.2 : u ** 1.6;
          k[i] = mix(from[i], a.putt ? T.stand[i] : T.hit[i], p);
        } else k[i] = mix(a.putt ? T.stand[i] : T.hit[i], a.putt ? mix(T.stand[i], T.end[i], 0.1 + 0.05 * a.power) : mix(T.hit[i], T.end[i], a.power), 1 - (1 - u) ** 2.4);
      }
      if (a.phase === 'back') for (let i = 0; i < 7; i++) from[i] = k[i];
      const lean = k[3] + (a.putt ? 0.2 : 0),
        H = rig.B.hips;
      H.quaternion.copy(back(Q0, lean * 0.35, a.putt ? 0 : k[0]));
      H.position.x += a.putt ? 0 : k[1];
      H.position.z -= 0.13 * (lean / 0.5);
      H.position.y -= 0.045 * Math.min(1, lean / 0.4);
      // the back foot rolls on to its toe
      const R = rig.feet[1],
        f = a.phase === 'through' && !a.putt ? Math.max(0, k[0] - 0.5) : 0;
      if (R.on) R.pitch = f * 1.05;
      a.lean = lean;
    },
    body(rig) {
      const { lean } = a;
      rig.setFrom('spine', back(Q0, lean * 0.7, mix(k[0], k[2], 0.45)));
      rig.setFrom('chest', back(Q0, lean, k[2]));
      headTo(rig, a.phase === 'through' && !a.putt ? clamp(k[2], 0, 1.35) * ease(a.t) : a.phase === 'back' ? -0.12 * a.t : 0, mix(a.putt ? 0.95 : 0.8, 0.05, a.phase === 'through' ? ease(a.t) : 0));
      // the hands travel on an arc round the upper chest, in a leaning plane
      const ch = rig.B.chest.userData;
      c.set(0, 0.17, 0).applyQuaternion(back(Q0, lean, 0)).add(ch.p);
      g.set(0.02, a.putt ? 0.72 : 0.77, a.putt ? 0.33 : 0.4);
      v.subVectors(g, c);
      const r0 = v.length();
      v.divideScalar(r0);
      ball.set(0.02, 0.04, a.reach(a.length, a.putt));
      s0.subVectors(ball, g).normalize();
      const arc = k[4],
        r = k[5] * (r0 / 0.6);
      g.copy(c)
        .addScaledVector(v, Math.cos(arc) * r)
        .addScaledVector(X, Math.sin(arc) * r);
      const w = arc + k[6];
      dir.copy(s0).multiplyScalar(Math.cos(w)).addScaledVector(X, Math.sin(w)).normalize();
      // Both hands stay on the club: where one cannot reach, the whole club comes closer
      const l = a.low;
      for (let i = 0; i < 6; i++) {
        inReach(rig, 'L', g, 0.585);
        l.copy(g).addScaledVector(dir, 0.085);
        inReach(rig, 'R', l, 0.585);
        g.copy(l).addScaledVector(dir, -0.085);
      }
      hold(rig, 'L', g, dir, [0.7, -1, -0.25]);
      hold(rig, 'R', l, dir, [0.45, -1, -0.1]);
      a.face.set(Math.cos(w), 0, 0).addScaledVector(s0, -Math.sin(w)).normalize();
      v2.copy(g).addScaledVector(dir, -0.09);
      a.head.copy(v2).addScaledVector(dir, a.length);
      seat(tool, v2.clone(), dir, a.face);
    },
    power: 0,
  };
  return a;
}

// --- Tennis ---
// Keys: hip turn, back turn, lean, grip x y z, racket direction x y z, crouch
const RACKET = {
  ready: [0, 0, 0.22, -0.08, 0.98, 0.42, 0.35, 0.72, 0.6, 0.06],
  run: [0, -0.1, 0.12, -0.3, 0.98, 0.3, 0.1, 0.75, 0.65, 0.0],
  forehand: [
    [-0.55, -1.15, 0.12, -0.6, 1.1, -0.18, -0.45, 0.6, -0.66, 0.08],
    [0.1, 0.1, 0.14, -0.5, 0.98, 0.42, -0.93, 0.0, 0.36, 0.06],
    [0.45, 0.85, 0.08, 0.3, 1.46, 0.28, 0.45, 0.25, -0.85, 0.02],
  ],
  backhand: [
    [0.55, 1.15, 0.14, 0.42, 0.98, 0.08, 0.6, 0.35, -0.72, 0.08],
    [0.0, 0.25, 0.14, 0.24, 0.94, 0.5, 0.95, 0.0, 0.3, 0.06],
    [-0.4, -0.65, 0.06, -0.34, 1.42, 0.32, -0.45, 0.35, -0.82, 0.02],
  ],
  serve: [
    [-0.45, -0.75, -0.16, -0.42, 1.5, -0.1, 0.1, 0.95, -0.25, 0.1],
    [0.15, 0.15, 0.05, -0.2, 1.93, 0.3, 0.04, 0.98, 0.18, -0.02],
    [0.5, 0.8, 0.42, 0.28, 0.92, 0.42, 0.45, -0.8, -0.35, 0.03],
  ],
};
export function player(tool) {
  const k = RACKET.ready.slice(),
    from = k.slice(),
    g = V(),
    dir = V(),
    other = V();
  const a = {
    wide: 0.13,
    stroke: 'forehand',
    phase: 'ready', // ready, back, hit, through
    t: 0,
    moving: 0,
    up: 0, // how much higher than usual the ball is met
    lift: 0, // the free arm throws the ball up
    set(phase, stroke) {
      if (stroke) a.stroke = stroke;
      for (let i = 0; i < 10; i++) from[i] = k[i];
      a.phase = phase;
      a.t = 0;
    },
    // where the middle of the strings meets the ball, relative to the feet
    spot: { forehand: [-1.0, 0.95, 0.6], backhand: [0.78, 0.92, 0.66], serve: [-0.16, 2.5, 0.42] },
    hips(rig) {
      const S = RACKET[a.stroke],
        to = a.phase === 'back' ? S[0] : a.phase === 'hit' ? S[1] : a.phase === 'through' ? S[2] : RACKET.ready,
        u = clamp(a.t, 0, 1),
        p = a.phase === 'hit' ? u ** 1.5 : a.phase === 'through' ? 1 - (1 - u) ** 2.2 : ease(u);
      for (let i = 0; i < 10; i++) k[i] = mix(from[i], a.phase === 'ready' ? mix(to[i], RACKET.run[i], a.moving) : to[i], p);
      if (a.stroke === 'serve' && a.phase === 'hit') {
        // the racket drops behind the back before it goes up
        const dip = Math.sin(Math.min(1, u * 1.5) * Math.PI) * 1.5;
        k[7] -= dip;
        k[8] -= dip * 0.35;
      }
      const H = rig.B.hips;
      H.quaternion.multiply(q1.setFromAxisAngle(Y, k[0]));
      H.position.y -= k[9];
      H.position.z -= k[9] * 0.4;
    },
    body(rig) {
      rig.setFrom('spine', back(Q0, k[2] * 0.6, mix(k[0], k[1], 0.5)));
      rig.setFrom('chest', back(Q0, k[2], k[1]));
      headTo(rig, clamp(a.eyeTurn ?? 0, -1.2, 1.2), a.eyeDown ?? 0.1);
      g.set(k[3], k[4] - k[9], k[5]);
      g.y += a.up * (a.phase === 'hit' ? clamp(a.t, 0, 1) : a.phase === 'through' ? 1 - clamp(a.t, 0, 1) : 0);
      dir.set(k[6], k[7], k[8]).normalize();
      inReach(rig, 'R', g, 0.605);
      hold(rig, 'R', g, dir, [0.6, -1, -0.35]);
      if (a.stroke === 'serve' && a.phase !== 'ready') {
        other.set(0.2, mix(1.0, 1.98, a.lift), mix(0.45, 0.34, a.lift));
        inReach(rig, 'L', other, 0.605);
        hold(rig, 'L', other, v2.set(-0.3, 0.2, 1).normalize().clone(), [0.7, -0.6, -0.3]);
      } else if (a.stroke === 'backhand' && a.phase !== 'ready') {
        other.copy(g).addScaledVector(dir, 0.09);
        inReach(rig, 'L', other, 0.605);
        hold(rig, 'L', other, dir, [0.6, -1, -0.35]);
      } else {
        // the free hand steadies the racket, or balances during a forehand
        const f = a.phase === 'ready' ? 0 : a.phase === 'through' ? 1 - ease(clamp(a.t, 0, 1)) : 1;
        other.copy(g).addScaledVector(dir, 0.24);
        other.lerp(v2.set(0.42, 1.12, 0.36), f);
        inReach(rig, 'L', other, 0.6);
        hold(rig, 'L', other, f > 0.5 ? v2.set(-0.5, 0.3, 0.8).normalize().clone() : dir, [0.7, -1, -0.2]);
      }
      v2.copy(g).addScaledVector(dir, -0.06);
      seat(tool, v2.clone(), dir, v3.set(a.stroke === 'backhand' ? 0 : 0, 0.05, 1).clone());
    },
  };
  return a;
}

// --- Track ---
// Hands on hips after the finish, or arms up for a win; blend goes from 0 to 1
export function finisher() {
  const at = V(),
    al = V(),
    a = {
      win: false,
      blend: 0,
      time: 0,
      body(rig, dt) {
        a.blend = Math.min(1, a.blend + dt * 2);
        a.time += dt;
        const b = ease(a.blend);
        if (!a.win) rig.setFrom('chest', back(Q0, 0.18 + 0.05 * Math.sin(a.time * 5.2), 0));
        for (const S of ['L', 'R']) {
          const s = S === 'L' ? 1 : -1;
          if (a.win) at.set(s * 0.36, mix(1.0, 1.86 + 0.03 * Math.sin(a.time * 7), b), 0.12);
          else at.set(s * 0.24, 0.98, mix(0.25, 0.08, b));
          al.set(a.win ? -s * 0.2 : -s * 0.4, a.win ? 0.2 : -0.5, a.win ? 1 : 0.8).normalize();
          inReach(rig, S, at, 0.6);
          hold(rig, S, at, al, [1, -0.5, -0.5]);
        }
      },
    };
  return a;
}
