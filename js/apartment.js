// The apartment on the first floor of Luce Hall, room 136: rooms inside a room, after the floor plan the college published
// (2008, "Director's Apartment", 845 sq ft). Coordinates run along the pavilion (t, from its west end) and across it (s, to the south).
// On the plan: which rooms there are, where they lie, their doors, the washer and dryer, the bar of the kitchen, bath, study nook and closet.
// Moved by up to a metre to meet the walls this model has. Guessed: furniture, colours, which student slept where.
import { TONE, col } from './interior-kit.js';
import { bed, counterRun, desk, dresser, bookcase, seat, tableSet, uppers, vanities } from './rooms.js';
import { doorway } from './interior.js';
import { poster } from './interior-textures.js';

const T = 0.055, // half a partition
  T0 = 4.35, // entrance wall
  WEST = 7.06, // west wall of the living room
  EAST = 18.33,
  SOUTH = 6.8;

// [t0, s0, t1, s1, doors along it]
const WALLS = [
  [4.3, 1.5, 4.3, 2.7, [2.12]], // from the hallway
  [6.05, 0.06, 6.05, 0.95, []], // washer and dryer
  [10.6, 0.06, 10.6, 2.2, []], // kitchen | study
  [12.3, 0.06, 12.3, 2.6, []], // study | bath
  [12.3, 2.6, 14.3, 2.6, [13.6]], // bath | passage
  [14.3, 0.06, 14.3, 3.7, [3.13]], // passage | north bedroom
  [11.9, 3.7, EAST, 3.7, [13.3]], // passage | south bedroom
  [11.9, 3.7, 11.9, SOUTH, []], // living room | south bedroom
];
const FLOORS = [
  ['tile', T0, 0, 10.6, 2.2],
  [null, T0, 2.2, WEST, 2.7],
  [null, WEST, 2.2, 10.6, SOUTH + 0.03],
  [null, 10.6, 0, 12.3, SOUTH + 0.03],
  ['tile', 12.3, 0, 14.3, 2.6],
  [null, 12.3, 2.6, 14.3, SOUTH + 0.03],
  [null, 14.3, 0, EAST + 0.03, SOUTH + 0.03],
];
// Rooms for the label on screen and the picker on the map: name, where you arrive, size
export const FLAT_ROOMS = [
  ['136', 'Apartment', [9.4, 2.4], 4.6, 4.4],
  ['', 'Apartment kitchen', [8.3, 0], 4.4, 2.3],
  ['', 'Apartment entrance', [5.7, 0], 2.7, 2.7],
  ['', 'Apartment study', [11.45, 0], 1.6, 2.6],
  ['', 'Apartment bathroom', [13.3, 0], 2, 2.6],
  ['', 'Apartment bedroom', [16.3, 0], 4, 3.7],
  ['', 'Apartment bedroom', [15.1, 3.7], 6.4, 3.1],
];

export function apartment(kit, A) {
  const { b, S, CT } = kit,
    { d, n, at } = A,
    y = b.f0,
    r = { c: at(0, 0), du: d, dv: n, y },
    wallK = col(S.wall),
    DIRS = { E: d, W: [-d[0], -d[1]], S: n, N: [-n[0], -n[1]] },
    g = (t, s, f = 'S') => kit.frame(at(t, s)[0], y, at(t, s)[1], Math.atan2(DIRS[f][0], DIRS[f][1]));
  kit.seed('flat136');
  kit.group(16);
  for (const [m, ...q] of FLOORS) {
    kit.deck(m || S.floor, r, ...q, y, true, [1, 1, 1]);
    kit.deck(S.ceil, r, ...q, y + CT, false, [1.16, 1.14, 1.08]);
  }
  const face = (p, q, f, holes = [], tiled) => {
    const N = DIRS[f],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (tiled) {
      kit.face('subway', at(...p), at(...q), N, y, y + 1.95, col('#f4f4ef'), { holes, hi: 0 });
      kit.face('plaster', at(...p), at(...q), N, y + 1.95, y + CT, col('#e8ece8'), { holes, lo: 0 });
    } else {
      kit.face(S.tex || 'plaster', at(...p), at(...q), N, y, y + CT, wallK, { holes });
      kit.skirt(at(...p), at(...q), N, y, col(S.base), holes);
    }
    return L;
  };
  const line = (p, q, gaps) => {
    // colliders between the doors; p to q in plan coordinates
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      P = (u) => at(p[0] + ((q[0] - p[0]) * u) / L, p[1] + ((q[1] - p[1]) * u) / L);
    let a = 0;
    for (const u of gaps) {
      kit.solid(P(a), P(u - 0.475), y, y + CT);
      a = u + 0.475;
    }
    if (L - a > 0.03) kit.solid(P(a), P(L), y, y + CT);
  };
  const bath = (t, s) => t > 12.3 && t < 14.3 && s < 2.6;
  for (const [t0, s0, t1, s1, doors] of WALLS) {
    const along = t0 === t1 ? 's' : 't',
      from = along === 's' ? s0 : t0,
      gaps = doors.map((v) => v - from),
      m = [(t0 + t1) / 2, (s0 + s1) / 2];
    line([t0, s0], [t1, s1], gaps);
    for (const o of [-1, 1]) {
      const f = along === 's' ? (o < 0 ? 'W' : 'E') : o < 0 ? 'N' : 'S',
        [x, z] = along === 's' ? [o * T, 0] : [0, o * T],
        holes = gaps.map((u) => ({ u0: u - 0.475, u1: u + 0.475, y0: y - 1, y1: y + 2.12 }));
      // the north bedroom's wall is longer than the bath beside it
      if (along === 's' && t0 === 14.3 && o < 0) {
        face([t0 + x, s0], [t0 + x, 2.6], f, [], 1);
        face([t0 + x, 2.6], [t0 + x, s1], f, holes.map((h) => ({ ...h, u0: h.u0 + s0 - 2.6, u1: h.u1 + s0 - 2.6 })));
      } else face([t0 + x, s0 + z], [t1 + x, s1 + z], f, holes, bath(m[0] + x * 3, m[1] + z * 3));
    }
    for (const v of doors) {
      const c = along === 's' ? at(t0, v) : at(v, s0),
        N = along === 's' ? d : n;
      doorway(kit, { c, dv: N, du: [-N[1], N[0]], dx: 0, y, type: 'O', num: '', flip: 1 }, b, S);
    }
    // free ends
    if (t0 === 6.05 || t0 === 10.6) kit.face('plaster', at(t0 - T, s1), at(t0 + T, s1), n, y, y + CT, wallK);
  }
  // corner of the passage, where two walls end
  kit.face('plaster', at(11.9 - T, 3.7 - T), at(11.9, 3.7 - T), DIRS.N, y, y + CT, wallK);
  // the long wall to the rooms in the north
  for (const [a, e, tiled] of [[T0, 12.3 - T], [12.3 + T, 14.3 - T, 1], [14.3 + T, EAST]]) {
    face([a, 0.07], [e, 0.07], 'S', [], tiled);
    line([a, 0.02], [e, 0.02], []);
  }
  face([T0, 0], [T0, 1.5], 'E');
  if (kit.build) kit.plates.push({ text: '136', p: at(4.3 - T - 0.012, 1.42 + 0.02), n: DIRS.W, y: y + 1.52 });

  // --- entrance: washer and dryer, a shelf above them
  for (const [i, t] of [4.82, 5.56].entries()) g(t, 0.45).add('washer', { k: i ? '#d9dcde' : undefined }).block(0.34, 0.36, 1);
  g(5.2, 0.07).box(-0.78, 1.55, 0, 0.78, 1.59, 0.36, TONE.honey, 'woodcube').add('basket', { x: 0.35, y: 1.59, z: 0.18, s: 0.62, k: '#d9c9a8' }).add('toiletries', { x: -0.4, y: 1.59, z: 0.18 });
  g(5.7, 2.63, 'N').add('frame', { y: 1.35, s: [0.8, 0.6, 1], cell: poster(5), k: '#1b1b1e' });

  // --- kitchen: range on the wall to the study, sink in the bar towards the living room
  counterRun(kit, g(10.54, 0.8, 'W'), 1.44, [['range', 0.76], ['stuff', 0.68]]);
  counterRun(kit, g(8.98, 2.14, 'N'), 3.1, [['stuff', 0.8], ['sink', 0.9], ['plain', 0.6], ['micro', 0.8]]);
  counterRun(kit, g(9.35, 0.08), 0.88, [['fridge', 0.88]]);
  counterRun(kit, g(7.95, 0.08), 1.8, [['plain', 0.6], ['stuff', 0.6], ['plain', 0.6]]);
  uppers(kit, g(7.95, 0.08), [-0.45, 0.45]);
  const bar = g(8.98, 2.2);
  bar.box(-1.6, 0, -0.06, 1.6, 1.08, 0.06, S.wall).box(-1.66, 1.08, -0.14, 1.62, 1.12, 0.26, TONE.honey, 'woodcube');
  kit.solid(at(7.38, 2.2), at(10.6, 2.2), y, y + 1.12);
  for (let i = 0; i < 3; i++) g(8.1 + i * 0.85, 2.72, 'N').add('stool', { k: '#5d6166' }).block(0.17, 0.17, 0.7);
  for (const t of [8.2, 9.7]) g(t, 2.25).add('pendant', { y: CT });

  // --- living room
  g(WEST + 0.03, 4.75, 'E').add('credenza', { z: 0.24, k: TONE.honey }).block(0.75, 0.22, 0.6, 0, 0.24).add('tv', { y: 0.95, z: 0.03 });
  g(9.0, 4.75, 'E').add('rug', { s: [2.6, 0.013, 1.9], k: '#7f8fa0' });
  seat(kit, g(10.5, 4.75, 'W'), 'sofa', 0);
  seat(kit, g(9.75, 6.2, 'N'), 'armchair', 1);
  g(9.1, 4.75, 'E').add('lowTable', { k: TONE.honey }).block(0.55, 0.3, 0.42);
  g(11.55, 6.5, 'W').add('floorPlant', { s: 1.2 }).block(0.2, 0.2, 1);
  g(11.9 - T, 4.75, 'W').add('frame', { y: 1.35, s: [1.2, 0.85, 1], cell: poster(9), k: S.trim });
  tableSet(kit, g(7.95, 6.0, 'S'), { name: 'roundTable', n: 2 });

  // --- study nook
  desk(kit, g(11.45, 0.4), { hutch: true });
  bookcase(kit, g(12.3 - T - 0.17, 1.75, 'W'));
  g(10.6 + T, 1.7, 'E').add('corkboard', { y: 1.05, s: [0.9, 0.7, 1], k: TONE.oak });

  // --- bathroom: tub along the north wall
  const tub = g(13.3, 0.47),
    W = '#eef0ee';
  tub.box(-0.93, 0, -0.38, 0.93, 0.16, 0.38, W);
  for (const q of [[-0.93, -0.38, 0.93, -0.31], [-0.93, 0.31, 0.93, 0.38], [-0.93, -0.31, -0.84, 0.31], [0.84, -0.31, 0.93, 0.31]]) tub.box(q[0], 0.16, q[1], q[2], 0.55, q[3], W);
  tub.block(0.93, 0.38, 0.55);
  g(14.3 - T, 0.47, 'W').add('showerHead');
  tub.at(-0.45, 0, 0.36).add('curtain', { y: 0.35, s: [0.86, 1.65, 0.6], k: '#c9d6da' });
  tub.beam([-0.95, 2.05, 0.36], [0.95, 2.05, 0.36], 0.025, 0.025, '#b9bcbf');
  g(12.3 + T, 1.32, 'E').add('toilet').block(0.2, 0.33, 0.8, 0, 0.33);
  vanities(kit, g(12.3 + T, 2.08, 'E'), 1, 0.8);

  // --- north bedroom, for two
  bed(kit, g(17.77, 1.2));
  bed(kit, g(14.92, 1.2));
  desk(kit, g(16.35, 0.4), { hutch: false });
  dresser(kit, g(16.2, 3.36, 'N'));
  g(17.6, 3.32, 'N').add(S.closet, { k: S.closetK || S.wood }).block(0.45, 0.29, 2.1);
  g(16.3, 1.9).add('rug', { s: [1.5, 0.013, 1.1], k: '#a56a50' });
  g(15.7, 0.08).add('poster', { y: 1.5, s: [0.42, 0.58, 1], cell: poster(2), k: '#1b1b1e' });
  // --- south bedroom, with the closet along the living room wall
  for (const s of [4.75, 5.85]) g(11.9 + T + 0.31, s, 'E').add(S.closet, { k: S.closetK || S.wood, s: [1.18, 1, 1] }).block(0.53, 0.29, 2.1);
  bed(kit, g(17.77, 5.72));
  bed(kit, g(15.0, 5.72));
  desk(kit, g(16.4, 6.46, 'N'), { hutch: false });
  dresser(kit, g(17.75, 4.05));
  g(16.4, 5.2).add('rug', { s: [1.4, 0.013, 1.2], k: '#54718a' });
  g(17.2, 3.7 + T + 0.005).add('poster', { y: 1.4, s: [0.42, 0.58, 1], cell: poster(12), k: '#1b1b1e' });

  // lights, and blinds at the windows
  for (const [t, s] of [[5.4, 1.5], [8.4, 1.1], [9.4, 3.6], [9.4, 5.6], [11.45, 1.4], [12.9, 3.15], [13.3, 1.5], [16.3, 1.8], [14, 5.2], [16.8, 5.2]]) g(t, s).add('lightTroffer', { y: CT });
  for (const q of b.segs)
    for (const o of q.open) {
      if (o.type !== 'win' || o.y0 > y + 2 || o.y0 < y) continue;
      const x = q.a[0] + q.d[0] * o.u - q.n[0] * 0.33,
        z = q.a[1] + q.d[1] * o.u - q.n[1] * 0.33,
        c = at(0, 0),
        t = (x - c[0]) * d[0] + (z - c[1]) * d[1],
        s = (x - c[0]) * n[0] + (z - c[1]) * n[1];
      if (t < WEST || t > EAST + 0.3 || s < 0.1 || s > SOUTH + 0.3) continue;
      const h = o.y1 - o.y0;
      kit.frame(x, o.y0, z, Math.atan2(-q.n[0], -q.n[1])).add('blind', { y: h + 0.1, s: [o.w + 0.12, h * 0.22 + 0.1, 1], k: '#efeade' });
    }
}
