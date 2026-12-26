// The group run: along the campus walks with a handful of students. You keep pace by yourself, and sprint the last stretch if you like.
import { clamp, toward, wrap, ease, lens, IDLE } from './kit.js';
import { sound } from '../sports/sounds.js';

const PACE = 3.35, // metres a second, talking speed
  LAST = 90; // the open race at the end
// Straight through Kauke Arch and down the brick walk, where the map has no footpath
const ARCH = [[-195.4, -7], [-195.4, 0], [-195.4, 12], [-195.4, 26], [-195.4, 50], [-195.4, 75], [-195.4, 100]];
const LOOPS = {
  short: { name: 'Short loop', via: [[-195, 104], [-140, 50], [-140, -30], [-195, -40], [-195.4, -10]] },
  long: { name: 'Long loop', via: [[-195, 104], [-120, 105], [-95, 45], [-30, -20], [-40, -60], [-150, -50], [-195, -40], [-195.4, -10]] },
};
const TALK = [
  'Easy pace. If you can talk, it is right.',
  'Watch the bricks, they are slippery when wet.',
  'Whoever is last buys coffee at Old Main.',
  'My I.S. chapter is due on Monday. So I am running.',
  'Shoulders down, breathe out.',
  'Say hello to the squirrels.',
  'Almost the best part of the day.',
];

export function createGroupRun({ me, player, ui, ground, collide, students, byKey, list, coarse, quit }, club) {
  const eye = lens(ground);
  let state = 'ask',
    P = [], // [x, z, metres from the start]
    total = 0,
    runners = [],
    s = 0,
    v = 0,
    side = 0.6,
    push = false,
    energy = 1,
    foot = 0,
    t = 0,
    talk = 0,
    said = '',
    order = 0,
    camH = 0,
    wait = 0,
    which = 'short';
  const path = (k) => {
    if (LOOPS[k].P) return LOOPS[k].P;
    let q = [...students.way(LOOPS[k].via), ...ARCH];
    // rounder corners
    for (let n = 0; n < 2; n++) q = q.flatMap((a, i) => (i && i < q.length - 1 ? [[a[0] * 0.75 + q[i - 1][0] * 0.25, a[1] * 0.75 + q[i - 1][1] * 0.25], [a[0] * 0.75 + q[i + 1][0] * 0.25, a[1] * 0.75 + q[i + 1][1] * 0.25]] : [a]));
    let d = 0;
    return (LOOPS[k].P = q.map((a, i) => [a[0], a[1], (d += i ? Math.hypot(a[0] - q[i - 1][0], a[1] - q[i - 1][1]) : 0)]));
  };
  const spotAt = (d) => {
    let a = 0,
      b = P.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      P[m][2] > d ? (b = m) : (a = m);
    }
    const u = (d - P[a][2]) / (P[b][2] - P[a][2] || 1); // runs on straight past the end
    return [P[a][0] + (P[b][0] - P[a][0]) * u, P[a][1] + (P[b][1] - P[a][1]) * u];
  };
  const onWay = (d, w) => {
    const a = spotAt(d - 0.7),
      b = spotAt(d + 0.7),
      h = Math.atan2(b[0] - a[0], b[1] - a[1]),
      c = spotAt(d);
    return [c[0] - Math.cos(h) * w, c[1] + Math.sin(h) * w, h];
  };
  const move = (o, d, w, dt) => {
    const [x0, z0, h] = onWay(d, w),
      y0 = o.y,
      [x, z] = collide.pushOut(x0, z0, y0),
      y = collide.standing(x, z, y0 + 0.25).y,
      ox = o.x,
      oz = o.z;
    o.x = x;
    o.z = z;
    const g = y < -1e8 ? ground.sample(x, z) : y;
    o.y = Math.abs(g - y0) > 1 ? g : y0 + clamp(g - y0, -3.5 * dt, 3.5 * dt);
    o.vx = (x - ox) / dt;
    o.vz = (z - oz) / dt;
    const q = Math.hypot(o.vx, o.vz);
    if (q > 11) (o.vx *= 11 / q), (o.vz *= 11 / q);
    o.heading += wrap((q > 0.6 ? Math.atan2(o.vx, o.vz) : h) - o.heading) * (1 - Math.exp(-dt * 10));
  };
  const go = (k) => {
    which = k;
    P = path(k);
    total = P[P.length - 1][2];
    player.jump(() => {
      s = 0;
      v = 0;
      side = 0.6;
      energy = 1;
      push = false;
      t = -2.2;
      talk = 9;
      order = 0;
      said = '';
      state = 'run';
      const [x, z, h] = onWay(0, side);
      player.place(x, z, h + Math.PI, null);
      camH = h;
      runners = club.cast.map((q, i) => ({
        q,
        i,
        w: i % 2 ? -0.6 : 0.6,
        gap: [1.7, 1.9, 3.6, -1.9, -2.1][i % 5],
        s: 0,
        v: 0,
        kick: 4.6 + Math.random() * 2.6, // how fast at the end
        done: 0,
      }));
      // first row, second row, behind you
      runners.forEach((r) => {
        r.s = r.gap;
        const [X, Z, H] = onWay(r.s, r.w);
        Object.assign(r.q, { x: X, z: Z, y: collide.standing(X, Z, me.y + 0.5).y, heading: H, vx: 0, vz: 0 });
        r.q.rig.still();
        r.q.act = undefined;
        r.q.led = (dt, q) => lead(r, dt, q);
      });
      game.act = null;
      eye.cut();
      ui.open(LOOPS[k].name, true);
      ui.say('Ready?', 1300);
      ui.tip(coarse ? 'You keep pace by yourself. Look around' : 'You keep pace by yourself. Arrows: move about in the group. Space: wave');
      ui.buttons([{ text: 'Wave', key: 'Space', main: 1, down: press, up: () => (push = false) }, { text: 'Leave the run', key: 'Esc', go: quit }]);
    });
  };
  const press = () => {
    push = true;
    if (racing()) return;
    if (state === 'run' && !(game.act?.left > 0)) {
      game.act = IDLE.wave();
      game.act.left = 1.4;
      for (const r of runners) if (Math.random() < 0.7) (r.q.act = IDLE.wave()), (r.q.act.left = 1.3 + Math.random() * 0.6);
      sound.play('laugh', { gain: 0.5, wait: 0.35 });
    }
  };
  const racing = () => state === 'run' && s > total - LAST;
  const lead = (r, dt, q) => {
    const race = racing(),
      end = r.s >= total;
    if (end && !r.done) r.done = ++order;
    const want = state === 'ask' || t < 0 ? 0 : end ? clamp((total + 5 + r.i * 1.3 - r.s) * 1.1, 0, 3) : race ? r.kick : clamp(game.base + (s0() + r.gap - r.s) * 0.7, 0, 5);
    r.v = toward(r.v, want, dt, race ? 1.4 : 2.5);
    if (end && r.v < 0.3) r.v = 0;
    r.s += r.v * dt;
    move(q, r.s, r.w + 0.12 * Math.sin(t * 0.5 + r.i * 2), dt);
    q.nod = 0;
    q.look2 = r.i === talker && talk < 3.2 ? Math.atan2(me.x - q.x, me.z - q.z) : undefined;
    if (q.act?.left > 0 && (q.act.left -= dt) <= 0) q.act = undefined;
    if (end && !r.v && !q.act) q.act = IDLE.hips();
  };
  let talker = 0,
    mean = 0;
  const s0 = () => mean; // where the middle of the group is
  // The closest named building, said once
  const passing = () => {
    let b = null,
      m = 26;
    for (const q of list) {
      const dx = Math.max(q.box[0] - me.x, 0, me.x - q.box[2]),
        dz = Math.max(q.box[1] - me.z, 0, me.z - q.box[3]),
        d = Math.hypot(dx, dz);
      if (d < m) (m = d), (b = q);
    }
    return b?.name || '';
  };
  const finish = () => {
    state = 'after';
    const place = ++order;
    game.result = { place, of: runners.length + 1, metres: Math.round(total), time: t };
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    ui.say(place === 1 ? 'First to the end!' : 'Finished', 2200);
    sound.play(place === 1 ? 'win' : 'finish');
    wait = 3;
  };
  const game = {
    busy: true,
    walks: true, // the arrows or the stick move you
    act: null,
    base: PACE,
    start() {
      state = 'ask';
      const m = (k) => {
        const d = path(k)[path(k).length - 1][2];
        return `${Math.round(d / 50) * 50} m, ${Math.round(d / PACE / 60)} minutes`;
      };
      ui.ask('Run with the group', 'Six people, talking pace, all across campus. You keep up by yourself, and the last stretch, down the brick walk from Kauke Arch, is a race.', [
        { text: `Short loop, ${m('short')}`, main: 1, go: () => go('short') },
        { text: `Long loop, ${m('long')}`, go: () => go('long') },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get at() {
      return { s, total, v, order };
    },
    paths: path,
    // further along the way, everyone together
    skip(m) {
      s += m;
      mean += m;
      for (const r of runners) r.s += m;
    },
    key(code, repeat) {
      if (code === 'Space') {
        if (!repeat) press();
        return true;
      }
      return /^(Arrow|Shift|Key[A-Z])/.test(code) && code !== 'KeyM';
    },
    keyUp(code) {
      if (code === 'Space') push = false;
    },
    step(dt, input) {
      if (state === 'ask') {
        me.vx = me.vz = 0;
        return true;
      }
      t += dt;
      if (t < 0) {
        me.vx = me.vz = 0;
        return true;
      }
      const race = racing(),
        after = state === 'after';
      if (race && said !== 'race') {
        said = 'race';
        ui.say('Race to the end!', 1500);
        sound.play('beep-go');
        ui.tip(coarse ? 'Hold Sprint' : 'Hold the space bar to sprint');
        ui.buttons([{ text: 'Hold to sprint', key: 'Space', main: 1, down: () => (push = true), up: () => (push = false) }, { text: 'Leave the run', key: 'Esc', go: quit }]);
        push = false;
      }
      mean += (after || race ? 0 : 1) * game.base * dt;
      if (s < 0.5) mean = 0;
      let want;
      if (after) want = clamp((total + 3 - s) * 1.1, 0, 4);
      else if (race) {
        const go2 = (push || input.ahead > 0.6) && energy > 0;
        energy = clamp(energy + (go2 ? -0.075 : 0.05) * dt, 0, 1);
        want = go2 ? 7.4 : 4.2;
        ui.meter({ label: 'Strength', v: energy });
        ui.light(go2);
      } else want = clamp(game.base + input.ahead * 1.3 + (Math.abs(input.ahead) < 0.1 ? (mean - s) * 0.5 : 0), 1.4, 5);
      // no running away from the group before the race
      if (!race && !after) want = Math.min(want, game.base + clamp((mean + 7 - s) * 0.6, -1.5, 2)), (want = Math.max(want, game.base + clamp((mean - 8 - s) * 0.6, -2, 2)));
      v = toward(v, want, dt, 2.2);
      if (after && v < 0.3) v = 0;
      side = clamp(side + input.side * dt * 1.6, -1.1, 1.1);
      s += v * dt;
      move(me, s, side, dt);
      me.b = null;
      me.yaw = me.heading + Math.PI;
      me.bob += v * dt;
      if ((foot += (v * dt) / 1.35) > 1 && v > 1) (foot = 0), sound.play('step-stone', { power: 0.3 + v / 18 });
      if (game.act?.left > 0 && (game.act.left -= dt) <= 0) game.act = null;
      if (after && v === 0 && !game.act) game.act = IDLE.hips();
      if (!race && !after) {
        const n = passing();
        if (n && n !== said) said = n;
        talk -= dt;
        if (talk < 0) {
          talk = 14 + Math.random() * 6;
          talker = (Math.random() * runners.length) | 0;
        }
        if (talk < 14 && talk > 10 && game.told !== talker + '/' + Math.floor(t / 14)) {
          game.told = talker + '/' + Math.floor(t / 14);
          game.line = ((game.line ?? -1) + 1) % TALK.length;
          ui.tip(`"${TALK[game.line]}"`);
          sound.play('murmur', { gain: 0.7 });
        }
      }
      if (!after) ui.info(`${Math.max(0, Math.round(total - s))} m to go${said && said !== 'race' ? `\nPassing ${said}` : ''}`);
      if (!after && s >= total) finish();
      if (wait > 0 && (wait -= dt) <= 0) {
        const r = game.result;
        ui.ask(r.place === 1 ? 'First back' : `Number ${r.place} of ${r.of}`, `${r.metres} metres in ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}.`, [
          { text: 'Run again', main: 1, go: () => go(which) },
          { text: 'Leave', go: quit },
        ]);
      }
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      const [x, z] = spotAt(s + 5),
        h = Math.atan2(x - me.x, z - me.z);
      camH += wrap(h - camH) * (1 - Math.exp(-dt * 2.6));
      const done = state === 'after' && v < 1,
        tight = Math.abs(me.x + 195.4) < 5 && me.z > -9 && me.z < 27; // under Kauke Arch
      return eye.set(dt, c, me.x + Math.sin(camH) * 1.6, me.y + 1.2, me.z + Math.cos(camH) * 1.6, camH + Math.PI + (done ? 2.4 : tight ? 0 : 0.22), tight ? 4.6 : 6.2, tight ? 0.75 : 1.15, 60, 9);
    },
    end() {
      state = 'ask';
      runners = [];
      wait = 0;
    },
  };
  return game;
}
export { ease };
