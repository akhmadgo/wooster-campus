// Small outdoor models and the tool that puts many of them into a few big meshes.
//
// A Part is modelled once, standing at the origin and facing +z. Yard.put() copies it to its places; the copies are
// merged per square of the campus, so hundreds of benches, bikes and cars cost a handful of draw calls and squares behind you
// or far away are skipped.
import * as THREE from 'three';
import { Buf, col, shade } from './geo.js';
import { NEAR_GLSL, G } from './render.js';

export const TINT = [9, 9, 9]; // replaced by the colour given to put()
export const shadeOf = shade;
const dark = shade;

// --- One picture with every sign on it -------------------------------------------------------------------------
const AW = 2048,
  AH = 1024;
export class Signs {
  constructor() {
    this.c = document.createElement('canvas');
    this.c.width = AW;
    this.c.height = AH;
    this.x = this.c.getContext('2d');
    this.x.fillStyle = '#fff';
    this.x.fillRect(0, 0, AW, AH);
    this.at = [16, 0, 0]; // left, top, height of the current row
    this.map = new Map();
  }
  // draw(x, w, h) paints one sign, w by h pixels
  add(key, w, h, draw) {
    if (this.map.has(key)) return key;
    let [a, b, r] = this.at;
    if (a + w > AW) {
      b += r + 2;
      a = 16;
      r = 0;
    }
    const { x } = this;
    x.save();
    x.beginPath();
    x.rect(a, b, w, h);
    x.clip();
    x.translate(a, b);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    draw(x, w, h);
    x.restore();
    this.map.set(key, [(a + 1) / AW, 1 - (b + h - 1) / AH, (a + w - 1) / AW, 1 - (b + 1) / AH]);
    this.at = [a + w + 2, b, Math.max(r, h)];
    return key;
  }
  texture() {
    const t = new THREE.CanvasTexture(this.c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
const WHITE = [8 / AW, 1 - 8 / AH];

// --- Modelling ---------------------------------------------------------------------------------------------------
export class Part extends Buf {
  constructor() {
    super();
    this.s = [];
    this.finish(0.7, 0);
  }
  // surface of what follows: roughness, metalness, and how much it glows at night (0 to 1)
  finish(r, m = 0, e = 0) {
    this.m = [r, m, e];
    return this;
  }
  fill(plain = true) {
    while (this.s.length < this.p.length) this.s.push(...this.m);
    if (plain) for (let i = this.done || 0; i < this.u.length; i += 2) [this.u[i], this.u[i + 1]] = WHITE;
    this.done = this.u.length;
  }
  quad(...a) {
    super.quad(...a);
    this.fill();
  }
  tri(...a) {
    super.tri(...a);
    this.fill();
  }
  // Upright sign face centred at x, y, z, w wide and h high, looking along +z (or -z)
  sign(signs, key, x, y, z, w, h, back = false) {
    const [u0, v0, u1, v1] = signs.map.get(key),
      s = back ? -1 : 1;
    super.quad(
      [x - (w / 2) * s, y - h / 2, z],
      [x + (w / 2) * s, y - h / 2, z],
      [x + (w / 2) * s, y + h / 2, z],
      [x - (w / 2) * s, y + h / 2, z],
      [0, 0, s],
      [u0, v0, u1, v0, u1, v1, u0, v1],
      [1, 1, 1],
    );
    this.fill(false);
  }
  // Smooth skin over a row of closed rings (each a list of [x, y, z])
  loft(rings, k, caps = '') {
    const n = rings[0].length,
      m = rings.length,
      o = this.p.length / 3,
      mid = rings.map((r) => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n));
    let vote = 0;
    const N = [];
    for (let i = 0; i < m; i++)
      for (let j = 0; j <= n; j++) {
        const a = rings[i][(j + 1) % n],
          b = rings[i][(j + n - 1) % n],
          c = rings[Math.min(m - 1, i + 1)][j % n],
          d = rings[Math.max(0, i - 1)][j % n],
          p = rings[i][j % n],
          u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
          v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        let q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...q) || 1;
        q = q.map((t) => t / l);
        vote += q[0] * (p[0] - mid[i][0]) + q[1] * (p[1] - mid[i][1]) + q[2] * (p[2] - mid[i][2]);
        N.push(q);
        this.p.push(...p);
        this.c.push(...(typeof k === 'function' ? k(i, j % n) : k));
        this.u.push(...WHITE);
      }
    const f = vote < 0 ? -1 : 1;
    for (const q of N) this.n.push(q[0] * f, q[1] * f, q[2] * f);
    const w = n + 1;
    for (let i = 0; i + 1 < m; i++)
      for (let j = 0; j < n; j++) {
        const a = o + i * w + j;
        if (f > 0) this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
        else this.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    this.fill();
    for (const e of caps) {
      const r = e === 'a' ? 0 : m - 1,
        g = mid[r],
        h = mid[e === 'a' ? 1 : m - 2],
        q = [g[0] - h[0], g[1] - h[1], g[2] - h[2]],
        l = Math.hypot(...q) || 1,
        c = typeof k === 'function' ? k(r, 3) : k;
      for (let j = 0; j < n; j++) this.tri(g, rings[r][j], rings[r][(j + 1) % n], q.map((t) => t / l), null, c);
    }
  }
  // Lathe: profile of [radius, height] around x, z
  turn(x, z, profile, n, k, caps = 'b', sz = 1) {
    this.loft(
      profile.map(([r, y]) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, y, z + Math.sin((i / n) * 6.2832) * r * sz])),
      k,
      caps,
    );
  }
  // Round bar through points [x, y, z, radius]
  rod(P, k, n = 6, caps = '') {
    const rings = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        u = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      u.addScaledVector(d, -u.dot(d)).normalize();
      const v = d.clone().cross(u);
      return Array.from({ length: n }, (_, j) => {
        const c = Math.cos((j / n) * 6.2832) * p[3],
          s = Math.sin((j / n) * 6.2832) * p[3];
        return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s];
      });
    });
    this.loft(rings, k, caps);
  }
  ball(x, y, z, rx, ry, rz, k, n = 10, m = 6) {
    this.loft(
      Array.from({ length: m + 1 }, (_, i) => {
        const a = (i / m) * Math.PI,
          r = Math.max(0.02, Math.sin(a));
        return Array.from({ length: n }, (_, j) => [x + Math.cos((j / n) * 6.2832) * r * rx, y - Math.cos(a) * ry, z + Math.sin((j / n) * 6.2832) * r * rz]);
      }),
      k,
    );
  }
}

// --- Many copies in few meshes -----------------------------------------------------------------------------------
const size = (g) => (g === 'all' ? 110 : 64);
export class Yard {
  constructor() {
    this.cells = new Map();
    this.meshes = [];
  }
  // group: 'all', 'small' (hidden far away), 'green' (gone in winter), 'winter'
  put(part, x, y, z, yaw = 0, o = {}) {
    const g = o.group || 'all',
      key = g + '|' + Math.floor(x / size(g)) + '|' + Math.floor(z / size(g));
    if (!this.cells.has(key)) this.cells.set(key, []);
    const home = o.origin ? [0, 0, 0] : [x, y, z]; // origin: the part is already in world coordinates
    this.cells.get(key).push([part, ...home, yaw, o.tint, o.scale || 1, o.tall || 1, o.tip || 0]);
  }
  build(root, mat) {
    for (const [key, list] of this.cells) {
      let nv = 0,
        ni = 0;
      for (const [p] of list) {
        nv += p.p.length / 3;
        ni += p.i.length;
      }
      const P = new Float32Array(nv * 3),
        N = new Float32Array(nv * 3),
        U = new Float32Array(nv * 2),
        C = new Uint8Array(nv * 4),
        S = new Uint8Array(nv * 4),
        I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let v = 0,
        w = 0;
      for (const [p, x, y, z, yaw, tint, k, tall, tip] of list) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          a = Math.cos(tip),
          b = Math.sin(tip),
          n = p.p.length / 3;
        for (let i = 0; i < n; i++) {
          const o = i * 3,
            t = (v + i) * 3,
            q = (v + i) * 4;
          // tip leans it sideways, then yaw turns it
          const px = p.p[o] * k,
            py = p.p[o + 1] * k * tall,
            lx = px * a - py * b,
            ly = px * b + py * a,
            lz = p.p[o + 2] * k,
            mx = p.n[o] * a - p.n[o + 1] * b,
            my = p.n[o] * b + p.n[o + 1] * a,
            mz = p.n[o + 2];
          P[t] = x + lx * c + lz * s;
          P[t + 1] = y + ly;
          P[t + 2] = z - lx * s + lz * c;
          N[t] = mx * c + mz * s;
          N[t + 1] = my;
          N[t + 2] = mz * c - mx * s;
          const own = p.c[o] > 1.5 && tint;
          for (let e = 0; e < 3; e++) {
            C[q + e] = 255 * Math.sqrt(own ? Math.min(1, tint[e] * (p.c[o + e] / 9)) : Math.min(1, p.c[o + e]));
            S[q + e] = 255 * p.s[o + e];
          }
        }
        U.set(p.u, v * 2);
        for (let i = 0; i < p.i.length; i++) I[w + i] = p.i[i] + v;
        v += n;
        w += p.i.length;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setAttribute('hue', new THREE.BufferAttribute(C, 4, true));
      g.setAttribute('surf', new THREE.BufferAttribute(S, 4, true));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      const M = new THREE.Mesh(g, mat);
      M.castShadow = M.receiveShadow = true;
      M.matrixAutoUpdate = false;
      M.userData.group = key.split('|')[0];
      root.add(M);
      this.meshes.push(M);
    }
    this.cells = null;
  }
  // Which squares are worth drawing from here
  update(x, z, winter) {
    for (const m of this.meshes) {
      const c = m.geometry.boundingSphere,
        d = Math.hypot(c.center.x - x, c.center.z - z) - c.radius,
        g = m.userData.group;
      m.visible = d < (g === 'all' ? 330 : 95) && (g === 'green' ? !winter : g !== 'winter' || !!winter);
    }
  }
}

// One material for all of it: colour, roughness, metal and glow come with the corners.
export function yardMaterial(signs, U, night) {
  const m = new THREE.MeshStandardMaterial({ map: signs.texture(), roughness: 1, metalness: 1, envMapIntensity: 0.6 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSnow: U.uSnow, uNight: night, wClear: G.wClear });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 hue,surf; varying vec3 vHue,vSurf; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHue=hue*hue; vSurf=surf; vUp=normal.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vHue,vSurf; varying float vUp; uniform float uSnow,uNight;${NEAR_GLSL}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nnearClear(vViewPosition);\ndiffuseColor.rgb*=vHue; float snowOn=uSnow*smoothstep(.45,.8,vUp)*.94; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),snowOn);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vSurf.x,.95,snowOn);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y*(1.-snowOn);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vHue*vSurf.z*uNight;');
  };
  return m;
}

// ================================================================================================================
// The models. Metres.
// ================================================================================================================
const IRON = col('#1b1d1f'),
  STEEL = col('#8f9498'),
  RUBBER = col('#141516'),
  WOOD = col('#7d5b3a'),
  BRONZE = col('#4a3726'),
  X = [1, 0];

// Black steel bench with a slatted seat and arms, as on the south quad
export function bench() {
  const b = new Part().finish(0.42, 0.4);
  for (let i = 0; i < 6; i++) b.box(0, 0.2 - i * 0.078, X, 0.88, 0.03, 0.42 - i * 0.004, 0.445 - i * 0.004, IRON);
  for (let i = 0; i < 5; i++) {
    const y = 0.53 + i * 0.075,
      z = -0.24 - i * 0.02;
    b.beam([-0.88, y, z], [0.88, y, z], 0.022, IRON, 0.055);
  }
  for (const x of [-0.86, 0.86]) {
    b.rod([[x, 0, 0.24, 0.022], [x, 0.4, 0.2, 0.022], [x, 0.62, 0.16, 0.02], [x, 0.66, 0.05, 0.02], [x, 0.66, -0.26, 0.02]], IRON, 5);
    b.rod([[x, 0, -0.3, 0.022], [x, 0.44, -0.22, 0.022], [x, 0.9, -0.34, 0.02]], IRON, 5);
    b.beam([x, 0.4, 0.2], [x, 0.4, -0.22], 0.03, IRON);
  }
  b.seats = [-0.48, 0.48].map((x) => [x, 0.45, 0.02]);
  b.pins = [[-0.6, -0.05, 0.3], [0, -0.05, 0.3], [0.6, -0.05, 0.3]];
  return b;
}
// Low wooden garden chair, painted black or gold: the ones under the trees of the Oak Grove
export function adirondack() {
  const b = new Part().finish(0.6);
  for (let i = 0; i < 6; i++) b.box(0, 0.36 - i * 0.095, X, 0.27, 0.042, 0.355 - i * 0.022, 0.375 - i * 0.022, TINT);
  for (let i = 0; i < 5; i++) {
    const x = -0.22 + i * 0.11,
      h = 0.62 + 0.14 * Math.cos((i - 2) * 0.62);
    b.beam([x, 0.25, -0.12], [x * 1.12, 0.25 + h, -0.12 - h * 0.46], 0.095, TINT, 0.02);
  }
  for (const s of [-1, 1]) {
    b.box(s * 0.3, 0.33, X, 0.022, 0.05, 0, 0.56, dark(TINT, 0.9));
    b.beam([s * 0.29, 0.31, 0.4], [s * 0.29, 0.04, -0.52], 0.035, dark(TINT, 0.85), 0.12);
    b.box(s * 0.33, 0.06, X, 0.07, 0.38, 0.56, 0.582, TINT);
    b.box(s * 0.3, -0.27, X, 0.022, 0.04, 0.12, 0.56, dark(TINT, 0.9));
  }
  b.seats = [[0, 0.33, 0.08]];
  b.pins = [[0, 0, 0.36]];
  return b;
}
export function picnic() {
  const b = new Part().finish(0.8);
  for (let i = 0; i < 5; i++) b.box(0, -0.3 + i * 0.15, X, 0.95, 0.068, 0.72, 0.76, dark(WOOD, 0.9 + (i % 2) * 0.15));
  for (const s of [-1, 1]) {
    for (const q of [0.62, 0.76]) b.box(0, s * q, X, 0.95, 0.063, 0.42, 0.46, dark(WOOD, 1.02));
    for (const x of [-0.65, 0.65]) {
      b.beam([x, 0, s * 0.72], [x, 0.72, s * 0.26], 0.05, dark(WOOD, 0.8), 0.09);
      if (s > 0) b.beam([x, 0.4, -0.8], [x, 0.4, 0.8], 0.05, dark(WOOD, 0.8), 0.09);
    }
  }
  b.seats = [-0.5, 0.5].flatMap((x) => [[x, 0.46, 0.69, Math.PI], [x, 0.46, -0.69, 0]]);
  b.pins = [[-0.6, 0, 0.72], [0, 0, 0.72], [0.6, 0, 0.72]];
  return b;
}
// Round metal table with four chairs and, if wanted, a gold umbrella as on the Compton terrace
export function cafe(umbrella) {
  const b = new Part().finish(0.45, 0.4);
  b.turn(0, 0, [[0.5, 0.71], [0.52, 0.725], [0.5, 0.74]], 16, IRON, 'ab');
  b.turn(0, 0, [[0.26, 0], [0.24, 0.03], [0.035, 0.06], [0.035, 0.71]], 10, IRON, '');
  b.seats = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708 + 0.785,
      e = [Math.cos(a), -Math.sin(a)],
      n = [Math.sin(a), Math.cos(a)],
      at = (u, v) => [n[0] * v + e[0] * u, n[1] * v + e[1] * u];
    b.box(...at(0, 0.86), e, 0.21, 0.2, 0.43, 0.45, IRON);
    for (const u of [-0.19, 0.19]) {
      const f = at(u, 0.68),
        r = at(u, 1.05),
        t = at(u, 1.1);
      b.rod([[f[0], 0, f[1], 0.012], [f[0], 0.44, f[1], 0.012]], IRON, 4);
      b.rod([[r[0], 0, r[1], 0.012], [r[0], 0.44, r[1], 0.012], [t[0], 0.86, t[1], 0.012]], IRON, 4);
    }
    for (const y of [0.6, 0.7, 0.8]) b.box(...at(0, 1.09), e, 0.19, 0.008, y, y + 0.05, IRON);
    b.seats.push([n[0] * 0.86, 0.45, n[1] * 0.86, a + Math.PI]);
  }
  if (umbrella) {
    b.finish(0.8);
    b.rod([[0, 0.06, 0, 0.022], [0, 2.5, 0, 0.022]], col('#d8d4c8'), 6);
    const R = 1.25,
      K = [col('#e9b21c'), col('#d79f14')];
    for (let i = 0; i < 8; i++) {
      const p = (j, r, y) => [Math.cos((j * Math.PI) / 4) * r, y, Math.sin((j * Math.PI) / 4) * r],
        m = ((i + 0.5) * Math.PI) / 4;
      for (const s of [1, -1]) b.tri([0, 2.5, 0], p(i, R, 2.05), p(i + 1, R, 2.05), [Math.cos(m) * 0.35 * s, 0.93 * s, Math.sin(m) * 0.35 * s], null, s > 0 ? K[i % 2] : dark(K[0], 0.6));
      b.quad(p(i, R, 2.05), p(i + 1, R, 2.05), p(i + 1, R + 0.01, 1.92), p(i, R + 0.01, 1.92), [Math.cos(m), 0, Math.sin(m)], null, K[i % 2]);
    }
  }
  b.pins = [[0, 0, 0.55]];
  return b;
}
export function bin(signs) {
  const b = new Part().finish(0.5, 0.35);
  b.turn(0, 0, [[0.23, 0], [0.27, 0.05], [0.27, 0.8], [0.29, 0.82], [0.29, 0.87]], 14, IRON, '');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.2832;
    b.box(Math.cos(a) * 0.28, Math.sin(a) * 0.28, [-Math.sin(a), Math.cos(a)], 0.028, 0.008, 0.08, 0.79, dark(IRON, 1.5), 1, 'tb');
  }
  b.turn(0, 0, [[0.29, 0.87], [0.27, 0.95], [0.14, 1.0], [0.13, 0.97], [0.1, 0.8]], 14, IRON, '');
  if (signs) b.sign(signs, 'recycle', 0, 0.55, 0.292, 0.2, 0.2);
  b.pins = [[0, 0, 0.3]];
  return b;
}
export function planter() {
  const b = new Part().finish(0.9);
  b.turn(0, 0, [[0.3, 0], [0.36, 0.1], [0.42, 0.5], [0.47, 0.52], [0.47, 0.6], [0.4, 0.6], [0.39, 0.5]], 16, col('#a5705a'), '');
  b.turn(0, 0, [[0.4, 0.5], [0.02, 0.55]], 12, col('#2c1e14'), '');
  b.pins = [[0, 0, 0.45]];
  return b;
}
// Row of five steel hoops
export function rack() {
  const b = new Part().finish(0.35, 0.8);
  for (let i = 0; i < 5; i++) {
    const x = -1.6 + i * 0.8,
      P = [[x, 0, -0.38, 0.024], [x, 0.6, -0.38, 0.024]];
    for (let j = 1; j < 6; j++) P.push([x, 0.6 + Math.sin((j / 6) * Math.PI) * 0.26, -0.38 * Math.cos((j / 6) * Math.PI), 0.024]);
    P.push([x, 0.6, 0.38, 0.024], [x, 0, 0.38, 0.024]);
    b.rod(P, STEEL, 5);
  }
  b.pins = [-1.6, -0.8, 0, 0.8, 1.6].map((x) => [x, 0, 0.36]);
  return b;
}
// Bicycle along z, front wheel towards +z
export function bike(step) {
  const b = new Part().finish(0.35, 0.45),
    R = 0.34,
    A = [0, R, -0.52],
    F = [0, R, 0.55],
    B = [0, 0.29, -0.08],
    S = [0, 0.78, -0.24],
    H = [0, 0.8, 0.36],
    r = 0.017,
    tube = (p, q, t = r, k = TINT) => b.rod([[...p, t], [...q, t]], k, 5);
  for (const c of [A, F]) {
    b.finish(0.85);
    const ring = (rad, w) => Array.from({ length: 18 }, (_, i) => [w, c[1] + Math.sin((i / 18) * 6.2832) * rad, c[2] + Math.cos((i / 18) * 6.2832) * rad]);
    b.loft([ring(R - 0.035, -0.012), ring(R, 0), ring(R - 0.035, 0.012), ring(R - 0.045, 0), ring(R - 0.035, -0.012)], RUBBER);
    b.finish(0.35, 0.7);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI;
      b.beam([0, c[1] - Math.sin(a) * R * 0.88, c[2] - Math.cos(a) * R * 0.88], [0, c[1] + Math.sin(a) * R * 0.88, c[2] + Math.cos(a) * R * 0.88], 0.004, STEEL);
    }
    b.rod([[-0.05, c[1], c[2], 0.02], [0.05, c[1], c[2], 0.02]], STEEL, 5);
  }
  tube(B, S);
  tube(B, [0, 0.66, 0.4]);
  tube(step ? [0, 0.52, -0.16] : S, step ? [0, 0.7, 0.38] : H);
  for (const x of [-0.045, 0.045]) {
    tube([x, B[1], B[2]], [x, A[1], A[2]], 0.01);
    tube([x * 0.4, S[1] - 0.02, S[2]], [x, A[1], A[2]], 0.009);
    tube([x, F[1], F[2]], [x * 0.7, 0.66, 0.41], 0.012, step ? TINT : IRON);
  }
  tube([0, 0.62, 0.41], [0, 0.98, 0.33], 0.018, IRON);
  tube(S, [0, 0.92, -0.29], 0.013, STEEL);
  b.ball(0, 0.94, -0.27, 0.075, 0.03, 0.13, IRON, 8, 4);
  b.rod([[-0.3, 1.02, 0.24, 0.013], [-0.14, 0.99, 0.35, 0.012], [0.14, 0.99, 0.35, 0.012], [0.3, 1.02, 0.24, 0.013]], IRON, 5);
  b.turn(0, 0, [[0.001, 0], [0.001, 0.001]], 3, IRON, '');
  b.loft(
    [0.03, 0.042].map((x) => Array.from({ length: 12 }, (_, i) => [x, B[1] + Math.sin((i / 12) * 6.2832) * 0.09, B[2] + Math.cos((i / 12) * 6.2832) * 0.09])),
    STEEL,
    'b',
  );
  for (const s of [-1, 1]) {
    b.beam([s * 0.06, B[1], B[2]], [s * 0.07, B[1] - 0.12 * s, B[2] + 0.12 * s], 0.018, STEEL);
    b.box(s * 0.12, B[2] + 0.12 * s, X, 0.05, 0.04, B[1] - 0.13 * s, B[1] - 0.105 * s, IRON);
  }
  return b;
}
export function hydrant() {
  const b = new Part().finish(0.45, 0.1),
    K = col('#a32c22'),
    W = col('#d6d4cc');
  b.turn(0, 0, [[0.17, 0], [0.17, 0.05], [0.12, 0.07], [0.12, 0.5], [0.16, 0.52], [0.16, 0.56], [0.13, 0.6], [0.09, 0.7], [0.03, 0.74], [0.03, 0.79]], 12, (i) => (i > 3 ? W : K), 'b');
  for (const s of [-1, 1]) b.rod([[s * 0.1, 0.42, 0, 0.055], [s * 0.19, 0.42, 0, 0.055], [s * 0.19, 0.42, 0, 0.07], [s * 0.23, 0.42, 0, 0.07]], W, 8, 'b');
  b.rod([[0, 0.38, 0.1, 0.075], [0, 0.38, 0.2, 0.075], [0, 0.38, 0.2, 0.09], [0, 0.38, 0.25, 0.09]], W, 8, 'b');
  b.pins = [[0, 0, 0.2]];
  return b;
}
// Emergency phone: a post with the word on it and a blue lamp on top
export function phone(signs) {
  const b = new Part().finish(0.4, 0.3),
    K = col('#20262e');
  b.box(0, 0, X, 0.2, 0.16, 0, 0.12, col('#a7a39a'));
  b.box(0, 0, X, 0.14, 0.11, 0.12, 2.35, K);
  b.finish(0.3, 0.6);
  b.box(0, 0.115, X, 0.1, 0.012, 1.05, 1.5, STEEL);
  b.finish(0.4);
  b.turn(0, 0.135, [[0.001, 1.14], [0.001, 1.141]], 3, IRON, '');
  b.box(0, 0.13, X, 0.028, 0.008, 1.14, 1.196, col('#c0221f'));
  for (let i = 0; i < 4; i++) b.box(0, 0.13, X, 0.06, 0.003, 1.32 + i * 0.035, 1.335 + i * 0.035, IRON);
  b.sign(signs, 'emergency', 0, 1.86, 0.112, 0.2, 0.7);
  b.sign(signs, 'emergency', 0, 1.86, -0.112, 0.2, 0.7, true);
  b.finish(0.25, 0, 1);
  b.turn(0, 0, [[0.08, 2.35], [0.09, 2.4], [0.09, 2.52], [0.05, 2.6], [0.01, 2.62]], 12, col('#2b62ff'), '');
  b.pins = [[0, 0, 0.24]];
  return b;
}
// Low name board on two posts, letters like those of the entrance wall
export function board(signs, key, w) {
  const b = new Part().finish(0.8),
    h = 0.42;
  for (const s of [-1, 1]) {
    b.box(s * (w / 2 + 0.05), 0, X, 0.05, 0.05, -0.3, 1.12, IRON);
    b.box(s * (w / 2 + 0.05), 0, X, 0.065, 0.065, 1.12, 1.16, IRON);
  }
  b.box(0, 0, X, w / 2, 0.03, 0.62, 0.62 + h, col('#c9b98f'));
  b.box(0, 0, X, w / 2, 0.036, 0.59, 0.62, IRON);
  b.box(0, 0, X, w / 2, 0.036, 0.62 + h, 0.65 + h, IRON);
  b.sign(signs, key, 0, 0.62 + h / 2, 0.032, w - 0.02, h);
  b.sign(signs, key, 0, 0.62 + h / 2, -0.032, w - 0.02, h, true);
  b.pins = [[-w / 2, 0, 0.12], [0, 0, 0.12], [w / 2, 0, 0.12]];
  return b;
}
// Finger post for walkers. arms: [key, angle from +z, height]
export function finger(signs, arms) {
  const b = new Part().finish(0.45, 0.35);
  b.turn(0, 0, [[0.11, 0], [0.1, 0.25], [0.045, 0.32], [0.045, 2.75], [0.07, 2.78], [0.02, 2.95]], 10, IRON, 'b');
  for (const [key, a, y] of arms) {
    const q = new Part().finish(0.6);
    q.box(0, 0.62, X, 0.012, 0.56, y - 0.09, y + 0.09, IRON);
    for (const s of [1, -1]) {
      const [u0, v0, u1, v1] = signs.map.get(key),
        z0 = s > 0 ? 1.17 : 0.07,
        z1 = s > 0 ? 0.07 : 1.17;
      Buf.prototype.quad.call(q, [0.0135 * s, y - 0.085, z0], [0.0135 * s, y - 0.085, z1], [0.0135 * s, y + 0.085, z1], [0.0135 * s, y + 0.085, z0], [s, 0, 0], [u0, v0, u1, v0, u1, v1, u0, v1], [1, 1, 1]);
      q.fill(false);
    }
    b.join(q, a);
  }
  b.pins = [[0, 0, 0.14]];
  return b;
}
Part.prototype.join = function (q, a = 0, x = 0, y = 0, z = 0, k = 1) {
  const o = this.p.length / 3,
    c = Math.cos(a),
    s = Math.sin(a);
  for (let i = 0; i < q.p.length; i += 3) {
    this.p.push(x + (q.p[i] * c + q.p[i + 2] * s) * k, y + q.p[i + 1] * k, z + (q.p[i + 2] * c - q.p[i] * s) * k);
    this.n.push(q.n[i] * c + q.n[i + 2] * s, q.n[i + 1], q.n[i + 2] * c - q.n[i] * s);
  }
  this.c.push(...q.c);
  this.u.push(...q.u);
  this.s.push(...q.s);
  for (const i of q.i) this.i.push(i + o);
  this.done = this.u.length;
  return this;
};
// Road sign on a steel post: a face of n corners
export function roadSign(signs, key, n, r, y, plate) {
  const b = new Part().finish(0.4, 0.6);
  b.box(0, 0, X, 0.025, 0.02, 0, y + r + (plate ? 0.3 : 0), STEEL);
  b.finish(0.45);
  const [u0, v0, u1, v1] = signs.map.get(key),
    P = Array.from({ length: n }, (_, i) => [Math.cos(((i + 0.5) / n) * 6.2832), Math.sin(((i + 0.5) / n) * 6.2832)]),
    e = Math.max(...P.map((p) => p[0]));
  for (let i = 1; i + 1 < n; i++)
    for (const s of [1, -1]) {
      const T = [P[0], P[i], P[i + 1]];
      Buf.prototype.tri.call(
        b,
        ...T.map((p) => [p[0] * r, y + p[1] * r, 0.026 * s]),
        [0, 0, s],
        s > 0 ? T.flatMap((p) => [(u0 + u1) / 2 + ((p[0] / e) * (u1 - u0)) / 2, (v0 + v1) / 2 + ((p[1] / e) * (v1 - v0)) / 2]) : T.flatMap(() => WHITE),
        s > 0 ? [1, 1, 1] : STEEL,
      );
      b.fill(false);
    }
  if (plate)
    plate.forEach((k, i) => {
      const q = new Part().finish(0.5);
      q.sign(signs, k, 0, y + r + 0.16 + i * 0.19, 0.03, 0.9, 0.17);
      q.sign(signs, k, 0, y + r + 0.16 + i * 0.19, -0.03, 0.9, 0.17, true);
      b.join(q, i ? Math.PI / 2 : 0);
    });
  b.pins = [[0, 0, 0.1]];
  return b;
}
export function bollard() {
  const b = new Part().finish(0.45, 0.35);
  b.turn(0, 0, [[0.09, 0], [0.09, 0.08], [0.065, 0.12], [0.065, 0.78], [0.08, 0.8], [0.08, 0.86], [0.04, 0.95]], 10, IRON, 'b');
  b.pins = [[0, 0, 0.12]];
  return b;
}
export function cabinet() {
  const b = new Part().finish(0.6, 0.1),
    K = col('#4c6150');
  b.box(0, 0, X, 0.85, 0.75, -0.2, 0.1, col('#a7a39a'));
  b.box(0, 0, X, 0.72, 0.6, 0.1, 1.12, K);
  b.box(0, 0.02, X, 0.75, 0.64, 1.12, 1.18, dark(K, 1.1));
  b.box(0, 0.605, X, 0.006, 0.006, 0.14, 1.1, IRON);
  for (const s of [-1, 1]) b.box(s * 0.12, 0.61, X, 0.02, 0.012, 0.55, 0.68, IRON);
  b.box(0.42, 0.603, X, 0.09, 0.004, 0.75, 0.9, col('#e0b526'));
  b.pins = [[-0.35, 0, 0.62], [0.35, 0, 0.62]];
  return b;
}
// Clump of flowers; the colour of the blossoms is given when it is planted
export function flowers(seed, tall) {
  const b = new Part().finish(0.85),
    R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed);
  for (let i = 0; i < 11; i++) {
    const a = R() * 6.28,
      l = 0.1 + R() * 0.13,
      h = tall * (0.3 + R() * 0.4),
      c = Math.cos(a),
      s = Math.sin(a),
      K = [0.06 + R() * 0.05, 0.13 + R() * 0.08, 0.03],
      N = [-c * 0.5, 0.86, -s * 0.5];
    b.quad([0, 0, 0], [c * l * 0.6 - s * 0.03, h * 0.75, s * l * 0.6 + c * 0.03], [c * l * 1.35, h, s * l * 1.35], [c * l * 0.6 + s * 0.03, h * 0.75, s * l * 0.6 - c * 0.03], N, null, K);
  }
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.28,
      q = R() * 0.17,
      x = Math.cos(a) * q,
      z = Math.sin(a) * q,
      y = tall * (0.75 + R() * 0.35),
      r = 0.035 + R() * 0.02;
    b.beam([x * 0.4, 0, z * 0.4], [x, y, z], 0.006, [0.07, 0.14, 0.04]);
    for (let j = 0; j < 5; j++) {
      const t = (j / 5) * 6.28 + a,
        u = t + 1.05;
      b.tri([x, y + 0.012, z], [x + Math.cos(t) * r, y - 0.004, z + Math.sin(t) * r], [x + Math.cos(u) * r, y - 0.004, z + Math.sin(u) * r], [0.1, 0.95, 0.2], null, dark(TINT, 0.8 + R() * 0.3));
    }
  }
  return b;
}

// --- Cars: a skin over cross-sections, a glass house on top ------------------------------------------------------
export function car(kind) {
  const b = new Part(),
    suv = kind === 'suv',
    truck = kind === 'truck',
    L = truck ? 2.75 : suv ? 2.35 : 2.32,
    up = suv ? 0.13 : truck ? 0.17 : 0,
    wheelR = suv ? 0.36 : truck ? 0.39 : 0.325,
    W = suv || truck ? 0.93 : 0.9;
  // z of the section, underside, top, half width (front is +z)
  const S = truck
    ? [[L, 0.5, 0.72, 0.8], [L - 0.08, 0.42, 1.0, 0.88], [L - 0.5, 0.36, 1.07, W], [1.05, 0.34, 1.12, W], [-0.6, 0.34, 1.12, W], [-0.62, 0.34, 1.1, W], [-L + 0.1, 0.36, 1.1, W], [-L, 0.44, 1.02, 0.9]]
    : suv
      ? [[L, 0.48, 0.72, 0.76], [L - 0.09, 0.32, 0.92, 0.85], [L - 0.6, 0.27, 1.02, W], [0.95, 0.26, 1.08, W], [-1.2, 0.26, 1.13, W], [-L + 0.25, 0.3, 1.13, 0.9], [-L + 0.03, 0.36, 1.05, 0.86], [-L, 0.5, 0.9, 0.8]]
      : [[L, 0.4, 0.6, 0.7], [L - 0.1, 0.25, 0.74, 0.8], [L - 0.7, 0.2, 0.85, W], [0.88, 0.2, 0.93, W], [-1.2, 0.2, 0.96, W], [-1.75, 0.22, 0.97, 0.89], [-L + 0.12, 0.28, 0.92, 0.83], [-L, 0.42, 0.78, 0.75]];
  b.finish(0.32, 0.35);
  b.loft(
    S.map(([z, y0, y1, w]) => {
      const h = y1 - y0,
        side = [[w * 0.84, y0], [w * 0.98, y0 + h * 0.16], [w, y0 + h * 0.5], [w * 0.985, y0 + h * 0.8], [w * 0.93, y1 - 0.025], [w * 0.8, y1]];
      return [...side.map(([x, y]) => [x, y, z]), ...side.reverse().map(([x, y]) => [-x, y, z])];
    }),
    (i, j) => (j === 0 || j === 11 ? dark(TINT, 0.25) : TINT),
    'ab',
  );
  // glass house: belt outline and roof outline, front to back
  const belt = truck ? 1.1 : suv ? 1.08 : 0.94,
    roof = truck ? 1.8 : suv ? 1.72 : 1.43,
    B = truck ? [1.02, -0.6] : suv ? [0.98, -2.2] : [0.92, -1.72],
    T = truck ? [0.3, -0.5] : suv ? [0.18, -1.95] : [0.02, -1.02],
    bw = W * 0.93,
    tw = W * 0.72;
  const c = (f, s, t) => {
    const z = [B[f] + (T[f] - B[f]) * t, 0][0];
    return [s * (bw + (tw - bw) * t), belt + (roof - belt) * t, z];
  };
  const face = (p, q, r, s, n) => {
    // painted frame with a pane set just in front of it
    b.finish(0.32, 0.35);
    b.quad(p, q, r, s, n, null, TINT);
    const pane = (u0, u1) => {
      const at = (u, v) => [0, 1, 2].map((a) => (p[a] * (1 - u) + q[a] * u) * (1 - v) + (s[a] * (1 - u) + r[a] * u) * v + n[a] * 0.008);
      b.finish(0.06, 0.55);
      b.quad(at(u0, 0.06), at(u1, 0.06), at(u1, 0.9), at(u0, 0.9), n, null, col('#141b20'));
    };
    return pane;
  };
  const nrm = (x, y, z) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
  face(c(0, -1, 0), c(0, 1, 0), c(0, 1, 1), c(0, -1, 1), nrm(0, B[0] - T[0], roof - belt))(0.05, 0.95);
  face(c(1, -1, 0), c(1, 1, 0), c(1, 1, 1), c(1, -1, 1), nrm(0, T[1] - B[1], belt - roof))(0.07, 0.93);
  for (const s of [-1, 1]) {
    const p = face(c(1, s, 0), c(0, s, 0), c(0, s, 1), c(1, s, 1), nrm(s * (roof - belt), bw - tw, 0));
    if (truck) p(0.08, 0.92);
    else if (suv) p(0.05, 0.28), p(0.31, 0.6), p(0.63, 0.93);
    else p(0.1, 0.46), p(0.49, 0.9);
  }
  b.finish(0.32, 0.35);
  const rz = (t) => T[1] + (T[0] - T[1]) * t;
  b.loft(
    [0, 0.12, 0.5, 0.88, 1].map((t) => [[-tw, roof], [-tw * 0.85, roof + 0.045 * Math.sin(t * 3.1)], [0, roof + 0.075 * Math.sin(t * 3.1)], [tw * 0.85, roof + 0.045 * Math.sin(t * 3.1)], [tw, roof]].map(([x, y]) => [x, y, rz(t)])),
    TINT,
  );
  if (truck) {
    const D = col('#1d1e20');
    b.finish(0.8);
    b.box(0, -1.68, X, W * 0.82, 0.98, 1.095, 1.106, D);
    for (const s of [-1, 1]) b.box(s * W * 0.9, -1.68, X, 0.05, 1.02, 1.09, 1.16, D);
    b.box(0, -L + 0.1, X, W * 0.9, 0.04, 1.02, 1.16, TINT);
  }
  // wheels in dark arches
  for (const z of truck ? [1.75, -1.72] : [1.42, -1.38])
    for (const s of [-1, 1]) {
      const x = s * W,
        ring = (r, o) => Array.from({ length: 12 }, (_, i) => [x + s * o, wheelR + Math.sin((i / 12) * 6.2832) * r, z + Math.cos((i / 12) * 6.2832) * r]);
      b.finish(0.95);
      b.loft([ring(wheelR + 0.07, -0.06), ring(wheelR + 0.065, 0.006)], RUBBER, 'b');
      b.loft([ring(wheelR, -0.12), ring(wheelR, 0.012), ring(wheelR - 0.03, 0.026), ring(wheelR * 0.68, 0.026)], RUBBER);
      b.finish(0.4, 0.35);
      b.loft([ring(wheelR * 0.7, 0.03), ring(wheelR * 0.6, 0.012), ring(wheelR * 0.2, 0.024)], STEEL, 'b');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.2832;
        b.finish(0.9);
        b.beam([x + s * 0.02, wheelR + Math.sin(a) * wheelR * 0.3, z + Math.cos(a) * wheelR * 0.3], [x + s * 0.016, wheelR + Math.sin(a) * wheelR * 0.56, z + Math.cos(a) * wheelR * 0.56], 0.03, RUBBER, 0.055);
      }
    }
  // lamps, grille, bumpers, plates, mirrors, door lines and handles
  const nose = truck ? 0.86 : suv ? 0.78 : 0.62,
    tail = truck ? 0.9 : suv ? 0.92 : 0.76;
  b.finish(0.12, 0.2);
  for (const s of [-1, 1]) {
    b.beam([s * 0.4, nose, L - 0.02], [s * (W - 0.12), nose + 0.03, L - 0.085], 0.1, col('#e6eaec'), 0.12);
    b.finish(0.25);
    b.beam([s * 0.48, tail - 0.04, -L + 0.0], [s * (W - 0.1), tail - 0.02, -L + 0.07], 0.1, col('#8e1614'), truck ? 0.3 : 0.13);
    b.finish(0.32, 0.35);
    b.ball(s * (W + 0.1), belt + 0.03, B[0] - 0.22, 0.1, 0.07, 0.05, TINT, 8, 4);
    b.finish(0.8);
    const lines = truck ? [0.95, -0.52] : suv ? [0.85, -0.1, -1.02] : [0.8, -0.18, -1.05];
    for (const z of lines) b.box(s * W, z, X, 0.0035, 0.006, 0.34 + up, belt - 0.05, dark(IRON, 0.6));
    b.finish(0.3, 0.6);
    for (const z of lines.slice(1)) b.box(s * W, z + 0.17, X, 0.012, 0.075, belt - 0.2, belt - 0.175, dark(TINT, 0.7));
  }
  b.finish(0.7);
  b.box(0, L - 0.012, X, 0.4, 0.02, nose - 0.06, nose + 0.05, IRON);
  b.box(0, L - 0.03, X, W * 0.72, 0.05, 0.26 + up, 0.42 + up, dark(IRON, 1.2));
  b.box(0, -L + 0.03, X, W * 0.72, 0.05, 0.28 + up, 0.46 + up, dark(IRON, 1.2));
  b.box(0, -L - 0.004, X, 0.155, 0.006, 0.55 + up, 0.7 + up, col('#dfe4ea'));
  b.pins = truck ? [[0, 1.8, 0.92], [0, 0.6, 0.94], [0, -0.6, 0.94], [0, -1.8, 0.92]] : [[0, 1.42, 0.86], [0, 0.45, 0.9], [0, -0.5, 0.9], [0, -1.42, 0.86]];
  return b;
}

// --- Sculptures. Shapes follow the photographs in the college's sculpture guide, simplified. ----------------------
// Mel Kendrick, "Double Core", 2006: three stacked bronze blocks, red outside, dark inside
export function doubleCore() {
  const b = new Part().finish(0.45, 0.45),
    red = col('#7b2f2a'),
    dk = col('#33302f'),
    blue = col('#2c2f4e');
  b.finish(0.95);
  b.box(0, 0, X, 1.5, 1.2, -0.4, 0.12, col('#77736b'));
  b.finish(0.45, 0.45);
  // foot: a block with an arch cut through it
  for (const [x0, x1, y] of [[-0.85, -0.35, 1.25], [-0.35, 0.05, 1.32], [0.05, 0.45, 1.2], [0.45, 0.95, 1.05]]) {
    const cut = x0 === -0.35 ? 0.62 : x0 === -0.85 ? 0.12 : 0.12;
    b.box((x0 + x1) / 2, 0, X, (x1 - x0) / 2, 0.62, cut, y, red);
  }
  b.beam([-0.38, 0.12, 0.3], [-0.12, 0.66, 0.3], 0.14, dk, 0.5);
  // two dark drums, one tipped against the other
  b.rod([[-0.1, 1.05, 0, 0.6], [0.16, 1.3, 0, 0.72], [0.42, 1.62, 0.02, 0.72], [0.6, 1.86, 0.02, 0.58]], dk, 12, 'ab');
  b.rod([[0.2, 1.62, 0, 0.5], [-0.12, 1.86, 0, 0.62], [-0.42, 2.12, 0, 0.6], [-0.58, 2.3, 0, 0.5]], dark(dk, 1.15), 12, 'ab');
  // the crown: a flaring block hollowed into a bowl
  const lo = [[-0.62, -0.42], [0.62, -0.5], [0.72, 0.46], [-0.52, 0.52]],
    hi = [[-1.0, -0.72, 3.55], [1.1, -0.66, 3.05], [1.22, 0.62, 2.95], [-0.86, 0.72, 3.2]],
    y0 = [2.2, 2.02, 2.05, 2.25];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      a = [lo[i][0], y0[i], lo[i][1]],
      c = [lo[j][0], y0[j], lo[j][1]],
      e = Math.atan2(c[2] - a[2], c[0] - a[0]);
    b.quad(a, c, [hi[j][0], hi[j][2], hi[j][1]], [hi[i][0], hi[i][2], hi[i][1]], [Math.sin(e), -0.3, -Math.cos(e)], null, i % 2 ? dark(red, 0.8) : red);
  }
  const N = 9,
    at = (u, v) => {
      const p = (k) => (hi[0][k] * (1 - u) + hi[1][k] * u) * (1 - v) + (hi[3][k] * (1 - u) + hi[2][k] * u) * v,
        q = Math.max(0, 1 - Math.hypot(u - 0.48, v - 0.5) * 2.05);
      return [p(0), p(2) - Math.sqrt(q) * 0.75, p(1)];
    };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const p = at(i / N, j / N),
        q = at((i + 1) / N, j / N),
        r = at((i + 1) / N, (j + 1) / N),
        s = at(i / N, (j + 1) / N),
        n = [0.48 - (i + 0.5) / N, 0.6, 0.5 - (j + 0.5) / N],
        l = Math.hypot(...n);
      b.quad(p, q, r, s, n.map((t) => t / l), null, dark(blue, 0.75 + 0.5 * (j / N)));
    }
  b.quad([lo[0][0], 2.2, lo[0][1]], [lo[1][0], 2.02, lo[1][1]], [lo[2][0], 2.05, lo[2][1]], [lo[3][0], 2.25, lo[3][1]], [0, -1, 0], null, dk);
  b.pins = [[-0.7, 0, 1.15], [0.7, 0, 1.15]];
  return b;
}
// John Buck, "Omnibus", 2009: a bronze globe with symbols on it, in a cradle on a rough block
export function omnibus() {
  const b = new Part().finish(0.4, 0.6),
    K = col('#3d322b'),
    H = col('#6d573c');
  b.finish(0.75, 0.3);
  b.box(0, 0, X, 1.0, 0.85, -0.3, 0.1, col('#7d7466'));
  for (let i = 0; i < 9; i++) b.box(0, 0, X, 0.74 + 0.02 * ((i * 7) % 3), 0.62 + 0.02 * ((i * 5) % 3), 0.1 + i * 0.11, 0.21 + i * 0.11, dark(BRONZE, 0.85 + ((i * 3) % 4) * 0.1));
  b.finish(0.4, 0.6);
  b.turn(0, 0, [[0.4, 1.09], [0.36, 1.2], [0.2, 1.32]], 14, H, 'b');
  // cradle
  const P = [];
  for (let i = 0; i <= 14; i++) {
    const a = -2.2 + (i / 14) * 2.6;
    P.push([Math.cos(a) * 1.06, 2.25 + Math.sin(a) * 1.06, 0, 0.06]);
  }
  b.rod(P, K, 6, 'ab');
  b.rod([[-0.55, 1.25, 0.05, 0.12], [-0.78, 1.6, 0.05, 0.12]], K, 8, 'ab');
  b.ball(0, 2.25, 0, 0.93, 0.93, 0.93, K, 26, 16);
  // symbols: small shapes standing on the skin
  let seed = 7;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const y = 1 - (2 * (i + 0.5)) / 26,
      a = i * 2.4,
      q = Math.sqrt(1 - y * y),
      n = [Math.cos(a) * q, y, Math.sin(a) * q],
      t = [-Math.sin(a), 0, Math.cos(a)],
      u = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]],
      p = (o, s, v) => [0, 1, 2].map((k) => (k === 1 ? 2.25 : 0) + n[k] * o + t[k] * s + u[k] * v);
    const kind = i % 6;
    if (kind === 0)
      for (const s of [-1, 1]) {
        // scottie: body, legs, head, tail
        b.beam(p(1.04, -0.12, s * 0.1), p(1.04, 0.12, s * 0.1), 0.07, H, 0.09);
        b.beam(p(0.92, -0.08, s * 0.1), p(1.03, -0.08, s * 0.1), 0.04, H);
        b.beam(p(0.92, 0.09, s * 0.1), p(1.03, 0.09, s * 0.1), 0.04, H);
        b.beam(p(1.08, 0.11, s * 0.1), p(1.1, 0.23, s * 0.1), 0.055, H);
        b.beam(p(1.06, -0.12, s * 0.1), p(1.16, -0.17, s * 0.1), 0.025, H);
      }
    else if (kind === 1) b.rod([[...p(0.92, 0, 0), 0.1], [...p(1.0, 0, 0), 0.09], [...p(1.32, 0.02, 0), 0.015]], H, 7, 'b');
    else if (kind === 2) for (const s of [-0.09, 0, 0.09]) b.rod([[...p(0.92, s, 0), 0.02], [...p(1.18, s * 1.8, 0.05), 0.02], [...p(1.2, s * 1.8, 0.05), 0.045]], H, 5, 'b');
    else if (kind === 3) b.beam(p(0.95, -0.14, -0.05), p(0.98, 0.14, 0.08), 0.16, dark(H, 0.8), 0.08);
    else if (kind === 4) {
      for (const s of [-1, 1]) b.beam(p(0.93, s * 0.09, -0.12), p(0.96, s * 0.09, 0.14), 0.03, H);
      for (let j = 0; j < 4; j++) b.beam(p(0.96, -0.09, -0.1 + j * 0.07), p(0.96, 0.09, -0.1 + j * 0.07), 0.022, H);
    } else b.ball(...p(0.98, 0, 0), 0.09, 0.09, 0.09, dark(H, 1.1), 7, 5);
    if (R() < 0.5) b.rod([[...p(0.93, 0.18, 0.1), 0.025], [...p(1.1, 0.2, 0.12), 0.012]], H, 5, 'b');
  }
  b.pins = [[0, 0, 0.95]];
  return b;
}
// Sundial of the class of 1907: eight-sided sandstone pedestal with a metal dial
export function sundial(signs) {
  const b = new Part().finish(0.9),
    S = col('#a98a68');
  b.box(0, 0, X, 0.62, 0.62, -0.2, 0.12, col('#8f8a80'));
  const oct = (r, y) => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832 + 0.3927) * r, y, Math.sin((i / 8) * 6.2832 + 0.3927) * r]);
  const flat = (r0, y0, r1, y1, k) => {
    const A = oct(r0, y0),
      B = oct(r1, y1);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8,
        a = ((i + 0.5) / 8) * 6.2832 + 0.3927;
      b.quad(A[i], A[j], B[j], B[i], [Math.cos(a), 0, Math.sin(a)], null, k);
    }
  };
  flat(0.52, 0.12, 0.46, 0.3, col('#8f8a80'));
  flat(0.4, 0.3, 0.4, 1.0, S);
  flat(0.4, 1.0, 0.46, 1.06, dark(S, 0.85));
  flat(0.46, 1.06, 0.46, 1.16, dark(S, 0.9));
  b.poly(oct(0.46, 0).map((p) => [p[0], p[2]]), 1.16, true, S);
  b.sign(signs, '1907', 0, 0.68, 0.372, 0.28, 0.4);
  b.finish(0.45, 0.6);
  b.turn(0, 0, [[0.36, 1.16], [0.35, 1.185], [0.02, 1.19]], 20, col('#5b5140'), '');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    b.beam([Math.cos(a) * 0.24, 1.192, Math.sin(a) * 0.24], [Math.cos(a) * 0.32, 1.192, Math.sin(a) * 0.32], 0.014, col('#9a8660'), 0.006);
  }
  b.beam([0, 1.19, 0.2], [0, 1.44, -0.16], 0.02, col('#2f2b26'), 0.05);
  b.beam([0, 1.18, -0.08], [0, 1.36, -0.08], 0.018, col('#2f2b26'));
  b.pins = [[0, 0, 0.55]];
  return b;
}
const bronzeLimb = (b, P, k = BRONZE) => b.rod(P, k, 8, 'ab');
// Richard Hallier, "Girl with Doves", 1993
export function doves() {
  const b = new Part(),
    D = col('#2c2622');
  b.finish(0.9);
  b.turn(0, 0, [[0.55, -0.2], [0.55, 0.45], [0.48, 0.5]], 14, col('#8d867a'), 'b');
  b.finish(0.38, 0.65);
  bronzeLimb(b, [[0, 0.5, 0.02, 0.035], [0.02, 0.62, 0, 0.045], [0.03, 0.95, 0.03, 0.06], [0, 1.4, 0, 0.09]]); // standing leg
  bronzeLimb(b, [[0, 1.4, 0, 0.085], [-0.16, 1.1, 0.12, 0.065], [-0.3, 0.95, -0.12, 0.045], [-0.38, 0.9, -0.24, 0.03]]);
  b.loft([[0.24, 1.22], [0.2, 1.36], [0.13, 1.55], [0.15, 1.75], [0.13, 1.88], [0.05, 1.94]].map(([r, y], i) => Array.from({ length: 14 }, (_, j) => {
    const a = (j / 14) * 6.2832,
      f = i ? 1 : 1 + 0.12 * Math.sin(j * 2.7);
    return [Math.cos(a) * r * f + (y - 1.4) * 0.12, y, Math.sin(a) * r * f * 0.8];
  })), D, 'a');
  bronzeLimb(b, [[0.18, 1.85, 0, 0.045], [0.4, 2.08, 0.05, 0.035], [0.5, 2.36, 0.08, 0.025]]);
  bronzeLimb(b, [[-0.06, 1.85, 0, 0.045], [-0.34, 1.86, 0.06, 0.035], [-0.6, 1.98, 0.1, 0.025]]);
  bronzeLimb(b, [[0.06, 1.9, 0, 0.045], [0.07, 2.0, 0, 0.04]]);
  b.ball(0.08, 2.1, 0.01, 0.085, 0.11, 0.095, BRONZE);
  b.ball(0.03, 2.1, -0.05, 0.1, 0.12, 0.09, D);
  for (const [x, y, z, a] of [[0.52, 2.46, 0.08, 0.6], [-0.66, 2.06, 0.1, 2.4], [-0.4, 1.5, 0.24, 1.2], [0.36, 2.3, -0.16, 3.4]]) {
    const q = new Part().finish(0.38, 0.65);
    q.rod([[0, 0, 0.13, 0.008], [0, 0.02, 0.07, 0.035], [0, 0, 0, 0.045], [0, 0, -0.1, 0.02]], D, 6, 'ab');
    for (const s of [-1, 1]) q.quad([0, 0.03, 0.05], [s * 0.2, 0.13, 0.02], [s * 0.18, 0.11, -0.06], [0, 0.02, -0.05], [-s * 0.4, 0.9, 0], null, D);
    b.join(q, a, x, y, z);
  }
  b.pins = [[0, 0, 0.6]];
  return b;
}
// James Sardonis, "The Piper", 2024: a woman playing the bagpipes, in kilt and Glengarry cap, 2.4 m tall
export function piper() {
  const b = new Part(),
    B = col('#5a4634'),
    D = dark(B, 0.75);
  b.finish(0.9);
  b.box(0, 0, X, 0.75, 0.75, -0.3, 0.22, col('#8f8a80'));
  b.finish(0.42, 0.6);
  for (const s of [-1, 1]) {
    bronzeLimb(b, [[s * 0.15, 0.27, 0.16, 0.06], [s * 0.15, 0.3, 0.02, 0.07], [s * 0.15, 0.42, 0, 0.065], [s * 0.15, 0.72, -0.01, 0.1], [s * 0.14, 1.0, 0.02, 0.08], [s * 0.13, 1.25, 0.02, 0.1]], B);
  }
  // pleated kilt
  b.loft([[0.36, 0.95], [0.31, 1.2], [0.24, 1.45], [0.22, 1.52]].map(([r, y]) => Array.from({ length: 28 }, (_, j) => {
    const a = (j / 28) * 6.2832,
      f = 1 + (j % 2 ? 0.05 : -0.03) * (y < 1.4 ? 1 : 0);
    return [Math.cos(a) * r * f, y, Math.sin(a) * r * f * 0.85];
  })), (i, j) => (j % 4 < 2 ? B : D), 'a');
  b.loft([[0.22, 1.5], [0.23, 1.7], [0.27, 1.9], [0.25, 2.03], [0.1, 2.12]].map(([r, y]) => Array.from({ length: 14 }, (_, j) => [Math.cos((j / 14) * 6.2832) * r, y, Math.sin((j / 14) * 6.2832) * r * 0.66])), B, '');
  bronzeLimb(b, [[0, 1.98, 0.02, 0.08], [0, 2.2, 0.03, 0.07]], B);
  b.ball(0, 2.32, 0.03, 0.115, 0.15, 0.13, B, 12, 8);
  b.ball(0, 2.27, -0.05, 0.15, 0.18, 0.12, D, 12, 8);
  b.loft([[0.13, 2.38], [0.14, 2.42], [0.11, 2.5], [0.05, 2.53]].map(([r, y]) => Array.from({ length: 12 }, (_, j) => [Math.cos((j / 12) * 6.2832) * r * 0.85, y, 0.02 + Math.sin((j / 12) * 6.2832) * r * 1.25])), D, 'b');
  // arms, bag and pipes
  bronzeLimb(b, [[0.26, 1.96, 0, 0.075], [0.4, 1.68, 0.06, 0.07], [0.2, 1.52, 0.27, 0.05], [0.06, 1.56, 0.33, 0.045]], B);
  bronzeLimb(b, [[-0.26, 1.96, 0, 0.075], [-0.36, 1.66, 0.08, 0.07], [-0.14, 1.42, 0.3, 0.05], [0.0, 1.4, 0.34, 0.045]], B);
  b.ball(0.33, 1.76, 0.08, 0.15, 0.14, 0.27, D, 12, 8);
  b.rod([[0.02, 1.72, 0.32, 0.025], [0.03, 1.3, 0.38, 0.018], [0.03, 1.25, 0.385, 0.035]], D, 7, 'ab');
  b.rod([[0.2, 1.86, 0.24, 0.018], [0.03, 2.24, 0.17, 0.014]], D, 6);
  for (const [dx, h] of [[0.0, 1.05], [0.16, 0.68], [0.3, 0.6]])
    b.rod([[0.3, 1.86, 0.02, 0.022], [0.34 + dx * 0.6, 1.86 + h * 0.45, -0.05, 0.022], [0.35 + dx * 0.65, 1.86 + h * 0.5, -0.055, 0.035], [0.37 + dx, 1.86 + h * 0.92, -0.1, 0.022], [0.37 + dx * 1.02, 1.86 + h, -0.1, 0.042]], D, 7, 'b');
  b.pins = [[0, 0, 0.8]];
  return b;
}
// Entrance wall: ledge stone, capped piers and a sandstone panel with the name cut into it (photo on Wikimedia Commons)
export function entrance(signs) {
  const b = new Part().finish(0.95),
    P = ['#8d8a84', '#a39a88', '#6f6d6a', '#b8ab93', '#7d7a77', '#9b8f7c', '#5f5f60', '#c2b7a2'].map((k) => col(k));
  let s = 11;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wall = (x0, x1, z, y0, y1, d) => {
    b.box((x0 + x1) / 2, z, X, (x1 - x0) / 2 - 0.02, d - 0.02, y0, y1 - 0.02, col('#4c4a46'));
    for (let y = y0; y < y1 - 0.05; ) {
      const h = Math.min(y1 - y, 0.09 + R() * 0.12);
      for (const f of [1, -1])
        for (let x = x0; x < x1 - 0.02; ) {
          const w = Math.min(x1 - x, 0.18 + R() * 0.42);
          b.box(x + w / 2, z + f * d, X, w / 2 - 0.006, 0.02 + R() * 0.035, y + 0.005, y + h - 0.006, dark(P[(R() * 8) | 0], 0.8 + R() * 0.35), 1, 'b');
          x += w;
        }
      y += h;
    }
  };
  const cap = (x, z, hx, hz, y) => b.box(x, z, X, hx, hz, y, y + 0.1, col('#cdbfa2'));
  wall(-2.9, 2.9, 0, -0.5, 1.25, 0.24);
  cap(0, 0, 2.95, 0.33, 1.25);
  for (const e of [-1, 1]) {
    wall(e * 3.3 - 0.42, e * 3.3 + 0.42, 0, -0.5, 1.6, 0.42);
    b.box(e * 3.3 - 0.42, 0, [0, 1], 0.42, 0.03, -0.5, 1.6, P[1]);
    b.box(e * 3.3 + 0.42, 0, [0, 1], 0.42, 0.03, -0.5, 1.6, P[4]);
    cap(e * 3.3, 0, 0.52, 0.52, 1.6);
  }
  b.box(0, 0.28, X, 2.45, 0.05, 0.42, 1.06, col('#cbb98f'));
  b.sign(signs, 'college', 0, 0.74, 0.335, 4.86, 0.62);
  // paved ledge with a low wall in front
  b.box(0, 1.15, X, 3.9, 0.85, -0.4, 0.06, col('#cfc3a8'));
  wall(-3.9, 3.9, 1.95, -0.5, 0.1, 0.14);
  cap(0, 1.95, 3.95, 0.2, 0.1);
  b.pins = [-3.3, -2.4, -1.5, -0.6, 0.6, 1.5, 2.4, 3.3].map((x) => [x, 0, 0.5]);
  return b;
}
export function snowman() {
  const b = new Part().finish(0.95),
    W = [0.8, 0.84, 0.9];
  b.ball(0, 0.36, 0, 0.45, 0.42, 0.45, W, 14, 9);
  b.ball(0, 0.96, 0, 0.32, 0.3, 0.32, W, 14, 9);
  b.ball(0, 1.42, 0, 0.21, 0.21, 0.21, W, 12, 8);
  b.rod([[0, 1.42, 0.19, 0.025], [0, 1.41, 0.38, 0.004]], col('#d2691e'), 6);
  for (const [x, y, z] of [[-0.07, 1.48, 0.185], [0.07, 1.48, 0.185], [0, 1.05, 0.31], [0, 0.93, 0.32], [0, 0.81, 0.29]]) b.ball(x, y, z, 0.02, 0.02, 0.02, IRON, 5, 4);
  for (const s of [-1, 1]) b.rod([[s * 0.28, 1.02, 0, 0.014], [s * 0.72, 1.26, 0.05, 0.009]], col('#4a3626'), 4);
  // scarf in the college's black and old gold
  b.turn(0, 0, [[0.2, 1.2], [0.26, 1.22], [0.26, 1.29], [0.2, 1.31]], 16, (i, j) => (j % 4 < 2 ? col('#e0a818') : IRON), '');
  b.box(0.12, 0.29, X, 0.05, 0.012, 0.86, 1.24, col('#e0a818'));
  b.pins = [];
  return b;
}
// Heap of snow against a wall: w long, d deep, h high, back at z = 0
export function drift(w, d, h, seed) {
  const b = new Part().finish(0.95);
  let s = seed;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    n = Math.max(6, Math.round(w / 0.45)),
    row = Array.from({ length: n + 1 }, () => [0.8 + R() * 0.35, 0.8 + R() * 0.4]),
    prof = [[0, 1], [0.25, 0.93], [0.5, 0.66], [0.75, 0.3], [0.92, 0.09], [1, -0.05]];
  for (let i = 0; i < n; i++)
    for (let j = 0; j + 1 < prof.length; j++) {
      const at = (a, c) => {
          const e = Math.min(1, Math.min(a, n - a) / 1.6 + 0.12);
          return [-w / 2 + (w * a) / n, prof[c][1] * h * row[a][0] * e, prof[c][0] * d * row[a][1] * (0.6 + 0.4 * e)];
        },
        g = [0, prof[j][0] - prof[j + 1][0] < 0 ? d * 0.25 : 1, (prof[j][1] - prof[j + 1][1]) * h],
        l = Math.hypot(...g);
      b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [0, g[1] / l, g[2] / l], null, dark([0.78, 0.82, 0.88], 0.92 + R() * 0.1));
    }
  return b;
}
export function shovel() {
  const b = new Part().finish(0.6);
  b.rod([[0, 0.25, 0, 0.016], [0, 1.25, 0, 0.016]], col('#b08a5a'), 6);
  b.beam([-0.09, 1.27, 0], [0.09, 1.27, 0], 0.03, IRON);
  b.box(0, 0, X, 0.2, 0.012, 0, 0.32, col('#2458a6'));
  return b;
}
// Raised timber bed with rows of vegetables
export function growBed() {
  const b = new Part().finish(0.9),
    K = dark(WOOD, 0.95);
  for (const s of [-1, 1]) {
    b.box(0, s * 0.58, X, 1.2, 0.03, -0.1, 0.32, K);
    b.box(s * 1.18, 0, X, 0.03, 0.58, -0.1, 0.32, K);
  }
  b.box(0, 0, X, 1.15, 0.55, 0, 0.27, col('#2c1e14'));
  b.pins = [[-0.7, 0, 0.6], [0, 0, 0.6], [0.7, 0, 0.6]];
  return b;
}
