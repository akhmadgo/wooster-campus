// Floor plans that are given room by room. Those of the three libraries are read off the maps the library publishes
// (libguides.wooster.edu/about). For Lowry and Ebert only the list of what is on each floor is known, for Lowry
// also photographs and renderings; where it stands is a guess.
// Metres in world coordinates: x east, z south. Rectangles are [x0, z0, x1, z1] with x0 < x1 and z0 < z1.
//
//   src      what the map says about the source of the plan
//   low      floors below the main one; floor numbers run from -low to n - 1
//   shafts   stairs and lifts: at, enter (side with the door), from and to (floors), glass
//   flights  a single straight flight from floor k up: at, up = the direction you climb
//   spirals  winding stairs from floor k up: c, r, a0, turn, see taylor-plan.js
//   levels   floor number -> { rooms, voids, foot, decks }
//     rooms  [number, name, rectangle, doors, options]
//            a door is 'side position width': 'E47.5' or 'S-71/2.4'; x = closed (staff only), g = glass leaf
//            options: glass = sides made of glass, wall / floor = finish, open = sides without a wall
//     voids  holes in the floor
//     foot   the floor, where it is smaller than the building
//     decks  [rectangle, height]: raised parts of a floor
//     see      1 / -1: this floor's furniture also shows from the floor above / below, over an opening
//     ct       height of the ceiling
//   boxes    rectangles that together cover the building, where its outline is not made of rectangles
//   outline  the parts of the building (campus.json) that make its outline, then
//   gaps     wide openings to the building next door: [x, z, width, floor]
//   pits     where the ground is cut away, for buildings with boxes and a lower level
import { CAFE_PLAN } from './cafe.js';
import { TAYLOR_PLAN } from './taylor-plan.js';
import { UG_PLAN } from './underground.js';

const YELLOW = '#e9c25a',
  STAFF = { staff: 1 },
  HONEY = '1.35,1.12,0.86';

export const PLANS = {
  kaukecafe: CAFE_PLAN,
  taylor: TAYLOR_PLAN,
  underground: UG_PLAN,
  andrewslib: {
    low: 2,
    shafts: [
      { num: 'N', at: [-73.5, 40.7, -68.6, 43.1], enter: 'W', from: -2, to: 2 },
      { num: '127', at: [-63, 57.8, -57.3, 60.3], enter: 'W', from: -1, to: 1 },
      { num: '152', at: [-81, 66, -77.6, 71], enter: 'N', from: -2, to: 2 },
      { num: 'S', at: [-70.7, 83.9, -65.5, 86.4], enter: 'E', from: -2, to: 2 },
      { lift: 1, at: [-68.4, 69.5, -65.6, 72.3], enter: 'N', from: -2, to: 2 },
    ],
    gaps: [
      [-71.6, 36.4, 6.4, 0],
      [-77.4, 36.4, 2, 1],
      [-77.5, 36.4, 1.8, 2],
      [-64.5, 36.4, 1.8, 2],
      [-75, 36.4, 2.2, -1],
    ],
    levels: {
      0: {
        rooms: [
          ['', 'Plant room', [-73.5, 43.1, -68.6, 45.5], '', STAFF],
          ['', 'The Cube', [-74.5, 45.5, -68.6, 59.5], 'E52.5/1.8g W52.5/1.8g', { glass: 'NESW', floor: 'greycarpet', type: 'C' }],
          ['158', 'Library offices', [-85, 36.4, -77.7, 45.4], 'E42x', STAFF],
          ['', 'Collaboration Room B', [-85, 45.4, -77.7, 50.7], 'E46.6g', { glass: 'E', wall: YELLOW, floor: 'greycarpet' }],
          ['', 'Collaboration Room A', [-85, 50.7, -77.7, 56.2], 'E54.9g', { glass: 'E', wall: YELLOW, floor: 'greycarpet' }],
          ['', 'Circulation staff area', [-74.8, 74.6, -65.6, 82.2], 'W80x', { staff: 1, wall: YELLOW }],
          ['', 'Writing Center', [-64.3, 65.5, -57, 78.7], 'W68/1.5g', { wall: '#efe3c4', floor: 'greycarpet' }],
          ['', 'Digital Studio', [-64.3, 78.7, -57, 91], 'W84.9/1.5g', { glass: 'W', floor: 'greycarpet' }],
          ['149', 'Library office', [-85, 71, -78, 75.2], 'E73.6x', STAFF],
          ['148', 'Library offices', [-85, 75.2, -78, 82.2], 'E79x', STAFF],
          ['144', 'Conference room', [-85, 82.2, -77.3, 86.5], 'E84.3g', { glass: 'E', floor: 'greycarpet' }],
          ['143', 'Library office', [-85, 86.5, -81, 91], 'E88.6x', STAFF],
          ['', 'Library offices', [-74, 86.4, -65.5, 91], 'W88.6x', STAFF],
        ],
      },
      1: {
        voids: [[-72.6, 59.6, -68.7, 67.2, 'NESW', 'glass']],
        rooms: [
          ['', 'Plant room', [-71, 36.4, -57, 40.6], 'S-64x', STAFF],
          ['', 'Group study', [-76, 36.4, -71, 40.6], 'S-74.8g', { glass: 'S', wall: YELLOW }],
          ['', 'Restrooms', [-70.7, 80.4, -65.5, 82.7], 'W81.5x E81.5x', STAFF],
        ],
      },
      2: {
        rooms: [
          ['', 'Carrel room', [-65.6, 36.4, -57, 42.5], 'S-61/1.4', {}],
          ['324', 'Halbedel Room', [-85, 83.4, -76.4, 91], 'N-79.2/1.5g', { wall: '#efe3c4', floor: 'greycarpet' }],
          ['', 'Restrooms', [-70.7, 80.4, -65.5, 82.7], 'W81.5x E81.5x', STAFF],
        ],
      },
      '-1': {
        rooms: [
          ['', 'Collection management', [-68, 36.4, -57, 57.8], 'W44.3x', STAFF],
          ['D', 'Longbrake study room D', [-74.5, 45.5, -68, 48.8], 'W47.2g', { glass: 'W', wall: YELLOW }],
          ['C', 'Longbrake study room C', [-74.5, 48.8, -68, 52.1], 'W50.5g', { glass: 'W', wall: YELLOW }],
          ['B', 'Longbrake study room B', [-74.5, 52.1, -68, 55.4], 'W53.8g', { glass: 'W', wall: YELLOW }],
          ['A', 'Longbrake study room A', [-74.5, 55.4, -68, 58.7], 'W57g', { glass: 'W', wall: YELLOW }],
          ['080', 'Global Engagement', [-85, 36.4, -77, 40.2], 'E38.6g', { glass: 'E', floor: 'greycarpet' }],
          ['', 'Bechtel Room', [-85, 40.2, -77, 47], 'E43.6/1.5g', { floor: 'greycarpet' }],
          ['', 'Longbrake Commons', [-85, 47, -77, 58.6], 'E50/1.8g E56/1.8g', { glass: 'E', floor: 'greycarpet' }],
          ['', 'Nesbitt Room', [-85, 58.6, -77, 63.4], 'E61.2/1.5g', { floor: 'greycarpet' }],
          ['E', 'Longbrake study room E', [-85, 64.6, -81.9, 73.3], 'N-83.4g', { wall: YELLOW }],
          ['', 'Studio A', [-64, 60.3, -57, 65.6], 'W63g', { glass: 'W', floor: 'greycarpet' }],
          ['', 'Digital Collections', [-64, 65.6, -57, 77], 'W71g', { glass: 'W', floor: 'greycarpet' }],
          ['', 'McCoy Lab', [-64, 77, -57, 86.6], 'W79/1.5g', { floor: 'greycarpet' }],
          ['', 'Staff lounge', [-64, 86.6, -57, 91], 'W88.6x', STAFF],
          ['', 'Special Collections', [-85, 73.3, -71, 91], 'N-74/1.8g', { glass: 'N', wall: '#e6dcc4', floor: 'greencarpet' }],
          ['', 'Restrooms', [-69.5, 75.5, -66.5, 81.7], 'E77x E80x', STAFF],
        ],
      },
      '-2': {
        rooms: [
          ['', 'Staff area', [-85, 36.4, -74.6, 49], 'E47x', STAFF],
          ['', 'Davis Room', [-85, 59.4, -75.5, 65], 'E62.2/1.5g', { glass: 'E' }],
          ['', 'Staff area', [-85, 73.9, -74, 91], 'E81x', STAFF],
          ['', 'Plant room', [-63, 57.8, -57, 60.3], 'W59x', STAFF],
        ],
      },
    },
  },
  gaultlib: {
    low: 1,
    shafts: [
      { num: '117', at: [-84.7, 1.8, -79.2, 4.4], enter: 'E', from: 0, to: 2 },
      { num: '109', at: [-73.4, 28.3, -70.6, 33.5], enter: 'N', from: -1, to: 1 },
      { lift: 1, at: [-78.5, 8.3, -75.7, 11.1], enter: 'E', from: -1, to: 2 },
    ],
    flights: [{ k: 2, at: [-71.8, 18, -70.2, 22.5], up: 'N' }],
    gaps: [
      [-71.6, 36.4, 6.4, 0],
      [-77.4, 36.4, 2, 1],
      [-77.5, 36.4, 1.8, 2],
      [-64.5, 36.4, 1.8, 2],
      [-75, 36.4, 2.2, -1],
    ],
    levels: {
      0: {
        see: 1,
        rooms: [
          ['', 'Library offices', [-65, 1.5, -59.8, 7], 'W5x', STAFF],
          ['103', 'Library office', [-65, 7, -59.8, 11.2], 'W9x', STAFF],
          ['', 'Restrooms', [-81.4, 8.3, -78.5, 11.1], 'S-80x', STAFF],
          ['107', 'Group study', [-67.6, 31.7, -63, 36.4], 'W33g', { wall: YELLOW }],
          ['108', 'Group study', [-67.6, 27, -63, 31.7], 'W30.4g', { wall: YELLOW }],
          ['112', 'Group study', [-79, 27, -75.5, 31.7], 'E29.4g', { wall: YELLOW }],
          ['113', 'Group study', [-79, 31.7, -75.5, 36.4], 'E34g', { wall: YELLOW }],
        ],
      },
      1: {
        voids: [[-73.4, 13, -68.2, 25, 'NESW', 'rail']],
        decks: [
          [[-59.7, 5.4, -57, 24.6], 0.32],
          [[-85, 5.4, -82.3, 24.6], 0.32],
        ],
        rooms: [
          ['', 'Restrooms', [-65, 1.5, -59.8, 4.6], 'W3.2x', STAFF],
          ['', 'Restrooms', [-81.4, 8.3, -78.5, 11.1], 'S-80x', STAFF],
        ],
      },
      2: {
        ct: 2.5, // the link has a lower roof
        rooms: [
          ['', 'Restrooms', [-81.4, 8.3, -78.5, 11.1], 'S-80x', STAFF],
          ['', 'Educational Resources Center', [-76.5, 27.8, -65.5, 36.4], 'N-71/1.8g', { glass: 'NEW', floor: 'greycarpet' }],
        ],
      },
      3: {
        foot: [[-77.5, 8.5, -64.5, 18]],
        ct: 2.36,
        rooms: [
          ['', "The crow's nest", [-77.5, 8.5, -64.5, 18], 'S-71/1.6o', { floor: 'greencarpet' }],
          ['', '', [-71.8, 18, -70.2, 22.5], '', { open: 'N', shaft: 1 }],
        ],
      },
      '-1': {
        rooms: [
          // APEX. The library's map gives the order and the sides, not the sizes; office numbers are from the staff list.
          ['', 'Plant room', [-85, 1.5, -79, 5], '', STAFF],
          ['', 'Restroom', [-79, 1.5, -74.6, 5], 'S-76.8x', STAFF],
          ['005', 'Registrar', [-85, 5, -79, 12.4], 'S-81/1.5g', { glass: 'S', wall: YELLOW, floor: 'greycarpet' }],
          ['034', 'Experiential Learning', [-74.6, 1.5, -63.3, 6.8], 'S-68/1.5g', { glass: 'S', floor: 'greycarpet' }],
          ['036', 'Dean of APEX', [-63.3, 1.5, -57, 6.8], 'S-62x', STAFF],
          ['', 'APEX offices', [-71.4, 9, -66.6, 11.6], 'S-69x', STAFF],
          ['', 'Plant room', [-73.6, 9, -71.4, 11.6], '', STAFF],
          ['033', 'Entrepreneurship and Career Planning', [-63.3, 6.8, -57, 27], 'W10.4/1.5g W20.6/1.5g', { glass: 'W', floor: 'greycarpet' }],
          ['', 'Restroom', [-72.4, 16.2, -66.6, 19.2], 'W17.6x', STAFF],
          ['', 'Testing rooms', [-72.4, 19.2, -66.6, 26.6], 'W22.9g', { floor: 'greycarpet' }],
          ['002', 'Academic Resource Center', [-85, 18.4, -77, 27], 'E22.6/1.5g', { glass: 'E', floor: 'greycarpet' }],
          ['044', 'Academic Advising', [-79, 27, -76.3, 36.4], 'E31.5g', { glass: 'E', floor: 'greycarpet' }],
          ['032', 'APEX staff offices', [-67.6, 27, -63, 36.4], 'W31x', STAFF],
        ],
      },
    },
  },
  timken: {
    low: 0,
    shafts: [
      { num: 'C', at: [-127.9, 73.2, -125.3, 78], enter: 'S', from: 0, to: 2 },
      { lift: 1, at: [-135, 74.5, -132.3, 77.5], enter: 'S', from: 0, to: 2 },
    ],
    flights: [
      { k: 1, at: [-148, 89, -143.6, 90.3], up: 'W' },
      { k: 1, at: [-116.3, 89, -111.9, 90.3], up: 'E' },
    ],
    levels: {
      0: {
        rooms: [
          ['', 'Restrooms', [-125.3, 73.2, -121, 78], 'S-124.3x S-122x', STAFF],
          ['118', 'Computer lab', [-150.5, 79.5, -140.3, 92], 'E85.2/1.5g', { floor: 'greycarpet', type: 'C' }],
          ['116', 'Library offices', [-140.3, 86.7, -131.5, 92], 'E88.2x', STAFF],
          ['114', 'Library office', [-128.4, 86.6, -120.5, 92], 'W88.2x', STAFF],
          ['110', 'Group study', [-120.5, 79.5, -115.4, 86.6], 'W84.6g', { wall: YELLOW, floor: 'greycarpet' }],
          ['', 'Plant room', [-120.5, 86.6, -109.4, 92], '', STAFF],
          ['', 'Plant room', [-115.4, 79.5, -109.4, 86.6], '', STAFF],
        ],
      },
      1: {
        see: 1,
        rooms: [
          ['204', 'Group study', [-116, 72.4, -111, 77], 'W75.5g', { wall: YELLOW, floor: 'greycarpet' }],
          ['', 'Reading Room', [-150.5, 79.5, -109.4, 92], 'N-143.6/3.4o N-131.4/4o N-117/3.4o', { wall: '#a9c4b9', type: 'L', floor: 'carpet', floorK: '2.1,1.85,1.5' }],
        ],
      },
      2: {
        ct: 3.08,
        see: -1,
        voids: [
          [-142.6, 79.5, -117.4, 92, '', ''],
          [-148, 88.6, -142.6, 92, '', ''],
          [-117.4, 88.6, -111.9, 92, '', ''],
        ],
        rooms: [
          ['303', 'Group study', [-116, 72.4, -111, 77], 'W75.5g', { wall: YELLOW, floor: 'greycarpet' }],
          ['', 'Reading room lofts', [-150.5, 79.5, -109.4, 92], '', { wall: '#a9c4b9', type: 'Z', floor: 'carpet', floorK: '2.1,1.85,1.5', panes: [[-141, -136], [-133.6, -129.4], [-123, -118.6]] }],
        ],
      },
    },
  },
  // Lowry stands on a slope: the lower level is under ground in the south and west and level with the lawn in the north and east.
  lowry: {
    src: 'The outside is measured. What each floor holds, and much of its look, follows the college’s pages, photographs and renderings. No floor plan is published, so where the rooms stand is a guess.',
    low: 1,
    outline: [0],
    boxes: [
      [15.6, -21.3, 78.6, 0.55],
      [15.45, 0.55, 76.65, 6.9],
      [27.2, 6.9, 76.6, 9.48],
      [29.62, 9.48, 76.6, 11.9],
      [29.6, 11.9, 64.45, 19.5],
      [16.7, -23.45, 64.22, -21.3],
      [19.3, -25.1, 64.22, -23.45],
      [23, -27.2, 31, -25.1],
      [58.46, -27.12, 64.24, -25.1],
    ],
    pits: [
      [15.62, -20.5, 78.52, 0.54],
      [15.45, 0.54, 76.65, 6.84],
      [27.24, 6.84, 76.58, 9.46],
      [29.68, 9.46, 76.56, 11.84],
      [29.6, 11.84, 64.42, 19.33],
      [16.8, -23.4, 64.18, -20.5],
      [64.18, -21.25, 78.6, -20.5],
      [24.4, -28.1, 30.94, -23.4],
      [30.94, -24.95, 58.48, -23.4],
      [58.48, -27.1, 64.2, -23.4],
    ],
    shafts: [
      { num: 'West', at: [28, -2, 34, 1.2], enter: 'W', from: -1, to: 1 },
      { num: 'East', at: [66, 2.6, 72, 5.8], enter: 'E', from: -1, to: 1 },
      { lift: 1, at: [34, -2, 36.8, 1.2], enter: 'N', from: -1, to: 1 },
    ],
    levels: {
      '-1': {
        ct: 3,
        decks: [[[60.6, 11, 64.4, 18.4], 0.3]], // the stage in The Alley
        rooms: [
          ['', 'Plant room', [15.4, -28.5, 24.5, 6.9], '', STAFF],
          ['', "MacLeod's coffee bar", [30, -19.5, 44, -11.5], '', { open: 'N', type: 'C', floor: 'grey', floorK: HONEY }],
          ['', "MacLeod's store", [44, -19.5, 60, -11.5], 'N52/2.4o', { glass: 'NE', type: 'C', floor: 'grey', floorK: HONEY }],
          ['', 'Mayer Bookstore', [64.2, -21.3, 78.6, -12.6], 'S68/1.8g', { glass: 'SW', floor: 'greycarpet', type: 'C' }],
          ['', 'Mail and Package Center', [64.2, -7, 78.6, 0.5], 'N68/1.8g', { glass: 'N', floor: 'vct', type: 'C' }],
          ['', 'Restrooms', [30, -11.5, 38, -4.6], 'S32x S36x', STAFF],
          ['', 'Stores', [38, -11.5, 60, -4.6], 'S49x', STAFF],
          ['', 'Breakout room', [37.4, -1.2, 41.9, 3.6], 'S38.4g', { glass: 'S', wall: '#cfd8c4', floor: 'greycarpet' }],
          ['G42', 'Breakout room', [41.9, -1.2, 46.4, 3.6], 'S42.9g', { glass: 'S', floor: 'greycarpet' }],
          ['G43', 'Breakout room', [46.4, -1.2, 50.9, 3.6], 'S47.4g', { glass: 'S', wall: '#e0b9a4', floor: 'greycarpet' }],
          ['G44', 'Breakout room', [50.9, -1.2, 55.4, 3.6], 'S51.9g', { glass: 'S', floor: 'greycarpet' }],
          ['G45', 'Breakout room', [55.4, -1.2, 59.9, 3.6], 'S56.4g', { glass: 'S', wall: YELLOW, floor: 'greycarpet' }],
          ['', 'The Alley', [29.6, 6.5, 64.4, 19.5], 'N35/1.8g N58/1.8g', { glass: 'N', floor: 'grey', floorK: HONEY, type: 'C' }],
          ['', 'WOO 91 radio', [64.4, 5.8, 76.6, 11.9], 'N74.4/1.1g', { floor: 'greycarpet', wall: '#d8d2c4', type: 'C' }],
        ],
      },
      0: {
        ct: 3.4,
        see: 1, // through the opening over the lobby
        rooms: [
          ['', 'Kitchen', [38.5, -13, 62, -1.5], 'S60x', STAFF],
          ['', 'Servery', [38.5, -1.5, 62, 7.2], 'W3/2.6o S43/3.4o S57/3.4o E3/2.6o', { floor: 'terrazzo', type: 'C' }],
          ['', 'Restrooms', [33, -13, 38.5, -7.6], 'W-11.6x W-9x', STAFF],
        ],
      },
      1: {
        ct: 3.2,
        voids: [[15.72, -19, 22.6, 2.6, 'NES', 'rail']], // over the Brush Lobby
        rooms: [
          ['', 'Dean of Students', [31, -25.1, 44.5, -17.6], 'S37.7/1.5g', { glass: 'S', wall: '#e9e2cf', floor: 'greycarpet', type: 'C' }],
          ['', 'Residence Life and Student Activities', [44.5, -25.1, 58.46, -17.6], 'S51.5/1.5g', { glass: 'S', floor: 'greycarpet', type: 'C' }],
          ['', 'Center for Diversity and Inclusion', [62, -21.3, 78.6, -10.6], 'W-15/1.6g', { glass: 'W', wall: '#e6c98f', floor: 'greycarpet', type: 'C' }],
          ['', 'Meeting room', [29.6, 11.9, 41, 19.5], 'N38/1.5g', { glass: 'N', wall: '#cfd8c4', floor: 'greycarpet' }],
          ['', 'Meeting room', [41, 11.9, 52.6, 19.5], 'N46.8/1.5g', { glass: 'N', floor: 'greycarpet' }],
          ['', 'Student organizations', [52.6, 11.9, 64.45, 19.5], 'N55.5/1.5g', { glass: 'N', wall: '#e0b9a4', floor: 'greycarpet', type: 'C' }],
          ['', 'Offices', [40.5, -6.6, 58, -3.5], 'E-5x', STAFF],
          ['', 'Restrooms', [40.5, -3.5, 58, 0.6], 'S44x S54x', STAFF],
        ],
      },
    },
  },
  ebert: {
    low: 0,
    outline: [0, 1, 2, 3],
    boxes: [
      [-215.3, -105.5, -175.2, -85.3],
      [-199.8, -85.3, -190.2, -81.7],
      [-198.5, -114, -191.5, -105.5],
      [-215.3, -119.5, -174.9, -114],
      [-211, -122.3, -179.3, -119.5],
      [-204.5, -125.7, -186, -122.3],
      [-200, -127.2, -191, -125.7],
    ],
    shafts: [
      { num: 'South', at: [-200.4, -100.6, -197.2, -92.6], enter: 'S', from: 0, to: 1 },
      { num: 'North', at: [-190.4, -120.9, -182.4, -117.7], enter: 'W', from: 0, to: 1 },
      { lift: 1, at: [-192.6, -97.6, -189.6, -94.6], enter: 'W', from: 0, to: 1 },
    ],
    levels: {
      0: {
        rooms: [
          ['', 'Sussel Gallery', [-215.3, -105.5, -200.4, -85.3], 'E-88.5/2.2o', { floor: 'walnut', type: 'C', wall: '#f6f4ef' }],
          ['', 'Morgan Gallery', [-189.6, -105.5, -175.2, -85.3], 'W-88.5/2.2o', { floor: 'walnut', type: 'C', wall: '#f6f4ef' }],
          ['', 'Museum office', [-200.4, -105.5, -197.2, -100.6], 'E-102x', STAFF],
        ],
      },
      1: {
        rooms: [
          ['', 'Painting studio', [-215.3, -105.5, -200.4, -85.3], 'E-88.5/1.8g', { type: 'C' }],
          ['', 'Drawing studio', [-189.6, -105.5, -175.2, -92.6], 'W-94/1.4', { type: 'C' }],
          ['', 'Seminar room', [-189.6, -92.6, -175.2, -85.3], 'W-88.5/1.4', { type: 'C', wall: '#dfe3dc' }],
          ['', 'Store', [-200.4, -105.5, -189.6, -100.6], 'S-195x', STAFF],
          ['', 'Store', [-198.6, -116.4, -191.4, -114], 'N-195x', STAFF],
        ],
      },
    },
  },
};
export const DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const within = (q, x, z, m = 0) => x > q[0] - m && x < q[2] + m && z > q[1] - m && z < q[3] + m;
export { within };

// 'E47.5/1.8g' -> side, position, width, flags
export const doorsOf = (s) =>
  s
    .split(' ')
    .filter(Boolean)
    .map((q) => {
      const [, side, u, w, f] = /^([NESW])(-?[\d.]+)(?:\/([\d.]+))?([xgo]*)$/.exec(q);
      return { side, u: +u, w: +(w || 0.95), closed: f.includes('x'), glass: f.includes('g'), bare: f.includes('o') };
    });
// A door in the middle of one side of a rectangle: where it is, and which way it leads in
const entry = (q, side, u) => {
  const [dx, dz] = DIR[side],
    m = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2],
    c = [dx ? (dx > 0 ? q[2] : q[0]) : m[0], dz ? (dz > 0 ? q[3] : q[1]) : m[1]],
    dv = [-dx, -dz];
  return { c, dv, du: [dv[1], -dv[0]], W: dx ? q[3] - q[1] : q[2] - q[0], D: dx ? q[2] - q[0] : q[3] - q[1], dx: 0, at: u };
};

// The rectangles a building is made of
export const boxes = (b) => (b.boxes ??= b.plan.boxes || b.data.parts.map((q) => {
  const X = q.p.map((p) => p[0]),
    Z = q.p.map((p) => p[1]);
  return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
}));
export function addPlan(b) {
  const P = (b.plan = PLANS[b.key]);
  b.low = P.low;
  if (P.src) b.src = P.src;
  b.sink = P.low * b.h;
  for (const s of P.shafts)
    for (let k = s.from; k <= s.to; k++) {
      const R = {
        num: s.num || 'lift',
        type: s.lift ? 'V' : 'S',
        floor: k,
        y: b.f0 + k * b.h,
        base: k === s.from,
        last: k === s.to,
        side: 1,
        plan: 1,
        at: s.at,
        enter: s.enter,
        ...entry(s.at, s.enter),
      };
      b.rooms.push(R);
      if (!s.lift) b.stairs.push(R);
    }
  for (const k in P.levels)
    for (const [num, name, q, doors, o = {}] of P.levels[k].rooms) {
      const d = doorsOf(doors);
      if (!name) continue;
      b.rooms.push({
        num,
        name,
        type: o.kind || (o.staff ? 'Z' : o.type === 'C' || o.type === 'L' || o.type === 'Z' ? o.type : 'Q'),
        staff: o.staff,
        floor: +k,
        y: b.f0 + k * b.h,
        side: 1,
        plan: 1,
        at: q,
        ...entry(q, d[0]?.side || 'S'),
      });
    }
  for (const [x, z, w, k] of P.gaps || []) b.doorAt.push({ p: [x, z], w, floor: k, gap: 1 });
}
// Windows of two buildings that touch look at each other; take those out.
export function trimPlan(b) {
  if (!b.plan?.gaps) return;
  for (const s of b.segs)
    if (Math.abs(s.a[1] - 36.4) < 0.2 && Math.abs(s.b[1] - 36.4) < 0.2)
      s.open = s.open.filter((o) => {
        const x = s.a[0] + s.d[0] * o.u;
        return o.type !== 'win' || x < -80 || x > -62;
      });
}
// How high the floor is at a point, floor by floor. See floorsAt in layout.js.
export function planFloors(b, x, z, out) {
  const P = b.plan,
    H = b.h;
  for (let k = -b.low; k < b.n; k++) {
    const L = P.levels[k],
      y = b.f0 + k * H;
    if (L?.area && !L.area.some((q) => within(q, x, z, 0.02))) {
      out.push(y); // under the roof of a lower part
      continue;
    }
    if (L?.foot && !L.foot.some((q) => within(q, x, z, 0.1))) {
      // under the roof: nothing to stand on, but the camera must stay below it
      if (!L.rooms.some((r) => r[4]?.shaft && within(r[2], x, z))) out.push(y);
      continue;
    }
    if (P.shafts.some((s) => !s.lift && k >= s.from && k <= s.to && within(s.at, x, z))) continue;
    if (L?.voids?.some((q) => within(q, x, z))) continue;
    if (P.flights?.some((f) => f.k === k - 1 && within(f.at, x, z))) continue;
    out.push(y + (L?.decks?.find((d) => within(d[0], x, z))?.[1] || 0));
  }
  for (const f of P.flights || [])
    if (within(f.at, x, z)) out.push(b.f0 + (f.k + climb(f, x, z)) * H);
  for (const s of P.spirals || []) {
    const px = x - s.c[0],
      pz = z - s.c[1];
    if (Math.hypot(px, pz) > s.r + 0.03) continue;
    // one place can lie under several turns
    for (let a = Math.atan2(pz, px) - 4 * Math.PI; a <= s.a0 + s.turn + 1e-9; a += 2 * Math.PI) if (a >= s.a0) out.push(b.f0 + (s.k + (a - s.a0) / s.turn) * H);
  }
}
export const climb = (f, x, z) => {
  const [a, c, e, g] = f.at,
    t = { N: (g - z) / (g - c), S: (z - c) / (g - c), E: (x - a) / (e - a), W: (e - x) / (e - a) }[f.up];
  return Math.max(0, Math.min(1, t));
};

// Collision lines for an outside wall with doors and passages on several floors
export function planWalls(s, solid) {
  const way = s.open.filter((o) => o.type !== 'win' && !o.closed),
    P = (u) => [s.a[0] + s.d[0] * u, s.a[1] + s.d[1] * u],
    cuts = [...new Set([0, s.L, ...way.flatMap((o) => [o.u - o.w / 2, o.u + o.w / 2])])].sort((p, q) => p - q);
  for (let i = 0; i < cuts.length - 1; i++) {
    const [a, c] = [cuts[i], cuts[i + 1]],
      here = way.filter((o) => Math.abs(o.u - (a + c) / 2) < o.w / 2).sort((p, q) => p.y0 - q.y0);
    if (!here.length) solid(...P(a), ...P(c), -1e3, s.y1, s.n);
    let y = -1e3;
    for (const o of here) {
      solid(...P(a), ...P(c), y, o.y0 - 0.05);
      y = o.y1 - 0.3;
    }
    if (here.length) solid(...P(a), ...P(c), y, s.y1);
  }
}
