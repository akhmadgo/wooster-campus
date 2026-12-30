// What stands in each kind of room. Positions are room coordinates: u along the hallway, v from the hallway to the window.
import { CELL, poster } from './interior-textures.js';
import { TONE, col, shade, IN, OUT } from './interior-kit.js';

const DUVET = ['#27406b', '#7e2a36', '#4d7063', '#d8c79e', '#5d4f84', '#e3e1da', '#33353c', '#b0683a', '#87a3b5', '#d9a7a0', '#2f5d62', '#a9b48c'],
  CLOTH = [CELL.crumple, CELL.stripes, CELL.plaid, CELL.leaves, CELL.dots, CELL.waves, CELL.crumple],
  RUGS = [
    [CELL.lattice, '#ffffff'],
    [CELL.persian, '#ffffff'],
    [CELL.strie, '#7f8fa0'],
    [CELL.strie, '#a56a50'],
    [CELL.weave, '#d8cfbb'],
    [CELL.diamonds, '#b8c4c2'],
    [CELL.waves, '#54718a'],
  ],
  SHOES = ['#e9e6df', '#2a2b2f', '#a33a30', '#3d5a80'],
  POTS = ['#c0603a', '#e6e0d2', '#39505a', '#8a7a68'],
  CURTAIN = ['#8b98a6', '#d9cdb4', '#50606c', '#a86a58', '#e5e2da', '#5f7a6a'],
  NEUTRAL = '#efeade',
  STEEL = '#b9bcbf',
  BLACK = '#1b1b1e';

// Where a side wall item sits: s is the side, d the depth of the item, facing the room.
const sideAt = (kit, r, s, v, d, x = 0) => kit.at(r, s * (r.wall[s > 0 ? 1 : 0] - d / 2 - 0.015 - x), v, (-s * Math.PI) / 2);

// --- Bedrooms -----------------------------------------------------------------------------------
function bedding(kit, f, bare) {
  const n = kit.rnd() < (bare || 0) ? 'beddingBare' : kit.pick(['beddingMade', 'beddingMade', 'beddingCosy', 'beddingMessy']);
  f.add(n, { y: 0.36, k: kit.pick(DUVET), cell: kit.pick(CLOTH) });
}
export function bed(kit, f, kind = 'bed') {
  const S = kit.S;
  f.add(kind, { k: S.wood }).block(0.5, 1.03, kind === 'bed' ? 0.9 : 1.9);
  if (kind === 'bed') {
    bedding(kit, f, S.bare);
    if (kit.rnd() < 0.45) f.add('bin', { x: 0.1, z: 0.4 - kit.rnd() * 0.8, a: Math.PI / 2, k: kit.pick(['#c9d2d8', '#3b4a5c', '#8a8f94']) });
  } else {
    bedding(kit, f.at(0, 1.06, 0), S.bare);
    if (kind === 'bunk') bedding(kit, f, S.bare);
  }
}
function chair(kit, f, k) {
  const S = kit.S;
  f.add(S.chair, { k: k || S.chairK || S.wood, a: (kit.rnd() - 0.5) * 0.7 });
}
// Things on a desk top at height y
function deskTop(kit, f, y, hutch) {
  const r = kit.rnd();
  if (r < 0.72) f.add('laptop', { x: -0.12 + kit.rnd() * 0.1, y, z: hutch ? 0.14 : 0.02, a: (kit.rnd() - 0.5) * 0.3 });
  else if (r < 0.9) f.add('monitor', { x: -0.1, y, z: -0.12 });
  if (kit.rnd() < 0.8) f.add('clutter', { x: 0.36, y, z: 0.08, a: kit.rnd() * 0.6 - 0.3 });
  if (kit.rnd() < 0.55) f.add('deskLamp', { x: -0.44, y, z: hutch ? 0.05 : -0.16, a: 0.5 });
  if (kit.rnd() < 0.45) f.add('bookstack', { x: -0.42, y, z: 0.18, a: kit.rnd() });
}
export function desk(kit, f, { hutch = kit.rnd() < kit.S.hutch, seat = true } = {}) {
  f.add('desk', { k: kit.S.wood }).block(0.56, 0.3, 0.9);
  if (hutch) f.add('hutch', { y: 0.755, k: kit.S.wood });
  deskTop(kit, f, 0.756, hutch);
  if (seat) chair(kit, f.at(-0.2, 0, 0.42 + kit.rnd() * 0.22, Math.PI));
  return hutch;
}
export function dresser(kit, f) {
  f.add('dresser', { k: kit.S.dresserK || kit.S.wood }).block(0.41, 0.25, 0.9);
  const q = kit.rnd();
  if (q < 0.4) f.add('toiletries', { y: 0.83, x: -0.1 });
  else if (q < 0.7) f.add('plant', { y: 0.83, x: 0.2, k: kit.pick(POTS) }).add('bookstack', { y: 0.83, x: -0.2 });
  else f.add('tableLamp', { y: 0.83, x: 0.22, k: kit.pick(POTS) }).add('clutter', { y: 0.83, x: -0.15 });
}
function fridge(kit, f) {
  f.add('fridge').block(0.24, 0.26, 1.1);
}
export function bookcase(kit, f) {
  f.add('bookcase', { k: kit.S.wood }).block(0.4, 0.14, 0.95);
  if (kit.rnd() < 0.6) f.add('plant', { y: 0.92, x: 0.15, k: kit.pick(POTS) });
  if (kit.S.lived && kit.rnd() < 0.6) f.add('lights', { y: 0.93, z: 0.145, s: [0.78, 1.6, 1] });
}

// A triple with a flight up to its loft on side sd: the way to the foot of the flight stays free.
export function loftRoom(kit, r, sd) {
  const s = -sd,
    end = r.back - 0.13,
    wall = r.wall[s > 0 ? 1 : 0];
  if (kit.b.spec.loftBeds) {
    // everyone sleeps upstairs: down here a desk each, a dresser and an armchair
    desk(kit, sideAt(kit, r, s, end - 0.6, 0.62));
    desk(kit, sideAt(kit, r, s, end - 1.8, 0.62));
    dresser(kit, sideAt(kit, r, s, end - 2.85, 0.52));
    fridge(kit, sideAt(kit, r, s, end - 3.6, 0.52));
  } else {
    bed(kit, kit.at(r, s * (wall - 0.515), end - 1.03, OUT), 'bunk');
    desk(kit, sideAt(kit, r, s, end - 2.75, 0.62));
    fridge(kit, sideAt(kit, r, s, end - 3.62, 0.52));
  }
  desk(kit, kit.at(r, sd * (r.wall[sd > 0 ? 1 : 0] - 0.75), end - 0.32, OUT), { hutch: false });
  const [cell, k] = kit.pick(RUGS);
  kit.at(r, s * 0.1, end - 1.9, 0).add('rug', { k, cell, s: [1, 0.013, 1.6] });
  if (r.plain[sd > 0 ? 1 : 0])
    for (const v of [end - 2.5, end - 3.3])
    kit.at(r, sd * (r.wall[sd > 0 ? 1 : 0] - 0.004), v + 1.4, (-sd * Math.PI) / 2).add('poster', { y: 1.35, s: [0.42, 0.58, 1], cell: poster((kit.rnd() * 16) | 0), k: BLACK });
}

export function bedroom(kit, r) {
  const { W, D, type: t } = r,
    S = kit.S,
    [w0, w1] = r.wall,
    wall = (s) => (s > 0 ? w1 : w0),
    end = r.back - 0.13,
    top = { 1: [], '-1': [] }, // what covers the lower part of each side wall: [v0, v1, height]
    low = r.ceil - 0.02;
  // Closets fill the hallway wall beside the door.
  let v0 = 0.12;
  if (!r.solo && !r.nodoor)
    for (const s of [1, -1]) {
      const free = wall(s) - s * r.dx - 0.56;
      if (free < 0.72) continue;
      const w = Math.min(1.12, free),
        f = kit.at(r, s * (wall(s) - w / 2 - 0.01), 0.055 + 0.31, IN),
        open = S.closet === 'closet';
      f.add(S.closet, { k: S.closetK || S.wood, s: [open ? w : w / 0.9, 1, 1] }).block(w / 2, 0.29, 2.1);
      if (S.closet === 'wardrobe' && kit.rnd() < 0.5) f.add('bin', { y: 2, k: '#8d8f93' });
      if (free > 2.1) dresser(kit, kit.at(r, s * (wall(s) - w - 0.5), 0.33, IN));
      top[s].push([0, 0.7, 2.2]);
      v0 = 0.74;
    }
  if (r.solo) v0 = 1.1;
  // a side wall whose middle is the door to a bathroom of the same depth
  const shutOff = (s) => r.suite?.includes(s) && !r.ext;
  // Put things along a side wall, starting at the window.
  const run = (s, from, items, min) => {
    if (shutOff(s)) return from;
    let v = from;
    for (const [w, dep, fn, h] of items) {
      if (v - w < min) continue;
      const f = sideAt(kit, r, s, v - w / 2, dep),
        hh = fn(kit, f);
      top[s].push([v - w, v, hh === true ? 1.62 : h]);
      v -= w + 0.05;
    }
    return v;
  };
  const DESK = [1.14, 0.62, (k, f) => desk(k, f), 0.95],
    DRESS = [0.86, 0.52, dresser, 1.2],
    BOOK = [0.82, 0.3, bookcase, 1.15],
    FRIDGE = [0.5, 0.52, fridge, 1.15];
  const bedAt = (s, v, kind, flip) => {
    if (shutOff(s)) return;
    bed(kit, kit.at(r, s * (wall(s) - 0.515), v, flip ? IN : OUT), kind);
    top[s].push([v - 1.03, v + 1.03, kind === 'bed' ? 0.95 : 2.3]);
  };
  const door = Math.sign(r.dx),
    min = (s) => (r.suite?.includes(s) ? (r.ext?.find((e) => Math.sign(e.u0 + e.u1) === s)?.v0 ?? r.D / 2 + 0.5) + 0.1 : door === s ? 1.12 : v0),
    g = door ? -door : kit.rnd() < 0.5 ? 1 : -1,
    len = end - v0,
    tall = low > 2.5;
  if (t === 's') {
    if (tall && kit.rnd() < 0.2 && W > 2.3) {
      bedAt(g, end - 1.03, 'loft');
      desk(kit, sideAt(kit, r, g, end - 1.2, 0.62), { hutch: false });
      const v = run(-g, end, [DRESS, BOOK, FRIDGE], min(-g));
      if (W > 2.9 && v > 1.9) kit.at(r, -g * (wall(-g) - 0.45), v - 0.5, g * 1.2).add('beanbag', { k: kit.pick(DUVET) });
    } else {
      bedAt(g, end - 1.03, 'bed', kit.rnd() < 0.3);
      run(-g, end, kit.rnd() < 0.5 ? [DESK, DRESS, FRIDGE] : [DRESS, DESK, FRIDGE], min(-g));
      if (len > 3.1) run(g, end - 2.2, [BOOK], min(g));
    }
  } else if (t === 'd') {
    const wide = W >= 3.1;
    if (!wide && tall) {
      bedAt(g, end - 1.03, 'bunk');
      run(g, end - 2.2, [DRESS], min(g));
      run(-g, end, [DESK, DESK, FRIDGE], min(-g));
    } else if (len < 3.25 && tall) {
      // short room: one or both beds lofted over a desk
      for (const s of [g, -g]) {
        bedAt(s, end - 1.03, 'loft');
        desk(kit, sideAt(kit, r, s, end - 1.1 + 0.2 * s, 0.62), { hutch: false });
        run(s, end - 2.12, [FRIDGE], min(s));
      }
    } else {
      const flip = len > 3.4 && kit.rnd() < 0.4;
      for (const s of [g, -g]) {
        if (flip) {
          const v = run(s, end, [DESK], 0);
          bedAt(s, v - 1.05, 'bed', kit.rnd() < 0.5);
          run(s, v - 2.12, [s === g ? FRIDGE : BOOK], min(s));
        } else {
          bedAt(s, end - 1.03, 'bed', kit.rnd() < 0.3);
          run(s, end - 2.13, [DESK, s === g ? FRIDGE : BOOK], min(s));
        }
      }
    }
  } else {
    bedAt(g, end - 1.03, tall ? 'bunk' : 'bed');
    bedAt(-g, end - 1.03, 'bed', kit.rnd() < 0.5);
    run(g, end - 2.12, [DESK, DESK, FRIDGE], min(g));
    run(-g, end - 2.13, [DESK, DRESS, BOOK], min(-g));
    if (W > 5.2) desk(kit, kit.at(r, 0, end - 0.32, OUT));
  }
  for (const s of [1, -1])
    if (shutOff(s)) {
      // the second bed and desk go under the window and beside the first
      bed(kit, kit.at(r, s * (wall(s) - 1.12), end - 0.52, Math.PI / 2));
      desk(kit, kit.at(r, -s * (wall(-s) - 1.75), end - 0.32, OUT), { hutch: false });
    }
  // The space a room gains behind a neighbour's bathroom
  for (const e of r.ext || []) {
    const s = Math.sign(e.u0 + e.u1),
      w = Math.abs(e.u1 - e.u0),
      m = (e.u0 + e.u1) / 2;
    if (w > 0.95) dresser(kit, kit.at(r, m, e.v0 + 0.34, IN));
    else if (e.v1 - e.v0 > 1) bookcase(kit, kit.at(r, s * (Math.max(Math.abs(e.u0), Math.abs(e.u1)) - 0.24), (e.v0 + e.v1) / 2, (-s * Math.PI) / 2));
  }
  // Floor
  if (kit.rnd() < 0.72 && W > 2.6) {
    const [cell, k] = kit.pick(RUGS),
      w = Math.min(1.7, W - 2.1),
      l = Math.min(2.3, D - 1.9);
    if (w > 0.45) kit.at(r, W < 3.2 ? -g * 0.18 : 0, D * 0.55, 0).add('rug', { k, cell, s: [w, 0.013, l] });
  }
  const free = W > 3.4 ? 0.35 : 0.1;
  if (kit.rnd() < 0.6) kit.at(r, -g * free, end - 0.5, kit.rnd() * 6).add('shoes', { k: kit.pick(SHOES) });
  if (kit.rnd() < 0.5) kit.at(r, g * (wall(g) - 1.22), Math.max(1.3, end - 0.35), kit.rnd() * 6).add('backpack', { k: kit.pick(DUVET) });
  if (kit.rnd() < 0.5 && W > 2.8)
    kit.at(r, -g * (wall(-g) - 0.86), Math.max(1.35, end - 0.2), 0).add('trash', { k: kit.pick(['#2f4f8f', '#3a3b3f', '#e4e2dc']) });
  // Walls
  if (r.attic) return;
  const clear = (s, a, b) => Math.max(1.22, ...top[s].filter((q) => q[0] < b && q[1] > a).map((q) => q[2] + 0.12));
  for (const s of [1, -1]) {
    const wa = (v, y) => kit.at(r, s * (wall(s) - 0.004), v, (-s * Math.PI) / 2).at(0, y, 0),
      lim = r.ext?.some((e) => Math.sign(e.u0 + e.u1) === s) ? r.ext[0].v0 - 0.1 : r.back - 0.1,
      used = [];
    const fit = (w, h) => {
      for (let k = 0; k < 5; k++) {
        const v = 1.15 + w / 2 + kit.rnd() * (lim - 1.3 - w),
          y = Math.max(clear(s, v - w / 2, v + w / 2), 1.24 + kit.rnd() * 0.3);
        if (v + w / 2 > lim || y + h > low - 0.12 || used.some((q) => Math.abs(q[0] - v) < (q[1] + w) / 2 + 0.06)) continue;
        used.push([v, w]);
        return r.lights?.[s > 0 ? 1 : 0] ? null : wa(v, y); // not over a window
      }
    };
    if (kit.rnd() < (S.lived ? 0.55 : 0.28))
      fit(1.45, 1.05)?.add('tapestry', { s: [1.45, 1.05, 1], cell: kit.pick([CELL.desert, CELL.mandala, CELL.persian, CELL.leaves]) });
    for (let i = 0; i < 3; i++)
      if (kit.rnd() < 0.6)
        fit(0.46, 0.62)?.add(kit.rnd() < 0.3 ? 'frame' : 'poster', { s: [0.42, 0.58, 1], cell: poster((kit.rnd() * 16) | 0), k: BLACK });
    if (kit.rnd() < 0.35) fit(0.62, 0.45)?.add(kit.rnd() < 0.5 ? 'corkboard' : 'whiteboard', { s: [0.6, 0.42, 1], k: TONE.oak });
    if (kit.rnd() < 0.3) fit(0.45, 0.45)?.add('poster', { s: [0.5, 0.5, 1], cell: CELL.poster + 4 });
    if (kit.rnd() < (S.lived ? 0.6 : 0.3) && low > 2.4) {
      const a = 0.95,
        n = Math.floor(lim - a);
      for (let i = 0; i < n; i++) wa(a + ((lim - a) * (i + 0.5)) / n, low - 0.09).add('lights', { s: [(lim - a) / n, 1, 1] });
    }
  }
}

// --- Bathrooms ----------------------------------------------------------------------------------
function stalls(kit, r, s, from, to, dep, kinds) {
  // a row of cubicles along the side wall s
  const n = Math.max(1, Math.floor((to - from) / 0.92)),
    pitch = Math.min(1.05, (to - from) / n),
    k = kit.S.stall || '#7d8a8c',
    wall = r.wall[s > 0 ? 1 : 0];
  for (let i = 0; i <= n; i++) {
    const v = from + pitch * i,
      f = kit.at(r, s * (wall - dep / 2), v, IN);
    if (i || from > 0.2) {
      f.add('stallPanel', { s: [dep, 1, 1], k });
      kit.solid(f.p(-dep / 2, 0), f.p(dep / 2, 0), r.y, r.y + 1.8);
    }
    if (i === n) break;
    const c = v + pitch / 2,
      type = kinds[i % kinds.length],
      b = sideAt(kit, r, s, c, 0);
    if (type === 't') {
      b.at(0, 0, 0.03).add('toilet').shadow(0.18, 0.3, 0, 0.35, 0.05);
      // door ajar
      const h = kit.at(r, s * (wall - dep), v + 0.06, IN);
      h.at(0, 0, 0, Math.PI / 2 + s * r.flip * (0.5 + kit.rnd() * 0.6)).add('stallPanel', { x: -(pitch * 0.62) / 2, s: [pitch * 0.62, 1, 1], k });
      const j = kit.at(r, s * (wall - dep), v + pitch - 0.1, Math.PI / 2);
      j.add('stallPanel', { s: [0.2, 1, 1], k });
    } else {
      b.add('showerHead');
      kit.at(r, s * (wall - dep / 2), c, 0).box(-dep / 2, 0, -pitch / 2, dep / 2, 0.05, pitch / 2, '#c9ccca');
      kit
        .at(r, s * (wall - dep), v + pitch * 0.36, (-s * Math.PI) / 2)
        .add('curtain', { s: [pitch * 0.68, 1.72, 0.6], y: 0.24, k: kit.pick(['#e9eceb', '#dfe5e6']) });
      kit.at(r, s * (wall - dep), c, Math.PI / 2).beam([-pitch / 2, 1.96, 0], [pitch / 2, 1.96, 0], 0.025, 0.025, STEEL, 'steelcube');
    }
  }
}
export function vanities(kit, f, n, w = 0.9) {
  f = f.at(0, 0, 0);
  for (let i = 0; i < n; i++) f.add('vanity', { x: (i - (n - 1) / 2) * w, s: [w / 0.9, 1, 1], k: '#d9d6cd' });
  f.add('mirror', { y: 1.08, s: [n * w - 0.08, 0.95, 1], k: TONE.greyoak });
  f.at(0, 2.13, 0.06).add('glowcube', { s: [n * w * 0.7, 0.07, 0.09], k: [1, 0.97, 0.9] });
  f.block((n * w) / 2, 0.27, 0.9, 0, 0.27);
}
export function bathroom(kit, r) {
  const { W, D } = r,
    [w0, w1] = r.wall,
    side = r.shut && r.suite?.[0], // entered from the neighbour on this side, halfway along the wall
    door = side ? -side : r.nodoor ? 0 : Math.sign(r.dx);
  if (D < 2.2 && !r.ensuite) {
    // long and shallow: cubicles in a row along the back, basins at one end
    const n = Math.floor((W - 2.4) / 1.0),
      e = r.dx > 0 ? 1 : -1;
    for (let i = 0; i <= n; i++) {
      const f = kit.at(r, -e * (w0 - 0.1 - i * 1.0), r.back - 0.4, Math.PI / 2);
      if (i) f.add('stallPanel', { s: [0.78, 1, 1], k: '#7d8a8c' });
      if (i < n)
        kit
          .at(r, -e * (w0 - 0.6 - i * 1.0), r.back - 0.02, OUT)
          .add('toilet')
          .block(0.2, 0.33, 0.8, 0, 0.33);
    }
    return vanities(kit, kit.at(r, e * (w1 - 0.95), r.back, OUT), 2, 0.85);
  }
  if (r.ensuite || W < 2.5) {
    // small: basin, toilet and shower
    const back = r.back;
    if (r.ensuite) {
      kit.at(r, w1 - 0.5, 0.06, IN).add('showerHead', { x: 0 });
      kit
        .at(r, w1 - 0.47, 0.45, 0)
        .box(-0.45, 0, -0.38, 0.45, 0.06, 0.38, '#dfe1de')
        .block(0.45, 0.38, 0.4);
      kit.at(r, w1 - 0.47, 0.84, 0).add('curtain', { s: [0.86, 1.8, 0.6], y: 0.2, k: '#e6e9e8' });
      kit
        .at(r, w0 * -1 + 0.4, 0.06, IN)
        .add('toilet')
        .block(0.2, 0.33, 0.8, 0, 0.33);
      vanities(kit, kit.at(r, 0, back, OUT), 1);
    } else {
      const s = door || 1;
      kit
        .at(r, s * ((s > 0 ? w1 : w0) - 0.45), back - 0.01, OUT)
        .add('toilet')
        .block(0.2, 0.33, 0.8, 0, 0.33);
      vanities(kit, sideAt(kit, r, -s, Math.max(1.6, back - 1.7), 0), Math.min(2, Math.max(1, Math.floor((back - 1.9) / 0.9))), 0.8);
      if (back > 3) stalls(kit, r, s, Math.max(1.2, back - 2.6), Math.max(2.1, back - 1.6), 0.85, ['s']);
    }
    return;
  }
  const s = door || (kit.rnd() < 0.5 ? 1 : -1),
    from = 0.1,
    to = r.back - 0.08,
    near = Math.abs(r.dx) + 0.55 + 1.45 > (s > 0 ? w1 : w0) ? 1.1 : from;
  stalls(kit, r, s, near, to, 1.42, W > 4.6 ? ['t'] : ['t', 't', 's']);
  if (W > 4.6) {
    stalls(kit, r, -s, Math.max(1.1, D * 0.32), to, 1.0, ['s']);
    const n = Math.max(1, Math.floor((W / 2 - 0.65) / 0.9));
    vanities(kit, kit.at(r, -s * (0.62 + n * 0.45), 0.06, IN), n);
    if (W > 7) {
      const m = Math.floor((D - 2.6) / 0.9);
      if (m > 0) {
        const f = kit.at(r, 0.1, D / 2 + 0.3, Math.PI / 2);
        f.box((-m * 0.9) / 2, 0, -0.06, (m * 0.9) / 2, 2.1, 0.06, '#e4e2da');
        vanities(kit, f.at(0, 0, 0.07), m);
        vanities(kit, f.at(0, 0, -0.07, Math.PI), m);
      }
    }
  } else {
    const n = side ? 1 : Math.max(1, Math.min(4, Math.floor((r.back - 1.3) / 0.9)));
    vanities(kit, sideAt(kit, r, -s, 1.15 + n * 0.45, 0), n);
  }
  kit.at(r, -s * ((s > 0 ? w0 : w1) - 0.25), r.back - 0.3, 0).add('trash', { k: '#5a5d60', s: [1.3, 1.6, 1.3] });
}

// --- Shared rooms -------------------------------------------------------------------------------
export const seat = (kit, f, name, i) => {
  const [k, cell] = kit.S.seats[i % kit.S.seats.length],
    w = { armchair: 0.46, loveseat: 0.76, sofa: 1.05 }[name];
  f.add(name, { k, cell }).block(w, 0.41, 0.8);
};
const lamp = (kit, f) =>
  f
    .add('sideTable', { k: kit.S.table })
    .add('tableLamp', { y: 0.54, k: kit.pick(['#c9b48a', '#51606a', '#8a4b3a', '#e2ddd0']) })
    .block(0.28, 0.28, 0.6);
// Sofa at the back, facing +z, with chairs across the table
export function seating(kit, f, { deep = 3, rug = true, sofa = 'sofa', chairs = 2 } = {}) {
  const S = kit.S,
    i = (kit.rnd() * S.seats.length) | 0;
  if (rug && !['greycarpet', 'carpet', 'greencarpet'].includes(S.lounge)) {
    const [cell, k] = kit.pick([RUGS[1], RUGS[2], RUGS[4], RUGS[5]]);
    f.add('rug', { k, cell, z: 1.45, s: [2.9, 0.012, 2.1] });
  }
  seat(kit, f.at(0, 0, 0.44), sofa, i);
  const t = f.at(0, 0, 1.5);
  if (S.lowTable === 'cubeTable') t.add('cubeTable', { k: S.table }).block(0.6, 0.32, 0.45);
  else t.add('lowTable', { k: S.table }).block(0.55, 0.32, 0.45);
  if (kit.rnd() < 0.6)
    t.add(kit.pick(['bookstack', 'plant', 'laptop']), { y: S.lowTable ? 0.4 : 0.425, x: 0.15, a: kit.rnd() * 3, k: kit.pick(POTS) });
  const w = sofa === 'sofa' ? 1.4 : 1.1;
  if (kit.rnd() < 0.75) lamp(kit, f.at(w, 0, 0.4));
  if (deep > 2.7)
    for (let c = 0; c < chairs; c++) {
      const x = chairs === 1 ? 0 : c ? 0.75 : -0.75;
      seat(kit, f.at(x, 0, 2.55, Math.PI + (c ? 0.22 : -0.22)), 'armchair', i + 1);
    }
  else if (chairs) for (const x of [-1.55, 1.55]) if (kit.rnd() < 0.7 && w < 1.3) seat(kit, f.at(x, 0, 1.45, x > 0 ? -1.5 : 1.5), 'armchair', i + 1);
}
export function tableSet(kit, f, { n = 4, k = kit.S.table, name = 'table', chairName = 'chairSlat', ck, load = 0.4 } = {}) {
  const long = name === 'table';
  f.add(name, { k });
  f.block(long ? 0.75 : 0.42, long ? 0.4 : 0.42, 0.8);
  for (let i = 0; i < n; i++) {
    const [x, z, a] = long
      ? [i % 2 ? 0.38 : -0.38, i < 2 ? 0.68 : -0.68, i < 2 ? Math.PI : 0]
      : [Math.sin((i / n) * 6.283) * 0.8, Math.cos((i / n) * 6.283) * 0.8, Math.PI + (i / n) * 6.283];
    f.at(x, 0, z, a + (kit.rnd() - 0.5) * 0.4).add(chairName, { k: ck || k });
  }
  if (kit.rnd() < load) f.add(kit.pick(['laptop', 'bookstack', 'clutter']), { y: long ? 0.746 : 0.751, x: 0.2, z: 0.12, a: kit.rnd() * 0.5 });
}
export const highTop = (kit, f, k = TONE.espresso) => {
  f.add('roundTable', { k, s: [0.95, 1.4, 0.95] }).block(0.4, 0.4, 1);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.5;
    f.at(Math.sin(a) * 0.82, 0, Math.cos(a) * 0.82, a + Math.PI + (kit.rnd() - 0.5) * 0.4).add('stool', { k });
  }
};
export function tvWall(kit, f) {
  f.add('credenza', { z: 0.26, k: kit.S.table }).add('tv', { y: 1.0 }).block(0.78, 0.25, 0.7, 0, 0.25);
}
export const hearth = (kit, f, stone) => {
  f.add(stone ? 'hearthStone' : 'hearthWood', { k: stone ? null : kit.S.loungePanel ? shade(col(kit.S.loungePanel[1]), 1.35) : TONE.cherry });
  f.block(1.15, 0.38, 2.4, 0, 0.36);
  if (!stone)
    f.add('frame', { y: 1.5, z: 0.01, s: [0.9, 0.68, 1], cell: CELL.poster, k: TONE.walnut }).add('tableLamp', {
      y: 1.31,
      x: 0.85,
      z: 0.2,
      s: 0.7,
      k: '#51606a',
    });
};
const HEARTHS = { kenarden: ['127', '139B', '121', '101'], luce: ['123'], holden: ['143'] };

export function lounge(kit, r) {
  if (kit.b.key === 'bornhuetter') return bornLounge(kit, r);
  const { W, D, num } = r,
    S = kit.S,
    [w0, w1] = r.wall,
    b = kit.b,
    fire = HEARTHS[b.key]?.includes(num) && r.plain.some((q) => q),
    side = kit.rnd() < 0.5 ? 1 : -1,
    g = fire && !r.plain[side > 0 ? 1 : 0] ? -side : side,
    wall = (s) => (s > 0 ? w1 : w0),
    far = r.back - 0.12,
    n = Math.max(1, Math.round((W - 0.8) / 3.9)),
    step = W / n,
    deep = D > 4.3 ? 3 : 2.4,
    way = r.way;
  let first = 0;
  if (fire) {
    hearth(kit, kit.at(r, g * wall(g), D * 0.55, (-g * Math.PI) / 2), 0);
    if (D > 3.4) {
      seat(kit, kit.at(r, g * (wall(g) - 2.6), D * 0.55, (g * Math.PI) / 2), 'loveseat', 0);
      for (const q of [-1, 1]) seat(kit, kit.at(r, g * (wall(g) - 1.5), D * 0.55 + q * 1.35, q > 0 ? OUT : IN), 'armchair', 1);
    }
    first = 1;
  }
  if (b.key === 'holden' && num === '145') {
    // the piano (js/rec/ plays it): known to be in Holden, in which lounge is a guess
    kit.at(r, 0, 2.7, OUT).add('piano').block(0.78, 0.65, 1).block(0.5, 0.45, 1, -0.3, -0.8);
    for (const s of [-1, 1]) seat(kit, kit.at(r, s * (W / 2 - 0.75), D - 0.9, s > 0 ? OUT + 0.7 : OUT - 0.7), 'armchair', 1);
    sideAt(kit, r, 1, D * 0.4, 0).add('frame', { y: 1.35, s: [0.8, 0.6, 1], cell: poster(3), k: kit.S.trim });
    return;
  }
  const cols = [];
  for (let i = 0; i < n; i++) {
    const j = g > 0 ? n - 1 - i : i;
    if (first && i === 0) continue;
    cols.push(-W / 2 + step * (j + 0.5));
  }
  const kinds =
    b.key === 'wagner' && num === '124'
      ? ['pool', 'tv', 'high']
      : b.key === 'andrews' && num === '125'
        ? ['seat', 'seat', 'seat', 'seat']
        : ['seat', kit.pick(['tables', 'seat', 'high']), 'tv', 'tables', 'seat'];
  cols.forEach((u, i) => {
    if (way && Math.abs(u - r.wayAt) < r.wayW / 2 + 1.2) return; // keep the way to the outside door clear
    const k = kinds[i % kinds.length];
    if (k === 'pool') {
      kit
        .at(r, u, D * 0.56, 0)
        .add('pool', { k: TONE.espresso })
        .block(1.27, 0.71, 0.86);
    } else if (k === 'high') {
      highTop(kit, kit.at(r, u, far - 1.35));
    } else if (k === 'tables') {
      for (const q of step > 3.6 ? [-0.95, 0.95] : [0]) tableSet(kit, kit.at(r, u + q, far - 1.35, Math.PI / 2), { n: 4 });
    } else if (k === 'tv' && (i === cols.length - 1 || i === 0) && step > 3) {
      const s = Math.sign(u) || 1;
      tvWall(kit, sideAt(kit, r, s, D * 0.6, 0));
      if (W / n > 3.3) seat(kit, kit.at(r, s * (wall(s) - 3.1), D * 0.6, (s * Math.PI) / 2), D > 3.6 ? 'sofa' : 'loveseat', 1);
    } else seating(kit, kit.at(r, u, far, OUT), { deep, sofa: step > 3.4 ? 'sofa' : 'loveseat' });
  });
  corner(kit, r, -g);
  if (S.glassBoard && W > 5) sideAt(kit, r, -g, D * 0.45, 0).add('whiteboard', { y: 0.95, s: [1.8, 1.1, 1] });
  else sideAt(kit, r, -g, D * 0.4, 0).add('frame', { y: 1.35, s: [0.8, 0.6, 1], cell: poster((kit.rnd() * 16) | 0), k: kit.S.trim });
  // pictures, a notice board and a clock on the side walls that have no window
  for (const s of [-1, 1]) {
    if (!r.plain[s > 0 ? 1 : 0] || (first && s === g) || D < 3) continue;
    const taken = s === -g,
      cell = (kit.rnd() * 16) | 0;
    if (!taken) sideAt(kit, r, s, D * 0.42, 0).add('frame', { y: 1.3, s: [1.2, 0.85, 1], cell: poster(cell), k: S.trim });
    if (D > 4 && !(taken && S.glassBoard)) sideAt(kit, r, s, D * 0.76, 0).add(taken ? 'corkboard' : 'frame', { y: taken ? 1.15 : 1.35, s: taken ? [1.1, 0.8, 1] : [0.6, 0.8, 1], cell: taken ? undefined : poster(cell + 5), k: S.trim });
  }
  if (S.motif && kit.build) motif(kit, r);
}
// Green sofas and white tables on striped carpet. The far corner of 139 is cut off by the passage to the garden.
function bornLounge(kit, r) {
  const cut = r.num === '139' ? 4.6 : 0,
    n = r.W - cut > 6 ? 2 : 1,
    w = (r.W - cut) / n;
  for (let i = 0; i < n; i++) {
    const u = -r.W / 2 + w * (i + 0.5),
      f = kit.at(r, u, r.back - 0.5, OUT);
    seat(kit, f.at(0, 0, 0.1), 'sofa', 0);
    f.at(0, 0, 1.35).add('cubeTable', { k: '#e9e8e2', s: [1.5, 1, 0.8] }).block(0.6, 0.32, 0.42);
    seat(kit, f.at(-0.55, 0, 2.55, Math.PI), 'armchair', i ? 1 : 0);
    if (w > 3.4) seat(kit, f.at(0.75, 0, 2.55, Math.PI), 'armchair', 1);
  }
  if (r.wall[0] > 1.4 && r.plain[0]) sideAt(kit, r, -1, 1.2, 0).add('corkboard', { y: 1.0, s: [1.3, 0.95, 1], k: kit.S.trim });
}
const corner = (kit, r, s) => {
  kit
    .at(r, s * (r.wall[s > 0 ? 1 : 0] - 0.36), r.back - 0.4)
    .add('floorPlant', { k: kit.pick(POTS) })
    .block(0.2, 0.2, 1);
};
// Wagner's orange and black squares set into the tile floor
export function motif(kit, r) {
  const B = kit.buf('plaster'),
    n = Math.floor(r.W / 3);
  for (let i = 0; i < n; i++) {
    const u = -r.W / 2 + (r.W * (i + 0.5)) / n + (kit.rnd() - 0.5) * 0.6,
      v = 1.1 + kit.rnd() * Math.max(0.2, r.D - 2.4);
    [
      [0.75, '#a8442a', 0.004],
      [0.6, '#cdbb98', 0.005],
      [0.45, '#2c2826', 0.006],
      [0.3, '#cdbb98', 0.007],
      [0.15, '#a8442a', 0.008],
    ].forEach(([q, k, y]) => {
      const P = [
        [-q, -q],
        [q, -q],
        [q, q],
        [-q, q],
      ].map(([a, c]) => [r.c[0] + r.du[0] * (u + a) + r.dv[0] * (v + c), r.y + y, r.c[1] + r.du[1] * (u + a) + r.dv[1] * (v + c)]);
      B.quad(...P, [0, 1, 0], null, col(k));
    });
  }
}

export function counterRun(kit, f, w, spec) {
  // f: back of the counter at z = 0, facing the room; spec: list of [kind, width] from left to right
  const S = kit.S,
    CT = col(S.counter);
  let x = -w / 2;
  for (const [kind, q] of spec) {
    const c = x + q / 2,
      at = f.at(c, 0, 0.31);
    if (kind === 'fridge') at.at(0, 0, 0.06).add('fridgeTall');
    else if (kind === 'range') {
      at.add('range');
      f.at(c, 1.62, 0.01).add('hood');
    } else {
      at.add('baseCabinet', { s: [q / 0.6, 1, 1], k: S.cabinet }).add('counter', { s: [q, 1, 1], k: CT });
      f.at(c, 0.9, 0).box(-q / 2, 0, 0, q / 2, 0.1, 0.02, CT);
      if (kind === 'sink') at.add('sinkTop');
      if (kind === 'micro') at.add('microwave', { y: 0.9 });
      if (kind === 'stuff') at.add(kit.pick(['clutter', 'toiletries', 'bookstack']), { y: 0.9 });
    }
    x += q;
  }
  f.block(w / 2, 0.34, 1, 0, 0.32);
}
export const uppers = (kit, f, xs) => {
  for (const x of xs) f.add('upperCabinet', { x, y: 1.45, k: kit.S.cabinet });
};
export function kitchen(kit, r) {
  const { W, D } = r,
    S = kit.S,
    [w0, w1] = r.wall,
    back = r.back;
  let g = kit.rnd() < 0.5 ? 1 : -1;
  if (W < 3.3) {
    // galley along one side wall
    const s = -Math.sign(r.dx) || g,
      L = Math.min(4.2, back - 0.5),
      n = Math.floor((L - 1.64) / 0.6),
      f = sideAt(kit, r, s, back - 0.12 - L / 2, 0);
    counterRun(kit, f, L, [
      ['fridge', 0.88],
      ['plain', 0.6],
      ['range', 0.76],
      ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i ? 'stuff' : 'sink', (L - 2.24) / Math.max(1, n - 1)]),
    ]);
    uppers(kit, f, [L / 2 - 0.5]);
    const o = kit.at(r, -s * ((s > 0 ? w0 : w1) - 0.45), back - 1.0, 0);
    if (W > 2.7) tableSet(kit, o.at(0, 0, 0), { name: 'roundTable', n: 2 });
    return;
  }
  // along the window wall and round one corner
  if (r.way) g = r.wayAt > 0 ? -1 : 1;
  const L = Math.min(W - 0.3, 4.6, r.way ? (g > 0 ? w1 : w0) - g * r.wayAt - r.wayW / 2 - 0.4 : 9),
    c = g * ((g > 0 ? w1 : w0) - L / 2 - 0.02),
    f = kit.at(r, c, back - 0.01, OUT),
    m = Math.max(1, Math.round((L - 1.64 - 0.9) / 0.6));
  counterRun(kit, f, L, [
    ['stuff', (L - 2.54) / m || 0.6],
    ['sink', 0.9],
    ...Array.from({ length: m - 1 }, () => ['plain', (L - 2.54) / m]),
    ['range', 0.76],
    ['fridge', 0.88],
  ]);
  const h = Math.min(1.9, back - 2.0);
  if (h > 0.6) {
    const q = sideAt(kit, r, g, back - 0.68 - h / 2, 0),
      k = Math.max(1, Math.round(h / 0.62));
    counterRun(
      kit,
      q,
      h,
      Array.from({ length: k }, (_, i) => [i ? 'stuff' : 'micro', h / k]),
    );
    uppers(
      kit,
      q,
      Array.from({ length: Math.max(1, Math.floor(h / 0.9)) }, (_, i) => (i - (Math.max(1, Math.floor(h / 0.9)) - 1) / 2) * 0.9),
    );
  }
  const iv = back - 2.55,
    iu = c - g * (h > 0.6 ? 0.25 : 0);
  if (iv > 1.55) {
    // island with stools
    const w = Math.min(2.4, L - 1.9),
      I = kit.at(r, iu, iv, OUT);
    if (w > 0.8) {
      if (S.stoneBar)
        I.add('stonecube', { s: [w, 0.98, 0.5] })
          .box(-w / 2 - 0.12, 0.98, -0.32, w / 2 + 0.12, 1.04, 0.5, S.counter)
          .block(w / 2, 0.36, 1.05);
      else
        I.box(-w / 2 + 0.05, 0, -0.32, w / 2 - 0.05, 0.88, 0.22, S.cabinet, 'woodcube')
          .box(-w / 2, 0.88, -0.42, w / 2, 0.93, 0.44, S.counter)
          .block(w / 2, 0.42, 1);
      const ns = Math.floor(w / 0.58);
      for (let i = 0; i < ns; i++)
        I.at((i - (ns - 1) / 2) * 0.58, 0, 0.62, Math.PI + (kit.rnd() - 0.5) * 0.5).add('stool', {
          k: S.barK ? S.barK[i % S.barK.length] : S.table,
          s: S.stoneBar ? 1 : [1, 0.92, 1],
        });
      for (const x of [-w / 3, 0, w / 3]) I.at(x, r.ceil, 0).add('pendant');
      I.add('clutter', { y: S.stoneBar ? 1.04 : 0.93, x: 0.3 }).add('cups', { y: S.stoneBar ? 1.04 : 0.93, x: -0.3 });
    }
  }
  // tables in what is left
  const u1 = -g * (g > 0 ? w0 : w1),
    room = Math.abs(c - g * (L / 2) - u1);
  if (room > 2.2) {
    const n = Math.max(1, Math.floor(room / 2.3));
    for (let i = 0; i < n; i++) {
      const u = u1 + g * (room / n) * (i + 0.5);
      if (r.way && Math.abs(u - r.wayAt) < r.wayW / 2 + 0.8) continue;
      if (D > 4.6)
        for (const v of [back - 1.1, back - 3.1])
          v > 1.8 &&
            tableSet(kit, kit.at(r, u, v), {
              chairName: S.chair === 'chairShell' ? 'chairShell' : 'chairSlat',
              k: S.counter === '#e6e3dc' ? '#eceae4' : S.table,
              ck: S.barK ? S.barK[(i + (v > 3 ? 1 : 0)) % S.barK.length] : '#5d6166',
              load: 0.5,
            });
      else tableSet(kit, kit.at(r, u, D * 0.62, Math.PI / 2), {});
    }
  }
  if (r.way && r.wayW > 2.2 && D > 3.6)
    tableSet(kit, kit.at(r, u1 + g * 0.98, back * 0.46, Math.PI / 2), { chairName: 'chairSlat', k: '#eceae4', ck: '#5d6166', load: 1 });
  kit
    .at(r, u1 + g * 0.35, back - 0.35)
    .add('trash', { k: '#1d1d20', s: [1.7, 2, 1.7] })
    .block(0.2, 0.2, 0.7);
}

export function study(kit, r) {
  const { W, D } = r,
    n = Math.max(1, Math.floor(W / 2.6));
  for (let i = 0; i < n; i++)
    tableSet(kit, kit.at(r, -W / 2 + (W * (i + 0.5)) / n, r.back - Math.min(1.5, D * 0.38), n > 1 || W < 3 ? Math.PI / 2 : 0), { load: 0.9 });
  sideAt(kit, r, 1, D * 0.5, 0).add('whiteboard', { y: 0.95, s: [Math.min(2.2, D - 1.6), 1.15, 1] });
  const f = sideAt(kit, r, -1, r.back - 0.6, 0.3);
  bookcase(kit, f);
  sideAt(kit, r, -1, D * 0.4, 0).add('clock', { y: 2.15 });
}
export function game(kit, r) {
  const { W, D } = r,
    w1 = r.wall[1],
    far = r.back;
  kit
    .at(r, -W / 2 + W * 0.27, D * 0.56, 0)
    .add('pool', { k: TONE.walnut })
    .block(1.27, 0.71, 0.86);
  if (W > 7)
    kit
      .at(r, W * 0.22, far - 1.35, 0)
      .add('pingpong')
      .block(1.37, 0.76, 0.8);
  else
    kit
      .at(r, W * 0.25, far - 0.9, 0)
      .add('foosball', { k: TONE.walnut })
      .block(0.7, 0.4, 0.9);
  if (W > 9)
    kit
      .at(r, w1 - 0.55, far - 1.3, Math.PI / 2)
      .add('foosball', { k: TONE.walnut })
      .block(0.7, 0.4, 0.9);
  sideAt(kit, r, -1, far - 0.55, 0.8)
    .add('vending', { k: '#a3262b' })
    .block(0.46, 0.4, 1.8);
  sideAt(kit, r, 1, D * 0.35, 0).add('corkboard', { y: 1.05, s: [1.5, 0.95, 1], k: TONE.oak });
}
export function laundry(kit, r) {
  const { W } = r,
    n = Math.min(6, Math.floor((W - 0.3) / 0.7)),
    f = kit.at(r, 0, r.back - 0.42, OUT);
  for (let i = 0; i < n; i++) f.at((i - (n - 1) / 2) * 0.7, 0, 0).add('washer');
  f.block((n * 0.7) / 2, 0.37, 1);
  if (r.D > 3.4) {
    const q = kit.at(r, r.dx > 0 ? -r.W / 2 + 0.6 : r.W / 2 - 0.6, 1.7, Math.PI / 2);
    q.add('table', { k: TONE.birch }).block(0.75, 0.4, 0.8);
    q.add('basket', { x: 0.3, y: 0.75, s: 0.7, k: '#d9c9a8' });
  }
  sideAt(kit, r, 1, 1.4, 0).add('corkboard', { y: 1.2, s: [0.9, 0.6, 1], k: TONE.oak });
}
export function office(kit, r) {
  const { W, D } = r,
    w = r.wall;
  const f = kit.at(r, 0, D * 0.62, IN);
  f.add('desk', { k: TONE.walnut }).block(0.56, 0.3, 0.8);
  deskTop(kit, f, 0.756);
  f.at(0, 0, 0.65, Math.PI).add('chairSwivel', { k: '#2b3340' });
  if (D > 3.4) for (const x of [-0.4, 0.4]) kit.at(r, x + (Math.abs(r.dx) > 0.3 ? 0 : x), D * 0.62 - 0.85, IN).add('chairSlat', { k: TONE.walnut });
  kit
    .at(r, w[1] - 0.45, r.back - 0.18, OUT)
    .add('bookcase', { k: TONE.walnut })
    .block(0.4, 0.15, 1);
  if (W > 2.6)
    sideAt(kit, r, -1, r.back - 0.7, 0.42)
      .add('cubby', { k: TONE.walnut })
      .block(0.57, 0.2, 1.5);
  sideAt(kit, r, 1, D * 0.45, 0).add('frame', { y: 1.4, s: [0.6, 0.45, 1], cell: CELL.poster + 6, k: TONE.walnut });
}
export function storage(kit, r) {
  const n = Math.max(1, Math.floor((r.W - 0.3) / 1.16));
  for (let i = 0; i < n; i++)
    kit
      .at(r, (i - (n - 1) / 2) * 1.16, r.back - 0.22, OUT)
      .add('cubby', { k: '#9a9d9f', s: [1, 1.3, 1] })
      .block(0.57, 0.2, 1.9);
  kit
    .at(r, r.W / 4, r.back - 0.75, 0.3)
    .add('bin', { k: '#5a6470' })
    .add('bin', { y: 0.25, a: 0.2 });
}
export function apartment(kit, r) {
  const { W, D } = r,
    g = kit.rnd() < 0.5 ? 1 : -1,
    way = r.way;
  // an inner room: its doors are in the side walls
  if (r.ensuite) return seating(kit, kit.at(r, 0, r.back - 0.12, OUT), { deep: 2.4, chairs: 0, sofa: 'loveseat' });
  kitchenette(kit, r, g);
  if (!way || Math.abs((r.wayAt || 0) + g * W * 0.22) > 1.9)
    seating(kit, kit.at(r, -g * W * 0.22, r.back - 0.12, OUT), { deep: D > 4.4 ? 3 : 2.4, chairs: 1, sofa: W > 6 ? 'sofa' : 'loveseat' });
  else seat(kit, sideAt(kit, r, -g, D * 0.62, 0.84), 'sofa', 0);
  if (W > 7) tableSet(kit, kit.at(r, g * 0.9, D * 0.62, Math.PI / 2), {});
  sideAt(kit, r, -g, 1.6, 0).add('frame', { y: 1.35, s: [0.8, 0.6, 1], cell: CELL.poster, k: BLACK });
  corner(kit, r, -g);
}
const kitchenette = (kit, r, g) => {
  const L = Math.min(3.0, r.back - 1.4);
  if (L < 2.3) return;
  const f = sideAt(kit, r, g, r.back - 0.1 - L / 2, 0);
  counterRun(kit, f, L, [
    ['fridge', 0.88],
    ['sink', (L - 1.64) / 2],
    ['stuff', (L - 1.64) / 2],
    ['range', 0.76],
  ]);
};
export function lobby(kit, r) {
  if (kit.b.key === 'wagner' && r.num === '124') {
    if (kit.build) motif(kit, r);
    kit
      .at(r, -r.W / 4, r.D * 0.55)
      .add('pool', { k: TONE.espresso })
      .block(1.27, 0.71, 0.86);
    highTop(kit, kit.at(r, r.W * 0.12, r.back - 1.4));
    seating(kit, kit.at(r, r.W * 0.36, r.back - 0.14, OUT), { rug: false, chairs: 2, deep: r.D > 4 ? 3 : 2 });
    return;
  }
  const { W, D, type } = r,
    [w0, w1] = r.wall;
  if (type === 'E') kit.at(r, r.wayAt || 0, r.back - 1.0).add('rug', { k: '#3a3c40', cell: CELL.weave, s: [1.7, 0.014, 1.6] });
  if (W > 5) {
    for (const s of [-1, 1]) {
      const wd = s > 0 ? w1 : w0;
      if (wd < 2.6 || (r.way && Math.abs(s * (wd - 1.6) - r.wayAt) < r.wayW / 2 + 1.1)) continue;
      seating(kit, kit.at(r, s * (wd - 1.6), r.back - 0.14, OUT), { deep: D > 4.4 ? 3 : 2.4, sofa: 'loveseat', chairs: W > 8 ? 2 : 1 });
    }
    sideAt(kit, r, 1, 1.3, 0).add('corkboard', { y: 1.0, s: [1.3, 0.95, 1], k: TONE.oak });
  } else {
    if (D > 2.6) sideAt(kit, r, 1, D * 0.45, 0).add('corkboard', { y: 1.0, s: [1.3, 0.95, 1], k: kit.S.trim });
    if (W > 2.6 && type === 'o') lamp(kit, kit.at(r, -w0 + 0.4, r.back - 0.5));
  }
}
export function classroom(kit, r) {
  const { W, D } = r,
    [w0] = r.wall,
    s = -1,
    seminar = kit.rnd() < 0.4;
  const f = kit.at(r, s * w0, D * 0.52, Math.PI / 2),
    bw = Math.min(4.2, D - 1.4);
  f.add('chalkboard', { y: 0.95, s: [bw, 1.2, 1] });
  f.add('screen', { y: 1.35, z: 0.06, s: [2, Math.min(1.5, r.ceil - 1.6), 1], x: r.flip * bw * 0.18 });
  f.at(0, 0, 1.25).add('table', { k: kit.S.wood }).block(0.75, 0.4, 0.8);
  f.at(0.35, 0.75, 1.25, Math.PI).add('laptop');
  f.at(-1.5, 0, 1.2).add('lectern', { k: kit.S.trim }).block(0.3, 0.2, 1.1);
  f.at(0, r.ceil, 3.4, Math.PI).add('projector');
  f.add('clock', { y: Math.min(2.75, r.ceil - 0.3), x: bw / 2 + 0.3 });
  if (seminar) {
    const n = Math.floor((W - 4.2) / 1.55);
    for (let i = 0; i < n; i++)
      for (const z of [-0.42, 0.42])
        kit
          .at(r, -W / 2 + 3.6 + i * 1.5 + 0.4, D * 0.55 + z, 0)
          .add('table', { k: TONE.oak })
          .block(0.75, 0.4, 0.8);
    for (let i = 0; i < n * 2; i++)
      for (const z of [-1, 1])
        kit
          .at(r, -W / 2 + 3.63 + i * 0.75, D * 0.55 + z * 1.15, z > 0 ? OUT : IN)
          .at(0, 0, 0, (kit.rnd() - 0.5) * 0.4)
          .add('chairSlat', { k: TONE.honey });
  } else
    for (let u = -W / 2 + 3.3; u < W / 2 - 0.5; u += 1.15)
      for (let v = 0.75; v < r.back - 0.45; v += 0.88) {
        if (Math.abs(u - r.dx) < 0.95 && v < 1.6) continue;
        if (Math.abs(v - D * 0.52) < 0.42) continue; // aisle
        const q = kit.at(r, u, v, -Math.PI / 2).at(0, 0, 0, (kit.rnd() - 0.5) * 0.25);
        q.add('tabletDesk', { k: '#2d3a52' }).shadow(0.2, 0.2);
        kit.solid(q.p(-0.2, 0), q.p(0.25, 0), r.y, r.y + 0.8);
        if (kit.rnd() < 0.12) q.add('bookstack', { x: 0.12, y: 0.7, z: 0.25 });
      }
  sideAt(kit, r, 1, D * 0.5, 0).add('corkboard', { y: 1.1, s: [1.8, 0.95, 1], k: TONE.oak });
}
export function lift(kit, r) {
  const f = kit.at(r, 0, -0.06, OUT);
  f.box(-0.62, 0, 0, 0.62, 2.18, 0.05, '#8c9094', 'steelcube');
  f.box(-0.54, 0, 0.05, -0.004, 2.1, 0.06, '#b4b8bb', 'steelcube').box(0.004, 0, 0.05, 0.54, 2.1, 0.06, '#b4b8bb', 'steelcube');
  f.box(0.76, 1.0, 0, 0.86, 1.22, 0.015, '#9a9ea1', 'steelcube').box(0.79, 1.13, 0.015, 0.83, 1.17, 0.02, [1.4, 1.1, 0.5], 'glowcube');
}

// A lift at the back, a small kitchen counter along the side
function liftLobby(kit, r) {
  const { W } = r,
    v = Math.min(3, r.back - 1.4),
    S = kit.S,
    f = kit.at(r, 0, v, OUT);
  f.box(-W / 2, 0, -0.12, W / 2, r.ceil, 0, S.wall, 'cube');
  kit.solid(f.p(-W / 2, 0), f.p(W / 2, 0), r.y, r.y + r.ceil);
  const g = -1; // the counter
  lift(kit, { ...r, c: [r.c[0] + r.dv[0] * (v - 0.01) - r.du[0] * g * 0.55, r.c[1] + r.dv[1] * (v - 0.01) - r.du[1] * g * 0.55] });
  const q = sideAt(kit, r, g, 0.35 + 1.1, 0);
  counterRun(kit, q, 2.2, [
    ['stuff', 0.7],
    ['sink', 0.8],
    ['micro', 0.7],
  ]);
  uppers(kit, q, [-0.5, 0.5]);
}

// Shades, curtains and radiators at the windows of a room
export function windows(kit, r, holes) {
  const S = kit.S,
    t = r.type,
    home = 'sdt'.includes(t),
    cur = home
      ? kit.rnd() < 0.3
      : ['L', 'o', 'E'].includes(t) && ['compton', 'kenarden', 'babcock', 'gaultmanor', 'holden', 'andrews'].includes(kit.b.key),
    drop = 0.18 + kit.rnd() * (home ? 0.5 : 0.2),
    k = kit.pick(CURTAIN);
  for (const h of holes) {
    if (h.type !== 'win' || h.floor > 8) continue;
    const u = (h.u0 + h.u1) / 2,
      w = h.u1 - h.u0,
      ht = h.y1 - h.y0,
      f = kit.at(r, u, r.back - 0.022, OUT).at(0, h.y0 - r.y, 0);
    if (h.well) {
      // below the lawn: a pale window well, light from above
      f.box(-w / 2 - 0.3, -0.3, -0.98, w / 2 + 0.3, ht + 0.5, -0.94, '#b9b4a6').box(-w / 2 - 0.3, ht * 0.55, -0.935, w / 2 + 0.3, ht + 0.5, -0.93, '#e9ecec', 'glowcube');
    }
    if (t !== 'S' && t !== 'b' && w < 3.4) f.add('blind', { y: ht + 0.1, s: [w + 0.12, ht * drop + 0.1, 1], k: NEUTRAL });
    if (cur && w < 3.4) {
      const floor = Math.min(h.y0 - r.y - 0.04, home ? 0.25 : 9);
      for (const s of [-1, 1])
        f.add('curtain', { x: s * (w / 2 + 0.16), y: -floor, s: [home ? 0.4 : 0.5, ht + floor + 0.2, 1], k: home ? k : '#d9cba8' });
      if (home) f.beam([-w / 2 - 0.4, ht + 0.2, 0.07], [w / 2 + 0.4, ht + 0.2, 0.07], 0.022, 0.022, BLACK);
      else f.add('valance', { y: ht - 0.08, s: [w + 0.95, 1, 1], k: '#8f9482' });
    }
    if (t === 'b') f.add('blind', { y: ht + 0.02, s: [w + 0.06, ht * 0.5, 1], k: NEUTRAL });
    if (h.y0 - r.y > 0.55 && t !== 'S') f.add('radiator', { y: r.y - h.y0, s: [Math.min(w + 0.7, r.W - 0.5), 1, 1], k: '#e3ddcf' });
  }
}

const FURNISH = {
  s: bedroom,
  d: bedroom,
  t: bedroom,
  b: bathroom,
  L: lounge,
  K: kitchen,
  Q: study,
  A: apartment,
  o: lobby,
  E: lobby,
  G: game,
  U: laundry,
  O: office,
  X: storage,
  C: classroom,
  V: lift,
  Y: liftLobby,
};
FURNISH.D = (kit, r) => {
  for (let u = -r.W / 2 + 1.5; u < r.W / 2 - 1; u += 2.5)
    for (let v = 1.7; v < r.back - 0.8; v += 2.1) if (!r.way || Math.abs(u - (r.wayAt || 0)) > 1.4) tableSet(kit, kit.at(r, u, v), { load: 0.2 });
};
FURNISH.H = () => {};
export const furnish = (kit, r) => FURNISH[r.type]?.(kit, r);
