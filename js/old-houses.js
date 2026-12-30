// The small student houses on Spink, Stibbs and University Streets, taken down in May 2026, and Kate House, which still stands.
// Outlines and heights come from the map data and the laser survey; rooms, doors, windows, porches and additions from the college's
// floor plans (house-plans.js); colours, roofs and dormers from aerial photos of March 2026.
import { Buf, col, segDist, shade } from './geo.js';
import { HOUSE_PLANS, SRC, SRC_GUESS, mapper } from './house-plans.js';
import { STYLE, TONE } from './interior-kit.js';
import { CELL } from './interior-textures.js';
import { PLANS, addPlan } from './library-plans.js';
import { pads } from './props.js';
import { applied, at, chimney, dormer, frame, openings, plate, rect, roof, solidPieces } from './exterior.js';

const GONE = 'Taken down in May 2026 for the college greenway; here it still stands.',
  WHITE = '#efece2',
  BRICK = '#8d5142',
  CONC = col('#b3aea2');

// body: [x0, z0, x1, z1]; e, r: eaves and ridge above the ground; ridge: along x or z; fl: height of the ground floor
// porch: from, to (shares of the front), depth, roof, posts, rail, step (share of the front where the steps are)
// wings: e, h: eaves and rise of the lean-to roofs over the wings of the plan; t, r: a gable instead
const HOUSES = {
  h382: {
    key: 'schlabach', name: 'Schlabach House', at: '936 Spink Street', year: 1920, face: 'E',
    note: 'White, two storeys, with a brick porch and a fireplace. The college bought it in 1998.',
    body: [140.8, 224.2, 149.3, 231.5], e: 6.2, r: 9.4, ridge: 'x', fl: 0.75,
    wall: '#eeebe0', roof: '#3a3c3f', shut: '#57544e', attic: 1,
    porch: { u0: 0.07, u1: 0.93, d: 2.3, roof: 'gable', post: 'brick', rail: 'brick', step: 0.5 },
    wings: { rear: { e: 3.35, h: 0.6 } },
    dormers: [[1, 0.42, 3, { flat: 1, h: 0.8, at: 0.66 }]],
    stack: [[0.27, 3.95, 0.9, 0.5, BRICK]],
    look: { wall: '#ebe3cf', seats: ['#5d6f7c', '#8a4b3a'] },
  },
  h378: {
    key: 'rickett', name: 'Rickett House', at: '942 Spink Street', face: 'E',
    note: 'A square two-storey house with a hipped roof and a porch across the front.',
    body: [141.1, 209.7, 149.6, 218.2], e: 6.2, r: 9.7, hip: 1, ridge: 'x', fl: 0.85,
    wall: '#c3c1b0', roof: '#6f706e',
    porch: { u0: 0.035, u1: 0.965, d: 2.4, roof: 'hip', post: 'brick', rail: 'pale', step: 0.636 },
    wings: { rear: { e: 3.4, h: 0.4 } },
    dormers: [['front', 0, 1.9, { hip: 1, h: 1.05, g: 0.6, win: [1.3, 0.75, 2, '#2c2825'] }]],
    stack: [[0.45, -1.2, 0.6, 0.6, BRICK]],
    look: { wall: '#e6e4d6', seats: ['#4d5a48', '#a98a5c'] },
  },
  h381: {
    key: 'morris', name: 'Morris House', at: '930 Spink Street', face: 'E',
    note: 'The one single-storey house in the row, on a brick base.',
    body: [139.5, 236, 148.7, 246.1], e: 3.4, r: 5.5, hip: 1, ridge: 'z', fl: 0.75, base: BRICK,
    wall: '#dedbca', roof: '#8b8b85', shut: '#51665f', doorK: '#e9e7df',
    porch: { u0: 0.347, u1: 0.653, d: 1.5, roof: null, post: null, rail: 'iron', step: 0.497 },
    look: { wall: '#efe9da', seats: ['#7a5a48', '#5a6b78'] },
  },
  h387: {
    key: 'mcdavitt', name: 'McDavitt House', at: '924 Spink Street', face: 'E',
    note: 'Brown shingles above, grey boards below, a fireplace, and half of the porch closed in as a study.',
    body: [141.9, 254.3, 149.7, 261.8], e: 5.7, r: 8.9, ridge: 'x', fl: 0.8, h: 2.6, ct: 2.25,
    wall: '#8c8a80', over: '#9b7a5f', roof: '#605b54', attic: 2,
    porch: { u0: 0.506, u1: 0.94, d: 2.35, roof: 'shed', post: 'white', rail: 'pale', step: 0.745 },
    wings: { rear: { e: 3.1, h: 0.9 }, study: { e: 3.39, h: 0.72 } },
    look: { wall: '#e2dbc4', seats: ['#6b4a3a', '#6f7d5a'], trim: TONE.cherry },
  },
  h354: {
    key: 'howell', name: 'Howell House', at: '958 Spink Street', face: 'E',
    note: 'A square two-storey house with a low dormer and brick posts on the porch.',
    body: [143.2, 174.3, 152, 183.1], e: 6, r: 8.9, hip: 1, ridge: 'x', fl: 0.85,
    wall: '#b5b2a0', roof: '#77746b',
    porch: { u0: 0.04, u1: 0.96, d: 2.4, roof: 'hip', post: 'brick', rail: 'brick', step: 0.636 },
    dormers: [['front', 0, 2.4, { hip: 1, h: 0.62, g: 0.65, win: [1.9, 0.36, 3, '#2c2825'] }]],
    stack: [[0.4, 0, 0.6, 0.6, BRICK]],
    look: { wall: '#e9e1cb', seats: ['#8a4b3a', '#4a5a6a'] },
  },
  h353: {
    key: 'frye', name: 'Frye House', at: '966 Spink Street', face: 'E',
    note: 'White boards under a blue-grey roof, with dormers on three sides.',
    body: [142.2, 156.6, 150.8, 165.2], e: 6.2, r: 9.7, hip: 1, ridge: 'x', fl: 0.9,
    wall: '#eceade', roof: '#5d6c72',
    porch: { u0: 0.01, u1: 0.99, d: 2.4, roof: 'hip', post: 'white', rail: 'white', step: 0.636 },
    dormers: [
      ['front', 0, 2.2, { hip: 1, h: 0.75, g: 0.7, win: [1.7, 0.48, 3, '#2c2825'] }],
      [1, 0.5, 1.7, { h: 0.7, g: 0.7, at: 0.72 }],
      [-1, 0.5, 1.7, { h: 0.7, g: 0.7, at: 0.72 }],
    ],
    stack: [[0.32, 0, 0.6, 0.6, BRICK]],
    look: { wall: '#e4e8e4', seats: ['#51606a', '#a98a5c'] },
  },
  h352: {
    key: 'aultz', name: 'Aultz House', at: '575 East University Street', face: 'N',
    note: 'White, on the corner of University and Spink Streets.',
    body: [142.4, 132.9, 151.2, 141.9], e: 5.95, r: 9.4, hip: 1, ridge: 'z', fl: 0.85,
    wall: '#efeee8', roof: '#5a5650',
    porch: { u0: 0.13, u1: 0.87, d: 2.2, roof: 'hip', post: 'white', rail: null, step: 0.44 },
    dormers: [['front', 0, 2.9, { h: 0.35, g: 1.15, win: [0.7, 0.75, 1, '#2c2825'] }], ['left', 0, 2.9, { h: 0.35, g: 1.15, win: [0.7, 0.75, 1, '#2c2825'] }]],
    stack: [[0.6, 0, 0.6, 0.6, BRICK]],
    look: { wall: '#efe8d8', seats: ['#5d4d3c', '#93a845'] },
  },
  h351: {
    key: 'hider', name: 'Hider House', at: '567 East University Street', face: 'N',
    note: 'Pale yellow, with a porch across the front.',
    gone: 'Closed as housing in 2026, when the college cleared this block for its greenway; here it still stands.',
    body: [131.2, 133, 139.6, 142], e: 5.95, r: 9.7, ridge: 'z', fl: 0.85,
    wall: '#e3ddb8', roof: '#675a4e', shut: '#33363a', attic: 3,
    porch: { u0: 0.056, u1: 0.944, d: 2.2, roof: 'hip', post: 'white', rail: 'white', step: 0.58 },
    wings: { rear: { e: 3.2, h: 0.5 } },
    dormers: [['right', 0.45, 2.6, { flat: 1, h: 0.75, at: 0.7 }]],
    look: { wall: '#ece6cc', seats: ['#3d5a80', '#8a7a68'] },
  },
  h391: {
    key: 'weber', name: 'Weber House', at: '574 Stibbs Street', face: 'S',
    note: 'A white farmhouse on the corner of Stibbs and Spink Streets, with a bay window on the Spink side.',
    body: [137.6, 284.8, 143.4, 299.5], e: 5.7, r: 8.2, ridge: 'z', fl: 0.8, h: 2.6, ct: 2.25,
    wall: '#edebe1', roof: '#6d6d69',
    porch: { u0: 0.075, u1: 1.79, d: 2.1, roof: 'hip', post: 'white', rail: 'white', step: 1.22 },
    recess: [228, 492, 354, 567], // the porch goes on round the corner, with a closed porch above
    wings: { mid: { e: 5.7, r: 8.2, t: 'gable' }, rear: { e: 3.2, h: 1.4, from: 'W' } },
    bay: 411,
    stack: [[0.12, 0, 0.5, 0.5, '#8a8378'], [0.62, 0, 0.5, 0.5, '#8a8378']],
    look: { wall: '#ebe6da', seats: ['#7e2a36', '#7a7f74'] },
  },
  h392: {
    key: 'avery', name: 'Avery House', at: '558 Stibbs Street', face: 'S',
    note: 'A gable to the street, dark shutters and a tan roof.',
    body: [107.2, 293.6, 115, 303.7], e: 5.9, r: 9.1, ridge: 'z', fl: 0.8,
    wall: '#cfc8b5', roof: '#94795a', shut: '#4a4642', attic: 1,
    porch: { u0: 0.074, u1: 0.933, d: 2, roof: 'hip', post: 'white', rail: 'pale', step: 0.507 },
    stack: [[0.35, 0.3, 0.55, 0.55, BRICK]],
    look: { wall: '#e8e0cf', seats: ['#4d7063', '#b0683a'] },
  },
  h61: {
    key: 'kate', name: 'Kate House', at: '1440 Beall Avenue', face: 'E',
    note: 'Cream boards, a brown roof and a porch across the front, next to Bornhuetter Hall.',
    gone: 'This one still stands.',
    body: [-56, -428.7, -48.4, -418.6], e: 6, r: 9, ridge: 'z', fl: 0.7,
    wall: '#e6e0ca', roof: '#75624f',
    porch: { u0: 0, u1: 1, d: 2.45, roof: 'shed', post: 'white', rail: null, step: 0.505 },
    wings: { rear: { e: 3.2, h: 0.5 } },
    stack: [[0.95, 0.2, 0.6, 0.6, BRICK]],
    look: { wall: '#e9e2cd', seats: ['#6d3a3a', '#5d6f7c'] },
  },
};

const OUT = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] },
  LEFT = { E: 'S', S: 'W', W: 'N', N: 'E' }, // which way is left when you stand in front of a side
  RIGHT = { E: 'N', S: 'E', W: 'S', N: 'W' },
  BACK = { E: 'W', W: 'E', N: 'S', S: 'N' };
// One side of a rectangle as a wall plane, u running from left to right for someone outside
const side = ([x0, z0, x1, z1], k) =>
  ({
    E: { a: [x1, z1], d: [0, -1], n: OUT.E, L: z1 - z0 },
    W: { a: [x0, z0], d: [0, 1], n: OUT.W, L: z1 - z0 },
    S: { a: [x0, z1], d: [1, 0], n: OUT.S, L: x1 - x0 },
    N: { a: [x1, z0], d: [-1, 0], n: OUT.N, L: x1 - x0 },
  })[k];
const ring = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const porchBox = (H) => {
  const s = side(H.body, H.face),
    q = H.porch,
    [a, c] = [at(s, s.L * q.u0, 0, 0), at(s, s.L * q.u1, 0, q.d)];
  return [Math.min(a[0], c[0]), Math.min(a[2], c[2]), Math.max(a[0], c[0]), Math.max(a[2], c[2])];
};

const KIND = { Kitchen: ['K', 'vct'], 'Living room': ['L'], Lounge: ['L'], 'Dining room': ['D'], Study: ['Q'], Bathroom: ['b', 'tile'], Entry: ['o'], Garage: ['Z'] },
  BEDS = { 1: ['s', 'Single room'], 2: ['d', 'Double room'], 3: ['t', 'Triple room'] },
  TINT = ['#dfe3dc', '#e8d9c0', '#d9e0e4', '#e9dfd0', '#e3dccb'];

// The outside walls of rectangles that touch: [x0, z0, x1, z1, y0 or null, y1, part]. Above a lower neighbour a wall starts at its eaves.
function outline(parts) {
  const out = [];
  parts.forEach((P, i) => {
    for (const k of 'EWNS') {
      const s = side(P.box, k),
        pt = (u, o = 0) => at(s, u, 0, o),
        long = s.d[0] ? 0 : 1,
        next = parts.filter((Q) => Q !== P),
        cuts = [0, s.L, ...next.flatMap((Q) => [Q.box[long], Q.box[long + 2]].map((v) => (v - s.a[long]) * s.d[long]))].filter((u) => u >= 0 && u <= s.L).sort((p, q) => p - q);
      const runs = [];
      for (let j = 0; j < cuts.length - 1; j++) {
        const [a, c] = [cuts[j], cuts[j + 1]];
        if (c - a < 0.01) continue;
        const m = pt((a + c) / 2, 0.1),
          Q = next.find(({ box: b }) => m[0] > b[0] && m[0] < b[2] && m[2] > b[1] && m[2] < b[3]),
          y0 = !Q ? null : P.e > Q.e + 0.3 ? Q.e : 0,
          last = runs.at(-1);
        if (last && last.y0 === y0) last.c = c;
        else runs.push({ a, c, y0 });
      }
      for (const { a, c, y0 } of runs) {
        if (y0 === 0 || c - a < 0.05) continue;
        // walls run so that [d1, -d0] points outwards
        const [p, q] = [pt(a), pt(c)];
        out.push([...(s.d[1] * s.n[0] - s.d[0] * s.n[1] > 0 ? [p[0], p[2], q[0], q[2]] : [q[0], q[2], p[0], p[2]]), y0, P.e, i]);
      }
    }
  });
  return out;
}

// Replaces the outlines of these houses in the campus data, before anything is built from it, and makes them buildings you can enter.
export function oldHouses(D) {
  const out = [];
  for (const b of D.b) {
    const H = HOUSES[b.k];
    if (!H) continue;
    const g = b.g,
      K = HOUSE_PLANS[H.key],
      map = mapper(H.face, H.body),
      M0 = map(K.floors[0].at),
      part = (p, e, r, t, ridge) => {
        const [x0, z0, x1, z1] = p,
          x = (x0 + x1) / 2,
          z = (z0 + z1) / 2;
        return { p: ring(p), box: p, e: g + e, r: g + r, t, ax: ridge === 'x' ? [x0, z, x1, z, (z1 - z0) / 2] : [x, z0, x, z1, (x1 - x0) / 2] };
      },
      index = { body: 0 };
    b.parts = [part(H.body, H.e, H.r, H.hip ? 'hip' : 'gable', H.ridge)];
    for (const k in K.wings) {
      const w = H.wings[k];
      index[k] = b.parts.length;
      b.parts.push({ ...part(M0.rect(K.wings[k]), w.e, w.r || w.e, w.t || 'lean', 'x'), wing: w });
    }
    b.w = outline(b.parts);
    b.n = H.name;
    b.old = H;

    // the rooms, in the format of library-plans.js
    const h = H.h || 2.65,
      levels = {},
      flights = [];
    K.floors.forEach((f, k) => {
      const m = map(f.at),
        rooms = f.rooms.map(([num, kind, q, doors, o = {}], i) => {
          const [type, floor] = BEDS[kind] ? [BEDS[kind][0], 'greycarpet'] : KIND[kind] || ['Z'],
            opt = { kind: type, floor, wall: BEDS[kind] ? TINT[(i + H.key.length + k) % TINT.length] : undefined };
          if (BEDS[kind]) opt.beds = +kind;
          if (!kind || o.shut) opt.staff = 1;
          if (o.open) opt.open = m.side(o.open);
          if (o.fire) {
            const [s, u] = o.fire,
              p = s === 'L' ? m.p(f.at[0], u) : m.p(f.at[2], u);
            opt.fire = [m.side(s), ...p];
          }
          return [num, BEDS[kind]?.[1] || kind, m.rect(q), m.doors(doors), opt];
        });
      if (!k)
        for (const w in K.wings) {
          const [x0, z0, x1, z1] = b.parts[index[w]].box;
          if (!rooms.some(([, , q]) => q[0] < x1 - 0.3 && q[2] > x0 + 0.3 && q[1] < z1 - 0.3 && q[3] > z0 + 0.3)) rooms.push(['', '', [x0, z0, x1, z1], '', { staff: 1 }]);
        }
      levels[k] = { ct: H.ct || 2.35, rooms };
      if (k) levels[k].area = (f.area || ['body']).map((w) => b.parts[index[w]].box);
      if (f.flight) flights.push({ k, at: m.rect(f.flight[0]), up: m.side(f.flight[1]) });
    });
    PLANS[H.key] = { low: 0, src: K.guess ? SRC_GUESS : SRC, shafts: [], flights, levels };
    STYLE[H.key] = {
      floor: 'plank', hall: 'plank', lounge: 'plank', ceil: 'plaster', lamp: 'lightDisc', trim: TONE.cream, table: TONE.honey, base: '#e4ddcd',
      ...H.look,
      seats: H.look.seats.map((c) => [c, CELL.weave]),
    };
    const s = side(H.body, H.face),
      F0 = K.floors[0].at,
      mid = K.doorOn && side(b.parts[index[K.doorOn]].box, H.face),
      fd = M0.p(K.door, F0[3]),
      front = mid ? (H.face === 'S' ? [fd[0], mid.a[1]] : [mid.a[0], fd[1]]) : fd,
      B = {
        key: H.key, name: H.name, data: b, old: H, plan: null, enter: true, n: K.floors.length, h, f0: g + H.fl, low: 0,
        rooms: [], stairs: [], wings: [], zones: [], winAt: [], solos: [], cells: [], flights: [], doors: [], ramps: [], solids: [], signs: [],
        doorAt: [{ p: front, n: s.n, w: 0.95, main: 1 }],
        go: 'Go to the porch',
        sub: H.gone ? (H.key === 'kate' ? H.at : 'Closed in 2026') : 'Taken down in May 2026',
        spec: { house: 1, own: 1, bays: {}, sides: {}, approx: K.guess, year: H.year, doorColor: H.doorK || '#4b3a30', note: `${H.at}. ${H.note} ${H.gone || GONE}` },
      };
    if (K.back) {
      const [k, u, w] = K.back,
        P = b.parts[index[w || 'body']].box,
        c = M0.p(u, 0),
        q = side(P, M0.side(k));
      B.back = { p: q.n[0] ? [q.a[0], c[1]] : [c[0], q.a[1]], n: q.n };
      B.doorAt.push({ ...B.back, w: 0.95 });
    }
    addPlan(B);
    openings(B);
    // windows, where the drawings have them
    for (const [k, sd, pos, w, n = 1, wing = 'body'] of K.windows) {
      const m = k ? map([F0[0], F0[1], F0[2], F0[3]]) : M0,
        n0 = OUT[m.side(sd)],
        c = sd === 'T' || sd === 'B' ? m.p(pos, 0) : m.p(0, pos),
        small = w <= 0.6,
        y0 = B.f0 + k * h + (small ? 1.15 : 0.78),
        y1 = B.f0 + k * h + Math.min(2.1, (H.ct || 2.35) - 0.2);
      for (const q of B.segs) {
        if (q.own !== index[wing] || q.n[0] * n0[0] + q.n[1] * n0[1] < 0.9 || (q.y0 != null && q.y0 > y0 - 0.1) || q.y1 < y1 + 0.1) continue;
        const u = q.d[0] ? (c[0] - q.a[0]) * q.d[0] : (c[1] - q.a[1]) * q.d[1];
        if (u < w / 2 + 0.1 || u > q.L - w / 2 - 0.1 || q.open.some((o) => Math.abs(o.u - u) < (o.w + w) / 2 + 0.1 && o.y0 < y1 && o.y1 > y0)) continue;
        q.open.push({ u, w, y0, y1, floor: k, type: 'win', n, front: sd === 'B' });
        break;
      }
    }
    for (const q of B.segs) q.open.sort((x, z) => x.u - z.u);

    const u = s.L * H.porch.step;
    // the front walk ends at the first pavement or kerb
    const met = (v) => {
      const [x, , z] = at(s, u, 0, H.porch.d + v);
      return D.ways.some((w) => w.p.some((p, i) => i && segDist(x, z, ...w.p[i - 1], ...p) < w.w / 2 + (/foot|path/.test(w.h) ? 0 : 0.15)));
    };
    b.walk = 2;
    while (b.walk < 16 && !met(b.walk)) b.walk += 0.2;
    B.porch = porchBox(H);
    if (H.recess) B.recess = M0.rect(H.recess);
    pads.push([[-0.62, 0.8], [0.62, 0.8], [0.62, b.walk], [-0.62, b.walk]].map(([a, v]) => at(s, u + a, 0, H.porch.d + v)).map((p) => [p[0], p[2]]), ring(B.porch));
    if (B.recess) pads.push(ring(B.recess));
    const go = at(s, u, 0, H.porch.d + Math.min(6.5, Math.max(4, b.walk - 0.5))),
      X = [...b.parts.flatMap((p) => p.p.map((q) => q[0])), B.porch[0], B.porch[2]],
      Z = [...b.parts.flatMap((p) => p.p.map((q) => q[1])), B.porch[1], B.porch[3]];
    B.front = [go[0], go[2], Math.atan2(s.n[0], s.n[1])];
    B.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
    B.sign = [-1, 1].map((k) => at(s, u + 2.1 * k, 0, H.porch.d + 2.9)).map((p) => [p[0], p[2]]);
    out.push(B);
  }
  return out;
}
// No hillside in the living rooms
export const level = (list, ground) => {
  for (const b of list)
    for (const { box: [x0, z0, x1, z1] } of b.data.parts)
      ground.reshape(x0 - 1.5, z0 - 1.5, x1 + 1.5, z1 + 1.5, (x, z, h) => (x > x0 && x < x1 && z > z0 && z < z1 ? Math.min(h, b.f0 - 0.5) : x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5 ? Math.min(h, b.f0 - 0.15) : h));
};

export function buildOld(list, groundAt) {
  const M = { wall: new Buf(), roof: new Buf(), glass: new Buf(), paint: new Buf(), brick: new Buf() },
    white = col(WHITE);
  // sloping roof over a rectangle against a wall: hi is the side with the wall
  const lean = (p, hi, y0, y1, K, RF, hip = 0, ov = 0.25) => {
    const s = side(p, BACK[hi]), // the low edge
      w = Math.abs((hi === 'E' || hi === 'W' ? p[2] - p[0] : p[3] - p[1])),
      k = (y1 - y0) / w,
      ends = hip ? ov : 0.15,
      A = (u, y, o) => at(s, u, y, o),
      N = [s.n[0] * k, 1, s.n[1] * k],
      cut = hip ? Math.min(w, s.L / 3) : 0;
    M.roof.quad(A(-ends, y0 - k * ov, ov), A(s.L + ends, y0 - k * ov, ov), A(s.L - cut + (hip ? 0 : ends), y1, -w), A(cut - (hip ? 0 : ends), y1, -w), N, [0, 0, s.L / 3, 0, s.L / 3, w / 3, 0, w / 3], RF);
    for (const [u, q] of [[0, 1], [s.L, -1]]) {
      const d = [-s.d[0] * q, 0, -s.d[1] * q];
      if (hip) M.roof.tri(A(u - q * ov, y0 - k * ov, ov), A(u - q * ov, y0 - k * ov, -w), A(u + q * cut, y1, -w), [d[0] * 0.6, 1, d[2] * 0.6], [0, 0, w / 3, 0, 0, w / 3], RF);
      else M.wall.tri(A(u, y0 - 0.02, 0), A(u, y0 - 0.02, -w), A(u, y1, -w), d, [0, 0, w / 1.2, 0, w / 1.2, (y1 - y0) / 1.2], K);
    }
    plate(M.paint, s, -ends, s.L + ends, y0 - k * ov - 0.17, y0 - k * ov + 0.01, ov, white, 'lrtb', ov - 0.04);
    if (hip) for (const h of [LEFT, RIGHT]) {
      const e = side(p, h[BACK[hi]]);
      plate(M.paint, e, 0, e.L, y0 - k * ov - 0.17, y0 - k * ov + 0.01, ov, white, 'tb', ov - 0.04);
    }
  };
  const win = (s, u, y, w, h, H, n = 1, shut = 1) => {
    applied({ trim: M.paint, dark: M.paint, glass: M.glass }, s, u, y, w, h, white, { n, sur: 0.09, f: '#dedbd1' });
    if (H.shut && shut) for (const q of [-1, 1]) plate(M.paint, s, u + q * (w / 2 + 0.29) - 0.18, u + q * (w / 2 + 0.29) + 0.18, y - 0.05, y + h + 0.05, 0.05, col(H.shut), 'lrtb');
  };
  for (const b of list) {
    const D = b.data,
      H = D.old,
      g = D.g,
      K = col(H.wall),
      K2 = col(H.over || H.wall),
      RF = col(H.roof),
      fl = b.f0,
      F = side(H.body, H.face),
      [P0] = D.parts,
      base = col(H.base || '#8d8a82'),
      split = H.over ? fl + b.h : 1e9;
    for (const s of b.segs) {
      const lo = s.y0 ?? g - 3;
      solidPieces(b, s, lo, s.y1, (u0, u1, y0, y1) => {
        if (y0 < split) rect(M.wall, s, u0, u1, y0, Math.min(y1, split), 0, K, 1.2);
        if (y1 > split) rect(M.wall, s, u0, u1, Math.max(y0, split), y1, 0, K2, 1.2);
      });
      // on a foundation, with boards up the corners
      if (s.y0 == null) rect(H.base ? M.brick : M.paint, s, -0.02, s.L + 0.02, lo, fl - 0.12, 0.03, base, 1.4);
      if (s.L > 0.6) for (const u of [0, s.L]) plate(M.paint, s, u - 0.02 - (u ? 0.1 : 0), u + 0.02 + (u ? 0 : 0.1), Math.max(lo, fl - 0.12), s.y1, 0.035, white, 'lr');
      for (const o of s.open) {
        if (o.type === 'win') win(s, o.u, o.y0, o.w, o.y1 - o.y0, H, o.n, o.front && o.w < 1.6 && (o.floor || b.n === 1));
        else {
          plate(M.paint, s, o.u - o.w / 2 - 0.12, o.u - o.w / 2, o.y0 - 0.02, o.y1 + 0.12, 0.05, white, 'lrt');
          plate(M.paint, s, o.u + o.w / 2, o.u + o.w / 2 + 0.12, o.y0 - 0.02, o.y1 + 0.12, 0.05, white, 'lrt');
          plate(M.paint, s, o.u - o.w / 2, o.u + o.w / 2, o.y1, o.y1 + 0.12, 0.05, white, 'tb');
        }
      }
    }
    // roofs
    const S = { cope: 0, ov: 0.42, gutter: '#dcd9cf', attic: [] },
      C = { b: { data: D }, S, D, M: { roof: M.roof, brick: M.wall, trim: M.paint, dark: M.paint, glass: M.glass }, BR: K2, TR: white, RF, wallB: M.wall, g };
    D.parts.forEach((P, i) => {
      if (P.t !== 'lean') return roof(C, P, i);
      const [x0, z0, x1, z1] = P.box,
        [a, c, d, f] = H.body,
        hi = P.wing.from || (x1 <= a + 0.1 ? 'E' : x0 >= d - 0.1 ? 'W' : z1 <= c + 0.1 ? 'S' : 'N');
      lean(P.box, hi, P.e, P.e + P.wing.h, K, RF);
    });
    // attic windows in a gable towards the street
    if (H.attic) {
      const y = g + H.e + 0.75;
      if (H.attic === 2) applied({ trim: M.paint, dark: M.paint, glass: M.glass }, F, F.L / 2, y + 0.5, 0.9, 0.55, white, { vent: 1, sur: 0.07 });
      else if (H.attic === 3) for (const q of [-0.62, 0, 0.62]) win(F, F.L / 2 + q, y, 0.42, q ? 0.62 : 0.85, H, 1, 0);
      else win(F, F.L / 2, y, 0.75, 0.85, H, 1, H.shut ? 1 : 0);
    }
    const Fr = frame(P0);
    for (const [where, f, w, o] of H.dormers || []) {
      // on the front or a named side of a hipped roof the dormer needs a ridge that runs along that side
      const k = { front: H.face, left: LEFT[H.face], right: RIGHT[H.face] }[where];
      let P = P0,
        s = where,
        t = f || 0.5;
      if (k) {
        const n = OUT[k],
          [x0, z0, x1, z1] = H.body;
        if (Math.abs(Fr.n[0] * n[0] + Fr.n[1] * n[1]) < 0.5) P = { ...P0, ax: n[0] ? [(x0 + x1) / 2, z0, (x0 + x1) / 2, z1, (x1 - x0) / 2] : [x0, (z0 + z1) / 2, x1, (z0 + z1) / 2, (z1 - z0) / 2] };
        const G = frame(P);
        s = G.n[0] * n[0] + G.n[1] * n[1] > 0 ? 1 : -1;
      }
      dormer({ ...C, TR: white }, P, s, t, w, { wall: H.wall, board: WHITE, ...o });
    }
    for (const [f, q, w, d, k] of H.stack || []) chimney({ ...C, M: { brick: M.brick, trim: M.paint }, BR: col(k), TR: CONC }, [0, f, q, w, d, 0.75]);
    if (H.bay) {
      // three-sided bay window with a small roof
      const z = b.segs.flatMap((s) => s.open.map((o) => [o, s])).find(([o]) => o.w === 1.5),
        [ox, , oz] = at(z[1], z[0].u, 0, 0);
      M.roof.prism(ox - 0.35, oz, 1.6, fl + 2.45, fl + 2.95, 6, RF, { a0: 0, r1: 0.5 });
    }
    porch(M, b, H, F, { K, RF, white, lean, win, to: D.walk }, groundAt);
  }
  return M;
}

function porch(M, b, H, F, { K, RF, white, lean, win, to }, groundAt) {
  const g = b.data.g,
    fl = b.f0;
  const q = H.porch,
    box = porchBox(H),
    p = side(box, H.face), // the outer edge, u from its left end
    L = p.L,
    brick = col(BRICK),
    top = fl + 2.35,
    us = F.L * (q.step - q.u0), // the steps, along the outer edge
    hw = 0.65,
    iron = col('#3b3d3f');
  const bar = (u0, u1, o0, o1, y0, y1, k, B = M.paint, t = 1.4) => {
    const m = at(p, (u0 + u1) / 2, 0, -(o0 + o1) / 2);
    B.box(m[0], m[2], p.d, Math.abs(u1 - u0) / 2, Math.abs(o1 - o0) / 2, y0, y1, k, t);
  };
  // base and floor
  if (q.post === 'brick' || H.base) bar(0, L, 0, q.d, g - 2, fl - 0.14, brick, M.brick);
  else bar(0.05, L - 0.05, 0.05, q.d, g - 2, fl - 0.14, col('#99958a'));
  bar(-0.06, L + 0.06, -0.06, q.d, fl - 0.14, fl, q.post === 'brick' ? CONC : col('#a5a299'));
  // posts
  const n = q.post ? Math.max(2, Math.round(L / 3) + 1) : 0,
    posts = [];
  for (let i = 0; i < n; i++) {
    let u = 0.24 + ((L - 0.48) * i) / (n - 1);
    if (i && i < n - 1 && Math.abs(u - us) < hw + 0.25) u = us + Math.sign(u - us || 1) * (hw + 0.28);
    posts.push(u);
  }
  if (q.post) for (const s of [1, -1]) if (!posts.some((u) => Math.abs(u - us - s * (hw + 0.28)) < 0.6) && q.post === 'brick') posts.push(us + s * (hw + 0.28));
  for (const u of posts)
    if (q.post === 'brick') {
      const mid = u > 0.4 && u < L - 0.4;
      bar(u - 0.24, u + 0.24, 0, 0.48, fl, mid ? fl + 0.95 : fl + 1.15, brick, M.brick);
      bar(u - 0.28, u + 0.28, -0.04, 0.52, mid ? fl + 0.95 : fl + 1.15, mid ? fl + 1.03 : fl + 1.23, CONC);
      if (!mid || L > 7) bar(u - 0.13, u + 0.13, 0.11, 0.37, fl + 1.03, top, white);
    } else bar(u - 0.08, u + 0.08, 0.06, 0.22, fl, top, white);
  // rails along the front and both ends, open at the steps
  const rail = (s, a, c) => {
    if (c - a < 0.3) return;
    const w = (u0, u1, y0, y1, k, B = M.paint, t = 0.09) => {
      const m = at(s, (u0 + u1) / 2, 0, -0.14);
      B.box(m[0], m[2], s.d, (u1 - u0) / 2, t / 2, y0, y1, k, 1.4);
    };
    if (q.rail === 'brick') {
      w(a, c, fl, fl + 0.72, brick, M.brick, 0.2);
      w(a, c, fl + 0.72, fl + 0.8, CONC, M.paint, 0.28);
    } else if (q.rail === 'pale') w(a, c, fl, fl + 0.85, white);
    else if (q.rail) {
      const k = q.rail === 'iron' ? iron : white,
        t = q.rail === 'iron' ? 0.02 : 0.035;
      w(a, c, fl + 0.82, fl + 0.88, k, M.paint, 0.06);
      w(a, c, fl + 0.1, fl + 0.14, k, M.paint, 0.05);
      const m = Math.ceil((c - a) / 0.15);
      for (let i = 0; i <= m; i++) w(a + ((c - a) * i) / m - t / 2, a + ((c - a) * i) / m + t / 2, fl + 0.1, fl + 0.84, k, M.paint, t);
    }
  };
  rail(p, 0.1, us - hw);
  rail(p, us + hw, L - 0.1);
  for (const k of [LEFT[H.face], RIGHT[H.face]]) rail(side(box, k), 0.1, q.d - 0.1);
  // what you stand on and what stops you
  const foot0 = at(p, L / 2, 0, -q.d);
  b.ramps.push({ c: [foot0[0], foot0[2]], d: p.d, n: p.n, w: L / 2, land: q.d, run: 0, y0: fl, y1: fl });
  const wall = (s, a, c) => {
    if (c - a > 0.05) b.solids.push([...at(s, a, 0).filter((_, i) => i !== 1), ...at(s, c, 0).filter((_, i) => i !== 1), g - 2, q.rail ? fl + 0.85 : fl - 0.1]);
  };
  wall(p, 0, us - hw);
  wall(p, us + hw, L);
  for (const k of [LEFT[H.face], RIGHT[H.face]]) wall(side(box, k), 0, q.d);
  if (b.recess) {
    // the part of the porch round the corner
    const [x0, z0, x1, z1] = b.recess,
      m = [(x0 + x1) / 2, (z0 + z1) / 2],
      e = side(b.recess, RIGHT[H.face]);
    M.paint.box(m[0], m[1], [1, 0], (x1 - x0) / 2, (z1 - z0) / 2, g - 2, fl, col('#a5a299'), 1.4);
    b.ramps.push({ c: [m[0], z0], d: [1, 0], n: [0, 1], w: (x1 - x0) / 2, land: z1 - z0, run: 0, y0: fl, y1: fl });
    rail(e, 0.1, e.L);
    wall(e, 0, e.L);
    // a closed porch upstairs
    const y0 = fl + 2.45,
      y1 = fl + 4.75;
    for (const k of 'ES') {
      const s = side(b.recess, k);
      rect(M.wall, s, 0, s.L, y0, y1, 0, K, 1.2);
      const n = k === 'S' ? 4 : 2;
      for (let i = 0; i < n; i++) win(s, (s.L * (i + 0.5)) / n, y0 + 0.95, s.L / n - 0.25, 1.05, { ...H, shut: null });
    }
    M.paint.poly(ring(b.recess), y0, false, shade(white, 0.8));
    M.roof.poly(ring([x0, z0, x1 + 0.15, z1 + 0.15]), y1, true, RF, 3);
  }
  // roof
  if (q.roof) {
    bar(-0.02, L + 0.02, 0.02, 0.26, top, top + 0.24, white);
    for (const u of [0, L]) bar(u - 0.02 - (u ? 0.2 : 0), u + 0.02 + (u ? 0 : 0.2), 0.2, q.d, top, top + 0.24, white);
    M.paint.poly(ring(box), top + 0.2, false, shade(white, 0.8));
    const y = top + 0.24;
    if (q.roof === 'gable') {
      const rise = 1.05,
        ov = 0.3,
        k = rise / (L / 2),
        A = (u, h, o) => at(p, u, h, o);
      for (const s of [-1, 1])
        M.roof.quad(A(L / 2 + s * (L / 2 + ov), y - k * ov, ov), A(L / 2, y + rise, ov), A(L / 2, y + rise, -q.d), A(L / 2 + s * (L / 2 + ov), y - k * ov, -q.d), [p.d[0] * s * k, 1, p.d[1] * s * k], [0, 0, 0, L / 6, q.d / 3, L / 6, q.d / 3, 0], RF);
      M.wall.tri(A(0, y, 0), A(L, y, 0), A(L / 2, y + rise, 0), [p.n[0], 0, p.n[1]], [0, 0, L / 1.2, 0, L / 2.4, rise / 1.2], K);
      for (const s of [-1, 1]) M.paint.beam(A(L / 2 + s * (L / 2 + ov), y - k * ov - 0.07, ov), A(L / 2, y + rise - 0.07, ov), 0.07, white, 0.17);
    } else lean(box, BACK[H.face], y, y + 0.72, K, RF, q.roof === 'hip', 0.3);
  }
  // steps, then a walk to the pavement
  const foot = at(p, us, 0, 1.2),
    drop = fl - groundAt(foot[0], foot[2]),
    m = Math.max(1, Math.round(drop / 0.17));
  for (let i = 1; i < m; i++) bar(us - hw, us + hw, -0.29 * i, -0.29 * (i - 1), g - 2, fl - (drop * i) / m, CONC);
  const from = 0.29 * (m - 1) - 0.05;
  const foot1 = at(p, us, 0, -q.d);
  b.ramps.push({ c: [foot1[0], foot1[2]], d: p.d, n: p.n, w: hw, land: q.d - 0.05, run: Math.max(0.3, 0.29 * m), y0: fl, y1: fl - drop });
  // a landing and steps at the back door
  if (b.back) {
    const s = { a: b.back.p, d: [-b.back.n[1], b.back.n[0]], n: b.back.n },
      land = 1.1,
      e = at(s, 0, 0, land + 1.2),
      dy = fl - groundAt(e[0], e[2]),
      k = Math.max(1, Math.round(dy / 0.17)),
      step = (o0, o1, y) => {
        const c = at(s, 0, 0, (o0 + o1) / 2);
        M.paint.box(c[0], c[2], s.d, 0.7, (o1 - o0) / 2, g - 2, y, CONC, 1.4);
      };
    step(0, land, fl);
    for (let i = 1; i < k; i++) step(land + 0.29 * (i - 1), land + 0.29 * i, fl - (dy * i) / k);
    b.ramps.push({ c: s.a, d: s.d, n: s.n, w: 0.7, land, run: 0.29 * k, y0: fl, y1: fl - dy });
  }
  for (let o = from; o < to; o += 0.6) {
    const e = Math.min(to, o + 0.6),
      Q = (u, v) => {
        const c = at(p, u, 0, v);
        return [c[0], groundAt(c[0], c[2]) + 0.035, c[2]];
      };
    M.paint.quad(Q(us - 0.55, o), Q(us + 0.55, o), Q(us + 0.55, e), Q(us - 0.55, e), [0, 1, 0], null, CONC);
  }
}
