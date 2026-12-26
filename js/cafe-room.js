// Inside the Old Main Café: counter, pastry case, tables. Colours and counter follow a photograph of 2020; the rest of the room is a guess.
import { col } from './geo.js';
import { TONE } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { pane } from './library.js';
import { X0, Z1, BAY, ROOM } from './cafe.js';

export const CAFE_LOOK = {
  wall: '#efe6c8',
  base: '#3b2620',
  rail: '#5a2a22',
  trim: col('#5a2a22'),
  frame: '#5a2a22',
  floor: 'vct',
  floorK: [1.12, 1.0, 0.8],
  ceil: 'grid',
  lamp: 'lightCan',
  seats: [['#6d3a2a', CELL.weave], ['#55704f', CELL.weave], ['#a5682f', CELL.weave]],
  table: TONE.cherry,
  loungePanel: null,
};

const AMBER = [1.75, 0.92, 0.26],
  CHERRY = '#5b2a25',
  DARK = '#43201c',
  MAPLE = '#cf9468',
  STONE = '#6a5a52',
  BLACK = '#1b1b1e',
  IRON = '#3a322c';

// A panel of the counter: frame and slanting boards. x from, x to, in the plane z
function panel(f, x0, x1, z) {
  const h = 0.9;
  f.box(x0, 0, z - 0.03, x1, h, z, CHERRY, 'woodcube').box(x0, 0, z, x1, 0.12, z + 0.035, DARK, 'woodcube').box(x0, h - 0.1, z, x1, h, z + 0.035, DARK, 'woodcube');
  for (const x of [x0, x1]) f.box(x - 0.05, 0, z, x + 0.05, h, z + 0.045, DARK, 'woodcube');
  const w = x1 - x0 - 0.1,
    b = h - 0.22;
  for (let t = 0.09; t < w + b; t += 0.09) {
    const a = Math.max(0, t - b),
      c = Math.min(w, t);
    if (c - a > 0.03) f.beam([x0 + 0.05 + a, 0.12 + t - a, z + 0.004], [x0 + 0.05 + c, 0.12 + t - c, z + 0.004], 0.012, 0.012, DARK);
  }
}
export const CAFE_ROOMS = {
  'Old Main Café'(kit, Q, { F }) {
    const { y, ct } = F,
      [x0, z0, x1, z1] = ROOM;
    if (kit.build) {
      // a lid above the ceiling keeps the sun out of the corners
      kit.buf('plaster').poly([[x0 - 0.6, 0.3], [x1 + 0.6, 0.3], [x1 + 0.6, Z1], [x0 - 0.6, Z1]], y + ct + 0.2, false, [1, 1, 1], 1);
      // amber ceiling, and a floor of tan and orange lozenges
      for (const q of [ROOM, BAY]) kit.buf('plaster').poly([[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]], y + ct - 0.012, false, AMBER, 1);
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 9; j++) {
          const x = x0 + 0.75 + i * 1.32,
            z = z0 + 0.6 + j * 1.0;
          if ((i + j) % 2 || z > z1 - 0.4 || x > x1 - 0.5) continue;
          kit.buf('vct').quad([x - 0.66, y + 0.004, z], [x, y + 0.004, z - 0.5], [x + 0.66, y + 0.004, z], [x, y + 0.004, z + 0.5], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], j % 4 < 2 ? [1.25, 0.55, 0.24] : [1.0, 0.66, 0.38]);
        }
      // green panelling under the rail
      const G = '#40604a',
        low = (x, z, d, a) => Q.at(x, z, d).box(-a, 0.1, 0, a, 0.84, 0.02, G, 'woodcube');
      low(x0 + 0.056, (z0 + z1) / 2, 'E', (z1 - z0) / 2 - 0.08);
      low((x0 - 194.7) / 2, z0 + 0.056, 'S', (-194.7 - x0) / 2 - 0.08);
    }
    // --- behind the counter: maple cupboards along the east wall. x runs south, z into the room
    const f = Q.at(x1 - 0.06, 8.6, 'W');
    f.box(-2.7, 0.08, 0, 2.6, 0.88, 0.6, MAPLE, 'woodcube').box(-2.72, 0.88, 0, 2.62, 0.93, 0.64, STONE, 'marblecube').box(-2.7, 0, 0, 2.6, 0.08, 0.54, BLACK);
    f.box(-2.7, 0.93, 0, 2.6, 1.42, 0.015, [1.55, 1.12, 0.5], 'cube');
    f.box(-2.7, 1.42, 0, -0.85, 2.28, 0.36, MAPLE, 'woodcube').box(0.05, 1.42, 0, 1.2, 2.28, 0.36, MAPLE, 'woodcube');
    for (let i = 1; i < 4; i++) f.box(-2.7 + i * 0.462 - 0.006, 1.44, 0.36, -2.7 + i * 0.462 + 0.006, 2.26, 0.363, '#7d5236');
    for (const s of [0.09, 0.65]) f.box(s, 1.5, 0.36, s + 0.5, 2.2, 0.366, '#5d3b27').box(s + 0.06, 1.56, 0.365, s + 0.44, 2.14, 0.37, '#8a6a4e');
    for (let i = -2; i < 3; i++) f.box(-1.8 + i * 0.4 - 0.12, 1.4, 0.08, -1.8 + i * 0.4 + 0.12, 1.42, 0.2, [1.7, 1.4, 0.8], 'glowcube');
    f.add('fridgeTall', { x: -0.4, z: 0.36 }).block(0.4, 0.4, 2, -0.4, 0.36);
    // open shelves with plates and jugs
    for (const h of [1.45, 1.75, 2.05, 2.3]) f.box(1.2, h, 0, 2.6, h + 0.03, 0.3, MAPLE, 'woodcube');
    for (const [x, h, k] of [[1.45, 1.48, '#efeae0'], [1.95, 1.48, '#8a4b3a'], [2.35, 1.48, '#efeae0'], [1.6, 1.78, '#51606a'], [2.2, 1.78, '#c9b48a'], [1.4, 2.08, '#efeae0'], [2.0, 2.08, '#7d3f2c'], [2.4, 2.08, '#e2ddd0']])
      f.box(x - 0.07, h, 0.08, x + 0.07, h + 0.16, 0.2, k, k === '#efeae0' ? 'cube' : 'pipe');
    // sunflowers and greenery along the top
    for (let i = 0; i < 44; i++) {
      const x = -2.6 + (i / 43) * 3.8,
        h = 2.3 + kit.rnd() * 0.08,
        g = f.at(x, h, 0.18 + kit.rnd() * 0.14, kit.rnd() * 3);
      if (i % 6 === 3) g.box(-0.085, 0, -0.03, 0.085, 0.17, 0.03, '#e7a81c').box(-0.035, 0.05, -0.035, 0.035, 0.12, 0.035, '#4a2c16');
      else g.box(-0.11, 0, -0.05, 0.11, 0.1 + kit.rnd() * 0.09, 0.05, i % 2 ? '#476b34' : '#355428');
    }
    // the dark column that closes the south end
    f.box(2.75, 0, 0, 3.15, ct - 0.02, 1.9, CHERRY, 'woodcube').box(2.72, 2.3, 0, 3.18, 2.42, 1.95, DARK, 'woodcube').block(0.2, 0.95, 2, 2.95, 0.95);
    // --- the counter
    for (let i = 0; i < 4; i++) panel(f, -0.9 + i * 0.905, -0.9 + (i + 1) * 0.905, 2.55);
    f.box(-0.9, 0.12, 1.95, 2.72, 0.9, 2.52, DARK, 'woodcube').box(-0.98, 0.9, 1.88, 2.75, 0.95, 2.66, STONE, 'marblecube');
    f.block(1.85, 0.36, 1.3, 0.9, 2.26);
    // it turns away and ends in the pastry case
    const g = f.at(-0.9, 0, 2.55, -0.62);
    panel(g, -0.62, 0, 0);
    g.box(-0.62, 0.12, -0.6, 0, 0.9, -0.03, DARK, 'woodcube').box(-0.66, 0.9, -0.66, 0.06, 0.95, 0.1, STONE, 'marblecube');
    const c = g.at(-1.42, 0, -0.32);
    c.box(-0.76, 0, -0.42, 0.76, 0.4, 0.42, '#8c3d22', 'woodcube').box(-0.76, 0.4, -0.42, 0.76, 1.32, -0.36, '#2a2622').box(-0.76, 1.32, -0.42, 0.76, 1.36, 0.02, BLACK);
    for (const s of [-1, 1]) c.box(s * 0.76 - 0.015, 0.4, -0.42, s * 0.76 + 0.015, 0.46, 0.42, BLACK);
    const bread = ['#c98a45', '#e2c48c', '#8a4e28', '#d9a45c', '#f0dcc0', '#a83a30'];
    for (const [h, d] of [[0.46, 0.36], [0.76, 0.26], [1.05, 0.12]]) {
      c.box(-0.74, h, -0.36, 0.74, h + 0.015, d, '#c9cccf', 'steelcube').box(-0.72, h + 0.26, -0.34, 0.72, h + 0.275, -0.3, [1.7, 1.6, 1.35], 'glowcube');
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < (d > 0.2 ? 2 : 1); j++) {
          const x = -0.64 + i * 0.16,
            z = -0.2 + j * 0.24;
          if (h > 0.5) c.box(x - 0.055, h + 0.015, z - 0.05, x + 0.055, h + 0.07 + kit.rnd() * 0.04, z + 0.05, bread[(i + j * 2 + (h > 1 ? 3 : 0)) % 6], i % 3 ? 'pipe' : 'cube');
          else c.box(x - 0.035, h + 0.015, z - 0.035, x + 0.035, h + 0.21, z + 0.035, ['#c8372d', '#e8b62c', '#3c7a4a', '#e9e4d8', '#d2622a'][(i * 2 + j) % 5], 'pipe');
        }
    }
    if (kit.build) {
      const G = [[0.42, 0.4], [0.42, 0.78], [0.33, 1.06], [0.16, 1.26], [0, 1.34]];
      for (let i = 0; i < G.length - 1; i++) {
        const [a, h0] = G[i],
          [e, h1] = G[i + 1],
          P = [c.p(-0.75, a), c.p(0.75, a), c.p(0.75, e), c.p(-0.75, e)],
          n = [Math.sin(c.th) * (h1 - h0), a - e, Math.cos(c.th) * (h1 - h0)],
          l = Math.hypot(...n);
        kit.buf('glass').quad(...P.map((p, j) => [p[0], y + (j < 2 ? h0 : h1), p[1]]), n.map((v) => v / l), [0, 0, 1, 0, 1, 1, 0, 1], [1, 1, 1]);
      }
      for (const s of [-0.76, 0.76]) pane(kit, c.p(s, -0.36), c.p(s, 0.3), y + 0.46, y + 1.24);
    }
    g.block(1.1, 0.38, 1.3, -1.1, -0.3);
    // on the counter: till, espresso machine, urns, cups
    f.add('monitor', { x: -0.45, y: 0.95, z: 2.2, a: Math.PI, s: 0.62 });
    const e = f.at(1.75, 0.95, 2.15);
    e.box(-0.42, 0.06, -0.24, 0.42, 0.56, 0.24, BLACK).box(-0.4, 0.2, -0.27, 0.4, 0.42, -0.24, '#b9bcbf', 'steelcube').box(-0.44, 0.56, -0.26, 0.44, 0.6, 0.26, '#b9bcbf', 'steelcube').box(-0.42, 0, -0.32, 0.42, 0.05, 0.24, '#8c9094', 'steelcube');
    for (const x of [-0.2, 0.18]) e.box(x - 0.035, 0.18, -0.36, x + 0.035, 0.24, -0.24, '#d4d7d9', 'steelcube').box(x - 0.014, 0.19, -0.46, x + 0.014, 0.215, -0.34, BLACK);
    e.add('cups', { x: -0.2, y: 0.6 }).add('cups', { x: 0.2, y: 0.6, a: 1 });
    for (const x of [0.62, 0.84]) f.box(x - 0.09, 0.95, 2.12, x + 0.09, 1.28, 2.3, '#dfe1e2', 'pipe').box(x - 0.09, 1.28, 2.12, x + 0.09, 1.33, 2.3, BLACK, 'pipe').box(x - 0.02, 1.2, 2.3, x + 0.02, 1.25, 2.42, BLACK);
    f.add('cups', { x: 0.25, y: 0.95, z: 2.4 }).add('plant', { x: -0.8, y: 0.95, z: 2.36, s: 0.7 });
    for (const [x, k] of [[2.35, '#c8372d'], [2.5, '#e8b62c'], [2.62, '#3c7a4a']]) f.box(x - 0.05, 0.95, 2.3, x + 0.05, 1.15, 2.4, k);
    // spotlights on a bent rail
    let was = null;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        p = [-2.5 + t * 5.4, ct - 0.2, 3.1 + Math.sin(t * Math.PI) * 0.85];
      if (was) f.beam(was, p, 0.022, 0.022, '#b9bcbf', 'steelcube');
      was = p;
      if (i % 2) f.box(p[0] - 0.012, ct - 0.42, p[2] - 0.012, p[0] + 0.012, ct - 0.2, p[2] + 0.012, '#b9bcbf').box(p[0] - 0.045, ct - 0.52, p[2] - 0.045, p[0] + 0.045, ct - 0.42, p[2] + 0.045, [1.9, 1.7, 1.3], 'glowcube');
      if (i % 4 === 0) f.box(p[0] - 0.01, ct - 0.2, p[2] - 0.01, p[0] + 0.01, ct, p[2] + 0.01, '#b9bcbf');
    }
    if (kit.build) {
      const s = f.p(2.95, 1.96);
      kit.signs.push({ p: s, y: y + 1.5, n: [-1, 0], w: 0.62, h: 0.9, text: 'Coffee\nEspresso\nTea\nBagels\nSandwiches', bg: '#22201d', fg: '#f3e6c4' });
      kit.signs.push({ p: [-193.4, z0 - 0.075], y: y + 2.6, n: [0, -1], w: 2.1, h: 0.3, text: 'Old Main Café', fg: '#5a2a22' });
      kit.signs.push({ p: [X0, z1 - 0.075], y: y + 2.6, n: [0, -1], w: 2.1, h: 0.3, text: 'Terrace', fg: '#5a2a22' });
    }
    // --- tables, and soft seats along the west wall
    const o = { k: TONE.cherry, ck: TONE.walnut, chair: 'chairSlat' };
    for (const [x, z] of [[-196.3, 5.6], [-196.6, 8.4], [-196.9, 11.1], [-199.7, 5.4]]) Q.round(x, z, o);
    Q.sofa(-200.75, 8.6, 'E', 'sofa', 0);
    Q.sofa(-200.75, 11.2, 'E', 'loveseat', 1);
    Q.low(-199.5, 8.6, 'E');
    Q.sofa(-199.2, 10.6, 'S', 'armchair', 2, -0.4);
    Q.plant(-200.9, 12.4, 1.2);
    for (const [z, i] of [[6.6, 4], [9.9, 9]]) Q.hang(x0 + 0.06, z, 'E', 'frame', { y: 1.3, s: [1.1, 0.8, 1], cell: poster(i), k: CHERRY });
    for (const [x, z] of [[-199.6, 5.6], [-199.6, 8.7], [-199.6, 11.6], [-196.4, 6.9], [-196.6, 10.2], [-193, 5]]) Q.at(x, z).add('lightCan', { y: ct - 0.012 });
  },
  'Old Main Café, garden side'(kit, Q, { F }) {
    for (const s of [-1, 1]) {
      Q.round(X0 + s * 2.35, 14.3, { k: TONE.cherry, ck: TONE.walnut, chair: 'chairSlat', n: 3 });
      Q.at(X0 + s * 1.9, 14.6).add('lightCan', { y: F.ct - 0.012 });
    }
    if (kit.build) Q.at(X0, Z1 - 0.9).box(-0.9, 0, -0.6, 0.9, 0.012, 0.6, '#2f3033');
  },
  'Lower hallway'(kit, Q, { a, e, c, W: len, F }) {
    const n = Math.max(1, Math.round(len / 4.4));
    for (let i = 0; i < n; i++) Q.at(a + (len * (i + 0.5)) / n, 2.35, 'S').add('lightLinear', { y: F.ct });
    if (len < 9) return;
    for (const w of F.b.slots) {
      const f = Q.at(w.c, c, 'S');
      f.box(-w.w / 2 - 0.05, w.y0 - F.y - 0.05, -0.2, w.w / 2 + 0.05, w.y0 - F.y, 0.05, CHERRY, 'woodbar');
    }
    Q.hang(-204.2, F.L.rooms.find((r) => r.name === 'Old Main Café').at[1] - 0.06, 'N', 'corkboard', { y: 1.0, s: [1.5, 0.95, 1], k: CHERRY });
    for (const x of [-190.4, -214]) Q.at(x, 3.84, 'N').add('extinguisher', { y: 0.75 });
    for (const x of [-224, -197.8, -173]) Q.at(x, 3.84, 'N').add('frame', { y: 1.3, s: [0.9, 0.7, 1], cell: poster((x * -1) & 15), k: CHERRY });
    if (kit.build)
      for (const [x, s] of [[-222.2, '→'], [-168.6, '←']]) kit.signs.push({ p: [x, 3.84], y: F.y + 2.2, n: [0, -1], w: 1.7, h: 0.26, text: s === '→' ? '← Old Main Café' : 'Old Main Café →', bg: '#22201d', fg: '#f3e6c4' });
  },
};
