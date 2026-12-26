// The Underground (UG): the student bar and event space on the lower level beneath Kittredge Dining Hall.
// Known: where it is, the entrance in the east, the stage in two steps with a false shopfront behind it, square white columns,
// black joists, the bar with its pendant lamps opposite the tables, booths under a painted sign, pool, table tennis, free popcorn.
// Guessed: the size of the room, where each thing stands to the metre, the depth (3.5 m) and the open steps down to the door.
import { Buf, col } from './geo.js';

const F0 = 337.34, // floor of the dining hall
  H = 3.5, // from there down to the UG
  Y = F0 - H,
  CT = 3.05, // ceiling
  EAST = 83.3, // wall of the dining hall
  GY = 336.98, // ground beside it
  PIT = [EAST, -277.1, 85.45, -268.6], // open steps along the wall
  FOOT = -274.6; // of the steps, which climb to the south
export const DOOR = -275.8, // middle of the door
  ROOM = [59.6, -283.4, EAST, -264.4],
  DECK = [62.9, -278.4, 66.3, -271.2], // the stage
  RISER = [59.7, -278.4, 62.9, -271.2]; // the step behind it, for the drums

// For whoever plays there. Metres in the world; headings are atan2(dx, dz)
export const UG = {
  floor: Y,
  // the lower, larger step of the stage; w runs across it, d towards the audience, y is its top
  stage: { x: 64.6, z: -274.8, y: Y + 0.36, w: 7.2, d: 3.4, face: Math.PI / 2 },
  drums: { x: 61.75, z: -274.8, y: Y + 0.62, face: Math.PI / 2 }, // middle of the drum kit, on the upper step
  mics: [-276.7, -274.8, -272.9].map((z) => ({ x: 65.6, z })), // microphone stands
  table: { x: 73.2, z: -267.1, y: Y + 0.79, turn: Math.PI / 2 }, // pool: 2.54 x 1.27 m between the cushions
  crowd: { x: 69.8, z: -274.8 },
  box: ROOM,
};

export const UG_PLAN = {
  low: 0,
  shafts: [],
  levels: {
    0: {
      ct: CT,
      foot: [[ROOM[0] - 0.4, ROOM[1] - 0.4, EAST + 0.1, ROOM[3] + 0.4]], // in under the walls, so that no daylight shows
      decks: [
        [DECK, 0.36],
        [RISER, 0.62],
      ],
      rooms: [['', 'The Underground', ROOM, `E${DOOR}/1.06o N62.6x N64.6x`, { type: 'L' }]],
    },
  },
};

// The lower level is a small building of its own under the dining hall, like the café under Kauke
export function bar(b, addPlan) {
  const L = {
    key: 'underground', name: 'The Underground', data: b.data, spec: b.spec, enter: true, f0: Y, h: H, n: 1,
    rooms: [], stairs: [], wings: [], zones: [], solos: [], cells: [], segs: [], doorAt: [], doors: [], seats: (b.seats ||= []),
  };
  addPlan(L);
  L.dim = (y, time) => (y < Y + 1.5 && time === 'night' ? 0.45 : 1); // rooms are lit brighter at night, but not this one
  const [x0, z0, x1, z1] = PIT;
  L.way = { at: [EAST, DOOR], w: 1.1, h: 2.25 };
  L.pits = [[56.5, -294.1, 83.25, -261.1], [83.2, z0 - 0.1, x1 + 0.1, z1]];
  L.flat = { box: [83.5, z0 - 0.5, 86.5, z1 + 1.6], y: GY };
  L.walls = [
    [x1, z0, x1, z1, -1e3, 1e3],
    [x0, z0, x1, z0, -1e3, 1e3],
    // earth behind the walls of the room
    [ROOM[0] - 0.2, ROOM[1] - 0.2, EAST, ROOM[1] - 0.2, -1e3, Y + 3],
    [ROOM[0] - 0.2, ROOM[3] + 0.2, EAST, ROOM[3] + 0.2, -1e3, Y + 3],
    [ROOM[0] - 0.2, ROOM[1] - 0.2, ROOM[0] - 0.2, ROOM[3] + 0.2, -1e3, Y + 3],
  ];
  L.gate = [x0, z1, x1, z1];
  L.doors = [{ u: 0, w: 1.02, y0: Y, y1: Y + 2.16, floor: 0, type: 'door', low: 1, seg: { a: [EAST + 0.22, DOOR], d: [0, 1], n: [1, 0], L: 1 } }];
  L.well = {
    covers: (x, z, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m,
    heights: (x, z, out) => out.push(z < FOOT ? Y : Y + ((GY - Y) * (z - FOOT)) / (z1 - FOOT)),
  };
  L.go = {
    key: 'ug', name: 'The Underground (Kittredge)', go: 'Go to The Underground', at: [81.9, DOOR, Math.PI / 2], y: Y,
    venue: true, enter: false, rooms: [], data: { parts: [] }, box: [84.5, -272, 84.5, -272],
    note: 'The UG, the student bar and stage beneath Kittredge Dining Hall since the 1970s: live music, karaoke, pool, table tennis, free popcorn. On foot: down the steps at the east wall of Kittredge.',
    src: 'The two-step stage, the shopfront behind it, the columns, the black joists, the painted sign over the booths and the lamps over the bar follow photographs. The size of the room, where things stand and the steps outside are guessed.',
  };
  L.go.spec = { note: L.go.note };
  return L;
}

// Concrete from the path south of the building to the top of the steps
export const WALK = [[83.4, -268.7], [86.6, -268.7], [86.8, -264.6], [88.5, -257.4], [86.5, -257.4], [84.9, -263.6], [83.4, -264.6]];

// The steps, seen from outside: always there, unlike the room
export function steps({ b, M, TR, BR }) {
  const [x0, z0, x1, z1] = PIT,
    E = [1, 0],
    CONC = col('#b9b3a6'),
    TREAD = col('#c9c3b4'),
    INK = col('#1b1c1e');
  M.light ??= new Buf();
  const box = (m, ax, az, bx, bz, y0, y1, k, t = 1.6, skip = '') => M[m].box((ax + bx) / 2, (az + bz) / 2, E, (bx - ax) / 2, (bz - az) / 2, y0, y1, k, t, skip);
  box('floor', x0, z0, x1, FOOT + 0.1, Y - 0.2, Y, CONC, 1.6, 'b');
  // retaining walls with a coping; the wall of the building goes on down behind a skin of concrete
  box('trim', x1, z0 - 0.25, x1 + 0.25, z1, Y - 0.3, GY + 0.1, CONC, 1.4, 'b');
  box('trim', x0, z0 - 0.25, x1, z0, Y - 0.3, GY + 0.1, CONC, 1.4, 'b');
  box('trim', x1 - 0.04, z0 - 0.3, x1 + 0.3, z1 + 0.04, GY + 0.1, GY + 0.2, TR);
  box('trim', x0, z0 - 0.3, x1 - 0.04, z0 + 0.04, GY + 0.1, GY + 0.2, TR);
  const skin = (za, zb, ya, yb) => box('trim', x0, za, x0 + 0.12, zb, ya, yb, CONC, 1.4, 'b');
  skin(z0, DOOR - 0.55, Y - 0.2, GY + 0.1);
  skin(DOOR + 0.55, z1, Y - 0.2, GY + 0.1);
  skin(DOOR - 0.55, DOOR + 0.55, Y + 2.25, GY + 0.1);
  // door frame
  for (const s of [-1, 1]) box('dark', x0 - 0.02, DOOR + s * 0.55 - 0.05, x0 + 0.2, DOOR + s * 0.55 + 0.05, Y, Y + 2.26, INK);
  box('dark', x0 - 0.02, DOOR - 0.6, x0 + 0.2, DOOR + 0.6, Y + 2.18, Y + 2.28, INK);
  box('floor', x0 - 0.1, DOOR - 0.52, x0 + 0.13, DOOR + 0.52, Y - 0.04, Y + 0.006, INK);
  // steps
  const n = 18,
    run = (z1 - FOOT) / n,
    r = (GY - Y) / (n + 1);
  for (let i = 0; i < n; i++) {
    const y = Y + (i + 1) * r;
    box('trim', x0, FOOT + i * run, x1, i === n - 1 ? z1 : FOOT + (i + 1) * run + 0.03, Y - 0.1, y, TREAD, 1.6, 'b');
    box('dark', x0 + 0.14, FOOT + i * run - 0.004, x1 - 0.02, FOOT + i * run + 0.05, y - 0.01, y + 0.004, col('#5d5a54'));
  }
  // railings on the coping, handrails down both sides
  const rail = (ax, az, bx, bz, y) => {
    const l = Math.hypot(bx - ax, bz - az),
      k = Math.max(1, Math.round(l / 0.13));
    for (const h of [0.08, 0.98]) M.dark.beam([ax, y + h, az], [bx, y + h, bz], 0.045, INK);
    for (let i = 0; i <= k; i++) {
      const t = i / k,
        q = i % 9 && i < k ? 0.009 : 0.025;
      M.dark.box(ax + (bx - ax) * t, az + (bz - az) * t, E, q, q, y, y + 0.98, INK, 1, 'tb');
    }
  };
  rail(x1 + 0.12, z0 - 0.13, x1 + 0.12, z1 - 0.02, GY + 0.2);
  rail(x0 + 0.05, z0 - 0.13, x1 + 0.12, z0 - 0.13, GY + 0.2);
  for (const x of [x0 + 0.24, x1 - 0.12]) {
    M.dark.beam([x, Y + 0.95, FOOT - 0.25], [x, GY + 0.95, z1 - 0.05], 0.045, INK);
    for (const t of [0, 0.5, 1]) M.dark.box(x, FOOT - 0.2 + (z1 - FOOT + 0.1) * t, E, 0.02, 0.02, Y + (GY - Y) * t, Y + (GY - Y) * t + 0.93, INK, 1, 'tb');
  }
  // sign and lamp over the door
  box('dark', x0 + 0.12, DOOR - 0.95, x0 + 0.17, DOOR + 0.95, Y + 2.38, Y + 2.72, INK);
  b.signs.push(['THE  UNDERGROUND', x0 + 0.18, Y + 2.55, DOOR, 1.9, Math.PI / 2, '#45d0d6']);
  box('dark', x0 + 0.12, DOOR - 0.12, x0 + 0.34, DOOR + 0.12, Y + 2.8, Y + 2.86, INK);
  box('light', x0 + 0.14, DOOR - 0.1, x0 + 0.32, DOOR + 0.1, Y + 2.74, Y + 2.8, [1, 0.86, 0.62]);
  // the lamp post that is lit when the bar is open
  const [lx, lz] = [86.35, z1 + 0.35];
  M.dark.box(lx, lz, E, 0.12, 0.12, GY - 0.3, GY + 0.12, INK);
  M.dark.box(lx, lz, E, 0.04, 0.04, GY, GY + 2.5, INK);
  M.dark.box(lx, lz, E, 0.24, 0.1, GY + 2.5, GY + 2.55, INK);
  M.light.box(lx, lz, E, 0.22, 0.08, GY + 2.55, GY + 2.83, [1, 0.84, 0.5]);
  M.dark.box(lx, lz, E, 0.24, 0.1, GY + 2.83, GY + 2.89, INK);
  b.solids.push([lx - 0.12, lz, lx + 0.12, lz]);
  // OPEN on both sides, in dots of 3 x 5
  ['111101101101111', '111101111100100', '111100110100111', '101111111111101'].forEach((dots, i) => {
    for (let q = 0; q < 15; q++)
      if (+dots[q])
        for (const s of [1, -1]) M.dark.box(lx + s * (-0.17 + i * 0.098 + (q % 3) * 0.023), lz + s * 0.081, E, 0.012, 0.002, GY + 2.76 - ((q / 3) | 0) * 0.032, GY + 2.793 - ((q / 3) | 0) * 0.032, col('#6d100c'));
  });
}
