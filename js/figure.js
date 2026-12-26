// The shapes a person is made of: head, hair, clothes, hands, shoes. Pure geometry, so that it can also run in a worker.
// Rest pose faces +z, y up, arms hanging 26 degrees out from the body. The person's left is +x.
import { smin, smax, smooth, limb, chain, egg, ring, blend, mirror, polygonise, clip, grid, tidy } from './surface.js';

// What a point is painted with; the colours themselves come from the look.
export const SLOTS = ['skin', 'hair', 'top', 'trim', 'accent', 'legs', 'shoe', 'sole', 'eye', 'iris', 'ink', 'lip', 'brow', 'sleeve', 'bag', 'hat', 'sock', 'glint', 'print'];
const SLOT = Object.fromEntries(SLOTS.map((n, i) => [n, i])),
  // how shiny each one is
  ROUGH = { skin: 0.56, hair: 0.6, top: 0.88, trim: 0.88, accent: 0.7, legs: 0.86, shoe: 0.62, sole: 0.7, eye: 0.12, iris: 0.08, ink: 0.35, lip: 0.42, brow: 0.7, sleeve: 0.8, bag: 0.75, hat: 0.9, sock: 0.9, glint: 0.1, print: 0.7 };

// --- Skeleton: name, parent, rest position ---
const A = 0.454, // arm angle from vertical
  dir = [Math.sin(A), -Math.cos(A), 0];
export const ARM = { dir, up: 0.283, fore: 0.255 },
  LEG = { up: 0.4, fore: 0.41 };
const HEAD = 1.1, // the head is modelled at life size, then enlarged a little
  NECK = 0.012, // and set this much lower
  EYE = [0.0325, 1.6495, 0.0605],
  ER = 0.0186;
const settle = (p) => {
  const k = smooth(1.47, 1.57, p[1]);
  return [p[0] * (1 + (HEAD - 1) * k), p[1] + ((p[1] - 1.565) * (HEAD - 1) - NECK) * k, p[2] + p[2] * (HEAD - 1) * k];
};
const flip = (p) => [-p[0], p[1], p[2]];
export const skeleton = (body) => {
  const sh = body === 'fem' ? [0.145, 1.384, -0.008] : [0.172, 1.392, -0.008],
    along = (t) => [sh[0] + dir[0] * t, sh[1] + dir[1] * t, sh[2]],
    el = along(ARM.up),
    wr = along(ARM.up + ARM.fore),
    hs = body === 'fem' ? 0.9 : 1,
    kn = along(ARM.up + ARM.fore + 0.085 * hs),
    md = along(ARM.up + ARM.fore + 0.12 * hs),
    hd = settle([0, 1.565, -0.004]),
    ld = settle([0, EYE[1], EYE[2]]);
  return {
    hips: [null, [0, 0.95, 0]],
    spine: ['hips', [0, 1.06, -0.005]],
    chest: ['spine', [0, 1.22, -0.012]],
    neck: ['chest', [0, 1.47, -0.018]],
    head: ['neck', hd],
    lids: ['head', ld],
    armL: ['chest', sh],
    foreL: ['armL', el],
    handL: ['foreL', wr],
    armR: ['chest', flip(sh)],
    foreR: ['armR', flip(el)],
    handR: ['foreR', flip(wr)],
    legL: ['hips', [0.09, 0.9, 0]],
    shinL: ['legL', [0.09, 0.5, 0]],
    footL: ['shinL', [0.09, 0.09, 0]],
    toeL: ['footL', [0.09, 0.022, 0.108]],
    legR: ['hips', [-0.09, 0.9, 0]],
    shinR: ['legR', [-0.09, 0.5, 0]],
    footR: ['shinR', [-0.09, 0.09, 0]],
    toeR: ['footR', [-0.09, 0.022, 0.108]],
    // the knuckles, and the middle joints of the fingers
    fingL: ['handL', kn],
    tipL: ['fingL', md],
    fingR: ['handR', flip(kn)],
    tipR: ['fingR', flip(md)],
  };
};
export const REST = skeleton('masc');
export const NAMES = Object.keys(REST);
const ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));

// --- Tools ---
const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2)),
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  RAD = Math.PI / 180;
const slope = (f, x, y, z, e = 0.002) => {
  const a = f(x + e, y, z) - f(x - e, y, z),
    b = f(x, y + e, z) - f(x, y - e, z),
    c = f(x, y, z + e) - f(x, y, z - e),
    l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
};
// Distance from o along d to the outside of a shape
const cast = (f, o, d, far = 0.3) => {
  let a = 0,
    b = far;
  for (let i = 0; i < 15; i++) {
    const m = (a + b) / 2;
    f(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m) < 0 ? (a = m) : (b = m);
  }
  return a;
};
// A knitted band round a limb or body: c on the axis, axis direction n, rows of [along the axis, out from the cloth]
const band = (f, c, n, rows, N, ribs = 0) => {
  const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 0, 1],
    d = u[0] * n[0] + u[1] * n[1] + u[2] * n[2],
    U = u.map((v, i) => v - n[i] * d),
    l = Math.hypot(...U);
  for (let i = 0; i < 3; i++) U[i] /= l;
  const W = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]],
    dirs = [],
    rad = [];
  for (let j = 0; j < N; j++) {
    const a = (j / N) * Math.PI * 2,
      q = [0, 1, 2].map((i) => U[i] * Math.cos(a) + W[i] * Math.sin(a));
    dirs.push(q);
    // step outwards to the first way out; the other leg may be behind it
    let r = 0;
    for (let i = 0; i < 60 && r < 0.3; i++) {
      const v = f(c[0] + q[0] * r, c[1] + q[1] * r, c[2] + q[2] * r);
      if (v > -0.0004) break;
      r += Math.max(0.0008, -v * 0.8);
    }
    rad.push(r);
  }
  const at = ([t, o], j) => {
    const r = rad[j] + o + (t > 0.007 ? (j % 2 ? ribs : -ribs) : 0);
    return [0, 1, 2].map((i) => c[i] + n[i] * t + dirs[j][i] * r);
  };
  return grid(
    rows.map((r) => dirs.map((_, j) => at(r, j))),
    { loop: true, from: c },
  );
};
const join = (...L) => {
  const o = { pos: [], nor: [], idx: [] };
  for (const m of L) {
    const k = o.pos.length / 3;
    for (const v of m.pos) o.pos.push(v);
    for (const v of m.nor) o.nor.push(v);
    for (const i of m.idx) o.idx.push(i + k);
  }
  return o;
};
const mirrored = (m) => {
  const q = { pos: Array.from(m.pos), nor: Array.from(m.nor), idx: [] };
  for (let i = 0; i < q.pos.length; i += 3) {
    q.pos[i] *= -1;
    q.nor[i] *= -1;
  }
  for (let i = 0; i < m.idx.length; i += 3) q.idx.push(m.idx[i], m.idx[i + 2], m.idx[i + 1]);
  return q;
};
const pair = (m) => join(m, mirrored(m));
// A round cord through points: [x, y, z, radius]
const cord = (P, N = 7, flat = 1) =>
  grid(
    P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(...t) || 1,
        T = t.map((v) => v / l),
        s = p[4] || [0, 0, 1],
        k = s[0] * T[0] + s[1] * T[1] + s[2] * T[2],
        u = s.map((v, q) => v - T[q] * k),
        m = Math.hypot(...u) || 1,
        U = u.map((v) => v / m),
        W = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
      return Array.from({ length: N }, (_, j) => {
        const g = (j / N) * Math.PI * 2;
        return [0, 1, 2].map((q) => p[q] + (U[q] * Math.cos(g) * flat + W[q] * Math.sin(g)) * p[3]);
      });
    }),
    { loop: true, from: P.map((p) => [p[0], p[1], p[2]]) },
  );
// Smooth line through a few points
const curve = (P, n) => {
  const out = [];
  for (let i = 0; i < P.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n,
        [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    }
  out.push(P[P.length - 1]);
  return out;
};

// --- The body under the clothes ---
const GIRTH = { slim: -0.007, medium: 0, broad: 0.015 };
const cache = new Map(),
  once = (k, f) => {
    if (!cache.has(k)) cache.set(k, f());
    return cache.get(k);
  };
const bodyOf = (body, build) =>
  once(`body ${body} ${build}`, () => {
    const fem = body === 'fem',
      g = GIRTH[build] ?? 0,
      SH = skeleton(body).armL[1],
      along = (t) => [SH[0] + dir[0] * t, SH[1] + dir[1] * t, SH[2]],
      armT = (x, y) => (Math.abs(x) - SH[0]) * dir[0] + (y - SH[1]) * dir[1],
      belly = Math.max(0, g) * 0.9;
    // cloth thickness e, and how loosely it hangs at the waist
    const torso = (e, loose = 0) => {
      const r = (a, b, c, k = e) => [a + k + g, b + k, c + k + g];
      return fem
        ? blend(
            [egg([0, 1.3, -0.006], r(0.126, 0.155, 0.09)), 0],
            [egg([0.056, 1.272, 0.054], r(0.05, 0.052, 0.046, e * 0.8)), 0.05],
            [egg([0, 1.11, 0.004], r(0.103 + loose, 0.15, 0.078 + loose + belly)), 0.09],
            [egg([0, 0.95, -0.006], r(0.153 + loose * 0.35, 0.1, 0.112 + loose * 0.35)), 0.08],
          )
        : blend(
            [egg([0, 1.3, 0.0], r(0.147, 0.162, 0.1)), 0],
            [egg([0.06, 1.31, 0.052], r(0.062, 0.05, 0.044)), 0.05],
            [egg([0, 1.1, 0.006], r(0.12 + loose, 0.17, 0.086 + loose + belly)), 0.09],
            [egg([0, 0.965, -0.006], r(0.143 + loose * 0.35, 0.09, 0.108 + loose * 0.35)), 0.08],
          );
    };
    const sx = SH[0] - 0.03,
      shoulders = (e) =>
        blend(
          [limb([0, 1.392, -0.014], [sx, SH[1] - 0.008, -0.012], 0.05 + e, (fem ? 0.039 : 0.045) + e), 0],
          [limb([0.015, fem ? 1.446 : 1.452, -0.024], [sx - 0.02, SH[1] + 0.018, -0.018], (fem ? 0.032 : 0.037) + e * 0.7, 0.025 + e * 0.7), 0.05],
        );
    const k = fem ? 0.84 : 1,
      arm = (e) => chain(...[[0, 0.048], [0.11, 0.045], [0.2, 0.042], [ARM.up, 0.036], [ARM.up + 0.07, 0.0375], [ARM.up + 0.16, 0.031], [ARM.up + ARM.fore, 0.0255]].map(([t, r]) => [along(t), r * k + g * 0.4 + (typeof e === 'function' ? e(t) : e)]));
    // legs: skin level, e extra
    const leg = (e) => {
      const q = (fem ? 1.02 : 1),
        E = typeof e === 'function' ? e : () => e;
      return chain(...[[0.9, 0.083 * 0.98, 0.081, 0], [0.8, 0.077, 0.085, 0.004], [0.62, 0.06, 0.088, 0.006], [0.5, 0.0495, 0.089, 0.008], [0.4, 0.0505, 0.09, -0.004], [0.32, 0.0485, 0.09, -0.01], [0.18, 0.0355, 0.09, -0.008], [0.09, 0.034, 0.09, -0.006]].map(([y, r, x, z]) => [[x, y, z], r * q + g * 0.5 * smooth(0.3, 0.9, y) + E(y)]));
    };
    const seat = (e) =>
      blend([egg([0, 0.965, -0.004], [(fem ? 0.146 : 0.134) + e + g, 0.1, (fem ? 0.1 : 0.096) + e + g]), 0], [egg([0.066, 0.905, -0.034], [0.07 + e + g * 0.5, 0.09, (fem ? 0.078 : 0.069) + e + g * 0.5]), 0.05]);
    const core = torso(0.01, 0.01),
      tube = arm(0.01);
    const spineW = (y, out, w = 1) => {
      const h = 1 - smooth(0.95, 1.08, y),
        c = smooth(1.08, 1.26, y);
      out.push(['hips', h * w], ['spine', Math.max(0, 1 - h - c) * w], ['chest', c * w]);
    };
    // cloth over the hips gives way to the thighs
    const low = (x, y, z, o, spine, w = 1, from = 0.97, all = 0.75, mid = 0.05) => {
      const k = y < from ? smooth(from, 0.84, y) * all : 0,
        l = smooth(-mid, mid, x);
      spine(y, o, w * (1 - k));
      if (k) o.push(['legL', w * k * l], ['legR', w * k * (1 - l)]);
    };
    // own, sleeve: the cloth itself without its sleeves, and the sleeve. A wide coat hangs close to the arm but does not move with it
    const topBind = (own, sleeve, k0, k1) => (x, y, z, o) => {
        const S = x > 0 ? 'L' : 'R',
          ax = Math.abs(x),
          t = armT(x, y),
          a = smooth(k0, k1, own(ax, y, z) - sleeve(ax, y, z)) * smooth(-0.07, 0.07, t) * smooth(SH[0] - 0.11, SH[0] - 0.02, ax),
          f = smooth(ARM.up - 0.05, ARM.up + 0.05, t);
        low(x, y, z, o, spineW, 1 - a, 1.0, 0.6, 0.15);
        o.push(['arm' + S, a * (1 - f)], ['fore' + S, a * f]);
      };
    const bind = {
      top: topBind(core, tube, -0.045, 0.045),
      sleeve(x, y, z, o) {
        const S = x > 0 ? 'L' : 'R',
          f = smooth(ARM.up - 0.05, ARM.up + 0.05, armT(x, y));
        o.push(['arm' + S, 1 - f], ['fore' + S, f]);
      },
      hem: (x, y, z, o) => low(x, y, z, o, spineW, 1, 1.0, 0.6, 0.15),
      chest(x, y, z, o) {
        o.push(['chest', 1]);
      },
    };
    return { fem, g, SH, along, armT, torso, shoulders, arm, leg, seat, bind, topBind };
  });

const legBind = (x, y, z, o, soft = 0) => {
  const l = smooth(-0.012 - soft, 0.012 + soft, x),
    th = smooth(0.985, 0.83, y) * (1 - soft * 2.2),
    sh = smooth(0.555, 0.445, y),
    ft = smooth(0.12, 0.07, y) * 0.35;
  o.push(['hips', 1 - th]);
  for (const [S, w] of [
    ['L', l],
    ['R', 1 - l],
  ])
    o.push(['leg' + S, w * th * (1 - sh)], ['shin' + S, w * th * sh * (1 - ft)], ['foot' + S, w * th * sh * ft]);
};
const shoeBind = (x, y, z, o) => {
  const S = x > 0 ? 'L' : 'R',
    t = smooth(0.085, 0.13, z),
    s = smooth(0.09, 0.14, y) * 0.7;
  o.push(['foot' + S, (1 - t) * (1 - s)], ['toe' + S, t], ['shin' + S, (1 - t) * s]);
};
const headBind = (x, y, z, o) => {
  const h = smooth(1.5, 1.6, y + z * 0.35),
    c = smooth(1.5, 1.44, y);
  o.push(['head', h * (1 - c)], ['neck', (1 - h) * (1 - c)], ['chest', c]);
};
const only = (b) => (x, y, z, o) => o.push([b, 1]);
const hairBind = (x, y, z, o) => {
  const c = smooth(1.55, 1.4, y);
  o.push(['head', 1 - c], ['chest', c]);
};
const scarfBind = (x, y, z, o) => {
  const h = smooth(1.5, 1.6, y),
    c = smooth(1.52, 1.44, y);
  o.push(['head', h * (1 - c)], ['neck', Math.max(0, 1 - h - c)], ['chest', c]);
};

// --- Clothes for the upper body ---
const TOPS = {
  // e cloth thickness, loose at the waist, hem height, cuff: where the sleeve ends along the arm, sl: extra room in the sleeve
  hoodie: { e: 0.016, loose: 0.022, hem: 0.935, cuff: 0.5, sl: (t) => 0.0125 + 0.005 * smooth(0.3, 0.46, t), rib: 1 },
  crew: { e: 0.014, loose: 0.02, hem: 0.935, cuff: 0.5, sl: (t) => 0.011 + 0.005 * smooth(0.3, 0.46, t), rib: 1 },
  tee: { e: 0.009, loose: 0.02, hem: 0.885, cuff: 0.185, sl: (t) => 0.008 + 0.013 * smooth(0.02, 0.18, t) },
  jacket: { e: 0.019, loose: 0.026, hem: 0.945, cuff: 0.5, sl: (t) => 0.0155 + 0.006 * smooth(0.3, 0.46, t), rib: 1 },
  coat: { e: 0.034, loose: 0.028, hem: 0.835, cuff: 0.515, sl: (t) => 0.026 - 0.004 * smooth(0.36, 0.5, t) },
};
const HOLE = (fem) => limb([0, 1.4, -0.012], [0, 1.6, -0.03], fem ? 0.053 : 0.061, fem ? 0.053 : 0.061);
const topField = (type, body, build, arms = true) =>
  once(`top ${type} ${body} ${build} ${arms}`, () => {
    const B = bodyOf(body, build),
      T = TOPS[type],
      core = B.torso(T.e, T.loose),
      sh = B.shoulders(T.e),
      sleeve = B.arm(T.sl),
      { armT } = B,
      hood = blend([ring([0, 1.463, -0.014], 0.08, 0.086, 0.0175, 0.4), 0], [egg([0, 1.408, -0.104], [0.092, 0.07, 0.036]), 0.05]),
      collar = type === 'coat' ? ring([0, 1.478, -0.01], 0.07, 0.076, 0.02, 0.25) : null,
      drape = (y) => mix(B.fem ? 0.102 : 0.122, 0.178, smooth(1.18, 0.93, y)),
      shift = B.SH[0] - 0.172;
    return mirror((x, y, z) => {
      let d = smin(core(x, y, z), sh(x, y, z), 0.06);
      // below the waist the cloth hangs down instead of following the body in
      if (y < 1.2) {
        const w = drape(y) + T.e + B.g * 0.6,
          k = w * 0.655,
          r = ((x / w) ** 2.5 + (Math.abs(z + 0.008) / k) ** 2.5) ** 0.4;
        d = smin(d, Math.max((r - 1) * 0.13, y - 1.12), 0.05);
      }
      if (arms) d = smin(d, sleeve(x, y, z), 0.035);
      if (type === 'hoodie') {
        d = smin(d, hood(x, y, z), 0.022);
        // pocket
        const w = 0.108 - Math.max(0, y - 1.02) * 0.55,
          front = cloth(x, y);
        if (z > 0) d -= 0.0055 * smooth(0.006, -0.006, Math.max(Math.abs(x) - w, Math.abs(y - 1.03) - 0.056)) * front;
      }
      if (collar) d = smin(d, collar(x, y, z), 0.02);
      const t = armT(x, y, z);
      if (type === 'coat') {
        // quilting
        if (x > B.SH[0] && t > 0.02) d += 0.0075 * bump(((t / 0.085) % 1) - 0.5, 0, 0.13);
        else if (y < 1.42) d += 0.0085 * bump((((y - 0.83) / 0.096) % 1) - 0.5, 0, 0.11) * smooth(1.42, 1.38, y);
      } else if (x > 0.17 + shift && t > 0.1) {
        // folds: inside the elbow and piled up above the cuff
        d -= 0.0024 * Math.sin(t * 120 + z * 80) * bump(t, ARM.up, 0.06) * (0.5 + 0.5 * smooth(-0.03, 0.03, z));
        if (T.rib) d -= 0.0032 * Math.sin(t * 135 + z * 45 + x * 20) * bump(t, 0.45, 0.045);
      } else {
        const a = Math.atan2(z, x);
        if (T.rib) d -= 0.0034 * Math.sin(y * 105 + Math.sin(a * 3) * 2.2) * bump(y, 0.99, 0.04) * (0.6 + 0.4 * Math.cos(a * 2));
        else d -= 0.003 * Math.sin(a * 9 + Math.sin(y * 14)) * smooth(1.12, 0.92, y);
        d -= 0.0032 * Math.sin((y - x * 0.9) * 74) * bump(x, 0.14 + shift, 0.045) * bump(y, 1.25, 0.07);
        if (type === 'jacket' && z > 0) d += 0.004 * bump(x, 0, 0.004);
      }
      return d;
    });
  });
const cloth = (x, y) => smooth(0.97, 0.985, y) * (x < 0.12 ? 1 : 0);

// --- Clothes for the legs ---
const LOWS = {
  jeans: { e: (y) => 0.0095 + 0.017 * smooth(0.45, 0.12, y), to: 0.082 },
  slacks: { e: (y) => 0.014 + 0.026 * smooth(0.55, 0.12, y), to: 0.07 },
  leggings: { e: () => 0.0035, to: 0.098 },
  shorts: { e: (y) => 0.0095 + 0.021 * smooth(0.85, 0.58, y), to: 0.575 },
  skirt: { e: () => 0.01, to: 0.56 },
};
const lowField = (type, body, build) =>
  once(`low ${type} ${body} ${build}`, () => {
    const B = bodyOf(body, build),
      e = LOWS[type].e,
      seat = B.seat(e(0.95)),
      leg = B.leg(e);
    if (type === 'skirt')
      return (x, y, z) => {
        const k = smooth(0.89, 0.56, y),
          a = Math.atan2(z, x),
          w = 0.152 + B.g + 0.075 * k,
          s = (Math.hypot(x / w, z / (w * 0.8)) - 1) * w * 0.85 - (0.007 * Math.sin(a * 13) + 0.003 * Math.sin(a * 29 + 1)) * k;
        return smin(seat(Math.abs(x), y, z), Math.max(s, y - 0.96), 0.03);
      };
    return mirror((x, y, z) => {
      let d = smin(seat(x, y, z), leg(x, y, z), 0.04);
      if (type !== 'leggings') {
        const a = Math.atan2(z, x - 0.09);
        d -= 0.0024 * Math.sin(y * 120 + Math.sin(a) * 3) * bump(y, 0.5, 0.05) * smooth(0.02, -0.03, z);
        if (type === 'jeans' || type === 'slacks') d -= 0.0036 * Math.sin(y * 150 + Math.sin(a + 0.6) * 2.4) * bump(y, 0.12, 0.035);
        d -= 0.0032 * Math.sin((y + x * 1.1) * 90) * bump(y, 0.86, 0.045) * smooth(0, 0.05, z);
        if (type === 'jeans') d -= 0.0014 * bump(z + 0.004, 0, 0.004) * smooth(0.12, 0.13, x); // outer seam
      }
      return smax(d, 0.003 - x, 0.006);
    });
  });

// --- Shoes ---
const FX = 0.092;
const shoeField = mirror((x, y, z) => {
  x -= z > 0 ? z * 0.05 : 0;
  const d = blend(
    [egg([FX, 0.058, -0.036], [0.036, 0.05, 0.043]), 0],
    [limb([FX, 0.075, -0.016], [FX, 0.098, -0.01], 0.037, 0.038), 0.02],
    [limb([FX, 0.064, 0.0], [FX, 0.043, 0.1], 0.0385, 0.031), 0.03],
    [egg([FX, 0.037, 0.12], [0.04, 0.029, 0.052]), 0.03],
  )(x, y, z);
  return d;
});
const shoes = (c) => {
  const cell = Math.min(0.0085 * c, 0.034),
    up = clip(polygonise(shoeField, [-0.16, 0.0, -0.1, 0.16, 0.17, 0.2], cell), (x, y) => 0.024 - y),
    // the outline of the foot seen from above, from heel to toe
    foot = [
      [-0.079, 0.0],
      [-0.076, 0.019],
      [-0.062, 0.031],
      [-0.035, 0.036],
      [0.0, 0.034],
      [0.04, 0.036],
      [0.08, 0.0425],
      [0.115, 0.043],
      [0.145, 0.036],
      [0.165, 0.021],
      [0.172, 0.0],
    ],
    O = [...foot.map(([z, w]) => [w, z]), ...foot.slice(1, -1).reverse().map(([z, w]) => [-w, z])].filter((_, i) => c < 3 || i % 2 === 0),
    row = (y, k) => O.map(([w, z]) => [FX + w * k + Math.max(0, z) * 0.05, y + Math.max(0, z - 0.11) ** 1.5 * 0.55, 0.045 + (z - 0.045) * (1 + (k - 1) * 0.5)]),
    sole = grid(c < 3 ? [row(0.0, 0.05), row(0.0, 0.94), row(0.004, 1.0), row(0.022, 1.03), row(0.029, 1.0), row(0.03, 0.8)] : [row(0.0, 0.96), row(0.024, 1.03), row(0.03, 0.8)], { loop: true, from: [FX, 0.014, 0.045] });
  const out = [
    { slot: 'shoe', bind: shoeBind, field: shoeField, ...up },
    { slot: 'sole', bind: shoeBind, ...pair(sole) },
  ];
  if (c < 1.4) {
    // laces and a cap over the toes
    const L = [];
    for (let i = 0; i < 4; i++) {
      const z = 0.03 + i * 0.016,
        P = [];
      for (let k = -4; k <= 4; k++) {
        const X = FX + k * 0.0052,
          Z = z + Math.abs(k) * 0.0006,
          h = cast((a, y) => shoeField(a, y, Z), [X, 0.05, 0], [0, 1, 0], 0.09);
        P.push([X, 0.05 + h + 0.0004, Z, 0.0024, [0, 1, 0]]);
      }
      L.push(cord(P, 5));
    }
    out.push({ slot: 'sole', bind: shoeBind, ...pair(join(...L)) });
  }
  return out;
};

// --- Hands, modelled hanging straight down, palm toward the body, thumb forward ---
const handShape = blend(
  [egg([0, -0.05, 0.001], [0.0132, 0.048, 0.0385]), 0],
  [limb([0, 0.035, 0], [0, -0.02, 0], 0.0235, 0.021), 0.02],
  // thumb
  [limb([-0.002, -0.02, 0.022], [-0.01, -0.056, 0.05], 0.0125, 0.0102), 0.014],
  [limb([-0.01, -0.056, 0.05], [-0.014, -0.086, 0.058], 0.0102, 0.0082), 0.004],
  // four fingers, a little apart, each in two pieces: place across the hand, start, length, thickness
  ...[
    [0.0305, -0.083, 0.063, 0.0082],
    [0.0104, -0.088, 0.07, 0.0085],
    [-0.0098, -0.0855, 0.065, 0.0081],
    [-0.0288, -0.078, 0.052, 0.0072],
  ].flatMap(([z, y, l, r]) => [
    [limb([0, y + 0.012, z * 0.94], [-0.006, y - l * 0.5, z * 1.1], r + 0.0006, r), 0.0035],
    [limb([-0.006, y - l * 0.5, z * 1.1], [-0.02, y - l * 0.95, z * 1.17], r, r - 0.0014), 0.0025],
  ]),
);
const hands = (body, c) => {
  const B = bodyOf(body, 'medium'),
    wr = B.along(ARM.up + ARM.fore),
    k = B.fem ? 0.9 : 1,
    cs = Math.cos(-A),
    sn = Math.sin(-A),
    f = mirror((x, y, z) => {
      x = (x - wr[0]) / k;
      y = (y - wr[1]) / k;
      z = (z - wr[2]) / k;
      return handShape(x * cs - y * sn, x * sn + y * cs, z) * k;
    }),
    bind = (x, y, z, o) => {
      const S = x > 0 ? 'L' : 'R',
        t = B.armT(x, y),
        h = smooth(0.515, 0.55, t),
        d = (t - ARM.up - ARM.fore) / k,
        own = z / k < 0.0435 ? 1 : 0, // the thumb stays with the palm
        g = smooth(0.076, 0.094, d) * own,
        m = smooth(0.111, 0.129, d) * own;
      if (g > 0) o.push(['tip' + S, m], ['fing' + S, g - m], ['hand' + S, 1 - g]);
      else o.push(['hand' + S, h], ['fore' + S, 1 - h]);
    };
  const tint = (x, y, z) => (B.armT(x, y) > 0.64 ? [1.02, 0.9, 0.87] : [1, 1, 1]);
  // from afar a slightly swollen hand, so that coarse steps do not lose the fingers
  if (c > 3) return [{ slot: 'skin', bind, field: f, tint, ...(c > 6 ? polygonise((x, y, z) => f(x, y, z) - 0.005, [-0.53, 0.68, -0.06, 0.53, 0.97, 0.08], 0.024) : polygonise(f, [-0.53, 0.68, -0.06, 0.53, 0.97, 0.08], 0.0056 * 2.4)) }];
  // close by, fine enough to see between the fingers
  const cell = c < 1.5 ? 0.0033 : 0.0044;
  return [-1, 1].map((s) => ({ slot: 'skin', bind, field: f, tint, ...polygonise(f, s < 0 ? [-0.53, 0.68, -0.06, -0.28, 0.97, 0.085] : [0.28, 0.68, -0.06, 0.53, 0.97, 0.085], cell) }));
};

// --- Head ---
const FACE = {
  masc: { jaw: 0.0455, jawY: 1.603, jr: 0.0195, chin: [0.0215, 0.0165, 0.0175], chinY: 1.561, brow: 0.0066, nose: 0.86, neck: [0.049, 0.0435], mouth: 0.0205, lipU: 0.005, lipL: 0.0068, open: [23, 18], lash: 0.0012, tall: 0.0042 },
  fem: { jaw: 0.039, jawY: 1.606, jr: 0.0175, chin: [0.017, 0.0145, 0.0155], chinY: 1.5645, brow: 0.0045, nose: 0.74, neck: [0.041, 0.0355], mouth: 0.0185, lipU: 0.0059, lipL: 0.0076, open: [26, 19], lash: 0.0019, tall: 0.0031 },
};
const headField = (body) =>
  once('head ' + body, () => {
    const F = FACE[body],
      n = F.nose,
      skull = blend(
        [egg([0, 1.673, -0.008], [0.0752, 0.0875, 0.0935]), 0],
        [egg([0, 1.617, 0.019], [0.0565, 0.066, 0.063]), 0.045],
        [limb([F.jaw, F.jawY, 0.0], [0.012, F.chinY + 0.001, 0.057], F.jr, 0.0165), 0.035],
        [egg([0, F.chinY, 0.061], F.chin), 0.025],
        [egg([0.037, 1.622, 0.045], [0.0255, 0.021, 0.024]), 0.032],
        [egg([0, 1.59, 0.0635], [0.029, 0.02, 0.0185]), 0.03],
        [limb([0.006, 1.6715, 0.0765], [0.04, 1.6735, 0.0645], F.brow, F.brow - 0.001), 0.024],
      ),
      neck = limb([0, 1.42, -0.022], [0, 1.585, -0.012], F.neck[0], F.neck[1]),
      eyes = egg([EYE[0], 1.6505, 0.092], [0.0225, 0.0135, 0.0165]),
      bridge = limb([0, 1.655, 0.0765], [0, 1.625, 0.0935], 0.0062 * n, 0.0082 * n),
      tip = egg([0, 1.6215, 0.0935 + 0.004 * n], [0.0112 * n, 0.0094 * n, 0.0098]),
      wing = egg([0.0108 * n, 1.619, 0.0855], [0.0066 * n, 0.006, 0.0085]);
    return mirror((x, y, z) => {
      let d = smin(skull(x, y, z), neck(x, y, z), 0.026);
      if (z > 0.02 && y > 1.53 && y < 1.7) {
        d = smax(d, -eyes(x, y, z), 0.014);
        d = smin(d, bridge(x, y, z), 0.014);
        d = smin(d, tip(x, y, z), 0.008);
        d = smin(d, wing(x, y, z), 0.006);
      }
      if (x > 0.05 && y > 1.58) d = smin(d, ear(x, y, z), 0.007);
      return d;
    });
  });
const ear = (x, y, z) => {
  const f = egg([0.077, 1.6425, -0.014], [0.008, 0.0255, 0.016], 0.2)(x, y, z);
  return smax(f, -egg([0.0865, 1.6445, -0.0095], [0.0075, 0.0165, 0.0095], 0.2)(x, y, z), 0.003);
};
// A piece of the eyeball or lid: angles sideways and up, in degrees
const onEye = (r, a, b) => {
  const c = Math.cos(b * RAD);
  return [EYE[0] + r * Math.sin(a * RAD) * c, EYE[1] + r * Math.sin(b * RAD), EYE[2] + r * Math.cos(a * RAD) * c];
};
const cap = (r, a0, b0, from, to, n) => {
  const rows = [from, (from + to) / 2, to].map((q) => Array.from({ length: n }, (_, j) => onEye(r, a0 + q * Math.cos((j / n) * 6.2832), b0 + q * Math.sin((j / n) * 6.2832))));
  return grid(rows, { loop: true, from: EYE });
};
const WIDE = 64; // half the width of the eye opening, degrees
const eyeParts = (body, c) => {
  const F = FACE[body],
    out = [],
    n = c < 1.4 ? 28 : 12,
    m = c < 1.4 ? 26 : 12,
    add = (slot, bind, g, tint) => out.push({ slot, bind, tint, ...pair(g) }),
    h = only('head');
  // eyeball, darker under the upper lid
  add('eye', h, grid(Array.from({ length: c < 1.4 ? 12 : 6 }, (_, i, N = c < 1.4 ? 11 : 5) => Array.from({ length: m }, (_, j) => onEye(ER, -80 + (160 * j) / (m - 1), -60 + (120 * i) / N))), { from: EYE }), (x, y) => {
    const k = mix(1, 0.62, smooth(EYE[1] + 0.001, EYE[1] + 0.0065, y));
    return [k, k, k];
  });
  add('ink', h, cap(ER + 0.0005, 0, -1, 0.01, 11, n));
  add('iris', h, cap(ER + 0.0004, 0, -1, 10.5, 21, n), (x, y) => {
    const k = mix(1.5, 0.75, smooth(EYE[1] - 0.005, EYE[1] + 0.004, y));
    return [k, k, k];
  });
  add('iris', h, cap(ER + 0.0004, 0, -1, 21, 25.5, n), () => [0.42, 0.42, 0.42]);
  // the same light in both eyes
  out.push({ slot: 'glint', bind: h, ...join(...[1, -1].map((s) => {
    const g = cap(ER + 0.0008, 9 * s, 9, 0.01, 4.2, 10);
    return s > 0 ? g : mirrored(g);
  })) });
  const mid = (a) => 1.5 + 2.5 * (a / WIDE), // the outer corner sits a little higher
    arc = (a, p) => Math.max(0, 1 - (Math.abs(a - (a < 0 ? 0 : 0)) / WIDE) ** 2.1) ** p,
    U = (a) => mid(a) + F.open[0] * arc(a - 0, 0.62),
    D = (a) => mid(a) - F.open[1] * arc(a, 0.75),
    col = Array.from({ length: m }, (_, j) => -88 + (176 * j) / (m - 1)),
    patch = (rows) => grid(rows.map((f) => col.map(f)), { from: EYE }),
    R = ER + 0.0015,
    w = (F.lash / ER / RAD) * 1.05,
    lash = (a) => w * (0.55 + 0.45 * smooth(-60, 30, a)) * smooth(WIDE + 8, WIDE - 4, Math.abs(a));
  add('ink', only('lids'), patch([(a) => onEye(ER + 0.0002, a, U(a) + 1.5), (a) => onEye(R + 0.0009, a, U(a)), (a) => onEye(R + 0.0009, a, U(a) + lash(a)), (a) => onEye(R - 0.0002, a, U(a) + lash(a) + 0.4)]));
  const skinTint = (x, y) => {
    const k = smooth(0.006, 0.016, y - EYE[1]);
    return [mix(1.0, 0.9, k), mix(0.93, 0.74, k), mix(0.9, 0.7, k)];
  };
  add('skin', only('lids'), patch([0, 6, 14, 26, 42, 62, 88].map((q) => (a) => onEye(R, a, Math.max(U(a) + lash(a) * 0.9, Math.min(118, U(a) + lash(a) + q * 1.1))))), skinTint);
  add('skin', h, patch([(a) => onEye(ER, a, D(a) + 1), (a) => onEye(ER + 0.0006, a, D(a)), ...[5, 14, 28, 50].map((q) => (a) => onEye(ER + 0.0007, a, D(a) - q))]), () => [0.99, 0.91, 0.89]);
  return out;
};
const head = (body, c) => {
  const f = headField(body),
    F = FACE[body],
    out = [],
    fine = c < 1.4,
    on = (x, y) => [x, y, cast(f, [x, y, 0.02], [0, 0, 1], 0.12) + 0.02];
  out.push({
    slot: 'skin',
    bind: headBind,
    field: f,
    tint(x, y, z) {
      x = Math.abs(x);
      // blood shows on cheeks, nose, ears; a little shade under the jaw and round the eyes
      const w = 0.75 * bump(Math.hypot(x - 0.041, (y - 1.619) * 1.2), 0, 0.021) * smooth(0.03, 0.06, z) + 0.4 * bump(Math.hypot(x, y - 1.6185), 0, 0.012) * smooth(0.085, 0.1, z) + 0.5 * smooth(0.074, 0.082, x) * smooth(1.6, 1.62, y),
        s = 0.1 * bump(Math.hypot(x - EYE[0], (y - 1.6535) * 1.5), 0, 0.017) * smooth(0.05, 0.07, z) + 0.13 * bump(Math.hypot(x, y - 1.6115), 0, 0.009) * smooth(0.075, 0.085, z);
      return [1 - s * 0.8, 1 - 0.2 * w - s, 1 - 0.22 * w - s];
    },
    ...clip(polygonise(f, [-0.1, 1.37, -0.12, 0.1, 1.78, 0.13], fine ? 0.0044 * c : 0.0044 * Math.min(c, c > 6 ? 5.5 : 4)), (x, y) => 1.395 - y),
  });
  if (c > 3) {
    // from afar: dark eyes and brows are enough
    for (const [slot, x, y, w, h] of [['ink', 0.0325, 1.6495, 0.01, 0.007], ['brow', 0.0325, 1.679, 0.017, 0.004], ['lip', 0.0, 1.586, 0.017, 0.004]]) {
      const P = [-1, 0, 1].map((j) => [-1, 0, 1].map((i) => on(x + i * w, y + j * h)).map((p) => [p[0], p[1], p[2] + 0.0015]));
      const g = grid(P, { from: [0, 1.65, 0] });
      out.push({ slot, bind: headBind, ...(x ? pair(g) : g) });
    }
    return out;
  }
  out.push(...eyeParts(body, c));
  // eyebrows
  const T = F.tall,
    fem = body === 'fem',
    bp = curve(
      [
        [0.0145, fem ? 1.6775 : 1.6755, T * 0.8],
        [0.0245, fem ? 1.6812 : 1.6788, T],
        [0.0375, fem ? 1.6828 : 1.6798, T * 0.85],
        [0.0515, fem ? 1.677 : 1.6745, T * 0.3],
      ],
      fine ? 5 : 2,
    ).map(([x, y, r]) => {
      const p = on(x, y),
        s = slope(f, ...p);
      return [p[0] + s[0] * 0.0004, p[1] + s[1] * 0.0004, p[2] + s[2] * 0.0004, r, s];
    });
  out.push({ slot: 'brow', bind: headBind, ...pair(cord(bp, fine ? 9 : 6, 0.42)) });
  // lips, with a slight smile
  const W = F.mouth,
    yl = (s) => 1.5862 + 0.0021 * s * s - 0.0005 * Math.cos(s * 9) * (1 - s * s),
    hu = (s) => F.lipU * (1 - s * s) ** 0.62 * (1 - 0.2 * bump(s, 0, 0.14)),
    hl = (s) => F.lipL * (1 - s * s) ** 0.6,
    S = Array.from({ length: fine ? 25 : 11 }, (_, i, N = fine ? 24 : 10) => Math.sin(((i / N) * 2 - 1) * 1.55)),
    lipRow = (h, sg) => (t, up) => S.map((s) => {
      const p = on(s * W, yl(s) + sg * h(s) * t);
      p[2] += up * Math.sqrt(1 - s * s * 0.96) - 0.0003;
      return p;
    }),
    a = lipRow(hu, 1),
    b = lipRow(hl, -1),
    from = [0, 1.6, 0];
  out.push({ slot: 'lip', bind: headBind, ...grid([a(1, 0), a(0.75, 0.0011), a(0.4, 0.0019), a(0.1, 0.0014), a(0, 0.0002)], { from }) });
  out.push({ slot: 'lip', bind: headBind, tint: () => [1.06, 1.06, 1.06], ...grid([b(0, 0.0002), b(0.12, 0.0016), b(0.45, 0.0027), b(0.8, 0.0014), b(1, -0.0002)], { from }) });
  const line = S.map((s) => {
    const p = on(s * W * 1.05, yl(s));
    return [p[0], p[1], p[2] + 0.0009 * Math.sqrt(1 - s * s * 0.96), 0.00095 * (1 - 0.55 * s * s)];
  });
  out.push({ slot: 'lip', bind: headBind, tint: () => [0.3, 0.24, 0.24], ...cord(line, 5) });
  if (fine) {
    // nostrils
    const N = F.nose,
      q = grid([0.01, 1].map((k) => Array.from({ length: 10 }, (_, j) => {
        const g = (j / 10) * 6.2832,
          x = 0.0062 * N + Math.cos(g) * 0.0029 * k * N,
          z = 0.0915 + Math.sin(g) * 0.0034 * k + 0.0015;
        return [x, 1.625 - cast((X, y, Z) => f(X, y, Z), [x, 1.625, z], [0, -1, 0], 0.03) - 0.0003, z];
      })), { loop: true, from: [0.006, 1.633, 0.09] });
    out.push({ slot: 'skin', bind: headBind, tint: () => [0.42, 0.28, 0.26], ...pair(q) });
  }
  return out;
};

// --- Hair ---
// How far inside the hair a point on the head is: 0 on the hairline, growing toward the crown.
const line = (x, y, z, { front = 1.716, nape = 1.578, over = 0, temple = 0 } = {}) => {
  x = Math.abs(x);
  const face = smax(y - (front - 2.6 * x * x), 0.011 + 0.033 * smooth(1.635, 1.7, y) + 0.012 * smooth(1.7, 1.725, y) - temple - z, 0.014),
    ears = mix(mix(nape, 1.667 - over, smooth(-0.05, -0.036, z)), 1.632 - over * 0.6, smooth(0.0, 0.009, z));
  return smin(face, y - ears, 0.008);
};
const shell = (g, x, y, z) => egg([0, 1.676, -0.01], [0.0755 + g, 0.088 + g, 0.0945 + g])(x, y, z);
// Locks run out from the crown
const locks = (x, y, z, n, seed = 0) => {
  const a = Math.atan2(x - 0.012, z + 0.05);
  return Math.sin(a * n + seed + Math.sin(a * 3.1 + y * 25) * 1.6 + y * 14);
};
const grown = (thick, w = 0.02) => (x, y, z, m) => -0.007 + (0.007 + thick(x, y, z)) * smooth(-0.004, w, m);
const up = (y, a = 1.665, b = 1.745) => smooth(a, b, y);
const HAIR = {
  short(x, y, z) {
    const m = line(x, y, z),
      t = up(y),
      g = grown(() => 0.0045 + 0.0145 * t + 0.009 * bump(x - 0.012, 0, 0.05) * t * smooth(-0.03, 0.05, z), 0.03)(x, y, z, m);
    return shell(g, x, y, z) - 0.0026 * t * locks(x + z * 0.35, y, z * 0.8, 17) - 0.0009 * locks(x, y, z, 44) * (0.4 + t);
  },
  wavy(x, y, z) {
    const m = line(x, y, z, { over: 0.034, nape: 1.553, front: 1.712 }),
      t = up(y, 1.62, 1.74),
      g = grown(() => 0.014 + 0.013 * t + 0.008 * smooth(0.01, 0.07, z) * t, 0.022)(x, y, z, m);
    return shell(g, x, y, z) - 0.0044 * locks(x + z * 0.4, y, z, 11, y * 30) - 0.0012 * locks(x, y, z, 31);
  },
  buzz: (x, y, z) => shell(grown(() => 0.0035, 0.012)(x, y, z, line(x, y, z, { front: 1.719 })), x, y, z),
  curls(x, y, z) {
    const n = Math.sin(x * 128 + 1) * Math.sin(y * 121) * Math.sin(z * 124 + 2) + 0.55 * Math.sin(x * 212 + y * 60) * Math.sin(y * 205 + 1) * Math.sin(z * 198),
      t = up(y, 1.65, 1.74),
      m = line(x, y, z, { over: 0.008, nape: 1.572 });
    return shell(grown(() => 0.01 + 0.023 * t, 0.02)(x, y, z, m), x, y, z) - (0.002 + 0.0065 * t) * n * smooth(0, 0.02, m);
  },
  afro(x, y, z) {
    const n = Math.sin(x * 190 + 1) * Math.sin(y * 184) * Math.sin(z * 187 + 2),
      m = line(x, y, z, { over: 0.014, nape: 1.57, temple: -0.004 });
    return shell(grown(() => 0.052 + 0.01 * up(y), 0.034)(x, y, z, m), x, y, z) - 0.0042 * n * smooth(0, 0.02, m);
  },
  bob: (() => {
    const side = chain([[0.062, 1.7, 0.012], 0.026], [[0.074, 1.63, 0.012], 0.0235], [[0.071, 1.555, 0.02], 0.021], [[0.064, 1.537, 0.026], 0.012]),
      back = egg([0, 1.605, -0.052], [0.081, 0.075, 0.054]);
    return (x, y, z) => {
      const ax = Math.abs(x),
        m = line(x, y, z, { over: 0.08, nape: 1.5, front: 1.719 });
      let d = shell(grown(() => 0.0155, 0.016)(x, y, z, m), x, y, z);
      d = smin(d, smin(side(ax, y, z), back(ax, y, z), 0.03), 0.02);
      d = smax(d, 1.538 - y, 0.012);
      return parting(d, x, y, z) - 0.0019 * Math.sin(Math.atan2(x, z + 0.02) * 20 + Math.sin(y * 30)) * smooth(1.76, 1.72, y);
    };
  })(),
  long: (() => {
    const side = blend([chain([[0.062, 1.7, 0.004], 0.026], [[0.071, 1.63, 0.0], 0.0235], [[0.074, 1.55, -0.008], 0.024], [[0.077, 1.46, -0.03], 0.024], [[0.07, 1.36, -0.085], 0.02]), 0], [chain([[0.071, 1.63, -0.03], 0.024], [[0.066, 1.5, -0.045], 0.03], [[0.05, 1.36, -0.105], 0.024]), 0.03]),
      back = blend([egg([0, 1.585, -0.056], [0.081, 0.1, 0.053]), 0], [egg([0, 1.44, -0.105], [0.09, 0.16, 0.034], 0.1), 0.06]);
    return (x, y, z) => {
      const ax = Math.abs(x),
        m = line(x, y, z, { over: 0.08, nape: 1.5, front: 1.719 });
      let d = shell(grown(() => 0.0155, 0.016)(x, y, z, m), x, y, z);
      d = smin(d, smin(side(ax, y, z), back(ax, y, z), 0.03), 0.02);
      return parting(d, x, y, z) - (0.0018 + 0.0018 * smooth(1.6, 1.4, y)) * Math.sin(Math.atan2(x, z + 0.03) * 19 + Math.sin(y * 22) * 1.5) * smooth(1.76, 1.72, y);
    };
  })(),
  ponytail: (() => {
    const tail = chain([[0, 1.722, -0.098], 0.017], [[0, 1.728, -0.13], 0.024], [[0, 1.66, -0.158], 0.028], [[0, 1.55, -0.146], 0.023], [[0, 1.46, -0.132], 0.009]);
    return (x, y, z) => {
      const m = line(x, y, z, { front: 1.719 }),
        d = shell(grown(() => 0.0085, 0.014)(x, y, z, m), x, y, z) - 0.0009 * Math.sin(Math.atan2(x, y - 1.725) * 34);
      return smin(d, tail(x, y, z) - 0.0026 * Math.sin(Math.atan2(x, z + 0.146) * 7 + y * 40), 0.008);
    };
  })(),
  bun(x, y, z) {
    const m = line(x, y, z, { front: 1.719 }),
      d = shell(grown(() => 0.0085, 0.014)(x, y, z, m), x, y, z) - 0.0009 * Math.sin(Math.atan2(x, y - 1.75) * 34);
    return smin(d, egg([0, 1.756, -0.082], [0.042, 0.037, 0.039])(x, y, z) - 0.0026 * Math.sin(Math.atan2(y - 1.756, x) * 5 + z * 150), 0.007);
  },
  under: (x, y, z) => smax(shell(grown(() => 0.005, 0.012)(x, y, z, line(x, y, z, { over: 0.004 })), x, y, z), y - 1.705, 0.004),
  underLong: (x, y, z) => smax(HAIR.long(x, y, z), y - 1.7, 0.006),
};
// A parting on the left
const parting = (d, x, y, z) => d + 0.006 * bump(x - 0.018, 0, 0.0045) * smooth(1.715, 1.74, y) * smooth(-0.05, -0.02, z);

const scarfOver = (room) => mirror((x, y, z) => {
  let d = smin(shell(0.012, x, y, z), egg([0, 1.602, 0.008], [0.07, 0.078, 0.074])(x, y, z), 0.05);
  d = smin(d, egg([0.07, 1.638, -0.004], [0.021, 0.05, 0.042])(x, y, z), 0.03); // over the ears
  d = smin(d, limb([0, 1.57, -0.012], [0, 1.44, -0.012], 0.066, 0.094)(x, y, z), 0.05);
  d = smin(d, smax(topField('crew', 'fem', 'medium')(x, y, z) - room, 1.29 + x * x * 5.2 + Math.max(0, -z) * 0.5 - y, 0.012), 0.03); // drapes over the shoulders
  d -= 0.0036 * Math.sin(y * 80 + Math.abs(x) * 55 + z * 22) * smooth(1.6, 1.52, y) + 0.0014 * Math.sin(y * 70 + z * 95 + x * 40) * smooth(1.58, 1.66, y);
  d = smax(d, -egg([0, 1.636, 0.116], [0.0585, 0.083, 0.086])(x, y, z), 0.006);
  return smax(d, limb([0, 1.4, -0.02], [0, 1.52, -0.012], 0.05)(x, y, z) * -1, 0.004);
});
const knit = (x, y, z) => {
  const a = Math.atan2(x, z);
  return smin(shell(0.0125, x, y - 0.006, z), egg([0, 1.758, -0.02], [0.045, 0.024, 0.047])(x, y, z), 0.05) - 0.0013 * Math.sin(a * 40);
};
const HATS = {
  beanie(c) {
    const cut = (x, y, z) => 1.69 - y - z * 0.13,
      rows = [[-0.004, -0.004], [-0.006, 0.004], [0.004, 0.0075], [0.024, 0.0075], [0.034, 0.005], [0.036, -0.003]],
      n = [0, 0.9917, 0.129];
    return [
      { slot: 'hat', bind: hairBind, ...clip(polygonise(knit, [-0.14, 1.66, -0.17, 0.14, 1.83, 0.14], 0.0066 * c), cut) },
      { slot: 'hat', bind: hairBind, tint: () => [0.88, 0.88, 0.88], ...band((x, y, z) => shell(0.0125, x, y - 0.006, z), [0, 1.691, -0.01], n, rows, c < 1.4 ? 88 : 24, c < 1.4 ? 0.0011 : 0) },
    ];
  },
  cap(c) {
    const f = (x, y, z) => smin(shell(0.0125, x, y, z), egg([0, 1.75, -0.012], [0.07, 0.034, 0.082])(x, y, z), 0.03) + 0.0012 * bump(Math.sin(Math.atan2(x, z + 0.01) * 3), 0, 0.08),
      n = c < 1.4 ? 22 : 9,
      edge = (a, k) => {
        // the peak: from the front of the cap out and slightly down
        const s = Math.sin(a),
          r = cast((x, y, z) => f(x, y, z), [0, 1.71, -0.01], [s, 0, Math.cos(a)], 0.2) - 0.004,
          out = 0.07 * k * Math.max(0, Math.cos(a * 1.3)) ** 0.8;
        return [s * r * (1 + 0.04 * k), 1.71 - 0.014 * k - s * s * 0.016 * k, -0.01 + Math.cos(a) * r + out];
      },
      A2 = Array.from({ length: n }, (_, j) => -1.2 + (2.4 * j) / (n - 1)),
      top = [0, 0.5, 0.92, 1].map((k) => A2.map((a) => edge(a, k).map((v, i) => (i === 1 ? v + (k < 1 ? 0.0022 : 0) : v)))),
      low = [1, 0.92, 0.5, 0].map((k) => A2.map((a) => edge(a, k).map((v, i) => (i === 1 ? v - (k < 1 ? 0.0022 : 0) : v))));
    return [
      { slot: 'hat', bind: hairBind, ...clip(polygonise(f, [-0.14, 1.66, -0.17, 0.14, 1.83, 0.14], 0.0066 * c), (x, y, z) => 1.707 - y - Math.max(0, -z - 0.02) * 0.22) },
      { slot: 'hat', bind: hairBind, tint: () => [0.82, 0.82, 0.82], ...join(grid(top, { from: [0, 1.6, 0.1] }), grid(low, { from: [0, 1.8, 0.1] })) },
      { slot: 'accent', bind: hairBind, ...letterW((x, y) => {
        const z = cast(f, [x, y, 0], [0, 0, 1], 0.2);
        return [x, y, z + 0.0012];
      }, 0, 1.74, 0.034) },
    ];
  },
};
// The letter W laid on a surface: at(x, y) gives the point on it
const letterW = (at, cx, cy, w) => {
  const h = w * 0.72,
    s = w * 0.13,
    L = [
      [-0.5, 1, -0.25, 0],
      [-0.25, 0, 0, 0.78],
      [0, 0.78, 0.25, 0],
      [0.25, 0, 0.5, 1],
    ];
  return join(
    ...L.map(([a, b, c, d]) =>
      grid(
        Array.from({ length: 5 }, (_, i) => {
          const t = i / 4,
            x = cx + mix(a, c, t) * w,
            y = cy + (mix(b, d, t) - 0.5) * h;
          return [at(x - s, y), at(x + s, y)];
        }),
        { from: [cx, cy, 0] },
      ),
    ),
  );
};

const hairParts = (style, c) => {
  const cell = 0.0062 * Math.min(c, c > 6 ? 4.5 : 3.4),
    make = (k, box) => {
      const f = HAIR[k],
        m = polygonise(f, box, cell),
        // the part that lies inside the head is not needed
        keep = [];
      if (!/long|bob/i.test(k)) {
        const S = egg([0, 1.673, -0.008], [0.071, 0.083, 0.089]);
        for (let i = 0; i < m.idx.length; i += 3) if ([0, 1, 2].some((q) => S(...m.pos.slice(m.idx[i + q] * 3, m.idx[i + q] * 3 + 3)) > 0)) keep.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]);
      } else keep.push(...m.idx);
      return {
        slot: 'hair',
        bind: hairBind,
        field: null,
        // lighter ridges, darker roots
        tint(x, y, z) {
          const e = 0.004,
            n = slope(f, x, y, z, e),
            hollow = clamp((f(x + n[0] * 0.008, y + n[1] * 0.008, z + n[2] * 0.008) - 0.008) / 0.004, -1, 1),
            s = 0.86 + 0.22 * hollow + 0.2 * smooth(1.68, 1.77, y) - 0.12 * smooth(1.62, 1.56, y);
          return [s, s, s];
        },
        ...tidy({ pos: m.pos, nor: m.nor, idx: keep }),
      };
    },
    BOX = {
      long: [-0.13, 1.24, -0.17, 0.13, 1.83, 0.12],
      ponytail: [-0.11, 1.42, -0.2, 0.11, 1.83, 0.12],
      afro: [-0.16, 1.5, -0.19, 0.16, 1.86, 0.15],
    },
    std = [-0.13, 1.5, -0.16, 0.13, 1.83, 0.14];
  if (style === 'scarf' || style === 'scarfThick') {
    const f = scarfOver(style === 'scarf' ? 0.016 : 0.037);
    return [{ slot: 'hat', bind: scarfBind, field: f, ...polygonise(f, [-0.24, 1.24, -0.2, 0.24, 1.8, 0.2], cell * 1.1) }];
  }
  if (HATS[style]) return [...HATS[style](c), make('under', std)];
  if (style === 'beanieLong') return [...HATS.beanie(c), make('underLong', BOX.long)];
  if (style === 'capTail') return [...HATS.cap(c), make('under', std), ...[make('ponytail', [-0.05, 1.42, -0.2, 0.05, 1.77, -0.106])]];
  return [make(style, BOX[style] || std)];
};

// --- Putting clothes together ---
const topParts = (type, body, build, c) => {
  const B = bodyOf(body, build),
    T = TOPS[type],
    f = topField(type, body, build),
    n = [dir[0], dir[1], 0],
    N = (a) => Math.max(8, Math.round(a / (c < 1.4 ? 1 : c < 3 ? 2 : 4)) & ~1),
    out = [],
    tube = B.arm(T.sl),
    bindTop = type === 'coat' ? B.topBind(topField(type, body, build, false), tube, -0.012, 0.05) : B.bind.top,
    sleeveAt = (x, y, z) => Math.abs(x) > B.SH[0] + 0.02 && B.armT(x, y) > 0.06 && tube(Math.abs(x), y, z) < 0.014,
    shell = polygonise(f, [-0.5, T.hem - 0.05, -0.27, 0.5, 1.55, 0.27], Math.min(0.0115 * c, 0.06)),
    cut = clip(clip(shell, (x, y, z) => (sleeveAt(x, y, z) ? -1 : T.hem - y)), (x, y, z) => (sleeveAt(x, y, z) ? B.armT(x, y) - T.cuff : -1));
  const neck = HOLE(B.fem),
    body2 = clip(cut, (x, y, z) => (y > 1.38 ? -neck(x, y, z) : -1));
  if (type === 'jacket') {
    // sleeves in another colour, set in along a seam round the armhole
    const c0 = B.torso(T.e, T.loose),
      s0 = B.arm(T.sl),
      seam = (x, y, z) => ((x = Math.abs(x)), x > B.SH[0] - 0.05 ? -smax(0.012 - B.armT(x, y), s0(x, y, z) - c0(x, y, z), 0.01) : -1);
    out.push({ slot: 'top', bind: bindTop, field: f, ...clip({ ...body2, pos: [...body2.pos], nor: [...body2.nor] }, seam) });
    out.push({ slot: 'sleeve', bind: bindTop, field: f, ...clip(body2, (x, y, z) => -seam(x, y, z)) });
  } else out.push({ slot: 'top', bind: bindTop, field: f, ...body2 });
  const ribs = c < 1.4 ? 0.0009 : 0,
    cuff = (rows, slot) => out.push({ slot, bind: B.bind.sleeve, ...pair(band(f, B.along(T.cuff - 0.006), n, rows, N(36), ribs)) }),
    hem = (rows, slot) => out.push({ slot, bind: B.bind.hem, ...band(topField(type, body, build, false), [0, T.hem + 0.005, 0], [0, -1, 0], rows, N(88), ribs) });
  if (T.rib) {
    cuff([[-0.002, -0.002], [0.004, 0.001], [0.01, -0.004], [0.03, -0.007], [0.044, -0.0075], [0.047, -0.0105], [0.044, -0.015]], 'trim');
    hem([[-0.002, -0.002], [0.003, 0.0015], [0.01, -0.001], [0.034, -0.005], [0.05, -0.0075], [0.053, -0.011], [0.05, -0.017]], 'trim');
  } else {
    const r = type === 'coat' ? [[-0.004, -0.002], [0.002, 0.001], [0.01, -0.003], [0.012, -0.01], [0.004, -0.022]] : [[-0.012, 0.0008], [0.005, 0.0012], [0.0065, -0.001], [0.003, -0.008]];
    cuff(r, 'top');
    hem(r, 'top');
  }
  // neckline
  const lace = (P, r, k = 5) => curve(P, k).map(([x, y]) => [x, y, cast(f, [x, y, 0], [0, 0, 1], 0.22) + r * 0.6, r]);
  {
    // a knitted collar along the edge of the opening
    const own = type !== 'crew' && type !== 'jacket',
      r = type === 'tee' ? 0.005 : 0.0066,
      m = c < 1.4 ? 44 : c < 3 ? 24 : 12,
      q = (B.fem ? 0.053 : 0.061) + 0.001,
      ringAt = Array.from({ length: m }, (_, i) => {
        const b = (i / m) * Math.PI * 2,
          x = Math.sin(b) * q,
          y0 = 1.36,
          y = y0 + cast(f, [x, y0, Math.cos(b) * q - 0.018], [0, 1, 0], 0.2);
        return [x, y, Math.cos(b) * q - 0.018 - (y - 1.44) * 0.09, b];
      });
    out.push({
      slot: own ? 'top' : 'trim',
      bind: B.bind.chest,
      tint: own ? () => [0.9, 0.9, 0.9] : null,
      ...grid(
        ringAt.concat([ringAt[0]]).map(([x, y, z, b]) =>
          Array.from({ length: 8 }, (_, j) => {
            const a = (j / 8) * Math.PI * 2,
              o = Math.cos(a) * r * 0.8;
            return [x + Math.sin(b) * o, y + Math.sin(a) * r * 1.5 + 0.001, z + Math.cos(b) * o];
          }),
        ),
        { loop: true, from: ringAt.concat([ringAt[0]]).map(([x, y, z]) => [x, y, z]) },
      ),
    });
  }
  if (c < 3) {
    if (type === 'hoodie') {
      const cords = pair(join(cord(lace([[0.028, 1.417], [0.033, 1.37], [0.036, 1.3], [0.036, 1.262]], 0.0034), 6), cord(lace([[0.036, 1.262], [0.036, 1.245]], 0.0046, 2), 6)));
      out.push({ slot: 'accent', bind: B.bind.chest, ...cords });
    }
    if (type === 'jacket' || type === 'coat') {
      const top = type === 'coat' ? 1.462 : 1.405,
        ys = Array.from({ length: 14 }, (_, i) => mix(top, T.hem + 0.01, i / 13)),
        z = (x, y) => cast(f, [x, y, 0], [0, 0, 1], 0.24),
        // the zip lies over the quilting, not in it
        over = (y) => {
          const front = Math.max(...[-0.03, -0.015, 0, 0.015, 0.03].map((h) => z(0, y + h))) + 0.0025;
          return [[-0.008, -0.005], [-0.0055, 0], [0.0055, 0], [0.008, -0.005]].map(([x, d]) => [x, y, front + d]);
        };
      if (type === 'coat') out.push({ slot: 'accent', bind: B.bind.hem, ...grid(ys.map(over), { from: [0, 1.2, 0] }) });
      else {
        // snaps
        const d = [];
        for (let i = 0; i < 6; i++) {
          const y = mix(1.37, 0.975, i / 5),
            zz = z(0.012, y);
          d.push(grid([0.01, 1].map((k) => Array.from({ length: 10 }, (_, j) => [0.013 + Math.cos(j * 0.6283) * 0.0062 * k, y + Math.sin(j * 0.6283) * 0.0062 * k, zz + 0.0035 - 0.002 * k])), { loop: true, from: [0, y, 0] }));
        }
        out.push({ slot: 'accent', bind: B.bind.hem, ...join(...d) });
      }
    }
  }
  if (type === 'tee') {
    const af = mirror(B.arm(0));
    out.push({ slot: 'skin', bind: B.bind.sleeve, tint: (x, y) => shadeUnder(B.armT(x, y) - T.cuff), ...clip(clip(polygonise(af, [-0.5, 0.85, -0.07, 0.5, 1.4, 0.07], Math.min(0.0105 * c, 0.024)), (x, y) => (Math.abs(x) < B.SH[0] - 0.03 ? 1 : 0.14 - B.armT(x, y))), (x, y) => B.armT(x, y) - 0.545) });
  }
  return out;
};
// Skin just below the edge of a sleeve or a hem lies in shade
const shadeUnder = (d) => {
  const k = 1 - 0.45 * Math.exp(-Math.max(0, d) / 0.022);
  return [k ** 0.8, k, k];
};
// A gold W: on the chest, or over the heart on a jacket
const printParts = (type, body, build, c) => {
  const f = topField(type, body, build),
    at = (x, y) => [x, y, cast(f, [x, y, 0], [0, 0, 1], 0.24) + (c < 1.4 ? 0.0022 : 0.004)];
  return [{ slot: 'print', bind: bodyOf(body, build).bind.hem, ...(type === 'jacket' ? letterW(at, 0.075, 1.305, 0.062) : letterW(at, 0, type === 'hoodie' ? 1.2 : 1.27, 0.125)) }];
};
const lowParts = (type, body, build, c) => {
  const B = bodyOf(body, build),
    f = lowField(type, body, build),
    to = LOWS[type].to,
    skirt = type === 'skirt',
    out = [],
    bind = skirt ? (x, y, z, o) => legBind(x, y, z, o, 0.08) : legBind,
    N = c < 1.4 ? 44 : c < 3 ? 22 : 12;
  out.push({
    slot: 'legs',
    bind,
    field: f,
    tint(x, y, z) {
      if (type !== 'jeans') return [1, 1, 1];
      // worn lighter on the thighs, darker at the hem
      const k = 1 + 0.24 * bump(y, 0.72, 0.13) * smooth(0, 0.06, z) + 0.1 * bump(y, 0.48, 0.05) * smooth(0.02, 0.06, z) - 0.2 * smooth(0.1, 0.07, y);
      return [k, k, k];
    },
    ...clip(polygonise(f, [-0.26, to - 0.05, -0.22, 0.26, 1.04, 0.22], Math.min(0.0125 * c, skirt ? 0.06 : 0.046)), (x, y) => to - y),
  });
  const rows = [[-0.01, 0.0009], [0.004, 0.0012], [0.0055, -0.001], [0.001, -0.007]];
  out.push({ slot: 'legs', bind, tint: () => [0.86, 0.86, 0.86], ...(skirt ? band(f, [0, to + 0.004, 0], [0, -1, 0], rows, N * 2) : pair(band(f, [0.09, to + 0.004, -0.004], [0, -1, 0], rows, N))) });
  if (to > 0.2) {
    // bare legs and socks
    const g = mirror(B.leg(0)),
      sf = mirror(B.leg((y) => 0.0045));
    out.push({ slot: 'skin', bind: legBind, tint: (x, y) => shadeUnder(to - y), ...clip(clip(polygonise(g, [-0.17, 0.1, -0.1, 0.17, 0.8, 0.12], Math.min(0.0125 * c, 0.034)), (x, y) => 0.18 - y), (x, y) => y - 0.72) });
    out.push({ slot: 'sock', bind: legBind, field: sf, ...clip(clip(polygonise(sf, [-0.15, 0.04, -0.06, 0.15, 0.26, 0.06], Math.min(0.0105 * c, 0.022)), (x, y) => y - 0.205), (x, y) => 0.075 - y) });
  } else if (type === 'leggings') {
    const sf = mirror(B.leg((y) => 0.002));
    out.push({ slot: 'sock', bind: legBind, field: sf, ...clip(clip(polygonise(sf, [-0.15, 0.04, -0.06, 0.15, 0.16, 0.06], Math.min(0.0105 * c, 0.022)), (x, y) => y - 0.112), (x, y) => 0.075 - y) });
  }
  out.push(...shoes(c));
  return out;
};

// --- Glasses and a backpack ---
const glasses = (c) => {
  if (c > 3) return [];
  const f = headField('masc'),
    O = [],
    n = c < 1.4 ? 26 : 14;
  for (let j = 0; j <= n; j++) {
    const a = (j / n) * Math.PI * 2,
      x = 0.0335 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * 0.0225,
      y = 1.6495 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * 0.0175;
    O.push([x, y, 0.0935 - x * x * 3.2, 0.0016]);
  }
  const arm = [[0.0555, 1.655, 0.082, 0.0016], [0.0735, 1.656, 0.05, 0.0015], [0.0815, 1.6555, 0.0, 0.0015], [0.0815, 1.647, -0.03, 0.0014]],
    nose = [[-0.0115, 1.6535, 0.0945, 0.0015], [0, 1.6555, 0.0975, 0.0015], [0.0115, 1.6535, 0.0945, 0.0015]];
  return [{ slot: 'ink', bind: only('head'), tint: () => [2.2, 2.2, 2.2], ...join(pair(cord(O, 6)), pair(cord(arm, 6)), cord(nose, 6)) }];
};
// A phone in the right hand
const phone = (body) => {
  const B = bodyOf(body, 'medium'),
    w = B.along(ARM.up + ARM.fore + 0.088),
    n = [Math.cos(A), Math.sin(A)], // out of the palm
    at = (u, v, d) => [-(w[0] + dir[0] * u - n[0] * d), w[1] + dir[1] * u - n[1] * d, w[2] + v + 0.004],
    ringAt = (d, k) => [[-0.07, -0.034], [-0.07, 0.034], [0.07, 0.034], [0.07, -0.034]].map(([u, v]) => at(u * k, v * k, d));
  return [{ slot: 'ink', bind: only('handR'), tint: () => [2.5, 2.5, 2.8], ...grid([ringAt(0.018, 0.02), ringAt(0.018, 1), ringAt(0.027, 1), ringAt(0.027, 0.02)], { loop: true, from: at(0, 0, 0.0225) }) }];
};
const bag = (body, c, thick) => {
  const B = bodyOf(body, 'medium'),
    e = thick ? 0.036 : 0.018,
    f0 = B.torso(e, 0.01),
    f1 = B.shoulders(e),
    f = (x, y, z) => smin(f0(Math.abs(x), y, z), f1(Math.abs(x), y, z), 0.05),
    back = -cast(f, [0, 1.25, 0], [0, 0, -1], 0.25),
    box = (cx, cy, cz, a, b, d, r) => (x, y, z) => {
      const X = Math.max(Math.abs(x - cx) - a + r, 0),
        Y = Math.max(Math.abs(y - cy) - b + r, 0),
        Z = Math.max(Math.abs(z - cz) - d + r, 0);
      return Math.hypot(X, Y, Z) - r;
    },
    main = box(0, 1.2, back - 0.062, 0.142, 0.225, 0.068, 0.055),
    pocket = box(0, 1.12, back - 0.128, 0.112, 0.115, 0.034, 0.03),
    F = (x, y, z) => smin(main(x, y, z), pocket(x, y, z), 0.008) + 0.003 * bump(y - 1.2 - 0.06 * smooth(0, -0.1, z - back), 0.1, 0.004),
    path = curve([[0.075, 1.405, -0.13], [0.078, 1.49, -0.02], [0.082, 1.43, 0.1], [0.09, 1.29, 0.16], [0.118, 1.15, 0.13], [0.16, 1.07, 0.03], [0.125, 1.02, -0.11]], c < 1.4 ? 5 : 3).map((p) => {
      // lay the strap on the clothes
      const o = [p[0] * 0.55, Math.min(p[1], 1.38), 0],
        d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]],
        l = Math.hypot(...d),
        u = d.map((v) => v / l),
        r = Math.min(l, cast(f, o, u, 0.3) + 0.003);
      return [o[0] + u[0] * r, o[1] + u[1] * r, o[2] + u[2] * r, 0.02, u];
    });
  return [
    { slot: 'bag', bind: B.bind.chest, field: F, ...polygonise(F, [-0.17, 0.94, back - 0.2, 0.17, 1.46, back + 0.03], 0.013 * c) },
    { slot: 'bag', bind: B.bind.hem, tint: () => [0.8, 0.8, 0.8], ...pair(cord(path, 8, 0.22)) },
  ];
};

// Soft contact shading baked per point: how much of the space above it is filled by the body.
const occlusion = (P, i, fields) => {
  let o = 0;
  const x = P.pos[i],
    y = P.pos[i + 1],
    z = P.pos[i + 2],
    a = P.nor[i],
    b = P.nor[i + 1],
    c = P.nor[i + 2];
  for (const h of [0.012, 0.03, 0.065]) {
    let d = h;
    for (const f of fields) d = Math.min(d, f(x + a * h, y + b * h, z + c * h));
    o += (h - Math.max(d, -0.02)) / h;
  }
  return Math.max(0.4, 1 - o * 0.27);
};

// --- One part, ready for the graphics card ---
// key: 'top hoodie masc medium', 'low jeans fem slim', 'head masc', 'hands fem', 'hair bob', 'glasses', 'bag masc thin'
// c: 1 for close-ups, larger is coarser
export function part(key, c = 1) {
  const [kind, a, b, g] = key.split(' '),
    list =
      kind === 'top' ? topParts(a, b, g, c) : kind === 'low' ? lowParts(a, b, g, c) : kind === 'print' ? printParts(a, b, g, c) : kind === 'head' ? head(a, c) : kind === 'hands' ? hands(a, c) : kind === 'hair' ? hairParts(a, c) : kind === 'glasses' ? glasses(c) : kind === 'phone' ? phone(a) : bag(a, c, b === 'thick'),
    near = [];
  if (kind === 'top') near.push(topField(a, b, g), lowField('jeans', b, g));
  if (kind === 'low') near.push(lowField(a, b, g), a === 'skirt' ? null : topField('crew', b, g), shoeField);
  if (kind === 'head') near.push(headField(a), topField('crew', a, 'medium'));
  if (kind === 'hands') near.push(null);
  const F = near.filter(Boolean),
    headed = kind === 'head' || kind === 'hair' || kind === 'glasses';
  let nv = 0,
    ni = 0;
  for (const p of list) {
    nv += p.pos.length / 3;
    ni += p.idx.length;
  }
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    tone = new Float32Array(nv * 3),
    slot = new Uint8Array(nv),
    rough = new Float32Array(nv),
    bone = new Uint8Array(nv * 4),
    wgt = new Float32Array(nv * 4),
    idx = new Uint32Array(ni);
  let v = 0,
    q = 0;
  for (const p of list) {
    const n = p.pos.length / 3,
      skin = p.slot === 'skin' && p.field;
    for (const i of p.idx) idx[q++] = i + v;
    for (let i = 0; i < n; i++, v++) {
      const x = p.pos[i * 3],
        y = p.pos[i * 3 + 1],
        z = p.pos[i * 3 + 2],
        at = headed ? settle([x, y, z]) : [x, y, z],
        l = Math.hypot(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]) || 1,
        o = p.field && F.length ? occlusion(p, i * 3, F) : 1,
        t = p.tint?.(x, y, z) || [1, 1, 1],
        s = p.slot;
      pos.set(at, v * 3);
      nor[v * 3] = p.nor[i * 3] / l;
      nor[v * 3 + 1] = p.nor[i * 3 + 1] / l;
      nor[v * 3 + 2] = p.nor[i * 3 + 2] / l;
      // shaded skin stays warm rather than going grey
      tone[v * 3] = t[0] * (skin ? o ** 0.75 : o);
      tone[v * 3 + 1] = t[1] * o;
      tone[v * 3 + 2] = t[2] * (skin ? o ** 1.08 : o);
      slot[v] = SLOT[s];
      rough[v] = ROUGH[s];
      const w = [];
      p.bind(x, y, z, w);
      w.sort((m, k) => k[1] - m[1]);
      w.length = Math.min(4, w.length);
      const sum = w.reduce((m, e) => m + e[1], 0);
      w.forEach(([name, k], j) => {
        bone[v * 4 + j] = ID[name];
        wgt[v * 4 + j] = k / sum;
      });
    }
  }
  return { pos, nor, tone, slot, rough, bone, wgt, idx };
}
