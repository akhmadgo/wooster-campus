// The guided tour: a list of stops, each with a title, a text and a place to stand.
import { B } from './plans.js';

const $ = (i) => document.getElementById(i);

export function createTour({ player, ground, byKey }) {
  let at = -1;
  const dbl = (k, num) => {
      const b = byKey(k),
        r = b.rooms.find((q) => q.num === num);
      const [x, z] = player.inRoom(r);
      return [x, r.y, z, Math.atan2(-r.dv[0], -r.dv[1])];
    },
    outside = (x, z, up = 0) => [x, ground.sample(x, z) + up, z],
    lookAt = (p, x, z) => [...p, Math.atan2(p[0] - x, p[2] - z)];
  const STOPS = [
    ['The heart of campus', B.kauke.note + ' You are on the brick walk that leads to the arch.', () => [...outside(-195.4, 72), 0, 0.12]],
    [
      'Through the Delmar Archway',
      'Bronze plaques line both walls. The doors in the middle lead into the classroom wings.',
      () => [-195.4, byKey('kauke').f0, 14, 0, 0.06],
    ],
    [
      'The oak grove',
      'North of Kauke, brick walks cross under old oaks between Galpin, Ebert and Beall Avenue. Every tree here stands where the laser survey found one.',
      () => [...lookAt(outside(-195, -24), -170, -70), 0.1],
    ],
    ['Kenarden Lodge', B.kenarden.note, () => [...lookAt(outside(-286, -166, 0), -318, -204), 0.1]],
    ['Inside Armington Hall', B.armington.note, () => [...dbl('armington', '127'), -0.05]],
    [
      'A double in Babcock',
      'Room 201. Every residence hall has its rooms in the order of the published plans, numbered beside the doors.',
      () => [...dbl('babcock', '201'), -0.08],
    ],
    ['Holden Hall', B.holden.note, () => [...lookAt(outside(-14, 112), 8, 92), 0.18]],
    ['McGaw Chapel', B.mcgaw.note, () => [-247, byKey('mcgaw').f0, 84, 0, 0.03]],
    [
      'Papp Stadium',
      'Home of the Fighting Scots football and track teams, beside the Scot Center fieldhouse. You can run on the track, and play tennis and golf east of here. Choose Sports on the map.',
      () => [...lookAt(outside(242, 47), 278, 24), -0.03],
    ],
  ];
  const go = (i) => {
    at = i;
    const [t, x, f] = STOPS[i];
    $('tTitle').textContent = t;
    $('tText').textContent = x;
    $('tPrev').disabled = !i;
    $('tNext').textContent = i === STOPS.length - 1 ? 'Finish' : 'Next stop';
    $('tour').hidden = false;
    $('start').hidden = true;
    $('hud').classList.add('touring');
    player.refresh();
    const [px, y, z, yaw, pitch] = f();
    player.jump(() => {
      player.play();
      player.place(px, z, yaw, y + 0.3, pitch);
    });
  };
  // Leave the tour without starting to walk
  const close = () => {
    at = -1;
    $('tour').hidden = true;
    $('hud').classList.remove('touring');
  };
  const end = () => {
    close();
    player.begin();
  };
  $('tNext').onclick = () => (at < STOPS.length - 1 ? go(at + 1) : end());
  $('tPrev').onclick = () => at > 0 && go(at - 1);
  $('tEnd').onclick = end;
  $('tourBtn').onclick = () => {
    $('hud').hidden = false;
    player.begin.done = 1;
    go(0);
  };
  const tour = { STOPS, go, end, close, on: () => at >= 0 };
  player.setTour(tour);
  return tour;
}
