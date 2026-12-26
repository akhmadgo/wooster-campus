// Running on the track: 100 m, one lap or two laps against three runners. You keep your lane; you decide when to sprint.
import { TRACK } from './places.js';
import { finisher } from '../moves.js';
import { sound } from './sounds.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  LANE = 3, // yours, counted from 0
  RUNS = {
    100: { name: '100 metres', rivals: [12.7, 13.6, 14.9] },
    400: { name: '400 metres, one lap', rivals: [59, 64, 71] },
    800: { name: '800 metres, two laps', rivals: [131, 140, 154] },
  };
const clock = (t) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : t.toFixed(2)) + (t >= 60 ? '' : ' s');
const best = (d, t) => {
  try {
    if (t == null) return +localStorage.getItem('campus-run-' + d) || 0;
    localStorage.setItem('campus-run-' + d, t);
  } catch {}
  return 0;
};

export function createRun({ me, player, ui, crowd, ground, collide, calm, quit }) {
  const mine = finisher();
  let state = 'menu', // menu, set, run, after
    dist = 400,
    t = 0,
    s = 0, // metres run
    v = 0,
    energy = 1,
    empty = false,
    push = false,
    step = 0,
    breath = 0,
    cam = null,
    place = 0,
    said = '';
  const lanes = [2, 4, 5],
    rivals = lanes.map((lane, i) => ({ lane, i, s: 0, v: 0, done: 0, pose: finisher(), o: { floor: collide.footing } })),
    // where a runner starts, so that everyone covers the same distance
    from = (lane) => (dist === 100 ? -100 : (TRACK.lap(lane) - 400) * (dist / 400)),
    where = (lane, d) => TRACK.run(lane, from(lane) + d);

  const menu = () => {
    state = 'menu';
    game.act = null;
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    ui.ask(
      'Run on the track',
      'You stay in your lane by yourself. Hold ' + (game.touch ? 'the Sprint button' : 'the space bar') + ' to sprint. Sprinting tires you, so save some strength for the end.',
      [
        { text: 'One lap, 400 m', main: 1, go: () => start(400) },
        { text: '100 m', go: () => start(100) },
        { text: 'Two laps, 800 m', go: () => start(800) },
        { text: 'Leave', go: quit },
      ],
      [['Distance', 'Your best time'], ...[100, 400, 800].map((d) => [`${d} m`, best(d) ? clock(best(d)) : 'None yet'])],
    );
  };
  const stand = (lane, d) => {
    const p = where(lane, d);
    return p;
  };
  const start = (d) => {
    dist = d;
    player.jump(() => {
      crowd.need(3);
      s = v = t = place = 0;
      energy = 1;
      empty = push = false;
      const p = stand(LANE, 0);
      player.place(p.x, p.z, p.h + Math.PI, TRACK.y + 0.3);
      rivals.forEach((r, i) => {
        Object.assign(r, { s: 0, v: 0, done: 0, wait: 0.12 + Math.random() * 0.15, form: 0.985 + Math.random() * 0.03, time: RUNS[d].rivals[i] });
        r.man = crowd.list[i];
        r.man.group.visible = true;
        r.man.still();
      });
      cam = null;
      game.act = null;
      ui.open(RUNS[d].name);
      state = 'set';
      said = '';
      ui.buttons([sprintButton, { text: 'Leave', key: 'Esc', go: quit }]);
    });
  };
  const sprintButton = { text: 'Hold to sprint', key: 'Space', main: 1, down: () => (push = true), up: () => (push = false) };
  const finish = () => {
    state = 'after';
    const old = best(dist),
      time = t, // t itself runs on while the others finish
      record = !old || time < old;
    place = 1 + rivals.filter((r) => r.done && r.done <= time).length;
    if (record) best(dist, time.toFixed(2));
    game.result = { dist, time, place };
    sound.play(place === 1 ? 'win' : 'finish');
    mine.win = place === 1;
    mine.blend = 0;
    const nth = ['', 'First', 'Second', 'Third', 'Fourth'][place];
    ui.say(clock(time), 0);
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    clearTimeout(game.later);
    game.later = setTimeout(() => {
      if (state !== 'after') return;
      ui.say('');
      ui.ask(
        `${nth} place, ${clock(time)}`,
        record ? (old ? `A new best time. The old one was ${clock(old)}.` : 'Your first time over this distance is saved.') : `Your best time is still ${clock(old)}.`,
        [
          { text: 'Run again', main: 1, go: () => start(dist) },
          { text: 'Other distance', go: menu },
          { text: 'Leave', go: quit },
        ],
      );
    }, 3200);
  };

  const game = {
    busy: true,
    act: null,
    start: menu,
    get state() {
      return state;
    },
    key(code, repeat) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code.startsWith('Shift')) {
        if (!repeat) push = true;
        return true;
      }
      return /^(Arrow|Key[ASDEFRVC])/.test(code);
    },
    keyUp(code) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code.startsWith('Shift')) push = false;
    },
    step(dt, input) {
      if (state === 'menu') {
        me.vx = me.vz = 0;
        return true;
      }
      t += dt;
      if (state === 'set') {
        const say = t < 1.6 ? 'On your marks' : t < 3 ? 'Set' : 'Go';
        if (say !== said) {
          said = say;
          ui.say(say, say === 'Go' ? 900 : 0);
          sound.play(say === 'Go' ? 'start-gun' : 'beep');
          if (say === 'Go') {
            state = 'run';
            t = 0;
          }
        }
      }
      const running = state === 'run',
        sprint = running && (push || input.ahead > 0.6) && !empty;
      if (running) {
        energy = clamp(energy + (sprint ? -0.068 : 0.026) * dt, 0, 1);
        if (energy <= 0) empty = true;
        if (energy > 0.16) empty = false;
      }
      const want = running ? (sprint ? 6.3 + 2.7 * Math.min(1, energy * 5 + 0.25) : empty ? 5.4 : 6.3) : state === 'after' ? Math.max(0, 3.4 - (s - dist) * 0.24) : 0;
      v += (want - v) * (1 - Math.exp(-dt * (want > v ? 1.7 : 1.5)));
      if (state === 'after' && v < 0.25) v = 0;
      const old = s;
      s += v * dt;
      if (running && dist === 800 && old < 400 && s >= 400) {
        sound.play('lap-bell');
        ui.say('Last lap', 1600);
      }
      const p = where(LANE, s);
      me.x = p.x;
      me.z = p.z;
      me.y = ground.sample(p.x, p.z);
      me.b = null;
      me.vx = Math.sin(p.h) * v;
      me.vz = Math.cos(p.h) * v;
      me.heading = p.h;
      me.yaw = p.h + Math.PI;
      me.pitch = -0.02;
      me.bob += v * dt;
      if (state === 'after' && v === 0 && !game.act) game.act = mine;
      if ((step += (v * dt) / 2.15) > 1 && v > 1) {
        step = 0;
        sound.play('step-track', { power: v / 9 });
      }
      if (running && energy < 0.5 && (breath -= dt) < 0) {
        breath = 0.85 + energy * 0.5;
        sound.play('breath', { power: 1 - energy * 1.6 });
      }
      for (const r of rivals) pace(r, dt, running);
      if (running && s >= dist) {
        // the moment the line was crossed, between two frames
        t -= (s - dist) / Math.max(v, 1);
        finish();
        ui.info(`${clock(game.result.time)}\nFinished`);
      } else if (running) {
        const ahead = 1 + rivals.filter((r) => r.s > s).length;
        ui.info(`${clock(t)}\n${Math.max(0, Math.ceil(dist - s))} m to go, ${['', 'first', 'second', 'third', 'fourth'][ahead]} of 4`);
        ui.meter({ label: empty ? 'Out of breath, wait a moment' : 'Strength', v: energy });
        ui.light(sprint);
      }
      return true;
    },
    camera(dt, c) {
      if (state === 'menu') return false;
      const tall = c.aspect < 1,
        back = (tall ? 5.4 : 4.3) + v * 0.12,
        ahead = where(LANE, s + 7),
        dir = Math.atan2(ahead.x - me.x, ahead.z - me.z),
        want = state === 'after' && v < 1 ? me.heading + 2.5 : dir;
      if (!cam) cam = { a: want, y: me.y, f: 0 };
      cam.a += Math.atan2(Math.sin(want - cam.a), Math.cos(want - cam.a)) * (1 - Math.exp(-dt * (state === 'after' ? 1.6 : 4)));
      const sn = Math.sin(cam.a),
        cs = Math.cos(cam.a),
        side = 0.7,
        x = me.x - sn * back - cs * side,
        z = me.z - cs * back + sn * side;
      cam.f += ((v > 7.4 && !calm ? 7 : 0) - cam.f) * (1 - Math.exp(-dt * 2.5));
      c.position.set(x, Math.max(me.y + 1.75 + (calm ? 0 : Math.sin(me.bob * 2.9) * 0.012 * Math.min(1, v / 6)), ground.sample(x, z) + 0.4), z);
      c.rotation.set(-0.12, cam.a + Math.PI, 0);
      const fov = (tall ? 78 : 66) + cam.f;
      if (Math.abs(c.fov - fov) > 0.05) {
        c.fov = fov;
        c.updateProjectionMatrix();
      }
      return true;
    },
    end() {
      state = 'menu';
      clearTimeout(game.later);
      for (const r of rivals) if (r.man) r.man.group.visible = false;
    },
  };
  // The others run to a time, faster at the start and the end, and jog out after the line
  const pace = (r, dt, running) => {
    const mean = (dist / r.time) * r.form,
      k = r.s / dist,
      wave = 1 + 0.07 * Math.cos(k * Math.PI * 2) + 0.015 * Math.sin(t * 0.7 + r.i * 2);
    let want = 0;
    if (r.done) want = Math.max(0, 3.6 - (r.s - dist) * (0.2 + r.i * 0.05));
    else if (state !== 'set' && t > r.wait) want = mean * wave * (dist === 100 ? 1.1 : 1.02);
    r.v += (want - r.v) * (1 - Math.exp(-dt * 1.9));
    if (r.done && r.v < 0.25) r.v = 0;
    r.s += r.v * dt;
    if (!r.done && r.s >= dist) r.done = t;
    const p = where(r.lane, r.s),
      o = r.o;
    o.x = p.x;
    o.z = p.z;
    o.y = ground.sample(p.x, p.z);
    o.heading = p.h;
    o.vx = Math.sin(p.h) * r.v;
    o.vz = Math.cos(p.h) * r.v;
    o.lookYaw = p.h;
    o.lookPitch = 0;
    if (!r.done) r.pose.blend = 0;
    r.pose.win = false;
    o.act = r.done && r.v === 0 ? r.pose : null;
    r.man.update(dt, o);
  };
  return game;
}
