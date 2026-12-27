// What the club activities share: poses, a camera, things to hold and the strip with notes that come towards a line.
import * as THREE from 'three';
import { hold, inReach, back, headTo } from '../moves.js';
import { ARM } from '../person.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (t) => t * t * (3 - 2 * t),
  wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)),
  toward = (v, w, dt, k = 6) => v + (w - v) * (1 - Math.exp(-dt * k));

const at = V(),
  al = V(),
  turned = new THREE.Quaternion();
// Put a closed hand somewhere, in the person's own space: x to their left, y up, z to the front. along: the way the thumb points
export const hand = (rig, S, p, along = [0, 0.6, 0.8], out = [0.8, -1, -0.3], slack = 0.6) => {
  at.set(...p);
  inReach(rig, S, at, 0.6);
  hold(rig, S, at, al.set(...along).normalize(), out, slack);
};
// An open hand: wrist at w, fingers pointing along f, the palm towards p, elbow out to o, k: how far the fingers are closed
const REST_F = { L: V(...ARM.dir), R: V(-ARM.dir[0], ARM.dir[1], 0) },
  hf = V(),
  hp = V(),
  ht = V(),
  hw = V(),
  hr = V(),
  hd = V(),
  he = V(),
  hq = new THREE.Quaternion();
export const palm = (rig, S, w, f, p, o, k = 0.3) => {
  const s = S === 'L' ? 1 : -1,
    c = rig.B.chest.userData;
  hw.copy(w);
  inReach(rig, S, hw, 0.52);
  hr.copy(rig.B['arm' + S].position).applyQuaternion(c.q).add(c.p);
  hf.copy(f).normalize();
  hp.copy(p).addScaledVector(hf, -hf.dot(p)).normalize();
  ht.crossVectors(hp, hf).multiplyScalar(s); // the side of the thumb
  rig.aim(hq, FRONT, REST_F[S], ht, hf);
  al.set(s * o[0], o[1], o[2]);
  rig.reach(hr, hw, ARM.up, ARM.fore, al, hd, he);
  al.negate();
  rig.arm(S, s, hd, he, al, null);
  rig.setFrom('hand' + S, hq);
  rig.curl(S, k);
};
// A relaxed open hand: the fingers carry on from the forearm, so the wrist never folds. face: where the palm looks, by: a nudge for the fingers
const of = V(),
  og = V();
export const open = (rig, S, p, face, out = [0.8, -1, -0.3], by = [0, 0, 0], k = 0.24) => {
  const s = S === 'L' ? 1 : -1,
    c = rig.B.chest.userData;
  hw.set(...p);
  inReach(rig, S, hw, 0.52);
  hr.copy(rig.B['arm' + S].position).applyQuaternion(c.q).add(c.p);
  al.set(s * out[0], out[1], out[2]);
  rig.reach(hr, hw, ARM.up, ARM.fore, al, hd, he);
  of.set(...by).add(he);
  palm(rig, S, og.copy(hw), of, V(...face), out, k);
};
export const lean = (rig, fwd, turn = 0, side = 0) => {
  rig.setFrom('spine', back(turned, fwd * 0.6, turn * 0.5, side * 0.6));
  rig.setFrom('chest', back(turned, fwd, turn, side));
};
export { headTo };
// An action from one function, faded in: f(rig, t, dt, act)
export const pose = (f, more) => {
  const a = { t: 0, body: (rig, dt) => f(rig, (a.t += dt), dt, a), ...more };
  return a;
};

// Turn a bone of the right arm: along dir, its front towards face; k of the way from where it was
const DOWN_R = V(-ARM.dir[0], ARM.dir[1], 0),
  FRONT = V(0, 0, 1),
  up = V(),
  fore = V(),
  side = V(),
  was = [0, 1, 2].map(() => new THREE.Quaternion()),
  to = new THREE.Quaternion();
const place = (rig, bone, dir, face, from, k) => {
  rig.setFrom(bone, rig.aim(to, DOWN_R, FRONT, dir, face));
  const q = rig.B[bone].quaternion;
  to.copy(q);
  q.copy(from).slerp(to, k);
  rig.fk(bone);
};

// A hand resting on the hip, elbow out
const onHip = (rig, S) => {
  const s = S === 'L' ? 1 : -1;
  open(rig, S, [s * 0.225, 1.04, 0.02], [-s, -0.1, -0.2], [1, -0.1, -0.45], [s * 0.35, -0.35, 0.35], 0.2);
};

// Idle bits for people who wait
export const IDLE = {
  stretch: () => {
    const o = Math.random() * 9;
    return pose((rig, t) => {
      const u = Math.sin((t + o) * 0.55),
        k = ease(clamp(Math.abs(u) * 1.6, 0, 1)),
        s = Math.sign(u) || 1;
      lean(rig, 0.03, 0, s * 0.32 * k);
      const up = s > 0 ? 'R' : 'L',
        dn = s > 0 ? 'L' : 'R';
      // the arm goes up at the side in one long arc and leans over the head
      const c = rig.B.chest.userData,
        a = mix(0.14, 3.05, k),
        w = V().copy(rig.B['arm' + up].position).applyQuaternion(c.q).add(c.p);
      open(rig, up, [w.x - s * Math.sin(a) * 0.5, w.y - Math.cos(a) * 0.5, w.z + 0.05], [s, -0.1, 0.1], [0.1, -0.2, -1], [s * 0.35 * k, 0, 0], 0.18);
      onHip(rig, dn);
    });
  },
  hips: () => pose((rig, t) => {
    lean(rig, 0.05 + 0.015 * Math.sin(t * 2));
    for (const s of [1, -1]) onHip(rig, s > 0 ? 'L' : 'R');
  }),
  clap: (rate = 7) => pose((rig, t) => {
    const g = 0.03 + 0.1 * Math.abs(Math.sin(t * rate));
    for (const s of [1, -1]) open(rig, s > 0 ? 'L' : 'R', [s * g, 1.22, 0.31], [-s, 0, 0.1], [0.8, -1, -0.2], [s * 0.5, 0.35, 0.3], 0.1);
  }),
  // Everyone cheers in their own way and their own time: a fist in the air, both fists, or clapping overhead
  cheer: (kind = Math.floor(Math.random() * 3), o = Math.random() * 6) =>
    pose((rig, t) => {
      const u = (t + o) * 7.5,
        b = 0.5 + 0.5 * Math.sin(u);
      lean(rig, -0.04, 0.05 * Math.sin(u * 0.5));
      rig.B.hips.position.y -= 0.03 * (1 - b);
      for (const s of [1, -1]) {
        const S = s > 0 ? 'L' : 'R';
        if (kind === 2) {
          const g = 0.035 + 0.13 * Math.abs(Math.sin(u * 0.6));
          palm(rig, S, V(s * g, 1.78, 0.2), V(-s * 0.05, 1, 0.12), V(-s, 0, 0.1), [1, -0.1, 0.25], 0.08);
        } else if (kind === 0 || s < 0) palm(rig, S, V(s * mix(0.27, 0.23, b), mix(1.66, 1.88, b), 0.12), V(-s * 0.04, 1, 0.06), V(0, 0, 1), [1, -0.35, 0.3], 0.95);
        else palm(rig, S, V(s * 0.2, mix(1.12, 1.16, b), 0.27), V(-s * 0.35, 0.75, 0.5), V(-s * 0.9, 0.1, -0.3), [0.7, -1, -0.3], 0.95);
      }
    }),
  // left: seconds to go. The arm comes up, the forearm rocks on a still elbow with the palm to the front, and it goes down
  wave: () =>
    pose(
      (rig, t, dt, a) => {
        const k = ease(clamp(Math.min(t / 0.38, (a.left ?? 9) / 0.42), 0, 1)),
          w = (t - 0.22) * 11,
          on = clamp((t - 0.22) * 5, 0, 1),
          tilt = 0.08 + 0.28 * on * Math.sin(w), // of the forearm, outwards
          bend = tilt * 0.75 + 0.2 * on * Math.sin(w - 0.7), // the hand follows a little late
          { armR, foreR, handR } = rig.B;
        [armR, foreR, handR].forEach((b, i) => was[i].copy(b.quaternion));
        up.set(-0.7, -0.56 + 0.03 * Math.sin(w), 0.36).normalize();
        fore.set(-Math.sin(tilt), Math.cos(tilt), 0.2).normalize();
        place(rig, 'armR', up, fore, was[0], k);
        // the thumb is on the side of the head, so the palm looks forward
        place(rig, 'foreR', fore, side.set(1, 0, -0.15), was[1], k);
        up.set(-Math.sin(bend), Math.cos(bend), 0.06).normalize();
        place(rig, 'handR', up, side.set(1, 0, -0.05), was[2], k);
        rig.curl('R', mix(0.22, 0.07, k));
      },
      { seated: true },
    ),
};

// Camera that looks at a point from a direction and a distance, kept above the ground
export const lens = (ground) => {
  let c0 = null;
  return {
    cut: () => (c0 = null),
    set(dt, c, x, y, z, a, dist, up, fov, k = 3) {
      const tall = c.aspect < 1,
        d = dist * (tall ? 1.35 : 1),
        X = x + Math.sin(a) * d,
        Z = z + Math.cos(a) * d,
        w = [X, Math.max(y + up, ground.sample(X, Z) + 0.4), Z, x, y, z];
      c0 = c0 ? c0.map((v, i) => toward(v, w[i], dt, k)) : w;
      c.position.set(c0[0], c0[1], c0[2]);
      c.lookAt(c0[3], c0[4], c0[5]);
      const f = tall ? fov * 1.2 : fov;
      if (Math.abs(c.fov - f) > 0.05) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      return true;
    },
  };
};

// Notes that slide towards a line: list of { t, text, key }. hit(key) judges the closest one that is still open.
export function strip() {
  const root = document.createElement('div');
  root.id = 'gStrip';
  root.hidden = true;
  root.innerHTML = '<i></i>';
  document.getElementById('gFoot').prepend(root);
  let notes = [];
  const SPEED = 190; // pixels a second
  return {
    load(list) {
      root.querySelectorAll('span').forEach((e) => e.remove());
      notes = list.map((n) => {
        const e = document.createElement('span');
        e.textContent = n.text;
        root.append(e);
        return { ...n, e, done: 0 };
      });
      root.hidden = false;
    },
    hide: () => (root.hidden = true),
    // returns the notes that slipped by
    step(t) {
      const lost = [];
      for (const n of notes) {
        const x = (n.t - t) * SPEED;
        n.e.hidden = x > 900 || x < -110;
        if (!n.e.hidden) n.e.style.transform = `translateX(${x}px) translateX(-50%)`;
        if (!n.done && t - n.t > 0.26) {
          n.done = -1;
          n.e.className = 'miss';
          lost.push(n);
        }
      }
      return lost;
    },
    hit(t, key) {
      let b = null;
      for (const n of notes) if (!n.done && Math.abs(n.t - t) < 0.26 && (!b || Math.abs(n.t - t) < Math.abs(b.t - t))) b = n;
      if (!b) return null;
      const ok = key == null || b.key === key;
      b.done = ok ? 1 : -1;
      b.e.className = ok ? 'hit' : 'miss';
      return { ...b, ok, off: Math.abs(b.t - t) };
    },
    get score() {
      return notes.length ? notes.filter((n) => n.done > 0).length / notes.length : 0;
    },
  };
}
