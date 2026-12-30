// Taylor Hall, room by room. The format is explained in library-plans.js.
// Where the numbered rooms, the hallways, both stairs, the lift and the restrooms of the first floor are follows the maps the
// physics department drew for its Science Days (physics.wooster.edu, 2009, 2022, 2023, 2026); walls are moved by up to 1.5 m so
// that they meet the outside between two windows. Other room numbers come from the college's classroom and staff pages.
// Rooms without a number, and which lab stands where, are guesses. The third floor lies under the roof.
const RUG = 'greycarpet',
  CREAM = '#ece2c6',
  stairs = [
    { num: 'West', at: [-326.3, 73.8, -322.1, 80.6], enter: 'S', from: -1, to: 2 },
    { num: 'East', at: [-301.9, 56.8, -298.3, 63.6], enter: 'S', from: -1, to: 2 },
    { lift: 1, at: [-302.45, 66.9, -300.3, 69.2], enter: 'N', from: -1, to: 2 },
  ],
  restrooms = [
    ['', "Men's restroom", [-302.45, 69.2, -300.3, 73.5], 'W71.4', { floor: 'terrazzo' }],
    ['', "Women's restroom", [-300.3, 69.2, -298, 73.5], 'N-299.3', { floor: 'terrazzo' }],
  ];

// The atrium, open from the second floor to the third, with a spiral staircase. A former student remembers it; a photograph of January 2023
// (observatoriesofohio.org/college-of-wooster) shows its north wall with the college's telescope of 1876, a glazed room to the left of it,
// and the staircase mirrored in the glass. No map shows where it is: it stands here because the maps leave this place free on the third floor.
const ATRIUM = [-313.8, 69, -305.6, 79.6];
// c: middle, r: radius, a0: angle of the foot (from east, towards south), turn: angle up to the third floor, where it ends at angle 0, k: floor below
export const SPIRAL = { k: 1, c: [-308.6, 75.6], r: 1.12, a0: -7.0686, turn: 7.0686 };

export const TAYLOR_PLAN = {
  low: 1,
  lid: 2.3, // ceiling under the roof
  src: 'Hallways and numbered rooms follow the maps of the physics department’s Science Days. Rooms without a number and all furniture are guesses, some of it after photographs of the labs.',
  shafts: stairs,
  spirals: [SPIRAL],
  levels: {
    '-1': {
      ct: 3.6,
      rooms: [
        ['009', 'Physics lab', [-332.6, 83.5, -324.6, 90.5], 'N-325.7/1.2', {}],
        ['010', 'Classroom', [-332.6, 73.5, -326.5, 80.6], 'S-328/1.2', { wall: CREAM }],
        ['', 'Electronics lab', [-324.6, 83.5, -315.2, 90.5], 'N-317/1.2', {}],
        ['', 'Junior I.S. lab', [-315.2, 83.5, -302.45, 90.5], 'N-308.6/1.2', {}],
        ['', 'Machine shop', [-302.45, 80.5, -293.4, 90.5], 'W82.2/1.2', {}],
        ['', 'Senior I.S. lab', [-302.45, 73.5, -293.4, 80.5], 'W78.6/1.2', {}],
        ['', 'Liquid crystal lab', [-322, 64.9, -314.1, 79.6], 'S-315.6/1.2', {}],
        ['', 'Optics lab', [-314.1, 69, -305.6, 79.6], 'E77.6/1.2', { wall: '#8d918c' }],
        ['', 'Equipment store', [-314.1, 64.9, -305.6, 69], 'E67/1.2', {}],
        ['', 'Research lab', [-322, 56.5, -307, 64.9], 'E63.2/1.2', {}],
        ['', 'Instrument room', [-307, 56.5, -301.9, 61.6], 'S-305.6', {}],
        ...restrooms,
      ],
    },
    0: {
      decks: [
        [[-314.1, 69, -307.5, 70.6], 0.6],
        [[-307.5, 69, -307, 70.6], 0.4],
        [[-307, 69, -306.5, 70.6], 0.2],
        [[-314.1, 70.6, -305.6, 71.8], 0.6],
        [[-314.1, 71.8, -305.6, 73], 0.45],
        [[-314.1, 73, -305.6, 74.2], 0.3],
        [[-314.1, 74.2, -305.6, 75.4], 0.15],
      ],
      rooms: [
        ['101', 'Introductory physics lab', [-317.7, 56.5, -301.9, 64.9], 'S-304/1.2', {}],
        ['', 'Instrument room', [-322, 56.5, -317.7, 64.9], 'S-320', {}],
        ['102', 'Physics lab office', [-322, 64.9, -305.6, 69], 'E67/1.2', {}],
        ['110', 'Classroom', [-322, 69, -314.1, 79.6], 'S-315.5/1.2', { open: 'W', wall: CREAM }],
        ['111', 'Andrew Classroom', [-314.1, 69, -305.6, 79.6], 'S-312.8/1.2 E69.8', { floor: RUG }],
        ['103', 'Modern physics lab', [-302.45, 73.5, -293.4, 80.5], 'W78.6/1.2', {}],
        ['104', 'Classroom', [-302.45, 80.5, -293.4, 90.5], 'W82.2/1.2', { wall: CREAM }],
        ['', 'Faculty office', [-305.6, 83.5, -302.45, 90.5], 'N-304', { floor: RUG }],
        ['109', 'Department office', [-310.9, 83.5, -305.6, 90.5], 'N-309.6/1.2', { floor: RUG }],
        ['', 'Faculty office', [-320.3, 83.5, -315.2, 90.5], 'N-316.4', { floor: RUG }],
        ['112', 'Faculty office', [-325.6, 83.5, -320.3, 90.5], 'N-321.5', { floor: RUG }],
        ['113', 'Physics reading room', [-332.6, 83.5, -325.6, 90.5], 'N-327.2/1.2g', { glass: 'N', floor: RUG }],
        ['114', 'Seminar room', [-332.6, 73.5, -326.5, 80.6], 'S-328/1.2', { floor: RUG }],
        ...restrooms,
      ],
    },
    1: {
      see: 1,
      rooms: [
        ['200', 'Classroom', [-322, 56.5, -307, 64.9], 'E63.2/1.2', { wall: CREAM }],
        ['201', 'Faculty office', [-307, 56.5, -301.9, 61.6], 'S-305.6', { floor: RUG }],
        ['205', 'Media lab', [-322, 64.9, -305.6, 69], 'E67/1.2', { floor: RUG }],
        ['205A', 'Computer lab', [-322, 69, ATRIUM[0], 79.6], 'S-320.4/1.2', { open: 'W', glass: 'E', floor: RUG }],
        ['', 'Atrium', ATRIUM, '', { open: 'ES', type: 'L', floor: RUG }],
        ['206', 'Classroom', [-302.45, 73.5, -293.4, 80.5], 'W78.6/1.2', { wall: CREAM }],
        ['207', 'Classroom', [-302.45, 80.5, -293.4, 90.5], 'W82.2/1.2', { wall: CREAM }],
        ['208', 'Faculty office', [-306.5, 83.5, -302.45, 90.5], 'N-304', { floor: RUG }],
        ['209', 'Classroom', [-324.6, 83.5, -306.5, 90.5], 'N-322.6/1.2 N-308/1.2', { wall: CREAM }],
        ['210', 'Classroom', [-332.6, 83.5, -324.6, 90.5], 'N-325.9/1.2', { wall: CREAM }],
        ['', 'Faculty office', [-332.6, 73.5, -326.5, 80.6], 'S-327.6', { floor: RUG }],
        ...restrooms,
      ],
    },
    2: {
      ct: 2.3,
      see: -1,
      voids: [
        [ATRIUM[0], ATRIUM[1], SPIRAL.c[0] + 1.2, SPIRAL.c[1]],
        [ATRIUM[0], SPIRAL.c[1], SPIRAL.c[0], 77.8],
      ],
      rooms: [
        ['301', 'Math Center', [-322, 56.5, -307, 69], 'E64.2/1.2', { floor: RUG }],
        ['', 'Faculty office', [-307, 56.5, -301.9, 61.6], 'S-305.6', { floor: RUG }],
        ['', 'Student lounge', [-322, 69, ATRIUM[0], 79.6], 'S-315.4/1.2', { floor: RUG }],
        ['', 'Senior study room', [-302.45, 73.5, -293.4, 80.5], 'W78.6', { floor: RUG }],
        ['302', 'Classroom', [-302.45, 80.5, -293.4, 90.5], 'W82.2/1.2', { floor: RUG, wall: CREAM }],
        ['', 'Faculty office', [-306.6, 83.5, -302.45, 90.5], 'N-304', { floor: RUG }],
        ['', 'Faculty office', [-310.8, 83.5, -306.6, 90.5], 'N-308.4', { floor: RUG }],
        ['305', 'Faculty office', [-315.2, 83.5, -310.8, 90.5], 'N-312.8', { floor: RUG }],
        ['', 'Faculty office', [-319.6, 83.5, -315.2, 90.5], 'N-317.2', { floor: RUG }],
        ['307', 'Faculty office', [-324.6, 83.5, -319.6, 90.5], 'N-321', { floor: RUG }],
        ['308', 'Seminar room', [-332.6, 83.5, -324.6, 90.5], 'N-325.9/1.2', { floor: RUG }],
        ['309', 'Faculty office', [-332.6, 73.5, -326.5, 80.6], 'S-327.6', { floor: RUG }],
        ...restrooms,
      ],
    },
  },
};
