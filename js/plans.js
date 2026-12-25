// Floor plans, facade styles and guide notes for each campus building.
//
// Room lists are transcribed from the college's published residence-hall layouts.
// A wing runs along a building part's centre line, from its west or north end.
//   P = rooms on the south or west side of the hallway, M = rooms on the north or east side.
//   Room = "number:type" with an optional ":width in metres".
// Types: s single, d double, t triple, b bathroom, L lounge, K kitchen, S stairs, V lift, E entrance,
//        o open lobby, U laundry, O office, X storage, G games room, D dining, C classroom, Q quiet room, A staff apartment

const W = (part, floors, o = {}) => ({ part, floors: floors.map((f) => ({ P: f[0].split(' '), M: f[1].split(' ') })), ...o });
const renum = (f, n) => f.map((s) => s.replace(/(^| )(\d)(\d\d)/g, (m, a, b, c) => a + n + c));

const BUFF = '#cfa56c',
  CREAM = '#e0d3b0',
  STONE = '#d9d2c0';
const SLATE = '#5d6066',
  RED = '#7d3a30',
  BROWN = '#5c463e',
  COPPER = '#7ea595';

const ARM2 = [
  '220:b 222:s 223:s 224:s 225:s 226:b:3 227:s 228:s 229:s 230:d 231:L:6 232:d 233:s 234:s 235:s 236:b',
  '201:S 202:s 203:s 204:s 205:s 206:s 207:S 208:s 209:s 210:s 211:b 212:S 213:V 214:s 215:s 216:s 217:s 218:S',
];
const STE2 = [
  '215:b 217:d 218:d 219:d 214:L:6 220:b 221:s 222:d 223:d 224:b',
  '201:S 202:s 203:s 204:s 205:s 206:S 207:V 209:s 210:s 211:s 212:s 213:S',
];
const AND2 = ['211:S 210:d 208:d 207:L 206:d 205:s 204:d 202:S', '225:b:6 222:d 221:d 219:d 218:d 217:d 216:d 215:d'];
const BAB2 = [
  '201:d 203:d 205:s 207:s 209:s 211:s 213:s 215:L 217:s 219:s 221:s 223:s 225:s 227:s 229:d 231:d',
  '200:S 202:d 204:d 206:b 210:d 212:S 216:d 218:s 220:d 222:d 226:b 230:d 234:S',
];
const BIS2 = [
  '201:b 205:s 207:s 209:s 211:b 213:s 215:s 217:s 219:s 221:s 223:s 225:s 227:s 229:b',
  '200:S 202:s 204:s 206:s 208:s 210:S 212:s 214:s 216:s 218:s 220:S 222:V 224:s 226:s 228:s 230:s 232:S',
];
const WAG2 = [
  '226:d 224:d 222:s 220:s 218:d 216:d 214:d 212:d 210:d 208:d 206:d 204:d 202:s 200V:V',
  '227:S 225:s 223:s 221:d 219:d 217:d 215:d 213:b:3 211:b 207:d 205:d 203:d 201:d 200:S',
];
const HN = ['122:X 120:d 118:d 116:d 114:s 112:b 108:b 106:d 104:d 102:s', '121:S 119:d 117:d 115:d 113:d 111:d 109:d 107:d 105:d 103:d 101:S'];
const KN2 = ['221:o:12 237:s 239:S 242:d 241:d 238:L 257:s 255:S 256:d', '231:d 233:b 235:d 236:d 243:s 244:d 245:s 247:b 250:d 251:s 252:b 254:d'];
const KW2 = ['228:b 225:d 218:d 217:d 216:s 214:b 211:d 210:s 209:b 206:d', '221A:L 224:s 222:S 219:d 220:d 201:L 204:s 200:S 205:d'];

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
          ['116:S 114:d:3.6 113:s:2.9 110:b:2.2 109:o:11 105:X:2.6 104:d 102:S', '130:b:6 126:E:2.6 125:L:11 123:E:2.6 122:d 121:d'],
          AND2,
          renum(AND2, 3),
        ],
        { endA: 'solo', endB: 'solo' },
      ),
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
            '118:b 121:A:7 124:s 125:b 127:K:9 128:s 129:s 130:s 131:s 132:E:2.4 133:s 134:b',
            '101:S 102:s 103:s 104:s 105:s 106:s 107:S 108:s 109:L:9 110:S 111:V 112:s 113:s 114:s 115:s 116:S',
          ],
          ARM2,
          renum(ARM2, 3),
          renum(ARM2, 4),
        ],
        { endA: 'win', endB: 'win' },
      ),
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
          ['114:b 115:A:7 117:O 119:b:3 120:d 109K:K 109D:E:6', '101:S 102:s 103:s 104:s 105:s 106:S 122:V 108:s 109:L 110:S'],
          STE2,
          renum(STE2, 3),
          renum(STE2, 4),
        ],
        { endA: 'win', endB: 'win' },
      ),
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
            '101:b 103:K 105:L 105E:E:3 107:b 111:K 113:L 113E:E:3 115:b 117:L 117E:E:3 119:K',
            '100:S 102:s 104:G 106:S 108:s 110:G 114:S 114V:V 116:G 120:s 122:S',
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
            '100:O 101:O 106B:D:12 107:b:2.4 109:O 112A:E:4 111:O 113:A:6 117:s 119:d 121:d',
            '100B:S 103:O 104:O 106:D 108:S 110:L:10 112:O 114:d 116:b 120:d 122:d 123:S',
          ],
          BAB2,
          renum(BAB2, 3),
        ],
        { endA: 'win', endB: 'win' },
      ),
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
          ['118A:L:7 106:A:7 104:d 102:O', '115:L 113:s 109:b 107:d 105:d 103:d 101:S'],
          ['216:d 214:s 212:d 210:d 208:d 206:s 204:d 202:s', '217:d 215:d 213:b 211:d 209:d 207:d 205:S 203:d'],
          ['312:d 310:s 308:d 306:d 304:d 302:s', '313:d 311:d 309:b 307:d 305:d 303:d 301:S'],
        ],
        { t0: 14, endA: 'link', endB: 'win' },
      ),
      W(
        1,
        [
          ['121:d 125:b 127:d 129:d 133:S', '118:L 124:d 126:d 128:d 130:d'],
          ['225:d 229:b 233:d 235:d 239:S', '228:d 230:d 232:d 234:d 236:d'],
          ['321:d 325:b 329:d 331:d 335:S', '324:d 326:d 328:d 330:d 332:d'],
        ],
        { t0: 12.5, endA: 'link', endB: 'door' },
      ),
    ],
    zones: [
      {
        poly: [
          [8.3, -281.5],
          [15, -287.8],
          [29, -287.8],
          [29, -274.2],
          [22.7, -269],
          [8.3, -269],
        ],
        kind: 'lobby',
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
            '132:o:8.4 118:A:7 116:d 114:d 112:d 110:d 108:d 106:d 104:d 102:s 100V:V',
            '125:S 123:E:4.4 121:d 119:d 117:d 115:d 113:b:3 111:b 107:d 105:d 103:d 101:d 100:S',
          ],
          WAG2,
          renum(WAG2, 3),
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
          ['119:d 120:d 121:b:2.4 122:d 102:E:7 106:d 107:b:2.4 108:d 109:s', '118A:S 117:d 116:b:2.4 115:d 114:L:8 113:d 112:b:2.4 111:d 110A:S'],
          [
            '217:d 218:d 219:b:2.4 220:d 200:L:7 202:d 203:b:2.4 204:d 205:s',
            '216A:S 215:d 214:b:2.4 213:d 212:d 211:b:2.4 210:d 209:d 208:b:2 207:d 206A:S',
          ],
        ],
        { endA: 'win', endB: 'win' },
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
          ['101:d 103:d 105:d 112:d 113:d 115:d', '102:d 104:d 106:S 108:b 114:d 116:d'],
          ['201:t 203:t 205:t 212:t 213:t 215:t 217:t', '202:t 204:t 206:S 208:b 214:t 216:t 218:t'],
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
          ['123:d 125:s 127:d 129:s 131:d 133:s 137:A:8 139:E:4 141:O 143:L:5', '124:s 126:s 128:d 130:s 132:d 134:s 136:d 138:b 142:S 146:o:11'],
          [
            '223:d 225:s 227:d 229:s 231:d 233:s 235:d 237:s 239:d 241:d 243:s 245:d 247:d',
            '224:d 226:s 228:d 230:s 232:d 234:s 236:d 238:b 242:S 249:o:11',
          ],
          [
            '323:d 325:s 327:d 329:s 331:d 333:s 335:d 337:s 339:d 341:d 343:s 345:d 347:d',
            '324:d 326:s 328:d 330:s 332:d 334:s 336:d 338:b 342:S 349:o:11',
          ],
        ],
        { t0: 3.3, endA: 'link', endB: 'win' },
      ),
      W(1, [HN, renum(HN, 2), renum(HN, 3)], { t0: 7.2, endA: 'link', endB: 'door' }),
      W(
        2,
        [
          ['149:L 151:d 153:s 155:s 157:S 159:b', '148:L 150:d 152:d 154:s 156:s 158:s 160:d'],
          ['251:d 253:d 255:d 257:b 259:S 263:d', '252:d 254:d 256:d 258:s 260:s 262:d 264:d'],
          ['351:d 353:d 355:d 357:b 359:S 363:d', '352:d 354:d 356:d 358:s 360:s 362:d 364:d'],
        ],
        { t0: 2.5, endA: 'link', endB: 'win' },
      ),
    ],
    zones: [
      {
        poly: [
          [12.3, 45],
          [19.5, 45],
          [19.5, 56.6],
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
            '128:o:12 130:L:4 137:S 141:d 140:d 139B:L 157:s 156:S 155:d',
            '127:L:9 133:s 134:b:2.4 136:d 142:d 143:d 145:b 149:d 150:s 151:b:3 153:d',
          ],
          KN2,
          renum(KN2, 3),
        ],
        { endA: 'win', endB: 'win' },
      ),
      W(
        1,
        [
          ['124:d 123:d 122:s 118:d 117:d 115:b 111:d 110:s 109:b 106:d', '121:L 129A:s 129:S 119:s 120:d 101:L 104:s 100:S 105:s'],
          KW2,
          renum(KW2, 3),
        ],
        { t0: 12.4, endA: 'link', endB: 'win' },
      ),
    ],
    doors: [
      { room: '130', w: 1.7, main: 1 },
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
    wings: [
      W(
        0,
        [
          ['111:d 112:d 109:L 110:b 113:s 114:s', '104:d 105:d 102:L 103:b 106:s 107:s'],
          ['211:d 212:d 209:L 210:b 213:s 214:s', '204:d 205:d 202:L 203:b 206:s 207:s'],
          ['311:d 312:d 309:Q 310:b 313:s 314:s', '304:d 305:d 302:Q 303:b 306:s 307:s'],
        ],
        { endA: 'win', endB: 'link' },
      ),
      W(
        1,
        [
          ['123:L:12 124:Q:5', '116:S 119:d 121:E:3 125:Q'],
          ['224:L 225:s 226:d 227:d 229:d', '216:S 220:d 221:b 222:d 233:d 232:s'],
          ['324:s 325:s 326:b 330:d 329:d', '316:S 322:d 323:d 328:b 332:s 331:s'],
        ],
        { endA: 'link', endB: 'link' },
      ),
      W(
        2,
        [
          ['135:d 127K:K 136:A:7', '126:S 134:s 133:s 129:L 132:d'],
          ['249:s 248:s 244:L 245:b 247:d', '219:S 242:s 241:s 237:L 240:d'],
          ['349:s 348:s 344:Q 345:b 347:d', '319:S 342:s 341:s 337:Q 340:d'],
        ],
        { endA: 'link', endB: 'win' },
      ),
    ],
    zones: [
      { part: 3, kind: 'link' },
      { part: 4, kind: 'link' },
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
    zones: [{ part: 0, kind: 'chapel' }],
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
