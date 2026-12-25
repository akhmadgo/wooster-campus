// The person you play: a smooth body modelled from blended shapes and bound to a skeleton.
// Rest pose faces +z, y up, arms hanging 26 degrees out from the body. The person's left is +x.
import * as THREE from 'three';
import { smin, smax, smooth, limb, chain, egg, ring, blend, mirror, polygonise } from './surface.js';

export const LOOKS = {
  skin: {
    label: 'Skin',
    set: { fair: '#e9bfa3', light: '#dba783', tan: '#c68b62', brown: '#a26a43', deep: '#7b4c30', dark: '#583626' },
  },
  hair: {
    label: 'Hair or head covering',
    set: { short: 'Short', curls: 'Curls', bob: 'Bob', long: 'Long', bun: 'Bun', scarf: 'Headscarf', beanie: 'Knit hat' },
  },
  hairColor: {
    label: 'Hair colour',
    set: { black: '#17120f', brown: '#3b2417', chestnut: '#6b3d20', blond: '#b98d4f', red: '#8c3d1c', grey: '#8f8c88' },
  },
  top: {
    label: 'Sweatshirt',
    set: { black: '#1b1b1d', gold: '#c9962f', white: '#dedad0', maroon: '#6d2029', navy: '#24344f', green: '#3a5a43' },
  },
  legs: { label: 'Trousers', set: { denim: '#34465f', black: '#222225', khaki: '#a08a64', grey: '#6b6d70' } },
};
export const DEFAULT_LOOK = { skin: 'light', hair: 'short', hairColor: 'brown', top: 'black', legs: 'denim' };
const SCARF = { black: '#b78a2c', gold: '#26262a', white: '#6d2029', maroon: '#d8cdb8', navy: '#cfa445', green: '#e0d6c0' };

const NECK = 0.016, // the head sits this much lower than it was modelled
  HEADED = new Set(['head', 'hair', 'scarf', 'lids']);

// --- Skeleton: name, parent, rest position ---
const A = 0.454, // arm angle from vertical
  dir = [Math.sin(A), -Math.cos(A), 0];
export const ARM = { dir, up: 0.283, fore: 0.255 },
  LEG = { up: 0.4, fore: 0.41 };
const SH = [0.17, 1.392, -0.008],
  along = (t) => [SH[0] + dir[0] * t, SH[1] + dir[1] * t, SH[2]],
  EL = along(ARM.up),
  WR = along(ARM.up + ARM.fore);
const flip = (p) => [-p[0], p[1], p[2]];
export const REST = {
  hips: [null, [0, 0.95, 0]],
  spine: ['hips', [0, 1.06, -0.005]],
  chest: ['spine', [0, 1.22, -0.012]],
  neck: ['chest', [0, 1.47, -0.018]],
  head: ['neck', [0, 1.565 - NECK, -0.004]],
  lids: ['head', [0, 1.65 - NECK, 0.0672]],
  armL: ['chest', SH],
  foreL: ['armL', EL],
  handL: ['foreL', WR],
  armR: ['chest', flip(SH)],
  foreR: ['armR', flip(EL)],
  handR: ['foreR', flip(WR)],
  legL: ['hips', [0.09, 0.9, 0]],
  shinL: ['legL', [0.09, 0.5, 0]],
  footL: ['shinL', [0.09, 0.09, 0]],
  toeL: ['footL', [0.09, 0.022, 0.108]],
  legR: ['hips', [-0.09, 0.9, 0]],
  shinR: ['legR', [-0.09, 0.5, 0]],
  footR: ['shinR', [-0.09, 0.09, 0]],
  toeR: ['footR', [-0.09, 0.022, 0.108]],
};
export const NAMES = Object.keys(REST);
const ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));

// --- Shapes ---
const armT = (x, y, z) => (Math.abs(x) - SH[0]) * dir[0] + (y - SH[1]) * dir[1],
  bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));

const torsoCore = blend(
  [egg([0, 1.29, 0.004], [0.152, 0.165, 0.108]), 0],
  [egg([0, 1.09, 0.01], [0.138, 0.17, 0.1]), 0.08],
  [egg([0, 0.965, -0.005], [0.161, 0.085, 0.121]), 0.07],
);
const sleeve = chain([SH, 0.055], [along(0.13), 0.0485], [EL, 0.0435], [along(0.37), 0.043], [along(0.51), 0.0385]);
const topShape = mirror((x, y, z) => {
  let d = torsoCore(x, y, z);
  d = smin(d, shoulders(x, y, z), 0.06);
  d = smin(d, sleeve(x, y, z), 0.035);
  d = smin(d, hood(x, y, z), 0.022);
  d = smin(d, pocket(x, y, z), 0.012);
  // folds: at the elbow, at the wrist and above the hem
  const t = armT(x, y, z);
  if (x > 0.17 && t > 0.1) {
    d -= 0.0021 * Math.sin(t * 150 + z * 95) * bump(t, ARM.up - 0.01, 0.055) * (0.55 + 0.45 * smooth(-0.03, 0.03, z));
    d -= 0.0024 * Math.sin(t * 190 + z * 60) * bump(t, 0.475, 0.035);
  } else {
    const a = Math.atan2(z, x);
    d -= 0.0026 * Math.sin(y * 130 + Math.sin(a * 3) * 2.6) * bump(y, 0.995, 0.045) * (0.6 + 0.4 * Math.cos(a * 2));
    d -= 0.003 * Math.sin((y - x * 0.9) * 82) * bump(x, 0.15, 0.05) * bump(y, 1.27, 0.07);
  }
  d = smax(d, limb([0, 1.445, -0.012], [0, 1.6, -0.02], 0.06, 0.09)(x, y, z) * -1, 0.012);
  return smax(smax(d, 0.933 - y, 0.018), t - 0.503, 0.008);
});
const shoulders = blend(
    [limb([0, 1.398, -0.014], [0.14, 1.392, -0.012], 0.062, 0.058), 0],
    [limb([0.02, 1.468, -0.024], [0.12, 1.42, -0.016], 0.05, 0.036), 0.05],
  ),
  hood = blend([ring([0, 1.463, -0.016], 0.08, 0.088, 0.0165, 0.42), 0], [egg([0, 1.412, -0.1], [0.088, 0.066, 0.034]), 0.05]),
  pocket = (x, y, z) => {
    const w = 0.112 - Math.max(0, y - 1.02) * 0.55,
      a = Math.max(Math.abs(x) - w, 0),
      b = Math.max(Math.abs(y - 1.03) - 0.058, 0),
      c = Math.max(Math.abs(z - 0.09) - 0.024, 0);
    return Math.hypot(a, b, c) - 0.006;
  };
const trimShape = mirror((x, y, z) => {
  const c = (Math.hypot(x / 0.153, (z + 0.006) / 0.1165) - 1) * 0.134,
    hem = Math.max(Math.abs(c) - 0.007, Math.abs(y - 0.918) - 0.021) - 0.005,
    t = armT(x, y, z),
    r = limb(SH, WR, 0)(x, y, z),
    cuff = Math.max(Math.abs(r - 0.0265) - 0.004, Math.abs(t - 0.507) - 0.024) - 0.005;
  return Math.min(hem, x > 0.2 ? cuff : 1);
});
const cords = mirror(blend([limb([0.03, 1.425, 0.082], [0.036, 1.38, 0.1], 0.0035), 0], [limb([0.036, 1.38, 0.1], [0.038, 1.29, 0.113], 0.0035), 0], [limb([0.038, 1.29, 0.113], [0.038, 1.277, 0.114], 0.0048), 0]));

const pantLeg = chain([[0.081, 0.9, 0.002], 0.0735], [[0.085, 0.7, 0.007], 0.064], [[0.088, 0.5, 0.008], 0.0525], [[0.089, 0.36, -0.008], 0.0505], [[0.09, 0.09, -0.008], 0.0465]);
const legShape = mirror((x, y, z) => {
  let d = smin(egg([0, 0.965, -0.004], [0.142, 0.1, 0.103])(x, y, z), egg([0.064, 0.9, -0.036], [0.072, 0.088, 0.07])(x, y, z), 0.05);
  const leg = pantLeg(x, y, z);
  d = smin(d, leg, 0.04);
  const a = Math.atan2(z, x - 0.09);
  d -= 0.0018 * Math.sin(y * 150 + Math.sin(a) * 3) * bump(y, 0.5, 0.05);
  d -= 0.0028 * Math.sin(y * 170 + Math.sin(a + 0.6) * 2.6) * bump(y, 0.125, 0.035);
  d -= 0.003 * Math.sin((y + x * 1.1) * 95) * bump(y, 0.85, 0.05) * smooth(0, 0.05, z);
  // outer seam
  d += 0.0018 * bump(z + 0.004, 0, 0.004) * smooth(0.12, 0.13, x);
  return smax(smax(d, 0.062 - y, 0.01), 0.004 - x, 0.008);
});
const FX = 0.092;
const shoeShape = mirror((x, y, z) => {
  const o = z > 0 ? z * 0.05 : 0;
  x -= o;
  const d = blend(
    [egg([FX, 0.056, -0.04], [0.036, 0.048, 0.042]), 0],
    [limb([FX, 0.07, -0.018], [FX, 0.098, -0.014], 0.041, 0.044), 0.02],
    [limb([FX, 0.062, 0.0], [FX, 0.04, 0.115], 0.041, 0.031), 0.03],
    [egg([FX, 0.034, 0.128], [0.042, 0.03, 0.056]), 0.03],
  )(x, y, z);
  // laces
  const l = 0.0028 * Math.max(0, Math.sin(z * 380)) * smooth(0.024, 0.016, Math.abs(x - FX)) * bump(z, 0.07, 0.03) * smooth(0.05, 0.06, y);
  return smax(d - l, 0.02 - y, 0.004);
});
const soleShape = mirror((x, y, z) => {
  const o = z > 0 ? z * 0.05 : 0,
    t = Math.max(0, Math.min(1, (z + 0.042) / 0.17)),
    r = 0.04 + 0.006 * t - 0.007 * Math.sin(t * Math.PI),
    d = Math.hypot(x - o - FX, z + 0.042 - 0.17 * t) - r,
    lift = Math.max(0, z - 0.13) * 0.18,
    h = Math.abs(y - 0.014 - lift) - 0.012;
  return smax(d, h, 0.006) - 0.002;
});

// Hands, modelled hanging straight down, palm toward the body, thumb forward
const hand = blend(
  [egg([0, -0.055, 0.002], [0.0135, 0.05, 0.036]), 0],
  [limb([0, 0.03, 0], [0, -0.02, 0], 0.024, 0.0215), 0.02],
  [limb([-0.002, -0.022, 0.022], [-0.01, -0.062, 0.047], 0.0125, 0.0105), 0.016],
  [limb([-0.01, -0.062, 0.047], [-0.015, -0.093, 0.05], 0.0105, 0.0085), 0.004],
  ...[
    [0.027, -0.09, 0.066, 0.0092],
    [0.0085, -0.096, 0.074, 0.0095],
    [-0.01, -0.094, 0.068, 0.009],
    [-0.027, -0.086, 0.054, 0.008],
  ].flatMap(([z, y, l, r]) => [
    [limb([0, y, z], [-0.006, y - l * 0.52, z * 0.97], r + 0.0008, r), 0.008],
    [limb([-0.006, y - l * 0.52, z * 0.97], [-0.024, y - l, z * 0.94], r, r - 0.0012), 0.003],
  ]),
);
const handShape = mirror((x, y, z) => {
  x -= WR[0];
  y -= WR[1];
  z -= WR[2];
  const c = Math.cos(-A),
    s = Math.sin(-A);
  return hand(x * c - y * s, x * s + y * c, z);
});

const cranium = egg([0, 1.673, -0.008], [0.0745, 0.0875, 0.0935]);
const skullFace = mirror(
  blend(
    [cranium, 0],
    [egg([0, 1.612, 0.022], [0.0535, 0.066, 0.06], 0.12), 0.045],
    [egg([0, 1.557, 0.06], [0.024, 0.019, 0.02]), 0.035],
    [egg([0.034, 1.59, 0.014], [0.02, 0.026, 0.03]), 0.035],
    [egg([0.036, 1.63, 0.048], [0.023, 0.018, 0.022]), 0.03],
    [limb([0.004, 1.668, 0.078], [0.04, 1.669, 0.066], 0.0105, 0.009), 0.02],
  ),
);
const neckShape = blend([limb([0, 1.42, -0.022], [0, 1.585, -0.01], 0.05, 0.0425), 0], [limb([0.016, 1.45, 0.022], [0.04, 1.6, -0.022], 0.011, 0.012), 0.03]);
const EYE = [0.0305, 1.65, 0.0672],
  ER = 0.0125;
const headShape = mirror((x, y, z) => {
  let d = smin(skullFace(x, y, z), neckShape(x, y, z), 0.03);
  if (z > 0.02 && y > 1.53 && y < 1.7) {
    d = smax(d, -egg([0.0305, 1.651, 0.089], [0.0185, 0.0105, 0.016])(x, y, z), 0.012); // eye sockets
    d = smin(d, limb([0, 1.654, 0.079], [0, 1.618, 0.099], 0.0068, 0.0098)(x, y, z), 0.012); // nose
    d = smin(d, egg([0.0105, 1.6125, 0.087], [0.0075, 0.0065, 0.0095])(x, y, z), 0.007);
    d = smin(d, lips(x, y, z), 0.005);
    d = smax(d, -limb([0, 1.583, 0.0895], [0.0225, 1.582, 0.079], 0.0014)(x, y, z), 0.004);
  }
  if (x > 0.05 && y > 1.58) d = smin(d, ear(x, y, z), 0.008);
  return smax(d, 1.44 - y, 0.01);
});
const lips = blend([limb([0.0, 1.5875, 0.0815], [0.0205, 1.583, 0.074], 0.0046, 0.0022), 0], [limb([0, 1.5775, 0.0805], [0.018, 1.5815, 0.0745], 0.0053, 0.0024), 0.003]);
// Depth of the face at a point, so that small features sit on the skin
const onFace = (x, y) => {
  let a = 0.02,
    b = 0.13;
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    headShape(x, y, m) < 0 ? (a = m) : (b = m);
  }
  return [x, y, a];
};
const strip = (pts) => mirror(chain(...pts.map(([x, y, r, up = 0]) => [onFace(x, y).map((v, i) => (i === 2 ? v + up : v)), r])));
const ear = (x, y, z) => {
  const f = egg([0.0765, 1.643, -0.012], [0.0095, 0.0305, 0.019], 0.2)(x, y, z);
  return smax(f, -egg([0.088, 1.645, -0.006], [0.0085, 0.019, 0.0105], 0.2)(x, y, z), 0.005);
};
const brows = () =>
  strip([
    [0.0145, 1.6745, 0.0026, 0.0006],
    [0.024, 1.6775, 0.0031, 0.0006],
    [0.036, 1.6785, 0.0028, 0.0006],
    [0.0475, 1.6715, 0.0014, 0.0004],
  ]);
const mouths = () =>
  strip([
    [0, 1.5828, 0.0012],
    [0.011, 1.5829, 0.0012],
    [0.022, 1.5854, 0.0009],
  ]);

// Hair: a shell over the skull, trimmed at the hairline, then shaped per style
const shell = (grow, x, y, z) => egg([0, 1.676, -0.01], [0.0755 + grow, 0.088 + grow, 0.0945 + grow])(x, y, z);
const strands = (x, y, z, amp, n = 34) => amp * Math.sin(Math.atan2(x, z + 0.02) * n + Math.sin(y * 60) * 1.2);
// > 0 on the face side of the hairline
const hairline = (x, y, z, drop = 0) => {
  const face = z * 0.95 - (y - 1.7) * 0.75 - 0.052 + x * x * 5.5, // forehead and temples
    side = 1.636 - drop - y - Math.max(0, -z - 0.03) * 1.1; // above the ears, lower at the nape
  return Math.max(Math.min(face, 0.2), side);
};
const HAIR = {
  short: mirror((x, y, z) => {
    const top = smooth(1.68, 1.75, y);
    let d = shell(0.007 + 0.013 * top, x, y, z) - strands(x, y, z, 0.0014);
    d = smin(d, egg([0.012, 1.752, 0.045], [0.052, 0.02, 0.042], -0.25)(x, y, z) - strands(x, y, z, 0.0018, 26), 0.02);
    return smax(d, hairline(x, y, z), 0.008);
  }),
  curls: (x, y, z) => {
    const n = Math.sin(x * 125 + 1) * Math.sin(y * 118) * Math.sin(z * 121 + 2) + 0.55 * Math.sin(x * 212 + y * 60) * Math.sin(y * 205 + 1) * Math.sin(z * 198);
    const d = shell(0.031, x, y - 0.008, z + 0.008) - 0.0075 * n;
    return smax(d, hairline(x, y, z, 0.02), 0.018);
  },
  bob: mirror((x, y, z) => {
    let d = shell(0.013, x, y, z);
    d = smin(d, limb([0.066, 1.67, -0.012], [0.072, 1.575, 0.0], 0.03, 0.027)(x, y, z), 0.03);
    d = smin(d, egg([0, 1.6, -0.055], [0.08, 0.066, 0.052])(x, y, z), 0.03);
    d -= strands(x, y, z, 0.0016);
    d = smax(d, 1.553 - y, 0.014);
    return smax(d, faceGap(x, y, z), 0.012);
  }),
  long: mirror((x, y, z) => {
    let d = shell(0.013, x, y, z);
    d = smin(d, limb([0.064, 1.67, -0.015], [0.078, 1.5, -0.012], 0.03, 0.026)(x, y, z), 0.03);
    d = smin(d, limb([0.078, 1.5, -0.012], [0.092, 1.36, 0.052], 0.026, 0.013)(x, y, z), 0.03);
    d = smin(d, egg([0, 1.57, -0.066], [0.084, 0.1, 0.05])(x, y, z), 0.03);
    d = smin(d, egg([0, 1.42, -0.115], [0.098, 0.13, 0.03], 0.08)(x, y, z), 0.05);
    d -= strands(x, y, z, 0.002);
    return smax(d, faceGap(x, y, z), 0.012);
  }),
  bun: mirror((x, y, z) => {
    let d = smax(shell(0.0085, x, y, z) - strands(x, y, z, 0.0008, 40), hairline(x, y, z), 0.008);
    d = smin(d, egg([0, 1.752, -0.082], [0.041, 0.036, 0.038])(x, y, z) - 0.002 * Math.sin(Math.atan2(y - 1.752, x) * 7 + z * 160), 0.008);
    return d;
  }),
  scarf: mirror((x, y, z) => {
    let d = smin(shell(0.013, x, y, z), egg([0, 1.6, 0.008], [0.074, 0.082, 0.078])(x, y, z), 0.05);
    d = smin(d, limb([0, 1.57, -0.012], [0, 1.44, -0.012], 0.07, 0.092)(x, y, z), 0.05);
    d = smin(d, smax(topShape(x, y, z) - 0.01, 1.285 + x * x * 5.2 + Math.max(0, -z) * 0.5 - y, 0.012), 0.03); // drapes over the shoulders
    d -= 0.0032 * Math.sin(y * 92 + Math.abs(x) * 60 + z * 22) * smooth(1.6, 1.52, y) + 0.0016 * Math.sin(y * 70 + z * 95 + x * 40) * smooth(1.58, 1.66, y);
    d = smax(d, -egg([0, 1.636, 0.11], [0.061, 0.084, 0.088])(x, y, z), 0.008);
    return smax(d, limb([0, 1.4, -0.02], [0, 1.52, -0.012], 0.05)(x, y, z) * -1, 0.004);
  }),
  beanie: mirror((x, y, z) => {
    const a = Math.atan2(x, z);
    let d = shell(0.013, x, y - 0.006, z) - 0.0016 * Math.sin(a * 44) - 0.001 * Math.sin(y * 300);
    d = smin(d, egg([0, 1.768, -0.02], [0.04, 0.026, 0.042])(x, y, z), 0.05);
    const cut = 1.688 - y - z * 0.13;
    d = smax(d, cut, 0.006);
    const band = Math.max(Math.abs((Math.hypot(x / 0.0905, (z + 0.008) / 0.1085) - 1) * 0.099) - 0.005, Math.abs(cut + 0.018) - 0.019) - 0.004;
    return Math.min(d, band - 0.0014 * Math.sin(a * 44));
  }),
};
const faceGap = (x, y, z) => {
  const f = z * 0.95 - (y - 1.7) * 0.6 - 0.052 - x * x * 2.2;
  return y > 1.7 ? f : Math.max(Math.min(f, 0.2), -1) - 0 + (y < 1.6 ? smooth(1.6, 1.45, y) * -0.03 : 0);
};
// Hair that shows under the knit hat
const under = mirror((x, y, z) => smax(smax(shell(0.0065, x, y, z) - strands(x, y, z, 0.0012), hairline(x, y, z, 0.006), 0.006), y - 1.7, 0.004));

// --- Binding: which bones move a point ---
const spineW = (x, y, out) => {
  const h = 1 - smooth(0.95, 1.08, y),
    c = smooth(1.08, 1.26, y);
  out.push(['hips', h], ['spine', Math.max(0, 1 - h - c)], ['chest', c]);
};
const SKIN = {
  top(x, y, z, o) {
    const S = x > 0 ? 'L' : 'R',
      ax = Math.abs(x),
      t = armT(x, y, z),
      a = smooth(-0.045, 0.045, torsoCore(ax, y, z) - sleeve(ax, y, z)) * smooth(-0.07, 0.07, t) * smooth(0.06, 0.15, ax),
      f = smooth(ARM.up - 0.05, ARM.up + 0.05, t);
    const b = [];
    spineW(x, y, b);
    for (const [n, w] of b) o.push([n, w * (1 - a)]);
    o.push(['arm' + S, a * (1 - f)], ['fore' + S, a * f]);
  },
  legs(x, y, z, o) {
    const l = smooth(-0.012, 0.012, x),
      th = smooth(0.985, 0.83, y),
      sh = smooth(0.555, 0.445, y),
      ft = smooth(0.12, 0.07, y) * 0.35;
    o.push(['hips', 1 - th]);
    for (const [S, w] of [
      ['L', l],
      ['R', 1 - l],
    ])
      o.push(['leg' + S, w * th * (1 - sh)], ['shin' + S, w * th * sh * (1 - ft)], ['foot' + S, w * th * sh * ft]);
  },
  shoe(x, y, z, o) {
    const S = x > 0 ? 'L' : 'R',
      t = smooth(0.085, 0.13, z),
      s = smooth(0.09, 0.14, y) * 0.7;
    o.push(['foot' + S, (1 - t) * (1 - s)], ['toe' + S, t], ['shin' + S, (1 - t) * s]);
  },
  hand(x, y, z, o) {
    const S = x > 0 ? 'L' : 'R',
      h = smooth(0.515, 0.55, armT(x, y, z));
    o.push(['hand' + S, h], ['fore' + S, 1 - h]);
  },
  head(x, y, z, o) {
    const h = smooth(1.5, 1.6, y + z * 0.35),
      c = smooth(1.5, 1.44, y);
    o.push(['head', h * (1 - c)], ['neck', (1 - h) * (1 - c)], ['chest', c]);
  },
  hair(x, y, z, o) {
    const c = smooth(1.55, 1.4, y);
    o.push(['head', 1 - c], ['chest', c]);
  },
  scarf(x, y, z, o) {
    const h = smooth(1.5, 1.6, y),
      c = smooth(1.52, 1.44, y);
    o.push(['head', h * (1 - c)], ['neck', Math.max(0, 1 - h - c)], ['chest', c]);
  },
  lids(x, y, z, o) {
    o.push(['lids', 1]);
  },
};

const rounded = (geo) => {
  const g = geo.index ? geo : geo;
  return { pos: Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), idx: Array.from(g.index.array) };
};
const both = (make) => {
  const q = { pos: [], nor: [], idx: [] };
  for (const s of [1, -1]) {
    const g = rounded(make(s)),
      o = q.pos.length / 3;
    q.pos.push(...g.pos);
    q.nor.push(...g.nor);
    q.idx.push(...g.idx.map((i) => i + o));
  }
  q.nor = Float32Array.from(q.nor);
  return q;
};
const eyeballs = () => both((s) => new THREE.SphereGeometry(ER, 20, 14).translate(EYE[0] * s, EYE[1], EYE[2])),
  irises = (r, d) => both((s) => new THREE.SphereGeometry(r, 16, 10).scale(1, 1, 0.45).translate(EYE[0] * s, EYE[1] - 0.0004, EYE[2] + ER + d)),
  lids = () =>
    both((s) => {
      const g = new THREE.SphereGeometry(ER + 0.0014, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.41);
      return g.rotateX(0.16).translate(EYE[0] * s, EYE[1], EYE[2]);
    });

const lowerLids = () =>
  both((s) => new THREE.SphereGeometry(ER + 0.001, 20, 8, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34).translate(EYE[0] * s, EYE[1], EYE[2]));

let cache;
// Everything except hair is modelled once.
function bodyParts(fine) {
  const c = fine ? 1 : 1.5,
    brow = brows(),
    mouth = mouths();
  return [
    { part: 'top', skin: 'top', field: topShape, ...polygonise(topShape, [-0.48, 0.9, -0.17, 0.48, 1.54, 0.17], 0.0115 * c) },
    { part: 'trim', skin: 'top', field: trimShape, ...polygonise(trimShape, [-0.48, 0.86, -0.14, 0.48, 1.0, 0.14], 0.007 * c) },
    { part: 'cord', skin: 'top', field: cords, ...polygonise(cords, [-0.06, 1.26, 0.07, 0.06, 1.44, 0.13], 0.0045) },
    { part: 'legs', skin: 'legs', field: legShape, ...polygonise(legShape, [-0.19, 0.04, -0.14, 0.19, 1.08, 0.13], 0.0125 * c) },
    { part: 'shoe', skin: 'shoe', field: shoeShape, ...polygonise(shoeShape, [-0.16, 0.005, -0.1, 0.16, 0.16, 0.2], 0.0085 * c) },
    { part: 'sole', skin: 'shoe', field: soleShape, ...polygonise(soleShape, [-0.17, -0.02, -0.1, 0.17, 0.06, 0.2], 0.0085 * c) },
    { part: 'skin', skin: 'hand', field: handShape, ...polygonise(handShape, [-0.53, 0.7, -0.06, 0.53, 0.96, 0.08], 0.0056 * c) },
    { part: 'face', skin: 'head', field: headShape, ...polygonise(headShape, [-0.1, 1.42, -0.12, 0.1, 1.78, 0.13], fine ? 0.0046 : 0.006) },
    { part: 'brow', skin: 'head', field: brow, ...polygonise(brow, [-0.06, 1.655, 0.045, 0.06, 1.69, 0.1], 0.0024) },
    { part: 'mouth', skin: 'head', field: mouth, ...polygonise(mouth, [-0.03, 1.575, 0.065, 0.03, 1.59, 0.095], 0.0016) },
    { part: 'eye', skin: 'head', ...eyeballs() },
    { part: 'iris', skin: 'head', ...irises(0.0068, -0.0016) },
    { part: 'pupil', skin: 'head', ...irises(0.0034, 0.0002) },
    { part: 'lid', skin: 'lids', ...lids() },
    { part: 'lid', skin: 'head', ...lowerLids() },
  ];
}
const hairParts = (style, fine) => {
  const f = HAIR[style],
    k = fine ? 0.0065 : 0.0085,
    P = [
      {
        part: style === 'scarf' ? 'scarf' : style === 'beanie' ? 'hat' : 'hair',
        skin: style === 'scarf' ? 'scarf' : 'hair',
        field: f,
        ...polygonise(f, style === 'scarf' ? [-0.22, 1.24, -0.18, 0.22, 1.8, 0.18] : [-0.14, 1.26, -0.17, 0.14, 1.83, 0.14], k),
      },
    ];
  if (style === 'beanie') P.push({ part: 'hair', skin: 'hair', field: under, ...polygonise(under, [-0.1, 1.56, -0.13, 0.1, 1.72, 0.12], k) });
  return P;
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
    for (const [f, B] of fields) {
      const X = x + a * h,
        Y = y + b * h,
        Z = z + c * h;
      if (Y < B[0] - h || Y > B[1] + h) continue;
      d = Math.min(d, f(X, Y, Z));
    }
    o += (h - Math.max(d, -0.02)) / h;
  }
  return Math.max(0.32, 1 - o * 0.3);
};

export function personGeometry(look, fine = true) {
  cache ||= bodyParts(fine);
  const parts = [...cache.filter((p) => p.part !== 'cord' || look.hair !== 'scarf'), ...hairParts(look.hair, fine)],
    // the arms are not in the hood's shadow, so only nearby shapes are tested
    F = [
      [torsoCore, [0.9, 1.45]],
      [topShape, [0.92, 1.53]],
      [legShape, [0.06, 1.05]],
      [headShape, [1.44, 1.77]],
      [shoeShape, [0.01, 0.15]],
      [HAIR[look.hair], [look.hair === 'scarf' ? 1.22 : look.hair === 'long' ? 1.28 : 1.55, 1.83]],
    ];
  let nv = 0,
    ni = 0;
  for (const p of parts) {
    nv += p.pos.length / 3;
    ni += p.idx.length;
  }
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    colr = new Float32Array(nv * 3),
    si = new Uint8Array(nv * 4),
    sw = new Float32Array(nv * 4),
    idx = new Uint32Array(ni),
    ranges = [];
  let v = 0,
    q = 0;
  for (const p of parts) {
    const n = p.pos.length / 3;
    pos.set(p.pos, v * 3);
    if (p.pos[1] > 1.2) for (let i = v * 3 + 1; i < (v + n) * 3; i += 3) if (HEADED.has(p.skin)) pos[i] -= NECK * smooth(1.47, 1.57, pos[i]);
    nor.set(p.nor, v * 3);
    for (let i = 0; i < p.idx.length; i++) idx[q++] = p.idx[i] + v;
    if (!p.bind) {
      p.bind = [];
      for (let i = 0; i < n; i++) {
        const o = [];
        SKIN[p.skin](p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], o);
        o.sort((a, b) => b[1] - a[1]);
        o.length = Math.min(4, o.length);
        const s = o.reduce((t, e) => t + e[1], 0);
        p.bind.push(o.map((e) => [ID[e[0]], e[1] / s]));
      }
    }
    const tone = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p.bind[i].forEach(([b, w], k) => {
        si[(v + i) * 4 + k] = b;
        sw[(v + i) * 4 + k] = w;
      });
      tone[i] = p.field ? occlusion(p, i * 3, F) : 1;
    }
    ranges.push({ part: p.part, start: v, n, tone });
    v += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6);
  g.userData.ranges = ranges;
  paint(g, look);
  return g;
}

// Colours only: cheap, used when the look changes without a new hair style.
const HEADED_PARTS = new Set(['face']);
export function paint(g, look) {
  const C = (h) => new THREE.Color(h),
    skin = C(LOOKS.skin.set[look.skin]),
    hair = C(LOOKS.hairColor.set[look.hairColor]),
    top = C(LOOKS.top.set[look.top]),
    trim = look.top === 'black' ? C('#c9962f') : look.top === 'gold' ? C('#1b1b1d') : top.clone().multiplyScalar(0.62),
    dark = skin.r + skin.g + skin.b < 0.55,
    lip = skin.clone().lerp(C(dark ? '#5a2520' : '#a9463f'), 0.42),
    warm = skin.clone().lerp(C('#c4553f'), 0.2),
    pal = {
      skin,
      face: skin,
      lid: skin.clone().multiplyScalar(0.9),
      hair,
      brow: hair.clone().multiplyScalar(0.75).lerp(skin, look.hairColor === 'black' ? 0.05 : 0.15),
      top,
      trim,
      cord: look.top === 'white' ? C('#3a3a3c') : C('#d9d3c4'),
      legs: C(LOOKS.legs.set[look.legs]),
      shoe: C(look.legs === 'black' ? '#d6d2c8' : '#26262a'),
      sole: C('#d8d4c9'),
      eye: C('#e9e4dc'),
      mouth: lip.clone().multiplyScalar(0.42),
      iris: C(dark || look.hairColor !== 'blond' ? '#3a2313' : '#4a6a7c'),
      pupil: C('#070606'),
      scarf: C(SCARF[look.top]),
      hat: look.top === 'black' ? C('#c9962f') : C('#1d1d20'),
    },
    a = g.attributes.color,
    p = g.attributes.position,
    t = new THREE.Color();
  for (const r of g.userData.ranges)
    for (let i = 0; i < r.n; i++) {
      const v = r.start + i,
        x = Math.abs(p.getX(v)),
        y = p.getY(v) + (HEADED_PARTS.has(r.part) ? NECK : 0),
        z = p.getZ(v);
      t.copy(pal[r.part]);
      if (r.part === 'face') {
        t.lerp(lip, smooth(0.0045, -0.0005, lips(x, y, z)) * smooth(1.566, 1.572, y));
        t.lerp(warm, 0.75 * bump(Math.hypot(x - 0.04, y - 1.612), 0, 0.02) * smooth(0.03, 0.06, z) + 0.5 * bump(Math.hypot(x, y - 1.617), 0, 0.012) * smooth(0.085, 0.1, z));
      } else if (r.part === 'skin') t.lerp(warm, 0.35 * smooth(0.79, 0.76, y));
      else if (r.part === 'legs') {
        // worn denim: lighter on the thighs
        t.multiplyScalar(1 + 0.22 * bump(y, 0.72, 0.13) * smooth(0, 0.06, z));
        t.multiplyScalar(1 - 0.25 * smooth(0.077, 0.068, y));
      }
      // shaded skin stays warm rather than going grey
      const o = r.tone[i],
        s = r.part === 'face' || r.part === 'skin';
      a.setXYZ(v, t.r * (s ? o ** 0.6 : o), t.g * o, t.b * (s ? o ** 1.15 : o));
    }
  a.needsUpdate = true;
}

export const readLook = () => {
  let s;
  try {
    s = JSON.parse(localStorage.getItem('campus-look'));
  } catch {}
  const o = { ...DEFAULT_LOOK };
  for (const k in o) if (s && LOOKS[k].set[s[k]]) o[k] = s[k];
  return o;
};
export const saveLook = (o) => {
  try {
    localStorage.setItem('campus-look', JSON.stringify(o));
  } catch {}
};
