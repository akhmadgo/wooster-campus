// Small signs of life: fallen and falling leaves in autumn, a flock on the lawn that flies up when you come close,
// crows circling, squirrels.
import * as THREE from 'three';
import { col } from './geo.js';
import { SITE_GLSL } from './render.js';
import { Part } from './parts.js';
import * as T from './textures.js';

// Terrain height at a point, exactly as the ground mesh has it. Shared with the grass.
export const LAND_GLSL = (s) => `
float hAt(ivec2 i){return texelFetch(wHgt,i,0).r;}
float land(vec2 p){vec2 q=(p-wBox.xy)/${s.toFixed(1)};ivec2 i=ivec2(floor(q));vec2 f=q-vec2(i);
  float b=hAt(i+ivec2(1,0)),c=hAt(i+ivec2(0,1));
  if(f.x+f.y<1.){float a=hAt(i);return a+(b-a)*f.x+(c-a)*f.y;} float d=hAt(i+1);return d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;

// One set of leaves wraps around the camera: most lie on the ground under trees, some drift down.
export function leaves(U, ground, coarse) {
  const size = 22,
    n = coarse ? 1100 : 4200,
    R = T.rng(12),
    // a leaf with a stalk, folded along its middle and curled at the tip
    P = [0, 0, -0.62, 0.42, 0.2, -0.1, 0, 0, 0.05, 0.3, 0.16, 0.42, 0, 0.22, 0.75, -0.3, 0.14, 0.42, -0.42, 0.24, -0.1, 0.025, 0.05, -1],
    I = [0, 1, 2, 1, 3, 2, 3, 4, 2, 4, 5, 2, 5, 6, 2, 6, 0, 2, 0, 7, 1],
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0), 3));
  g.setIndex(I);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => R()), 4));
  g.instanceCount = n;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    centre = { value: new THREE.Vector2() };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: U.uT, uCentre: centre });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 seed; uniform float uT; uniform vec2 uCentre; varying vec3 vCol;${SITE_GLSL}${LAND_GLSL(ground.s)}`)
      .replace(
        '#include <beginnormal_vertex>',
        `const float S=${size.toFixed(1)}; float id=fract(seed.w*91.7), air=step(id,.05), T=uT*(.045+.03*seed.z)+seed.w*7.;
vec2 c=seed.xy*S+air*vec2(floor(T)*7.3,floor(T)*3.1); c+=S*floor((uCentre-c)/S+.5);
float drop=fract(T), cover=texture2D(wSite,wUv(c)).b;
vec2 sway=air*vec2(sin(uT*1.6+seed.x*40.),cos(uT*1.3+seed.y*40.))*.55;
float a=seed.z*6.283+air*uT*(1.+seed.x), tilt=mix((seed.x*37.-floor(seed.x*37.)-.5)*.7,sin(uT*2.3+seed.y*30.)*1.1,air), cs=cos(a),sn=sin(a),ct=cos(tilt),st=sin(tilt);
mat3 turn=mat3(cs,0.,sn,0.,1.,0.,-sn,0.,cs)*mat3(1.,0.,0.,0.,ct,st,0.,-st,ct);
vec3 objectNormal=turn*vec3(sign(position.x)*-.35,.9,0.);`,
      )
      .replace(
        '#include <begin_vertex>',
        `float keep=step(seed.w*.9+.08,cover*1.5)*(1.-smoothstep(S*.4,S*.5,length(c-uCentre)));
float big=(.05+.035*seed.z)*keep;
c+=sway; vec3 transformed=turn*(position*vec3(1.,1.,1.))*big+vec3(c.x,land(c)+wLamp.w+.012+air*(1.-drop)*8.,c.y);
if(keep<.02) transformed=vec3(0.,-1e4,0.);
float h=fract(seed.w*17.3); vCol=(h<.3?vec3(.36,.1,.03):h<.55?vec3(.44,.2,.035):h<.8?vec3(.4,.27,.05):vec3(.2,.1,.045))*(.6+.6*seed.x)*(.75+.5*step(0.,position.x));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCol;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb=vCol;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const M = new THREE.Mesh(g, m);
  M.frustumCulled = false;
  M.receiveShadow = true;
  M.userData.follow = (x, z, yaw) => centre.value.set(x - Math.sin(yaw) * size * 0.34, z - Math.cos(yaw) * size * 0.34);
  return M;
}

const ring = (n, x, y, z, w, h) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * w, y + Math.sin((i / n) * 6.2832) * h, z]);

export function birds(ground, isGrass) {
  const root = new THREE.Group(),
    b = new Part(),
    w = new Part(),
    K = col('#4b4036'),
    belly = col('#a5512b'),
    mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // body along +z; a robin
  b.loft([ring(7, 0, 0.0, -0.17, 0.022, 0.006), ring(7, 0, 0.005, -0.08, 0.026, 0.02), ring(7, 0, 0.0, 0, 0.042, 0.04), ring(7, 0, 0.012, 0.06, 0.036, 0.038), ring(7, 0, 0.04, 0.095, 0.024, 0.026), ring(7, 0, 0.042, 0.12, 0.016, 0.018), ring(7, 0, 0.038, 0.15, 0.002, 0.002)], (i, j) => (i === 6 ? col('#c89a2e') : j > 3 && i > 0 && i < 4 ? belly : K));
  for (const s of [-1, 1]) b.beam([s * 0.015, -0.03, 0.01], [s * 0.018, -0.085, 0.02], 0.005, col('#6b5a3a'));
  w.quad([0, 0, 0.05], [0.16, 0.01, 0.03], [0.2, 0.01, -0.03], [0, 0, -0.05], [0, 1, 0], null, K);
  const N = 14,
    gb = b.geometry(),
    gw = w.geometry(),
    I = [gb, gw, gw].map((g) => {
      const q = new THREE.InstancedMesh(g, mat, N);
      q.frustumCulled = false;
      q.receiveShadow = true;
      root.add(q);
      return q;
    }),
    M = new THREE.Matrix4(),
    Wm = new THREE.Matrix4(),
    E = new THREE.Euler(),
    V = new THREE.Vector3(),
    Z = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    R = T.rng(91),
    home = [[-176, 70], [-215, -46], [-20, 78], [-140, -200]],
    B = Array.from({ length: N }, (_, i) => {
      const crow = i >= 11,
        [x, z] = home[i % home.length];
      return { crow, x: x + R() * 7, z: z + R() * 7, y: 0, a: R() * 6, t: R() * 3, fly: 0, wait: 0, s: crow ? 3.1 : 1.25, r: 26 + R() * 24, h: 42 + R() * 14, p: R() * 6.28, hx: -200 + R() * 140, hz: -60 + R() * 160 };
    });
  const land = (x, z) => ground.sample(x, z);
  const update = (dt, t, px, pz, night) => {
    root.visible = !night;
    if (night) return;
    B.forEach((q, i) => {
      let flap, x, y, z, pitch = 0, roll = 0;
      if (q.crow) {
        const a = q.p + (t * 7) / q.r;
        x = q.hx + Math.cos(a) * q.r;
        z = q.hz + Math.sin(a) * q.r;
        y = 330 + q.h + Math.sin(t * 0.3 + q.p) * 2;
        q.a = -a;
        roll = 0.22;
        flap = Math.sin(t * 0.4 + q.p * 3) > 0.2 ? Math.sin(t * 13) * 0.55 : 0.12;
      } else if (q.fly > 0) {
        q.fly = Math.max(0, q.fly - dt / q.time);
        const k = 1 - q.fly;
        x = q.x = q.ax + (q.bx - q.ax) * k;
        z = q.z = q.az + (q.bz - q.az) * k;
        const hop = Math.sin(Math.min(1, k * 1.02) * Math.PI);
        y = land(q.ax, q.az) * (1 - k) + land(q.bx, q.bz) * k + 0.1 + Math.pow(hop, 0.7) * q.top;
        pitch = -Math.cos(k * Math.PI) * 0.5;
        flap = Math.sin(t * 34 + i) * 0.95;
      } else {
        if (Math.hypot(q.x - px, q.z - pz) < 6.5) {
          // up and away from you, down on open lawn
          const from = Math.atan2(q.x - px, q.z - pz);
          for (let e = 0; e < 9; e++) {
            const a = from + (Math.random() - 0.5) * (0.8 + e * 0.5),
              d = 20 + Math.random() * 22,
              bx = q.x + Math.sin(a) * d,
              bz = q.z + Math.cos(a) * d;
            if (!isGrass(bx, bz)) continue;
            Object.assign(q, { ax: q.x, az: q.z, bx, bz, a, fly: 1, time: d / 8.5, top: 3 + Math.random() * 4 });
            break;
          }
        }
        q.wait -= dt;
        if (q.wait < 0 && !q.fly) {
          q.wait = 0.5 + Math.random() * 2.2;
          q.a += (Math.random() - 0.5) * 1.6;
          const nx = q.x + Math.sin(q.a) * 0.22,
            nz = q.z + Math.cos(q.a) * 0.22;
          if (isGrass(nx, nz)) [q.x, q.z] = [nx, nz];
        }
        x = q.x;
        z = q.z;
        pitch = q.wait < 0.35 ? 0.75 : -0.15;
        y = land(x, z) + 0.12;
        flap = null;
      }
      Q.setFromEuler(E.set(pitch, q.a, roll, 'YXZ'));
      M.compose(V.set(x, y, z), Q, Z.setScalar(q.s));
      I[0].setMatrixAt(i, M);
      for (const s of [1, -1]) {
        // folded wings lie along the back
        Wm.makeRotationFromEuler(flap == null ? E.set(0, 1.15, -0.5) : E.set(0, 0, flap));
        Wm.setPosition(0.015, 0.025, 0.02);
        if (s < 0) Wm.premultiply(MIRROR);
        I[s > 0 ? 1 : 2].setMatrixAt(i, Wm.premultiply(M));
      }
    });
    for (const q of I) q.instanceMatrix.needsUpdate = true;
  };
  return { root, update };
}
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

// Black squirrel facing +x, 25 cm without the tail
export function squirrel() {
  const s = new Part(),
    k = col('#1c1a1b'),
    x = (n, X, y, w, h) => ring(n, 0, y, X, w, h).map(([a, b]) => [X, b, a]);
  s.loft([x(8, -0.13, 0.1, 0.01, 0.01), x(8, -0.1, 0.105, 0.05, 0.055), x(8, -0.03, 0.1, 0.055, 0.06), x(8, 0.05, 0.11, 0.04, 0.045), x(8, 0.11, 0.15, 0.03, 0.036), x(8, 0.15, 0.18, 0.032, 0.034), x(8, 0.185, 0.17, 0.018, 0.02), x(8, 0.205, 0.163, 0.005, 0.006)], k, 'ab');
  for (const e of [-1, 1]) {
    s.beam([0.145, 0.2, e * 0.02], [0.14, 0.235, e * 0.026], 0.012, k);
    s.beam([0.07, 0.09, e * 0.025], [0.09, 0, e * 0.03], 0.017, k);
    s.beam([-0.08, 0.08, e * 0.035], [-0.05, 0, e * 0.045], 0.024, k);
  }
  s.rod([[-0.12, 0.09, 0, 0.018], [-0.2, 0.12, 0, 0.038], [-0.22, 0.22, 0, 0.048], [-0.19, 0.32, 0, 0.05], [-0.23, 0.39, 0, 0.04], [-0.29, 0.38, 0, 0.012]], col('#262224'), 7, 'ab');
  return s;
}
