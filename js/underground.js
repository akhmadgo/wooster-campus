// The Underground (UG): the student bar and event space on the lower level beneath Kittredge Dining Hall.
// Known: where it is, the entrance in the east, the stage in two steps with a false shopfront behind it, square white columns,
// black joists, the bar with its pendant lamps opposite the tables, booths under a painted sign, pool, table tennis, free popcorn.
// Guessed: the size of the room, where each thing stands to the metre, the depth (3.5 m) and the open steps down to the door.
import { col } from './geo.js';

const F0 = 337.34, // floor of the dining hall
  H = 3.5, // from there down to the UG
  Y = F0 - H,
  CT = 3.05, // ceiling
  EAST = 83.3, // wall of the dining hall
  GY = 336.98, // ground beside it
  DOOR = -275.8, // middle of the door
  PIT = [EAST, -277.1, 85.45, -268.6], // open steps along the wall
  FOOT = -274.6; // of the steps, which climb to the south
export const ROOM = [60.6, -283.4, EAST, -264.4],
  DECK = [62.9, -278.4, 66.3, -271.2], // the stage
  RISER = [60.6, -277.4, 62.9, -272.2]; // the step behind it, for the drums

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
