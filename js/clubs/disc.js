// Ultimate frisbee: pass the disc round with four others. Throw to the one with a hand up, run to catch the pass that comes back.
import * as THREE from 'three';
import { pose, hand, open, lean, lens, toward, clamp, mix, ease, wrap, IDLE } from './kit.js';
import { seat } from '../moves.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('disc', (s, p) => s.noise(0.55, { type: 'bandpass', freq: 420, to: 900, q: 1.6, gain: 0.08 + p * 0.12, attack: 0.1 }));
D('disc-catch', (s) => {
  s.tone(210, 0.07, { end: 120, gain: 0.45 });
  s.noise(0.05, { type: 'lowpass', freq: 1300, gain: 0.35 });
});
const LONG = 75,
  dir = new THREE.Vector3(),
  at = new THREE.Vector3(),
  face = new THREE.Vector3(0, 1, 0);

export const makeDisc = () => {
  const P = [[0, 0.022], [0.09, 0.021], [0.122, 0.014], [0.136, 0], [0.133, -0.012], [0.127, -0.003], [0.11, 0.008], [0, 0.012]].map((q) => new THREE.Vector2(...q)),
    m = new THREE.Mesh(new THREE.LatheGeometry(P, 28), new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.45, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.07, 24).rotateX(-Math.PI / 2).translate(0, 0.0235, 0), new THREE.MeshStandardMaterial({ color: '#c9962f', roughness: 0.5 }));
  m.add(ring);
  m.castShadow = true;
  return m;
};
// ready: disc in hand; wind and throw: across the body; reach: both hands out to catch; up: a hand in the air
const thrower = () =>
  pose((rig, t, dt, a) => {
    const w = a.wind,
      o = a.out;
    lean(rig, 0.12 + 0.1 * w, 0.85 * w - 0.75 * o);
    if (a.up > 0.02) {
      open(rig, 'L', [mix(0.24, 0.3, a.up), mix(1.0, 1.84, a.up), mix(0.3, 0.14, a.up)], [-0.4, 0, 1], [1, -0.5, -0.5], [0, 0, 0], 0.15);
    } else open(rig, 'L', [mix(0.26, 0.12, a.reach), mix(1.0, 1.2, a.reach), mix(0.18, 0.46, a.reach)], [-1, 0.15, 0]);
    const p = a.reach > 0.05 ? [-0.12, mix(1.05, 1.2, a.reach), 0.5] : [mix(mix(-0.24, 0.3, w), -0.42, o), mix(1.02, 1.08, w) + 0.12 * o, mix(mix(0.3, 0.24, w), 0.46, o)];
    hand(rig, 'R', p, a.reach > 0.05 ? [0.8, 0.3, 0.4] : [0.2, 0.9, 0.3], [0.8, -0.8, -0.3]);
    if (a.disc) {
      at.set(...p);
      dir.set(p[0] < 0.1 ? 0 : 0.5, 0.08, 1).normalize();
      at.addScaledVector(dir, 0.1);
      a.disc.matrix.makeTranslation(at.x, at.y, at.z);
      a.disc.matrixWorldNeedsUpdate = true;
    }
  }, { wind: 0, out: 0, reach: 0, up: 0, disc: null });

export function createDisc({ me, player, ui, ground, scene, collide, coarse, quit }, club) {
  const eye = lens(ground),
    held = makeDisc(),
    air = makeDisc(),
    spot = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd257', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  held.matrixAutoUpdate = false;
  let state = 'ask',
    phase = 'mine', // mine, there (to a team mate), theirs, here (to you)
    t = 0,
    aim = 0,
    push = 0,
    charge = false,
    power = 0,
    fly = null,
    team = [],
    who = null,
    n = 0,
    chain = 0,
    top = 0,
    act = null,
    cool = 0,
    vx = 0,
    vz = 0,
    camA = 0;
  const best = (v) => {
    try {
      if (v == null) return +localStorage.getItem('campus-disc') || 0;
      localStorage.setItem('campus-disc', v);
    } catch {}
    return 0;
  };
  const R = club.r - 1.5;
  // a free place on the lawn, away from another
  const place = (x, z, lo, hi) => {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * R,
        X = club.x + Math.sin(a) * d,
        Z = club.z + Math.cos(a) * d,
        g = Math.hypot(X - x, Z - z);
      if (g > lo && g < hi) return [X, Z];
    }
    return [club.x, club.z];
  };
  // where a pass to you comes down: a few steps away, towards the thrower or to the side, so you run facing the disc
  const toMe = (s) => {
    let p;
    for (let i = 0; i < 30; i++) {
      p = place(me.x, me.z, 2.5, 6.5);
      if ((p[0] - me.x) * (s.x - me.x) + (p[1] - me.z) * (s.z - me.z) > 0) break;
    }
    return p;
  };
  // the others move a little to get free, they do not run off
  const near = (s) => {
    for (let i = 0; i < 20; i++) {
      const p = place(s.x, s.z, 1.5, 4.5);
      if (Math.hypot(p[0] - me.x, p[1] - me.z) > 6 && !team.some((q) => q.s !== s && Math.hypot(q.to[0] - p[0], q.to[1] - p[1]) < 4)) return p;
    }
    return [s.x, s.z];
  };
  const go = () => {
    if (!club.cast.length) return quit();
    team = club.cast.map((s) => ({ s, p: thrower(), to: place(me.x, me.z, 7, 19), v: 0 }));
    for (const q of team) {
      q.s.act = q.p;
      q.s.led = (dt, s) => run(q, dt);
    }
    act = thrower();
    game.act = act;
    scene.add(air, spot);
    air.visible = spot.visible = false;
    player.place(club.x, club.z, club.view + Math.PI, null);
    camA = club.view;
    state = 'play';
    t = LONG;
    n = chain = top = 0;
    vx = vz = 0;
    mine();
    eye.cut();
    ui.open('Ultimate frisbee', true);
  };
  const mine = () => {
    phase = 'mine';
    act.disc = held;
    player.avatar.group.add(held);
    held.visible = true;
    pick();
    const d = who.s;
    aim = Math.atan2(d.x - me.x, d.z - me.z) + (Math.random() < 0.5 ? 0.35 : -0.35);
    push = 0;
    charge = false;
    ui.tip(coarse ? 'Turn to the one with a hand up. Hold Throw, let go when the bar reaches the mark' : 'Turn with the left and right arrows to the one with a hand up. Hold the space bar, let go at the mark');
    ui.buttons([{ text: 'Hold to throw', key: 'Space', main: 1, down: hold, up: loose }, ...(coarse ? [{ text: '◀', down: () => (game.turn = 1), up: () => (game.turn = 0) }, { text: '▶', down: () => (game.turn = -1), up: () => (game.turn = 0) }] : []), { text: 'Leave', key: 'Esc', go: quit }]);
  };
  const pick = () => {
    const c = team.filter((q) => q !== who && Math.hypot(q.s.x - me.x, q.s.z - me.z) > 5);
    who = c.length ? c[(Math.random() * c.length) | 0] : team[0];
  };
  const need = () => clamp((Math.hypot(who.s.x - me.x, who.s.z - me.z) - 2) / 24, 0.12, 0.95);
  const hold = () => {
    if (phase === 'mine') (charge = true), (push = 0);
  };
  const loose = () => {
    if (!charge) return;
    charge = false;
    const far = 2 + push * 24;
    power = push;
    phase = 'wait';
    cool = 0.14;
    act.go = [me.x + Math.sin(aim) * far, me.z + Math.cos(aim) * far];
  };
  const launch = (x, z, X, Z, then) => {
    const far = Math.hypot(X - x, Z - z),
      y0 = ground.sample(x, z) + 1.15,
      y1 = ground.sample(X, Z) + 1.1;
    fly = { x, z, X, Z, y0, y1, k: 0, time: 0.45 + far / 13, far, bend: (Math.random() - 0.5) * far * 0.12, then };
    air.visible = true;
    sound.play('disc', { at: [x, y0, z], power: clamp(far / 25, 0.2, 1), gain: 1.6 });
  };
  const flight = (dt) => {
    const f = fly;
    f.k = Math.min(1, f.k + dt / f.time);
    const u = f.k,
      nx = (f.Z - f.z) / (f.far || 1),
      nz = -(f.X - f.x) / (f.far || 1),
      b = Math.sin(u * Math.PI) * f.bend;
    air.position.set(mix(f.x, f.X, u) + nx * b, mix(f.y0, f.y1, u) + Math.sin(u * Math.PI) * (0.5 + f.far * 0.05), mix(f.z, f.Z, u) + nz * b);
    air.rotation.set(Math.sin(u * 5) * 0.08, u * 40, Math.cos(u * Math.PI) * 0.2 * Math.sign(f.bend || 1));
    if (u >= 1) {
      fly = null;
      f.then(f);
    }
  };
  const fell = (text) => {
    chain = 0;
    ui.say(text, 1000);
    sound.play('golf-grass', { power: 0.2 });
    air.position.y = ground.sample(air.position.x, air.position.z) + 0.03;
    air.rotation.set(0, 0, 0);
    phase = 'lost';
    cool = 1.2;
  };
  const caught = (at2) => {
    n++;
    chain++;
    top = Math.max(top, chain);
    sound.play('disc-catch', { at: at2 });
    if (chain > 2) ui.say(`${chain} in a row`, 700);
  };
  // everyone watches the disc: in the air, or in the hands of whoever has it; the thrower looks at you
  const focus = (s) => (fly ? [air.position.x, air.position.z] : phase === 'theirs' && who?.s !== s ? [who.s.x, who.s.z] : [me.x, me.z]);
  // team mates: run to their place, or after the disc
  const run = (q, dt) => {
    const s = q.s,
      g = q.chase || q.to,
      dx = g[0] - s.x,
      dz = g[1] - s.z,
      d = Math.hypot(dx, dz),
      want = d < 0.25 ? 0 : Math.min(q.chase ? 6.4 : 3.6, 0.6 + d * 2.2);
    q.v = toward(q.v, want, dt, 5);
    s.vx = d > 0.02 ? (dx / d) * q.v : 0;
    s.vz = d > 0.02 ? (dz / d) * q.v : 0;
    if (want === 0) s.vx = s.vz = 0;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.y = ground.sample(s.x, s.z);
    const h = q.v > 1.2 && want ? Math.atan2(s.vx, s.vz) : Math.atan2(focus(s)[0] - s.x, focus(s)[1] - s.z);
    s.heading += wrap(h - s.heading) * (1 - Math.exp(-dt * 8));
    s.look2 = Math.atan2(focus(s)[0] - s.x, focus(s)[1] - s.z);
    s.nod = 0;
    const p = q.p;
    p.up = toward(p.up, state === 'play' && phase === 'mine' && q === who ? 1 : 0, dt, 7);
    p.reach = toward(p.reach, fly && q.chase && fly.k > 0.55 ? 1 : 0, dt, 9);
    p.wind = toward(p.wind, q.wind ? 1 : 0, dt, 9);
    p.out = toward(p.out, q.throws > 0 ? 1 : 0, dt, 14);
    q.throws -= dt;
  };
  const over = () => {
    state = 'over';
    const old = best();
    if (n > old) best(n);
    game.result = { n, top };
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    sound.play('finish');
    act.disc = null;
    game.act = null;
    spot.visible = false;
    ui.ask(`${n} ${n === 1 ? 'pass' : 'passes'}`, `${top} in a row was the longest chain. ${n > old ? 'That is your best.' : `Your best is ${old}.`}`, [
      { text: 'Play again', main: 1, go },
      { text: 'Leave', go: quit },
    ]);
  };
  const game = {
    busy: true,
    walks: true, // the arrows or the stick move you
    act: null,
    turn: 0,
    start() {
      state = 'ask';
      ui.ask(
        'Pass the disc around',
        `${LONG} seconds, as many passes as you can. Turn to the one with a hand up, hold ${coarse ? 'Throw' : 'the space bar'} and let go when the bar reaches the mark. When the disc comes back, run to the yellow ring.`,
        [
          { text: 'Play', main: 1, go },
          { text: 'Leave', go: quit },
        ],
        best() ? [['Your best'], [`${best()} passes`]] : null,
      );
    },
    get state() {
      return state;
    },
    get phase() {
      return phase;
    },
    get aid() {
      return { aim, who: who?.s, need: who && need(), push, X: fly?.X, Z: fly?.Z };
    },
    set aim(v) {
      aim = v;
    },
    key(code, repeat) {
      if (code === 'Space' && !repeat) hold();
      return code === 'Space';
    },
    keyUp(code) {
      if (code === 'Space') loose();
    },
    step(dt, input) {
      if (state !== 'play') {
        me.vx = me.vz = 0;
        return true;
      }
      t -= dt;
      let gx = 0,
        gz = 0;
      const running = phase !== 'mine' && phase !== 'wait';
      if (phase === 'mine') {
        aim += (-input.side + game.turn) * dt * 1.7;
        me.heading += wrap(aim - me.heading) * (1 - Math.exp(-dt * 12));
        if (charge) push = Math.min(1, push + dt * 0.75);
        act.wind = toward(act.wind, charge ? 1 : 0.15, dt, 9);
        ui.meter({ label: 'Throw', v: push, mark: need() });
      } else {
        ui.meter(null);
        act.wind = toward(act.wind, 0, dt, 20);
        if (running) {
          const f = Math.hypot(input.ahead, input.side) || 1,
            sn = Math.sin(camA),
            cs = Math.cos(camA);
          gx = ((-sn * input.ahead + cs * input.side) / f) * 5.6;
          gz = ((-cs * input.ahead - sn * input.side) / f) * 5.6;
          if (!input.ahead && !input.side && fly?.home) {
            // on a phone, and for anyone who lets go: a jog in the right direction
            const dx = fly.X - me.x,
              dz = fly.Z - me.z,
              d = Math.hypot(dx, dz);
            if (d > 0.4) (gx = (dx / d) * (coarse ? 4.6 : 3.6)), (gz = (dz / d) * (coarse ? 4.6 : 3.6));
          }
        }
      }
      vx = toward(vx, gx, dt, 7);
      vz = toward(vz, gz, dt, 7);
      if (Math.hypot(vx, vz) < 0.15) vx = vz = 0;
      const [x, z] = collide.pushOut(me.x + vx * dt, me.z + vz * dt, me.y);
      me.x = x;
      me.z = z;
      me.y = ground.sample(x, z);
      me.b = null;
      me.vx = vx;
      me.vz = vz;
      const v = Math.hypot(vx, vz);
      me.bob += v * dt;
      if ((game.foot = (game.foot || 0) + v * dt) > 1.5 && v > 1) (game.foot = 0), sound.play('step-grass', { power: 0.5 });
      if (running) {
        const h = v > 0.8 ? Math.atan2(vx, vz) : fly ? Math.atan2(air.position.x - me.x, air.position.z - me.z) : me.heading;
        me.heading += wrap(h - me.heading) * (1 - Math.exp(-dt * 9));
      }
      act.out = toward(act.out, phase === 'wait' || (phase === 'there' && fly?.k < 0.3) ? 1 : 0, dt, 16);
      act.reach = toward(act.reach, phase === 'here' && fly?.k > 0.6 ? 1 : 0, dt, 9);
      if (phase === 'wait' && (cool -= dt) < 0) {
        const [X, Z] = act.go;
        act.disc = null;
        held.visible = false;
        phase = 'there';
        // whoever is closest runs for it
        let q = who;
        for (const o of team) if (Math.hypot(o.s.x - X, o.s.z - Z) < Math.hypot(q.s.x - X, q.s.z - Z)) q = o;
        q.chase = [X, Z];
        launch(me.x + Math.sin(me.heading) * 0.6, me.z + Math.cos(me.heading) * 0.6, X, Z, () => {
          const got = Math.hypot(q.s.x - X, q.s.z - Z) < 1.3;
          q.chase = null;
          q.to = [q.s.x, q.s.z];
          if (!got) return fell('Out of reach');
          caught([X, me.y + 1, Z]);
          air.visible = false;
          q.p.disc = held;
          q.s.rig.group.add(held);
          held.visible = true;
          phase = 'theirs';
          cool = 0.9;
          who = q;
        });
        for (const o of team) if (o !== q) o.to = near(o.s);
      } else if (phase === 'theirs') {
        cool -= dt;
        who.wind = cool < 0.55;
        if (cool < 0) {
          who.wind = false;
          who.throws = 0.35;
          who.p.disc = null;
          held.visible = false;
          const s = who.s,
            [X, Z] = toMe(s);
          phase = 'here';
          ui.tip(coarse ? '' : 'Run to the yellow ring with the arrow keys');
          ui.buttons([{ text: 'Leave', key: 'Esc', go: quit }]);
          launch(s.x, s.z, X, Z, () => {
            spot.visible = false;
            if (Math.hypot(me.x - X, me.z - Z) > 1.35) return fell('It got away');
            caught([X, me.y + 1, Z]);
            air.visible = false;
            mine();
          });
          fly.home = true;
          fly.time *= 1.45; // floats, so that there is time to run
          spot.position.set(X, ground.sample(X, Z) + 0.05, Z);
          spot.visible = true;
        }
      } else if (phase === 'lost' && (cool -= dt) < 0) {
        air.visible = false;
        mine();
      }
      if (fly) flight(dt);
      ui.info(`${Math.max(0, Math.ceil(t))} seconds left\n${n} ${n === 1 ? 'pass' : 'passes'}`);
      if (t <= 0 && !fly && phase !== 'wait') over();
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      const a = phase === 'mine' || phase === 'wait' ? aim + Math.PI : camA;
      camA += wrap(a - camA) * (1 - Math.exp(-dt * 3.5));
      return eye.set(dt, c, me.x - Math.sin(camA) * 2, me.y + 1.25, me.z - Math.cos(camA) * 2, camA, 7, 1.35, 56, 9);
    },
    end() {
      for (const q of team) if (!q.s.gone) held.removeFromParent();
      held.removeFromParent();
      air.removeFromParent();
      spot.removeFromParent();
      fly = null;
      team = [];
      state = 'ask';
    },
  };
  return game;
}
export { seat, face, ease, IDLE };
