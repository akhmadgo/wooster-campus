// A short tennis match. You run to the ball by yourself; one press swings, and the moment you press decides the shot.
// Court space: x to your right, z towards you, the net at 0. You always play from the south end.
import * as THREE from 'three';
import { COURTS } from './places.js';
import { tennis as T } from './flight.js';
import { player as racketArm } from '../moves.js';
import { racket, ball as makeBall } from './gear.js';
import { sound } from './sounds.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  SIDE = 4.115,
  BASE = 11.885,
  BOX = 6.4,
  LEAD = 0.17, // seconds from the press to the hit
  NAMES = ['0', '15', '30', '40'],
  LEVELS = {
    easy: { name: 'Easy', window: 0.42, mine: 6.4, his: 3.0, react: 0.42, miss: 0.2, wide: 1.5, time: [1.75, 1.6], serve: 1.02 },
    hard: { name: 'Harder', window: 0.27, mine: 6.0, his: 4.6, react: 0.24, miss: 0.08, wide: 3.1, time: [1.42, 1.22], serve: 0.74 },
  };

export function createTennis({ me, player, ui, crowd, ground, collide, scene, coarse, winter, quit }) {
  const mine = racket('#c9962f'),
    his = racket('#2f5d8c'),
    B = makeBall(T.R * 1.25, '#d8ec3a', 0.25),
    flat = (r0, r1, color, o) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
      m.visible = false;
      m.renderOrder = 3;
      scene.add(m);
      return m;
    },
    here = flat(0.34, 0.42, '#ffd23c', 0.95), // stand still, the moving ring closes on this one
    soon = flat(0.93, 1, '#ffffff', 0.95),
    shade = flat(0, 0.09, '#101418', 0.45);
  scene.add(B);
  mine.visible = his.visible = false;
  player.avatar.group.add(mine);

  const you = { s: 1, X: 0, Z: 12.4, vx: 0, vz: 0, arm: racketArm(mine), name: 'You' },
    foe = { s: -1, X: 0, Z: -12.4, vx: 0, vz: 0, arm: racketArm(his), name: 'Opponent' };
  for (const p of [you, foe]) {
    p.plan = null; // { kind, at, t, x, z }: which stroke, when, and where to stand
    p.free = 0;
  }
  let court = COURTS.list[0],
    y0 = 0,
    level = LEVELS.easy,
    state = 'off', // serve, toss, rally, over
    b = null,
    path = null,
    clock = 0, // since the last hit
    last = null, // who hit last
    bounces = 0,
    serving = false,
    server = you,
    fault = 0,
    pts = [0, 0],
    games = [0, 0],
    t = 0,
    rally = 0,
    longest = 0,
    pressed = null,
    aim = 0,
    after = null,
    cam = null,
    rest = 0;
  const other = (p) => (p === you ? foe : you),
    idx = (p) => (p === you ? 0 : 1),
    deuce = () => (pts[0] + pts[1]) % 2 === 0; // serve from the right hand side

  const info = () => {
    ui.title(`You ${games[0]}, opponent ${games[1]}`);
    ui.info(`This game: ${NAMES[pts[0]]} to ${NAMES[pts[1]]}\nFirst to 2 games wins`);
  };
  const menu = () => {
    state = 'menu';
    game.act = null;
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    ui.ask(
      'Play tennis',
      `You run to the ball by yourself. ${coarse ? 'Tap the picture or the button' : 'Press the space bar'} to hit it, when the white ring closes on the gold one. Hit a little early or late and the ball goes to one side.`,
      [
        { text: 'Easy opponent', main: 1, go: () => begin('easy') },
        { text: 'Harder opponent', go: () => begin('hard') },
        { text: 'Leave', go: quit },
      ],
    );
  };
  const begin = (l) => {
    level = LEVELS[l];
    player.jump(() => {
      crowd.need(1);
      foe.man = crowd.list[0];
      foe.man.group.visible = true;
      foe.man.group.add(his);
      foe.man.still();
      mine.visible = his.visible = true;
      // the free court nearest to you
      court = COURTS.list.reduce((a, c) => (Math.hypot(c.x - me.x, c.z - me.z) < Math.hypot(a.x - me.x, a.z - me.z) ? c : a));
      y0 = ground.sample(court.x, court.z);
      B.material.color.set(winter() ? '#ff8a1c' : '#d8ec3a');
      B.material.emissive.set(winter() ? '#ff6a00' : '#d8ec3a');
      pts = [0, 0];
      games = [0, 0];
      longest = 0;
      server = you;
      player.place(court.x + 1, court.z + 12.4, 0);
      game.act = you.arm;
      cam = null;
      ui.open('Tennis', true);
      ui.buttons([
        { text: 'Hit', key: 'Space', main: 1, down: () => press(), up: () => {} },
        { text: 'Leave', key: 'Esc', go: quit },
      ]);
      info();
      ready(true);
    });
  };
  // Both players in place for the next serve
  const ready = (first) => {
    state = 'serve';
    t = 0;
    b = null;
    path = null;
    B.visible = here.visible = soon.visible = shade.visible = false;
    bounces = 0;
    rally = 0;
    pressed = null;
    const d = deuce() ? 1 : -1,
      r = other(server);
    Object.assign(server, { hx: server.s * d * 0.75, hz: server.s * 12.12 });
    Object.assign(r, { hx: r.s * d * 2.9, hz: r.s * 12.7 });
    for (const p of [you, foe]) {
      p.plan = null;
      p.arm.set('ready', 'forehand');
      p.arm.lift = p.arm.up = 0;
      if (first) {
        p.X = p.hx;
        p.Z = p.hz;
      }
    }
    say();
  };
  const say = () => {
    if (server === you && state === 'serve') ui.tip(`${fault ? 'Second try. ' : 'You serve. '}${coarse ? 'Tap' : 'Press space'} to throw the ball up.`);
    else if (state === 'toss' && server === you) ui.tip(`${coarse ? 'Tap' : 'Press space'} again when the ball is at the top.`);
    else if (state === 'serve') ui.tip('Your opponent serves. Get ready.');
    else if (rally < 3) ui.tip(coarse ? 'Tap when the white ring closes on the gold one.' : 'Press space when the white ring closes on the gold one.');
    else ui.tip('');
  };
  const point = (p, why) => {
    if (state === 'over') return;
    state = 'over';
    t = 0;
    here.visible = soon.visible = false;
    longest = Math.max(longest, rally);
    const w = idx(p),
      l = 1 - w;
    let wait = 2.1;
    fault = 0;
    if (pts[w] === 3) {
      games[w]++;
      pts = [0, 0];
      server = other(server);
      if (games[w] === 2) {
        after = finish;
        wait = 2.6;
      } else after = ready;
      ui.say(`${why}\n${p === you ? 'You win the game' : 'Opponent wins the game'}`, 0);
    } else {
      pts[w]++;
      after = ready;
      const s = `${NAMES[pts[0]]} to ${NAMES[pts[1]]}`;
      ui.say(`${why}\n${pts[0] === 3 && pts[1] === 3 ? '40 to 40, the next point decides' : p === you ? `Your point, ${s}` : `Opponent's point, ${s}`}`, 0);
    }
    after.wait = wait;
    sound.play(p === you ? 'point-won' : 'point-lost', { wait: 0.15 });
    ui.tip('');
    info();
  };
  const finish = () => {
    state = 'menu';
    const won = games[0] > games[1];
    game.result = { won, games: [...games], longest };
    game.act = null;
    mine.visible = false;
    B.visible = false;
    ui.say('');
    sound.play(won ? 'win' : 'finish');
    ui.ask(won ? `You win, ${games[0]} games to ${games[1]}` : `Your opponent wins, ${games[1]} games to ${games[0]}`, `The longest rally had ${longest} ${longest === 1 ? 'hit' : 'hits'}.`, [
      { text: 'Play again', main: 1, go: () => begin(level === LEVELS.easy ? 'easy' : 'hard') },
      { text: level === LEVELS.easy ? 'Harder opponent' : 'Easy opponent', go: () => begin(level === LEVELS.easy ? 'hard' : 'easy') },
      { text: 'Leave', go: quit },
    ]);
  };

  // --- Hitting ---
  const contact = (p, kind) => {
    const s = p.arm.spot[kind];
    return [p.X - p.s * s[0], s[1] + p.arm.up, p.Z - p.s * s[2]];
  };
  // Send the ball from where it is to a place on the other side
  const send = (p, x, z, time, top, clear = 0.16) => {
    const v = T.aim(b, x, z, time, top, clear);
    Object.assign(b, v);
    last = p;
    bounces = 0;
    clock = rest = 0;
    path = T.path(b, 4.5);
    if (rally++) serving = false; // the serve has been returned
    p.plan = null;
    p.free = 0.5;
    p.hx = p.s * (0.15 - clamp(x * p.s * 0.12, -0.5, 0.5));
    p.hz = p.s * 12.5;
    sound.play('racket', { at: world(b.x, b.y, b.z), power: clamp(1.7 - time, 0.2, 1) });
    choose(other(p));
  };
  // Where can p meet the ball after its bounce?
  const choose = (p) => {
    const land = path.find((q) => q.n === 1),
      speed = p === you ? level.mine : level.his,
      react = p === you ? 0.12 : level.react;
    p.out = !land || !good(land.x, land.z);
    let best = null,
      cost = 1e9;
    for (const q of path) {
      if (q.n !== 1 || q.y < 0.45 || q.y > 1.5 || q.z * p.s < 1.5 || Math.abs(q.z) > 16.6) continue;
      for (const kind of ['forehand', 'backhand']) {
        const s = p.arm.spot[kind],
          x = q.x + p.s * s[0],
          z = q.z + p.s * s[2];
        if (Math.abs(z) > 15.4) continue;
        const need = Math.hypot(x - p.X, z - p.Z) / speed + react,
          c = Math.abs(q.y - 0.98) * 1.6 + Math.max(0, need - q.t) * 9 + q.t * 0.25 + (kind === 'backhand' ? 0.12 : 0) + Math.hypot(x - p.X, z - p.Z) * 0.03;
        if (c < cost) {
          cost = c;
          best = { kind, t: q.t, x, z, bx: q.x, by: q.y, bz: q.z, late: need - q.t };
        }
      }
    }
    p.plan = best;
    p.react = react;
    if (!best) return;
    p.arm.up = clamp(best.by - p.arm.spot[best.kind][1], -0.42, 0.45);
    if (p === foe) {
      // the opponent makes mistakes, more often when stretched
      const hard = clamp(best.late + 0.35, 0, 1);
      p.fail = best.late > 0.12 || p.out || Math.random() < level.miss + hard * 0.22 + Math.max(0, rally - 5) * 0.03 ? 1 : 0;
      p.miss = best.late > 0.12;
    }
  };
  const good = (x, z) => {
    const e = 0.04;
    if (last && z * last.s > 0) return false;
    if (serving) {
      // the box diagonally across
      const side = (deuce() ? -1 : 1) * last.s;
      return Math.abs(z) < BOX + e && x * side > -e && Math.abs(x) < SIDE + e;
    }
    return Math.abs(x) < SIDE + e && Math.abs(z) < BASE + e;
  };
  const press = () => {
    if (state === 'serve' && server === you && t > 0.35) return toss();
    if (state === 'toss' && server === you && !pressed) {
      const left = you.top - t; // seconds until the best moment
      if (left > 0.42) return;
      pressed = { err: LEAD - left };
      you.arm.set('hit');
      you.swing = 0;
      sound.play('racket-air', { power: 0.6 });
      return;
    }
    if (state !== 'rally' || last === you || pressed || !you.plan || you.out) return;
    const err = LEAD - (you.plan.t - clock); // below 0: early
    if (err < -level.window) {
      if (err > -level.window - 0.5) ui.say('A little later', 600);
      return;
    }
    if (err > level.window) return;
    pressed = { err };
    you.arm.set('hit', you.plan.kind);
    you.swing = 0;
    you.need = Math.max(LEAD, you.plan.t - clock);
    if (err > 0) {
      // late: the ball is met a little further on
      const q = path.find((k) => k.t >= clock + LEAD) || path[path.length - 1];
      you.plan = { ...you.plan, t: q.t, bx: q.x, by: q.y, bz: q.z };
      if (q.n > 1) pressed = null;
    }
    sound.play('racket-air', { power: 0.5 });
  };
  const myShot = () => {
    const k = clamp(pressed.err / level.window, -1, 1),
      q = 1 - Math.abs(k),
      fh = you.plan.kind === 'forehand' ? 1 : -1;
    // early goes across the body, late the other way
    const open = -Math.sign(foe.X || Math.random() - 0.5); // the side your opponent has left open
    let x = clamp(k * 3.4 * fh + aim * 2.6 + q * q * open * (aim ? 0 : 2.4) + (Math.random() - 0.5) * 0.8, -3.75, 3.75),
      z = -(8.3 + q * 2 + Math.random() * 0.6),
      time = mix(1.6, 1.02, q);
    if (Math.abs(k) > 0.82 && Math.random() < (level === LEVELS.easy ? 0.3 : 0.6)) Math.random() < 0.6 ? (x = Math.sign(x || 1) * 4.9) : (z = -13);
    ui.say(q > 0.72 ? 'Right on time' : k < 0 ? 'Early' : 'Late', 650);
    pressed = null;
    send(you, x, z, time, 0.5);
    say();
  };
  const hisShot = () => {
    const p = foe;
    if (p.fail) {
      if (Math.random() < 0.45) return send(p, (Math.random() - 0.5) * 6, 13.6, 1.35, 0.4);
      // into the net
      const T0 = (-b.z / 17) * 1.12,
        v = { vx: (you.X - b.x) * 0.3, vy: (0.55 - b.y + 5.6 * T0 * T0) / T0, vz: 17, top: 0.4 };
      Object.assign(b, v);
      last = p;
      bounces = 0;
      clock = rest = 0;
      path = T.path(b, 3);
      p.plan = null;
      p.free = 0.5;
      sound.play('racket', { at: world(b.x, b.y, b.z), power: 0.5 });
      return;
    }
    const away = level === LEVELS.hard ? -Math.sign(you.X || 1) : 0,
      x = clamp(away * level.wide * (0.4 + Math.random() * 0.6) + (away ? 0 : you.X * 0.5 + (Math.random() - 0.5) * 2 * level.wide), -3.6, 3.6);
    send(p, x, 8.2 + Math.random() * 2, mix(level.time[0], level.time[1], Math.random()), 0.5);
    say();
  };
  const toss = () => {
    state = 'toss';
    t = 0;
    serving = true;
    pressed = null;
    server.arm.set('back', 'serve');
    server.arm.up = 0;
    server.top = 0.98; // when the ball is at the right height, coming down
    const c = contact(server, 'serve');
    b = { x: c[0], y: 1.25, z: c[2], vx: 0, vz: 0, top: 0 };
    server.c = c;
    b.vy = (c[1] - 1.25 + 0.5 * 9.81 * server.top ** 2) / server.top;
    B.visible = true;
    server.swing = 0;
    say();
  };
  const serve = (p) => {
    const box = (deuce() ? -1 : 1) * p.s; // sign of x in the box
    let k = 0,
      time = level.serve,
      x,
      z = -p.s * 5.3;
    if (p === you) {
      k = clamp(pressed.err / 0.34, -1, 1);
      const q = 1 - Math.abs(k);
      time = mix(1.15, 0.68, q);
      x = box * clamp(1.9 + aim * box * 1.5 + (Math.random() - 0.5) * 0.8, 0.5, 3.6);
      if (Math.abs(k) > 0.86) z = -p.s * 7.9;
      ui.say(q > 0.72 ? 'Right on time' : k < 0 ? 'Early' : 'Late', 650);
    } else {
      x = box * (1 + Math.random() * 2.2);
      if (!fault && Math.random() < 0.12) z = -p.s * 7.6;
    }
    pressed = null;
    state = 'rally';
    send(p, x, z, time, 0.35, 0.08);
    say();
  };

  const world = (x, y, z) => [court.x + x, y0 + y, court.z + z];
  // Run towards a place, or back to the middle
  const run = (p, dt, side) => {
    let x = p.hx,
      z = p.hz,
      most = 3.6;
    const P = p.plan;
    if (state === 'rally' && P && !(p.out && p === you) && clock > p.react) {
      x = P.x;
      z = P.z;
      most = p === you ? level.mine : level.his;
    } else if (state === 'rally' && P) [x, z] = [p.X, p.Z];
    if (p === you && state === 'serve' && server === you && side) {
      p.hx = clamp(p.hx + side * dt * 2, deuce() ? 0.35 : -3.9, deuce() ? 3.9 : -0.35);
    }
    if ((p.free -= dt) > 0.25 || (state === 'toss' && p === server)) most = 0;
    const dx = x - p.X,
      dz = z - p.Z,
      d = Math.hypot(dx, dz),
      left = P ? Math.max(0.05, P.t - clock) : 1,
      want = d < 0.02 ? 0 : Math.min(most, P ? Math.max(1.4, (d / left) * 1.5) : d * 3.2, Math.sqrt(2 * 13 * d)),
      wx = d ? (dx / d) * want : 0,
      wz = d ? (dz / d) * want : 0,
      a = 1 - Math.exp(-dt * 11);
    p.vx += (wx - p.vx) * a;
    p.vz += (wz - p.vz) * a;
    p.X += p.vx * dt;
    p.Z += p.vz * dt;
    p.arm.moving = clamp(Math.hypot(p.vx, p.vz) / 3, 0, 1);
    const A = p.arm;
    // racket back in time for the stroke
    if (state === 'rally' && P && A.phase === 'ready' && P.t - clock < 0.75 && !(p.out && p === you)) A.set('back', P.kind);
    if (A.phase === 'back') A.t = Math.min(1, A.t + dt / 0.38);
    if (A.phase === 'ready') A.t = Math.min(1, A.t + dt / 0.3);
    if (A.phase === 'through' && (A.t += dt / 0.42) > 1.35) A.set('ready');
    if (b) {
      A.eyeTurn = Math.atan2(-(b.x - p.X) * p.s, -(b.z - p.Z) * p.s);
      A.eyeDown = clamp(Math.atan2(1.6 - b.y, Math.hypot(b.x - p.X, b.z - p.Z) + 0.4), -0.9, 0.5);
    } else A.eyeTurn = 0;
  };

  const game = {
    busy: true,
    act: null,
    start: menu,
    get state() {
      return state;
    },
    // for tests
    get now() {
      return { state, mine: server === you, t, clock, plan: you.plan && { ...you.plan }, out: you.out, last: last === you ? 'you' : 'foe', pts: [...pts], games: [...games], rally, best: state === 'toss' && server === you ? you.top - LEAD - t : you.plan ? you.plan.t - LEAD - clock : null, b: b && { ...b }, you: [you.X, you.Z], foe: [foe.X, foe.Z] };
    },
    key(code, repeat) {
      if (code === 'Space' || code === 'Enter') {
        if (!repeat) press();
        return true;
      }
      return !/^Arrow(Left|Right)|^Key[ADHM]$|^Shift/.test(code);
    },
    tap: () => press(),
    step(dt, input) {
      if (state === 'menu' || state === 'off') {
        me.vx = me.vz = 0;
        return true;
      }
      t += dt;
      aim = clamp(input.side, -1, 1);
      if (state === 'serve' && server === foe && t > 1.7) toss();
      const S = server;
      if (state === 'toss') {
        S.arm.lift = clamp(t / 0.3, 0, 1) * (1 - clamp((t - 0.6) / 0.4, 0, 1));
        b.vy -= 9.81 * dt;
        b.y += b.vy * dt;
        if (S === foe && !pressed && t > S.top - LEAD) {
          pressed = { err: 0 };
          S.arm.set('hit');
          S.swing = 0;
          sound.play('racket-air', { at: world(b.x, b.y, b.z), power: 0.6 });
        }
        if (pressed) {
          S.swing += dt / LEAD;
          S.arm.t = Math.min(1, S.swing);
          if (S.swing >= 1) {
            S.arm.up = clamp(b.y - S.arm.spot.serve[1], -0.5, 0.3);
            S.arm.set('through');
            serve(S);
          }
        } else if (b.y < 1.1 && b.vy < 0) {
          // not hit: catch it and try again
          B.visible = false;
          b = null;
          ready();
          ui.say('Try again', 900);
        }
      } else if (state === 'rally' || state === 'over') fly(dt);
      run(you, dt, aim);
      run(foe, dt, 0);
      if (state === 'rally') {
        const p = you.plan;
        if (pressed && last !== you && p) {
          you.swing += dt / you.need;
          you.arm.t = clamp(you.swing, 0, 1);
          if (clock >= p.t - 0.004 || you.swing >= 1) {
            meet(you);
            myShot();
            you.arm.set('through');
          }
        }
        const q = foe.plan;
        if (q && last !== foe && !foe.miss && !foe.out) {
          if (foe.arm.phase === 'back' && q.t - clock < LEAD) foe.arm.set('hit', q.kind);
          if (foe.arm.phase === 'hit') foe.arm.t = clamp(1 - (q.t - clock) / LEAD, 0, 1);
          if (clock >= q.t - 0.004) {
            meet(foe);
            hisShot();
            foe.arm.set('through');
          }
        }
      }
      if (state === 'over' && t > after.wait) {
        ui.say('');
        const f = after;
        f();
      }
      if (state === 'menu') return true;
      // the player
      const [x, , z] = world(you.X, 0, you.Z);
      me.x = x;
      me.z = z;
      me.y = ground.sample(x, z);
      me.b = null;
      me.vx = you.vx;
      me.vz = you.vz;
      me.heading = Math.PI;
      me.yaw = 0;
      me.pitch = 0;
      const o = foe.o || (foe.o = { floor: collide.footing });
      [o.x, , o.z] = world(foe.X, 0, foe.Z);
      o.y = ground.sample(o.x, o.z);
      o.vx = foe.vx;
      o.vz = foe.vz;
      o.heading = o.lookYaw = 0;
      o.lookPitch = 0;
      o.act = foe.arm;
      foe.man.update(dt, o);
      marks();
      return true;
    },
    camera(dt, c) {
      if (state === 'off' || (state === 'menu' && !cam)) return false;
      const tall = c.aspect < 1,
        x = you.X * (tall ? 0.72 : 0.5),
        [X, Y, Z] = world(x, tall ? 6.6 : 6.1, tall ? 19.2 : 18.9);
      if (!cam) cam = X;
      cam += (X - cam) * (1 - Math.exp(-dt * 4));
      c.position.set(cam, Y, Z);
      c.rotation.set(tall ? -0.36 : -0.33, 0, 0);
      const fov = tall ? 68 : 52;
      if (Math.abs(c.fov - fov) > 0.05) {
        c.fov = fov;
        c.updateProjectionMatrix();
      }
      return true;
    },
    end() {
      state = 'off';
      cam = null;
      mine.visible = his.visible = B.visible = here.visible = soon.visible = shade.visible = false;
      if (foe.man) foe.man.group.visible = false;
      game.act = null;
    },
  };
  // the ball starts from the strings, wherever they are
  const meet = (p) => {
    const q = p.plan;
    b.x = q.bx;
    b.y = q.by;
    b.z = q.bz;
  };
  const fly = (dt) => {
    if (!b) return;
    rest += dt;
    clock += dt;
    while (rest > 0) {
      const h = 1 / 120,
        z = b.z,
        hit = T.step(b, h);
      rest -= h;
      if (state === 'rally' && z * b.z <= 0 && b.y < T.netAt(b.x) + T.R && Math.abs(b.x) < 6.4) {
        b.vz *= -0.12;
        b.vx *= 0.2;
        b.vy *= 0.3;
        b.z = z;
        sound.play('tennis-net', { at: world(b.x, b.y, b.z) });
        lost('In the net');
      }
      if (hit) {
        if (Math.abs(b.vy) > 0.5) sound.play('tennis-bounce', { at: world(b.x, 0, b.z), power: clamp(Math.abs(b.vy) / 7, 0.1, 1) });
        bounces++;
        if (state === 'rally') {
          if (bounces === 1 && !good(b.x, b.z)) lost(b.z * last.s > 0 ? 'Too short' : serving ? 'Outside the box' : 'Out');
          else if (bounces === 2) point(last, last === you ? (rally === 1 ? 'Ace!' : 'Past your opponent!') : 'Missed');
        }
      }
      // the fence behind the court
      if (Math.abs(b.z) > 15.6) {
        b.z = Math.sign(b.z) * 15.6;
        b.vz *= -0.15;
        b.vx *= 0.4;
      }
    }
  };
  // The last hit was no good
  const lost = (why) => {
    if (serving && !fault) {
      fault = 1;
      state = 'over';
      t = 0;
      here.visible = soon.visible = false;
      ui.tip('');
      ui.say(`${why}. ${last === you ? 'You have a second serve.' : 'Second serve.'}`, 0);
      after = ready;
      after.wait = 1.5;
      return;
    }
    point(other(last), serving ? `${why}, double fault` : why);
  };
  const marks = () => {
    if (b) {
      B.position.set(...world(b.x, b.y, b.z));
      B.rotation.x += 0.3;
      B.scale.setScalar(clamp((you.Z + 7 - b.z) * 0.11, 1, 2.6)); // easier to see when it is far away
      shade.visible = state !== 'over' || b.y < 3;
      const s = world(b.x, 0.012, b.z);
      shade.position.set(...s);
    }
    const P = you.plan,
      left = P ? P.t - LEAD - clock : 9,
      on = state === 'rally' && last !== you && P && !you.out && !pressed && left > -level.window;
    here.visible = soon.visible = !!on;
    if (on) {
      // round the place where ball and racket meet
      const p = world(P.bx, 0.015, P.bz);
      here.position.set(...p);
      soon.position.set(...p);
      soon.scale.setScalar(0.4 + Math.max(0, left) * 1.5);
      soon.material.color.set(Math.abs(left) < level.window * 0.4 ? '#ffd23c' : '#ffffff');
    }
    if (state === 'toss' && server === you) ui.light(Math.abs(you.top - LEAD - t) < 0.13);
    else ui.light(on && Math.abs(left) < level.window * 0.4);
  };
  return game;
}
