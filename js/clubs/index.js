// Clubs and groups on campus: who waits where, and what you can do with them.
// Names and what they do come from the college's list (Scots Connect, December 2026). Where they meet here is guessed, and nobody is a real person.
import * as THREE from 'three';
import { IDLE } from './kit.js';
import { createGroupRun } from './run.js';
import { createSing, CHOIR, bring } from './sing.js';
import { createDance } from './dance.js';
import { createDuel } from './duel.js';
import { createDisc } from './disc.js';
import { createImprov } from './improv.js';
import { createArch } from './arch.js';
import { createStars, telescope } from './stars.js';

const NEAR = 110, // members turn up when you are this close
  GUESS = 'The club is on the college list. The meeting place is guessed.';
const ring = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + (i / n) * Math.PI * 2;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, h: a + Math.PI };
});
const FIT = { low: 'shorts', wear: 'tee' },
  WARM = { low: 'leggings', wear: 'crew' };
// view: the direction from which you look at them
const LIST = [
  { key: 'grouprun', name: 'Group run', title: 'Run with the group', x: -189, z: 105, view: 0, r: 6, make: createGroupRun, idle: 'stretch', sport: true, stand: ring(5, 1.9, 0.6),
    note: 'Six students set off from Quinby Quadrangle. Run a short or a long loop across campus with them; the last stretch is a race.', src: 'Not a club on the college list: a run among friends.' },
  { key: 'archfill', name: 'Fill the arch', title: 'Fill the arch with snow', x: -195.4, z: 21.5, view: 0, r: 5.5, make: createArch, idle: null, cold: true,
    stand: [{ x: -2.6, z: -0.6, h: 0.6 }, { x: -1.5, z: 0.6, h: 2.2 }, { x: 2.5, z: -0.4, h: -0.7 }, { x: 1.4, z: 0.8, h: 3.6 }, { x: -3.4, z: 1.2, h: 1.6 }, { x: 3.4, z: 1.5, h: -1.7 }, { x: 0.2, z: -1.6, h: 0 }],
    note: 'In winter only: fill Kauke Arch with snow, hoping for a day without classes. Going there from the map brings the winter.', src: 'A custom of more than 60 years: the legend says a full arch cancels classes (Wooster Voice, wooster.edu). The clock and the number of people are made up.' },
  { key: 'acappella', name: 'A Round of Monkeys', title: 'Sing with A Round of Monkeys', x: -195.4, z: 21.5, view: 0, r: 5, make: createSing, stand: CHOIR, winterZ: 33, day: true, wear: { wear: 'jacket', top: 'black', low: 'slacks', legs: 'khaki' },
    note: 'A cappella group for all voices. Sing Auld Lang Syne with them at Kauke Arch.', src: GUESS },
  { key: 'guitar', name: 'Guitar at the arch', title: 'Sing along', x: -193.6, z: 20.2, view: 0, r: 4.6, make: (all, c) => createSing(all, c, 'valley'), night: true, rest: 'cross', bring, wear: { low: 'jeans' },
    stand: [3.14, 0.95, 1.7, 2.42, 3.86, 4.58, 5.33].map((a) => ({ x: Math.sin(a) * 1.25, z: Math.cos(a) * 1.25, h: a + Math.PI })),
    note: 'At night, except in winter, students sit at Kauke Arch with a guitar and sing. Going there from the map brings the night.', src: 'That students play and sing at the arch at night is known. The song and the people are chosen freely.' },
  { key: 'ballroom', name: 'Ballroom Dance Club', title: 'Dance with the Ballroom Dance Club', x: 6, z: -12, view: 0, r: 6, make: createDance, stand: ring(5, 1.9), wear: { wear: 'crew', low: 'slacks', legs: 'black' },
    note: 'The most active club on the college list. Dance a waltz outside Lowry Center.', src: GUESS },
  { key: 'fencing', name: 'Historical Fencing Club', title: 'Fence with the Historical Fencing Club', x: -104, z: 43, view: -Math.PI / 2, r: 6, make: createDuel, wear: { low: 'leggings', legs: 'black', wear: 'crew' }, idle: 'hips', stand: [{ x: 0, z: -1.3, h: 0 }, { x: -1.8, z: -1.6, h: 0.5 }, { x: 1.7, z: -1.8, h: -0.5 }],
    note: 'A bout to five touches with blunt blades and masks, on the lawn by Andrews Library.', src: GUESS },
  { key: 'frisbee', name: 'Ultimate Frisbee', title: 'Play with Ultimate Frisbee', x: -141, z: -197, view: 0, r: 12.5, at: 7, make: createDisc, idle: 'stretch', sport: true, stand: ring(4, 2.3, 0.4),
    note: 'Pass the disc with four others on the residential quad for 75 seconds.', src: 'There is a women\'s and a men\'s club on the college list. The meeting place is guessed.' },
  { key: 'improv', name: "Don't Throw Shoes", title: "Join Don't Throw Shoes", x: -269.5, z: 171, view: Math.PI / 2, r: 5, make: createImprov, stand: [{ x: 0.2, z: -1.5, h: Math.PI / 2 }, { x: -0.5, z: 1.7, h: Math.PI / 2 + 0.3 }, { x: -0.6, z: -2.9, h: Math.PI / 2 - 0.3 }],
    note: 'The improv comedy group. Join a scene outside Freedlander Theatre.', src: GUESS },
  { key: 'astronomy', name: 'Astronomy Club', title: 'Look through the telescope', x: -291, z: 62, view: 0, r: 5, make: createStars, idle: null, stand: [{ x: 1.7, z: 0.4, h: -1.6 }, { x: -1.8, z: 0.7, h: 1.7 }],
    note: 'The club holds public observing nights. Look through a telescope by Taylor Hall after dark.', src: GUESS },
];
const LOOK = [
  { skin: 'brown', hair: 'ponytail', hairColor: 'black', body: 'fem', top: 'gold' },
  { skin: 'light', hair: 'wavy', hairColor: 'brown', body: 'masc', top: 'navy' },
  { skin: 'deep', hair: 'curls', hairColor: 'black', body: 'masc', top: 'white' },
  { skin: 'fair', hair: 'bun', hairColor: 'red', body: 'fem', top: 'green' },
  { skin: 'tan', hair: 'short', hairColor: 'black', body: 'masc', top: 'maroon' },
];

export function createClubs(all) {
  const { me, students, ground, scene, winter, night } = all;
  // not now: some are there only in winter, only at night or only by day
  const off = (c) => (c.cold && !winter()) || (c.night && (!night() || winter())) || (c.day && night());
  const scope = telescope();
  scene.add(scope);
  const clubs = LIST.map((L, n) => ({ ...L, n, z0: L.z, cast: [] }));
  for (const c of clubs) c.game = c.make(all, c);
  {
    const c = clubs.find((q) => q.key === 'astronomy');
    scope.position.set(c.x, ground.sample(c.x, c.z), c.z);
    scope.rotation.y = c.view + Math.PI;
    all.collide.pin?.(c.x, c.z, 0.22);
  }
  // the lantern in the middle of the singers
  const lantern = new THREE.Group(),
    ring_ = clubs.find((c) => c.key === 'guitar');
  for (const [geo, m, y] of [
    [new THREE.CylinderGeometry(0.075, 0.085, 0.035, 16), { color: '#2b2b2e', roughness: 0.4, metalness: 0.6 }, 0.018],
    [new THREE.CylinderGeometry(0.052, 0.058, 0.13, 16), { color: '#000000', emissive: '#ffcf86', emissiveIntensity: 2.2 }, 0.1],
    [new THREE.CylinderGeometry(0.03, 0.075, 0.045, 16), { color: '#2b2b2e', roughness: 0.4, metalness: 0.6 }, 0.187],
  ]) {
    const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(m));
    q.position.y = y;
    lantern.add(q);
  }
  lantern.visible = false;
  scene.add(lantern);
  const settle = (c) =>
    c.cast.forEach((s, i) => {
      const q = c.stand[i];
      s.led = null;
      s.look2 = undefined;
      s.home = [c.x + q.x, c.z + q.z, q.h];
      s.pose = s.rest = c.rest;
      s.act = c.idle ? IDLE[c.idle]() : i % 2 ? 'pockets' : undefined;
    });
  const call = (c) => {
    if (off(c)) return;
    c.stand.forEach((q, i) => {
      const L = LOOK[(i + c.n * 2) % LOOK.length],
        // partners in the waltz: one leads, one follows
        look = { extra: 'none', ...L, ...(winter() ? { wear: 'coat', low: i % 3 ? 'jeans' : 'slacks', legs: i % 2 ? 'denim' : 'black' } : null), ...c.wear, ...(c.sport ? (winter() ? WARM : { ...FIT, legs: i % 2 ? 'black' : 'grey' }) : null) },
        s = students.add({ spot: [c.x + q.x, c.z + q.z, q.h], activity: 'club', look });
      if (s) {
        c.cast.push(s);
        c.bring?.(s, i);
      }
    });
    settle(c);
  };
  const send = (c) => {
    c.cast.forEach((s) => (s.axe?.removeFromParent(), students.remove(s)));
    c.cast = [];
  };
  // Where the map takes you. The arrays stay the same, so the map follows when a club moves
  const point = (c) => {
    const d = (c.at || c.r) - 0.6;
    c.go[0] = c.x + Math.sin(c.view) * d;
    c.go[1] = c.z + Math.cos(c.view) * d;
    c.go[2] = c.view;
    c.mark[0] = c.x;
    c.mark[1] = c.z;
  };
  for (const c of clubs) (c.go = []), (c.mark = []), point(c);
  let beat = 0,
    cold = null;
  return {
    clubs,
    glow: () => (lantern.visible ? [lantern.position.x, lantern.position.y + 0.55, lantern.position.z, 3.4 + 0.2 * Math.sin(performance.now() / 170)] : null),
    settle,
    // called every frame; now: the game that is on
    update(dt, now) {
      for (const c of clubs) if (c.game !== now) c.game.live?.(dt);
      if ((lantern.visible = ring_.cast.length > 0)) lantern.position.set(ring_.x, ring_.cast[0].y, ring_.z);
      if ((beat -= dt) > 0) return;
      beat = 0.4;
      const w = winter();
      for (const c of clubs) {
        if (c.game === now) continue;
        if (off(c)) {
          if (c.cast.length) send(c);
          continue;
        }
        // the runners need the arch
        if (c.key === 'acappella' && now && now === clubs.find((o) => o.key === 'grouprun').game) {
          if (c.cast.length) send(c);
          continue;
        }
        if (now && clubs.some((o) => o.cold && o.game === now) && Math.hypot(me.x - c.x, me.z - c.z) < 30) continue;
        // the singers make room for the snow
        const z = w && c.winterZ ? c.winterZ : c.z0;
        if (z !== c.z) send(c), (c.z = z), point(c);
        const d = Math.hypot(me.x - c.x, me.z - c.z);
        if (c.cast.length && (d > NEAR + 25 || (cold !== null && cold !== w))) send(c);
        else if (!c.cast.length && d < NEAR) call(c);
      }
      cold = w;
    },
    // before a game: everyone is there, wherever you came from
    gather(c) {
      if (!c.cast.length) call(c);
      if (c.cold) for (const o of clubs) if (o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 16) send(o);
    },
    offer() {
      for (const c of clubs) if (!off(c) && Math.hypot(me.x - c.x, me.z - c.z) < (c.at || c.r)) return c;
      return null;
    },
    venues: clubs.map((c) => ({ key: c.key, name: c.name, go: 'Go there', note: c.note, src: c.src, cold: c.cold, night: c.night, day: c.day, at: c.go, mark: c.mark })),
  };
}
