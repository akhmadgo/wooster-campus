// Things to play indoors: the piano in Holden, pool, ping pong and an arcade machine in The Alley under Lowry.
import { createPool } from './pool.js';
import { createPong } from './pong.js';
import { createPiano } from './piano.js';
import { createArcade } from './arcade.js';
import { createBand } from './band.js';
import { UG } from '../underground.js';

const ALLEY = 325.92, // floor of Lowry's lower level
  GUESS = 'That it is here is known. Where it stands in the room is guessed.';
// x, z, y: the middle and the floor; r: how near you have to be; at: where the map puts you, and which way you look
const LIST = [
  { key: 'pool', name: 'Pool in The Alley', title: 'Play pool', x: 42.6, z: 9.4, y: ALLEY, r: 2.6, at: [42.6, 11.3, 0], make: (all) => createPool(all, { x: 42.6, z: 9.4, y: ALLEY + 0.81, floor: ALLEY, turn: Math.PI / 2 }), note: 'On the lower level of Lowry, once the bowling alley. First to put four balls away wins.', src: GUESS },
  { key: 'band', name: 'Live music in the Underground', title: 'Play with the band', x: UG.stage.x + 2.6, z: UG.stage.z, y: UG.floor, r: 3.4, at: [UG.crowd.x + 2.5, UG.crowd.z, Math.PI / 2], make: (all) => createBand(all, { ...UG, key: 'kittredge' }), note: 'The Underground, below Kittredge. The band plays while you are there; sit down at the drums to join in.', src: 'The place is known, and that bands play there. The band and the tune are invented.' },
  { key: 'ugpool', name: 'Pool in the Underground', title: 'Play pool', x: UG.table.x, z: UG.table.z, y: UG.floor, r: 2.7, at: [UG.table.x, UG.table.z - 2.1, Math.PI], make: (all) => createPool(all, { x: UG.table.x, z: UG.table.z, y: UG.table.y, floor: UG.floor, turn: UG.table.turn, hx: 1.27, hz: 0.635 }), note: 'The Underground, below Kittredge. First to put four balls away wins.', src: GUESS },
  { key: 'pong', name: 'Ping pong in The Alley', title: 'Play ping pong', x: 47, z: 13.8, y: ALLEY, r: 3, at: [44.4, 13.9, -Math.PI / 2], make: (all) => createPong(all, { x: 47, z: 13.8, floor: ALLEY, turn: Math.PI / 2 }), note: 'On the lower level of Lowry. First to five points.', src: GUESS },
  { key: 'arcade', name: 'Arcade in The Alley', title: 'Play Squirrel run', x: 31, z: 14.6, y: ALLEY, r: 1.5, at: [31.6, 14.6, Math.PI / 2], make: (all) => createArcade(all, { x: 30.98, z: 14.6, y: ALLEY, face: -Math.PI / 2 }), note: 'Three machines on the lower level of Lowry. Help a black squirrel gather acorns.', src: 'The game is invented.' },
  { key: 'piano', name: 'Piano in Holden', title: 'Play the piano', x: 15.6, z: 103, y: 328.44, r: 1.7, at: [15.0, 103.8, -Math.PI / 2], make: (all) => createPiano(all, { x: 15.62, z: 103, y: 328.44, face: Math.PI / 2 }), note: 'In a lounge on the first floor of Holden Hall. Play a tune, or whatever you like.', src: 'There is a piano in Holden; which lounge it stands in is guessed.' },
];
export function createRec(all) {
  const { me } = all,
    list = LIST.filter((L) => !['band', 'ugpool'].includes(L.key)).map((L) => ({ ...L, game: L.make(all) }));
  return {
    list,
    update: (dt) => list.forEach((c) => c.game.live?.(dt)),
    offer() {
      if (!me.b) return null;
      let best = null,
        d = 9;
      for (const c of list) {
        const q = Math.hypot(me.x - c.x, me.z - c.z);
        if (q < c.r && q < d && Math.abs(me.y - c.y) < 0.9) (best = c), (d = q);
      }
      return best;
    },
    venues: list.map((c) => ({ key: c.key, name: c.name, go: 'Go there', note: c.note, src: c.src, at: c.at, y: c.y + 0.1, mark: [c.x, c.z] })),
  };
}
