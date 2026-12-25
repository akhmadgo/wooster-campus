// Floor plans, facade styles and guide notes for each campus building.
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
//        neighbours, ~ entered from the neighbours instead of the hallway, < or > door at the near or far edge.

const W = (part, floors, o = {}) => ({ part, floors: floors.map((f) => ({ P: f[0].split(' '), M: f[1].split(' ') })), ...o });
const renum = (f, n) => f.map((s) => s.replace(/(^| )(\d)(\d\d)/g, (m, a, b, c) => a + n + c));
// The same, spelling out the rooms that differ: "2F room text" -> "3F room text".
const but = (f, map) =>
  f.map((s) =>
    s
      .split(' ')
      .map((r) => map[r] ?? r)
      .join(' '),
  );

const BUFF = '#cfa56c',
  CREAM = '#e0d3b0',
  STONE = '#d9d2c0';
const SLATE = '#5d6066',
  RED = '#7d3a30',
  BROWN = '#5c463e',
  COPPER = '#7ea595';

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
    brick: BUFF,
    roof: RED,
    trim: STONE,
    n: 3,
    year: '1954',
    wings: [
      W(
        0,
        [
          ['116:S:88 114:d:102 113:s:82 110:b:65 109:K:225! 105:X:63 104:d:97 102:S:85', '130:b:182 126:E:77 125:L:291 123:E:75 122:d:89 121:d:93'],
          AND2,
          renum(AND2, 3),
        ],
        { endA: 'solo', endB: 'solo' },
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
      { part: 1, from: [-286.2, -276.2], nums: ['117', '213', '313'], n: 2 },
      { part: 2, from: [-287, -242], nums: ['101', '201', '301'], n: 2 },
    ],
    zones: [{ part: 3, kind: 'link', floors: 1 }],
    doors: [{ at: [-300, -260.5], w: 1.7, main: 1 }],
    gables: [
      [0, 'P', 0.1, 5, 4.6],
      [0, 'P', 0.9, 5, 4.6],
      [0, 'M', 0.1, 5, 4.6],
      [0, 'M', 0.9, 5, 4.6],
    ],
    note: 'First-year hall with large double and triple rooms, 82 students. Renovated in 2019–20. The wood-panelled lounge with the bay window is on the first floor.',
  },
  armington: {
    brick: BUFF,
    roof: BROWN,
    trim: STONE,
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
        { endA: 'win', endB: 'win' },
      ),
    ],
    doors: [
      { room: '127', w: 1.2 },
      { room: '121', w: 1, du: -1.6 },
    ],
    gables: [[0, 'P', 0.5, 5, 3.2]],
    note: 'Mostly single rooms for 106 upper-level students. Reopened in 2019 after a year-long renovation. The big kitchen and lounge face each other in the middle of the first floor.',
  },
  stevenson: {
    brick: '#cdb27c',
    roof: SLATE,
    trim: STONE,
    n: 4,
    year: '1966',
    wings: [
      W(
        0,
        [
          [
            '114:b:185 115:A:193 117:O:137 119:b:87 120:d:211 109W:L:297! 109K:K:80!',
            '101:S:87 102:s:101 103:s:100 104:s:100 105:s:100 106:S:82 122:V:135 108:s:105 109:L:298! 110:S:82',
          ],
          STE2,
          renum(STE2, 3),
          renum(STE2, 4),
        ],
        { endA: 'win', endB: 'win' },
      ),
    ],
    doors: [
      { room: '109W', w: 1.5, main: 1 },
      { room: '115', w: 1, du: -1.7 },
    ],
    gables: [
      [0, 'P', 0.2, 5, 3],
      [0, 'P', 0.8, 5, 3],
    ],
    note: 'Gift of Miss M. Maude Stevenson in memory of her parents. Renovated in 2018. Singles and doubles for 73 students, steps from the quad.',
  },
  douglass: {
    brick: BUFF,
    roof: RED,
    trim: STONE,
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
    gables: [
      [0, 'P', 0.14, 5, 5],
      [0, 'P', 0.47, 8, 5.6],
      [0, 'P', 0.86, 5, 5],
      [0, 'M', 0.3, 5, 4],
      [0, 'M', 0.7, 5, 4],
    ],
    note: 'Home to 127 students. Reopened in 2025 after a full renovation: terrazzo-look floors, blue and teal accent walls and leaded casement windows.',
  },
  bissman: {
    brick: '#c98f5e',
    roof: BROWN,
    trim: STONE,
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
        { endA: 'win', endB: 'win' },
      ),
    ],
    gables: [
      [0, 'M', 0.12, 5, 3],
      [0, 'M', 0.88, 5, 3],
    ],
    note: 'Three sections, home to Greek life and general housing for 84 students. The first floor is lounges, kitchens and recreation rooms; the floors above are mostly singles.',
  },
  babcock: {
    brick: '#c59a66',
    roof: SLATE,
    trim: STONE,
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
        { endA: 'win', endB: 'win', endStair: { nums: ['123', '224', '324'], len: 4.55 } },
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
    gables: [
      [0, 'P', 0.5, 8, 5.6],
      [0, 'P', 0.08, 5, 4],
      [0, 'P', 0.92, 5, 4],
      [0, 'M', 0.5, 8, 5.6],
    ],
    note: 'Gift of Birt E. Babcock, class of 1894. About 98 students, a formal lounge with a fireplace, and a dining hall used as a study room.',
  },
  bornhuetter: {
    brick: CREAM,
    roof: COPPER,
    trim: '#cfd3cf',
    n: 3,
    approx: 1,
    wings: [
      W(
        0,
        [1, 2, 3].map((n) => [
          `${n}01:d ${n}03:d ${n}05:d ${n}07:d ${n}09:b ${n}11:d ${n}13:d ${n}15:d ${n}17:d ${n}19:L:5`,
          `${n}00:S ${n}02:d ${n}04:d ${n}06:d ${n}08:d ${n}10:L:5 ${n}12:d ${n}14:d ${n}16:d ${n}18:b`,
        ]),
        { endA: 'win', endB: 'link' },
      ),
      W(
        1,
        [1, 2, 3].map((n) => [
          `${n}50:S ${n}52:d ${n}54:d ${n}56:d ${n}58:L:5 ${n}60:d ${n}62:d`,
          `${n}51:d ${n}53:d ${n}55:b ${n}57:d ${n}59:d ${n}61:d ${n}63:b`,
        ]),
        { endA: 'win', endB: 'link' },
      ),
    ],
    zones: [{ part: 2, kind: 'lobby' }],
    doors: [{ at: [-55, -347], w: 2.6, glass: 1 }],
    glassPart: 2,
    note: 'Two wings joined by a glass atrium: 185 first-year students, nearly all in doubles, with a study lounge on every floor.',
  },
  compton: {
    brick: '#c79b52',
    roof: '#5a3f38',
    trim: STONE,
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
          ['120A:S:55 121:d:90 125:b:207 127:d:89 129:d:88 133:S:95', '_:255 124:d:86 126:d:87 128:d:89 130:d:111'],
          ['224:S:55 225:d:90 229:b:207 233:s:89 235:d:88 239:S:95', '_:75 226:X:92 228:t:86 230:d:86 232:d:88 234:d:90 236:d:111'],
          ['323:S:55 321:d:90 325:b:207 329:s:89 331:d:88 335:S:95', '_:75 322:X:92 324:d:86 326:d:86 328:d:88 330:d:90 332:d:111'],
        ],
        { t0: 2.3, endA: 'none', endB: 'door' },
      ),
    ],
    // The room on the diagonal over the terrace. Rooms 218, 220, 221 and 223 of the bend, and 201 to 204 above Kittredge, are left out.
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
    gables: [[2, 'P', 0.5, 5, 4.6]],
    roofDormers: [
      [0, 'P', 5, 1.6],
      [0, 'M', 5, 1.6],
      [1, 'P', 3, 1.6],
      [1, 'M', 3, 1.6],
    ],
    note: 'Built in honor of Otelia Compton, at the corner of Beall and Wayne. First-year hall with a south-facing terrace tucked into the bend.',
  },
  wagner: {
    brick: '#cf9a4e',
    roof: '#4d4340',
    trim: '#e6dfcf',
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
        { endA: 'win', endB: 'win' },
      ),
    ],
    zones: [{ part: 1, kind: 'lounge', floors: 1 }],
    roofDormers: [
      [0, 'P', 12, 2.2],
      [0, 'M', 12, 2.2],
    ],
    note: 'First-year hall for 131 students. The gabled roof and dormers were added in 1991 over the original flat roof. South rooms look over the playing fields.',
  },
  gaultmanor: {
    brick: '#dcc7a2',
    roof: '#5d7d74',
    trim: '#efe9da',
    n: 2,
    fz: 1.9,
    h: 3.05,
    year: '2008',
    shutters: '#1f5b57',
    wings: [
      W(
        0,
        [
          [
            '119:d:113 120:d:80 121:b:64@.4/.5~ 122:d:78 102:E:237 106:d:82 107:b:62@.4/.5~ 108:d:82 109:s:116',
            '118A:S:113 117:d:82 116:b:64@.4/.5~ 115:d:79 114:L:238! 113:d:79 112:b:64@.4/.5~ 111:d:79 110A:S:118',
          ],
          [
            '217:d:113 218:d:81 219:b:64@.4/.5~ 220:d:78 200:L:235! 202:d:81 203:b:64@.4/.5~ 204:d:80 205:s:112',
            '216A:S:113 215:d:81 214:b:64@.4/.5~ 213:d:78 212:d:85 211:b:64@.4/.5~ 210:d:85 209:d:81 208:b:64@.4/.5~ 207:d:80 206A:S:118',
          ],
        ],
        { endA: 'win', endB: 'win', cw: 1.4 },
      ),
    ],
    portico: [24, -342.2, 34, -338],
    note: 'White-columned 73-bed hall opened in August 2008. Pairs of double rooms share a bathroom, with a lounge upstairs over the lobby.',
  },
  brush: {
    brick: '#e6d6ae',
    roof: '#6f9284',
    trim: STONE,
    n: 2,
    year: '2016',
    wings: [
      W(
        0,
        [
          [
            '101:d:91 103:d:90 105:d:90 112:d:90 113:d:90 115:d:92 117:K:100!',
            '102:d:92 104:d:89 106:b:60 107A:S:80 109:b:42 114:d:90 116:d:90 110:U:100',
          ],
          [
            '201:t:142 203:t:140 205:t:140 212:t:140 213:t:140 215:t:140 217:t:143',
            '202:t:142 204:t:142 206:b:106 207A:S:82 208:b:87 214:t:143 216:t:139 218:t:144',
          ],
        ],
        { endA: 'link', endB: 'link' },
      ),
    ],
    zones: [
      { part: 1, kind: 'lounge' },
      { part: 2, kind: 'lobby' },
    ],
    doors: [
      { at: [68, 94.6], w: 1.6 },
      { at: [68, 57.8], w: 1.6 },
    ],
    gables: [
      [0, 'M', 0.45, 7, 4.8],
      [0, 'P', 0.2, 4.4, 3.2],
      [0, 'P', 0.75, 4.4, 3.2],
    ],
    note: 'Opened in 2016 for 55 upper-class students, with doubles downstairs, lofted triples upstairs and a stone-walled patio.',
  },
  holden: {
    brick: CREAM,
    roof: SLATE,
    trim: STONE,
    n: 3,
    year: '1907',
    big: 1,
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
        { t0: 3.3, endA: 'link', endB: 'win' },
      ),
      W(1, [HOL_NORTH(1), HOL_NORTH(2), HOL_NORTH(3)], { t0: 3.3, endA: 'link', endB: 'door' }),
      W(
        2,
        [
          ['148S:L:85! 149:d:68 151:d:70 153:s:57 155:s:56 157:S:55 159:b:87', '148:L:85! 150:d:68 152:d:70 154:s:57 156:s:57 158:s:58 160:d:83'],
          ['251:d:78 253:d:78 255:d:80 257:b:112 259:S:54 263:d:85', '252:d:78 254:d:78 256:d:80 258:s:56 260:s:56 262:d:70 264:d:69'],
          ['345:d:75 347:d:72 349:d:80 355:b:113 359:S:53 357:d:87', '346:d:75 348:d:72 350:d:80 352:X:35 354:d:78 356:s:63 358:d:77'],
        ],
        { t0: 2.5, endA: 'link', endB: 'win' },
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
        kind: 'landing',
      },
    ],
    gables: [
      [0, 'P', 0.1, 5, 4],
      [0, 'P', 0.26, 5, 4],
      [0, 'P', 0.42, 5, 4],
      [0, 'P', 0.58, 5, 4],
      [0, 'M', 0.16, 4.4, 3.4],
      [0, 'M', 0.33, 4.4, 3.4],
      [0, 'M', 0.5, 4.4, 3.4],
      [2, 'P', 0.12, 4, 3.2],
      [2, 'P', 0.28, 4, 3.2],
      [2, 'P', 0.44, 4, 3.2],
      [2, 'P', 0.6, 4, 3.2],
      [2, 'M', 0.2, 4, 3.2],
      [2, 'M', 0.36, 4, 3.2],
      [2, 'M', 0.52, 4, 3.2],
      [2, 'M', 0.68, 4, 3.2],
      [1, 'P', 0.5, 5, 3.6],
      [1, 'M', 0.5, 5, 3.6],
    ],
    turrets: [
      [6.4, 90.6, 2.3, 14],
      [6.4, 98.6, 2.3, 17],
    ],
    note: "The largest residence hall: 268 students around a courtyard on Beall Avenue, named for the college's fourth president. The north wing was added in 1961. The twin octagonal turrets frame the front steps.",
  },
  kenarden: {
    brick: '#d8cba9',
    roof: '#92392d',
    trim: STONE,
    n: 3,
    year: '1911',
    wings: [
      W(
        0,
        [
          [
            '_:227 130:L:65! 137:S:63 141:d:90 140:d:87 139B:L:180! 156:S:41 155:d:80',
            '127:L:139! 133:s:78 134:b:33 136:d:84 142:d:72 143:d:74 145:b:64 149:d:81 150:s:59 151:b:63 153:d:73',
          ],
          [
            '230:d:74 221:L:156! 237:s:60 239B:S:43 242:d:101 241:d:102 238:L:87! 257:s:73 255:S:41 256:d:80',
            '231:d:93 233:b:49 235:d:80 236:d:71 243:s:53 244:d:77 245:s:57 247:b:62 250:d:83 251:s:54 252:b:70 254:d:68',
          ],
          [
            '327:d:72 319:L:160! 334:s:54 338:S:43 340:s:78 339:d:121 335:L:90! 352:s:70 353:S:41 351:d:78',
            '328:t:76 330:b:68 332:s:67 333:d:85 341:d:86 342:d:91 344:b:64 346:s:57 347:d:78 349:b:70 350:t:65',
          ],
        ],
        { endA: 'win', endB: 'win' },
      ),
      W(
        1,
        [
          [
            '124:d:50 123:d:78 122:s:50 118:d:68 117:d:70 115:b:70 111:d:78 110:s:57 109:b:65 106:d:70',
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
        { t0: 12.4, endA: 'link', endB: 'win' },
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
    gables: [
      ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((t) => [0, 'P', t, 2.7, 3]),
      ...[0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95].map((t) => [0, 'M', t, 2.7, 3]),
      ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((t) => [1, 'M', t, 2.7, 3]),
      ...[0.06, 0.17, 0.28, 0.39, 0.5, 0.61, 0.72, 0.83, 0.94].map((t) => [1, 'P', t, 2.7, 3]),
    ],
    note: 'Red-tiled lodge for 141 students, given by Mrs. John S. Kennedy and remodelled in 1991–92. It is built in sections, each with its own stair, hall and living room.',
  },
  luce: {
    brick: '#b5785a',
    roof: '#6d7378',
    trim: STONE,
    n: 3,
    year: '1990',
    // The end pavilions have two hallways each, with the bathrooms between them.
    wings: [
      W(
        0,
        [
          ['103:b:118 #:60 _:29', '102:L:93! 106:s:52 107:s:55'],
          ['203:b:118 215:X:60 _:29', '202:L:93! 206:s:52 207:s:55'],
          ['303:b:118 315:X:60 _:29', '302:Q:93! 306:s:52 307:s:55'],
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
          ['224:L:45! 225:s:55 226:d:60 227:d:62 228:b:30 229:d:60 231:L:45!', '216:S:50 220:d:62 221:b:30 222:d:62 233:d:62 232:s:54 219:S:50'],
          ['320:Q:45! 324:s:55 325:s:55 321:b:45 330:d:60 329:d:60 327:Q:45!', '318:S:50 322:d:60 323:d:66 328:b:40 332:s:52 331:s:52 319:S:50'],
        ],
        { endA: 'link', endB: 'link' },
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
          ['135:d:75 136:A:108', '_:25 #:44 127K:K:114'],
          ['249:s:53 248:s:53 244:L:77!', '_:25 #:44 245:b:114'],
          ['348:s:53 347:s:53 343:Q:77!', '_:25 #:44 344:b:114'],
        ],
        { t0: 0, t1: 11.4, off: 2.1, cw: 0.6, inner: 'M', endA: 'none', endB: 'none' },
      ),
    ],
    cells: [
      ...[1, 2, 3].flatMap((n) => [
        [n - 1, n + '05', 'd', 0, 5.7, -4.95, -1, 0, 3.2, 5.4, 0.9],
        [n - 1, n + '04', 'd', 0, 5.7, -1.7, -1, 0, 3.2, 5.4, -0.55],
        [n - 1, n + '11', 'd', 0, 5.7, 1.7, -1, 0, 3.2, 5.4, 0.55],
        [n - 1, n + '12', 'd', 0, 5.7, 4.95, -1, 0, 3.2, 5.4, -0.9],
      ]),
      [0, '132', 'd', 2, 11.4, -5.1, 1, 0, 3.35, 6.9, -0.9],
      [0, '131', 'd', 2, 11.4, -1.7, 1, 0, 3.35, 6.9, 0.55],
      [0, '136A', 'A', 2, 11.4, 3.4, 1, 0, 6.75, 6.9, 1.3],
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
      { in: 0, box: [16.2, -1.5, 18.2, 1.5], kind: 'link' },
      { in: 2, box: [0, -1.5, 1.6, 1.5], kind: 'link' },
    ],
    doors: [{ at: [40.5, 247.6], w: 1.6, glass: 1 }],
    glassParts: [3, 4],
    gables: [0, 1, 2].flatMap((p) => [
      [p, 'P', 0.2, 4, 3.4],
      [p, 'P', 0.5, 4, 3.4],
      [p, 'P', 0.8, 4, 3.4],
      [p, 'M', 0.2, 4, 3.4],
      [p, 'M', 0.5, 4, 3.4],
      [p, 'M', 0.8, 4, 3.4],
    ]),
    note: '98 students in language suites (Chinese, French, German, Spanish, Russian) and general housing, in three linked pavilions. The main lounge has a fireplace and a bay window on the garden side.',
  },

  // Academic and shared buildings: exteriors are measured, interiors are furnished impressions.
  kauke: {
    brick: '#dccb9c',
    roof: '#6b6a68',
    trim: '#dcd3bb',
    n: 2,
    h: 5.2,
    year: '1902',
    approx: 1,
    gothic: 1,
    wide: 1,
    fz: 1.75,
    arch: { x: -195.4, z0: -1, z1: 16.4, w: 4.6, h: 4.7 },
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
          ['K120:S:3.4 K122:C K124:C K126:O', 'K121:o:12.6 K123:E:3.4 K125:C K127:O'],
          ['K220:S:3.4 K222:C K224:C K226:O', 'K221:o:12.6 K223:O K225:C K227:O'],
        ],
        { endA: 'win', endB: 'win', cw: 1.3 },
      ),
      W(
        2,
        [
          ['K131:o:12.6 K133:E:3.4 K135:C K137:O', 'K130:S:3.4 K132:C K134:C K136:O'],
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
    turrets: [
      [-201, 15.6, 1.7, 21.8, 1],
      [-189.8, 15.6, 1.7, 21.8, 1],
    ],
    note: 'The symbol of the college, built in 1902 on the site of Old Main after the fire of 1901. The Delmar Archway dates from 1962. Each winter students gather to fill the arch with snow, hoping for a day without classes.',
  },
  mcgaw: {
    brick: '#e2ddd0',
    roof: '#cfc9bb',
    trim: '#d8d3c6',
    n: 1,
    h: 6,
    approx: 1,
    concrete: 1,
    slits: 1,
    // The floor falls 1.2 m towards the stage; the amount is an estimate.
    zones: [{ part: 0, kind: 'chapel', rake: { at: [-247, 61], sink: 1.2, r0: 7.5, r1: 27, door: [-232, 56.6] } }],
    doors: [
      { at: [-244.8, 98.4], w: 3, glass: 1 },
      { at: [-232, 56.6], w: 2.4, glass: 1 },
    ],
    note: 'Modernist white concrete chapel, half sunk into the hill. It hosts convocation, concerts and lectures, and holds the Davis Memorial Organ.',
  },
  lowry: {
    brick: '#cdb892',
    roof: '#c9c6bd',
    trim: '#8f8a7c',
    n: 2,
    h: 3.7,
    approx: 1,
    modern: 1,
    zones: [{ part: 0, kind: 'dining' }],
    doors: [
      { at: [15.4, -8], w: 3, glass: 1 },
      { at: [47, 19.6], w: 2.6, glass: 1 },
      { at: [78.7, -10], w: 3, glass: 1 },
    ],
    note: 'The student center: dining hall, bookstore, mail center, the WOO 91 radio station and The Alley.',
  },
  kittredge: {
    brick: BUFF,
    roof: '#5a3f38',
    trim: STONE,
    n: 1,
    h: 4.4,
    year: '',
    approx: 1,
    zones: [{ part: 0, kind: 'dining' }],
    doors: [
      { at: [70, -294.2], w: 2.2 },
      { at: [70, -261], w: 2.2 },
    ],
    wideWin: 1,
    note: 'The dining hall attached to Compton, with a view of the playing fields.',
  },
  gaultlib: {
    brick: CREAM,
    roof: COPPER,
    trim: STONE,
    n: 2,
    h: 4.6,
    approx: 1,
    zones: [
      { part: 0, kind: 'library' },
      { part: 1, kind: 'library' },
    ],
    doors: [{ at: [-85, 14], w: 2.4, glass: 1 }],
    big: 1,
    note: 'Built for Independent Study, the year-long senior project every Wooster student completes. Rows of private I.S. carrels.',
  },
  andrewslib: {
    brick: '#dccfae',
    roof: COPPER,
    trim: STONE,
    n: 2,
    h: 4.6,
    approx: 1,
    zones: [{ part: 0, kind: 'library' }],
    doors: [
      { at: [-57, 62], w: 2.8, glass: 1 },
      { at: [-85, 60], w: 2.4, glass: 1 },
    ],
    big: 1,
    note: 'The main library, connected to Gault Library on its north side.',
  },
  timken: {
    brick: '#ebe6d8',
    roof: COPPER,
    trim: '#f1ecdf',
    n: 1,
    h: 7,
    approx: 1,
    tall: 1,
    zones: [{ part: 0, kind: 'library' }],
    doors: [{ at: [-130, 92], w: 2.2 }],
    note: 'Frick Hall, the original college library, now the science library with a tall classical reading room.',
  },
  scot: {
    brick: '#c9a777',
    roof: '#4d5f5c',
    trim: STONE,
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
    glassWall: 1,
    note: 'Fieldhouse with an indoor track and courts under a solar roof.',
  },
  pec: {
    brick: '#c4a274',
    roof: '#d6d3ca',
    trim: STONE,
    n: 1,
    h: 8,
    approx: 1,
    zones: [{ part: 0, kind: 'gym' }],
    doors: [{ at: [54.5, -120], w: 3, glass: 1 }],
    blank: 1,
    note: 'Timken Gymnasium, home court of the Fighting Scots.',
  },
  ebert: {
    brick: CREAM,
    roof: SLATE,
    trim: STONE,
    n: 2,
    h: 5.8,
    approx: 1,
    big: 1,
    zones: [{ part: 0, kind: 'gallery' }],
    doors: [{ at: [-195, -81.7], w: 2.2 }],
    note: 'The old Severance Gymnasium, now studio art, art history and the college art museum.',
  },
  taylor: {
    brick: '#cdb98d',
    roof: SLATE,
    trim: STONE,
    n: 3,
    big: 1,
    gables: [
      [1, 'P', 0.15, 6, 4],
      [1, 'P', 0.85, 6, 4],
      [1, 'P', 0.5, 6, 3.4],
    ],
    doorsClosed: [[-313, 90.5]],
    note: 'Mathematics, physics, computer science and statistical and data sciences.',
  },
  scovel: {
    brick: '#d9cda8',
    roof: '#8d8f90',
    trim: STONE,
    n: 3,
    big: 1,
    gothic: 1,
    doorsClosed: [[-225.8, 158]],
    note: 'Earth sciences and philosophy. It faces Severance across the brick walk.',
  },
  severance: {
    brick: '#d9cda8',
    roof: '#77787a',
    trim: STONE,
    n: 3,
    big: 1,
    gothic: 1,
    doorsClosed: [[-167.3, 159]],
    note: 'Chemistry, named for Louis Severance. A red steel sculpture stands on the lawn opposite.',
  },
  williams: {
    brick: '#e3dcc6',
    roof: '#c9c9c4',
    trim: '#d5cfbd',
    n: 4,
    big: 1,
    modern: 1,
    doorsClosed: [[-170, 205]],
    note: 'The Ruth W. Williams Hall of Life Science: biology, biochemistry, neuroscience and environmental studies, with a glass corner on Pine Street.',
  },
  morgan: {
    brick: '#d8cdb2',
    roof: '#5f8a92',
    trim: STONE,
    n: 4,
    big: 1,
    modern: 1,
    doorsClosed: [[-220.6, 218]],
    note: 'Economics, business economics, psychology, education and information technology.',
  },
  freedlander: {
    brick: '#b8a27c',
    roof: '#6b6a68',
    trim: '#a08d6b',
    n: 1,
    h: 6,
    colonnade: [-296, 148, -271, 148],
    sign: ['FREEDLANDER THEATRE', -283.5, 147.8, 9.6],
    note: 'The campus theatre, fronted by tall brick piers on University Street.',
  },
  wishart: {
    brick: '#b9a581',
    roof: '#6b6a68',
    trim: '#a08d6b',
    n: 2,
    sign: ['WISHART HALL', -333, 141.3, 5],
    blank: 1,
    note: 'Communication studies, theatre and dance.',
  },
  scheide: {
    brick: '#cdb48c',
    roof: '#6f97a3',
    trim: STONE,
    n: 1,
    h: 4,
    wideWin: 1,
    doorsClosed: [[21, 142.6]],
    note: 'Music building with the Gault Recital Hall, on the corner of Beall and University.',
  },
  galpin: {
    brick: CREAM,
    roof: SLATE,
    trim: STONE,
    n: 3,
    big: 1,
    gothic: 1,
    doorsClosed: [[-262.8, -46.3]],
    note: 'Administration: the president, academic affairs and the business office.',
  },
  rubbermaid: { brick: '#d6c199', roof: SLATE, trim: STONE, n: 1, h: 3.4, doorsClosed: [[103, 104.2]], note: 'Marketing and communications.' },
  president: { brick: '#93543f', roof: '#a4593f', trim: '#e7e0d0', n: 2, note: "The President's Home." },
  alumni: { brick: '#cdb48c', roof: '#7a4a3c', trim: '#e7e0d0', n: 2, note: 'Alumni relations.' },
  admissions: { brick: '#c79a63', roof: '#6b4a3c', trim: STONE, n: 2, note: 'Where every campus tour starts.' },
  schoolhouse: {
    brick: '#9a4f3f',
    roof: '#5a5553',
    trim: '#e2d9c6',
    n: 3,
    big: 1,
    note: 'A former school turned loft-style residence, south of the main campus.',
  },
  westcottage: { brick: '#a5604a', roof: '#5a5553', trim: '#e7e0d0', n: 2, note: 'Student residence.' },
  miller: { brick: '#b9a88a', roof: '#4e5458', trim: '#efe9da', n: 2, note: 'Student residence.' },
  longbrake: { brick: '#cfae7d', roof: '#7d766c', trim: '#efe9da', n: 1, h: 3.1, note: 'Student wellness center.' },
  power: {
    brick: '#8d5a45',
    roof: '#6b6a68',
    trim: '#a98a70',
    n: 3,
    h: 5,
    chimney: [347, 100],
    note: 'Westinghouse Memorial Power Plant and its tall smokestack.',
  },
  stand: { brick: '#cfcac0', roof: '#b9b6ae', trim: '#b9b6ae', n: 1, h: 3, note: 'John P. Papp Stadium.' },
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
