// How a golf ball and a tennis ball move. Metres, seconds; y is up.
import { GOLF, lie } from './places.js';

const STEP = 1 / 120,
  // speed kept across the ground and upwards at a bounce, slowing while rolling (m/s2)
  GROUND = {
    green: [0.74, 0.34, 0.72],
    tee: [0.72, 0.36, 1.9],
    fairway: [0.7, 0.36, 1.9],
    rough: [0.48, 0.24, 4.6],
    sand: [0.2, 0.06, 11],
  };

// ground(x, z) gives the height; trees: [{ x, z, h, r }]
export function golfBall(ground, trees) {
  const cell = new Map();
  for (const t of trees)
    for (let i = Math.floor((t.x - t.r) / 8); i <= Math.floor((t.x + t.r) / 8); i++)
      for (let j = Math.floor((t.z - t.r) / 8); j <= Math.floor((t.z + t.r) / 8); j++) {
        const k = i * 1000 + j;
        if (!cell.has(k)) cell.set(k, []);
        cell.get(k).push(t);
      }
  const R = 0.0214;
  // b: { x, y, z, vx, vy, vz, spin, roll, stop, in }; pin: [x, z]; on(event, strength) hears bounces
  const step = (b, pin, on) => {
    if (b.stop) return;
    const h = STEP;
    if (!b.roll) {
      const v = Math.hypot(b.vx, b.vy, b.vz),
        D = 0.0046 * v,
        flat = Math.hypot(b.vx, b.vz) || 1e-6,
        L = D * b.spin; // backspin lifts, square to the flight
      b.vx += (-D * b.vx - (L * b.vy * b.vx) / flat) * h;
      b.vz += (-D * b.vz - (L * b.vy * b.vz) / flat) * h;
      b.vy += (-9.81 - D * b.vy + L * flat) * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.z += b.vz * h;
      for (const t of cell.get(Math.floor(b.x / 8) * 1000 + Math.floor(b.z / 8)) || []) {
        const dx = b.x - t.x,
          dz = b.z - t.z,
          d = Math.hypot(dx, dz),
          y = b.y - ground(t.x, t.z);
        if (y > t.h) continue;
        const trunk = 0.12 + t.h * 0.011;
        if (d < trunk) {
          const n = (b.vx * dx + b.vz * dz) / (d || 1);
          if (n < 0) {
            b.vx = (b.vx - (1.4 * n * dx) / d) * 0.5;
            b.vz = (b.vz - (1.4 * n * dz) / d) * 0.5;
            on?.('tree', 0.8);
          }
        } else if (((y - t.h * 0.62) / (t.h * 0.4)) ** 2 + (d / (t.r * 0.95)) ** 2 < 1) {
          // leaves slow it down and drop it
          const k = Math.exp(-h * 7);
          b.vx *= k;
          b.vz *= k;
          b.vy *= Math.exp(-h * 3);
          if (!b.leaves) on?.('tree', 0.3);
          b.leaves = true;
        }
      }
      const y = ground(b.x, b.z) + R;
      if (b.y <= y) {
        const e = 0.4,
          nx = (ground(b.x - e, b.z) - ground(b.x + e, b.z)) / (2 * e),
          nz = (ground(b.x, b.z - e) - ground(b.x, b.z + e)) / (2 * e),
          l = Math.hypot(nx, 1, nz),
          n = (b.vx * nx + b.vy + b.vz * nz) / l,
          what = lie(b.x, b.z),
          [keep, up] = GROUND[what] || GROUND.sand;
        b.y = y;
        if (what === 'water') {
          on?.(what, 1);
          b.stop = b.wet = true;
          return;
        }
        if (n < 0) {
          const tx = b.vx - (n * nx) / l,
            ty = b.vy - n / l,
            tz = b.vz - (n * nz) / l,
            k = keep * (1 - Math.min(0.55, b.spin * 0.6 * Math.min(1, -n / 14))),
            u = -n * up * (1 - Math.min(0.35, -n / 60));
          b.vx = tx * k + (u * nx) / l;
          b.vy = ty * k + u / l;
          b.vz = tz * k + (u * nz) / l;
          b.spin *= 0.35;
          on?.(what, Math.min(1, -n / 14));
          if (u < 0.55) b.roll = true;
          if (pin && Math.hypot(b.x - pin[0], b.z - pin[1]) < 0.1 && Math.hypot(b.vx, b.vz) < 5) b.stop = b.in = true;
        }
      }
      return;
    }
    const what = lie(b.x, b.z);
    if (what === 'water') {
      on?.(what, 0.6);
      b.stop = b.wet = true;
      return;
    }
    const slow = GROUND[what][2],
      e = 0.5,
      ax = ((ground(b.x - e, b.z) - ground(b.x + e, b.z)) / (2 * e)) * 7,
      az = ((ground(b.x, b.z - e) - ground(b.x, b.z + e)) / (2 * e)) * 7,
      v = Math.hypot(b.vx, b.vz);
    if (v < 0.07 && Math.hypot(ax, az) < slow * 1.15) {
      b.vx = b.vz = 0;
      b.stop = true;
      return;
    }
    const f = Math.min(slow * h, v);
    b.vx += ax * h - (v > 0 ? (b.vx / v) * f : 0);
    b.vz += az * h - (v > 0 ? (b.vz / v) * f : 0);
    if (pin) {
      const dx = pin[0] - b.x,
        dz = pin[1] - b.z,
        d = Math.hypot(dx, dz);
      if (d < 0.085 && v < 2.1) {
        b.stop = b.in = true;
        b.x = pin[0];
        b.z = pin[1];
        return;
      }
      if (d < 0.2 && v < 1.7) {
        // the edge of the cup draws a slow ball in
        const k = Math.min(1, h * 9);
        b.vx += ((dx / d) * v - b.vx) * k;
        b.vz += ((dz / d) * v - b.vz) * k;
      }
    }
    b.x += b.vx * h;
    b.z += b.vz * h;
    b.y = ground(b.x, b.z) + R;
  };
  // Launch: heading a (0 = +z), club, share of full power
  const launch = (from, a, club, p) => {
    const v = club.putt ? Math.sqrt(2 * GROUND.green[2] * club.putt * p) : club.v * p ** 0.56,
      up = club.putt ? 0 : club.up;
    return { x: from.x, y: from.y, z: from.z, vx: Math.sin(a) * v * Math.cos(up), vy: v * Math.sin(up), vz: Math.cos(a) * v * Math.cos(up), spin: club.spin || 0, roll: !!club.putt, stop: false, in: false };
  };
  const play = (b, pin, most = 20) => {
    for (let i = 0, n = most / STEP; i < n && !b.stop; i++) step(b, pin);
    return b;
  };
  return { step, launch, play, STEP };
}

// Real clubs hit the way a steady amateur does. up is in radians.
export const CLUBS = [
  { name: 'Driver', kind: 'wood', len: 1.12, v: 62, up: 0.215, spin: 0.68 },
  { name: '5 wood', kind: 'wood', len: 1.06, v: 56, up: 0.24, spin: 0.72 },
  { name: '5 iron', kind: 'iron', len: 0.97, v: 50, up: 0.3, spin: 0.72 },
  { name: '7 iron', kind: 'iron', len: 0.94, v: 44, up: 0.37, spin: 0.7 },
  { name: '9 iron', kind: 'iron', len: 0.91, v: 38.5, up: 0.47, spin: 0.66 },
  { name: 'Pitching wedge', kind: 'iron', len: 0.9, v: 33, up: 0.56, spin: 0.62 },
  { name: 'Sand wedge', kind: 'iron', len: 0.89, v: 26, up: 0.72, spin: 0.6 },
  { name: 'Putter', kind: 'putter', len: 0.88, putt: 10 },
];
{
  // how far each goes on level ground
  const b = golfBall(() => 0, []);
  for (const c of CLUBS) {
    if (c.putt) continue;
    const q = b.launch({ x: 3000, y: 0.02, z: 0 }, 0, c, 1);
    let down = false;
    while (!down) b.step(q, null, () => (down = true));
    c.carry = q.z;
  }
}

// --- Tennis: court space, x across, z along (the net is at 0), ground at 0 ---
const TR = 0.033;
export const tennis = {
  R: TR,
  // b: { x, y, z, vx, vy, vz, top }; returns true when it touched the ground in this step
  step(b, h) {
    const v = Math.hypot(b.vx, b.vy, b.vz),
      d = 0.017 * v;
    b.vx -= d * b.vx * h;
    b.vz -= d * b.vz * h;
    b.vy -= (9.81 + b.top * 3.2 + d * b.vy) * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.z += b.vz * h;
    if (b.y < TR && b.vy < 0) {
      b.y = TR;
      b.vy *= -0.75;
      const k = 0.72 + b.top * 0.1;
      b.vx *= k;
      b.vz *= k;
      b.top *= 0.3;
      return true;
    }
    return false;
  },
  netAt: (x) => 0.92 + 0.15 * Math.min(1, Math.abs(x) / 6.4),
  // Speed that sends the ball from a to the spot (x, z) on the ground, clear of the net if it can be
  aim(a, x, z, T, top = 0.5, clear = 0.16) {
    for (let tries = 0; ; tries++, T += 0.09) {
      let vx = (x - a.x) / T,
        vz = (z - a.z) / T,
        vy = (-a.y + 0.5 * 9.81 * T * T) / T,
        over = 9;
      for (let n = 0; n < 8; n++) {
        const b = { x: a.x, y: a.y, z: a.z, vx, vy, vz, top };
        let t = 0;
        over = 9;
        while (t < 4) {
          const oz = b.z,
            hit = tennis.step(b, 1 / 120);
          t += 1 / 120;
          if (oz * b.z <= 0 && oz !== b.z) over = b.y - tennis.netAt(b.x);
          if (hit) break;
        }
        vx += (x - b.x) / T;
        vz += (z - b.z) / T;
        vy += (T - t) * 5.2;
      }
      if (over > clear || tries > 9) return { vx, vy, vz, top };
    }
  },
  // The path from now on, one point every 1/60 s, with the number of bounces so far
  path(b, most = 3.5) {
    const q = { ...b },
      P = [];
    let n = 0;
    for (let t = 0; t < most && n < 2; t += 1 / 60) {
      for (let i = 0; i < 2; i++) if (tennis.step(q, 1 / 120)) n++;
      P.push({ t: t + 1 / 60, x: q.x, y: q.y, z: q.z, n, vy: q.vy });
    }
    return P;
  },
};
export { GOLF, lie };
