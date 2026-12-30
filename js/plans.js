// Floor plans and guide notes (facades are in facades.js) for each campus building.
//
// Room lists are transcribed from the college's published residence-hall layouts.
// A wing runs along a building part's centre line, from its west or north end.
//   P = rooms on the south or west side of the hallway, M = rooms on the north or east side.
//   Room = "number:type:width". Widths were measured off the published drawing and are in drawing units:
//   each side of a hallway is scaled to fit its wing, so only the proportions matter.
// Types: s single, d double, t triple, b bathroom, L lounge, K kitchen, S stairs, V lift, E entrance,
//        o open lobby, H side passage, U laundry, O office, X storage, G games room, D dining, C classroom, Q quiet room,
//        A staff apartment. "_:width" leaves a gap (a zone fills it), "#:width" is solid.
// Flags after the width: ! open to the hallway, @.4/.5 only 40% as deep, the space behind shared half and half by the
//        neighbours, ~ entered from the neighbours instead of the hallway (~< or ~> from one of them only),
//        ^ no hallway door, because a neighbour with ~ leads in, < or > door at the near or far edge.

// base: the floor below the first, where there is one
const sides = (f) => ({ P: f[0].split(' '), M: f[1].split(' ') });
const W = (part, floors, o = {}) => ({ part, floors: floors.map(sides), ...o, base: o.base && sides(o.base) });
const renum = (f, n) => f.map((s) => s.replace(/(^| )(\d)(\d\d)/g, (m, a, b, c) => a + n + c));
// The same, spelling out the rooms that differ: "2F room text" -> "3F room text".
const but = (f, map) =>
  f.map((s) =>
    s
      .split(' ')
      .map((r) => map[r] ?? r)
      .join(' '),
  );

const ARM2 = [
  '#:64 220:b:74 222:s:68 223:s:67 224:s:68 225:s:48 226:b:101@.45/.48 227:s:45 228:s:69 229:s:67 230:d:68 231:L:129!@.47/.5 232:d:75 233:s:68 234:s:68 235:s:68 236:b:79',
  '201:S:60 202:s:70 203:s:67 204:s:68 205:s:67 206:s:68 207:S:59 208:s:70 209:s:70 210:s:69 211:b:68 212:S:60 213:V:91 214:s:70 215:s:70 216:s:69 217:s:69 218:S:60',
];
const STE2 = [
  '215:b:114 217:d:141 218:d:149 219:d:91 214:L:171!@.32/.61 220:b:50 221:s:91 222:d:150 223:d:140 224:b:113',
  '201:S:88 202:s:101 203:s:103 204:s:102 205:s:103 206:S:85 207:V:136 209:s:102 210:s:102 211:s:101 212:s:104 213:S:83',
];
const AND2 = [
  '211:S:84 210:d:100 208:d:112 207:L:120! 206:d:127 205:s:97 204:d:98 202:S:84',
  '225:b:186 222:d:88 221:d:91 219:d:91 218:d:91 217:d:91 216:d:90 215:d:94',
];
// Babcock's north stair really sits in front of room 202 and drops down an outside stub; here it takes the start of that side.
const BABP2 =
  '201:t:101> 203:d:69 205:s:48 207:s:46 209:s:46 211:s:46 213:s:45 215:L:122! 217:s:46 219:s:47 221:s:46 223:s:47 225:s:45 227:s:47 229:d:72 231:t:99<';
const BAB2 = [
  BABP2,
  '200:S:46 202:d:52 204:d:68 208:b:106 210:d:70 212:S:51 214:X:48 216:d:64 218:d:73 220:s:46 222:d:75 226:b:105 230:d:71 232:t:97<',
];
const BAB3 = [
  renum([BABP2], 3)[0],
  '300:S:46 302:d:52 304:d:68 308:b:106 310:d:70 312:S:51 314:X:48 316:d:80 318:s:57 320:s:46 322:d:75 326:b:105 330:d:71 332:t:97<',
];
// The binder drawing's compass and the paths outside agree: odd rooms and the three front doors face Beall Avenue (east).
// It marks many of these rooms for two, but the college now describes the hall as mostly singles.
const BIS2 = [
  '232:S:48 230:s:73 228:s:72 226:s:71 224:s:49 220V:V:87 220:S:52 218:s:73 216:s:48 214:s:71 212:s:72 210A:S:54 210:s:58 208:s:71 206:s:71 204:s:70 202:s:49 200:S:54',
  '229:b:122 227:s:71 225:s:71 223:s:49 221:s:72 219:s:71 217:s:71 215:s:47 213:s:72 211:b:108 209:s:75 207:s:71 205:s:71 201:b:118 #:54',
];
const WAG2 = [
  '226:d:80 240:H:24 224:d:80 222:s:83 220:s:60 218:d:72 216:d:72 214:d:72 212:d:71 210:d:71 208:d:74 206:d:71 204:d:72 202:s:78 200V:V:49',
  '227:S:62 225:s:60 223:s:62 221:d:72 219:d:72 217:d:71 215:d:72 211:b:214 207:d:75 205:d:71 203:d:71 201:d:77 200:S:50',
];
const WAG3 = [
  '328:s:62 326:s:60 324:s:62 322:d:72 320:d:71 318:d:72 316:s:72 314:d:73 312:d:71 310:d:71 308:d:74 306:d:71 304:d:72 302:s:78 300V:V:49',
  renum(WAG2, 3)[1],
];
const HOL_NORTH = (n) => [
  `122V:V:26 ${n}22:X:44 ${n}20:d:57 ${n}18:d:53 ${n}16:d:53 ${n}14:${n === 2 ? 'd' : 's'}:53 ${n}12:b:54 ${n}08:b:104 ${n}06:d:53 ${n}04:d:55 ${n}02:s:73`,
  `${n}21:S:72 ${n}19:d:63 ${n}17:d:44 ${n}15:d:53 ${n}13:${n === 2 ? 's' : 'd'}:53 ${n}11:d:53 ${n}09:d:53 ${n}07:d:53 ${n}05:d:53 ${n}03:d:55 ${n}01:S:73`,
];

export const B = {
  andrews: {
    n: 3,
    year: '1954',
    wings: [
      W(
        0,
        [
          ['116:S:88 114:d:102 113:s:82 110:b:65 109:K:225! 105:S:63 104:d:97 102:S:85', '130:b:182 126:E:77 125:L:291 123:E:75 122:d:89 121:d:93'],
          AND2,
          renum(AND2, 3),
        ],
        {
          endA: 'solo',
          endB: 'solo',
          base: ['#:46 009:d:72 008:X:96 007:o:111 006:d:88 005:S:47 004:s:66 002:S:90', '017:b:127 016:X:279 015:X:59 013:X:37 012:X:65'],
        },
      ),
    ],
    // The bay window of lounge 125
    annex: [
      {
        p: [
          [-279, -262.05],
          [-278.4, -262.05],
          [-277.55, -261.2],
          [-277.55, -257.6],
          [-278.4, -256.75],
          [-279, -256.75],
        ],
        h: 3.1,
        win: [0, 1, 4, 1, 0, 0],
        ww: 0.72,
        kind: 'bay',
      },
    ],
    solos: [
      { part: 1, from: [-286.2, -276.2], nums: ['117', '213', '313:d'], base: '010', n: 2 },
      { part: 2, from: [-287, -242], nums: ['101', '201', '301:d'], base: '001', n: 2 },
    ],
    // The lift stands in the west entrance. Upstairs its doors are missing: the map gives that part a single storey.
    cells: [[0, '108', 'V', 0, 17.1, 7.25, 0, 1, 2.4, 2.1]],
    zones: [{ part: 3, kind: 'link', floors: 1 }],
    doors: [{ at: [-300, -260.5], w: 1.7, main: 1 }],
    note: 'First-year hall with large double and triple rooms, 82 students. Renovated in 2019–20. The wood-panelled lounge with the bay window is on the first floor.',
  },
  armington: {
    n: 4,
    year: '1966',
    wings: [
      W(
        0,
        [
          [
            '#:68 118:b:73 121:A:250 124:s:85 125:b:100 127:K:222 128:s:80 129:s:78 130:s:78 131:s:80 132:E:55 133:s:76 134:b:78',
            '101:S:66 102:s:75 103:s:73 104:s:73 105:s:72 106:s:73 107:S:63 108:s:80 109:L:221 110:S:63 111:V:98 112:s:77 113:s:75 114:s:75 115:s:75 116:S:64',
          ],
          ARM2,
          renum(ARM2, 3),
          renum(ARM2, 4),
        ],
        { endA: 'win', endB: 'win', base: ['#:64 021:L:200! 022:K:98! 023:b:79 025:U:107 026:b:54 028:C:91 029:X:318 031:X:71 033:X:116 034:b:72', '001:S:60 002:s:70 003:s:67 004:s:68 005:s:67 006:s:68 007:S:59 008:s:70 009:s:70 010:s:69 011:s:70 012:S:60 013:V:56 015:X:106 016:s:71 017:s:69 018:s:69 019:S:60'] },
      ),
    ],
    doors: [
      { room: '127', w: 1.2 },
      { room: '121', w: 1, du: -1.6 },
    ],
    note: 'Mostly single rooms for 106 upper-level students. Reopened in 2019 after a year-long renovation. The big kitchen and lounge face each other in the middle of the first floor.',
  },
  stevenson: {
    n: 4,
    year: '1966',
    wings: [
      W(
        0,
        [
          [
            '114:b:185 115:A:193 117:A:137~ 119:b:87^ 120:d:126 121:b:85@.45/0~> 109W:L:297! 109K:K:80!',
            '101:S:87 102:s:101 103:s:100 104:s:100 105:s:100 106:S:82 122:V:135 108:s:105 109:L:298! 110:S:82',
          ],
          STE2,
          renum(STE2, 3),
          renum(STE2, 4),
        ],
        { endA: 'win', endB: 'win', base: ['016:X:143 017:X:84 018:X:84 019:X:84 022:b:189 023:X:259 024:X:75 025:X:168 026:X:79', '001:S:88 002:s:101 003:s:103 004:s:102 005:s:103 006:S:85 007:V:136 010:s:102 011:s:102 012:s:101 013:s:104 014:S:83'] },
      ),
    ],
    doors: [
      { room: '109W', w: 1.5, main: 1 },
      { room: '115', w: 1, du: -1.7 },
    ],
    note: 'Gift of Miss M. Maude Stevenson in memory of her parents. Renovated in 2018. Singles and doubles for 73 students, steps from the quad.',
  },
  douglass: {
    n: 4,
    year: '1929',
    approx: 1,
    wings: [
      W(
        0,
        [1, 2, 3, 4].map((n) => [
          n === 1
            ? '101:d 103:d 105:t 107:b 109:d 111:E:4 113:L:9 115:d 117:t 119:b 121:d 123:d'
            : `${n}01:d ${n}03:d ${n}05:t ${n}07:b ${n}09:d ${n}11:s ${n}13:L ${n}15:s ${n}17:d ${n}19:t ${n}21:b ${n}23:d ${n}25:d`,
          `${n}00:S ${n}02:s ${n}04:d ${n}06:d ${n}08:s ${n}10:d ${n}12:S ${n}14:V ${n}16:d ${n}18:s ${n}20:d ${n}22:d ${n}24:s ${n}26:S`,
        ]),
        { endA: 'win', endB: 'win' },
      ),
    ],
    note: 'Home to 127 students. Reopened in 2025 after a full renovation: terrazzo-look floors, blue and teal accent walls and leaded casement windows.',
  },
  bissman: {
    n: 4,
    year: '1966',
    wings: [
      W(
        0,
        [
          [
            '122:S:54 120:s:50 116:G:212 114V:V:88 114:S:51 110:G:214 108:s:50 106B:S:52 106:b:50 104:G:213 102:s:58 100:S:56',
            '121:b:66 119:K:67 117A:E:46 117:L:156 115:b:45 113:L:149 113A:E:48 111:K:73 109:b:47 107:b:60 105:L:160 105A:E:50 103:K:69 101:b:60 #:52',
          ],
          BIS2,
          renum(BIS2, 3),
          renum(BIS2, 4),
        ],
        { endA: 'win', endB: 'win', base: ['030:S:54 028:s:71 026:d:71 024:s:51 022:X:100 020V:V:51 020:S:54 014:A:262 010:S:52 008:t:129 006:d:71 004:d:71 002:s:49 001A:S:54', '029:b:54 027:X:54 025:X:62 023:X:64 021:X:224 017:X:65 015:X:64 013:X:65 011:b:98 005:U:135 003:L:139 001:X:62 #:54'] },
      ),
    ],
    note: 'Three sections, home to Greek life and general housing for 84 students. The first floor is lounges, kitchens and recreation rooms; the floors above are mostly singles.',
  },
  babcock: {
    n: 3,
    year: '1935',
    wings: [
      W(
        0,
        [
          [
            '100:O:45> 101:O:47 102:K:49 106B:D:198! 107:b:60 109:O:60 110A:E:55 111:O:54 113:A:190 117:s:47 119:d:72 121:t:99<',
            '100B:S:46 103:O:73 104:O:68 106:D:198! 108:S:51 110:L:188! 112:O:56 114:d:95 116:b:73 120:d:74 122:t:99<',
          ],
          BAB2,
          BAB3,
        ],
        { endA: 'win', endB: 'win', endStair: { nums: ['123', '224', '324'], base: '032', len: 4.55 }, base: ['003:X:76 005:X:81 007:X:85 009:X:81 011:X:83 013:X:61 019:b:124 021:t:85 023:s:56 025:d:84 027:t:96 029:d:98<', '002:X:184 008:X:65 010:X:35 012:U:68 014:S:54 018:L:187 020:s:58 022:s:58 024:s:56 026:s:55 028:d:81 030:t:102<'] },
      ),
    ],
    // The formal lounge runs on into a one-storey wing with a bay window. The map outline lacks it; the laser survey shows it.
    annex: [
      {
        p: [
          [20.95, -186.6],
          [25.6, -186.5],
          [25.55, -183.6],
          [26.6, -182.6],
          [26.45, -178.5],
          [25.4, -177.5],
          [25.35, -175.5],
          [20.7, -175.6],
        ],
        h: 4.1,
        win: [2, 1, 1, 3, 1, 1, 2, 0],
        ww: 1,
        kind: 'formal',
      },
    ],
    note: 'Gift of Birt E. Babcock, class of 1894. About 98 students, a formal lounge with a fireplace, and a dining hall used as a study room.',
  },
  bornhuetter: {
    n: 4,
    fz: -0.54,
    h: 2.92,
    year: '2004',
    dig: 1,
    names: ['Ground floor', 'First floor', 'Second floor', 'Third floor'],
    // The map draws the courtyard between the wings as a building; it is open to the sky.
    court: 2,
    courtWalls: [
      [-65.53, -356.03, -65.53, -342.37, null, 345.84, 0],
      [-52.57, -355.12, -65.53, -355.12, null, 345.84, 1],
    ],
    level: [[-66, -356, -52, -346.4, 336.95]],
    // The passage from the courtyard to the garden cuts the corner off the first-floor lounge.
    gaps: [
      [-68, -356.03, [0, -1], 4.6, 1],
      [-65.53, -354.7, [1, 0], 2.3, 1],
    ],
    glazed: [[-70.4, -355.95, -65.53, -353.4, 1, 0, 4]],
    // Wood-clad study nooks over the courtyard: floor, box, side of the wall, way in, side with the bench
    nooks: [
      { f: 2, at: [-65.5, -353, -63.6, -350.3], back: 'W', way: [-351.65, 2.3], blank: 'N' },
      { f: 3, at: [-65.5, -350.1, -62.9, -347.4], back: 'W', way: [-349.2, 1.5], blank: 'S' },
      { f: 2, at: [-60, -355.1, -57.1, -352.8], back: 'N', way: [-59.1, 1.5], blank: 'E' },
      { f: 3, at: [-62.9, -355.1, -60.7, -353.1], back: 'N', way: [-61.8, 1.8], blank: 'W' },
    ],
    tall: { nook: [0.45, 2.4], pane: [0.25, 2.55], S: [0.1, 2.72] },
    annex: [
      {
        p: [
          [-104.5, -356],
          [-104.5, -358],
          [-93.2, -358],
          [-93.2, -356],
        ],
        h: 3.1,
        win: [0, 7, 0, 0],
        ww: 1.3,
      },
    ],
    wings: [
      W(
        0,
        [
          ['051:E:2.93 060:d 059:d 058:d 057:d 056:d 055:d 054:d 053:t:5 052:X:1.65 031:Y:3.1 S3:S:2.7', 'S4:S:2.93 048:G:9.15! 050:K:2.1 045:b:7.55 044:d 043:d 042:d 041:d 040:L:4.9!'],
          ['146:o:2.93 159:d 158:d 157:d 156:d 155:d 154:d 153:d 152:d 151:s:2.95 150:Y:3.1 S3:S:2.7', 'S4:S:2.93 145:d 144:d 143:d 147:b:7.55 142:d 141:d 140:d 139:L:8.67!'],
          ...[2, 3].map((n) => [
            `${n}60:o:2.93 ${n}59:d ${n}58:d ${n}57:d ${n}56:d ${n}55:d ${n}54:d ${n}53:d ${n}52:d ${n}51:s:2.95 ${n}50:Y:3.1 S3:S:2.7`,
            `S4:S:2.93 ${n}46:d ${n}45:d ${n}44:d ${n}47:b:7.55 ${n}43:d ${n}42:d ${n}41:d ${n}40:d ${n}39:L:4.9!`,
          ]),
        ].map((f) => f.map((s) => s.replace(/:d /g, ':d:3.76 '))),
        { endA: 'win', endB: 'court', cw: 0.86 },
      ),
      W(
        1,
        [
          ['S2:S:2.7 014:X:3.9 013:U:7.5 012:X:3.7 007:A:11.3 003:L:5!', '_:2.5 016:X:3.9 015:X:11.1 006:Q:3.8 005:X:6.8 002:Y:3 S1:S:2.7'],
          ['S2:S:2.7 113:d 112:d 115:b:7.4 111:d 110:d 109:d 108:L:5!', '118:o:2.5 107:d 106:d 105:d 104:d 103:d 102:d 101:s:3 116:Y:3 S1:S:2.7'],
          ...[2, 3].map((n) => [
            `S2:S:2.7 ${n}13:d ${n}12:d ${n}15:b:7.4 ${n}11:d ${n}10:d ${n}09:d ${n}08:L:5!`,
            `${n}18:o:2.5 ${n}07:d ${n}06:d ${n}05:d ${n}04:d ${n}03:d ${n}02:d ${n}01:s:3 ${n}16:Y:3 S1:S:2.7`,
          ]),
        ].map((f) => f.map((s) => s.replace(/:d /g, ':d:3.76 '))),
        { endA: 'win', endB: 'court', cw: 0.88 },
      ),
    ],
    doors: [
      { at: [-65.53, -349.2], w: 1.5, glass: 1, floor: 1, main: 1 },
      { at: [-59.05, -355.12], w: 1.5, glass: 1, floor: 1, main: 1 },
      { at: [-55, -389.83], w: 1, glass: 1, floor: 1 },
    ],
    called: {
      '048': 'Multi-purpose room',
      '014': 'Receiving',
      '012': 'Utility room',
      '016': 'Utility room',
      '015': 'Electrical room',
      '005': 'Utility room',
      '006': 'Computer room',
      '007': "Hall director's apartment",
      '003': 'Vending lounge',
      '057': 'Double room (RA)',
      ...Object.fromEntries([1, 2, 3].flatMap((n) => [`${n}01`, `${n}51`]).map((k) => [k, 'Single room (RA)'])),
      ...Object.fromEntries(['146', '260', '360', '218', '318'].map((k) => [k, 'Sitting nook'])),
      118: 'Vestibule',
    },
    note: 'Two wings round a courtyard, from the plans the architects LTL published: 185 beds in all. Wood-clad study nooks hang over the brick yard, and a passage leads through to the garden. The second floor is drawn like the third, whose plan was published. Finished in 2004.',
  },
  compton: {
    n: 3,
    year: '1955',
    wings: [
      W(
        0,
        [
          ['_:272 106B:K:68 106:A:247 104:d:117 102:O:95', '_:77 115:L:155 113:s:115 109:b:92 107:d:88 105:d:88 103:d:89 101:S:95'],
          [
            '_:215 216:t:88 214:s:72 212:d:88 210:d:118 208:d:118 206:s:98',
            '219:d:77 217:d:86 215:d:88 213:b:182 211:d:89 209:d:88 207:d:89 205:S:98',
          ],
          [
            '_:215 312:t:90 310:s:72 308:d:90 306:d:120 304:d:119 302:s:95',
            '315:d:77 313:d:87 311:d:88 309:b:184 307:d:89 305:d:88 303:d:90 301:S:96',
          ],
        ],
        { t0: 0.3, endA: 'none', endB: 'win' },
      ),
      W(
        1,
        [
          ['120A:S:55 121:s:90 125:b:207 127:d:89 129:d:88 131V:V:36 133:S:59', '_:255 124:d:86 126:d:87 128:d:89 130:d:111'],
          ['224:S:55 225:d:90 229:b:207 233:s:89 235:d:88 237V:V:36 239:S:59', '_:75 226:X:92 228:t:86 230:d:86 232:d:88 234:d:90 236:d:111'],
          ['323:S:55 321:d:90 325:b:207 329:s:89 331:d:88 333V:V:36 335:S:59', '_:75 322:X:92 324:d:86 326:d:86 328:d:88 330:d:90 332:d:111'],
        ],
        { t0: 2.3, endA: 'none', endB: 'door' },
      ),
    ],
    // The room on the diagonal over the terrace. Left out, for want of space inside the map outline: storage
    // rooms 218, 220 and 314, doubles 221 and 317 and the small rooms 223 and 319 of the outer corner, and 201 to 204, which lie above Kittredge.
    cells: [
      [1, '222', 'd', 1, 8.76, -8.06, 1, -1, 3.5, 4.1],
      [2, '318', 'd', 1, 8.76, -8.06, 1, -1, 3.5, 4.1],
    ],
    zones: [
      {
        poly: [
          [8.3, -281.5],
          [15, -281.5],
          [15, -287.8],
          [19.1, -287.8],
          [19.1, -280.05],
          [29.1, -280.05],
          [29.1, -274.2],
          [31.05, -274.2],
          [22.7, -265.85],
          [22.7, -267.5],
          [16.45, -267.5],
          [16.45, -279.2],
          [8.3, -279.2],
        ],
        kind: 'bend',
        floors: 1,
      },
      {
        poly: [
          [8.3, -281.5],
          [15.3, -281.5],
          [15.3, -280.05],
          [26.15, -280.05],
          [26.15, -274.2],
          [31.05, -274.2],
          // round room 222
          [27.7, -271.08],
          [24.8, -273.98],
          [22.32, -271.5],
          [25.22, -268.6],
          [22.7, -265.85],
          [22.7, -275.8],
          [16.45, -275.8],
          [16.45, -279.2],
          [8.3, -279.2],
        ],
        kind: 'landing',
        from: 1,
      },
    ],
    doors: [{ at: [11.6, -284.8], w: 1.8 }],
    roomNames: { 113: 'Guest room' },
    note: 'Built in honor of Otelia Compton, at the corner of Beall and Wayne. First-year hall with a south-facing terrace tucked into the bend.',
  },
  wagner: {
    n: 3,
    year: '1957',
    wings: [
      W(
        0,
        [
          [
            '124:o:180 118:A:212 116:d:72 114:d:72 112:d:71 110:d:71 108:d:72 106:d:71 104:d:71 102:s:78 100V:V:48',
            '125:S:62 120:E:58 123:X:60 121:d:72 119:d:71 117:d:71 115:d:72 111:b:214 107:d:73 105:d:70 103:d:72 101:d:76 100:S:49',
          ],
          WAG2,
          WAG3,
        ],
        { endA: 'win', endB: 'win', base: ['022:o:182 020:K:72 018:t:138 016:d:70 014:d:71 012:s:72 010:d:70 008:d:72 006:s:71 004:d:70 002:X:80 000V:V:48', '031:S:62 029:E:52 025:b:61 023:b:72 019:b:74 017:d:65 015:X:70 013:X:160 011:U:112 009:X:75 007:X:149 003:S:49'] },
      ),
    ],
    zones: [{ part: 1, kind: 'lounge', from: -1, floors: 1 }],
    note: 'First-year hall for 131 students. The gabled roof and dormers were added in 1991 over the original flat roof. South rooms look over the playing fields.',
  },
  gaultmanor: {
    names: { '-1': 'Ground floor', 0: 'First floor', 1: 'Second floor', 2: 'Third floor' },
    n: 2,
    fz: 1.9,
    h: 3.05,
    year: '2008',
    wings: [
      W(
        0,
        [
          [
            '119:d:113 120:d:80 121:b:64@.4/.5~ 122:d:78 102V:V:45 103:b:40 102:o:152 106:d:82 107:b:62@.4/.5~ 108:d:82 109:s:116',
            '118:L:53! 118A:S:60 117:d:82 116:b:64@.4/.5~ 115:d:79 114:L:238! 113:d:79 112:b:64@.4/.5~ 111:d:79 110A:S:60 110:L:58!',
          ],
          [
            '217:d:113 218:d:81 219:b:64@.4/.5~ 220:d:78 200V:V:45 200:L:190! 202:d:81 203:b:64@.4/.5~ 204:d:80 205:s:112',
            '216:L:53! 216A:S:60 215:d:81 214:b:64@.4/.5~ 213:d:78 212:d:85 211:b:64@.4/.5~ 210:d:85 209:d:81 208:b:64@.4/.5~ 207:d:80 206A:S:60 206:L:58!',
          ],
        ],
        { endA: 'win', endB: 'win', cw: 1.4, base: ['G03:d:113 G04:A:200 G05:X:40 G06V:V:83 G08:b:75 G09:U:73 G11:X:344', 'G20:S:113 G19:d:82 G18:b:64@.4/.5~ G17:d:78 G16:L:234! G15:d:80 G14:b:64@.4/.5~ G13:d:80 G10:S:116'] },
      ),
    ],
    doors: [{ room: '102', w: 1.7, main: 1, du: -1.62 }],
    note: 'White-columned 73-bed hall opened in August 2008. Pairs of double rooms share a bathroom, with a lounge upstairs over the lobby.',
  },
  brush: {
    n: 2,
    year: '2016',
    wings: [
      W(
        0,
        [
          [
            '101:d:91 103:d:90 105:d:90 112:d:90 113:d:90 115:d:92 117:K:100!',
            '102:d:92 104:d:89 106:b:60 107V:V:34 107A:o:46 109:b:42 114:d:90 116:d:90 :U:100',
          ],
          [
            '201:t:142 203:t:140 205:t:140 212:t:140 213:t:140 215:t:140 217:t:143',
            '202:t:142 204:t:142 206:b:106 207V:V:35 207A:o:47 208:b:87 214:t:143 216:t:139 218:t:144',
          ],
        ],
        { endA: 'link', endB: 'link' },
      ),
    ],
    zones: [
      { part: 1, kind: 'lobby', curl: [63, -1] },
      { part: 2, kind: 'lounge', curl: [89.2, 1] },
    ],
    // Triples with a flight up to a loft: room and the side the flight is on
    lofts: { 201: 1, 202: 1, 203: -1, 204: -1, 205: 1, 212: 1, 213: -1, 214: -1, 215: 1, 216: 1, 217: -1, 218: -1 },
    called: { '107A': 'Hallway', '207A': 'Hallway' },
    doors: [
      { at: [68, 94.6], w: 1.6 },
      { at: [68, 57.8], w: 1.6 },
    ],
    note: 'Opened in 2016 for 55 upper-class students, with doubles downstairs, lofted triples upstairs and a stone-walled patio.',
  },
  holden: {
    n: 3,
    year: '1907',
    wings: [
      W(
        0,
        [
          [
            '123:d:55 125:s:54 127:d:55 129:s:53 131:d:53 133:s:54 137:A:239 139:E:57 141:O:45 143:L:82',
            '124:s:55 126:s:54 128:d:55 130:s:53 132:d:53 134:s:54 136:d:53 138:b:88 142:S:77 146:o:124 145:L:81',
          ],
          [
            '223:d:53 225:s:55 227:d:54 229:s:53 231:d:54 233:s:54 235:d:55 237:s:55 239:d:72 241:d:62 243:s:52 245:d:52 247:d:71',
            '224:d:53 226:s:55 228:d:54 230:s:53 232:d:54 234:s:54 236:d:55 238:b:87 242:S:71 250:d:79 248:H:34 249:d:93',
          ],
          [
            '323:s:86 325:t:87 327:t:110 329:t:111 331:X:64 335:d:104 339:d:107 341:d:69',
            '324:t:84 326:t:87 328:t:126 330:b:119 332:X:42 334:S:78 336:X:26 338:O:57 342:H:32 343:d:87',
          ],
        ],
        { t0: 3.3, endA: 'link', endB: 'win', base: ['025A:X:49 025:X:215 027:X:61 029:X:49 031:X:45 033:b:45 035:b:46 037:K:56 039:X:54 039A:X:49 041:L:81!', '024:X:109 026:X:110 030:U:158 032:X:45 034:X:45 036:S:75 040:X:32 041:L:182!'] },
      ),
      W(1, [HOL_NORTH(1), HOL_NORTH(2), HOL_NORTH(3)], { t0: 3.3, endA: 'link', endB: 'door', base: HOL_NORTH(0).map((s) => s.replace('122V', '022V').replace('019:d', '019:s').replace('009:d', '009:s').replace('014:s', '014:d')) }),
      W(
        2,
        [
          ['148S:L:85! 149:d:68 151:d:70 153:s:57 155:s:56 157:S:55 159:b:87', '148:L:85! 150:d:68 152:d:70 154:s:57 156:s:57 158:s:58 160:d:83'],
          ['251:d:78 253:d:78 255:d:80 257:b:112 259:S:54 263:d:85', '252:d:78 254:d:78 256:d:80 258:s:56 260:s:56 262:d:70 264:d:69'],
          ['345:d:75 347:d:72 349:d:80 355:b:113 359:S:53 357:d:87', '346:d:75 348:d:72 350:d:80 352:X:35 354:d:78 356:s:63 358:d:77'],
        ],
        { t0: 2.5, endA: 'link', endB: 'win', base: ['051:d:65 053:d:83 055:d:78 057:s:57 059:s:56 061:S:57 063:b:86', '052:d:65 054:d:83 056:d:78 058:s:55 060:s:56 062:d:83 063:b:59'] },
      ),
    ],
    zones: [
      {
        poly: [
          [12.3, 45],
          [15.6, 45],
          [15.6, 56.6],
          [6.9, 56.6],
          [6.9, 53.3],
          [12.3, 53.3],
        ],
        from: -1,
        kind: 'landing',
      },
    ],
    note: "The largest residence hall: 268 students around a courtyard on Beall Avenue, named for the college's fourth president. The north wing was added in 1961. The twin octagonal turrets frame the front steps.",
  },
  kenarden: {
    n: 3,
    year: '1911',
    wings: [
      W(
        0,
        [
          [
            '_:192 132V:V:35 130:L:65! 137:S:63 141:d:90 140:d:87 139B:L:180! 156:S:41 155:d:80',
            '127:L:139! 133:s:78 134:b:33 136:d:84 142:d:72 143:d:74 145:b:64 149:d:81 150:s:59 151:b:63 153:d:73',
          ],
          [
            '230:d:74 221:L:121! 234V:V:35 237:s:60 239B:S:43 242:d:101 241:d:102 238:L:87! 257:s:73 255:S:41 256:d:80',
            '231:d:93 233:b:49 235:d:80 236:d:71 243:s:53 244:d:77 245:s:57 247:b:62 250:d:83 251:s:54 252:b:70 254:d:68',
          ],
          [
            '327:d:72 319:L:125! 331V:V:35 334:s:54 338:S:43 340:s:78 339:d:121 335:L:90! 352:s:70 353:S:41 351:d:78',
            '328:t:76 330:b:68 332:s:67 333:d:85 341:d:86 342:d:91 344:b:64 346:s:57 347:d:78 349:b:70 350:t:65',
          ],
        ],
        { endA: 'win', endB: 'win', base: ['#:227 024:K:65 028:S:63 034:s:87 033:d:110 030:L:140! 048:S:70 047:d:70', '020:L:136! 025:A:191 035:d:68 036:d:72 038:b:66 041:d:64 042:d:68 043:b:68 045:d:70'] },
      ),
      W(
        1,
        [
          [
            '124:d:25 125:b:25@.45/1 123:d:78 122:s:50 118:d:68 117:d:70 115:b:70 111:d:78 110:s:57 109:b:65 106:d:70',
            '121:L:108! 129:S:65 119:s:55 120:d:85 101:L:130! 104:s:75 100:S:60 105:s:58',
          ],
          [
            '228:b:45 225:d:70 218:d:63 217:d:71 216:s:52 214:b:69 211:d:78 210:s:55 209:b:67 206:d:70',
            '221A:L:46! 224:s:70 222:S:42 219:d:98 220:d:103 201:L:91! 204:s:71 200:S:42 205:d:77',
          ],
          [
            '325:b:67 323:d:80 315:d:84 314:d:88 312:b:67 310:s:54 309:d:79 307:b:69 306:t:68',
            '319A:L:46! 322:s:66 320:S:43 316:s:68 317:d:126 301:L:92! 304:s:70 300:S:42 305:d:78',
          ],
        ],
        {
          t0: 12.4,
          endA: 'link',
          endB: 'win',
        },
      ),
    ],
    zones: [
      {
        poly: [
          [-331, -206.7],
          [-317.2, -206.7],
          [-317.2, -201.4],
          [-331, -201.4],
        ],
        kind: 'landing',
        floors: 1,
      },
    ],
    // The front door stands across the corner of the L.
    annex: [
      {
        p: [
          [-319.6, -201.47],
          [-317.2, -201.47],
          [-319.6, -199.07],
        ],
        h: 3.1,
        win: [0, 0, 0],
        kind: 'porch',
      },
    ],
    doors: [
      { at: [-318.4, -200.27], w: 1.7, main: 1 },
      { room: '139B', w: 1.2 },
      { room: '121', w: 1.2 },
      { room: '101', w: 1.2 },
    ],
    // The three triples on the third floor have a flight up to a loft under the roof, where the beds are (on the college's plan;
    // the beds come from a former student's memory): room and the side the flight is on
    lofts: { 350: 1, 328: -1, 306: 1 },
    loftBeds: 3,
    note: 'Red-tiled lodge for 141 students, given by Mrs. John S. Kennedy and remodelled in 1991–92. It is built in sections, each with its own stair, hall and living room. In the third-floor triples 306, 328 and 350 a staircase leads up to a loft with the beds.',
  },
  luce: {
    n: 3,
    year: '1990',
    // The links as the map has them reach under the pavilions; their floors and roofs would cut through the stairwells.
    trimmed: {
      3: [[14.8, 240.3], [18.65, 242.2], [17.9, 249.05], [14.8, 247.53]],
      4: [[38.35, 247.72], [41.92, 250.2], [40.4, 256.96], [37.55, 255.06]],
    },
    // The end pavilions have two hallways each, with the bathrooms between them.
    wings: [
      W(
        0,
        [
          ['103:b:118 115:K:60 _:29', '102:L:93! 106:s:52 107:s:55'],
          ['203:b:118 215:K:60 _:29', '202:L:93! 206:s:52 207:s:55'],
          ['303:b:118 315:K:60 _:29', '302:Q:93! 306:s:52 307:s:55'],
        ],
        { t0: 5.7, t1: 18.2, off: -2.1, cw: 0.6, inner: 'P', endA: 'none', endB: 'none' },
      ),
      W(
        0,
        [
          ['109:L:93! 113:s:52 114:s:55', '110:b:118 #:60 _:29'],
          ['209:L:93! 213:s:52 214:s:55', '210:b:118 #:60 _:29'],
          ['309:Q:93! 313:s:52 314:s:55', '310:b:118 #:60 _:29'],
        ],
        { t0: 5.7, t1: 18.2, off: 2.1, cw: 0.6, inner: 'M', endA: 'none', endB: 'none' },
      ),
      W(
        1,
        [
          ['123:L:215! 124:Q:95', '116:S:50 119:d:105 121:E:45 125:Q:70 126:S:50'],
          ['224:L:72! 225:s:50 226:d:60 227:d:62 228:b:30 229:d:63', '216:S:50 220:d:62 221:b:28 222:d:62 233:d:60 232:s:48 231:L:70! 219:S:50'],
          ['320:Q:72! 324:s:50 325:s:50 321:b:45 330:d:60 329:d:60', '318:S:50 322:d:60 323:d:66 328:b:40 332:s:46 331:s:48 327:Q:70! 319:S:50'],
        ],
        { t0: 0.3, t1: 19.8, endA: 'link', endB: 'link' },
      ),
      W(
        2,
        [
          ['_:25 126V:V:24 #:20 130:b:114', '134:s:53 133:s:53 129:L:77!'],
          ['_:25 235V:V:24 #:20 238:b:114', '242:s:53 241:s:53 237:L:77!'],
          ['_:25 335V:V:24 #:20 337:b:114', '341:s:53 340:s:53 336:Q:77!'],
        ],
        { t0: 0, t1: 11.4, off: -2.1, cw: 0.6, inner: 'P', endA: 'none', endB: 'none' },
      ),
      W(
        2,
        [
          ['135:d:4.7 135B:b:2.3~< _:4.4', '_:25 #:44 _:114'],
          ['249:s:53 248:s:53 244:L:77!', '_:25 #:44 245:b:114'],
          ['348:s:53 347:s:53 343:Q:77!', '_:25 #:44 344:b:114'],
        ],
        { t0: 0, t1: 11.4, off: 2.1, cw: 0.6, inner: 'M', endA: 'none', endB: 'none', stop: { 0: 4.3 } },
      ),
    ],
    // Rooms inside a room, see apartment.js; the hallway stops at its door. [t, width] of windows the wing would have had there
    apartment: { part: 2, windows: [[9.4, 2.6]] },
    cells: [
      ...[1, 2, 3].flatMap((n) => [
        [n - 1, n + '05', 'd', 0, 5.7, -4.95, -1, 0, 3.2, 5.4, 0.9],
        [n - 1, n + '04', 'd', 0, 5.7, -1.7, -1, 0, 3.2, 5.4, -0.55],
        [n - 1, n + '11', 'd', 0, 5.7, 1.7, -1, 0, 3.2, 5.4, 0.55],
        [n - 1, n + '12', 'd', 0, 5.7, 4.95, -1, 0, 3.2, 5.4, -0.9],
      ]),
      [0, '132', 'd', 2, 11.4, -5.1, 1, 0, 3.35, 6.9, -0.9],
      [0, '131', 'd', 2, 11.4, -1.7, 1, 0, 3.35, 6.9, 0.55],
      [1, '240', 'd', 2, 11.4, -5.1, 1, 0, 3.35, 6.9, -0.9],
      [1, '239', 'd', 2, 11.4, -1.7, 1, 0, 3.35, 6.9, 0.55],
      [1, '246', 'd', 2, 11.4, 1.7, 1, 0, 3.35, 6.9, -0.55],
      [1, '247', 'd', 2, 11.4, 5.1, 1, 0, 3.35, 6.9, 0.9],
      [2, '339', 'd', 2, 11.4, -5.1, 1, 0, 3.35, 6.9, -0.9],
      [2, '338', 'd', 2, 11.4, -1.7, 1, 0, 3.35, 6.9, 0.55],
      [2, '345', 'd', 2, 11.4, 1.7, 1, 0, 3.35, 6.9, -0.55],
      [2, '346', 'd', 2, 11.4, 5.1, 1, 0, 3.35, 6.9, 0.9],
    ],
    zones: [
      { part: 3, kind: 'link' },
      { part: 4, kind: 'link' },
      { in: 1, box: [0, -0.95, 0.4, 0.95], kind: 'link' },
      { in: 1, box: [19.7, -0.95, 20.12, 0.95], kind: 'link' },
      // the strips between the end walls of the middle pavilion and the links
      { in: 1, box: [19.84, -2.75, 20.35, 4.45], kind: 'link' },
      { in: 1, box: [-0.25, -6.15, 0.26, 0.7], kind: 'link' },
      { in: 0, box: [16.2, -1.5, 18.2, 1.5], kind: 'link' },
      { in: 2, box: [0, -1.5, 1.6, 1.5], kind: 'link' },
    ],
    // Each second-floor living room has its own flight up to a study: [room, floor, side of the room, bottom and top (from the hallway)]
    flights: [
      ['202', 1, 1, 3.1, 0.3],
      ['209', 1, 1, 3.1, 0.3],
      ['224', 1, 1, 4.3, 0.6],
      ['231', 1, 1, 4.3, 0.6],
      ['237', 1, -1, 3.3, 0.3],
      ['244', 1, -1, 3.3, 0.3],
    ],
    doors: [{ at: [40.5, 247.6], w: 1.6, glass: 1 }],
    note: '98 students in language suites (Chinese, French, German, Spanish, Russian) and general housing, in three linked pavilions. The main lounge has a fireplace and a bay window on the garden side. Room 136 is an apartment with its own kitchen, bath, study and two bedrooms.',
  },

  // Academic and shared buildings: exteriors are measured, interiors are furnished impressions.
  kauke: {
    names: { '-1': 'Lower level', 0: 'First floor', 1: 'Second floor' },
    n: 2,
    h: 5.2,
    year: '1902',
    approx: 1,
    wide: 1,
    fz: 1.75,
    arch: { x: -195.4, z0: -1, z1: 16.4, w: 4.6, h: 4.7 },
    cellar: 1, // a lower level with the café, see cafe.js
    wings: [
      W(
        0,
        [
          ['K101:o:3 K103:C K105:C', 'K100:C K102:C K104:O'],
          ['K201:o:3 K203:C K205:C', 'K200:C K202:C K204:O'],
        ],
        { t0: 13.3, t1: 31.2, endA: 'link', endB: 'link', cw: 1.3 },
      ),
      W(
        0,
        [
          ['K107:C K109:C K111:o:3', 'K106:O K108:C K110:C'],
          ['K207:C K209:C K211:o:3', 'K206:O K208:C K210:C'],
        ],
        { t0: 43.6, t1: 62.9, endA: 'link', endB: 'link', cw: 1.3 },
      ),
      W(
        1,
        [
          ['K120:S:3.4 K122:C K124:C K126:O', 'K121:o:12.6 K125:C:9.5 K123:E:3.4 K127:O:7'],
          ['K220:S:3.4 K222:C K224:C K226:O', 'K221:o:12.6 K223:O K225:C K227:O'],
        ],
        { endA: 'win', endB: 'win', cw: 1.3 },
      ),
      W(
        2,
        [
          ['K131:o:12.6 K135:C:9.5 K133:E:3.4 K137:O:7', 'K130:S:3.4 K132:C K134:C K136:O'],
          ['K231:o:12.6 K233:O K235:C K237:O', 'K230:S:3.4 K232:C K234:C K236:O'],
        ],
        { endA: 'win', endB: 'win', cw: 1.3 },
      ),
    ],
    zones: [
      { part: 4, kind: 'annex', floors: 1 },
      { part: 5, kind: 'annex', floors: 1 },
      {
        poly: [
          [-201.6, 0],
          [-197.8, 0],
          [-197.8, 16],
          [-201.6, 16],
        ],
        kind: 'link',
        floors: 1,
      },
      {
        poly: [
          [-193, 0],
          [-189.2, 0],
          [-189.2, 16],
          [-193, 16],
        ],
        kind: 'link',
        floors: 1,
      },
      {
        poly: [
          [-201.6, -1],
          [-189.2, -1],
          [-189.2, 16.4],
          [-201.6, 16.4],
        ],
        kind: 'lounge',
        from: 1,
      },
    ],
    note: 'The symbol of the college, built in 1902 on the site of Old Main after the fire of 1901. The Delmar Archway dates from 1962. Each winter students gather to fill the arch with snow, hoping for a day without classes.',
  },
  mcgaw: {
    n: 1,
    h: 6,
    approx: 1,
    // The floor falls 1.2 m towards the stage; the amount is an estimate.
    zones: [{ part: 0, kind: 'chapel', rake: { at: [-247, 61], sink: 1.2, r0: 7.5, r1: 27, door: [-232, 56.6] } }],
    doors: [
      { at: [-244.8, 98.4], w: 3, glass: 1 },
      { at: [-232, 56.6], w: 2.4, glass: 1 },
    ],
    note: 'Modernist white concrete chapel, half sunk into the hill. It hosts convocation, concerts and lectures, and holds the Davis Memorial Organ.',
  },
  lowry: {
    n: 2,
    h: 4.2,
    plan: 1,
    names: { '-1': 'Lower level', 0: 'Main floor', 1: 'Upper floor' },
    doors: [
      { at: [15.4, -8], w: 3, glass: 1 },
      { at: [47, 19.6], w: 2.6, glass: 1 },
      { at: [78.7, -10], w: 3, glass: 1, floor: -1, fill: 1 }, // level with the terrace
    ],
    note: 'The student center, renewed in 2021-23. Lower level: bookstore, mail center, MacLeod’s, The Alley and WOO 91. Main floor: Brush Lobby and dining. Upper floor: the Upper Commons, student life offices and meeting rooms.',
  },
  kittredge: {
    n: 1,
    h: 4.4,
    year: '',
    approx: 1,
    cellar: 'ug', // The Underground, see underground.js
    zones: [{ part: 0, kind: 'dining' }],
    doors: [
      { at: [70, -294.2], w: 2.2 },
      { at: [70, -261], w: 2.2 },
    ],
    note: 'The dining hall attached to Compton, with a view of the playing fields. Below it is The Underground, the student bar, with its own steps in the east.',
  },
  gaultlib: {
    plan: 1, // see library-plans.js
    n: 4,
    h: 2.97,
    fz: 2.48,
    doors: [
      { at: [-71.3, 1.5], w: 2.4, glass: 1, main: 1, fill: 1 },
      { at: [-85, 14.6], w: 2.4, glass: 1, floor: -1 },
    ],
    note: 'Built in 1995 for Independent Study, the senior project of every Wooster student. Numbered I.S. carrels fill the four upper floors, up to the crow’s nest under the roof. Below them, on the lower level, is APEX: advising, career planning and experiential learning.',
  },
  andrewslib: {
    plan: 1,
    n: 3,
    h: 2.97,
    fz: 1.68,
    doors: [
      { at: [-57, 62], w: 2.8, glass: 1, main: 1 },
      { at: [-85, 61], w: 2.4, glass: 1 },
    ],
    note: 'The main library, opened in 1962: five floors of books, CoRE, Special Collections, and passages into Gault Library on four floors.',
  },
  timken: {
    plan: 1,
    n: 3,
    h: 2.98,
    fz: -1.07,
    rim: 2.9, // the doors are at the foot of the slope; the lawn round them is higher
    doors: [
      { at: [-130, 92], w: 2.2, main: 1 },
      { at: [-130.2, 72.4], w: 2, floor: 0 },
    ],
    note: 'Frick Hall, the original college library, now the science library. The classical reading room on the second floor has study lofts at both ends.',
  },
  scot: {
    n: 1,
    h: 7.6,
    approx: 1,
    zones: [
      { part: 2, kind: 'track' },
      { part: 0, kind: 'lobby' },
    ],
    doors: [
      { at: [109.7, -61.6], w: 3, glass: 1 },
      { at: [150, -49], w: 3, glass: 1 },
    ],
    note: 'Fieldhouse with an indoor track and courts under a solar roof.',
  },
  pec: {
    n: 1,
    h: 8,
    approx: 1,
    zones: [
      { part: 0, kind: 'gym' },
      { part: 1, kind: 'pool' },
    ],
    doors: [{ at: [54.5, -120], w: 3, glass: 1 }],
    note: 'Timken Gymnasium, home court of the Fighting Scots, and the six-lane Timken Natatorium.',
  },
  ebert: {
    n: 2,
    h: 5.8,
    plan: 1,
    doors: [{ at: [-195, -81.7], w: 2.2 }],
    note: 'The old Severance Gymnasium, now studio art, art history and the college art museum.',
  },
  taylor: {
    plan: 1, // see taylor-plan.js
    n: 3,
    h: 4,
    doors: [{ at: [-313, 90.5], w: 2, main: 1 }],
    names: { '-1': 'Basement', 0: 'First floor', 1: 'Second floor', 2: 'Third floor' },
    note: 'Built in 1902, renovated in the 1980s. Mathematics, computer science, statistical and data sciences, and physics, on four floors with the basement. In the atrium a spiral staircase climbs from the second floor to the third, past the brass telescope of 1876.',
  },
  scovel: {
    n: 3,
    note: 'Earth sciences and philosophy. It faces Severance across the brick walk.',
  },
  severance: {
    n: 3,
    note: 'Chemistry, named for Louis Severance. A red steel sculpture stands on the lawn opposite.',
  },
  williams: {
    n: 4,
    note: 'The Ruth W. Williams Hall of Life Science: biology, biochemistry, neuroscience and environmental studies, with a glass corner on Pine Street.',
  },
  morgan: {
    n: 4,
    note: 'Economics, business economics, psychology, education and information technology.',
  },
  freedlander: {
    n: 1,
    h: 6,
    sign: ['FREEDLANDER THEATRE', -283.5, 147.8, 9.6],
    note: 'The campus theatre, fronted by tall brick piers on University Street.',
  },
  wishart: {
    n: 2,
    sign: ['WISHART HALL', -333, 141.3, 5],
    note: 'Communication studies, theatre and dance.',
  },
  scheide: {
    n: 1,
    h: 4,
    note: 'Music building with the Gault Recital Hall, on the corner of Beall and University.',
  },
  galpin: {
    n: 3,
    note: 'Administration: the president, academic affairs and the business office.',
  },
  rubbermaid: { n: 1, h: 3.4, note: 'Marketing and communications.' },
  president: { n: 2, note: "The President's Home." },
  alumni: { n: 2, note: 'Alumni relations.' },
  admissions: { n: 2, note: 'Where every campus tour starts.' },
  schoolhouse: {
    n: 3,
    note: 'A former school turned loft-style residence, south of the main campus.',
  },
  westcottage: { n: 2, note: 'Student residence.' },
  miller: { n: 2, note: 'Student residence.' },
  longbrake: { n: 1, h: 3.1, note: 'Student wellness center.' },
  power: {
    n: 3,
    h: 5,
    chimney: [347, 100],
    note: 'Westinghouse Memorial Power Plant and its tall smokestack.',
  },
  stand: { n: 1, h: 3, note: 'John P. Papp Stadium.' },
};
export const DORMS = [
  'andrews',
  'armington',
  'babcock',
  'bissman',
  'bornhuetter',
  'brush',
  'compton',
  'douglass',
  'gaultmanor',
  'holden',
  'kenarden',
  'luce',
  'stevenson',
  'wagner',
];
