// Pool: seven colours, first to put four away. The balls really roll, bounce and knock each other about.
import * as THREE from 'three';
import { pose, hand, palm, headTo, lean, toward, clamp, mix, ease, wrap, IDLE } from '../clubs/kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define,
  v1 = new THREE.Vector3(),
  q1 = new THREE.Quaternion(),
  e1 = new THREE.Euler(0, 0, 0, 'YXZ');
D('pool-hit', (s, p) => {
  s.tone(1900 + 500 * p, 0.035, { end: 1500, gain: 0.1 + 0.3 * p, wave: 'triangle' });
  s.noise(0.012, { type: 'highpass', freq: 3000, gain: 0.1 + 0.3 * p });
});
D('pool-cue', (s, p) => {
  s.tone(720, 0.05, { end: 420, gain: 0.18 + 0.3 * p, wave: 'triangle' });
  s.noise(0.02, { freq: 1400, gain: 0.15 + 0.2 * p });
});
D('pool-rail', (s, p) => s.tone(150, 0.07, { end: 90, gain: 0.12 + 0.35 * p }));
D('pool-drop', (s) => {
  s.tone(210, 0.12, { end: 90, gain: 0.4 });
  for (let i = 0; i < 4; i++) s.tone(330 - i * 25, 0.05, { gain: 0.12, delay: 0.13 + i * 0.09, wave: 'triangle' });
});
const R = 0.0285,
  COLS = ['#e2b32b', '#2c4f9e', '#c0392b', '#5b2c6f', '#d9722e', '#1f6b43', '#7a1f2b'],
  WIN = 4;

export function createPool({ me, player, ui, scene, crowd, collide, coarse, quit }, T) {
  // table: centre, height of the cloth, heading of the long side, half length and half width between the cushions
  const { x: X, z: Z, y: Y, turn = Math.PI / 2, hx = 1.13, hz = 0.57, floor } = T,
    // u along the table, w across
    ux = Math.sin(turn),
    uz = Math.cos(turn),
    world = (u, w) => [X + ux * u + uz * w, Z + uz * u - ux * w],
    headingOf = (du, dw) => Math.atan2(ux * du + uz * dw, uz * du - ux * dw),
    POCKETS = [[-hx, -hz], [0, -hz - 0.012], [hx, -hz], [-hx, hz], [0, hz + 0.012], [hx, hz]],
    A = hx + 0.14 + 0.36,
    B = hz + 0.14 + 0.36,
    ROUND = 4 * (A + B);
  const group = new THREE.Group(),
    geo = new THREE.SphereGeometry(R, 20, 14),
    balls = ['#f4f1e6', ...COLS].map((c, i) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.12 }));
      m.castShadow = true;
      group.add(m);
      return { i, m, u: 0, w: 0, vu: 0, vw: 0, in: false };
    }),
    cue = balls[0];
  const wood = new THREE.MeshStandardMaterial({ color: '#c99a5c', roughness: 0.4 }),
    dark = new THREE.MeshStandardMaterial({ color: '#2b1a14', roughness: 0.4 }),
    stickOf = () => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.95, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.475), wood),
        b = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.0145, 0.5, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.2), dark);
      a.castShadow = b.castShadow = true;
      g.add(a, b);
      g.rotation.order = 'YXZ';
      scene.add(g);
      g.visible = false;
      return g;
    },
    white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }),
    line = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.001, 1).translate(0, 0, 0.5), white),
    after = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.001, 1).translate(0, 0, 0.5), white),
    ghost = new THREE.Mesh(new THREE.RingGeometry(R * 0.82, R, 28).rotateX(-Math.PI / 2), white);
  group.add(line, after, ghost);

  // Where a person stands: a way round the table, from its corner at -A, -B
  const spot = (s) => {
    s = ((s % ROUND) + ROUND) % ROUND;
    if (s < 2 * A) return [-A + s, -B];
    s -= 2 * A;
    if (s < 2 * B) return [A, -B + s];
    s -= 2 * B;
    if (s < 2 * A) return [A - s, B];
    return [-A, B - (s - 2 * A)];
  };
  const along = (u, w) => {
    const d = [Math.abs(w + B), Math.abs(u - A), Math.abs(w - B), Math.abs(u + A)],
      k = d.indexOf(Math.min(...d));
    return k === 0 ? u + A : k === 1 ? 2 * A + w + B : k === 2 ? 2 * A + 2 * B + A - u : 4 * A + 2 * B + B - w;
  };
  // behind the cue ball, a little to the left of the cue
  const behind = (a) => {
    const du = -Math.sin(a),
      dw = -Math.cos(a),
      u0 = cue.u - Math.cos(a) * 0.24,
      w0 = cue.w + Math.sin(a) * 0.24,
      k = Math.min(du ? ((du > 0 ? A : -A) - u0) / du : 9, dw ? ((dw > 0 ? B : -B) - w0) / dw : 9);
    return along(clamp(u0 + du * k, -A, A), clamp(w0 + dw * k, -B, B));
  };
  // 0 upright, 1 down at the table: the cue and the body move together
  const down = (p) => ease(clamp((p.down - 0.15) / 0.6, 0, 1)),
    tip = new THREE.Vector3(),
    dir = new THREE.Vector3(),
    grip = new THREE.Vector3(),
    rest_ = new THREE.Vector3(),
    wrist = new THREE.Vector3(),
    point = new THREE.Vector3(),
    under = new THREE.Vector3();
  const player_ = (who) => {
    const p = { who, s: 0, h: 0, x: 0, z: 0, vx: 0, vz: 0, down: 0, stick: null, pull: 0, pots: 0 };
    p.act = pose((rig, t, dt) => {
      const k = down(p),
        S = p.stick;
      if (!S) return;
      // the cue as this person sees it: x to the left, y up, z ahead
      const sn = Math.sin(p.h),
        cs = Math.cos(p.h);
      tip.set((S.position.x - p.x) * cs - (S.position.z - p.z) * sn, S.position.y - floor, (S.position.x - p.x) * sn + (S.position.z - p.z) * cs);
      dir.set(0, 0, 1).applyQuaternion(S.quaternion);
      dir.set(dir.x * cs - dir.z * sn, dir.y, dir.x * sn + dir.z * cs);
      // low over the table, the left shoulder ahead, eyes along the cue
      lean(rig, 0.03 + 0.92 * k, -0.68 * k);
      if (k > 0) headTo(rig, 0, mix(0, 0.12, k));
      // the right hand holds the back of the cue beside the hip, the elbow high, the forearm hanging
      const d = mix(0.35, clamp((tip.z + p.pull - 0.05) / dir.z || 0, 0.7, 1.36), k);
      grip.copy(tip).addScaledVector(dir, -d);
      hand(rig, 'R', grip.toArray(), dir.toArray(), [mix(0.8, 0.25, k), mix(-1, 0.55, k), mix(-0.3, -1, k)]);
      if (k < 0.02) return;
      // the left hand lies flat on the table; the cue slides over it, between thumb and first finger
      const c = Math.max(0.17, (tip.z + p.pull - 0.66) / (dir.z || 1));
      rest_.copy(tip).addScaledVector(dir, -c);
      rest_.y += p.pull * dir.y;
      wrist.set(mix(0.24, rest_.x + 0.028, k), mix(0.84, rest_.y - 0.032, k), mix(0.08, rest_.z - 0.085, k));
      point.set(-0.12 * k, mix(-1, -0.1, k), mix(0.1, 1, k));
      under.set(k - 1, -k, 0);
      palm(rig, 'L', wrist, point, under, [1, -0.1, 0.1], mix(0.3, 0.12, k));
    });
    return p;
  };
  const you = player_('you'),
    foe = player_('foe');
  let state = 'ask',
    turn_ = you,
    aim = 0,
    rate = 0,
    push = null,
    power = 0,
    hitIn = 0,
    potted = [],
    rest = 0,
    plan = null,
    think = 0,
    shots = 0,
    eyeAt = null,
    camSide = -1,
    easy = true;
  const other = (p) => (p === you ? foe : you),
    still = () => balls.every((b) => b.in || (b.vu === 0 && b.vw === 0)),
    left = () => balls.filter((b, i) => i && !b.in);

  const rack = () => {
    const rnd = () => (Math.random() - 0.5) * 0.0012;
    [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, 0]].forEach(([r, c], i) => Object.assign(balls[i + 1], { u: hx * 0.42 + r * R * 1.76 + rnd(), w: c * R * 1.02 + rnd(), vu: 0, vw: 0, in: false }));
    Object.assign(cue, { u: -hx * 0.5, w: 0.04, vu: 0, vw: 0, in: false });
  };
  // How far the cue ball gets along a direction, and what it meets
  const look = (a, from = cue, skip = null) => {
    const du = Math.sin(a),
      dw = Math.cos(a);
    let k = Math.min(du ? ((du > 0 ? hx - R : R - hx) - from.u) / du : 9, dw ? ((dw > 0 ? hz - R : R - hz) - from.w) / dw : 9),
      hit = null;
    for (const b of balls) {
      if (b === from || b === skip || b.in || b === cue) continue;
      const x = b.u - from.u,
        z = b.w - from.w,
        f = x * du + z * dw,
        q = x * x + z * z - f * f;
      if (f <= 0 || q >= 4 * R * R) continue;
      const d = f - Math.sqrt(4 * R * R - q);
      if (d < k) (k = d), (hit = b);
    }
    return { k, hit, u: from.u + du * k, w: from.w + dw * k };
  };
  const roll = (dt) => {
    const n = Math.ceil(dt / 0.002),
      h = dt / n;
    for (let q = 0; q < n; q++) {
      for (const b of balls) {
        if (b.in) continue;
        const v = Math.hypot(b.vu, b.vw);
        if (!v) continue;
        const w = Math.max(0, v - (0.2 + 0.14 * v) * h);
        if (w < 0.006) {
          b.vu = b.vw = 0;
          continue;
        }
        b.vu *= w / v;
        b.vw *= w / v;
        b.u += b.vu * h;
        b.w += b.vw * h;
        let gone = false,
          mouth = false;
        POCKETS.forEach(([pu, pw], i) => {
          const d = Math.hypot(b.u - pu, b.w - pw);
          if (d < (i % 3 === 1 ? 0.056 : 0.066)) gone = true;
          else if (d < 0.082) mouth = true;
        });
        if (gone) {
          b.in = true;
          b.vu = b.vw = 0;
          potted.push(b);
          sound.play('pool-drop', { at: at(b), gain: 0.9 });
          continue;
        }
        if (mouth) continue;
        const e = 0.76;
        if (Math.abs(b.u) > hx - R) (b.u = Math.sign(b.u) * (hx - R)), (b.vu *= -e), sound.play('pool-rail', { at: at(b), power: clamp(v / 3, 0, 1) });
        if (Math.abs(b.w) > hz - R) (b.w = Math.sign(b.w) * (hz - R)), (b.vw *= -e), sound.play('pool-rail', { at: at(b), power: clamp(v / 3, 0, 1) });
      }
      for (let i = 0; i < balls.length; i++)
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i],
            b = balls[j];
          if (a.in || b.in) continue;
          const du = b.u - a.u,
            dw = b.w - a.w,
            d = Math.hypot(du, dw);
          if (d >= 2 * R || d < 1e-6) continue;
          const nu = du / d,
            nw = dw / d,
            o = (2 * R - d) / 2,
            v = (a.vu - b.vu) * nu + (a.vw - b.vw) * nw;
          a.u -= nu * o;
          a.w -= nw * o;
          b.u += nu * o;
          b.w += nw * o;
          if (v <= 0) continue;
          const k = v * 0.97;
          a.vu -= nu * k;
          a.vw -= nw * k;
          b.vu += nu * k;
          b.vw += nw * k;
          sound.play('pool-hit', { at: at(a), power: clamp(v / 3, 0, 1) });
        }
    }
  };
  const at = (b) => {
    const [x, z] = world(b.u, b.w);
    return [x, Y + R, z];
  };
  // The other player picks the easiest pot, and does not always hit it as meant
  const choose = () => {
    let best = null;
    for (const b of left())
      for (const [pu, pw] of POCKETS) {
        const d = Math.hypot(pu - b.u, pw - b.w),
          nu = (pu - b.u) / d,
          nw = (pw - b.w) / d,
          gu = b.u - nu * 2 * R,
          gw = b.w - nw * 2 * R,
          c = Math.hypot(gu - cue.u, gw - cue.w),
          cut = ((gu - cue.u) * nu + (gw - cue.w) * nw) / (c || 1);
        if (cut < 0.35) continue;
        const a = Math.atan2(gu - cue.u, gw - cue.w),
          first = look(a);
        if (first.hit !== b) continue;
        const way = look(Math.atan2(nu, nw), b, b);
        if (way.hit && way.k < d - 0.05) continue;
        const v = cut * 2 - d * 0.5 - c * 0.35;
        if (!best || v > best.v) best = { v, a, p: clamp((0.75 + 0.55 * d + 0.35 * c) / cut / 3.6, 0.16, 0.8) };
      }
    if (!best) {
      const b = left()[(Math.random() * left().length) | 0];
      best = { a: Math.atan2(b.u - cue.u, b.w - cue.w), p: 0.5 };
    }
    const off = easy ? 0.05 : 0.012;
    return { a: best.a + (Math.random() + Math.random() - 1) * off, p: best.p };
  };
  const shoot = (p) => {
    shots++;
    state = 'hit';
    hitIn = 0.09;
    power = p;
    potted = [];
  };
  const press = () => {
    if (state === 'aim' && turn_ === you && !push) push = { t: 0 };
  };
  const loose = () => {
    if (!push) return;
    const p = power;
    push = null;
    shoot(Math.max(0.05, p));
  };
  const say = () => ui.info(`You ${you.pots} : ${foe.pots} them\nFirst to ${WIN}`);
  const next = (p) => {
    turn_ = p;
    state = 'aim';
    power = 0;
    plan = null;
    if (cue.in) {
      cue.in = false;
      cue.vu = cue.vw = 0;
      cue.w = 0;
      cue.u = -hx * 0.5;
      for (let i = 0; i < 20 && balls.some((b) => b !== cue && !b.in && Math.hypot(b.u - cue.u, b.w - cue.w) < 2.2 * R); i++) cue.w += 0.05 * (i % 2 ? -i : i);
    }
    if (p === foe) {
      plan = choose();
      camSide = spot(behind(plan.a))[1] > 0 ? -1 : 1; // the picture from the free side
      think = 1.6 + Math.random() * 0.7;
    } else {
      camSide = -1;
      // start by looking at the nearest ball
      const b = left().sort((a, c) => Math.hypot(a.u - cue.u, a.w - cue.w) - Math.hypot(c.u - cue.u, c.w - cue.w))[0];
      if (b) aim = Math.atan2(b.u - cue.u, b.w - cue.w) + 0.06;
    }
    ui.quiet(p === foe);
    say();
    ui.tip(p === foe ? 'Their turn' : coarse ? 'Turn with the left thumb. Hold Shoot, let go for more or less power' : 'Left and right arrows aim. Hold the space bar, let go for more or less power');
  };
  const settle = () => {
    const good = potted.filter((b) => b !== cue).length,
      foul = potted.includes(cue),
      p = turn_;
    p.pots += good;
    say();
    if (p.pots >= WIN || !left().length) return over(you.pots >= foe.pots);
    if (foul) ui.say(p === you ? 'The white went in. Their turn' : 'They sank the white. Your turn', 1700);
    else if (good) ui.say(p === you ? (good > 1 ? 'Two at once!' : 'In! Go again') : 'They go again', 1300);
    next(good && !foul ? p : other(p));
  };
  const over = (won) => {
    state = 'over';
    game.result = { won, score: [you.pots, foe.pots], shots };
    sound.play(won ? 'win' : 'finish');
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    rest = 1.4;
  };
  const go = (e) => {
    easy = e;
    rack();
    you.pots = foe.pots = shots = 0;
    scene.add(group);
    foe.man = crowd.list[0];
    foe.man.group.visible = true;
    foe.man.still();
    for (const p of [you, foe]) (p.stick ??= stickOf()), (p.stick.visible = true), (p.down = 0);
    you.s = along(-A, 0);
    foe.s = along(0.4, B);
    eyeAt = null;
    ui.open('Pool', true);
    ui.buttons([{ text: 'Shoot', key: 'Space', main: 1, down: press, up: loose }, { text: 'Leave', key: 'Esc', go: quit }]);
    next(you);
  };
  const walk = (p, dt, want) => {
    let d = want - p.s;
    d -= ROUND * Math.round(d / ROUND);
    const v = clamp(d * 5, -1.9, 1.9);
    p.s += v * dt;
    const [u, w] = spot(p.s),
      [x, z] = world(u, w);
    p.vx = dt ? (x - p.x) / dt : 0;
    p.vz = dt ? (z - p.z) / dt : 0;
    if (Math.hypot(p.vx, p.vz) > 3) p.vx = p.vz = 0;
    p.x = x;
    p.z = z;
    return Math.abs(d);
  };
  const game = {
    busy: true,
    walks: true,
    act: null,
    show: false, // for films: keep you in the picture
    start() {
      crowd.need(1);
      state = 'ask';
      ui.ask('A game of pool', `Seven balls. The first to put ${WIN} into the pockets wins; when one goes in, you go again. The white line shows where the ball will go.`, [
        { text: 'Easy', main: 1, go: () => go(true) },
        { text: 'Harder', go: () => go(false) },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get at() {
      return { mine: turn_ === you, balls: balls.map((b) => [b.u, b.w, b.in]), pots: [you.pots, foe.pots], power, choose, world };
    },
    set aim(a) {
      aim = a;
    },
    key(code, repeat) {
      if (code === 'Space' && !repeat) press();
      return code === 'Space';
    },
    keyUp(code) {
      if (code === 'Space') loose();
    },
    step(dt, input) {
      me.vx = me.vz = 0;
      if (state === 'ask') return true;
      if (state === 'aim') {
        if (turn_ === you) {
          const s = Math.abs(input.side) > 0.15 ? input.side : 0;
          rate = s ? toward(rate, s * 1.1, dt, 1.6) : 0;
          if (s && Math.abs(rate) < 0.05) rate = s * 0.05;
          if (!push) aim += rate * dt;
          if (push) {
            push.t += dt;
            const k = (push.t / 1.25) % 2;
            power = k < 1 ? k : 2 - k;
          }
          ui.meter({ label: 'Power', v: power });
        } else {
          ui.meter(null);
          aim += wrap(plan.a - aim) * (1 - Math.exp(-dt * 5));
          if ((think -= dt) < 0.45) power = toward(power, plan.p, dt, 9);
          if (think <= 0 && foe.down > 0.9) (aim = plan.a), shoot(plan.p);
        }
      } else if (state === 'hit' && (hitIn -= dt) <= 0) {
        const v = 0.25 + 4.1 * power ** 1.25;
        turn_.stay = 2.2;
        cue.vu = Math.sin(aim) * v;
        cue.vw = Math.cos(aim) * v;
        sound.play('pool-cue', { at: at(cue), power });
        state = 'roll';
        rest = 0.35;
      } else if (state === 'roll') {
        roll(dt);
        if (still() && (rest -= dt) <= 0) settle();
      } else if (state === 'over' && rest > 0 && (rest -= dt) <= 0) {
        const r = game.result;
        ui.ask(r.won ? 'You win' : 'They win this one', `${r.score[0]} to ${r.score[1]}, in ${r.shots} shots.`, [
          { text: 'Play again', main: 1, go: () => go(easy) },
          { text: 'Leave', go: quit },
        ]);
      }
      // people
      for (const p of [you, foe]) {
        const on = p === turn_ && (state === 'aim' || state === 'hit'),
          d = walk(p, dt, on ? behind(aim) : state === 'roll' || state === 'over' ? p.s : along(p === you ? -A : A, p === you ? B * 0.9 : -B * 0.9)),
          near = on && d < 0.12;
        // after the shot stay down for a moment, the cue where it met the ball
        p.stay = on ? 0 : Math.max(0, (p.stay || 0) - dt);
        p.down = toward(p.down, near || p.stay ? 1 : 0, dt, on ? 6 : 3);
        p.pull = state === 'hit' || p.stay ? -0.06 : near ? 0.02 + power * 0.2 : p.pull;
        if (on) p.spot = at(cue).slice();
        const face = on || state === 'roll' ? (on ? headingOf(Math.sin(aim), Math.cos(aim)) : Math.atan2(X - p.x, Z - p.z)) : Math.atan2(X - p.x, Z - p.z),
          v = Math.hypot(p.vx, p.vz);
        p.h += wrap((v > 0.5 && !near ? Math.atan2(p.vx, p.vz) : face) - p.h) * (1 - Math.exp(-dt * 9));
        const S = p.stick;
        // upright beside the person, or along the shot
        const k = down(p);
        S.position.set(p.x + Math.sin(p.h) * 0.29 - Math.cos(p.h) * 0.3, floor + 1.47, p.z + Math.cos(p.h) * 0.29 + Math.sin(p.h) * 0.3);
        S.quaternion.setFromEuler(e1.set(-Math.PI / 2, 0, 0));
        if (k > 0 && p.spot) {
          const a = headingOf(Math.sin(aim), Math.cos(aim)),
            g = R + 0.012 + p.pull;
          S.position.lerp(v1.set(p.spot[0] - Math.sin(a) * g, Y + R + 0.026, p.spot[2] - Math.cos(a) * g), k);
          S.quaternion.slerp(q1.setFromEuler(e1.set(0.075, a, 0)), k);
        }
      }
      Object.assign(me, { x: you.x, z: you.z, y: floor, vx: you.vx, vz: you.vz, heading: you.h, yaw: you.h + Math.PI, pitch: 0 });
      game.act = state === 'over' && game.result.won ? game.won || (game.won = IDLE.cheer()) : you.act;
      const o = foe.o || (foe.o = { floor: collide.footing });
      Object.assign(o, { x: foe.x, y: floor, z: foe.z, vx: foe.vx, vz: foe.vz, heading: foe.h, lookYaw: foe.h, lookPitch: 0, act: foe.act });
      foe.man.update(dt, o);
      // balls and the aiming line
      for (const b of balls) {
        const [x, z] = world(b.u, b.w);
        b.m.visible = !b.in;
        b.m.position.set(x, Y + R, z);
      }
      const show = state === 'aim' && turn_ === you && you.down > 0.5;
      line.visible = ghost.visible = show;
      after.visible = false;
      if (show) {
        const l = look(aim),
          a = headingOf(Math.sin(aim), Math.cos(aim)),
          q = at(cue),
          [gx, gz] = world(l.u, l.w);
        line.position.set(q[0], Y + 0.004, q[2]);
        line.rotation.y = a;
        line.scale.z = Math.max(0.001, l.k);
        ghost.position.set(gx, Y + 0.005, gz);
        if (l.hit) {
          const du = l.hit.u - l.u,
            dw = l.hit.w - l.w,
            [hx1, hz1] = world(l.hit.u, l.hit.w);
          after.visible = true;
          after.position.set(hx1, Y + 0.004, hz1);
          after.rotation.y = headingOf(du, dw);
          after.scale.z = 0.24;
        }
      }
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      const tall = c.aspect < 1,
        close = (state === 'aim' || state === 'hit') && turn_ === you && you.down > 0.4,
        a = headingOf(Math.sin(aim), Math.cos(aim)),
        q = at(cue);
      let w;
      if (close) w = [q[0] - Math.sin(a) * 0.95, Y + 0.62, q[2] - Math.cos(a) * 0.95, q[0] + Math.sin(a) * 0.55, Y, q[2] + Math.cos(a) * 0.55];
      else {
        const [ox, oz] = world(-hx * 0.45, camSide * (tall ? 1.75 : 1.5));
        w = [ox, Y + 1.4, oz, X, Y - 0.05, Z];
      }
      eyeAt = eyeAt ? eyeAt.map((v, i) => toward(v, w[i], dt, close ? 5 : 3)) : w;
      c.position.set(...eyeAt.slice(0, 3));
      c.lookAt(...eyeAt.slice(3));
      const f = tall ? 74 : 56;
      if (Math.abs(c.fov - f) > 0.05) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      // you stand where the picture is taken from
      game.hide = close && !game.show;
      return true;
    },
    end() {
      group.removeFromParent();
      for (const p of [you, foe]) if (p.stick) p.stick.visible = false;
      if (foe.man) foe.man.group.visible = false;
      push = null;
      state = 'ask';
      game.act = null;
      game.hide = false;
      ui.quiet(false);
    },
  };
  return game;
}
