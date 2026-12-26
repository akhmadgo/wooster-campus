// Sports: what can be started where, and one game at a time.
import { TRACK, COURTS, GOLF, lie, onCourse } from './places.js';
import { createPanel } from './ui.js';
import { createRun } from './run.js';
import { createGolf } from './golf.js';
import { createTennis } from './tennis.js';
import { createAvatar } from '../avatar.js';
import { DEFAULT_LOOK } from '../person.js';
import { createClubs } from '../clubs/index.js';
import { createRec } from '../rec/index.js';
import { createHammocks } from '../hammocks.js';
import { sound } from './sounds.js';

const LOOKS = [
  { skin: 'brown', hair: 'curls', hairColor: 'black', wear: 'tee', top: 'gold', low: 'shorts', legs: 'black' },
  { body: 'fem', skin: 'fair', hair: 'bun', hairColor: 'red', wear: 'tee', top: 'navy', low: 'shorts', legs: 'grey' },
  { skin: 'deep', hair: 'short', hairColor: 'black', wear: 'tee', top: 'white', low: 'shorts', legs: 'black' },
].map((l) => ({ ...DEFAULT_LOOK, ...l }));

// What you change into. Everything else, such as hair and the colour of your top, stays yours.
const SPORT = { wear: 'tee', low: 'shorts', legs: 'black', extra: 'none' },
  KIT = {
    run: SPORT,
    grouprun: SPORT,
    frisbee: { ...SPORT, legs: 'grey' },
    tennis: { ...SPORT, top: 'white', legs: 'navy' },
    golf: { wear: 'tee', low: 'slacks', legs: 'khaki', extra: 'none' },
    fencing: { wear: 'crew', top: 'white', low: 'leggings', legs: 'grey', extra: 'none' },
    ballroom: { wear: 'crew', top: 'black', low: 'slacks', legs: 'black', extra: 'none' },
    acappella: { wear: 'jacket', top: 'black', low: 'slacks', legs: 'khaki', extra: 'none' },
    improv: { wear: 'tee', top: 'black', low: 'jeans', legs: 'denim' },
    archfill: { wear: 'coat', low: 'jeans', legs: 'denim' },
    astronomy: { wear: 'jacket', top: 'navy' },
  };

export function createSports({ player, ground, collide, scene, trees, coarse, calm, winter, night, students, list, season, dark, isGrass, wet }) {
  const { me } = player,
    ui = createPanel(),
    // opponents are made when a game first needs them, while the picture is dark
    crowd = {
      list: [],
      need(n) {
        while (this.list.length < n) {
          const a = createAvatar(LOOKS[this.list.length], false);
          a.group.visible = false;
          scene.add(a.group);
          this.list.push(a);
        }
      },
    };
  let now = null;
  const quit = () => {
    if (!now) return;
    const g = now;
    now = null;
    g.end();
    const club = clubs.clubs.find((c) => c.game === g);
    if (club) clubs.settle(club);
    ui.unask();
    ui.close();
    player.setGame(null);
    player.wear(null);
    fit();
    document.getElementById('view').focus({ preventScroll: true });
  };
  const all = { me, player, ui, crowd, ground, collide, scene, trees, coarse, calm, winter, night, students, list, season, dark, isGrass, wet, quit },
    run = createRun(all),
    golf = createGolf(all),
    tennis = createTennis(all),
    clubs = createClubs(all),
    rec = createRec(all),
    hammocks = createHammocks(all);
  run.touch = coarse;
  for (const g of [run, golf, tennis, ...clubs.clubs.map((c) => c.game), ...rec.list.map((c) => c.game), hammocks.game]) {
    const key = g.key;
    g.key = (code, repeat) => {
      if (code === 'Escape') {
        quit();
        return true;
      }
      return ui.asking ? /^(Space|Arrow|Key[EFRV])/.test(code) : key(code, repeat);
    };
  }
  // the lens goes back to normal after a game
  const fit = () => dispatchEvent(new Event('resize'));
  const start = (g, name, ...a) => {
    if (now) quit();
    sound.start();
    now = g;
    ui.open(name);
    ui.busy(true, g.walks);
    player.setGame(g);
    const kit = KIT[g === run ? 'run' : g === tennis ? 'tennis' : g === golf ? 'golf' : clubs.clubs.find((c) => c.game === g)?.key];
    if (kit) player.wear({ ...kit, ...(winter() && kit.low === 'shorts' ? { wear: 'crew', low: 'leggings', legs: 'black' } : null) });
    g.start(...a);
  };
  const at = (x, z, m) => Math.hypot(me.x - x, me.z - z) < m;
  // What pressing F would start where you stand
  const offer = () => {
    if (now) return now.offer?.() || null;
    const R = rec.offer();
    if (R) return { text: R.title, go: () => start(R.game, R.name) };
    if (me.b) return null;
    const o = TRACK.out(me.x, me.z);
    if (o > -0.5 && o < TRACK.lanes * TRACK.wide + 0.6) {
      const [u, v] = TRACK.uv(me.x, me.z);
      if (Math.abs(u - TRACK.half) < 14 && v > 0) return { text: 'Run on the track', go: () => start(run, 'Run on the track') };
    }
    for (const [i, h] of GOLF.holes.entries()) if (at(...h.tee, 7)) return { text: `Play golf, hole ${h.n}`, go: () => start(golf, 'Golf', i) };
    const B = COURTS.blocks;
    if (B.some((b) => me.x > b[0] - 2 && me.x < b[2] + 1 && me.z > b[1] - 1 && me.z < b[3] + 1)) return { text: 'Play tennis', go: () => start(tennis, 'Tennis') };
    if (hammocks.offer()) return { text: 'Lie in the hammock', go: () => start(hammocks.game, 'In the hammock') };
    const c = clubs.offer();
    if (c)
      return {
        text: c.title,
        go: () => {
          clubs.gather(c);
          start(c.game, c.name);
        },
      };
    return null;
  };
  player.setOffer(offer);
  // a tap on the picture swings the racket
  document.getElementById('view').addEventListener('pointerdown', (e) => {
    if (now === tennis && e.pointerType === 'touch' && !ui.asking) tennis.tap();
  });

  // Places for the map: name, text, where to stand and which way to look
  const [fx, fz] = TRACK.at(TRACK.half - 7, TRACK.r + 3.5),
    look = (x, z, X, Z) => [x, z, Math.atan2(x - X, z - Z)],
    [ax, az] = TRACK.at(TRACK.half + 6, TRACK.r + 3.5),
    tee = GOLF.holes[0].tee,
    s1 = Math.sin(GOLF.holes[0].dir),
    c1 = Math.cos(GOLF.holes[0].dir);
  const venues = [
    // at: x, z and view direction
    { key: 'track', name: 'Running track', go: 'Go to the start line', note: 'The track around Papp Stadium, eight lanes, 400 metres a lap. Run 100, 400 or 800 metres against three others.', src: 'Position and size are measured on aerial pictures. The number of lanes follows from the width.', at: look(fx, fz, ax, az), mark: TRACK.at(0, 0) },
    { key: 'tennis', name: 'Tennis courts', go: 'Go to the courts', note: 'Twelve courts at Wayne Avenue and Gasche Street, finished in 2023. Play a short match against an easy or a harder opponent.', src: 'Position and colours follow aerial pictures. The lights and benches are guessed.', at: look(434.6, -231, 438.5, -243.2), mark: [475, -262] },
    { key: 'golf', name: 'Golf course', go: 'Go to the first tee', note: 'L.C. Boles Golf Course. All nine holes, par 36. Holes 3 to 8 are across Palmer Street. A golf cart waits at the first and at the third tee.', src: 'Greens, bunkers, fairways and the pond are at their real places, and the ground is surveyed. The tees are where the map has them, to within a few metres.', at: look(tee[0] - s1 * 4 + c1 * 1.5, tee[1] - c1 * 4 - s1 * 1.5, ...GOLF.holes[0].aim[0]), mark: [560, -130] },
    ...clubs.venues,
    ...rec.venues,
    ...(hammocks.venue ? [hammocks.venue] : []),
  ].map((v) => ({ ...v, spec: { note: v.note }, venue: true, enter: false, rooms: [], data: { parts: [] }, box: [...v.mark, ...v.mark] }));
  // Name of the place you are at, or null
  const where = () => {
    const c = rec.offer() || clubs.offer();
    if (c) return [c.name, coarse ? 'Tap the yellow button to join in' : 'Press F to join in'];
    const o = TRACK.out(me.x, me.z);
    if (o < TRACK.lanes * TRACK.wide + 3) return ['Papp Stadium', o < -0.5 ? 'Football field' : 'Running track. Start and finish are at the thick white line'];
    const B = COURTS.pad;
    if (me.x > B[0] - 4 && me.x < B[2] && me.z > B[1] && me.z < B[3] + 2) return ['Tennis courts', 'Walk on to a court to play'];
    if (onCourse(me.x, me.z)) {
      const what = { green: 'Green', sand: 'Bunker', tee: 'Tee', fairway: 'Fairway', rough: 'Rough', water: 'Pond' }[lie(me.x, me.z)];
      return ['L.C. Boles Golf Course', what];
    }
    return null;
  };
  // Track, courts and golf holes on the map. path(points) draws an outline, S is the scale
  const paint = (c, path, S) => {
    const fill = (p, color) => {
        path(p);
        c.closePath();
        c.fillStyle = color;
        c.fill();
      },
      lap = (lane) => {
        const P = [];
        for (let s = 0; s < TRACK.lap(lane); s += 5) {
          const q = TRACK.run(lane, s);
          P.push([q.x, q.z]);
        }
        return P;
      };
    path(lap(3.5));
    c.closePath();
    c.strokeStyle = '#5d6268';
    c.lineWidth = TRACK.lanes * TRACK.wide * S;
    c.stroke();
    for (const p of GOLF.fairways) fill(p, '#a9c882');
    for (const p of GOLF.greens) fill(p, '#6fae5a');
    for (const p of GOLF.bunkers) fill(p, '#eadfb8');
    for (const p of GOLF.water) fill(p, '#7fa3b5');
    for (const b of COURTS.blocks) fill([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], '#8fb39a');
    for (const q of COURTS.list) fill([[q.x - 5.5, q.z - 11.9], [q.x + 5.5, q.z - 11.9], [q.x + 5.5, q.z + 11.9], [q.x - 5.5, q.z + 11.9]], '#5f7f9c');
    for (const h of GOLF.holes) {
      c.fillStyle = c.strokeStyle = '#c8202f';
      c.lineWidth = Math.max(1, S);
      path([h.pin, [h.pin[0], h.pin[1] - 9 - 3 / S]]);
      c.stroke();
      fill([[h.pin[0], h.pin[1] - 9 - 3 / S], [h.pin[0] + 6 + 2 / S, h.pin[1] - 6.5 - 2 / S], [h.pin[0], h.pin[1] - 4 - 1 / S]], '#c8202f');
    }
  };
  return {
    venues,
    where,
    paint,
    stop: quit,
    run,
    golf,
    tennis,
    clubs: clubs.clubs,
    rec,
    hammocks,
    update: (dt) => (clubs.update(dt, now), rec.update(dt), hammocks.update(dt)),
    // a light somebody has set down: [x, y, z, strength]
    get glow() {
      return clubs.glow();
    },
    get on() {
      return !!now;
    },
  };
}
