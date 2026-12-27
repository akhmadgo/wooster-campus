// Historical fencing: first to five touches. Parry when the other one lunges, then strike back.
import * as THREE from 'three';
import { pose, hand, open, lean, headTo, lens, toward, clamp, mix, ease, IDLE } from './kit.js';
import { seat } from '../moves.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('steel', (s, p) => {
  for (const [f, g] of [[2350, 0.12], [3710, 0.09], [5230, 0.06]]) s.tone(f * (0.96 + Math.random() * 0.08), 0.35 * (0.4 + p), { gain: g * (0.4 + p), attack: 0.001, wave: 'triangle' });
  s.noise(0.03, { type: 'highpass', freq: 4000, gain: 0.35 * p });
});
D('touch', (s) => {
  s.tone(190, 0.09, { end: 90, gain: 0.5 });
  s.noise(0.05, { type: 'lowpass', freq: 900, gain: 0.3 });
});

const FAR = 2.15, // where both stand on guard
  NEED = 5;
export const sabre = () => {
  const g = new THREE.Group(),
    steel = new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: 0.85, roughness: 0.3 }),
    dark = new THREE.MeshStandardMaterial({ color: '#1b1b1e', roughness: 0.7 });
  const add = (geo, m) => {
    const q = new THREE.Mesh(geo, m);
    q.castShadow = true;
    g.add(q);
  };
  add(new THREE.CylinderGeometry(0.013, 0.013, 0.15, 8).translate(0, -0.05, 0), dark);
  add(new THREE.SphereGeometry(0.052, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, -0.13, 0), steel);
  add(new THREE.CylinderGeometry(0.007, 0.004, 0.8, 6).translate(0, -0.53, 0), steel);
  add(new THREE.SphereGeometry(0.009, 8, 6).translate(0, -0.93, 0), dark); // a blunt tip
  g.matrixAutoUpdate = false;
  return g;
};
export const mask = () => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 14).scale(0.9, 1.12, 1.02), new THREE.MeshStandardMaterial({ color: '#26282c', roughness: 0.55, metalness: 0.3 }));
  m.castShadow = true;
  m.position.set(0, 0.1, 0.028);
  return m;
};
const dir = new THREE.Vector3(),
  grip = new THREE.Vector3(),
  side = new THREE.Vector3(1, 0, 0);
// k: 0 guard; wind 0..1 draws back, out 0..1 lunges, up 0..1 parries, hurt 0..1 was touched
const fencer = (tool) =>
  pose(
    (rig, t, dt, a) => {
      const { wind, out, up, hurt } = a,
        o = ease(out);
      lean(rig, 0.05 + 0.22 * o - 0.1 * wind - 0.22 * hurt, 0.55 - 0.25 * o);
      headTo(rig, 0.02, 0.02);
      const p = [mix(-0.2, -0.13, o) + 0.1 * up, 1.13 + 0.02 * Math.sin(t * 3) + 0.16 * wind + 0.12 * o + 0.14 * up, mix(0.38, 0.66, o) - 0.24 * wind - 0.05 * up];
      dir.set(mix(0.12, 0.04, o) + 0.85 * up, mix(0.42, 0.02, o) + 0.45 * wind + 0.62 * up, 1 - 0.7 * up).normalize();
      hand(rig, 'R', p, [dir.x, dir.y, dir.z], [0.7, -1, -0.3], 1.1);
      // the free hand stays behind the back
      open(rig, 'L', [0.15, 1.02, -0.17], [0, 0.1, -1], [1, -0.1, -0.7], [0, 0, 0], 0.3);
      grip.set(...p).addScaledVector(dir, -0.03);
      seat(tool, grip, dir, side);
    },
    {
      wide: 0.17,
      wind: 0,
      out: 0,
      up: 0,
      hurt: 0,
      hips(rig) {
        rig.B.hips.position.y -= 0.05 + 0.13 * ease(this.out);
        rig.B.hips.position.z += 0.16 * ease(this.out);
      },
    },
  );

export function createDuel({ me, player, ui, ground, coarse, quit }, club) {
  const eye = lens(ground),
    kit = [sabre(), sabre()],
    hats = [mask(), mask()];
  let state = 'ask',
    you = null,
    foe = null,
    F = null, // the student you fence with
    score = [0, 0],
    t = 0,
    plan = 0,
    gap = FAR,
    mid = 0,
    rest = 0,
    hard = 0,
    wait = 0;
  const go = (h) => {
    hard = h;
    F = club.cast[0];
    if (!F) return quit();
    you = { p: fencer(kit[0]), now: '', k: 0, cool: 0 };
    foe = { p: fencer(kit[1]), now: '', k: 0, cool: 0 };
    player.avatar.group.add(kit[0]);
    player.avatar.bones.head.add(hats[0]);
    F.rig.group.add(kit[1]);
    // the others are drawn all at once, so the mask follows the head by itself
    hats[1].matrixAutoUpdate = false;
    F.rig.group.add(hats[1]);
    F.act = foe.p;
    F.led = () => {};
    game.act = you.p;
    score = [0, 0];
    mid = 0;
    gap = FAR;
    t = 0;
    plan = 1.6;
    state = 'fight';
    eye.cut();
    ui.open('Fencing', true);
    ui.say('En garde', 1100);
    ui.tip(coarse ? 'Parry when they lunge, then lunge' : 'Down arrow: parry when they lunge. Space bar: lunge');
    ui.buttons([
      { text: 'Lunge', key: 'Space', main: 1, down: () => strike(you) },
      { text: 'Parry', key: '↓', down: () => parry(you) },
      { text: 'Leave', key: 'Esc', go: quit },
    ]);
  };
  const free = (f) => !f.now && f.cool <= 0;
  const strike = (f) => {
    if (state !== 'fight' || rest > 0 || !free(f)) return;
    f.now = 'wind';
    f.k = 0;
    f.quick = f === you ? 0.13 : mix(0.52, 0.34, hard) * (0.9 + Math.random() * 0.3);
    f.met = false;
  };
  const parry = (f) => {
    if (state !== 'fight' || rest > 0 || !free(f)) return;
    f.now = 'parry';
    f.k = 0;
  };
  // the blade arrives
  const arrive = (f) => {
    const o = f === you ? foe : you;
    sound.play('racket-air', { power: 0.8 });
    if (o.now === 'parry' && o.k < 0.42) {
      sound.play('steel', { power: 1 });
      f.cool = 0.95; // thrown off: open for a reply
      f.off = true;
      o.now = '';
      o.cool = 0.03;
      if (o === you) ui.say('Now!', 600);
      return;
    }
    // a lunge into a guard that is not busy is often met
    if (f === you && free(o) && Math.random() < mix(0.62, 0.8, hard)) {
      sound.play('steel', { power: 0.8 });
      f.cool = 0.75;
      o.hot = 0.16;
      return;
    }
    if (o.now === 'out' && !o.met) o.now = '';
    sound.play('touch');
    const w = f === you ? 0 : 1;
    score[w]++;
    o.p.hurt = 1;
    o.now = '';
    rest = 1.5;
    ui.say(w ? 'Touch for them' : 'Touch for you', 1100);
    sound.play(w ? 'point-lost' : 'point-won', { wait: 0.15 });
    if (score[w] >= NEED) over(w);
  };
  const over = (w) => {
    state = 'over';
    game.result = { won: !w, score: [...score] };
    wait = 2;
    sound.play(w ? 'finish' : 'win', { wait: 0.5 });
  };
  const run = (f, dt) => {
    const p = f.p;
    f.cool -= dt;
    f.k += dt;
    if (f.now === 'wind' && f.k > f.quick) (f.now = 'out'), (f.k = 0);
    if (f.now === 'out') {
      if (!f.met && f.k > 0.17) (f.met = true), arrive(f);
      if (f.k > 0.4) (f.now = ''), (f.cool = Math.max(f.cool, 0.28));
    }
    if (f.now === 'parry' && f.k > 0.5) (f.now = ''), (f.cool = 0.22);
    p.wind = toward(p.wind, f.now === 'wind' ? 1 : 0, dt, f === you ? 26 : 9);
    p.out = toward(p.out, f.now === 'out' ? 1 : 0, dt, f.now === 'out' ? 17 : 7);
    p.up = toward(p.up, f.now === 'parry' ? 1 : f.off && f.cool > 0 ? -0.6 : 0, dt, 20);
    if (f.cool <= 0) f.off = false;
    p.hurt = toward(p.hurt, 0, dt, 3);
  };
  const put = (s, x, z, h, dt) => {
    s.vx = clamp((x - s.x) / dt, -2, 2);
    s.vz = clamp((z - s.z) / dt, -2, 2);
    s.x = x;
    s.z = z;
    s.y = ground.sample(x, z);
    s.heading = h;
  };
  const H = club.view + Math.PI / 2, // you look along this
    ux = Math.sin(H),
    uz = Math.cos(H);
  const drop = () => {
    kit[0].removeFromParent();
    kit[1].removeFromParent();
    hats[0].removeFromParent();
    hats[1].removeFromParent();
  };
  const game = {
    busy: true,
    act: null,
    start() {
      state = 'ask';
      ui.ask(
        'Fence a bout',
        `First to five touches. When the other fencer draws the blade back, press ${coarse ? 'Parry' : 'the down arrow'}. A parry throws them off: then lunge with ${coarse ? 'Lunge' : 'the space bar'}. Blunt blades, masks on.`,
        [
          { text: 'Easy', main: 1, go: () => go(0) },
          { text: 'Harder', go: () => go(1) },
          { text: 'Leave', go: quit },
        ],
      );
    },
    get state() {
      return state;
    },
    get foe() {
      return foe;
    },
    key(code, repeat) {
      if (!repeat) {
        if (code === 'Space') strike(you);
        if (code === 'ArrowDown' || code === 'KeyS') parry(you);
      }
      return /^(Space|Arrow|Key[A-Z])/.test(code) && code !== 'KeyM';
    },
    step(dt) {
      if (state === 'ask') {
        me.vx = me.vz = 0;
        return true;
      }
      if (F.gone) return quit(), true;
      t += dt;
      rest -= dt;
      if (state === 'fight' && rest <= 0) {
        if (foe.hot > 0 && (foe.hot -= dt) <= 0) foe.now = '', foe.cool = 0, strike(foe);
        if ((plan -= dt) < 0) {
          plan = mix(1.9, 1.25, hard) * (0.7 + Math.random() * 0.8);
          strike(foe);
        }
      }
      run(you, dt);
      run(foe, dt);
      // both shuffle to and fro; a lunge closes the gap
      const back = rest > 0.3 ? 0.35 : 0;
      gap = toward(gap, FAR + back + 0.12 * Math.sin(t * 1.7), dt, 3);
      mid = toward(mid, 0.35 * Math.sin(t * 0.6) + (score[0] - score[1]) * 0.12, dt, 1);
      const a = mid - gap / 2 + 0.34 * you.p.out,
        b = mid + gap / 2 - 0.34 * foe.p.out;
      put(me, club.x + ux * a, club.z + uz * a, H, dt);
      me.b = null;
      me.yaw = H + Math.PI;
      put(F, club.x + ux * b, club.z + uz * b, H + Math.PI, dt);
      F.rig.group.updateMatrixWorld();
      hats[1].matrix.copy(F.rig.group.matrixWorld).invert().multiply(F.rig.bones.head.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0.028));
      hats[1].matrixWorldNeedsUpdate = true;
      ui.info(`You ${score[0]} : ${score[1]} them`);
      if (state === 'over' && wait > 0 && (wait -= dt) <= 0) {
        const won = game.result.won;
        ui.ask(won ? 'You win the bout' : 'They win this one', `${score[0]} to ${score[1]}.`, [
          { text: 'Fence again', main: 1, go: () => (drop(), go(hard)) },
          { text: 'Leave', go: quit },
        ]);
      }
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      return eye.set(dt, c, club.x + ux * mid * 0.6, me.y + 1.02, club.z + uz * mid * 0.6, club.view + 0.35, 4.3, 0.55, 46);
    },
    end() {
      drop();
      state = 'ask';
    },
  };
  return game;
}
export { IDLE };
