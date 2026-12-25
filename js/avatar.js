// Moves the person: planted feet, legs and arms solved from where feet and hands must be.
import * as THREE from 'three';
import { personGeometry, paint, REST, NAMES, ARM, LEG } from './person.js';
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
  [1.4, 0.95, 0.59],
  [2.8, 1.36, 0.44],
  [3.8, 1.5, 0.37],
  [5.2, 1.62, 0.3],
  [8.5, 2.0, 0.22],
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

export function createAvatar(look, fine = true) {
  const group = new THREE.Group(),
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.6 }),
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
  mat.onBeforeCompile = cloth;
  let mesh = new THREE.SkinnedMesh(personGeometry(look, fine), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.add(B.hips);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  group.add(mesh);
  let cur = { ...look };
  const setLook = (l) => {
    if (l.hair !== cur.hair) {
      const g = mesh.geometry;
      mesh.geometry = personGeometry(l, fine);
      g.dispose();
    } else paint(mesh.geometry, l);
    cur = { ...l };
  };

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

  const foot = (s) => ({ s, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: true, t: 1, fx: 0, fy: 0, fz: 0, fyaw: 0, fp: 0, tx: 0, ty: 0, tz: 0, ph: s > 0 ? 0 : 0.5 });
  const L = foot(1),
    R = foot(-1);
  const st = { phase: 0, moving: false, ready: false, run: 0, amp: 0, lean: 0, roll: 0, hy: 0, hd: 0, hp: 0, t: 0, lastH: 0, om: 0, blink: 2, drop: 0, vf: 0 };
  let blend = 1,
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
      a = f.s * (0.098 + (o.act?.wide || 0)),
      b = f.s * 0.018;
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
    st.run = st.amp = st.lean = st.roll = st.om = 0;
  };
  const lift = (f) => {
    f.on = false;
    f.fx = f.x;
    f.fy = f.y;
    f.fz = f.z;
    f.fyaw = f.yaw;
    f.fp = f.pitch;
    f.t = 0;
  };

  // o: { x, y, z, heading, vx, vz, floor(x, z, y), lookYaw, lookPitch, sit }
  const walk = (dt, o) => {
    const sp = Math.hypot(o.vx, o.vz);
    group.position.set(o.x, o.y, o.z);
    group.rotation.set(0, o.heading, 0);
    if (!st.ready || Math.hypot(L.x - o.x, L.z - o.z) > 1.7 || Math.abs(L.y - o.y) > 1.3) reset(o);
    const cs = Math.cos(o.heading),
      sn = Math.sin(o.heading),
      turn = clamp(wrap(o.heading - st.lastH) / Math.max(dt, 1e-3), -6, 6);
    st.lastH = o.heading;
    st.om += (turn - st.om) * (1 - Math.exp(-dt * 14));
    const freq = table(GAIT, sp, 1),
      duty = table(GAIT, sp, 2),
      k6 = 1 - Math.exp(-dt * 7);
    st.run += (smooth(2.2, 4.4, sp) - st.run) * k6;
    st.amp += (smooth(0.1, 1.5, sp) - st.amp) * k6;
    const vf = o.vx * sn + o.vz * cs, // speed toward the front
      acc = clamp((vf - st.vf) / Math.max(dt, 1e-3), -14, 14);
    st.vf = vf;
    st.lean += (0.02 + sp * 0.026 * (vf < 0 ? -0.4 : 1) + acc * 0.007 - st.lean) * k6;
    st.roll += (clamp(turn * sp * 0.014, -0.2, 0.2) - st.roll) * k6;

    const go = sp > 0.3;
    if (go && !st.moving) {
      // set off with the foot that is further back
      const back = (f) => (f.x - o.x) * o.vx + (f.z - o.z) * o.vz,
        f = back(L) < back(R) ? L : R;
      st.phase = duty + 0.001 - f.ph + (f.on ? 0 : 0.1);
    }
    st.moving = go;
    if (go) st.phase = (st.phase + dt * freq) % 1;
    for (const f of [L, R]) {
      if (go) {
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
            strike = mix(-0.32, -0.02, st.run) * st.amp * smooth(0.22, 0, u),
            off = mix(0.75, 1.0, st.run) * st.amp * smooth(0.5, 1, u);
          f.pitch = strike + off;
        } else {
          if (f.on) lift(f);
          const u = (p - duty) / air,
            left = (1 - p) / freq,
            m = left + hold * mix(0.45, 0.4, st.run),
            w = f.s * mix(0.085, 0.045, st.run);
          // aim for where the body will be, along the curve it is walking
          const bend = clamp(st.om * m, -1, 1),
            cb = Math.cos(bend / 2),
            sb = Math.sin(bend / 2),
            h1 = o.heading + bend;
          f.tx = o.x + (o.vx * cb + o.vz * sb) * m + w * Math.cos(h1);
          f.tz = o.z + (o.vz * cb - o.vx * sb) * m - w * Math.sin(h1);
          f.ty = o.floor(f.tx, f.tz, o.y);
          const v = u * u * (3 - 2 * u) * 0.75 + u * 0.25,
            up = mix(0.055, 0.2, st.run) * st.amp + Math.abs(f.ty - f.fy) * 0.45;
          f.x = mix(f.fx, f.tx, v);
          f.z = mix(f.fz, f.tz, v);
          f.y = mix(f.fy, f.ty, f.ty > f.fy ? smooth(0, 0.65, u) : smooth(0.3, 1, u)) + up * Math.sin(Math.PI * Math.min(1, u * 1.12 + 0.02)) * (1 - 0.25 * u);
          f.yaw = f.fyaw + wrap(o.heading + f.s * 0.07 - f.fyaw) * smooth(0, 0.8, u);
          f.pitch = mix(f.fp + mix(0.1, 0.5, st.run) * Math.sin(Math.PI * Math.min(1, u * 1.8)), mix(-0.32, -0.02, st.run) * st.amp, smooth(0.15, 0.95, u));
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
          if (other.on && (far > 0.06 || tw > 0.42)) lift(f);
        }
        if (!f.on) {
          f.t = Math.min(1, f.t + dt / (0.26 / (1 + Math.abs(turn) * 0.25)));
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
    const own = mix(0.06, 0.035, st.run);
    for (const f of [L, R]) {
      const out = f.s * ((f.x - o.x) * cs - (f.z - o.z) * sn);
      if (out < own) {
        f.x += f.s * (own - out) * cs;
        f.z -= f.s * (own - out) * sn;
      }
      f.yaw = o.heading + clamp(wrap(f.yaw - o.heading), -0.7, 0.7);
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
      sway = Math.cos(ph - mid) * mix(0.022, 0.01, run) * a + Math.sin(st.t * 0.5) * 0.012 * idle;
    let hy = 0.95 - 0.002 - 0.034 * run + bobW + bobR + Math.sin(st.t * 1.6) * 0.0015;
    const H = B.hips;
    e.set(st.lean * 0.45, -swing * mix(0.1, 0.2, run) * a, Math.cos(ph - mid) * -0.045 * a + st.roll + Math.sin(st.t * 0.5) * 0.018 * idle, 'YXZ');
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
    st.drop += (clamp(low, 0, 0.24) - st.drop) * (1 - Math.exp(-dt * (low > st.drop ? 30 : 9)));
    H.position.y -= st.drop;
    fk('hips');
    legs(o, cs, sn);

    // Spine and head
    const tw = swing * mix(0.09, 0.2, run) * a;
    e.set(st.lean * 0.3 + st.drop * 0.5, tw, -st.roll * 0.3 - Math.sin(st.t * 0.5) * 0.012 * idle, 'YXZ');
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
      const w = -swing * s,
        sw = w * mix(0.42, 0.78, run) * a + mix(0.02, -0.18, run) - st.lean * 0.4 + Math.sin(st.t * 0.9 + s) * 0.012 * idle,
        out = mix(0.13, 0.17, run),
        bend = mix(0.2 + (0.16 + 0.16 * w) * a, 1.55 + 0.25 * w, run),
        ca = Math.cos(sw),
        sa = Math.sin(sw);
      d1.set(s * Math.sin(out), -Math.cos(out) * ca, Math.cos(out) * sa);
      pole.set(-s * mix(0.16, 0.38, run), sa, ca).addScaledVector(d1, -pole.dot(d1)).normalize();
      arm(S, s, d1, d2.copy(d1).multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend)), pole, B.chest.userData.q);
      e.set(-0.05, 0, -s * 0.06);
      B['hand' + S].quaternion.setFromEuler(e);
    }
    o.act?.body?.(rig, dt);
  };

  // Ankle position in the person's space, rolling over the ball or the heel
  const ankle = (f, o, cs, sn) => {
    const c = Math.cos(f.pitch),
      s = Math.sin(f.pitch),
      z = f.pitch > 0 ? 0.108 - 0.108 * c + 0.09 * s : -0.06 + 0.06 * c + 0.09 * s,
      y = f.pitch > 0 ? 0.108 * s + 0.09 * c : -0.06 * s + 0.09 * c,
      x = f.x - o.x + Math.sin(f.yaw) * z,
      w = f.z - o.z + Math.cos(f.yaw) * z;
    return goal.set(x * cs - w * sn, f.y - o.y + y, x * sn + w * cs);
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
      setFrom('shin' + S, aim(tq, DOWN, FORWARD, d2, pole));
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
    e.set(st.blink < 0 ? 1.25 * Math.sin((Math.PI * -st.blink) / 0.16) : 0, 0, 0);
    B.lids.quaternion.setFromEuler(e);
  };

  const rig = { B, fk, setFrom, reach, aim, arm, feet: [L, R], group };

  // Sitting at a wheel. o.sit: { feet: [L, R], hands: [L, R], hip, lean } in the person's space
  const drive = (dt, o) => {
    const s = o.sit,
      H = B.hips;
    st.ready = false;
    e.set(-0.2, 0, s.lean * 0.5, 'YXZ');
    H.quaternion.setFromEuler(e);
    H.position.copy(s.hip);
    fk('hips');
    for (const [i, S] of ['L', 'R'].entries()) {
      root.copy(B['leg' + S].position).applyQuaternion(H.userData.q).add(H.userData.p);
      pole.set(i ? -0.12 : 0.12, 0.8, 0.6);
      reach(root, s.feet[i], LEG.up, LEG.fore, pole, d1, d2);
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
      reach(root, s.hands[i], ARM.up, ARM.fore, pole, d1, d2);
      // elbows point down and out, so the inner side of the arm faces up
      p2.copy(pole).negate();
      arm(S, sd, d1, d2, p2, null);
      e.set(-0.35, 0, -sd * 0.15);
      B['hand' + S].quaternion.setFromEuler(e);
    }
  };

  const update = (dt, o) => {
    st.t += dt;
    const mode = o.sit ? 'sit' : 'walk';
    if (was && was !== mode) {
      bones.forEach((b, i) => snap[i].copy(b.quaternion));
      snapHip.copy(B.hips.position);
      blend = 0;
    }
    was = mode;
    o.sit ? drive(dt, o) : walk(dt, o);
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 0.38);
      const k = smooth(0, 1, blend);
      bones.forEach((b, i) => b.quaternion.slerpQuaternions(snap[i], tq2.copy(b.quaternion), k));
      B.hips.position.lerpVectors(snapHip, p2.copy(B.hips.position), k);
    }
  };
  // First person: the body is not drawn but still casts its shadow.
  const show = (on) => {
    if (mat.colorWrite === on) return;
    mat.colorWrite = mat.depthWrite = on;
  };
  return { group, mesh, update, setLook, show, bones: B, feet: [L, R], state: st, get look() { return cur; }, still: () => (st.ready = false) };
}

// A faint weave so that cloth does not look like plastic; strength is zero on skin and eyes.
function cloth(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
{float far=1.-smoothstep(.0006,.0025,fwidth(vRest.y));
float arm=step(.2,abs(vRest.x));
float body=step(vRest.y,1.44)*(1.-step(.525,(abs(vRest.x)-.17)*.4386-(vRest.y-1.392)*.8987)*arm)*step(.06,vRest.y);
float w=sin(vRest.y*2600.)*sin((vRest.x+vRest.z)*2300.);
diffuseColor.rgb*=1.+w*.16*far*body;}`,
    );
}
