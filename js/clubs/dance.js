// Ballroom: a waltz with a partner. An arrow for the first beat of every bar.
import { pose, open, lean, headTo, lens, strip, toward, clamp, ease, wrap, IDLE } from './kit.js';
import { waltz, note } from './tunes.js';
import { sound } from '../sports/sounds.js';

const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' },
  KEYS = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' },
  // forward, side, back, side: around the box, with a turn now and then
  STEPS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const APART = 0.43; // between two partners, chest to chest

// The closed hold. The leader's left and the follower's right hand are joined at the side.
const holdPose = (lead) =>
  pose((rig, t, dt, a) => {
    const s = lead ? 1 : -1,
      up = a.rise || 0;
    lean(rig, -0.05, 0, s * 0.05 * (a.tip || 0));
    headTo(rig, s * 0.45, -0.04);
    open(rig, lead ? 'L' : 'R', [s * 0.55, 1.3 + up * 0.03, APART / 2 - 0.015], [0, 0, 1], [0.4, -1, -0.3], [0, 0.7, 0], 0.3);
    if (lead) open(rig, 'R', [-0.27, 1.27, 0.5], [0.6, 0, -0.8], [1, -0.15, 0], [0.5, 0, 0], 0.12);
    else open(rig, 'L', [0.23, 1.43, 0.34], [-0.5, -1, 0], [1, -0.1, -0.05], [0, 0, 0.4], 0.16);
  });

export function createDance({ me, player, ui, ground, coarse, quit }, club) {
  const eye = lens(ground);
  let state = 'ask',
    t = 0,
    W = null,
    i = 0,
    bar = null,
    pairs = [],
    mood = 1,
    mine = null,
    wait = 0;
  const go = () => {
    W = waltz();
    bar ??= strip();
    // the first bars are for finding your feet
    const list = [];
    for (let b = 3; b < W.bars - 1; b++) list.push({ t: b * W.bar, key: STEPS[(b - 3) % 4], text: ARROWS[STEPS[(b - 3) % 4]] });
    bar.load(list);
    state = 'dance';
    t = -1.6;
    i = 0;
    mood = 1;
    mine = holdPose(true);
    game.act = mine;
    const C = club.cast;
    pairs = [{ me: true, b: C[0], r: 0 }];
    if (C[2]) pairs.push({ a: C[1], b: C[2], r: 1 });
    if (C[4]) pairs.push({ a: C[3], b: C[4], r: 2 });
    for (const p of pairs) {
      if (p.a) p.a.act = p.pa = holdPose(true);
      if (p.b) p.b.act = p.pb = holdPose(false);
      for (const s of [p.a, p.b]) if (s) s.led = () => {};
    }
    eye.cut();
    ui.open('Waltz', true);
    ui.tip('Press the arrow when it reaches the yellow line: forward, right, back, left');
    ui.buttons([...STEPS.map((k) => ({ text: ARROWS[k], down: () => press(k) })), { text: 'Leave', key: 'Esc', go: quit }]);
  };
  const press = (key) => {
    if (state !== 'dance') return;
    const h = bar.hit(t, key);
    if (!h) return;
    if (h.ok) mood = Math.min(1, mood + 0.12);
    else slip();
  };
  const slip = () => {
    mood = Math.max(0, mood - 0.3);
    sound.play('shuffle', { power: 0.6 });
    sound.play('bump', { power: 0.25, gain: 0.5 });
    mine.slip = 1;
  };
  // Couples travel round a circle and turn half round every two bars
  const at = (r, u) => {
    const n = u / W.bar,
      step = Math.floor(n) + ease(clamp((n % 1) * 1.15, 0, 1)),
      a = step * 0.2 + (r * Math.PI * 2) / 3,
      R = 2.35;
    return { x: club.x + Math.sin(a) * R, z: club.z + Math.cos(a) * R, h: step * -0.95 + r * 2, a };
  };
  const lead = (s, x, z, h, dt) => {
    const y = ground.sample(x, z);
    s.vx = (x - s.x) / dt;
    s.vz = (z - s.z) / dt;
    if (Math.hypot(s.vx, s.vz) > 5) s.vx = s.vz = 0;
    s.x = x;
    s.z = z;
    s.y = y;
    s.heading = h;
  };
  const done = () => {
    state = 'after';
    const share = bar.score;
    game.result = { share };
    bar.hide();
    ui.tip('');
    ui.buttons([]);
    game.act = IDLE.clap();
    for (const p of pairs) for (const s of [p.a, p.b]) if (s) s.act = IDLE.clap();
    wait = 2.2;
    game.last = () =>
      ui.ask(share > 0.9 ? 'A smooth waltz' : share > 0.6 ? 'You found the rhythm' : 'A few toes were stepped on', `You caught ${Math.round(share * 100)} percent of the steps.`, [
        { text: 'Dance again', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
  };
  const game = {
    busy: true,
    act: null,
    start() {
      state = 'ask';
      ui.ask('Dance a waltz', 'You lead, your partner follows, and two more couples dance with you. One arrow for every bar: forward, right, back, left, and round again.', [
        { text: 'Dance', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get t() {
      return t;
    },
    key(code, repeat) {
      const k = KEYS[code] || code;
      if (ARROWS[k]) {
        if (!repeat) press(k);
        return true;
      }
      return /^(Space|Key[A-Z])/.test(code) && code !== 'KeyM';
    },
    step(dt) {
      me.vx = me.vz = 0;
      if (state === 'after' && (wait -= dt) <= 0 && game.last) game.last(), (game.last = null);
      if (state !== 'dance') return true;
      t += dt;
      while (i < W.ev.length && W.ev[i].t <= t) {
        const e = W.ev[i++];
        note(e.name, e.p, e.len);
      }
      for (const _ of bar.step(t)) slip();
      mine.slip = toward(mine.slip || 0, 0, dt, 5);
      for (const p of pairs) {
        const u = Math.max(0, t),
          q = at(p.r, u),
          beat = ((u / W.bar) % 1) * 3,
          rise = Math.sin((clamp(beat - 0.6, 0, 2.4) / 2.4) * Math.PI),
          off = p.me ? Math.sin(t * 31) * 0.035 * mine.slip : 0,
          sn = Math.sin(q.h),
          cs = Math.cos(q.h),
          half = APART / 2;
        for (const g of [p.pa, p.pb, p.me && mine]) if (g) (g.rise = rise), (g.tip = Math.sin((u / W.bar) * Math.PI));
        // side by half a hand, so that the feet do not meet
        const L = [q.x - sn * half + cs * 0.07 + off, q.z - cs * half - sn * 0.07],
          F = [q.x + sn * half - cs * 0.07, q.z + cs * half + sn * 0.07 + off];
        if (p.me) {
          lead(me, ...L, wrap(q.h), dt);
          me.b = null;
          me.yaw = me.heading + Math.PI;
          if (Math.floor(beat) !== p.beat && t > 0) sound.play('step-stone', { power: 0.35 });
        } else if (p.a) lead(p.a, ...L, wrap(q.h), dt);
        if (p.b) lead(p.b, ...F, wrap(q.h + Math.PI), dt);
        p.beat = Math.floor(beat);
      }
      ui.meter({ label: 'In step', v: mood });
      if (t > W.end + 0.3) done();
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      return eye.set(dt, c, me.x * 0.8 + club.x * 0.2, me.y + 0.98, me.z * 0.8 + club.z * 0.2, club.view + Math.sin(t * 0.07) * 0.5, 6.4, 1.1, 44, 2);
    },
    end() {
      bar?.hide();
      state = 'ask';
    },
  };
  return game;
}
