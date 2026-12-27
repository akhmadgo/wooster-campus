// Ping pong: you run to the ball by yourself. Press as it reaches you; the arrows choose the corner. First to five.
import * as THREE from 'three';
import { pose, hand, open, lean, toward, clamp, mix, ease, IDLE } from '../clubs/kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('pong-bat', (s, p) => {
  s.tone(980, 0.04, { end: 760, gain: 0.2 + 0.2 * p, wave: 'triangle' });
  s.noise(0.012, { freq: 2400, gain: 0.2 });
});
D('pong-table', (s) => s.tone(1380, 0.035, { end: 1180, gain: 0.25, wave: 'triangle' }));
D('pong-floor', (s) => s.tone(640, 0.05, { end: 520, gain: 0.16, wave: 'triangle' }));
const L = 1.37,
  W = 0.76,
  WIN = 5,
  STAND = L + 0.5,
  LOW = 0.02, // radius of the ball
  G = 9.8,
  dir = new THREE.Vector3(),
  face = new THREE.Vector3(),
  across = new THREE.Vector3(),
  turned = new THREE.Matrix4();

export function createPong({ me, player, ui, scene, crowd, collide, coarse, quit }, T) {
  // table: centre, floor, heading of the long side. u along the table towards the other player, v to your right
  const { x: X, z: Z, floor, turn = Math.PI / 2 } = T,
    H = floor + 0.762,
    ux = Math.sin(turn),
    uz = Math.cos(turn),
    world = (u, v) => [X + ux * u - uz * v, Z + uz * u + ux * v];
  const ball = new THREE.Mesh(new THREE.SphereGeometry(LOW, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#777777' })),
    bat = (k) => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.014, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: k, roughness: 0.7 })),
        b = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.022).translate(0, -0.12, 0), new THREE.MeshStandardMaterial({ color: '#c99a5c' }));
      a.castShadow = true;
      g.add(a, b);
      return g;
    },
    mine = bat('#b3261e'),
    his = bat('#1d1d20');
  ball.castShadow = true;
  // sw: the swing from 0 to 1; v: how far to the side the ball is met
  const swing = (b) =>
    pose((rig, t, dt, a) => {
      a.sw = a.go ? Math.min(1, a.sw + dt / 0.3) : 0;
      if (a.sw >= 1) a.go = false;
      const k = a.go ? ease(a.sw) : 0,
        f = a.fore ? 1 : -1, // to the right of the body or across it
        x = mix(-0.32 * f - (a.fore ? 0 : 0.12), 0.05 * f - 0.1, k),
        z = mix(0.3, 0.62, Math.sin(k * Math.PI * 0.75)),
        y = mix(0.98, 1.22, k);
      lean(rig, 0.24, a.fore ? mix(-0.25, 0.2, k) : mix(0.25, -0.1, k));
      a.x = toward(a.x ?? x, x, dt, a.go ? 40 : 12);
      // the blade carries on from the forearm, out to the side on the right and across the body on the left
      a.f = toward(a.f ?? f, f, dt, a.go ? 30 : 10);
      const m = (a.f + 1) / 2;
      dir.set(mix(0.62, -0.72, m), mix(0.5, 0.3, m) + 0.2 * k, mix(0.5, 0.55, m)).normalize();
      hand(rig, 'R', [a.x, y, z], dir.toArray(), [-0.55, -1, -0.45]);
      open(rig, 'L', [0.29, 1.04, 0.37], [-0.7, -0.7, 0.1], [0.45, -1, -0.35], [-0.25, 0.05, 0.1], 0.3);
      face.set(0, -0.12, 1).addScaledVector(dir, -(dir.z - 0.12 * dir.y)).normalize();
      b.quaternion.setFromRotationMatrix(turned.makeBasis(across.crossVectors(dir, face), dir, face));
      b.position.set(a.x, y, z).addScaledVector(dir, 0.12);
    }, { sw: 0, go: false, fore: true });
  const side = (n) => ({ n, v: 0, vv: 0, act: null, pts: 0, bat: null }),
    you = side(-1),
    foe = side(1);
  let state = 'ask',
    fly = null, // { t, a, b, c, ta, tb } from a over the bounce b to c
    server = you,
    serves = 0,
    t = 0,
    rally = 0,
    want = 0,
    pressed = null,
    rest = 0,
    hard = false,
    best = 0,
    foeOut = false;
  const other = (p) => (p === you ? foe : you);
  // to: where it comes down on the other side; quick 0..1
  const send = (p, to, quick, h0 = 0.18) => {
    const s = -p.n, // travels this way
      a = [p.n * (L + 0.18), p.v + (p === you ? 0.22 : -0.22), h0],
      b = [s * mix(0.72, 1.08, quick), to, 0],
      ta = mix(0.62, 0.4, quick),
      tb = mix(0.42, 0.29, quick),
      k = 1 + tb / ta * 0.9;
    fly = { from: p, t: 0, a, b, c: [s * (L + 0.18), clamp(a[1] + (to - a[1]) * k, -1.15, 1.15), 0.2], ta, tb, hit: false, quick };
    sound.play('pong-bat', { at: spot(a), power: quick });
    p.act.go = true;
    p.act.sw = 0.35;
    rally++;
    pressed = null;
    foeOut = false;
  };
  const spot = ([u, v, h]) => {
    const [x, z] = world(u, v);
    return [x, H + LOW + h, z];
  };
  // height on a parabola from h0 to h1 in time T
  const arc = (h0, h1, T, q) => h0 + ((h1 - h0) / T + (G * T) / 2) * q - (G * q * q) / 2;
  const info = () => ui.info(`You ${you.pts} : ${foe.pts} them${rally > 3 ? `\n${rally} hits` : ''}`);
  const point = (p, why) => {
    p.pts++;
    best = Math.max(best, rally);
    info();
    state = 'point';
    rest = 1.5;
    ui.say(why, 1300);
    sound.play(p === you ? 'point-won' : 'point-lost');
  };
  const press = () => {
    if (state === 'serve' && server === you) {
      state = 'play';
      send(you, clamp(want * 0.5, -0.55, 0.55), 0.25);
    } else if (state === 'play' && fly?.from === foe && !pressed) {
      const off = fly.t - (fly.ta + fly.tb); // early is below zero
      if (off < -0.42) return; // far too soon: ignored
      pressed = { off };
      you.act.go = true;
      you.act.sw = 0;
    }
  };
  const next = () => {
    serves++;
    server = serves % 4 < 2 ? you : foe;
    state = 'serve';
    rally = 0;
    fly = null;
    rest = server === you ? 0 : 1.1;
    ui.tip(server === you ? (coarse ? 'Your serve. Tap Hit' : 'Your serve. Press the space bar') : coarse ? 'Tap Hit when the ball gets to you. The left thumb picks the side' : 'Space bar when the ball gets to you. Hold left or right to pick the side');
  };
  const go = (h) => {
    hard = h;
    you.pts = foe.pts = serves = best = 0;
    serves = -1;
    foe.man = crowd.list[1];
    foe.man.group.visible = true;
    foe.man.still();
    you.act = swing(mine);
    foe.act = swing(his);
    player.avatar.group.add(mine);
    foe.man.group.add(his);
    scene.add(ball);
    you.v = foe.v = 0;
    ui.open('Ping pong', true);
    ui.buttons([{ text: 'Hit', key: 'Space', main: 1, down: press, up() {} }, { text: 'Leave', key: 'Esc', go: quit }]);
    info();
    next();
  };
  const over = () => {
    state = 'over';
    rest = 1.6;
    const won = you.pts > foe.pts;
    game.result = { won, score: [you.pts, foe.pts], best };
    ui.buttons([]);
    ui.tip('');
    sound.play(won ? 'win' : 'finish');
  };
  const game = {
    busy: true,
    walks: true,
    act: null,
    start() {
      crowd.need(2);
      state = 'ask';
      ui.ask('Ping pong', `First to ${WIN} points. You move to the ball by yourself; ${coarse ? 'tap Hit' : 'press the space bar'} when it reaches you. The better the timing, the faster it goes.`, [
        { text: 'Easy', main: 1, go: () => go(false) },
        { text: 'Harder', go: () => go(true) },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get at() {
      return { due: fly?.from === foe ? fly.ta + fly.tb - fly.t : null, serve: state === 'serve' && server === you, pts: [you.pts, foe.pts], rally, best };
    },
    key(code, repeat) {
      if (code === 'Space' && !repeat) press();
      return code === 'Space';
    },
    step(dt, input) {
      me.vx = me.vz = 0;
      if (state === 'ask') return true;
      want = toward(want, Math.abs(input.side) > 0.2 ? Math.sign(input.side) : 0, dt, 14);
      if (state === 'serve' && server === foe && (rest -= dt) <= 0) {
        state = 'play';
        send(foe, (Math.random() - 0.5) * 0.8, 0.12);
      }
      if (state === 'point' && (rest -= dt) <= 0) {
        if (Math.max(you.pts, foe.pts) >= WIN) over();
        else next();
      }
      if (state === 'over' && rest > 0 && (rest -= dt) <= 0) {
        const r = game.result;
        ui.ask(r.won ? 'You win' : 'They win this one', `${r.score[0]} to ${r.score[1]}. Longest rally: ${r.best} hits.`, [
          { text: 'Play again', main: 1, go: () => go(hard) },
          { text: 'Leave', go: quit },
        ]);
      }
      // the ball
      let at = null;
      if (fly) {
        const f = fly,
          was = f.t;
        f.t += dt;
        const all = f.ta + f.tb;
        if (f.t < f.ta) {
          const q = f.t / f.ta;
          at = [mix(f.a[0], f.b[0], q), mix(f.a[1], f.b[1], q), Math.max(0, arc(f.a[2], 0, f.ta, f.t))];
          // over the net, whatever the arc says
          if (Math.abs(at[0]) < 0.25) at[2] = Math.max(at[2], 0.17);
        } else {
          if (was < f.ta) sound.play('pong-table', { at: spot(f.b) });
          const q = (f.t - f.ta) / f.tb;
          at = [f.b[0] + (f.c[0] - f.b[0]) * q, f.b[1] + (f.c[1] - f.b[1]) * q, arc(0, f.c[2], f.tb, f.t - f.ta)];
        }
        if (state === 'play') {
          if (f.from === foe) {
            // yours: the press is judged when the ball is there, and a little after
            if (pressed && f.t >= all + Math.min(0, pressed.off) * 0 && f.t >= all) {
              const e = Math.abs(pressed.off);
              if (e < 0.17) {
                const q = 1 - e / 0.17;
                send(you, clamp(want * 0.62 + (1 - q) * (Math.random() - 0.5) * 0.5, -0.68, 0.68), 0.25 + 0.7 * q);
                if (q > 0.8) ui.say('Smack!', 500);
              } else pressed.late = true;
            }
            if (f === fly && f.t > all + 0.17) point(foe, pressed ? (pressed.off < 0 ? 'Too early' : 'Too late') : 'Missed it');
          } else if (f.t >= all) {
            const stretch = Math.abs(f.c[1] - foe.v),
              chance = clamp((hard ? 1.02 : 0.95) - stretch * (hard ? 0.4 : 0.62) - f.quick * (hard ? 0.1 : 0.2) - rally * 0.012, 0.12, 0.98);
            if (Math.random() < chance) send(foe, (Math.random() - 0.5) * (hard ? 1.25 : 1), hard ? 0.35 + 0.4 * Math.random() : 0.12 + 0.3 * Math.random());
            else {
              foe.act.go = true;
              foe.act.sw = 0;
              point(you, stretch > 0.35 ? 'Past them!' : 'Your point');
            }
          }
          info();
        }
        if (at && at[2] < -0.7) (at[2] = -0.74), f.floor || ((f.floor = true), sound.play('pong-floor', { at: spot(at) }));
      } else if (state === 'serve') {
        const p = server;
        at = [p.n * (L + 0.12), p.v + (p === you ? -0.18 : 0.18), 0.22];
      }
      ball.visible = !!at;
      if (at) ball.position.set(...spot(at));
      // both go where the ball will come
      for (const p of [you, foe]) {
        const mineNow = fly && fly.from !== p && state === 'play',
          y = mineNow ? fly.c[1] : 0,
          s = p === you ? 1 : -1,
          fore = p === you ? y - p.v > -0.12 : y - p.v < 0.12,
          w = mineNow ? y - (fore ? 0.24 : -0.16) * s : p.v * 0.6;
        if (mineNow && !p.act.go) p.act.fore = fore;
        const old = p.v;
        p.v += clamp((w - p.v) * 7, -2.6, 2.6) * (p === foe && !hard ? 0.7 : 1) * dt;
        p.vv = dt ? (p.v - old) / dt : 0;
      }
      const put = (p, o) => {
        const [x, z] = world(p.n * STAND, p.v);
        o.x = x;
        o.z = z;
        o.y = floor;
        o.vx = -uz * p.vv;
        o.vz = ux * p.vv;
        o.heading = p === you ? turn : turn + Math.PI;
      };
      put(you, me);
      me.yaw = turn + Math.PI;
      me.pitch = 0;
      const o = foe.o || (foe.o = { floor: collide.footing });
      put(foe, o);
      o.lookYaw = o.heading;
      o.lookPitch = 0;
      o.act = state === 'over' && !game.result.won ? foe.won || (foe.won = IDLE.cheer()) : foe.act;
      his.visible = o.act === foe.act;
      foe.man.update(dt, o);
      game.act = state === 'over' && game.result.won ? game.won || (game.won = IDLE.cheer()) : you.act;
      mine.visible = game.act === you.act;
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      const tall = c.aspect < 1,
        [x, z] = world(-STAND - (tall ? 1.9 : 1.5), 0.62 + you.v * 0.35),
        [a, b] = world(0.35, 0.1);
      c.position.set(x, H + (tall ? 1.35 : 1.18), z);
      c.lookAt(a, H + 0.05, b);
      const f = tall ? 66 : 52;
      if (Math.abs(c.fov - f) > 0.05) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      return true;
    },
    end() {
      ball.removeFromParent();
      mine.removeFromParent();
      his.removeFromParent();
      if (foe.man) foe.man.group.visible = false;
      state = 'ask';
      fly = null;
      game.act = null;
    },
  };
  return game;
}
