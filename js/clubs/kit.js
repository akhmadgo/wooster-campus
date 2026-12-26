// What the club activities share: poses, a camera, things to hold and the strip with notes that come towards a line.
import * as THREE from 'three';
import { hold, inReach, back, headTo } from '../moves.js';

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
export const hand = (rig, S, p, along = [0, 0.6, 0.8], out = [0.8, -1, -0.3]) => {
  at.set(...p);
  inReach(rig, S, at, 0.6);
  hold(rig, S, at, al.set(...along).normalize(), out);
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
      hand(rig, up, [-s * mix(0.24, 0.02, k), mix(1.0, 1.92, k), 0.1], [s * 0.4, 0.4, 0.8]);
      hand(rig, dn, [s * 0.25, 0.99, 0.05], [-s * 0.4, -0.5, 0.8], [1, -0.4, -0.5]);
    });
  },
  hips: () => pose((rig, t) => {
    lean(rig, 0.05 + 0.015 * Math.sin(t * 2));
    for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * 0.25, 0.99, 0.06], [-s * 0.4, -0.5, 0.8], [1, -0.4, -0.5]);
  }),
  clap: (rate = 7) => pose((rig, t) => {
    const g = 0.03 + 0.1 * Math.abs(Math.sin(t * rate));
    for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * g, 1.27, 0.32], [-s * 0.1, 0.7, 0.6]);
  }),
  cheer: () => pose((rig, t) => {
    for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * 0.34, 1.82 + 0.06 * Math.sin(t * 9 + s), 0.12], [-s * 0.2, 0.2, 1], [1, -0.5, -0.5]);
  }),
  // left: seconds to go. The hand goes up, waves an open palm, and comes down
  wave: () =>
    pose(
      (rig, t, dt, a) => {
        const k = ease(clamp(Math.min(t * 4, (a.left ?? 9) * 4), 0, 1)),
          p = rig.B.chest.userData.p;
        hand(rig, 'R', [p.x + mix(-0.25, -0.33 + 0.1 * Math.sin(t * 9.5), k), p.y + mix(-0.2, 0.55, k), p.z + mix(0.12, 0.2, k)], [mix(0.2, 0.25 * Math.cos(t * 9.5), k), mix(0.4, 0.25, k), 1], [1, -0.6, -0.4]);
        rig.curl('R', mix(0.3, 0.02, k));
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
