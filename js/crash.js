// What a crash does to a golf cart: dents where it was hit, broken lamps, a cracked windscreen, bits flying off and smoke.
import * as THREE from 'three';
import { sound } from './sound.js';

const noise = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
// Blends random values on a 9 cm grid, so neighbouring points move together
const crumple = (x, y, z) => {
  const q = [x, y, z].map((v) => v / 0.09),
    i = q.map(Math.floor),
    f = q.map((v, k) => v - i[k]);
  let t = 0;
  for (let a = 0; a < 8; a++) {
    const o = [a & 1, (a >> 1) & 1, a >> 2];
    t += noise(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((w, b, k) => w * (b ? f[k] : 1 - f[k]), 1);
  }
  return t;
};

// Splits long edges so that flat panels have points to bend at. An edge is judged by its length alone, so neighbours stay joined.
function refine(geo, max) {
  let T = ['position', 'normal', 'color'].map((k) => Array.from(geo.attributes[k].array));
  for (let pass = 0; pass < 5; pass++) {
    const out = [[], [], []],
      n = T[0].length / 3;
    let cut = 0;
    const get = (i) => T.map((A) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]),
      mid = (a, b) => a.map((A, k) => A.map((v, j) => (v + b[k][j]) / 2)),
      far = (a, b) => Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1], a[0][2] - b[0][2]) > max,
      put = (...vs) => vs.forEach((v) => v.forEach((A, k) => out[k].push(...A)));
    for (let i = 0; i < n; i += 3) {
      let v = [get(i), get(i + 1), get(i + 2)],
        e = [far(v[0], v[1]), far(v[1], v[2]), far(v[2], v[0])];
      const c = e.filter(Boolean).length;
      if (!c) {
        put(...v);
        continue;
      }
      cut++;
      // turn the triangle until the split edges come first
      while (c < 3 && !(e[0] && (c === 1 || e[1]))) {
        v = [v[1], v[2], v[0]];
        e = [e[1], e[2], e[0]];
      }
      const [A, B, C] = v,
        p = mid(A, B);
      if (c === 1) put(A, p, C, p, B, C);
      else {
        const q = mid(B, C);
        if (c === 2) put(p, B, q, A, p, q, A, q, C);
        else {
          const r = mid(C, A);
          put(A, p, r, p, B, q, r, q, C, p, q, r);
        }
      }
    }
    T = out;
    if (!cut) break;
  }
  const g = new THREE.BufferGeometry();
  ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(T[i], 3)));
  return g;
}

// Pushes the surface in around a hit. at and dir are [x, z] in the cart's own space; dir points into the cart.
function dent(geo, at, dir, deep, wide) {
  const P = geo.attributes.position,
    N = geo.attributes.normal,
    C = geo.attributes.color,
    p = P.array,
    n = N.array,
    rest = (geo.userData.rest ??= p.slice()),
    moved = new Uint8Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const a = i * 3,
      x = rest[a],
      y = rest[a + 1],
      z = rest[a + 2],
      d = Math.hypot(p[a] - at[0], p[a + 2] - at[1]);
    if (d > wide) continue;
    const f = (1 - (d / wide) ** 2) ** 2 * (y > 1.15 ? 0.4 : 1),
      r = crumple(x, y, z),
      k = deep * f * (0.45 + 1.1 * r);
    p[a] += dir[0] * k + (noise(Math.round(x * 11), Math.round(y * 11), 3) - 0.5) * deep * f * 0.35;
    p[a + 1] += (r - 0.6) * deep * f * 0.55;
    p[a + 2] += dir[1] * k;
    // never further than this from where it started, so the cabin stays open
    const ox = p[a] - x,
      oy = p[a + 1] - y,
      oz = p[a + 2] - z,
      l = Math.hypot(ox, oy, oz),
      most = 0.3;
    if (l > most) {
      p[a] = x + (ox * most) / l;
      p[a + 1] = y + (oy * most) / l;
      p[a + 2] = z + (oz * most) / l;
    }
    if (k > 0.012) moved[i] = 1;
    // paint scrapes off in the deepest places
    if (f * deep > 0.05 && r > 0.6) for (let j = 0; j < 3; j++) C.array[a + j] = C.array[a + j] * 0.6 + 0.4 * [0.16, 0.15, 0.14][j];
  }
  const A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    D = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    if (!moved[i] && !moved[i + 1] && !moved[i + 2]) continue;
    A.fromBufferAttribute(P, i);
    B.fromBufferAttribute(P, i + 1).sub(A);
    D.fromBufferAttribute(P, i + 2).sub(A);
    B.cross(D);
    if (B.lengthSq() < 1e-14) continue;
    B.normalize();
    for (let j = 0; j < 3; j++) n.set([B.x, B.y, B.z], (i + j) * 3);
  }
  P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
}

const picture = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
export const pane = (broken) =>
  picture(512, 512, (x) => {
    x.fillStyle = 'rgba(207,224,228,.16)';
    x.fillRect(0, 0, 512, 512);
    if (!broken) return;
    const cx = 215,
      cy = 300,
      R = (i) => noise(i, 5, 9);
    x.strokeStyle = 'rgba(245,250,252,.9)';
    const ray = [];
    for (let i = 0; i < 17; i++) {
      let a = (i / 17) * 6.28 + R(i) * 0.25,
        l = 0;
      const pts = [[cx, cy]],
        end = 130 + R(i + 40) * 330;
      while (l < end) {
        l += 26 + R(l + i) * 26;
        a += (R(l * 3 + i) - 0.5) * 0.22;
        pts.push([cx + Math.cos(a) * l, cy + Math.sin(a) * l]);
      }
      ray.push(pts);
      x.lineWidth = 1 + R(i + 9) * 1.6;
      x.beginPath();
      pts.forEach((p) => x.lineTo(...p));
      x.stroke();
    }
    x.lineWidth = 1.1;
    for (let k = 1; k < 6; k++)
      for (let i = 0; i < 17; i++) {
        const a = ray[i][k],
          b = ray[(i + 1) % 17][k];
        if (!a || !b || R(i * 7 + k) < 0.25) continue;
        x.beginPath();
        x.moveTo(...a);
        x.lineTo(...b);
        x.stroke();
      }
    x.fillStyle = 'rgba(250,252,253,.75)';
    x.beginPath();
    x.arc(cx, cy, 15, 0, 7);
    x.fill();
  });

export function createCrashes({ scene, G, collide, calm }) {
  // Prepared once while loading, so the first crash does not stall
  const fine = [refine(G.paint, 0.13), refine(G.trim, 0.16)];
  // Pieces that fly off
  const MAX = 48,
    bits = [],
    chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.05), new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }), MAX),
    M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    pos = new THREE.Vector3(),
    size = new THREE.Vector3(),
    K = new THREE.Color();
  chips.frustumCulled = false;
  chips.castShadow = true;
  for (let i = 0; i < MAX; i++) {
    chips.setMatrixAt(i, M.makeScale(0, 0, 0));
    chips.setColorAt(i, K.set('#c08a22'));
  }
  scene.add(chips);
  let next = 0;
  const fling = (x, y, z, nx, nz, n, hard, colors) => {
    for (let i = 0; i < n; i++) {
      const id = next++ % MAX,
        a = Math.random() * 6.28,
        r = Math.random() * hard * 0.22;
      bits[id] = { x, y: y + Math.random() * 0.3, z, vx: nx * hard * 0.3 + Math.cos(a) * r, vy: 1 + Math.random() * hard * 0.35, vz: nz * hard * 0.3 + Math.sin(a) * r, a, b: a * 3, w: 6 + Math.random() * 12, s: 0.35 + Math.random(), t: 0 };
      chips.setColorAt(id, K.set(colors[i % colors.length]));
    }
    chips.instanceColor.needsUpdate = true;
  };
  // Smoke from a badly damaged motor
  const soft = picture(64, 64, (x) => {
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0, 'rgba(255,255,255,.75)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    }),
    puffs = Array.from({ length: 22 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: '#5c5a57', transparent: true, opacity: 0, depthWrite: false }));
      s.scale.setScalar(0.001);
      s.userData.t = 9;
      scene.add(s);
      return s;
    });
  let puff = 0,
    wait = 0;

  // c: the cart; at, n: where it was hit and which way that pushes it (world); hard: closing speed in m/s
  const hit = (c, at, n, hard) => {
    const s = Math.sin(c.heading),
      o = Math.cos(c.heading),
      own = (x, z) => [o * x - s * z, s * x + o * z],
      p = own(at[0] - c.x, at[1] - c.z),
      d = own(...n),
      was = c.health;
    c.health = Math.max(0, was - Math.max(0, hard - 1.2) ** 1.5 * 0.019);
    if (!c.dented) {
      c.dented = fine.map((g) => g.clone());
      c.paint.geometry = c.dented[0];
      c.trim.geometry = c.dented[1];
    }
    const deep = Math.min(0.24, 0.022 * (hard - 0.6)),
      wide = 0.42 + Math.min(0.4, hard * 0.05);
    for (const g of c.dented) dent(g, p, d, deep, wide);
    // lamps near the hit break
    for (const side of [0, 1])
      for (const [k, z, need] of [
        ['lens', 1.18, 2.6],
        ['tail', -1.24, 2.2],
      ]) {
        const x = side ? 0.42 : -0.42;
        if (hard < need || c.broken[k + side] || Math.hypot(p[0] - x, p[1] - z) > 0.62) continue;
        c.broken[k + side] = 1;
        sound.play('glass', { at: [at[0], c.y, at[1]] });
        const g = c[k].geometry.clone(),
          a = g.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) if (a[i] > 0 === !!side) a.set([x, 0.6, Math.sign(z) * 0.9], i);
        if (c[k].geometry !== G[k]) c[k].geometry.dispose();
        c[k].geometry = g;
        fling(at[0], c.y + 0.6, at[1], n[0], n[1], 5, hard, k === 'lens' ? ['#f4f1e6', '#cfd8da'] : ['#9d1d18']);
      }
    if (!c.cracked && ((p[1] > 0.7 && hard > 4.2) || c.health < 0.35)) c.cracked = true;
    // the nearest wheel is knocked out of line
    if (hard > 3) {
      let w = 0,
        m = 9;
      c.wheels.forEach((h, i) => {
        const l = Math.hypot(h.position.x - p[0], h.position.z - p[1]);
        if (l < m) (m = l), (w = i);
      });
      if (m < 0.85) c.bent[w] = THREE.MathUtils.clamp(c.bent[w] + (Math.random() < 0.5 ? -1 : 1) * hard * 0.014, -0.17, 0.17);
    }
    if (hard > 2) fling(at[0], c.y + 0.45, at[1], n[0], n[1], Math.min(16, Math.round(hard * 1.8)), hard, ['#c08a22', '#19191b', '#a3771f']);
    if (!calm) c.shake = Math.max(c.shake || 0, Math.min(1, hard / 8));
  };
  const fix = (c) => {
    c.health = 1;
    c.dented?.forEach((g) => g.dispose());
    c.dented = null;
    c.paint.geometry = G.paint;
    c.trim.geometry = G.trim;
    for (const k of ['lens', 'tail'])
      if (c[k].geometry !== G[k]) {
        c[k].geometry.dispose();
        c[k].geometry = G[k];
      }
    c.broken = {};
    c.cracked = false;
    c.bent = [0, 0, 0, 0];
  };

  const update = (dt, carts, near) => {
    let live = false;
    for (let i = 0; i < MAX; i++) {
      const b = bits[i];
      if (!b) continue;
      live = true;
      b.t += dt;
      const floor = collide.standing(b.x, b.z, b.y).y + 0.02;
      if (b.y > floor || b.vy > 0) {
        b.vy -= 9.8 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.a += b.w * dt;
        b.b += b.w * 0.7 * dt;
        if (b.y < floor) {
          b.y = floor;
          b.vy = b.vy < -1.4 ? -b.vy * 0.32 : 0;
          b.vx *= 0.5;
          b.vz *= 0.5;
        }
      }
      const f = b.s * Math.max(0, Math.min(1, 14 - b.t));
      chips.setMatrixAt(i, M.compose(pos.set(b.x, b.y, b.z), q.setFromEuler(e.set(b.a, b.b, 0)), size.set(f, f * 0.5, f)));
      if (b.t > 14) bits[i] = null;
    }
    if (live) chips.instanceMatrix.needsUpdate = true;
    wait -= dt;
    if (wait <= 0) {
      wait = 0.13;
      for (const c of carts) {
        if (c.health >= 0.4 || Math.hypot(c.x - near.x, c.z - near.z) > 60) continue;
        const s = puffs[puff++ % puffs.length],
          k = c.health > 0 ? 0.4 : 0.75;
        s.position.set((Math.random() - 0.5) * 0.4, 0.8, 1.0).applyMatrix4(c.group.matrixWorld);
        Object.assign(s.userData, { t: 0, k, vx: (Math.random() - 0.5) * 0.3 + 0.25, vz: (Math.random() - 0.5) * 0.3 });
        s.material.color.set(c.health > 0 ? '#8b8986' : '#3f3d3b');
      }
    }
    for (const s of puffs) {
      const u = s.userData;
      if (u.t > 3) continue;
      u.t += dt;
      const f = Math.min(1, u.t / 2.6);
      s.position.x += u.vx * dt;
      s.position.y += (1.1 - f * 0.5) * dt;
      s.position.z += u.vz * dt;
      s.scale.setScalar(0.22 + f * 1.25);
      s.material.opacity = u.k * Math.min(1, u.t * 6) * (1 - f);
    }
  };
  return { hit, fix, update };
}
