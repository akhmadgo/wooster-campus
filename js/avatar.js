// Moves the person: planted feet, legs and arms solved from where feet and hands must be.
import * as THREE from 'three';
import { personGeometry, paint, partsOf, sizeOf, skeleton, NAMES, ARM, LEG } from './person.js';
import { smooth } from './surface.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion(),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)),
  // read a table [[x, ...values], ...] with straight lines between rows
  table = (T, x, k) => {
    let i = 1;
    while (i < T.length - 1 && T[i][0] < x) i++;
    const a = T[i - 1],
      b = T[i];
    return mix(a[k], b[k], clamp((x - a[0]) / (b[0] - a[0]), 0, 1));
  };

// speed m/s, strides per second, share of the stride a foot is on the ground
const GAIT = [
  [0.2, 0.55, 0.66],
  [1.4, 0.95, 0.6],
  [2.3, 1.22, 0.54],
  [2.9, 1.36, 0.4],
  [3.8, 1.43, 0.33],
  [5.2, 1.54, 0.28],
  [8.5, 2.05, 0.2],
];
const FORWARD = V(0, 0, 1),
  DOWN = V(0, -1, 0);

// Rotation taking direction d0 (with bend side p0) to direction d (with bend side p).
const m0 = new THREE.Matrix4(),
  m1 = new THREE.Matrix4(),
  ax = V(),
  az = V(),
  ay = V();
const basis = (m, d, p) => {
  ay.copy(d).normalize();
  ax.crossVectors(ay, p).normalize();
  az.crossVectors(ax, ay);
  return m.makeBasis(ax, ay, az);
};
const aim = (out, d0, p0, d, p) => out.setFromRotationMatrix(basis(m1, d, p).multiply(basis(m0, d0, p0).transpose()));

// Two-segment limb from root to target; fills the two directions.
const r0 = V(),
  pp = V();
const reach = (root, target, l1, l2, pole, d1, d2) => {
  r0.subVectors(target, root);
  const L = clamp(r0.length(), 0.12, l1 + l2 - 0.003);
  r0.normalize();
  const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1),
    s = Math.sqrt(1 - c * c);
  pp.copy(pole).addScaledVector(r0, -pole.dot(r0)).normalize();
  d1.copy(r0).multiplyScalar(c).addScaledVector(pp, s);
  d2.copy(r0)
    .multiplyScalar(L)
    .addScaledVector(d1, -l1)
    .normalize();
};

// A skeleton that walks, stands and sits, without a mesh. Used by the player's avatar and by every student.
export function createRig(look) {
  const group = new THREE.Group(),
    REST = skeleton(look.body),
    B = {},
    bones = NAMES.map((n) => {
      const b = new THREE.Bone(),
        [p, at] = REST[n],
        q = p ? REST[p][1] : [0, 0, 0];
      b.position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]);
      b.name = n;
      b.userData = { p: V(), q: Q(), parent: p };
      if (p) B[p].add(b);
      return (B[n] = b);
    });
  group.add(B.hips);
  let size = 1;
  // Shoulders and height follow the body
  const setBody = (l) => {
    const R = skeleton(l.body);
    size = (l.size || 1) * sizeOf(l);
    group.scale.setScalar(size);
    for (const n of NAMES) {
      const [p, at] = R[n],
        q = p ? R[p][1] : [0, 0, 0];
      B[n].position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]);
    }
    return R;
  };
  setBody(look);

  // Bone frames in the person's own space
  const fk = (n) => {
    const b = B[n],
      u = b.userData,
      P = u.parent && B[u.parent].userData;
    if (P) {
      u.q.copy(P.q).multiply(b.quaternion);
      u.p.copy(b.position).applyQuaternion(P.q).add(P.p);
    } else {
      u.q.copy(b.quaternion);
      u.p.copy(b.position);
    }
    return u;
  };
  const qi = Q(),
    setFrom = (n, q) => {
      // place bone n so that its frame becomes q
      const u = B[n].userData;
      B[n].quaternion.copy(qi.copy(B[u.parent].userData.q).invert()).multiply(q);
      fk(n);
    };

  const foot = (s) => ({ s, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: true, t: 1, fx: 0, fy: 0, fz: 0, fyaw: 0, fp: 0, tx: 0, ty: 0, tz: 0, a: 0, b: 0, u0: 0, ph: s > 0 ? 0 : 0.5 });
  const L = foot(1),
    R = foot(-1);
  const st = { phase: 0, moving: false, ready: false, run: 0, amp: 0, lean: 0, roll: 0, hy: 0, hd: 0, hp: 0, t: 0, lastH: 0, om: 0, fast: 0, up: false, air: 0, fall: 0, land: 9, hit: 0, blink: 2, drop: 0, vf: 0, act: undefined, hold: 0, own: 0, grade: 0 };
  let blend = 1,
    pace = 0.38,
    was = null;
  const snap = bones.map(() => Q()),
    snapHip = V();
  const d1 = V(),
    d2 = V(),
    pole = V(),
    root = V(),
    goal = V(),
    tq = Q(),
    tq2 = Q(),
    e = new THREE.Euler(),
    p2 = V();

  const plant = (f, o, floor) => {
    // resting place of a foot beside a standing person
    const c = Math.cos(o.heading),
      s = Math.sin(o.heading),
      a = f.s * (0.098 + (o.act?.wide || 0)) * size,
      b = f.s * 0.018 * size;
    f.tx = o.x + a * c + b * s;
    f.tz = o.z - a * s + b * c;
    f.ty = floor(f.tx, f.tz, o.y);
  };
  const reset = (o) => {
    for (const f of [L, R]) {
      plant(f, o, o.floor);
      Object.assign(f, { x: f.tx, y: f.ty, z: f.tz, yaw: o.heading + f.s * 0.1, pitch: 0, on: true, t: 1 });
    }
    st.ready = true;
    st.moving = false;
    st.lastH = o.heading;
    st.up = false;
    st.y0 = undefined;
    st.grade = 0;
    st.air = 0;
    st.land = 9;
    st.run = st.fast = st.amp = st.lean = st.roll = st.om = 0;
  };
  const lift = (f, o) => {
    const c = Math.cos(o.heading),
      s = Math.sin(o.heading),
      x = f.x - o.x,
      z = f.z - o.z;
    f.a = x * c - z * s; // where it leaves the ground, seen from the body: to the left, and ahead
    f.b = x * s + z * c;
    f.on = false;
    f.fx = f.x;
    f.fy = f.y;
    f.fz = f.z;
    f.fyaw = f.yaw;
    f.fp = f.pitch;
    f.u0 = 0;
    f.t = 0;
  };

  // o: { x, y, z, heading, vx, vz, floor(x, z, y), lookYaw, lookPitch, sit }
  const walk = (dt, o) => {
    const sp = Math.hypot(o.vx, o.vz);
    // a single step up or down: the body rises over the stride, not all at once
    const by = o.y - (st.yb ?? o.y);
    st.yb = o.y;
    if (o.up || st.up || Math.abs(by) > 0.4) st.off = 0;
    else if (Math.abs(by) > 0.05) st.off = clamp((st.off || 0) - by, -0.24, 0.24);
    st.off = (st.off || 0) * Math.exp(-dt * 7.5);
    const level = o.y;
    o.y += st.off;
    group.position.set(o.x, o.y, o.z);
    group.rotation.set(0, o.heading, 0);
    if (!st.ready || Math.hypot(L.x - o.x, L.z - o.z) > 1.7 || Math.abs(L.y - o.y) > 1.3) reset(o);
    const cs = Math.cos(o.heading),
      sn = Math.sin(o.heading),
      turn = clamp(wrap(o.heading - st.lastH) / Math.max(dt, 1e-3), -6, 6);
    st.lastH = o.heading;
    st.om += (turn - st.om) * (1 - Math.exp(-dt * 14));
    // stairs and steep ground: how much the way rises for every metre ahead
    const rise = sp > 0.3 && !o.up && !st.up ? clamp((o.y - (st.y0 ?? o.y)) / Math.max(sp * dt, 1e-4), -0.8, 0.8) : 0;
    st.y0 = o.y;
    st.grade += (rise - st.grade) * (1 - Math.exp(-dt * (rise < st.grade ? 14 : 7)));
    // broad steps, as in a lecture room: one foot stands or is about to land on another level
    let tier = 0;
    if (sp > 0.3 && !o.up && !st.up)
      for (const f of [L, R]) {
        const d = (f.on ? f.y : f.ty) - level,
          ahead = ((f.on ? f.x : f.tx) - o.x) * o.vx + ((f.on ? f.z : f.tz) - o.z) * o.vz;
        if (Math.abs(d) > 0.06 && Math.abs(d) < 0.4) tier = d * ahead > 0 ? 0.4 : -0.4;
      }
    st.tier = (st.tier || 0) + (tier - (st.tier || 0)) * (1 - Math.exp(-dt * (tier ? 12 : 4)));
    if (Math.abs(st.tier) > Math.abs(st.grade)) st.grade = st.tier;
    const steep = smooth(0.18, 0.42, Math.abs(st.grade)),
      freq = table(GAIT, sp, 1) * (1 + (st.grade < 0 ? 0.38 + 0.2 * st.run : 0.38) * steep), // shorter, quicker steps
      duty = table(GAIT, sp, 2) * (1 - 0.06 * steep),
      k6 = 1 - Math.exp(-dt * 7);
    st.run += (smooth(2.35, 2.95, sp) - st.run) * k6;
    st.fast += (smooth(3, 8.4, sp) - st.fast) * k6;
    st.amp += (smooth(0.1, 1.5, sp) - st.amp) * k6;
    const vf = o.vx * sn + o.vz * cs, // speed toward the front
      acc = clamp((vf - st.vf) / Math.max(dt, 1e-3), -14, 14);
    st.vf = vf;
    st.lean += (0.02 + sp * 0.026 * (vf < 0 ? -0.4 : 1) + acc * 0.007 + clamp(st.grade, -0.15, 0.6) * 0.2 - st.lean) * k6;
    st.roll += (clamp(turn * sp * 0.014, -0.2, 0.2) - st.roll) * k6;

    // Jumping: both feet leave the ground, and come down where they are
    if (o.up && !st.up) {
      for (const f of [L, R]) {
        if (f.on) lift(f, o);
        f.a = (f.x - o.x) * cs - (f.z - o.z) * sn;
        f.b = (f.x - o.x) * sn + (f.z - o.z) * cs;
      }
      st.lead = L.b > R.b ? 1 : -1;
    } else if (!o.up && st.up) {
      for (const f of [L, R]) {
        f.on = true;
        f.t = 1;
        f.y = o.floor(f.x, f.z, o.y);
        f.pitch = 0;
      }
      st.land = 0;
      st.hit = clamp(-st.fall * 0.034, 0.05, 0.17);
      st.moving = false;
    }
    st.up = !!o.up;
    st.fall = o.vy || 0;
    st.air += ((st.up ? 1 : 0) - st.air) * (1 - Math.exp(-dt * (st.up ? 13 : 9)));
    st.land += dt;

    const go = sp > 0.3 && !st.up;
    if (go && !st.moving) {
      // set off with the foot that is further back
      const back = (f) => (f.x - o.x) * o.vx + (f.z - o.z) * o.vz,
        f = back(L) < back(R) ? L : R;
      // the other foot is under the body already, in the middle of its step: a short first step, not a lunge
      st.phase = (Math.max(duty + 0.001, 0.5 + duty * 0.42) + 1 - f.ph + (f.on ? 0 : 0.06)) % 1;
    }
    // coming to a stop: a foot in the air comes down from where it is now
    if (!go && st.moving) for (const f of [L, R]) if (!f.on) lift(f, o);
    st.moving = go;
    if (go) st.phase = (st.phase + dt * freq) % 1;
    for (const f of [L, R]) {
      if (st.up) {
        // legs hang down at first, fold up near the top, and reach for the ground
        const fwd = smooth(1, 4.5, vf),
          k = 1 - Math.exp(-dt * 11),
          fold = smooth(3.1, 0.4, Math.abs(o.vy)),
          front = f.s === st.lead;
        f.a += (f.s * 0.095 * size - f.a) * k;
        f.b += ((front ? mix(0.06, 0.36, fwd) : mix(-0.07, -0.4, fwd)) * size - f.b) * k;
        f.x = o.x + f.a * cs + f.b * sn;
        f.z = o.z - f.a * sn + f.b * cs;
        const h = (mix(front ? 0.2 : 0.13, front ? 0.16 : 0.3, fwd) * fold + 0.02) * size,
          low = f.y - o.y;
        f.y = o.y + low + (h - low) * (1 - Math.exp(-dt * 24));
        f.yaw += wrap(o.heading + f.s * 0.08 - f.yaw) * k;
        const toe = o.vy > 0 ? 0.75 : front ? 0.1 : mix(0.35, 0.8, fwd);
        f.pitch += (toe - f.pitch) * k;
        f.t = 1;
        f.on = false;
      } else if (go) {
        const p = (st.phase + f.ph) % 1,
          air = 1 - duty,
          hold = duty / freq;
        if (p < duty) {
          if (!f.on) {
            f.on = true;
            f.x = f.tx;
            f.y = f.ty;
            f.z = f.tz;
          }
          f.t = 1;
          const u = p / duty,
            strike = mix(mix(-0.32, -0.02, st.run), st.grade > 0 ? -0.05 : 0.3, steep) * st.amp * smooth(0.22, 0, u),
            off = mix(mix(0.75, 1.0, st.run), 0.45, steep) * st.amp * smooth(0.5, 1, u);
          f.pitch = strike + off;
        } else {
          let u = clamp((p - duty) / air, 0, 1);
          if (f.on) {
            lift(f, o);
            f.u0 = Math.min(u, 0.7); // when setting off, a foot may join in midway
          }
          u = clamp((u - f.u0) / (1 - f.u0), 0, 1);
          const
            m = hold * mix(0.45, 0.38, st.run),
            w = f.s * mix(0.085, 0.045, st.run) * size;
          // The foot travels along with the body: from where it left the ground to a place ahead, along the curve being walked
          const bend = clamp(st.om * m, -0.8, 0.8),
            cb = Math.cos(bend),
            sb = Math.sin(bend),
            va = o.vx * cs - o.vz * sn,
            vb = o.vx * sn + o.vz * cs,
            // a quick turn, as with the mouse, must not throw the foot out to the side
            ta = w + clamp((va * cb + vb * sb) * m + w * cb - w, -0.035, 0.035) * size,
            tb = (vb * cb - va * sb) * m - w * sb;
          f.tx = o.x + ta * cs + tb * sn;
          f.tz = o.z - ta * sn + tb * cs;
          f.ty = o.floor(f.tx, f.tz, level);
          // it trails a little after pushing off, and is already on its way back when it lands
          const v = u * u * (3 - 2 * u) - mix(0.25, 0.9, st.run) * (st.grade < 0 ? 1 - steep : 1) * u * (1 - u) * (1 - u) + mix(0.15, 0.55, st.run) * u * u * (1 - u),
            up = mix(mix(0.055, mix(0.2, 0.42, st.fast), st.run), 0.075, steep) * st.amp + Math.abs(f.ty - f.fy) * mix(0.45, 0.06, steep),
            ra = mix(f.a, ta, v),
            rb = mix(f.b, tb, v);
          f.x = o.x + ra * cs + rb * sn;
          f.z = o.z - ra * sn + rb * cs;
          f.y = mix(f.fy, f.ty, f.ty > f.fy ? smooth(0, mix(0.65, 0.6, steep), u) : smooth(mix(0.3, 0.36, steep), mix(1, 0.95, steep), u)) + up * (st.run < 0.02 ? Math.sin(Math.PI * Math.min(1, u * 1.12 + 0.02)) * (1 - 0.25 * u) : Math.sin(Math.PI * u ** mix(1, 0.78, st.run)));
          // running down steps the body drops quickly: the foot behind comes down with it, clear of the steps
          if (st.grade < 0) f.y = mix(f.y, Math.min(f.y, Math.max(o.y + mix(0.2, 0.3, st.run), o.floor(f.x, f.z, f.fy) + 0.05)), steep);
          f.yaw = f.fyaw + wrap(o.heading + f.s * 0.07 - f.fyaw) * smooth(0, 0.8, u);
          f.pitch = mix(f.fp + (1 - 0.7 * steep) * mix(0.1, mix(0.35, 0.6, st.fast), st.run) * Math.sin(Math.PI * Math.min(1, u * 1.6)), mix(mix(-0.32, -0.02, st.run), st.grade > 0 ? -0.05 : 0.3, steep) * st.amp, smooth(0.15, 0.95, u));
        }
      } else {
        // settle, then take small steps when the body has turned away from the feet
        plant(f, o, o.floor);
        const other = f === L ? R : L,
          want = o.heading + f.s * 0.1,
          far = Math.hypot(f.tx - f.x, f.tz - f.z),
          tw = Math.abs(wrap(want - f.yaw));
        if (f.on) {
          f.pitch *= Math.exp(-dt * 12);
          if ((other.on || other.t > 0.45) && (far > 0.06 || tw > 0.42)) lift(f, o);
        }
        if (!f.on) {
          f.t = Math.min(1, f.t + dt / (0.26 / (1 + Math.abs(turn) * 0.25 + Math.max(0, far - 0.2))));
          const u = f.t,
            v = u * u * (3 - 2 * u);
          f.x = mix(f.fx, f.tx, v);
          f.z = mix(f.fz, f.tz, v);
          f.y = mix(f.fy, f.ty, v) + 0.05 * Math.sin(Math.PI * u) * clamp(far * 6 + tw, 0.2, 1);
          f.yaw = f.fyaw + wrap(want - f.fyaw) * v;
          f.pitch = mix(f.fp, 0, v) + 0.18 * Math.sin(Math.PI * u);
          if (u >= 1) {
            f.on = true;
            f.pitch = 0;
          }
        }
      }
    }

    // Each foot keeps to its own side: in a sharp turn a planted foot pivots along instead of crossing the other
    const own = mix(0.06, 0.052, st.run) * size,
      wide = go ? mix(0.12, 0.105, st.run) * size : 9;
    for (const f of [L, R]) {
      const out = f.s * ((f.x - o.x) * cs - (f.z - o.z) * sn);
      if (out < own) {
        f.x += f.s * (own - out) * cs;
        f.z -= f.s * (own - out) * sn;
      }
      if (out > wide) {
        const k = (out - wide) * (1 - Math.exp(-dt * 40)) * f.s;
        f.x -= k * cs;
        f.z += k * sn;
      }
      f.yaw = o.heading + clamp(wrap(f.yaw - o.heading), go ? -0.4 : -0.7, go ? 0.4 : 0.7);
    }

    // Hips
    const ph = st.phase * Math.PI * 2,
      a = st.amp,
      run = st.run,
      mid = duty * Math.PI, // left foot under the body at this phase
      swing = Math.cos(ph - mid + Math.PI / 2 - 0), // left leg forward = +1
      idle = 1 - a,
      bobW = -Math.cos((ph - mid) * 2) * -0.016 * a * (1 - run),
      bobR = -Math.cos((ph - mid) * 2) * 0.036 * run,
      // standing: the weight rests on one leg, then on the other
      rests = Math.tanh(Math.sin(st.t * 0.42 + st.own) * 5) * idle,
      sway = Math.cos(ph - mid) * mix(0.022, 0.01, run) * a + rests * 0.02;
    let hy = 0.95 - 0.002 - 0.034 * run + bobW + bobR + Math.sin(st.t * 1.6) * 0.0015;
    // knees give when landing
    const dip = st.hit * (st.land / 0.075) * Math.exp(1 - st.land / 0.075);
    hy -= dip;
    const H = B.hips;
    e.set(st.lean * 0.45 + dip * 0.9, -swing * mix(0.1, 0.2, run) * a, Math.cos(ph - mid) * -0.045 * a + st.roll + rests * 0.035, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.set(sway, hy, -st.lean * 0.05);
    o.act?.hips?.(rig, dt);
    // keep both feet within reach
    let low = 0;
    for (const f of [L, R]) {
      const q = ankle(f, o, cs, sn);
      root.set(f.s * 0.09, -0.05, 0).applyQuaternion(H.quaternion).add(H.position);
      const h2 = (q.x - root.x) ** 2 + (q.z - root.z) ** 2,
        most = LEG.up + LEG.fore - 0.0035,
        top = q.y + Math.sqrt(Math.max(0.12, most * most - h2));
      if (f.on || !go) low = Math.max(low, root.y - top);
    }
    st.drop += (clamp(low, 0, go ? 0.24 : 0.1) - st.drop) * (1 - Math.exp(-dt * (low > st.drop ? 30 : 9)));
    H.position.y -= st.drop;
    fk('hips');
    legs(o, cs, sn);

    // Spine and head
    const tw = swing * mix(0.09, 0.2, run) * a;
    e.set(st.lean * 0.3 + st.drop * 0.5 + dip * 1.2, tw, -st.roll * 0.3 - rests * 0.03, 'YXZ');
    B.spine.quaternion.setFromEuler(e);
    fk('spine');
    e.set(st.lean * 0.25 + Math.sin(st.t * 1.6) * 0.01 + 0.02, tw * 1.1, Math.cos(ph - mid) * 0.03 * a, 'YXZ');
    B.chest.quaternion.setFromEuler(e);
    fk('chest');
    head(dt, o, -st.lean * 0.8 - 0.02, -tw * 0.9);

    // Arms swing against the legs
    for (const [S, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const w = -swing * s * (1 - 0.35 * st.air),
        sw = 0.34 * st.air * (1 - 0.5 * run) - dip * 1.5 + w * mix(0.38, mix(0.5, 0.85, st.fast), run) * a + mix(0, -0.22, run) - st.lean * 0.4 + Math.sin(st.t * 0.9 + s) * 0.012 * idle,
        out = mix(0.12 + 0.03 * idle, 0.25, run) + 0.36 * st.air,
        bend = 0.55 * st.air * (1 - run) + mix(0.24 + (0.04 + 0.12 * w) * a, 1.36 + mix(0.22, 0.42, st.fast) * w, run),
        ca = Math.cos(sw),
        sa = Math.sin(sw);
      d1.set(s * Math.sin(out), -Math.cos(out) * ca, Math.cos(out) * sa);
      pole.set(-s * mix(0.12, 0.05, run), sa, ca).addScaledVector(d1, -pole.dot(d1)).normalize();
      arm(S, s, d1, d2.copy(d1).multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend)), pole, B.chest.userData.q);
      e.set(-0.05, 0, -s * 0.06);
      B['hand' + S].quaternion.setFromEuler(e);
      curl(S, mix(0.15, 0.98, run));
    }
    if (o.act?.body) o.act.body(rig, dt);
    gesture(dt, o);
    o.y = level;
  };

  // Close a hand: 0 open, 1 a fist
  const curl = (S, k) => {
    const s = S === 'L' ? -1 : 1;
    B['fing' + S].quaternion.setFromEuler(e.set(0, 0, s * 1.25 * k));
    B['tip' + S].quaternion.setFromEuler(e.set(0, 0, s * 1.5 * k));
  };

  // What the hands do besides swinging. o.act: 'phone', 'talk', 'straps', 'pockets', 'lap' or nothing.
  // Hand places are given in the rest pose, so they follow the chest.
  const qa = [Q(), Q(), Q()],
    HOLD = {
      phone: (s, t, p) => (s < 0 ? p.set(-0.055, 1.245, 0.29) : null),
      straps: (s, t, p) => p.set(s * 0.105, 1.29, 0.165),
      pockets: (s, t, p) => p.set(s * 0.2, 0.965, 0.1),
      lap: (s, t, p) => p.set(s * 0.11, 1.03, 0.3),
      talk: (s, t, p) => p.set(s * (0.17 + 0.05 * Math.sin(t * 2.3 + s)), 1.1 + 0.06 * Math.sin(t * 3.1 + s * 1.3) * Math.sin(t * 0.7 + s), 0.25 + 0.05 * Math.sin(t * 1.9 + s * 2)),
    },
    CLOSE = { phone: 0.45, straps: 0.85 },
    TURN = { phone: [-0.35, 1.15, 0], straps: [-0.5, 0, 0.5], pockets: [0.1, 0, 0], lap: [-0.3, 0, 0], talk: [-0.4, 0, 0.3] };
  const gesture = (dt, o) => {
    const act = typeof o.act === 'string' ? o.act : undefined; // a stroke in sport is an object and moves the arms itself
    if (o.act && !act) return void (st.hold = 0);
    if (act !== st.act && (st.hold -= dt * 3.5) <= 0) st.act = act;
    if (act === st.act) st.hold = st.act ? Math.min(1, st.hold + dt * 2.8) : 0;
    if (!st.act || st.hold <= 0) return;
    const k = smooth(0, 1, st.hold),
      C = B.chest.userData,
      at = REST.chest[1];
    for (const [S, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const h = HOLD[st.act](s, st.t + st.own, hv);
      if (!h) continue;
      const A3 = [B['arm' + S], B['fore' + S], B['hand' + S]];
      A3.forEach((b, i) => qa[i].copy(b.quaternion));
      h.set(h.x - at[0], h.y - at[1], h.z - at[2]).applyQuaternion(C.q).add(C.p);
      root.copy(B['arm' + S].position).applyQuaternion(C.q).add(C.p);
      pole.set(s * 0.45, -1, -0.35).applyQuaternion(C.q);
      reach(root, h, ARM.up, ARM.fore, pole, d1, d2);
      p2.copy(pole).negate();
      arm(S, s, d1, d2, hv.copy(p2), null);
      const T = TURN[st.act];
      e.set(T[0], s * T[1], -s * T[2]);
      B['hand' + S].quaternion.setFromEuler(e);
      curl(S, mix(0.15, CLOSE[st.act] ?? 0.2, k));
      A3.forEach((b, i) => b.quaternion.slerpQuaternions(qa[i], tq2.copy(b.quaternion), k));
    }
  };
  const hv = V();

  // Sitting down. o.rest: 'chair' (o.seat: its height), 'lawn' (legs drawn up), 'cross' (cross-legged)
  const REPOSE = {
    chair: { hip: 0.075, lean: -0.1, back: 0.03, foot: [0.1, 0.09, 0.42], knee: [0.12, 1, 0.5], hand: [0.105, 0.17, 0.33], hr: [-0.2, 0, 0] },
    lawn: { hip: 0.1, lean: -0.42, back: 0.16, foot: [0.13, 0.09, 0.52], knee: [0.1, 1, 0.1], hand: [0.27, -0.02, -0.27], hr: [-1.2, 0, 0] },
    lie: { hip: 0.1, lean: -1.14, back: 0.17, foot: [0.075, 0.4, 0.84], knee: [0.12, 1, 0.1], hand: [0.2, 0.2, 0.1], hr: [-0.3, 0, 0], up: 1 }, // in a hammock
    cross: { hip: 0.1, lean: 0.02, back: 0.12, foot: [-0.07, 0.075, 0.27], knee: [1, 0.45, 0.35], hand: [0.22, 0.17, 0.27], hr: [-0.3, 0, 0] },
  };
  const repose = (dt, o) => {
    const R = REPOSE[o.rest],
      H = B.hips,
      br = Math.sin(st.t * 1.5 + st.own) * 0.008;
    st.ready = false;
    group.position.set(o.x, o.y, o.z);
    group.rotation.set(0, o.heading, 0);
    e.set(R.lean, 0, 0, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.set(0, (o.seat || 0) / size + R.hip, 0);
    fk('hips');
    for (const [i, S] of ['L', 'R'].entries()) {
      const s = i ? -1 : 1,
        q = st.own * 0.02 * s;
      root.copy(B['leg' + S].position).applyQuaternion(H.userData.q).add(H.userData.p);
      pole.set(s * R.knee[0], R.knee[1], R.knee[2]);
      hv.set(s * R.foot[0], R.foot[1] + (R.up ? (o.seat || 0) / size : 0) + (o.rest === 'cross' && i ? 0.05 : 0), R.foot[2] + q + (o.rest === 'cross' && i ? 0.07 : 0));
      reach(root, hv, LEG.up, LEG.fore, pole, d1, d2);
      setFrom('leg' + S, aim(tq, DOWN, FORWARD, d1, pole));
      p2.copy(pole).addScaledVector(d1, 0.6);
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, p2));
      if (o.rest === 'cross') e.set(0.5, -s * 0.9, s * 0.9, 'YXZ');
      else e.set(o.rest === 'lawn' ? -0.05 : o.rest === 'lie' ? -1.0 : 0, s * (o.rest === 'lie' ? 0.3 : 0.14), 0, 'YXZ');
      setFrom('foot' + S, tq.setFromEuler(e));
      B['toe' + S].quaternion.identity();
    }
    e.set(R.back + 0.04, 0, 0, 'YXZ');
    B.spine.quaternion.setFromEuler(e);
    fk('spine');
    e.set(R.back + br, 0, 0, 'YXZ');
    B.chest.quaternion.setFromEuler(e);
    fk('chest');
    head(dt, o, -(R.lean + R.back * 2) * 0.9, 0);
    for (const [i, S] of ['L', 'R'].entries()) {
      const s = i ? -1 : 1;
      root.copy(B['arm' + S].position).applyQuaternion(B.chest.userData.q).add(B.chest.userData.p);
      hv.set(s * R.hand[0], H.position.y + R.hand[1], R.hand[2]);
      pole.set(s * 0.55, o.rest === 'lawn' ? -0.1 : -1, -0.6);
      reach(root, hv, ARM.up, ARM.fore, pole, d1, d2);
      arm(S, s, d1, d2, p2.copy(pole).negate().clone(), null);
      e.set(R.hr[0], 0, -s * 0.1);
      B['hand' + S].quaternion.setFromEuler(e);
      curl(S, o.rest === 'lawn' ? 0 : 0.2);
    }
    if (o.act?.seated) o.act.body(rig, dt);
    gesture(dt, o);
  };

  // Ankle position in the person's space, rolling over the ball or the heel
  const ankle = (f, o, cs, sn) => {
    const c = Math.cos(f.pitch),
      s = Math.sin(f.pitch),
      z = f.pitch > 0 ? 0.108 - 0.108 * c + 0.09 * s : -0.06 + 0.06 * c + 0.09 * s,
      y = f.pitch > 0 ? 0.108 * s + 0.09 * c : -0.06 * s + 0.09 * c,
      x = (f.x - o.x) / size + Math.sin(f.yaw) * z,
      w = (f.z - o.z) / size + Math.cos(f.yaw) * z;
    return goal.set(x * cs - w * sn, (f.y - o.y) / size + y, x * sn + w * cs);
  };
  const legs = (o, cs, sn) => {
    for (const f of [L, R]) {
      const S = f.s > 0 ? 'L' : 'R',
        t = ankle(f, o, cs, sn),
        yaw = wrap(f.yaw - o.heading);
      root.copy(B['leg' + S].position).applyQuaternion(B.hips.userData.q).add(B.hips.userData.p);
      pole.set(Math.sin(yaw * 0.6) + f.s * 0.05, 0.12, Math.cos(yaw * 0.6));
      reach(root, t, LEG.up, LEG.fore, pole, d1, d2);
      setFrom('leg' + S, aim(tq, DOWN, FORWARD, d1, pole));
      // the front of the shin faces down when the heel comes up behind, so it needs the thigh to tell which side that is
      p2.copy(pole).normalize().addScaledVector(d1, 0.8);
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, p2));
      e.set(f.pitch, yaw, 0, 'YXZ');
      setFrom('foot' + S, tq.setFromEuler(e));
      e.set(f.on ? -Math.max(0, f.pitch) : -0.25 * Math.max(0, f.pitch), 0, 0);
      B['toe' + S].quaternion.setFromEuler(e);
    }
  };
  const restDir = { L: V(...ARM.dir), R: V(-ARM.dir[0], ARM.dir[1], 0) };
  const arm = (S, s, up, fore, pl, frame) => {
    aim(tq, restDir[S], FORWARD, up, pl);
    if (frame) tq.premultiply(frame);
    setFrom('arm' + S, tq);
    // the bend side of the forearm turns with it
    p2.copy(pl).addScaledVector(up, -0.8);
    aim(tq, restDir[S], FORWARD, fore, p2);
    if (frame) tq.premultiply(frame);
    setFrom('fore' + S, tq);
  };
  const head = (dt, o, pitch, yaw) => {
    const far = wrap((o.lookYaw ?? o.heading) - o.heading),
      y = Math.abs(far) > 2.3 ? 0 : clamp(far, -1.15, 1.15),
      k = 1 - Math.exp(-dt * 6);
    st.hd += (y - st.hd) * k;
    st.hp += (clamp(o.lookPitch || 0, -0.6, 0.6) - st.hp) * k;
    e.set(pitch * 0.5 - st.hp * 0.3, (st.hd + yaw) * 0.35, 0, 'YXZ');
    B.neck.quaternion.setFromEuler(e);
    e.set(pitch * 0.5 - st.hp * 0.55, (st.hd + yaw) * 0.5, -st.hd * 0.04, 'YXZ');
    B.head.quaternion.setFromEuler(e);
    st.blink -= dt;
    if (st.blink < -0.16) st.blink = 1.8 + Math.random() * 4;
    e.set(st.blink < 0 ? 0.8 * Math.sin((Math.PI * -st.blink) / 0.16) : 0, 0, 0);
    B.lids.quaternion.setFromEuler(e);
  };

  const rig = { B, fk, setFrom, reach, aim, arm, curl, feet: [L, R], group };

  // Sitting at a wheel. o.sit: { feet: [L, R], hands: [L, R], hip, lean } in the person's space
  const drive = (dt, o) => {
    const s = o.sit,
      H = B.hips;
    st.ready = false;
    e.set(-0.2, 0, s.lean * 0.5, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.copy(s.hip).divideScalar(size);
    fk('hips');
    for (const [i, S] of ['L', 'R'].entries()) {
      root.copy(B['leg' + S].position).applyQuaternion(H.userData.q).add(H.userData.p);
      pole.set(i ? -0.12 : 0.12, 0.8, 0.6);
      reach(root, p2.copy(s.feet[i]).divideScalar(size), LEG.up, LEG.fore, pole, d1, d2);
      setFrom('leg' + S, aim(tq, DOWN, FORWARD, d1, pole));
      p2.set(0, 0.3, 1);
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, p2));
      e.set(-0.35, i ? -0.08 : 0.1, 0, 'YXZ');
      setFrom('foot' + S, tq.setFromEuler(e));
      B['toe' + S].quaternion.identity();
    }
    e.set(0.07, 0, s.lean * 0.4, 'YXZ');
    B.spine.quaternion.setFromEuler(e);
    fk('spine');
    e.set(0.12 + Math.sin(st.t * 1.6) * 0.008, 0, s.lean * 0.3, 'YXZ');
    B.chest.quaternion.setFromEuler(e);
    fk('chest');
    head(dt, o, 0.02, 0);
    for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1;
      root.copy(B['arm' + S].position).applyQuaternion(B.chest.userData.q).add(B.chest.userData.p);
      pole.set(sd * 0.55, -1, -0.1);
      reach(root, p2.copy(s.hands[i]).divideScalar(size), ARM.up, ARM.fore, pole, d1, d2);
      // elbows point down and out, so the inner side of the arm faces up
      p2.copy(pole).negate();
      arm(S, sd, d1, d2, p2, null);
      e.set(-0.35, 0, -sd * 0.15);
      B['hand' + S].quaternion.setFromEuler(e);
      curl(S, 0.8);
    }
  };

  // Standing on a scooter. o.sit: { ride, deck, feet, yaw, hands, lean, tilt, down } in the person's space, see scooter.js
  const thumb = V();
  const stand = (dt, o) => {
    const s = o.sit,
      H = B.hips,
      hum = Math.sin(st.t * 1.6) * 0.003;
    st.ready = false;
    e.set(0.1 + s.tilt * 0.8, -0.2 * (1 - s.down), -s.lean * 0.25, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.set(-0.03 * s.down, s.deck / size + 0.905 - 0.05 * s.down + hum, -0.075 - s.tilt * 0.3);
    fk('hips');
    for (const [i, S] of ['L', 'R'].entries()) {
      const y = s.yaw[i];
      root.copy(B['leg' + S].position).applyQuaternion(H.userData.q).add(H.userData.p);
      // the ankle is a hand's breadth above the sole
      p2.copy(s.feet[i]).divideScalar(size);
      p2.y += 0.09;
      pole.set(Math.sin(y * 0.7) + (i ? -0.04 : 0.06), 0.1, Math.cos(y * 0.7));
      reach(root, p2, LEG.up, LEG.fore, pole, d1, d2);
      setFrom('leg' + S, aim(tq, DOWN, FORWARD, d1, pole));
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, pole));
      e.set(0, y, 0, 'YXZ');
      setFrom('foot' + S, tq.setFromEuler(e));
      B['toe' + S].quaternion.identity();
    }
    e.set(0.03 + s.tilt, 0.1 * (1 - s.down), -s.lean * 0.15, 'YXZ');
    B.spine.quaternion.setFromEuler(e);
    fk('spine');
    e.set(0.03 + hum, 0.1 * (1 - s.down), -s.lean * 0.1, 'YXZ');
    B.chest.quaternion.setFromEuler(e);
    fk('chest');
    head(dt, o, -0.12 - s.tilt, 0);
    for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1;
      root.copy(B['arm' + S].position).applyQuaternion(B.chest.userData.q).add(B.chest.userData.p);
      pole.set(sd * 0.75, -1, -0.35);
      p2.copy(s.hands[i]).divideScalar(size);
      p2.x += sd * 0.004;
      p2.y += 0.04;
      p2.z -= 0.075;
      reach(root, p2, ARM.up, ARM.fore, pole, d1, d2);
      p2.copy(pole).negate();
      arm(S, sd, d1, d2, p2, null);
      // palms down on the grips, fingers over the front
      setFrom('hand' + S, aim(tq, restDir[S], FORWARD, d1.set(0, -0.18, 1), thumb.set(-sd, 0, 0)));
      curl(S, 0.85);
    }
  };

  // On a bike. o.sit: { bike, feet (ankles), pitch, hands, hip, lean, down }, see bike.js
  const cycle = (dt, o) => {
    const s = o.sit,
      H = B.hips,
      up = 1 - s.down;
    st.ready = false;
    e.set(0.14 * up, 0, -s.lean * 0.2, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.copy(s.hip).divideScalar(size);
    fk('hips');
    for (const [i, S] of ['L', 'R'].entries()) {
      root.copy(B['leg' + S].position).applyQuaternion(H.userData.q).add(H.userData.p);
      pole.set(i ? -0.06 : 0.06, 0.25, 1);
      reach(root, p2.copy(s.feet[i]).divideScalar(size), LEG.up, LEG.fore, pole, d1, d2);
      setFrom('leg' + S, aim(tq, DOWN, FORWARD, d1, pole));
      p2.copy(pole).normalize().addScaledVector(d1, 0.8);
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, p2));
      e.set(s.pitch[i], i ? -0.05 : 0.05, 0, 'YXZ');
      setFrom('foot' + S, tq.setFromEuler(e));
      B['toe' + S].quaternion.identity();
    }
    e.set(0.16 * up + 0.04, 0, -s.lean * 0.15, 'YXZ');
    B.spine.quaternion.setFromEuler(e);
    fk('spine');
    e.set(0.12 * up + 0.05 + Math.sin(st.t * 1.6) * 0.004, 0, -s.lean * 0.1, 'YXZ');
    B.chest.quaternion.setFromEuler(e);
    fk('chest');
    head(dt, o, -0.3 * up - 0.08, 0);
    for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1;
      root.copy(B['arm' + S].position).applyQuaternion(B.chest.userData.q).add(B.chest.userData.p);
      pole.set(sd * 0.7, -1, -0.3);
      p2.copy(s.hands[i]).divideScalar(size);
      p2.y += 0.03;
      p2.z -= 0.075;
      reach(root, p2, ARM.up, ARM.fore, pole, d1, d2);
      p2.copy(pole).negate();
      arm(S, sd, d1, d2, p2, null);
      setFrom('hand' + S, aim(tq, restDir[S], FORWARD, d1.set(sd * 0.1, -0.25, 1), thumb.set(-sd, 0, 0)));
      curl(S, 0.85);
    }
  };

  const update = (dt, o) => {
    st.t += dt;
    const mode = o.sit ? (o.sit.bike ? 'bike' : o.sit.ride ? 'ride' : 'sit') : o.rest || 'walk';
    if (was && was !== mode) {
      bones.forEach((b, i) => snap[i].copy(b.quaternion));
      snapHip.copy(B.hips.position);
      blend = 0;
      pace = o.rest || (was && was !== 'sit' && was !== 'ride' && was !== 'bike' && mode === 'walk') ? 0.75 : 0.38;
    }
    was = mode;
    o.sit ? (o.sit.bike ? cycle : o.sit.ride ? stand : drive)(dt, o) : o.rest ? repose(dt, o) : walk(dt, o);
    if (blend < 1) {
      blend = Math.min(1, blend + dt / pace);
      const k = smooth(0, 1, blend);
      bones.forEach((b, i) => b.quaternion.slerpQuaternions(snap[i], tq2.copy(b.quaternion), k));
      B.hips.position.lerpVectors(snapHip, p2.copy(B.hips.position), k);
    }
  };
  return { group, bones: B, list: bones, feet: [L, R], state: st, update, setBody, still: () => (st.ready = false), get size() { return size; } };
}

// The player's person: a rig with one skinned mesh on it. The mesh is modelled in the background; `ready` tells when it is there.
export function createAvatar(look, fine = true) {
  const rig = createRig(look),
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.6 }),
    empty = new THREE.BufferGeometry(),
    mesh = new THREE.SkinnedMesh(empty, mat),
    bones = NAMES.map((n) => rig.bones[n]);
  mat.onBeforeCompile = cloth;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  rig.group.add(mesh);
  const fit = (l) => {
    const R = rig.setBody(l);
    NAMES.forEach((n, i) => mesh.skeleton.boneInverses[i].makeTranslation(-R[n][1][0], -R[n][1][1], -R[n][1][2]));
  };
  let cur = { ...look },
    made = '',
    asked = '';
  const setLook = async (l) => {
    const key = partsOf(l).join();
    cur = { ...l };
    asked = key;
    if (key !== made) {
      const g = await personGeometry(l, fine);
      if (asked !== key) return g.dispose(); // a later choice is on its way
      mesh.geometry.dispose();
      mesh.geometry = g;
      made = key;
      fit(cur);
      mesh.visible = true;
    }
    paint(mesh.geometry, cur);
  };
  // First person: the body is not drawn but still casts its shadow.
  const show = (on) => {
    if (mat.colorWrite === on) return;
    mat.colorWrite = mat.depthWrite = on;
  };
  return { ...rig, mesh, setLook, show, ready: setLook(look), get look() { return cur; }, get size() { return rig.size; } };
}

// Skin, hair, cloth and eyes each shine in their own way, and cloth has a faint weave close up.
export function cloth(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float rough; varying float vRough; varying vec3 vRest;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vRough=rough;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vRough; varying vec3 vRest;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRough;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
{float far=1.-smoothstep(.0002,.0008,length(fwidth(vRest)));
if(far>0.){float w=sin(vRest.y*2100.)*sin((vRest.x+vRest.z)*1900.);
diffuseColor.rgb*=1.+w*.1*far*smoothstep(.72,.8,vRough);}}`,
    );
}
