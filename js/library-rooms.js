// What stands in the libraries, floor by floor. Positions follow the library's own maps; furniture and colours follow published photographs.
import { TONE, col } from './interior-kit.js';
import { CELL, poster } from './interior-textures.js';
import { seat, hearth } from './rooms.js';
import { boxes, within, DIR } from './library-plans.js';
import { rail, roomOf } from './library.js';
import { COMMONS, COMMONS_LOOK, commonsRoom } from './commons.js';
import { CAFE_LOOK } from './cafe-room.js';
import { UG_LOOK } from './underground-room.js';
import { carrelsOf } from './carrels.js';
import { houseRoom } from './house-rooms.js';
import { TAYLOR_FLOORS, TAYLOR_LOOK, taylorRoom } from './taylor.js';

const TH = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 }, // the way a model faces
  WHITE = '#f3f1ea',
  TAN = [1.62, 1.2, 0.92],
  STEELY = '#c9c2ae',
  BROWN = ['#7a4a2c', CELL.leather],
  CREAMY = ['#e7dcc4', CELL.dots];

// Finishes. areas: floor -> [material, rectangle, tint] for parts of a floor
export const LOOK = {
  andrewslib: {
    wall: '#ece8dc',
    base: '#3a3632',
    trim: TONE.oak,
    frame: '#55504a',
    glassK: '#8d9092',
    floor: 'carpet',
    floorK: TAN,
    lamp: 'strip',
    areas: {
      0: [
        ['terrazzo', [-85, 59.5, -57, 67.2]],
        ['terrazzo', [-77.7, 36.4, -74.5, 91]],
        ['greycarpet', [-85, 36.4, -57, 91]],
      ],
      '-1': [['greycarpet', [-85, 36.4, -57, 91]]],
    },
    seats: [BROWN, ['#6d3a3a', CELL.weave], ['#5d6f7c', CELL.weave]],
    table: TONE.oak,
    loungePanel: null,
  },
  gaultlib: {
    wall: '#ede6d2',
    base: '#6b3d24',
    trim: col('#a5683a'),
    rail: '#a5683a',
    frame: '#a5683a',
    floor: 'greencarpet',
    lamp: 'lightTroffer',
    areas: { '-1': [['greycarpet', [-85, 1.5, -57, 36.4]]] },
    seats: [BROWN, ['#7d8a5e', CELL.weave], ['#a5683a', CELL.weave]],
    table: TONE.oak,
    loungePanel: null,
  },
  timken: {
    wall: '#ece8dc',
    base: '#2f231c',
    trim: col('#4a3126'),
    frame: '#3a271e',
    glassK: '#9a9d9f',
    floor: 'greycarpet',
    lamp: 'lightTroffer',
    ceil: 'grid',
    areas: { 0: [['terrazzo', [-131.6, 72.4, -120.4, 92]]] },
    seats: [BROWN, ['#53706a', CELL.weave]],
    table: TONE.espresso,
    loungePanel: null,
  },
  ...COMMONS_LOOK,
  kaukecafe: CAFE_LOOK,
  taylor: TAYLOR_LOOK,
  underground: UG_LOOK,
};

// Library of Congress classes as [class, last number, share of the shelves]; the numbers on the shelf ends are spread evenly between them.
const LC = (s) =>
  s.split(' ').map((q) => {
    const [c, n, w = 1] = q.split(':');
    return [c, +n, +w];
  });
const callAt = (list, t) => {
  const all = list.reduce((s, q) => s + q[2], 0);
  let u = t * all;
  for (const [c, n, w] of list) {
    if (u <= w) return `${c} ${Math.max(1, Math.round((u / w) * n))}`;
    u -= w;
  }
  return `${list.at(-1)[0]} ${list.at(-1)[1]}`;
};

function tools(kit, F) {
  const { y, S } = F,
    at = (x, z, d = 'S', turn = 0) => kit.frame(x, y + (F.L.decks.find((q) => within(q[0], x, z))?.[1] || 0), z, (TH[d] ?? d) + turn),
    sign = (x, h, z, d, text, w, tall, o = {}) => kit.build && kit.signs.push({ p: [x, z], y: y + h, n: DIR[d], w, h: tall, text, ...o }),
    wob = (a = 0.35) => (kit.rnd() - 0.5) * a;
  const Q = {
    y,
    at,
    sign,
    // Shelving. The rows run along x or z; signs give the call numbers at both ends.
    stacks([x0, z0, x1, z1], run, calls, { pitch = 1.5, k = STEELY, end = '#d6d0c0', turn = 0, bays: most = 99, low } = {}) {
      const list = calls && LC(calls),
        along = run === 'x',
        len = along ? x1 - x0 : z1 - z0,
        wide = along ? z1 - z0 : x1 - x0,
        bays = Math.min(most, Math.floor(len / 0.9)),
        n = Math.floor((wide - 0.55) / pitch) + 1,
        gap = n > 1 ? (wide - 0.55) / (n - 1) : 0;
      for (let i = 0; i < n; i++) {
        const o = (n > 1 ? 0.275 : wide / 2) + i * gap,
          c = along ? [(x0 + x1) / 2, z0 + o] : [x0 + o, (z0 + z1) / 2],
          f = at(c[0], c[1], along ? 'S' : 'E');
        for (let j = 0; j < bays; j++) f.add(low ? 'stackLow' : ['stack', 'stackB', 'stackC'][(i * 5 + j * 3 + ((i * j) % 4)) % 3], { x: (j - (bays - 1) / 2) * 0.9, k, a: (i + j) % 2 ? Math.PI : 0 });
        const h = bays * 0.45 + 0.02;
        for (const s of [-1, 1]) {
          f.box(s * h - 0.02, 0, -0.29, s * h + 0.02, low ? 1.16 : 2.2, 0.29, end);
          if (!list) continue;
          const p = f.p(s * (h + 0.028), 0),
            m = turn ? n - 1 - i : i,
            v = (q) => callAt(list, (m * 2 + q) / (n * 2)),
            d = along ? (s > 0 ? 'E' : 'W') : s > 0 ? 'N' : 'S';
          sign(p[0], low ? 0.9 : 1.62, p[1], d, `${v(0)} – ${v(1)}\n${v(1)} – ${v(2)}`, 0.34, 0.17, { bg: '#fbfaf4', fg: '#1c1a18', res: 260 });
        }
        f.block(h + 0.01, 0.28, low ? 1.2 : 2.2);
      }
    },
    // A plain row of desks with side walls, for study rooms outside the libraries
    carrelRow(x0, z0, x1, z1, d, { pitch = 1.24, model = 'carrelOpen', k = TONE.oak, skip } = {}) {
      const L = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(1, Math.floor(L / pitch + 0.02));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          x = x0 + (x1 - x0) * t,
          z = z0 + (z1 - z0) * t;
        if (skip?.(x, z)) continue;
        const f = at(x, z, d);
        f.add(model, { k });
        f.shadow(0.6, 0.36);
        // open on the side of the chair
        kit.solid(f.p(-0.6, -0.36), f.p(0.6, -0.36), f.y, f.y + 1.3);
        kit.solid(f.p(-0.6, 0.3), f.p(0.6, 0.3), f.y, f.y + 0.8);
        for (const s of [-0.6, 0.6]) kit.solid(f.p(s, -0.36), f.p(s, 0.34), f.y, f.y + 1.3);
        const used = kit.rnd();
        f.at(wob(0.1), 0, used < 0.5 ? 0.62 : 0.48, Math.PI + wob(used < 0.5 ? 0.7 : 0.1)).add('chairWood', { k: TONE.honey });
        if (used < 0.62) f.add(kit.pick(['laptop', 'bookstack', 'clutter', 'bookstack']), { y: 0.742, x: wob(0.5), z: 0.05, a: wob() });
        if (used < 0.3) f.add('bookstack', { y: 1.127, x: 0.36, z: -0.24, a: wob() });
        if (used > 0.9) f.at(0.75, 0, 0.75, wob(3)).add('backpack', { k: kit.pick(['#2b3a5c', '#1f1f23', '#6b2a2f']) });
      }
    },
    // The I.S. carrels of this floor (js/carrels.js) that lie in a rectangle
    seniors([x0, z0, x1, z1] = [-1e3, -1e3, 1e3, 1e3]) {
      for (const q of carrelsOf(F.b.key, F.k)) if (within([x0, z0, x1, z1], q.x, q.z)) Q.carrel(q);
    },
    carrel({ num, d, x, z, bare }) {
      const letter = { gaultlib: 'G', andrewslib: 'A', timken: 'T' }[F.b.key],
        green = letter === 'G',
        k = green ? TONE.honey : letter === 'T' ? (F.k === 2 ? TONE.birch : TONE.espresso) : TONE.oak,
        f = at(x, z, d),
        in_ = (p) => kit.rnd() < p,
        text = `${letter} ${letter === 'A' && num < 100 ? String(num).padStart(2, '0') : num}`;
      f.add(green ? 'carrelG' : bare ? 'carrelOpen' : 'carrel', { k });
      f.shadow(0.6, 0.36);
      // open on the side of the chair
      kit.solid(f.p(-0.6, -0.36), f.p(0.6, -0.36), f.y, f.y + 1.3);
      kit.solid(f.p(-0.6, 0.3), f.p(0.6, 0.3), f.y, f.y + 0.8);
      for (const s of [-0.6, 0.6]) kit.solid(f.p(s, -0.36), f.p(s, 0.34), f.y, f.y + 1.3);
      // number on the shelf, and on the wing that looks at the aisle
      const o = { bg: '#f7f3e6', fg: '#5b1a22', res: 420, font: '700 1px sans-serif' },
        up = f.y - y;
      let p = f.p(0, -0.089);
      sign(p[0], (green ? 1.16 : 1.12) + up, p[1], d, `${text}  Senior I.S.`, 0.38, 0.066, o);
      for (const s of [-1, 1]) {
        const [nx, nz] = [Math.round(s * f.c), Math.round(-s * f.s)];
        if (carrelsOf(F.b.key, F.k).some((q) => Math.hypot(q.x - x - nx * 1.2, q.z - z - nz * 1.2) < 0.5) || !F.inside(x + nx * 1.1, z + nz * 1.1)) continue;
        p = f.p(s * 0.603, green ? -0.09 : -0.02);
        sign(p[0], 1.16 + up, p[1], nx ? (nx > 0 ? 'E' : 'W') : nz > 0 ? 'S' : 'N', text, 0.26, 0.1, o);
      }
      // every carrel has an owner; two in three look like it today
      const back = -0.343,
        lived = in_(0.68),
        chair = f.at(wob(0.1), 0, lived ? 0.62 : 0.5, Math.PI + wob(lived ? 0.6 : 0.1)),
        h = green ? 0.746 : 0.741;
      chair.add('chairWood', { k: TONE.honey });
      f.add('nameCard', { x: -0.42, y: 0.93, z: back });
      if (!lived) {
        if (in_(0.5)) f.add('theses', { x: 0.36, y: h, z: -0.12, a: wob() });
        return;
      }
      const side = in_(0.5) ? 1 : -1;
      f.add(in_(0.6) ? 'laptop' : 'draft', { y: h, x: wob(0.1), z: 0.06, a: wob(0.2) });
      f.add(kit.pick(['draft', 'bookstack', 'theses', 'bookstack']), { y: h, x: side * 0.37, z: -0.04, a: wob(0.3), s: 0.78 });
      if (in_(0.45)) f.add('mug', { y: h, x: -side * 0.36, z: 0.12 + wob(0.1), a: kit.rnd() * 6, k: kit.pick(['#7c2d2f', '#e7b11e', '#f1eee4', '#2f5d8a', '#26272b']) });
      if (in_(0.55)) f.add('stickies', { x: 0.2 + wob(0.2), y: 0.84, z: back });
      if (in_(0.45)) f.add('poster', { x: -0.14, y: 0.8, z: back, s: [0.19, 0.27, 1], cell: poster((kit.rnd() * 16) | 0) });
      if (in_(0.2)) f.add('bookstack', { y: green ? 1.165 : 1.127, x: green ? -0.4 : 0.36, z: -0.24, a: wob() });
      if (in_(0.1)) f.add('plant', { y: h, x: -side * 0.44, z: -0.2, s: 0.7, k: '#d9d3c6' });
      if (in_(0.16)) chair.add('scarf', { k: kit.pick(['#ffffff', '#d9a5a0', '#a9bfa5']) });
      if (in_(0.16)) f.at(side * 0.4, 0, 0.12, wob(2)).add('backpack', { k: kit.pick(['#2b3a5c', '#1f1f23', '#6b2a2f']) });
    },
    // A sign on two rods, read from both sides: d and the opposite way
    hung(x, z, d, text, w, { tall = 0.24, back = text, bg = '#2a2622' } = {}) {
      const f = at(x, z, d),
        h = F.ct - 0.3;
      f.y = y;
      f.box(-w / 2, h - tall / 2, -0.02, w / 2, h + tall / 2, 0.02, bg);
      for (const s of [-1, 1]) f.box(s * (w / 2 - 0.12) - 0.005, h + tall / 2, -0.005, s * (w / 2 - 0.12) + 0.005, F.ct, 0.005, '#888');
      const n = DIR[d],
        o = { N: 'S', S: 'N', E: 'W', W: 'E' }[d];
      sign(x + n[0] * 0.024, h, z + n[1] * 0.024, d, text, w * 0.96, tall * 0.9, { fg: '#fff' });
      sign(x - n[0] * 0.024, h, z - n[1] * 0.024, o, back, w * 0.96, tall * 0.9, { fg: '#fff' });
    },
    // What is on which floor, beside a lift or stair
    directory(x, z, d) {
      sign(x, 1.55, z, d, F.b.key === 'gaultlib' ? 'GAULT LIBRARY\n4   Crow’s nest: I.S. carrels\n3   I.S. carrels, ERC, books J – L\n2   I.S. carrels, books PR – Z\n1   Research Help, I.S. carrels\nLower level   APEX, Registrar' : 'ANDREWS LIBRARY\n3   I.S. carrels, books A – HX\n2   I.S. carrels, media, books M – PR\n1   Circulation, CoRE, Writing Center\nLower 1   Special Collections, to APEX\nLower 2   I.S. carrels, periodicals', 1, 0.72, { bg: '#5b1a22', fg: '#fff', font: '600 1px sans-serif', res: 340 });
    },
    // Table with chairs along its sides (n a side) and, if ends, at the ends. The long side runs along x for d = 'S'.
    table(x, z, d = 'S', { w = 1.7, depth = 0.95, n = 2, ends = 0, k = TONE.oak, ck = TONE.honey, chair = 'chairWood', name = 'table', top = 0.746, load = 0.45, turn = 0 } = {}) {
      const f = at(x, z, d, turn);
      f.add(name === 'table' && k === WHITE ? 'tableWhite' : name, name === 'table' ? { k, s: [w / 1.5, 1, depth / 0.8] } : { k }).block(w / 2, depth / 2, 0.8);
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) f.at((i - (n - 1) / 2) * Math.min(0.85, w / n), 0, s * (depth / 2 + 0.24), (s > 0 ? Math.PI : 0) + wob()).add(chair, { k: ck });
      if (ends) for (const s of [-1, 1]) f.at(s * (w / 2 + 0.26), 0, 0, (-s * Math.PI) / 2 + wob()).add(chair, { k: ck });
      for (let i = 0; i < n; i++) if (kit.rnd() < load) f.at((i - (n - 1) / 2) * 0.8, top, 0.2 * (i % 2 ? -1 : 1), i % 2 ? Math.PI : 0).add(kit.pick(['laptop', 'bookstack', 'clutter', 'laptop']), { a: wob() });
      return f;
    },
    round(x, z, { k = WHITE, ck = '#3c3f44', chair = 'chairShell', n = 4 } = {}) {
      const f = at(x, z, wob(3));
      f.add(k === WHITE ? 'roundWhite' : 'roundTable', { k }).block(0.42, 0.42, 0.8);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283;
        f.at(Math.sin(a) * 0.82, 0, Math.cos(a) * 0.82, a + Math.PI + wob()).add(chair, { k: ck });
      }
      if (kit.rnd() < 0.4) f.add(kit.pick(['laptop', 'cups', 'bookstack']), { y: 0.752 });
    },
    // Row of computers on a long desk; the screens face d
    computers(x, z, d, n, { k = '#e9e6dc', w = 1.05 } = {}) {
      const f = at(x, z, d);
      f.add('tableWhite', { k, s: [(n * w) / 1.5, 1, 0.9] }).block((n * w) / 2, 0.36, 0.8);
      for (let i = 0; i < n; i++) {
        const g = f.at((i - (n - 1) / 2) * w, 0, 0);
        g.add('monitor', { y: 0.746, z: -0.08 }).box(-0.2, 0.746, 0.12, 0.2, 0.76, 0.26, '#2a2b2e');
        g.at(wob(0.1), 0, 0.68, Math.PI + wob()).add('chairSwivel', { k: '#8b8f93' });
      }
    },
    sofa: (x, z, d, name = 'armchair', i = 0, turn = 0) => seat(kit, at(x, z, d, turn), name, i),
    low(x, z, d = 'S') {
      at(x, z, d).add('lowTable', { k: S.table }).add(kit.pick(['bookstack', 'plant', 'cups']), { y: 0.425, x: 0.15 }).block(0.55, 0.32, 0.45);
    },
    group(x, z, d, i = 0) {
      const f = at(x, z, d);
      f.add('lowTable', { k: S.table }).block(0.55, 0.32, 0.45);
      if (kit.rnd() < 0.6) f.add('bookstack', { y: 0.425 });
      seat(kit, f.at(0, 0, -1.25), i % 2 ? 'loveseat' : 'sofa', i);
      for (const s of [-0.62, 0.62]) seat(kit, f.at(s, 0, 1.2, Math.PI + s * 0.3), 'armchair', i + 1);
    },
    // Counter from corner to corner
    counter(x0, z0, x1, z1, { h = 1.06, front = '#8e1f24', top = '#c7bfae', gap = 1.2 } = {}) {
      const f = kit.frame((x0 + x1) / 2, y, (z0 + z1) / 2),
        a = (x1 - x0) / 2,
        c = (z1 - z0) / 2;
      f.box(-a + 0.03, 0.1, -c + 0.03, a - 0.03, h - 0.05, c - 0.03, front).box(-a + 0.06, 0, -c + 0.06, a - 0.06, 0.1, c - 0.06, '#222');
      f.box(-a, h - 0.05, -c, a, h, c, top, 'marblecube');
      const long = a > c,
        n = Math.floor((long ? 2 * a : 2 * c) / gap);
      for (let i = 1; i < n; i++) {
        const u = ((i / n) * 2 - 1) * (long ? a : c);
        long ? f.box(u - 0.012, 0.12, -c + 0.022, u + 0.012, h - 0.06, c - 0.022, '#b9bcbf', 'steelcube') : f.box(-a + 0.022, 0.12, u - 0.012, a - 0.022, h - 0.06, u + 0.012, '#b9bcbf', 'steelcube');
      }
      f.block(a, c, h);
      return f;
    },
    pier(x, z, r = 0.32, k = '#b9a694') {
      const f = at(x, z);
      f.box(-r, 0, -r, r, F.ct, r, k, 'marblecube').box(-r - 0.02, 0, -r - 0.02, r + 0.02, 0.14, r + 0.02, '#4a3a2e');
      f.block(r, r, 3);
    },
    // A board, screen, clock or picture on a wall that faces d
    hang: (x, z, d, name, o = {}) => at(x, z, d).add(name, o),
    copier(x, z, d) {
      at(x, z, d).add('copier').block(0.36, 0.34, 1.1);
    },
    plant(x, z, s = 1.25) {
      at(x, z).add('floorPlant', { s }).block(0.22, 0.22, 1);
    },
    shelf(x, z, d, { w = 1, h = 2, k = TONE.oak } = {}) {
      at(x, z, d).add('bookcase', { k, s: [w / 0.8, h / 0.92, 1.05] }).block(w / 2, 0.16, h);
    },
    display(x, z, d, n = 1, k = TONE.oak) {
      const f = at(x, z, d);
      for (let i = 0; i < n; i++) f.add('slant', { x: (i - (n - 1) / 2) * 0.92, k });
      f.block(n * 0.46, 0.2, 1.7);
    },
    notice(x, z, d, w = 1.4) {
      at(x, z, d).add('corkboard', { y: 1.05, s: [w, 0.95, 1], k: S.trim });
    },
    // Ceiling lights on a grid, where there is a ceiling
    lights([x0, z0, x1, z1], name, sx, sz, d = 'S', h = F.ct, free) {
      const nx = Math.max(1, Math.round((x1 - x0) / sx)),
        nz = Math.max(1, Math.round((z1 - z0) / sz));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const x = x0 + ((x1 - x0) * (i + 0.5)) / nx,
            z = z0 + ((z1 - z0) * (j + 0.5)) / nz;
          if (free && !free(x, z)) continue;
          const f = at(x, z, d).at(0, 0, 0);
          f.y = y;
          name === 'strip' ? f.add('lightLinear', { y: h, s: [1.9, 1, 1.6] }) : f.add(name, { y: h });
        }
    },
  };
  return Q;
}

export function furnishRoom(kit, F, r) {
  const Q = tools(kit, F),
    [x0, z0, x1, z1] = r.at,
    { y, S } = F,
    // inner faces
    out = (x, z) => !F.inside(x, z),
    a = out(x0 - 0.5, (z0 + z1) / 2) ? x0 + 0.3 : x0 + 0.06,
    e = out(x1 + 0.5, (z0 + z1) / 2) ? x1 - 0.3 : x1 - 0.06,
    c = out((x0 + x1) / 2, z0 - 0.5) ? z0 + 0.3 : z0 + 0.06,
    g = out((x0 + x1) / 2, z1 + 0.5) ? z1 - 0.3 : z1 - 0.06,
    X = (a + e) / 2,
    Z = (c + g) / 2,
    W = e - a,
    D = g - c,
    chairs = { chair: 'chairSwivel', ck: '#8b8f93', k: WHITE };
  kit.seed(r.name + F.k);
  if (r.type !== 'L' && r.type !== 'Z' && F.k !== 3) Q.lights([a, c, e, g], S.lamp === 'strip' ? 'lightTroffer' : S.lamp, 2.6, 2.6);
  // free wall for boards: the side opposite the door, else a side wall
  const door = r.doors[0]?.side,
    far = { W: ['E', e, Z, 'W'], E: ['W', a, Z, 'E'], N: ['S', X, g, 'N'], S: ['N', X, c, 'S'] }[door || 'S'],
    board = (side) => ({ N: [X, c, 'S'], S: [X, g, 'N'], W: [a, Z, 'E'], E: [e, Z, 'W'] })[side];
  if (F.b.spec.house) return houseRoom(kit, F, r, [a, c, e, g]);
  if (F.b.key === 'taylor') return taylorRoom(kit, Q, { a, c, e, g, X, Z, W, D, F, r });
  if (commonsRoom[r.name]) return commonsRoom[r.name](kit, Q, { a, c, e, g, X, Z, W, D, F });
  switch (r.name) {
    case 'Group study': {
      Q.table(X + (door === 'W' ? 0.35 : 0), Z, W > D ? 'S' : 'E', { w: Math.min(2.2, Math.max(W, D) - 1.9), n: 2, depth: 1.05, load: 0.7 });
      const side = door === 'W' || door === 'E' ? 'N' : 'W',
        [bx, bz, bd] = board(side);
      Q.hang(bx, bz, bd, 'whiteboard', { y: 0.95, s: [Math.min(2.2, (side === 'N' ? W : D) - 1), 1.15, 1] });
      const o = board(side === 'N' ? 'S' : 'E');
      if (!out(...{ N: [X, z0 - 0.5], S: [X, z1 + 0.5], E: [x1 + 0.5, Z], W: [x0 - 0.5, Z] }[side === 'N' ? 'S' : 'E'])) Q.hang(o[0], o[1], o[2], 'clock', { y: 2.15 });
      break;
    }
    case 'Collaboration Room A':
    case 'Collaboration Room B':
      Q.table(X - 0.6, Z, 'S', { w: 3, n: 3, depth: 1.2, ends: 0, ...chairs });
      Q.hang(X - 0.4, c, 'S', 'tv', { y: 1.15 });
      Q.hang(X + 1.6, c, 'S', 'whiteboard', { y: 0.95, s: [1.7, 1.15, 1] });
      Q.hang(X - 0.4, g, 'N', 'whiteboard', { y: 0.95, s: [2.6, 1.15, 1] });
      break;
    case 'The Cube':
      // six tables, rows of chairs, a wall to present on
      Q.hang(X, c + 0.02, 'S', 'screen', { y: 0.95, s: [2.4, 1.5, 1] });
      for (const s of [-1.9, 1.9]) Q.hang(X + s, c + 0.02, 'S', 'whiteboard', { y: 0.95, s: [1.1, 1.2, 1] });
      Q.at(X - 1.9, c + 1.3).add('lectern', { k: TONE.walnut }).block(0.3, 0.2, 1.1);
      for (let i = 0; i < 6; i++) Q.table(X + (i % 2 ? 1.25 : -1.25), c + 3.4 + ((i / 2) | 0) * 3.4 + (i > 1 ? 0.35 : 0), 'S', { w: 1.5, depth: 0.7, n: 2, load: 0.3, ...chairs });
      break;
    case 'Writing Center': {
      const f = Q.at(X - 0.4, g + 0.02, 'N');
      hearth(kit, f, 0);
      Q.at(X - 0.4, Z + 3.1).add('rug', { k: '#ffffff', cell: CELL.persian, s: [3.2, 0.012, 2.4] });
      Q.sofa(X - 2.3, g - 2.5, 'E', 'sofa', 1);
      Q.sofa(X + 1.5, g - 2.5, 'W', 'loveseat', 0);
      Q.low(X - 0.4, g - 2.5, 'E');
      Q.at(X, Z - 2.4).add('lightBowl', { y: F.ct });
      for (const [x, z] of [
        [X - 1.4, c + 3.5],
        [X + 1.5, c + 1.6],
        [X + 1.5, c + 5],
        [X - 1.4, c + 6.2],
      ])
        Q.round(x, z, { k: TONE.oak, ck: TONE.honey, chair: 'chairWood', n: 3 });
      Q.hang(X + 0.8, c, 'S', 'whiteboard', { y: 0.95, s: [2.4, 1.15, 1] });
      Q.shelf(X - 2.6, g - 0.22, 'N', { h: 1.9 });
      Q.sign(X + 0.8, 2.35, c + 0.015, 'S', 'Writing Center', 1.8, 0.26);
      break;
    }
    case 'Digital Studio':
      for (const z of [c + 2.2, c + 6]) for (const s of [0, 1]) Q.computers(X + 0.6, z + (s ? 0.42 : -0.42), s ? 'S' : 'N', 3, {});
      Q.computers(X + 0.4, g - 0.5, 'N', 4, {});
      Q.hang(X, c, 'S', 'tv', { y: 1.25 });
      Q.hang(X + 2, c, 'S', 'whiteboard', { y: 0.95, s: [1.6, 1.15, 1] });
      break;
    case 'Conference room':
      Q.table(X - 0.3, Z, 'S', { w: 4, n: 4, depth: 1.25, ends: 1, k: TONE.walnut, ck: '#2b3340', chair: 'chairSwivel', load: 0.3 });
      Q.hang(X, c, 'S', 'tv', { y: 1.1, s: 1.3 });
      Q.hang(X, g, 'N', 'whiteboard', { y: 0.95, s: [2.4, 1.15, 1] });
      break;
    case 'Carrel room':
      Q.seniors(r.at);
      Q.hang(e, c + 2, 'W', 'corkboard', { y: 1.05, s: [1.2, 0.95, 1], k: S.trim });
      break;
    case 'Halbedel Room':
      Q.table(X, Z + 0.3, 'S', { w: 4.4, depth: 1.3, n: 5, ends: 1, k: TONE.walnut, ck: TONE.walnut, load: 0.4 });
      Q.hang(e, Z, 'W', 'screen', { y: 0.95, s: [2.2, 1.45, 1] });
      for (const s of [-1.6, -0.5, 0.6, 1.7]) Q.shelf(X + s + 0.4, g - 0.2, 'N', { h: 1.5, k: TONE.walnut });
      break;
    case 'Bechtel Room':
    case 'Nesbitt Room':
      Q.table(X - 0.3, Z, 'S', { w: 3.6, depth: 1.2, n: 4, ends: 1, k: TONE.walnut, ck: '#2b3340', chair: 'chairSwivel', load: 0.5 });
      Q.hang(X - 0.3, c, 'S', 'whiteboard', { y: 0.95, s: [3, 1.15, 1] });
      Q.hang(X - 0.3, g, 'N', 'tv', { y: 1.1, s: 1.2 });
      Q.hang(e, g - 1, 'W', 'clock', { y: 2.15 });
      break;
    case 'Longbrake Commons':
      for (const [i, z] of [c + 2, c + 5.6, c + 9.3].entries()) {
        Q.group(a + 2.2, z, 'S', i);
        if (i !== 1) Q.round(e - 1.9, z + (i ? -0.9 : 1.3));
      }
      Q.table(e - 1.7, Z, 'S', { w: 1.7, ...chairs });
      Q.hang(X, c, 'S', 'tv', { y: 1.15, s: 1.2 });
      Q.plant(a + 0.4, g - 0.5);
      Q.hang(X, g, 'N', 'whiteboard', { y: 0.95, s: [2.4, 1.15, 1] });
      break;
    case 'Studio A':
      Q.at(e - 0.05, Z, 'W').box(-1.9, 0.1, 0, 1.9, 2.4, 0.04, '#2f7d4b');
      Q.at(X - 1.2, c + 1).add('softbox').block(0.3, 0.3, 1.2);
      Q.at(X - 1.2, g - 1, 'N').add('softbox').block(0.3, 0.3, 1.2);
      Q.at(X + 1.6, Z, 'W').add('stool', { k: TONE.birch });
      Q.computers(a + 1.6, g - 0.5, 'N', 2);
      break;
    case 'Digital Collections':
      for (const z of [c + 1.6, c + 4.8]) Q.computers(X + 0.8, z, 'S', 3, { w: 1.3 });
      Q.table(X + 0.4, c + 8.2, 'S', { w: 2.6, depth: 1.2, n: 3, ...chairs, load: 0.9 });
      for (let i = 0; i < 4; i++) Q.at(X - 0.6 + i * 1.05, g - 0.32, 'N').add('mapcase').block(0.5, 0.3, 1.1);
      break;
    case 'McCoy Lab':
      Q.hang(X + 0.4, c, 'S', 'screen', { y: 0.95, s: [2.4, 1.5, 1] });
      for (let i = 0; i < 3; i++) Q.computers(X + 0.5, c + 3.2 + i * 2.2, 'S', 4);
      break;
    case 'Special Collections': {
      // reading tables behind the glass, a service desk, cases, and the stacks beyond
      Q.counter(-79.6, 75, -77.2, 75.7, { front: '#6a4530', top: '#5a3a28' });
      Q.at(-78.6, 76.5, 'N').add('chairSwivel', { k: '#2b3340' });
      Q.at(-78.1, 75.4, 'S').add('monitor', { y: 1.06 });
      for (const z of [77.6, 80.4]) for (const x of [-82.4, -74.2]) Q.table(x, z, 'S', { w: 2.4, depth: 1.2, n: 2, name: 'readTable', k: TONE.walnut, ck: TONE.walnut, load: 0.3 });
      for (const z of [77.2, 80.2]) Q.at(-78.3, z).add('vitrine', { k: TONE.walnut }).block(0.62, 0.32, 1);
      for (let i = 0; i < 6; i++) Q.shelf(a + 0.8 + i * 1.05, 73.55, 'S', { h: 2.1, k: TONE.walnut });
      rail(kit, F, [-84.7, 82.9, -71.1, 82.9]);
      Q.stacks([-84.2, 83.8, -71.9, 90.4], 'x', '', { k: '#8d8a80', pitch: 1.3 });
      Q.hang(e, 80, 'W', 'frame', { y: 1.35, s: [1.2, 0.85, 1], cell: poster(6), k: TONE.walnut });
      Q.hang(e, 78, 'W', 'frame', { y: 1.35, s: [0.8, 1, 1], cell: poster(3), k: TONE.walnut });
      break;
    }
    case 'Davis Room':
      // microforms
      for (let i = 0; i < 6; i++) Q.at(a + 0.6 + i * 1.05, c + 0.32, 'S').add('mapcase', { s: [1, 1.25, 1] }).block(0.5, 0.3, 1.3);
      Q.computers(X - 0.6, g - 0.5, 'N', 4, { w: 1.2 });
      Q.table(X - 0.4, Z - 0.1, 'S', { w: 2, load: 0.6 });
      break;
    case 'Academic Resource Center':
      // on the map "Learning Center": tutoring, coaching
      for (const [x, z] of [
        [X - 2.3, c + 1.7],
        [X + 0.6, c + 1.7],
        [X - 2.3, c + 4.3],
        [X + 0.3, c + 4.3],
        [X - 1.6, c + 6.9],
      ])
        Q.table(x, z, 'S', { w: 1.5, depth: 0.75, ...chairs, k: TONE.birch });
      Q.shelf(X + 1.4, g - 0.2, 'N', { w: 1.2, h: 1.9 });
      Q.shelf(X + 2.7, g - 0.2, 'N', { w: 1.2, h: 1.9 });
      Q.hang(X - 1, g, 'N', 'whiteboard', { y: 0.95, s: [2.4, 1.15, 1] });
      Q.hang(X - 1.2, c, 'S', 'tv', { y: 1.2 });
      Q.sign(X + 1.8, 1.75, c + 0.015, 'S', 'Tutoring\nAcademic coaching\nSupport for students\nwith disabilities', 1.5, 0.75, { bg: '#5b1a22', fg: '#fff' });
      break;
    case 'Registrar': {
      Q.counter(a + 0.2, c + 4.6, e - 1.4, c + 5.2, { front: TONE.honey, top: '#4d4a45' });
      for (const x of [a + 1.2, a + 3]) {
        Q.at(x, c + 4.9, 'N').add('monitor', { y: 1.06 });
        Q.at(x, c + 3.9, 'S').add('chairSwivel', { k: '#2b3340' });
      }
      for (let i = 0; i < 5; i++) Q.at(a + 0.6 + i * 1.05, c + 0.32, 'S').add('mapcase').block(0.5, 0.3, 1.1);
      Q.table(X, c + 2.2, 'S', { w: 1.6, n: 1, ...chairs, load: 0.9 });
      Q.sign(X, 2.25, c + 0.015, 'S', 'Registrar', 1.6, 0.3);
      break;
    }
    case 'Experiential Learning':
      Q.group(a + 2, Z - 0.1, 'S', 0);
      for (const x of [X + 0.6, X + 3.6]) {
        Q.table(x, Z - 0.6, 'S', { w: 1.6, depth: 0.8, n: 2, ...chairs, k: TONE.birch, load: 0.8 });
        Q.shelf(x, c + 0.2, 'S', { w: 1.2, h: 1.9 });
      }
      Q.hang(e, Z, 'W', 'corkboard', { y: 1.05, s: [2, 1, 1], k: S.trim });
      Q.sign(X - 1.2, 1.8, c + 0.02, 'S', 'Internships\nAPEX Fellowships\nCommunity engagement', 1.7, 0.62, { bg: '#e7b11e', fg: '#22201d' });
      break;
    case 'Entrepreneurship and Career Planning': {
      // the north half next to the dean's office for the Center for Entrepreneurship, the rest for careers
      const m = 13.6;
      Q.at(X + 0.7, m).box(-2.4, 0, -0.05, 2.4, F.ct, 0.05, S.wall).block(2.4, 0.06, 2.4);
      Q.table(X + 0.4, 9.8, 'E', { w: 2.6, depth: 1.2, n: 3, ...chairs, load: 0.6 });
      Q.hang(X + 0.7, m - 0.06, 'N', 'whiteboard', { y: 0.95, s: [3, 1.25, 1] });
      Q.at(X + 1.2, 9.6).add('rug', { k: '#e2b84c', cell: CELL.circles, s: [2.6, 0.01, 3.6] });
      Q.sign(X + 0.7, 2.4, m - 0.07, 'N', 'Center for Entrepreneurship', 3, 0.24);
      Q.sign(X + 0.7, 2.4, m + 0.07, 'S', 'Career Planning', 2, 0.26);
      Q.display(X + 0.7, m + 0.28, 'S', 4);
      Q.group(X + 0.7, 17, 'E', 0);
      for (const z of [20.6, 23.2]) Q.table(X + 1.2, z, 'S', { w: 1.6, depth: 0.8, n: 1, ...chairs, k: TONE.birch, load: 0.9 });
      Q.at(X + 0.4, g - 0.5, 'N').add('softbox').block(0.3, 0.3, 1.2);
      Q.hang(X - 1.3, g, 'N', 'tv', { y: 1.2 });
      Q.sign(X + 1.7, 1.75, g - 0.015, 'N', 'Walk-in résumé reviews\nInterview practice\nLinkedIn headshots', 1.7, 0.62, { bg: '#5b1a22', fg: '#fff' });
      break;
    }
    case 'Testing rooms':
      for (const z of [c + 0.9, c + 2.9, c + 4.9]) for (const x of [e - 0.5, e - 2.3]) {
        Q.at(x, z, 'W').add('carrelOpen', { k: TONE.birch }).block(0.6, 0.36, 1.3).at(0, 0, 0.6, Math.PI).add('chairWood', { k: TONE.honey });
      }
      Q.hang(a, c + 1.6, 'E', 'clock', { y: 2.1 });
      Q.sign(a + 0.015, 1.7, c + 2.4, 'E', 'Quiet please\nTesting', 0.7, 0.3, { bg: '#5b1a22', fg: '#fff' });
      break;
    case 'Academic Advising':
      for (const z of [c + 1.5, c + 5.4]) {
        Q.at(a + 0.4, z, 'E').add('tableWhite', { k: TONE.birch, s: [1, 1, 0.8] }).block(0.75, 0.33, 0.8).add('laptop', { y: 0.746, x: 0.1 });
        Q.at(a + 1.15, z, 'W').add('chairSwivel', { k: '#2b3340' });
        Q.shelf(a + 0.18, z + 1.45, 'E', { w: 1, h: 1.8 });
      }
      Q.sofa(X, g - 0.5, 'N', 'loveseat', 2);
      break;
    case 'Global Engagement':
      Q.table(X - 1.2, Z, 'S', { w: 1.7, depth: 0.8, ...chairs, k: TONE.birch, load: 0.8 });
      Q.hang(X - 1.4, c, 'S', 'frame', { y: 1.1, s: [2, 1.1, 1], cell: CELL.globe, k: TONE.walnut });
      Q.at(X + 1.5, c + 0.6).add('globe').block(0.4, 0.4, 1.3);
      Q.sofa(X + 1.6, g - 0.55, 'N', 'loveseat', 1);
      Q.shelf(a + 0.2, Z, 'E', { w: 1.2, h: 1.8 });
      Q.sign(X + 1.4, 2.2, c + 0.015, 'S', 'Off-Campus Studies', 1.7, 0.24);
      break;
    case 'Educational Resources Center':
      Q.stacks([-75.9, 29.8, -71.9, 35.7], 'x', '', { low: 1, pitch: 1.45, k: TONE.birch, end: TONE.birch });
      Q.stacks([-69.4, 31.6, -66.1, 35.7], 'x', '', { low: 1, pitch: 1.9, k: TONE.birch, end: TONE.birch });
      Q.round(-70.6, 33.6, { k: TONE.birch, ck: '#c9573d' });
      Q.at(-67.7, 29.6).add('rug', { k: '#6f9a5c', cell: CELL.circles, s: [2.4, 0.012, 1.8] }).add('beanbag', { x: -0.6, k: '#c9573d' }).add('beanbag', { x: 0.6, k: '#2f5d8a' });
      Q.sign(-71, 2.52, 27.73, 'N', 'Educational Resources Center', 3, 0.22);
      break;
    case "The crow's nest":
      Q.seniors();
      Q.sofa(-66, 9.3, 'S', 'loveseat', 0);
      Q.sofa(-76, 9.3, 'S', 'loveseat', 1);
      Q.sign(-71, 2.2, 17.93, 'N', 'Silent study', 1.1, 0.18);
      Q.lights([a, c, e, g], 'lightTroffer', 3, 3);
      if (kit.build) kit.buf('plaster').quad([-71.8, y + 1.5, 22.5], [-70.2, y + 1.5, 22.5], [-70.2, y + 2.36, 18], [-71.8, y + 2.36, 18], [0, -1, 0], null, [1, 1, 1]);
      break;
    case 'Computer lab':
      Q.hang(X, c + 0.02, 'S', 'screen', { y: 0.95, s: [2.6, 1.5, 1] });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) Q.computers(X - 0.35 + s * 2.25, c + 3.4 + i * 2, 'S', 3, { w: 1.1 });
      Q.table(X - 2.4, c + 1.4, 'S', { w: 1.5, n: 0, ...chairs });
      Q.hang(e, 88.5, 'W', 'clock', { y: 2.15 });
      break;
  }
}

const FLOORS = {
  andrewslib: {
    0: lobby,
    1: andrews2,
    2: andrews3,
    '-1': andrewsLow1,
    '-2': andrewsLow2,
  },
  gaultlib: { 0: gault1, 1: gault2, 2: gault3, 3: () => {}, '-1': apex },
  timken: { 0: timken1, 1: timken2, 2: timken3 },
  ...COMMONS,
  taylor: TAYLOR_FLOORS,
};
export function* furnishFloor(kit, F) {
  const Q = tools(kit, F);
  kit.seed('floor' + F.k);
  if (!F.L.foot)
    for (const q of boxes(F.b))
      if (F.b.key !== 'timken' || q !== boxes(F.b)[0] || F.k === 0)
        Q.lights(
          q,
          F.S.lamp,
          F.S.lamp === 'strip' ? 3.1 : 3.2,
          F.S.lamp === 'strip' ? 2.4 : 3.2,
          'S',
          F.ct,
          (x, z) => F.inside(x, z) && !roomOf(F, x, z) && !F.b.plan.flights?.some((f) => f.k === F.k && within(f.at, x, z, 0.4)) && !F.b.plan.levels[F.k + 1]?.voids?.some((v) => within(v, x, z, 0.5)),
        );
  yield;
  yield* FLOORS[F.b.key]?.[F.k]?.(kit, F, Q) || [];
  // way out signs over the stairs
  for (const r of F.L.rooms)
    if (r.shaft && !r.lift && r.doors.length) {
      const d = r.doors[0],
        [dx, dz] = DIR[d.side],
        x = dx ? (dx > 0 ? r.at[2] : r.at[0]) + dx * 0.075 : d.u,
        z = dz ? (dz > 0 ? r.at[3] : r.at[1]) + dz * 0.075 : d.u;
      Q.at(x, z, d.side).add('exit', { y: 2.42 });
    }
}

// --- Andrews ------------------------------------------------------------------------------------
function* lobby(kit, F, Q) {
  const { y, ct } = F;
  kit.keep = true; // you look down on this part from the second floor
  // Circulation: red panels under a stone top, a yellow wall behind, long lamps over it
  Q.counter(-74.8, 67.4, -69.9, 68.2);
  Q.counter(-70.7, 68.2, -69.9, 72.4);
  for (const x of [-73.7, -72.2]) {
    Q.at(x, 67.85, 'S').add('monitor', { y: 1.06 });
    Q.at(x, 69, 'N').add('chairSwivel', { k: '#2b2b2f' });
  }
  Q.at(-70.3, 69.6, 'W').add('monitor', { y: 1.06 });
  for (const x of [-73.6, -72.35, -71.1]) {
    const f = Q.at(x, 67.8);
    f.add('lightLinear', { y: 2.3, s: [0.9, 1.2, 1.3] });
    for (const s of [-0.4, 0.4]) f.box(s - 0.005, 2.3, -0.005, s + 0.005, ct, 0.005, '#999');
  }
  const h = Q.at(-72.35, 67.42, 'N');
  h.box(-2.45, ct - 0.34, 0, 2.45, ct, 0.06, WHITE);
  Q.sign(-72.35, ct - 0.17, 67.34, 'N', 'Circulation', 1.9, 0.28);
  for (let i = 0; i < 3; i++) Q.shelf(-73.9 + i * 1.1, 74.35, 'N', { h: 2, k: '#d8d2c2' });
  Q.at(-71, 73.9, 'N').add('copier').block(0.36, 0.34, 1.1);
  kit.solid([-74.8, 68.2], [-74.8, 74.6], y, y + 1.1); // staff side
  Q.at(-74.8, 71.4, 'W').box(-3.2, 0, -0.04, 3.2, 1.06, 0.04, '#8e1f24');
  yield;
  // Marble-clad piers, the west entrance between two bronze figures
  for (const [x, z] of [
    [-66.3, 60.1],
    [-75.9, 60.1],
    [-69.3, 66.7],
    [-75.5, 66.7],
    [-81.9, 58.8],
    [-81.9, 63.2],
  ])
    Q.pier(x, z);
  const g = Q.at(-81.9, 61, 'E');
  g.box(-2.5, 2.24, -0.2, 2.5, ct, 0.2, WHITE);
  Q.sign(-81.69, 2.48, 61, 'E', 'Independent Minds, Working Together', 3.7, 0.3);
  for (const z of [59.1, 62.9]) Q.at(-83.5, z, 'E').add('statue').block(0.34, 0.34, 1.9);
  Q.at(-83.2, 61).box(-1.2, 0, -1, 1.2, 0.015, 1, '#2f3033');
  Q.at(-58.6, 62).box(-1.1, 0, -1.3, 1.1, 0.015, 1.3, '#2f3033');
  for (const z of [60.75, 63.25]) Q.at(-59.6, z, 'W').box(-0.04, 0, -0.35, 0.04, 1.6, 0.35, '#c9ccca').block(0.04, 0.35, 1.6);
  // café tables, armchairs
  for (const [x, z] of [
    [-73.7, 62.2],
    [-71, 64.4],
    [-68.2, 62.4],
    [-65.8, 64.2],
  ])
    Q.round(x, z);
  kit.keep = false;
  Q.sofa(-80, 64.6, 'N', 'armchair', 0);
  Q.sofa(-83.8, 65, 'N', 'loveseat', 0);
  Q.at(-77.45, 64.6, 'W').add('plant', { k: '#d9d3c6' });
  Q.plant(-58, 64.3, 1.4);
  Q.plant(-58, 60.75, 1.1);
  yield;
  // New books and browsing beside the way to Gault
  for (const x of [-77.4]) for (const z of [38.2, 40.4]) Q.display(x + 0.05, z, 'E', 2);
  Q.stacks([-73.9, 38, -69.6, 40.4], 'x', 'PS:3626 PT:2700', { low: 1, pitch: 1.7, k: TONE.oak, end: TONE.oak });
  Q.sign(-71.6, 2.42, 40.62, 'N', 'New Books', 1.3, 0.24);
  Q.copier(-68.9, 38, 'W');
  Q.hung(-71.6, 37.1, 'S', 'Gault Library   I.S. carrels   Stairs to APEX', 3.2, { back: 'Andrews Library   Circulation   CoRE   Writing Center' });
  Q.directory(-65.535, 73.6, 'E');
  // Computers, then CoRE
  for (const z of [38, 41.2]) for (const x of [-60.2, -64.6]) for (const s of [0, 1]) Q.computers(x, z + (s ? 0.38 : -0.38), s ? 'S' : 'N', 3);
  for (let i = 0; i < 4; i++) {
    // the digital media bar
    Q.at(-67.1, 43.4 + i * 1.35, 'W').add('monitor', { y: 1.08 });
    Q.at(-66.1, 43.4 + i * 1.35, 'W').add('stool', { k: TONE.birch });
  }
  Q.counter(-67.5, 42.7, -66.7, 48.2, { h: 1.08, front: '#e9c25a', top: '#f1efe8' });
  yield;
  const mesh = { chair: 'chairSwivel', ck: '#8b8f93', k: WHITE };
  for (const [x, z, d] of [
    [-59.6, 46.6, 'S'],
    [-63.3, 46.4, 'S'],
    [-59.4, 50.2, 'E'],
    [-63.4, 50, 'S'],
    [-59.6, 53.8, 'S'],
    [-63.6, 53.6, 'E'],
  ]) {
    Q.table(x, z, d, { w: 1.7, depth: 0.8, ...mesh });
  }
  for (const [x, z, d] of [
    [-61.4, 48.4, 'S'],
    [-61.5, 52, 'S'],
    [-65.6, 55.6, 'E'],
  ]) {
    // whiteboards on wheels with a screen
    const f = Q.at(x, z, d);
    f.box(-0.9, 0.15, -0.03, 0.9, 1.95, 0.03, '#fbfbf8').box(-0.94, 1.95, -0.04, 0.94, 2, 0.04, '#b9bcbf', 'steelcube');
    for (const s of [-0.8, 0.8]) f.box(s - 0.03, 0, -0.3, s + 0.03, 0.15, 0.3, '#b9bcbf', 'steelcube');
    f.at(0, 0.95, 0.035).add('tv', { s: 0.85 }).block(0.92, 0.05, 1.9);
  }
  // benches along the glass wall of the Cube
  for (const z of [48.6, 51, 56.4]) Q.sofa(-68, z, 'E', 'loveseat', 2);
  Q.sign(-68.52, 2.52, 48.9, 'E', 'CoRE  Collaborative Research Environment', 3.4, 0.2);
  yield;
  // Wooster Authors: shelves and chairs west of the hall
  for (let i = 0; i < 5; i++) Q.shelf(-83.7 + i * 1.1, 56.45, 'S', { h: 2, k: TONE.oak });
  Q.sign(-81.2, 2.42, 56.28, 'S', 'Wooster Authors', 1.8, 0.24);
  Q.low(-79.6, 58, 'S');
  Q.sofa(-78.4, 58, 'W', 'armchair', 1);
  // south end
  Q.sofa(-83.9, 68.6, 'E', 'loveseat', 1);
  Q.sofa(-82.3, 70.4, 'N', 'armchair', 0);
  Q.low(-82.4, 68.6, 'E');
  Q.notice(-77.94, 77.4, 'E', 1.8);
  Q.hang(-74.86, 76.6, 'W', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(9), k: TONE.walnut });
  Q.hang(-74.86, 78.4, 'W', 'tv', { y: 1.35 });
  Q.sofa(-76.4, 90.2, 'N', 'loveseat', 2);
  Q.plant(-80.3, 90.2);
  Q.hang(-65.54, 76, 'E', 'fountain');
  Q.hang(-65.54, 79, 'E', 'corkboard', { y: 1.05, s: [1.4, 0.95, 1], k: TONE.oak });
  Q.hang(-72, 74.53, 'N', 'clock', { y: 2.3 });
}
function* andrews2(kit, F, Q) {
  Q.seniors();
  yield;
  Q.stacks([-66.4, 45.2, -59.9, 56.6], 'x', 'PQ:9999:3 PR:3597:3');
  Q.stacks([-82, 40, -76.6, 63.6], 'x', 'M:2199 ML:3930 MT:960:.5 N:9165:2 NA:9428 NB:1952:.6 NC:1940:.5 ND:3416:1.5 NK:9990:.6 NX:820:.4 P:1091');
  yield;
  Q.stacks([-64.6, 62.4, -59.9, 80.4], 'x', 'PN:6790:4 PQ:4500:2', { turn: 1 });
  Q.stacks([-76.6, 74.4, -66.6, 79.8], 'x', 'PA:6971:3 PB:3029:.3 PC:5498:1 PD:7159:.4 PE:3729:1 PF:5999:.7 PG:9698:1 PJ:8977:.4 PL:8844:.6');
  Q.stacks([-84, 73.4, -78.6, 81.8], 'x', 'N:9165:2 NA:9428:2 ND:3416:2');
  Q.sign(-77.6, 2.4, 73.2, 'N', 'Oversize', 0.9, 0.2);
  yield;
  // Media, and tables by the glass wall over the lobby
  Q.stacks([-73.9, 47, -68, 51], 'x', '', { low: 1, pitch: 1.7 });
  Q.sign(-71.2, 2.5, 45.52, 'S', 'Media Center', 1.7, 0.24);
  for (const x of [-73, -69.4]) Q.table(x, 53.6, 'S', { w: 1.7 });
  for (const x of [-73, -69.4]) Q.table(x, 56.8, 'S', { w: 1.7 });
  for (const z of [61.2, 64.4]) Q.table(-67.1, z, 'E', { w: 1.6, depth: 0.85, n: 1 });
  Q.at(-74.4, 61, 'W').add('bookcase', { k: STEELY, s: [1.3, 1.35, 1.1] }).block(0.52, 0.16, 1.2);
  Q.plant(-74.6, 59, 1.5);
  Q.plant(-67.6, 58.8, 1.4);
  for (const [x, z] of [
    [-71.7, 61.2],
    [-69.7, 63.2],
    [-71.6, 65.4],
  ]) {
    kit.keep = true;
    Q.at(x, z).add('lantern', { y: F.ct });
    kit.keep = false;
  }
  yield;
  Q.copier(-69.2, 75.3 - 1.9, 'S');
  Q.group(-77.4, 84.2, 'S', 1);
  Q.hung(-75.6, 72.6, 'S', 'Senior I.S. carrels   A 200 – 270', 2.8);
  Q.hung(-76.4, 38.6, 'S', 'Gault Library   I.S. carrels G 200 – 280', 2.8, { back: 'Andrews Library   I.S. carrels A 200 – 270' });
  Q.directory(-65.535, 73.6, 'E');
  Q.hang(-70.76, 81, 'W', 'fountain');
}
function* andrews3(kit, F, Q) {
  Q.seniors([-85, 42.6, -57, 91]);
  Q.seniors([-85, 36.4, -66, 42.6]);
  yield;
  Q.stacks([-66.4, 45.2, -59.9, 58.4], 'x', 'HF:6182:2 HG:9999:1.5 HJ:9940:.6 HM:1281:1 HN:995:1 HQ:2044:2');
  Q.stacks([-66.4, 60.4, -59.9, 67.8], 'x', 'HA:4737:.4 HB:3840:1.5 HC:1085:1.5 HD:9999:2 HE:9900:.5');
  Q.stacks([-64.4, 69.6, -59.9, 81.6], 'x', 'HQ:2044:1 HS:3371:.2 HT:1595:1 HV:9960:2 HX:970:.8');
  yield;
  Q.stacks([-82, 40.6, -76, 64.2], 'x', 'A:0100:.2 AC:0195:.2 AP:0271:.4 B:5802:4 BC:0199:.3 BD:0701:.7 BF:1999:3');
  Q.stacks([-73.9, 46.8, -68.2, 58.4], 'x', 'BH:0301:.3 BJ:2195:.8 BL:2790:2 BM:0990:.6 BP:0610:.6 BQ:9800:.4 BR:1725:1.4 BS:2970:1.6 BT:1480:1 BV:5099:.8 BX:9999:2');
  yield;
  Q.stacks([-74.4, 60.4, -70.2, 71.8], 'x', 'C:0051:.2 CB:0482:.4 CC:0960:.4 CT:9999:.3 D:2027:2 DA:0995:2 DC:0947:1');
  Q.stacks([-76.6, 73.8, -66.6, 79.8], 'x', 'DD:0905:1 DF:0951:.6 DK:0973:1 DS:0937:2 DT:3415:1 E:0909:3 F:3799:1.5');
  Q.table(-61, 88, 'S', { w: 2.2, n: 2 });
  Q.sofa(-68, 90.2, 'N', 'sofa', 0);
  Q.hung(-75.4, 72.8, 'S', 'Senior I.S. carrels   A 300 – 357   Silent study', 3.4);
  Q.hung(-76.4, 38.6, 'S', 'Gault Library   I.S. carrels G 300 – 369', 2.8, { back: 'Andrews Library   I.S. carrels A 300 – 357' });
  Q.directory(-65.535, 73.6, 'E');
  Q.group(-73.4, 85.2, 'S', 1);
  Q.sofa(-83.6, 68.3, 'E', 'loveseat', 1);
  Q.low(-82.3, 68.3, 'E');
  Q.table(-71, 44.4, 'S', { w: 1.7 });
  Q.hang(-70.76, 81, 'W', 'fountain');
}
function* andrewsLow1(kit, F, Q) {
  Q.hung(-75, 39.2, 'S', '← Global Engagement      APEX ↑      Registrar ↑', 3.2, { back: 'Special Collections   Longbrake Commons', bg: '#5b1a22' });
  Q.group(-70.4, 63.4, 'S', 0);
  Q.group(-66.6, 64.4, 'E', 1);
  Q.table(-74.9, 62, 'S', { w: 1.8, chair: 'chairSwivel', ck: '#8b8f93', k: WHITE });
  Q.round(-75, 65.6);
  Q.round(-71, 67.4);
  Q.plant(-67.6, 59.4);
  for (const z of [79.6, 82]) Q.at(-70.6, z - 3, 'E').add('vitrine', { k: TONE.walnut, s: [0.9, 1, 0.8] }).block(0.55, 0.26, 1);
  yield;
  Q.sign(-76, 2.45, 73.22, 'N', 'Special Collections', 2.1, 0.26);
  Q.sign(-76.92, 2.45, 53, 'E', 'Longbrake Commons', 2, 0.24);
  Q.hang(-66.44, 78.6, 'E', 'fountain');
  Q.hang(-66.44, 81, 'E', 'corkboard', { y: 1.05, s: [1, 0.95, 1], k: TONE.oak });
  Q.sofa(-73, 38.2, 'S', 'loveseat', 2);
  Q.hang(-70.4, 36.72, 'S', 'frame', { y: 1.4, s: [1.4, 0.9, 1], cell: poster(5), k: TONE.walnut });
  Q.sofa(-69, 90.2, 'N', 'sofa', 0);
  Q.low(-69, 88.9);
}
function* andrewsLow2(kit, F, Q) {
  Q.stacks([-66.4, 37.4, -58, 44.6], 'x', '', { k: '#a9a494' });
  Q.stacks([-72.6, 46, -58, 55.8], 'x', '', { k: '#a9a494' });
  yield;
  Q.stacks([-73.4, 57, -63.8, 65], 'x', '', { k: '#a9a494' });
  Q.stacks([-84.4, 49.6, -77, 58.8], 'x', '', { k: '#a9a494' });
  for (const [x, z, t] of [
    [-73, 45.2, 'Bound Periodicals'],
    [-73.6, 56.3, 'Government Documents'],
  ]) {
    const f = Q.at(x, z + 0.4, 'W');
    f.box(-0.75, 2.2, -0.02, 0.75, 2.45, 0.02, '#2a2622').box(-0.6, 2.45, -0.005, -0.58, F.ct, 0.005, '#888').box(0.58, 2.45, -0.005, 0.6, F.ct, 0.005, '#888');
    for (const d of ['W', 'E']) Q.sign(x + (d === 'E' ? 0.03 : -0.03), 2.325, z + 0.4, d, t, 1.45, 0.2, { fg: '#fff' });
  }
  yield;
  Q.seniors();
  Q.hung(-64.6, 74.6, 'W', 'Senior I.S. carrels   A 01 – 30   Silent study', 3);
  // maps: flat cases with a table top
  for (const z of [83.2, 85.6]) for (const x of [-61.6, -60.55, -59.5]) for (const s of [-1, 1]) Q.at(x, z + s * 0.3, s > 0 ? 'S' : 'N').add('mapcase').block(0.5, 0.3, 1.1);
  Q.stacks([-64, 87.4, -58.2, 90.4], 'x', '', { k: '#a9a494' });
  Q.table(-71.5, 75.6, 'S', { w: 1.8 });
  Q.table(-68, 75.6, 'S', { w: 1.8 });
  Q.table(-70, 79.4, 'S', { w: 1.8 });
  Q.table(-71.5, 89, 'S', { w: 1.8 });
}

// --- Gault --------------------------------------------------------------------------------------
function* gault1(kit, F, Q) {
  Q.seniors();
  yield;
  Q.counter(-69.8, 5.8, -69, 9.6, { front: TONE.honey, top: '#4d4a45' });
  Q.counter(-69.8, 9.6, -67.7, 10.4, { front: TONE.honey, top: '#4d4a45' });
  Q.at(-69.3, 7.2, 'E').add('monitor', { y: 1.06 });
  Q.at(-68.2, 7.2, 'W').add('chairSwivel', { k: '#2b3340' });
  const f = Q.at(-69.4, 7.7, 'W');
  f.box(-1.4, 2.2, -0.03, 1.4, 2.5, 0.03, '#2a2622').box(-1.2, 2.5, -0.005, -1.19, F.ct, 0.005, '#888').box(1.19, 2.5, -0.005, 1.2, F.ct, 0.005, '#888');
  for (const d of ['W', 'E']) Q.sign(-69.4 + (d === 'E' ? 0.04 : -0.04), 2.35, 7.7, d, 'Research Help', 2.1, 0.26, { fg: '#fff' });
  // reference on low shelves, slanted shelves for the current periodicals, long oak tables
  Q.stacks([-66.6, 13.4, -61.8, 25.6], 'x', 'A:0100:.3 AE:0200:.4 AG:0600:.3 B:5802:1 D:2027:1 E:0909:1 H:0099:1 K:7720:1 M:2199:.5 ML:3930:.5', { low: 1, pitch: 1.7, k: TONE.honey, end: TONE.honey });
  Q.stacks([-79.4, 18.6, -74.6, 25.6], 'x', 'N:9165:1 P:1091:1 PN:6790:1 Q:0390:1 T:0999:1 Z:8999:1', { low: 1, pitch: 1.7, k: TONE.honey, end: TONE.honey });
  for (const z of [13.2, 15.6]) Q.display(-77, z, 'N', 4, TONE.honey);
  Q.sofa(-81.2, 14.2, 'E', 'armchair', 0);
  Q.sofa(-81.2, 16.2, 'E', 'armchair', 1);
  Q.hung(-77, 12.4, 'N', 'Current Periodicals and Newspapers', 2.6);
  // to APEX: the stair at the back and the lift
  Q.hung(-71.3, 11.6, 'N', 'APEX   Stairs ahead ↑   Elevator →', 2.8, { bg: '#5b1a22', back: 'Beall Avenue   Way out' });
  Q.hung(-72, 26.7, 'N', '↓  Stairs to APEX', 2, { bg: '#5b1a22', back: 'Research Help   Way out' });
  Q.sign(-75.62, 1.62, 8.62, 'E', 'APEX\n↓ Lower level', 0.5, 0.26, { bg: '#5b1a22', fg: '#fff', font: '600 1px sans-serif' });
  Q.directory(-77.1, 11.175, 'S');
  Q.hung(-80.4, 7.4, 'S', 'Senior I.S. carrels   G 100 – 125', 2.6);
  yield;
  for (const z of [13.4, 16.2, 19, 21.8, 24.6]) Q.table(-70.4, z, 'S', { w: 2.9, depth: 1.15, n: 3, k: TONE.cherry });
  Q.sofa(-76, 3, 'S', 'loveseat', 0);
  Q.sofa(-74.2, 3, 'S', 'armchair', 1);
  Q.low(-75.4, 4.4);
  Q.plant(-73.4, 2.4, 1.4);
  Q.plant(-69.4, 2.4, 1.4);
  Q.at(-71.3, 3.1).box(-1.2, 0, -1.2, 1.2, 0.015, 1.2, '#2f3033');
  Q.display(-67.6, 2.1, 'S', 2, TONE.honey);
  Q.hang(-78.4, 5.4, 'E', 'frame', { y: 1.35, s: [0.9, 1.1, 1], cell: poster(11), k: TONE.walnut });
  Q.hang(-79.95, 8.23, 'N', 'clock', { y: 2.2 });
  Q.notice(-67.66, 34.6, 'W', 1.2);
  Q.hang(-73.46, 31, 'W', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(8), k: TONE.walnut });
  Q.hang(-70.54, 31, 'E', 'corkboard', { y: 1.05, s: [1.8, 0.95, 1], k: F.S.trim });
}
function* gault2(kit, F, Q) {
  // the raised rows along the windows, then a second row that looks out over them
  Q.seniors();
  yield;
  Q.stacks([-66.9, 6.2, -62.4, 24.6], 'z', 'PS:3626:4 PT:9999:2 PZ:0090:.6 Q:0390:.1 Z:8999:1', { k: '#b7a98c' });
  Q.stacks([-79.4, 12.6, -74.6, 25.2], 'z', 'PR:9680:4 PS:0800:1', { k: '#b7a98c' });
  yield;
  Q.table(-70.8, 4, 'S', { w: 2.9, depth: 1.15, n: 3, k: TONE.cherry });
  Q.table(-70.8, 8, 'S', { w: 2.9, depth: 1.15, n: 3, k: TONE.cherry });
  Q.group(-67.6, 31, 'E', 0);
  Q.hung(-74.9, 26.6, 'N', 'Senior I.S. carrels   G 200 – 280   Andrews Library ↑', 3.2, { back: 'Senior I.S. carrels   G 200 – 280' });
  Q.directory(-77.1, 11.175, 'S');
  Q.hang(-73.46, 31, 'W', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(12), k: TONE.walnut });
}
function* gault3(kit, F, Q) {
  Q.seniors();
  yield;
  Q.stacks([-67.2, 6.4, -62.9, 19.4], 'z', 'JK:9993:2 JN:9689:1 JQ:6651:.7 JV:9480:.8 JZ:6530:1 K:7720:1 KF:9827:2 L:0991:.4 LA:2396:.8 LB:3640:2 LC:6691:1.5', { k: '#b7a98c' });
  Q.stacks([-79.4, 12.8, -74.8, 19.4], 'z', 'J:0981:.6 JA:0092:.6 JC:0628:2 JF:2112:1 JK:3000:1', { k: '#b7a98c' });
  yield;
  for (const z of [6.4, 9.6, 12.8]) Q.table(-71, z, 'S', { w: 2.9, depth: 1.15, n: 3, k: TONE.cherry });
  Q.sofa(-73.6, 17, 'E', 'armchair', 1);
  Q.sofa(-68.4, 17, 'W', 'armchair', 1);
  Q.hung(-71, 26.6, 'S', '↑  Crow’s nest   I.S. carrels G 400 – 423', 2.8, { back: 'Educational Resources Center   Andrews Library' });
  Q.hung(-71, 4.6, 'S', 'Senior I.S. carrels   G 300 – 369   Silent study', 3.2);
  Q.directory(-77.1, 11.175, 'S');
}
function* apex(kit, F, Q) {
  // APEX: advising, planning, experiential learning. In from the west door: the registrar on the left, the front desk on the right.
  const RED = '#5b1a22';
  Q.at(-81, 18.34, 'N').box(-3.7, 0, -0.03, 3.7, F.ct, 0.02, RED);
  Q.sign(-81, 1.95, 18.31, 'N', 'APEX', 2.6, 0.72, { fg: '#fff', font: '700 1px sans-serif' });
  Q.sign(-81, 1.42, 18.31, 'N', 'Advising  Planning  Experiential Learning', 4.2, 0.2, { fg: '#f3d9a0', font: '600 1px sans-serif' });
  Q.counter(-83, 16.1, -78.2, 16.8, { front: '#8b8f93', top: TONE.oak });
  for (const x of [-81.8, -79.6]) {
    Q.at(x, 16.45, 'S').add('monitor', { y: 1.06 });
    Q.at(x, 17.4, 'N').add('chairSwivel', { k: '#2b3340' });
    Q.at(x, 16.4).add('pendant', { y: F.ct });
  }
  Q.at(-83.4, 14.6).box(-1, 0, -1.1, 1, 0.015, 1.1, '#2f3033');
  yield;
  // the hall in the middle
  Q.group(-70, 14, 'S', 0);
  Q.round(-65, 13.4);
  Q.round(-75.2, 6.7);
  Q.plant(-73.9, 12.2, 1.3);
  Q.plant(-64, 7.5, 1.2);
  Q.display(-69.4, 11.84, 'S', 2);
  Q.directory(-77.1, 11.175, 'S');
  // the name on the wall you face at the foot of the stairs, and what is where
  Q.sign(-72.475, 2.02, 20.6, 'W', 'APEX', 1.4, 0.42, { fg: RED, font: '700 1px sans-serif' });
  Q.sign(-72.475, 1.5, 20.6, 'W', '↑ Academic Resource Center\n← Front desk, Registrar, elevator\n← Experiential Learning\n← Career Planning, Entrepreneurship\n→ Academic Advising', 1.9, 0.62, { bg: RED, fg: '#fff', font: '600 1px sans-serif', res: 340 });
  Q.hung(-74.8, 26.9, 'S', 'APEX', 1.4, { bg: RED, back: 'Academic Advising   Stairs   Andrews Library' });
  Q.hung(-75, 13.6, 'S', '← West entrance     Elevator ↑', 2.4, { back: 'Academic Resource Center   Stairs' });
  Q.hung(-65, 9.4, 'W', 'Career Planning   Entrepreneurship', 2.6);
  Q.sofa(-65.8, 20.6, 'E', 'loveseat', 1);
  Q.sofa(-65.8, 23.6, 'E', 'loveseat', 2);
  Q.hang(-66.54, 25.4, 'E', 'corkboard', { y: 1.05, s: [1.4, 0.95, 1], k: TONE.oak });
  Q.hang(-73.46, 31, 'W', 'frame', { y: 1.35, s: [1.1, 0.8, 1], cell: poster(10), k: TONE.walnut });
}

// --- Timken -------------------------------------------------------------------------------------
function* timken1(kit, F, Q) {
  // compact shelving for the bound periodicals
  Q.seniors();
  Q.stacks([-145, 72.9, -136.8, 78], 'x', '', { k: '#d3cfc2', pitch: 1.25 });
  Q.stacks([-120, 72.9, -113, 78], 'x', '', { k: '#d3cfc2', pitch: 1.25 });
  yield;
  Q.counter(-134.8, 80.4, -134, 85.2, { front: '#7b5a3c', top: '#4d4a45' });
  for (const z of [81.6, 83.4]) {
    Q.at(-134.3, z, 'W').add('monitor', { y: 1.06 });
    Q.at(-135.4, z, 'E').add('chairSwivel', { k: '#2b3340' });
  }
  kit.solid([-140.2, 80.2], [-134.8, 80.2], F.y, F.y + 1.1);
  Q.at(-137.5, 80.2, 'N').box(-2.7, 0, -0.04, 2.7, 1.06, 0.04, '#7b5a3c');
  const f = Q.at(-134.4, 82.8, 'E');
  f.box(-1.6, 2.25, -0.05, 1.6, F.ct, 0.05, WHITE);
  Q.sign(-134.33, 2.48, 82.8, 'E', 'Circulation', 1.6, 0.26);
  for (let i = 0; i < 3; i++) Q.shelf(-139.2 + i * 1.1, 86.5, 'N', { h: 2 });
  Q.copier(-131, 78.4, 'N');
  Q.at(-130, 90.7).box(-1.2, 0, -1, 1.2, 0.015, 1, '#2f3033');
  Q.at(-130.2, 73.8).box(-1.1, 0, -1, 1.1, 0.015, 1, '#2f3033');
  Q.sofa(-125.6, 85.9, 'N', 'loveseat', 0);
  Q.low(-125.6, 84.5);
  Q.plant(-127.8, 85.9, 1.3);
  Q.hang(-120.56, 82, 'W', 'corkboard', { y: 1.05, s: [1.8, 0.95, 1], k: F.S.trim });
  Q.hang(-128.46, 90, 'W', 'frame', { y: 1.35, s: [0.8, 1, 1], cell: poster(13), k: TONE.walnut });
}
const NAMES = ['Newton', 'Milton', 'Kant', 'Moses', 'Demosthenes', 'Calvin', 'Saint Paul'];
function* timken2(kit, F, Q) {
  const { y } = F,
    top = 6.05,
    A = { x0: -150.13, x1: -109.77, z0: 79.59, z1: 91.73 };
  Q.stacks([-146.6, 73, -137, 77.9], 'x', 'Q:0390:1 QA:0939:4 QB:0991:1');
  Q.stacks([-125, 73, -116.8, 77.9], 'x', 'QC:0999:2 QD:0999:2 QE:0996:1.5 QH:0573:2');
  Q.copier(-136, 73.1, 'S');
  yield;
  kit.keep = true; // seen from the lofts
  // marble columns in two rows across the room
  for (const x of [-136.2, -123.8])
    for (const z of [80.75, 84.1, 87.3, 90.6]) {
      Q.at(x, z).add('marble', {});
      for (const a of ['S', 'E']) kit.solid(Q.at(x, z, a).p(-0.4, 0), Q.at(x, z, a).p(0.4, 0), y, y + 6);
      Q.at(x, z).shadow(0.45, 0.45);
    }
  // cornice: gold bands with the frieze between them, and names on it
  const band = (x0, z0, x1, z1, d) => {
    const f = Q.at((x0 + x1) / 2, (z0 + z1) / 2, d),
      w = Math.hypot(x1 - x0, z1 - z0) / 2;
    f.box(-w, 4.72, 0, w, 4.86, 0.09, '#d9a93c').box(-w, 4.86, 0, w, 5.3, 0.04, '#e3bd5e').box(-w, 5.3, 0, w, 5.44, 0.14, '#d9a93c');
    f.box(-w, 5.44, 0, w, 5.56, 0.06, '#5a463a').box(-w, 5.8, 0, w, top, 0.22, '#f0ede2');
  };
  band(A.x0, A.z1, A.x1, A.z1, 'N');
  band(A.x0, A.z0, A.x1, A.z0, 'S');
  band(A.x0, A.z0, A.x0, A.z1, 'E');
  band(A.x1, A.z0, A.x1, A.z1, 'W');
  for (const x of [-136.2, -123.8]) {
    // beams over the columns
    const f = Q.at(x, (A.z0 + A.z1) / 2, 'E'),
      w = (A.z1 - A.z0) / 2;
    f.box(-w, 4.95, -0.3, w, top, 0.3, '#f0ede2').box(-w, 5.02, -0.32, w, 5.4, 0.32, '#e3bd5e');
    for (const d of ['E', 'W']) Q.sign(x + (d === 'E' ? 0.33 : -0.33), 5.21, 85.7, d, NAMES[x < -130 ? 0 : 5].toUpperCase(), 2, 0.34, { fg: '#4a3320', res: 120 });
  }
  const text = (x, z, d, t, w = 1.8) => Q.sign(x, 5.08, z, d, t.toUpperCase(), w, 0.32, { fg: '#4a3320', res: 120 });
  text(-141, A.z1 - 0.05, 'N', NAMES[1]);
  text(-130, A.z1 - 0.05, 'N', NAMES[2], 1.3);
  text(-119, A.z1 - 0.05, 'N', NAMES[3], 1.5);
  text(-141, A.z0 + 0.05, 'S', NAMES[4], 2.6);
  text(-119, A.z0 + 0.05, 'S', NAMES[6], 2);
  // white coffered ceiling with small round lights
  for (const [a, e] of [
    [A.x0, -136.5],
    [-135.9, -124.1],
    [-123.5, A.x1],
  ]) {
    const n = Math.round((e - a) / 3.1);
    for (let i = 1; i < n; i++) Q.at(a + ((e - a) * i) / n, 85.66, 'E').box(-6.05, top - 0.22, -0.13, 6.05, top, 0.13, '#f0ede2');
    for (const z of [82.6, 85.66, 88.7]) Q.at((a + e) / 2, z).box((a - e) / 2, top - 0.22, -0.13, (e - a) / 2, top, 0.13, '#f0ede2');
    for (let i = 0; i < n; i++) for (const z of [81.1, 84.15, 87.2, 90.2]) Q.at(a + ((e - a) * (i + 0.5)) / n, z).add('lightCan', { y: top });
  }
  kit.keep = false;
  yield;
  // red rugs with a border under the long tables
  if (kit.build)
    for (const [a, e] of [
      [-142.4, -137.1],
      [-122.9, -117.6],
    ]) {
      const B = (m, x0, z0, x1, z1, h, k) => kit.buf(m).quad([x0, y + h, z0], [x1, y + h, z0], [x1, y + h, z1], [x0, y + h, z1], [0, 1, 0], [x0, z0, x1, z0, x1, z1, x0, z1], k);
      B('carpet', a, 80.7, e, 90.7, 0.006, [0.55, 0.32, 0.2]);
      B('carpet', a + 0.12, 80.82, e - 0.12, 90.58, 0.009, [2.2, 1.5, 0.75]);
      B('rug', a + 0.24, 80.94, e - 0.24, 90.46, 0.012, [1, 1, 1]);
    }
  for (const x of [-141, -138.5, -121.5, -119])
    for (const z of [82.6, 88.3]) {
      const f = Q.table(x, z, 'E', { w: 2.7, depth: 1.1, n: 3, name: 'readTable', k: col('#7a4028'), ck: TONE.espresso, chair: 'chairSlat', load: 0.5 });
      f.shadow(1.3, 0.55);
    }
  // the middle bay: a lit globe and a block of eight dark carrels; six more beside the stairs to the lofts
  Q.at(-133.2, 82.2).add('globe').block(0.4, 0.4, 1.3);
  Q.seniors();
  Q.plant(-125, 81, 1.7);
  Q.plant(-134.9, 90.9, 1.6);
  yield;
  // dark wainscot with shelves built in below the windows, wall lamps between them
  const run = (x0, z0, x1, z1, d, skip) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      n = Math.floor(L / 1.25);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n,
        z = z0 + ((z1 - z0) * (i + 0.5)) / n;
      if (skip?.(x, z)) continue;
      Q.at(x + DIR[d][0] * 0.17, z + DIR[d][1] * 0.17, d).add('bookcase', { k: TONE.espresso, s: [1.5, 0.98, 1.1] }).block(0.6, 0.16, 0.9);
    }
  };
  run(-142.4, A.z1, -117.6, A.z1, 'N');
  run(-141.7, A.z0, -133.6, A.z0, 'S');
  run(-129.2, A.z0, -118.9, A.z0, 'S', (x) => x > -128.4 && x < -125);
  const lampAt = (x, z, d) => Q.at(x, z, d).add('sconce', { y: 2.15 });
  for (const s of F.b.segs)
    if (s.own === 0 && s.L > 20)
      for (let i = 0; i < s.open.length - 1; i++) {
        const [p, q] = [s.open[i], s.open[i + 1]];
        if (p.y0 < y || q.y0 < y || p.type !== 'win' || q.type !== 'win') continue;
        const x = s.a[0] + (s.d[0] * (p.u + p.w / 2 + q.u - q.w / 2)) / 2;
        if (x > -142 && x < -118) lampAt(x, A.z1, 'N');
      }
  for (const x of [-139.8, -135.2, -128.8, -124.6, -121]) lampAt(x, A.z0, 'S');
  yield;
  // under the lofts: reference in the east, current periodicals and oversize in the west
  for (const s of [-1, 1]) {
    const X = (d) => -130 + s * d,
      d = s < 0 ? 'E' : 'W';
    for (const z of [80.6, 82.2, 86.8]) Q.at(X(14), z, d).add('bookcase', { k: TONE.oak, s: [1.6, 2.2, 1.2] }).block(0.64, 0.17, 2);
    Q.stacks(s < 0 ? [-149.2, 80.4, -145.4, 86.6] : [-114.6, 80.4, -110.8, 86.6], 'x', s < 0 ? '' : 'Q:0390 QA:0939 QC:0999 QD:0999 QH:0573 QP:0981 R:0999 T:0999', { k: TONE.oak, end: TONE.oak, pitch: 1.9 });
    Q.at(X(12.6), 84.1, d).box(-4.5, 2.62, -0.06, 4.5, 2.98, 0.03, '#efece2');
    Q.sign(X(12.55), 2.8, 82.4, d, s < 0 ? 'Current Periodicals' : 'Reference', s < 0 ? 2.6 : 1.7, 0.3);
    for (const z of [81.6, 84.6, 87.4]) for (const q of [14.6, 18.4]) Q.at(X(q), z).add('lightCan', { y: 2.72 });
    // the underside of the loft
    if (kit.build) {
      const [a, e] = s < 0 ? [-150.3, -142.6] : [-117.4, -109.7];
      kit.buf('plaster').quad([a, y + 2.73, 79.6], [e, y + 2.73, 79.6], [e, y + 2.73, 88.6], [a, y + 2.73, 88.6], [0, -1, 0], null, [1.1, 1.08, 1.02]);
      kit.solid([X(12.7), 80.3], [X(12.7), 80.31], y, y + 2.7);
      for (const z of [80.1, 88.3]) Q.pier(X(12.8), z, 0.13, WHITE);
    }
  }
}
function* timken3(kit, F, Q) {
  const { y } = F;
  Q.stacks([-146.6, 73, -137, 77.9], 'x', 'QH:0705:1.5 QK:0989:1.5 QL:0991:2 QM:0695:.6 QP:0981:1.5 QR:0502:1');
  Q.stacks([-125, 73, -116.8, 77.9], 'x', 'R:0920:1 RA:1270:1.5 RC:1245:1.5 S:0954:.6 T:0995:1 TK:9971:.8 TP:1185:.8 Z:8999:.5');
  Q.table(-130.4, 76, 'S', { w: 1.8 });
  yield;
  // study lofts over both ends of the reading room, thirteen carrels each
  Q.seniors();
  for (const s of [-1, 1]) {
    const X = (d) => -130 + s * d;
    rail(kit, F, [X(12.6), 79.6, X(12.6), 88.6], 1);
    rail(kit, F, [X(12.6), 88.6, X(18), 88.6], 1);
    rail(kit, F, [X(18), 88.6, X(18), 89], 1);
    rail(kit, F, [X(18), 90.3, X(18), 91.7], 1);
  }
}
