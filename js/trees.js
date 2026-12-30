// Trees and shrubs. Each kind is grown once as a branch skeleton with leaf sprays on its twigs, then drawn many
// times: full detail close by, a lighter version further out, and a picture of the tree (rendered at load) far away.
import * as THREE from 'three';
import * as T from './textures.js';
import { SITE_GLSL, NEAR_GLSL, G } from './render.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Smooth 3D noise, used to leave gaps in the crown.
const noise3 = (seed) => {
  const h = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453;
    return s - Math.floor(s);
  };
  const f = (t) => t * t * (3 - 2 * t),
    L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z),
      u = f(x - i),
      v = f(y - j),
      w = f(z - k),
      q = (a, b) => L(h(i, a, b), h(i + 1, a, b), u);
    return L(L(q(j, k), q(j + 1, k), v), L(q(j, k + 1), q(j + 1, k + 1), v), w);
  };
};

// Branches grow toward scattered points inside the crown shape (space colonisation).
function skeleton(o, R) {
  const { h, r, base, shape, points, step, gap = 0.4, stems = 1, up = 0.18 } = o,
    y0 = h * base,
    n3 = noise3(o.seed),
    A = [],
    N = [];
  while (A.length < points) {
    const t = R(),
      a = R() * 6.283,
      q = Math.sqrt(R()),
      e = shape(t) * r,
      lump = 0.82 + 0.36 * n3(Math.cos(a) * 1.7 + 9, t * 3, Math.sin(a) * 1.7 + 9),
      x = Math.cos(a) * q * e * lump,
      z = Math.sin(a) * q * e * lump,
      y = y0 + (h - y0) * t;
    if (q < 0.25 && R() < 0.6) continue;
    if (n3((x / r) * 3.2 + 20, (y / r) * 3.2, (z / r) * 3.2 + 20) < gap) continue;
    A.push({ x, y, z, n: -1, d: 1e9 });
  }
  const near = (i) => {
    const b = N[i];
    for (const a of A) {
      const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
      if (d < a.d) {
        a.d = d;
        a.n = i;
      }
    }
  };
  const add = (x, y, z, p) => {
    N.push({ x, y, z, p, k: [] });
    if (p >= 0) N[p].k.push(N.length - 1);
    return N.length - 1;
  };
  for (let s = 0; s < stems; s++) {
    let p = s ? 0 : add(0, 0, 0, -1),
      x = 0,
      z = 0;
    const a = (s / stems) * 6.283 + R(),
      top = stems > 1 ? h * 0.42 : y0 + (h - y0) * (o.leader ?? 0.45),
      lean = stems > 1 ? 0.45 : 0.035;
    let dx = Math.cos(a) * lean,
      dz = Math.sin(a) * lean;
    for (let y = step; y < top; y += step) {
      dx += (R() - 0.5) * 0.09;
      dz += (R() - 0.5) * 0.09;
      x += dx * step;
      z += dz * step;
      p = add(x, y, z, p);
    }
  }
  N.forEach((_, i) => near(i));
  const kill = (step * 1.7) ** 2,
    infl = (step * 14) ** 2;
  for (let it = 0; it < 90 && N.length < 6000; it++) {
    const pull = new Map();
    for (const a of A) {
      if (a.d > infl) continue;
      const b = N[a.n],
        d = Math.sqrt(a.d) || 1;
      let g = pull.get(a.n);
      if (!g) pull.set(a.n, (g = [0, 0, 0]));
      g[0] += (a.x - b.x) / d;
      g[1] += (a.y - b.y) / d;
      g[2] += (a.z - b.z) / d;
    }
    if (!pull.size) break;
    for (const [i, g] of pull) {
      const b = N[i],
        q = b.p >= 0 ? N[b.p] : b;
      let l = Math.hypot(...g) || 1;
      // keep some of the old direction so limbs sweep instead of zigzagging
      const D = [
        g[0] / l + ((b.x - q.x) / step) * 0.55 + (R() - 0.5) * 0.35,
        g[1] / l + ((b.y - q.y) / step) * 0.35 + (R() - 0.5) * 0.35 + up,
        g[2] / l + ((b.z - q.z) / step) * 0.55 + (R() - 0.5) * 0.35,
      ];
      l = Math.hypot(...D) || 1;
      near(add(b.x + (D[0] / l) * step, b.y + (D[1] / l) * step, b.z + (D[2] / l) * step, i));
    }
    for (let i = A.length; i--; )
      if (A[i].d < kill) {
        A[i] = A[A.length - 1];
        A.pop();
      }
  }
  // Pipe model: a limb is as thick as the twigs it carries.
  for (let i = N.length; i--; ) {
    const b = N[i];
    b.s = b.k.length ? b.k.reduce((s, c) => s + N[c].s, 0) : 1;
    b.far = b.k.length ? 1 + Math.max(...b.k.map((c) => N[c].far)) : 0;
  }
  const k = (o.trunk * h) / N[0].s ** 0.48;
  for (const b of N) b.r = Math.max(0.006 * (h / 20) ** 0.5, k * b.s ** 0.48 * (b.far > 2 ? 1 : 0.35 + b.far * 0.22));
  return N;
}

class Mesher {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  // Tapered tube through a list of {x,y,z,r}
  tube(P, sides) {
    const o = this.p.length / 3;
    let v = 0;
    const wrap = Math.max(1, Math.round(P[0].r * 5));
    let X = V(1, 0, 0);
    P.forEach((q, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        d = V(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
      X.addScaledVector(d, -X.dot(d));
      if (X.lengthSq() < 1e-4) X.set(0, 0, 1).addScaledVector(d, -d.z);
      X.normalize();
      const Y = d.clone().cross(X);
      if (i) v += Math.hypot(q.x - P[i - 1].x, q.y - P[i - 1].y, q.z - P[i - 1].z) / 1.6;
      for (let s = 0; s <= sides; s++) {
        const t = (s / sides) * 6.2832,
          c = Math.cos(t),
          e = Math.sin(t),
          n = [X.x * c + Y.x * e, X.y * c + Y.y * e, X.z * c + Y.z * e];
        this.p.push(q.x + n[0] * q.r, q.y + n[1] * q.r, q.z + n[2] * q.r);
        this.n.push(...n);
        this.u.push((s / sides) * wrap, v);
      }
    });
    const w = sides + 1;
    for (let i = 0; i + 1 < P.length; i++)
      for (let s = 0; s < sides; s++) {
        const a = o + i * w + s;
        this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
  }
  // Leaf spray: starts at c, runs along d, faces n. `cell` picks a picture in the foliage atlas.
  card(c, d, pn, size, wide, cell, nor, ao, rnd, bend = 0) {
    const o = this.p.length / 3,
      s = d.clone().cross(pn).normalize();
    for (const [a, b] of [
      [-0.06, -0.5],
      [0.94, -0.5],
      [0.94, 0.5],
      [-0.06, 0.5],
    ]) {
      const f = (a > 0.5 === b > 0 ? 1 : -1) * bend * size; // folded along a diagonal, so it is never seen as one flat sheet
      this.p.push(
        c.x + d.x * a * size + s.x * b * size * wide + pn.x * f,
        c.y + d.y * a * size + s.y * b * size * wide + pn.y * f,
        c.z + d.z * a * size + s.z * b * size * wide + pn.z * f,
      );
      this.n.push(nor.x, nor.y, nor.z);
      this.u.push(((cell % 4) + 0.01 + (a + 0.06) * 0.98) / 4, 1 - ((cell >> 2) + 0.01 + (b + 0.5) * 0.98) / 2);
      this.c.push(ao, rnd, a > 0.5 ? 1 : 0.3);
    }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

function branches(N, minR, thin) {
  const M = new Mesher();
  const walk = (i, from) => {
    const P = [];
    if (from) P.push({ ...from, r: Math.min(from.r, N[i].r * 1.15) });
    let j = i,
      n = 0;
    for (;;) {
      const b = N[j];
      if (b.r < minR && P.length > 1) break;
      const kids = b.k.slice().sort((a, c) => N[c].r - N[a].r);
      if (!kids.length || n % thin === 0 || kids.length > 1) P.push(b.y === 0 ? { ...b, y: -0.25, r: b.r * 1.55 } : b);
      if (b.y === 0) P.push({ ...b, y: 0.12, r: b.r * 1.3 }, { ...b, y: b.r * 1.6 + 0.2, r: b.r * 1.04 });
      n++;
      for (const c of kids.slice(1)) if (N[c].r >= minR) walk(c, b);
      if (!kids.length) break;
      j = kids[0];
    }
    if (P.length > 1) M.tube(P, P[0].r > 0.11 ? 9 : P[0].r > 0.045 ? 5 : 3);
  };
  walk(0, null);
  return M.geometry();
}

// Leaf sprays on the outer twigs. `keep` < 1 gives the lighter version with fewer, larger sprays.
function foliage(N, o, R, keep) {
  const M = new Mesher(),
    cy = o.h * (o.base + (1 - o.base) * 0.42);
  for (const b of N) {
    if (b.far > (o.depth ?? 3) || b.y < o.h * o.base * 0.75) continue;
    const q = N[b.p] || b,
      times = o.per ?? 2;
    for (let t = 0; t < times; t++) {
      const rnd = [R(), R(), R(), R(), R(), R(), R()];
      if (rnd[0] > keep) continue;
      const out = V(b.x / o.r, (b.y - cy) / (o.h * (1 - o.base) * 0.55), b.z / o.r),
        depth = Math.min(1, out.length()),
        d = V(b.x - q.x, b.y - q.y, b.z - q.z).normalize();
      d.addScaledVector(V(out.x, 0, out.z).normalize(), 0.35);
      d.x += (rnd[1] - 0.5) * 1.5;
      d.y += (rnd[2] - 0.62) * 1.0;
      d.z += (rnd[3] - 0.5) * 1.5;
      d.normalize();
      const pn = V((rnd[4] - 0.5) * 1.7, 0.75, (rnd[5] - 0.5) * 1.7);
      pn.addScaledVector(d, -pn.dot(d)).normalize();
      const nor = out
          .clone()
          .normalize()
          .multiplyScalar(0.85)
          .add(V(0, 0.35, 0))
          .addScaledVector(pn, 0.45)
          .normalize(),
        ao = (0.42 + 0.58 * Math.min(1, Math.max(0, (depth - 0.25) / 0.65))) * (0.78 + 0.22 * Math.min(1, (b.y / o.h - o.base) * 2.2)),
        size = o.leaf * (0.8 + rnd[6] * 0.45) * (keep < 1 ? 1 / Math.sqrt(keep) ** 0.8 : 1);
      M.card(V(b.x, b.y, b.z), d, pn, size, 1, o.cells[(R() * o.cells.length) | 0], nor, ao, rnd[1], keep < 1 ? 0 : (rnd[6] > 0.5 ? 1 : -1) * (0.1 + rnd[2] * 0.12));
    }
  }
  return M.geometry();
}

// Spruce: a straight stem with whorls of drooping boughs.
function spruce(o, R, lod) {
  const M = new Mesher(),
    S = new Mesher(),
    { h, r } = o,
    P = [];
  for (let i = 0; i <= 8; i++) P.push({ x: 0, y: (i / 8) * h * 0.97 - (i ? 0 : 0.2), z: 0, r: o.trunk * h * (1 - (i / 8) * 0.93) * (i ? 1 : 1.3) });
  S.tube(P, 7);
  const rows = lod ? 17 : 44;
  for (let t = 0; t < rows; t++) {
    const f = (t + R() * 0.5) / rows,
      y = h * (o.base + (1 - o.base) * f),
      len = r * Math.pow(1 - f, 0.82) * (0.82 + 0.3 * R()) + 0.25,
      n = Math.max(4, Math.round((lod ? 7 : 11) * (1 - f * 0.45)));
    for (let i = 0; i < n; i++) {
      const a = ((i + (t % 2) * 0.5 + (R() - 0.5) * 0.55) / n) * 6.283,
        l = len * (0.72 + R() * 0.42),
        sag = -0.34 + f * 0.62 + (R() - 0.5) * 0.2,
        d = V(Math.cos(a), sag, Math.sin(a)).normalize(),
        side = V(-Math.sin(a), 0, Math.cos(a)),
        pn = side.clone().cross(d);
      if (pn.y < 0) pn.negate();
      pn.addScaledVector(side, (R() - 0.5) * 0.9).normalize();
      const nor = V(Math.cos(a) * 0.75, 0.55, Math.sin(a) * 0.75).normalize(),
        ao = 0.55 + 0.45 * f;
      M.card(V(0, y, 0), d, pn, l * 1.08, lod ? 1 : 0.62, 4 + (R() < 0.5 ? 0 : 1), nor, ao, R());
      if (!lod && l > 1) {
        const c = V(0, y - 0.05, 0).addScaledVector(d, l * 0.45);
        M.card(c, V(d.x, d.y - 0.45, d.z).normalize(), pn.clone().addScaledVector(side, 0.8).normalize(), l * 0.55, 0.9, 4, nor, ao * 0.85, R());
      }
    }
  }
  return [M.geometry(), S.geometry()];
}

// Low planting: sprays set on a dome, no visible stem.
function shrub(o, R, lod) {
  const M = new Mesher(),
    n = lod ? 14 : o.count;
  for (let i = 0; i < n; i++) {
    const y = R() ** 0.8,
      a = R() * 6.283,
      q = Math.sqrt(1 - y * y * 0.9),
      out = V(Math.cos(a) * q, y, Math.sin(a) * q),
      c = V(out.x * o.r * 0.62, 0.05 + y * o.h * 0.62, out.z * o.r * 0.62),
      d = V(out.x + (R() - 0.5) * 0.7, o.rise + y * 0.6, out.z + (R() - 0.5) * 0.7).normalize(),
      pn = V(R() - 0.5, 0.6, R() - 0.5);
    pn.addScaledVector(d, -pn.dot(d)).normalize();
    M.card(c, d, pn, o.leaf * (lod ? 1.5 : 0.85 + R() * 0.35), 1, o.cells[(R() * o.cells.length) | 0], out.clone().add(V(0, 0.4, 0)).normalize(), 0.45 + 0.55 * y, R(), lod ? 0 : (R() - 0.5) * 0.4);
  }
  return M.geometry();
}

const egg = (top) => (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.94 + 0.05), top)), 0.62);
const KINDS = [
  // Tall shade trees: a bare trunk, then a high open crown.
  { h: 25, r: 8.2, base: 0.3, shape: egg(0.78), points: 1900, step: 0.54, gap: 0.4, trunk: 0.0165, leaf: 1.3, cells: [0, 1], seed: 3, leader: 0.35 },
  { h: 24, r: 6.6, base: 0.34, shape: egg(0.7), points: 1650, step: 0.52, gap: 0.4, trunk: 0.0155, leaf: 1.25, cells: [0, 1], seed: 11, leader: 0.5 },
  { h: 22, r: 7.6, base: 0.28, shape: egg(0.8), points: 1750, step: 0.53, gap: 0.41, trunk: 0.017, leaf: 1.25, cells: [1, 0], seed: 29, leader: 0.3 },
  { h: 24, r: 4.4, base: 0.26, shape: egg(0.72), points: 1300, step: 0.5, gap: 0.42, trunk: 0.013, leaf: 1.2, cells: [0, 1], seed: 37, leader: 0.7 },
  // Mid-size maples and pears
  { h: 13, r: 5.2, base: 0.2, shape: egg(0.72), points: 1300, step: 0.36, gap: 0.38, trunk: 0.0145, leaf: 1.0, cells: [1, 2], seed: 41, leader: 0.4 },
  { h: 13, r: 3.6, base: 0.18, shape: egg(0.62), points: 1150, step: 0.34, gap: 0.36, trunk: 0.013, leaf: 0.92, cells: [2, 1], seed: 53, leader: 0.6 },
  // Small ornamentals, several stems
  { h: 6, r: 2.9, base: 0.16, shape: egg(0.75), points: 560, step: 0.22, gap: 0.36, trunk: 0.014, leaf: 0.66, cells: [2], seed: 61, stems: 3, up: 0.05 },
  { h: 6, r: 2, base: 0.2, shape: egg(0.7), points: 480, step: 0.21, gap: 0.34, trunk: 0.013, leaf: 0.6, cells: [2], seed: 67, leader: 0.5 },
  { h: 17, r: 3.9, base: 0.05, trunk: 0.0115, seed: 71, con: 1 },
  { h: 15, r: 3.1, base: 0.08, trunk: 0.0115, seed: 83, con: 1 },
  // Shrubs: clipped evergreen, loose flowering, low perennials
  { h: 1.1, r: 0.8, seed: 91, bush: 1, count: 46, leaf: 0.62, rise: 0.5, cells: [3], ever: 1 },
  { h: 1.7, r: 1.15, seed: 97, bush: 1, count: 52, leaf: 0.95, rise: 0.9, cells: [2, 3] },
  { h: 0.6, r: 0.5, seed: 101, bush: 1, count: 22, leaf: 0.55, rise: 1.3, cells: [3, 2] },
];
export const SHRUB = 10;

const WIND = `
vec3 wind(vec3 w,float k){float p=w.x*.21+w.z*.17;return vec3(sin(uT*1.1+p)+.5*sin(uT*2.3+p*2.7+w.y),.25*sin(uT*1.9+w.x),cos(uT*.9+p*1.3))*k;}`;
// Light is worked out per corner of each spray: it is soft, and cheap where many sprays overlap.
const LEAF_LIGHT = `
uniform vec3 uSun,uSunC,uSkyC,uGndC; uniform mat4 uFarM; uniform highp sampler2DShadow wFar;
float farShade(vec3 w,float soft,float lift){vec4 c=uFarM*vec4(w+uSun*lift,1.);vec3 q=c.xyz;float t=wTexelF*soft;
  if(any(greaterThan(abs(q.xy-.5),vec2(.5)))) return 1.;
  return .2*(texture(wFar,q)+texture(wFar,q+vec3(t,t*.5,0.))+texture(wFar,q+vec3(-t*.5,t,0.))+texture(wFar,q+vec3(-t,-t*.5,0.))+texture(wFar,q+vec3(t*.5,-t,0.)));}
void leafLight(vec3 w,vec3 n,float ao,float sh,out vec3 refl,out vec3 thru){
  float c=dot(n,uSun);
  vec3 amb=mix(uGndC,uSkyC,n.y*.5+.5)*ao;
  vec4 s=texture2D(wSite,wUv(w.xz)); float h=w.y-wGround(w.xz);
  vec3 lamp=wLamp.rgb*s.r*s.r*exp(-abs(h-3.)*.3);
  refl=(uSunC*sh*clamp(c*.8+.2,0.,1.)*mix(ao,1.,.3)+amb+lamp*.7)*.3183;
  float f=max(dot(normalize(w-cameraPosition),uSun),0.);
  thru=(uSunC*sh*mix(ao,1.,.35)*(clamp(-c*.6+.4,0.,1.)*.42+f*f*f*1.)+amb*.15)*.3183;
}`;
// Detail levels overlap: the next one is fully in before the last one leaves. Coverage goes to the MSAA samples.
const FADEV = `
float fade(float d,vec4 r){vec2 m=(r.yw-r.xz)*.5;return smoothstep(r.x,r.x+m.x,d)*(1.-smoothstep(r.z+m.y,r.w,d));}`,
  FADE = `
float cover(float a,float f){return clamp((a-.36)/max(fwidth(a)*.45,.03)+.5,0.,1.)*f;}`;

export function trees(list, extra, ground, U, renderer, coarse) {
  const group = new THREE.Group(),
    atlas = T.foliage(),
    bark = T.bark(),
    band = 8;
  let near = coarse ? 34 : 58,
    mid = coarse ? 75 : 135;
  const uni = {
    ...U,
    ...G,
    tLeaf: { value: atlas },
    uBare: { value: 0 },
    uSnowy: U.uSnow,
    uRange: { value: new THREE.Vector4() },
  };
  const defs = { wTexelF: (1 / (coarse ? 2048 : 4096)).toFixed(8) };
  const leafVert = `
attribute vec3 leaf; uniform float uT,uBare,uSnow; uniform vec4 uRange; varying vec2 vUv; varying vec3 vRefl,vThru; varying float vFade,vSnow,vRnd; varying float vFogDepth; varying vec3 vV;
${SITE_GLSL}${WIND}${LEAF_LIGHT}${FADEV}
void main(){
  mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(position,1.); vec3 n=normalize(mat3(M)*(normal/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]))));
  w.xyz+=wind(w.xyz,.035*leaf.z*(.5+position.y*.05));
  vUv=uv; vRnd=leaf.y;
  #ifndef EVERGREEN
  if(uBare>.5) vUv.y-=.5, vUv.x=(vUv.x<.5?vUv.x+.5:vUv.x);
  #endif
  #ifndef EVERGREEN
  if(uBare>.5&&fract(leaf.y*37.)<.6) w.y=-1e5;
  #endif
  float d=distance(M[3].xz,cameraPosition.xz); vFade=fade(d,uRange)*smoothstep(.8,3.2,distance(w.xyz,cameraPosition)); // leaves right at the camera would hide the person
  leafLight(w.xyz,n,leaf.x,farShade(w.xyz,2.5,.7),vRefl,vThru);
  vSnow=uSnow*smoothstep(-.1,.8,n.y)*(.35+.65*leaf.x);
  #ifndef EVERGREEN
  vSnow*=.2;
  #endif
  vec4 v=viewMatrix*w; vV=v.xyz; vFogDepth=-v.z; gl_Position=projectionMatrix*v;
}`;
  const leafFrag = `
uniform sampler2D tLeaf; uniform vec3 fogColor; uniform float fogDensity,uBare; uniform vec3 uTwig; varying vec2 vUv; varying vec3 vRefl,vThru; varying float vFade,vSnow,vRnd; varying float vFogDepth;
varying vec3 vColA,vColB,vV;${FADE}
void main(){
  vec4 t=texture2D(tLeaf,vUv); vec2 g=fwidth(vUv)*vec2(2048.,1024.); float lod=max(0.,.5*log2(max(dot(g,g)*.5,1e-6)));
  // sprays seen edge-on would smear into streaks: let them go when they are close
  float slim=abs(dot(normalize(cross(dFdx(vV),dFdy(vV))),normalize(vV)));
  float a=cover(t.a*(1.+lod*(uBare>.5?.1:.3)),vFade*mix(smoothstep(.14,.4,slim),1.,smoothstep(14.,34.,vFogDepth)));
  if(a<.06) discard;
  vec3 q=t.rgb/max(t.a,.01); vec3 alb=mix(vColA,vColB,q.g)*(.12+1.15*q.r); float tilt=.55+.9*fract(q.g*7.3+vRnd);
  #ifndef EVERGREEN
  if(uBare>.5){alb=uTwig*(.5+.7*q.r);}
  #endif
  alb=mix(alb,vec3(.8,.84,.9),vSnow*smoothstep(.25,.75,q.r+vRnd*.35-.1));
  vec3 c=alb*vRefl*mix(tilt,1.,.25);
  #ifdef EVERGREEN
  c*=1.35;
  #endif
  #ifndef EVERGREEN
  if(uBare<.5) c+=alb*vec3(1.2,1.25,.4)*vThru;
  #else
  c+=alb*vThru*.25;
  #endif
  float f=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  gl_FragColor=vec4(mix(c,fogColor,f),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  const twigC = { value: new THREE.Color('#453d37') };
  const leafMat = (range, ever) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uni, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uRange: { value: range }, uTwig: twigC },
      defines: { ...defs, ...(ever ? { EVERGREEN: 1 } : {}) },
      vertexShader: leafVert
        .replace('varying float vFogDepth;', 'varying float vFogDepth; attribute vec3 tint; varying vec3 vColA,vColB;')
        .replace('vUv=uv;', 'vUv=uv; vColA=instanceColor; vColB=tint;'),
      fragmentShader: leafFrag,
      side: THREE.DoubleSide,
      fog: true,
      alphaToCoverage: true,
    });
  const barkMat = (range) => {
    const m = new THREE.MeshLambertMaterial({ map: bark, alphaToCoverage: true });
    m.color.setRGB(1.2, 1.32, 1.46); // greyer than the raw texture, as in the photos
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uRange: { value: range }, uT: U.uT, uSnow: U.uSnow });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uT; uniform vec4 uRange; varying float vFade,vUp;${FADEV}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vUp=normal.y; float dd=distance(instanceMatrix[3].xz,cameraPosition.xz); vFade=fade(dd,uRange);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vFade,vUp; uniform float uSnow;${FADE}${NEAR_GLSL}`)
        .replace('#include <map_fragment>', `if(vFade<.05) discard;\nnearClear(vViewPosition);\n#include <map_fragment>\ndiffuseColor.a=vFade;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*smoothstep(.35,.75,vUp));');
    };
    m.customProgramCacheKey = () => 'bark' + range;
    return m;
  };
  const NR = new THREE.Vector4(-2, -1, near, near + band),
    MR = new THREE.Vector4(near, near + band, mid, mid + band),
    FR = new THREE.Vector4(mid, mid + band, 1e5, 1e6);
  const M = {
    near: leafMat(NR),
    mid: leafMat(MR),
    nearE: leafMat(NR, 1),
    midE: leafMat(MR, 1),
    barkN: barkMat(NR),
    barkM: barkMat(MR),
  };
  // --- Grow every kind ---
  const kinds = KINDS.map((o) => {
    const R = T.rng(o.seed * 7919);
    let g;
    if (o.con) {
      const a = spruce(o, T.rng(o.seed), 0),
        b = spruce(o, T.rng(o.seed), 1);
      g = { leaf: a[0], leafM: b[0], wood: a[1], woodM: b[1] };
    } else if (o.bush) g = { leaf: shrub(o, R, 0), leafM: shrub(o, R, 1) };
    else {
      const N = skeleton(o, R),
        s = o.h / 24;
      g = {
        leaf: foliage(N, o, T.rng(o.seed), 1),
        leafM: foliage(N, o, T.rng(o.seed), 0.24),
        wood: branches(N, 0.008 * s, 2),
        woodM: branches(N, 0.05 * s, 4),
      };
    }
    return { ...o, ...g, ever: o.con || o.ever };
  });
  // --- Every plant on campus ---
  const RND = T.rng(77);
  const data = list.map(([x, z, h, r]) => {
      const q = RND(),
        con = h > 9 && r < h * 0.3 && q < 0.35;
      return { x, z, h, r, y: ground.sample(x, z), rot: q * 6.28, con, hue: RND(), v: 0.85 + RND() * 0.3 };
    }),
    all = [...data];
  for (const t of data) {
    const c = kinds
      .map((k, i) => ({ i, d: k.bush || !!k.con !== !!t.con ? 1e9 : Math.abs(Math.log(t.r / t.h / (k.r / k.h))) + Math.abs(Math.log(t.h / k.h)) * 0.8 }))
      .sort((a, b) => a.d - b.d);
    // a little variety when two kinds fit about equally well
    t.k = c[1].d - c[0].d < 0.25 && t.hue > 0.5 ? c[1].i : c[0].i;
  }
  for (const [x, z, h, r, k, hue] of extra) all.push({ x, z, h, r, k: k ?? 0, y: ground.sample(x, z), rot: hue * 40, hue, v: 0.85 + ((hue * 7) % 1) * 0.3, con: k != null && kinds[k].con });

  // --- Pictures of each kind for the distance ---
  const cols = 5,
    rows = Math.ceil(kinds.length / cols),
    TW = coarse ? 192 : 320,
    rt = () => {
      const t = new THREE.WebGLRenderTarget(cols * TW, rows * TW, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
      return t;
    },
    picA = rt(),
    picN = rt();
  const bakeMat = (leafy, what) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { tLeaf: { value: atlas }, uBare: uni.uBare, tBark: { value: bark } },
      defines: { ...(leafy ? { LEAFY: 1 } : {}), WHAT: what },
      vertexShader: `
#ifdef LEAFY
attribute vec3 leaf;
#endif
uniform float uBare; uniform float uEver; varying vec2 vUv; varying vec3 vN; varying float vA;
void main(){vUv=uv;vN=normalize(normal);vA=1.;
#ifdef LEAFY
vA=leaf.x; 
#ifndef EVERGREEN
if(uBare>.5) vUv.y-=.5, vUv.x=(vUv.x<.5?vUv.x+.5:vUv.x);
#endif
#endif
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#if defined(LEAFY)&&!defined(EVERGREEN)
if(uBare>.5&&fract(leaf.y*37.)<.6) gl_Position=vec4(9.,9.,9.,1.);
#endif
}`,
      fragmentShader: `
uniform sampler2D tLeaf,tBark; uniform float uBare; varying vec2 vUv; varying vec3 vN; varying float vA;
void main(){ vec3 a=vec3(.6,0.,1.);
#ifdef LEAFY
vec4 t=texture2D(tLeaf,vUv); if(t.a<.35) discard; a=vec3(t.r/t.a,t.g/t.a,0.);
#ifndef EVERGREEN
if(uBare>.5) a.b=1.;
#endif
#else
a.r=texture2D(tBark,vUv).g*1.6;
#endif
#if WHAT==0
gl_FragColor=vec4(a,1.);
#else
gl_FragColor=vec4(normalize(vN)*.5+.5,vA);
#endif
}`,
    });
  const bm = [0, 1].map((w) => ({
    leaf: bakeMat(true, w),
    ever: (() => {
      const m = bakeMat(true, w);
      m.defines.EVERGREEN = 1;
      return m;
    })(),
    wood: bakeMat(false, w),
  }));
  const bake = () => {
    const S = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(),
      old = renderer.getRenderTarget(),
      tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    const cc = renderer.getClearColor(new THREE.Color()),
      ca = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    [picA, picN].forEach((t, w) => {
      t.scissorTest = true;
      kinds.forEach((k, i) => {
        S.clear();
        S.add(new THREE.Mesh(k.leaf, k.ever ? bm[w].ever : bm[w].leaf));
        if (k.wood) S.add(new THREE.Mesh(k.wood, bm[w].wood));
        const e = k.r * 1.22;
        Object.assign(cam, { left: -e, right: e, bottom: 0, top: k.h * 1.06, near: 0, far: 100 });
        cam.position.set(0, 0, 50);
        cam.updateProjectionMatrix();
        const x = (i % cols) * TW,
          y = ((i / cols) | 0) * TW;
        t.viewport.set(x, y, TW, TW);
        t.scissor.set(x, y, TW, TW);
        renderer.setRenderTarget(t);
        renderer.clear();
        renderer.render(S, cam);
      });
    });
    renderer.setRenderTarget(old);
    renderer.setClearColor(cc, ca);
    renderer.toneMapping = tone;
  };
  const far = (() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = {};
    for (const [n, s] of [
      ['aPos', 4],
      ['aSize', 4],
      ['aCol', 3],
      ['tint', 3],
    ])
      g.setAttribute(n, (A[n] = new THREE.InstancedBufferAttribute(new Float32Array(all.length * s), s).setUsage(THREE.DynamicDrawUsage)));
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...uni,
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uRange: { value: FR },
        tA: { value: picA.texture },
        tN: { value: picN.texture },
        uTwig: twigC,
      },
      defines: { ...defs, COLS: cols.toFixed(1), ROWS: rows.toFixed(1) },
      fog: true,
      alphaToCoverage: true,
      vertexShader: `
attribute vec4 aPos,aSize; attribute vec3 aCol,tint; uniform vec4 uRange; varying vec2 vUv; varying vec3 vW,vColA,vColB,vR,vF; varying float vFade,vFogDepth,vEver,vTop;${FADEV}
void main(){ vec2 to=normalize(cameraPosition.xz-aPos.xz); vR=vec3(to.y,0.,-to.x); vF=vec3(to.x,0.,to.y); float e=aSize.x*1.22;
  float fl=fract(aPos.w*13.7)<.5?-1.:1.; vR*=fl;
  vec3 w=aPos.xyz+vR*position.x*e+vec3(0.,position.y*aSize.y*1.06,0.); vW=w; vTop=position.y;
  vec2 q=vec2(position.x*.5+.5,position.y)*.985+.0075; vUv=(vec2(mod(aSize.z,COLS),floor(aSize.z/COLS+.001))+q)/vec2(COLS,ROWS);
  vColA=aCol; vColB=tint; vEver=aSize.w; float d=distance(aPos.xz,cameraPosition.xz); vFade=fade(d,uRange);
  vec4 v=viewMatrix*vec4(w,1.); vFogDepth=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `
uniform sampler2D tA,tN; uniform vec3 fogColor,uTwig; uniform float fogDensity,uBare,uSnow; varying vec2 vUv; varying vec3 vW,vColA,vColB,vR,vF; varying float vFade,vFogDepth,vEver,vTop;
${SITE_GLSL}${LEAF_LIGHT}${FADE}
void main(){ vec4 t=texture2D(tA,vUv); vec2 g=fwidth(vUv)*vec2(textureSize(tA,0)); float lod=max(0.,.5*log2(max(dot(g,g)*.5,1e-6)));
  float cv=cover(t.a*(1.+lod*(uBare>.5?.12:.3)),vFade); if(cv<.06) discard;
  vec4 m=texture2D(tN,vUv); vec3 q=t.rgb/t.a, n=normalize(m.rgb/t.a*2.-1.); n=normalize(vR*n.x+vec3(0.,n.y,0.)+vF*n.z);
  float ao=m.a/t.a; vec3 refl,thru; leafLight(vW,n,ao,farShade(vW+vF*1.5,2.,1.2),refl,thru);
  vec3 alb=mix(vColA,vColB,q.g)*(.12+1.15*q.r); alb=mix(alb,uTwig*(.5+.7*q.r),q.b);
  alb=mix(alb,vec3(.8,.84,.9),uSnow*smoothstep(.0,.8,n.y)*(vEver>.5?.6:.3));
  vec3 c=alb*refl*(vEver>.5?1.35:1.)+alb*(1.-q.b)*(vEver>.5?vec3(.25):vec3(1.2,1.25,.4))*thru;
  float f=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  gl_FragColor=vec4(mix(c,fogColor,f),cv);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    const q = new THREE.Mesh(g, m);
    q.frustumCulled = false;
    group.add(q);
    return { g, A, q };
  })();

  // --- Instances ---
  const count = kinds.map((_, i) => all.filter((t) => t.k === i).length),
    inst = (g, m, n, cast) => {
      const q = new THREE.InstancedMesh(g, m, Math.max(1, n));
      q.count = 0;
      q.frustumCulled = false;
      q.receiveShadow = !cast;
      q.castShadow = !!cast;
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(q);
      q.layers.set(cast ? 2 : 1);
      return q;
    },
    leafy = (g, m, n) => {
      const q = inst(g.clone(), m, n);
      q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3).setUsage(THREE.DynamicDrawUsage);
      q.tint = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3).setUsage(THREE.DynamicDrawUsage);
      q.geometry.setAttribute('tint', q.tint);
      return q;
    };
  const shadeL = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide }),
    shadeB = new THREE.MeshLambertMaterial(),
    depthL = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.4, side: THREE.DoubleSide });
  depthL.onBeforeCompile = (s) => {
    s.uniforms.uBare = uni.uBare;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBare; attribute vec3 leaf;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nif(uBare>.5&&vMapUv.y>.5) vMapUv.y-=.5, vMapUv.x=(vMapUv.x<.5?vMapUv.x+.5:vMapUv.x);');
  };
  const sets = kinds.map((k, i) => {
    const n = count[i],
      s = {
        near: leafy(k.leaf, k.ever ? M.nearE : M.near, n),
        mid: leafy(k.leafM, k.ever ? M.midE : M.mid, n),
        cast: inst(k.leafM, shadeL, n, 1),
      };
    s.cast.customDepthMaterial = depthL;
    if (k.wood) {
      s.woodN = inst(k.wood, M.barkN, n);
      s.woodM = inst(k.woodM, M.barkM, n);
      s.castW = inst(k.woodM, shadeB, n, 1);
    }
    return s;
  });
  const m4 = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(),
    qt = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    K = new THREE.Color(),
    K2 = new THREE.Color();
  for (const t of all) {
    const k = kinds[t.k];
    t.sx = t.r / k.r;
    t.sy = t.h / k.h;
    t.m = m4.compose(p.set(t.x, t.y, t.z), qt.setFromAxisAngle(up, t.rot), s.set(t.sx, t.sy, t.sx)).toArray(new Float32Array(16));
    t.a = new Float32Array(3);
    t.b = new Float32Array(3);
  }
  const FALL = [
    ['#b8782a', '#8f8f3a'],
    ['#a04c1e', '#b9772a'],
    ['#d0a02c', '#a9a63c'],
    ['#7f3220', '#a5572a'],
    ['#9a7434', '#7d5a2c'],
    ['#8b8a3a', '#b99a35'],
    ['#a86a2c', '#7f4a26'],
  ];
  const hsl = (c, h, sat, l) => c.setHSL(h, sat, l, THREE.SRGBColorSpace);
  const tint = (season) => {
    for (const t of all) {
      const k = kinds[t.k];
      if (t.con || k.ever) {
        hsl(K, 0.255 + t.hue * 0.07, 0.25, 0.19 * t.v + 0.03);
        hsl(K2, 0.225 + t.hue * 0.05, 0.28, 0.285 * t.v + 0.03);
        if (k.ever && !t.con) hsl(K2, 0.24, 0.42, 0.31);
      } else if (season === 'fall' && t.hue < 0.93) {
        const f = FALL[(t.hue * 7.5) | 0];
        K.set(f[0]).multiplyScalar(t.v * 0.78);
        K2.set(f[1]).multiplyScalar(t.v * 0.88);
      } else if (season === 'spring' && (t.hue > 0.72 || (k.bush && t.hue > 0.5))) {
        // in blossom: white, pink, or the magenta of a redbud
        const f = [['#d8b9c2', '#f3e4e8'], ['#e3dcd4', '#f7f3ec'], ['#b56a92', '#dda3c0']][(t.hue * 37) % 3 | 0];
        K.set(f[0]).multiplyScalar(t.v * 0.8);
        K2.set(f[1]).multiplyScalar(t.v * 0.85);
      } else if (season === 'spring') {
        hsl(K, 0.21 + t.hue * 0.04, 0.4, 0.29 * t.v + 0.03);
        hsl(K2, 0.19 + t.hue * 0.04, 0.45, 0.4 * t.v + 0.03);
      } else {
        // yellow-green through deep green, as in the campus photos
        hsl(K, 0.2 + t.hue * 0.05, 0.37, 0.235 * t.v + 0.03);
        hsl(K2, 0.18 + t.hue * 0.045, 0.42, 0.34 * t.v + 0.03);
        if (k.bush && t.hue > 0.86) K.set('#4a1f2a'), K2.set('#64303c');
        else if (k.bush && t.hue > 0.72) K.set('#626c22'), K2.set('#8a8d30');
      }
      K.toArray(t.a);
      K2.toArray(t.b);
    }
  };
  const put = (q, t, colour) => {
    const n = q.count++;
    q.instanceMatrix.array.set(t.m, n * 16);
    if (colour) {
      q.instanceColor.array.set(t.a, n * 3);
      q.tint.array.set(t.b, n * 3);
    }
  };
  const sent = (a, n) => {
    a.clearUpdateRanges();
    if (n) {
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  };
  let bare = -1,
    baked = false;
  return {
    group,
    data,
    all,
    kinds,
    // How far away the detailed trees go: much further for filming from the air
    reach(a, b) {
      near = a;
      mid = b;
      NR.set(-2, -1, near, near + band);
      MR.set(near, near + band, mid, mid + band);
      FR.set(mid, mid + band, Math.max(1e5, mid * 10), 1e6);
    },
    // view: [x, z, cos, sin] looks along (x, z), half as wide as the angle; null: all round. Trees behind the camera are left out.
    update(px, pz, view) {
      let f = 0;
      for (const q of sets) for (const k in q) if (k[0] !== 'c') q[k].count = 0;
      for (const t of all) {
        const d = Math.hypot(t.x - px, t.z - pz),
          q = sets[t.k];
        if (view && d > 30) {
          // allow for the width of the tree and for the steps you take before the next sorting
          const w = Math.min(1, (t.r + 11) / d),
            along = ((t.x - px) * view[0] + (t.z - pz) * view[1]) / d;
          if (along < view[2] * Math.sqrt(1 - w * w) - view[3] * w) continue;
        }
        if (d < near + band + 10) {
          put(q.near, t, 1);
          if (q.woodN) put(q.woodN, t);
        }
        if (d > near - 10 && d < mid + band + 10) {
          put(q.mid, t, 1);
          if (q.woodM) put(q.woodM, t);
        }
        if (d > mid - 10 && (t.k < SHRUB || d < 420)) {
          far.A.aPos.array.set([t.x, t.y - 0.1, t.z, t.hue], f * 4);
          far.A.aSize.array.set([t.r, t.h, t.k, kinds[t.k].ever ? 1 : 0], f * 4);
          far.A.aCol.array.set(t.a, f * 3);
          far.A.tint.array.set(t.b, f * 3);
          f++;
        }
      }
      far.g.instanceCount = f;
      for (const k in far.A) sent(far.A[k], f);
      for (const q of sets)
        for (const k in q) {
          if (k[0] === 'c') continue;
          const e = q[k];
          e.visible = e.count > 0;
          sent(e.instanceMatrix, e.count);
          if (e.tint) {
            sent(e.instanceColor, e.count);
            sent(e.tint, e.count);
          }
        }
    },
    casters(x, z, r) {
      for (const q of sets) for (const k in q) if (k[0] === 'c') q[k].count = 0;
      for (const t of all) {
        if (Math.abs(t.x - x) > r || Math.abs(t.z - z) > r) continue;
        put(sets[t.k].cast, t);
        if (sets[t.k].castW) put(sets[t.k].castW, t);
      }
      for (const q of sets) for (const k in q) if (k[0] === 'c') sent(q[k].instanceMatrix, q[k].count);
    },
    season(v) {
      tint(v);
      const b = v === 'winter' ? 1 : 0;
      uni.uBare.value = b;
      if (b !== bare || !baked) bake();
      bare = b;
      baked = true;
    },
  };
}
