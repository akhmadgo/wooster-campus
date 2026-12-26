// Live music in the Underground. The band plays while people are there; join in on the drums, in time.
import * as THREE from 'three';
import { pose, hand, lean, lens, strip, toward, IDLE } from '../clubs/kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define,
  hz = (m) => 440 * 2 ** ((m - 69) / 12);
D('kick', (s, p) => {
  s.tone(120, 0.22, { end: 42, gain: 0.55 + 0.3 * p });
  s.noise(0.012, { freq: 2200, gain: 0.2 });
});
D('snare', (s, p) => {
  s.noise(0.16, { type: 'highpass', freq: 1500, gain: 0.32 + 0.2 * p });
  s.tone(210, 0.08, { end: 150, gain: 0.3 });
});
D('hat', (s, p) => s.noise(0.035 + 0.05 * p, { type: 'highpass', freq: 7500, gain: 0.07 + 0.05 * p }));
D('crash', (s) => s.noise(1.3, { type: 'highpass', freq: 4200, gain: 0.2 }));
D('band-bass', (s, p) => {
  const f = hz(Math.floor(p));
  s.tone(f, 0.24, { gain: 0.34, attack: 0.005, wave: 'triangle' });
  s.tone(f * 2, 0.12, { gain: 0.09, attack: 0.004, wave: 'sawtooth' });
});
// an overdriven fifth: root, fifth and octave, slightly out of tune with each other
D('band-chord', (s, p) => {
  const f = hz(Math.floor(p)),
    len = 0.1 + (p % 1) * 0.6;
  for (const [k, v] of [[1, 0.07], [1.004, 0.05], [1.5, 0.06], [2, 0.045], [2.007, 0.03]]) s.tone(f * k, len, { gain: v, attack: 0.004, wave: 'sawtooth' });
});
D('band-lead', (s, p) => {
  const f = hz(Math.floor(p)),
    len = 0.12 + (p % 1) * 1.2;
  for (const [k, v] of [[1, 0.075], [1.005, 0.05], [2, 0.03]]) s.tone(f * k, len, { gain: v, attack: 0.008, wave: 'square' });
});
D('band-cheer', (s) => {
  for (let i = 0; i < 5; i++) s.noise(1.2, { freq: 900 + i * 260, q: 1.4, gain: 0.05, attack: 0.25, delay: i * 0.07 });
});

const BPM = 132,
  B = 60 / BPM,
  // twelve bars, our own riff: the root of each bar as a MIDI number
  ROOT = [40, 40, 40, 40, 45, 45, 40, 40, 47, 45, 40, 47],
  WALK = [0, 0, 7, 0, 9, 7, 10, 9], // the bass, in eighths
  // the guitar tune over them: [bar, eighth, note, eighths]
  LEAD = [
    [0, 0, 64, 1], [0, 1, 67, 1], [0, 2, 69, 2], [0, 5, 67, 1], [0, 6, 64, 2], [1, 2, 62, 1], [1, 3, 64, 3], [2, 0, 64, 1], [2, 1, 67, 1], [2, 2, 69, 2], [2, 5, 71, 1], [2, 6, 74, 2], [3, 2, 71, 1], [3, 3, 69, 3],
    [4, 0, 69, 1], [4, 1, 72, 1], [4, 2, 74, 2], [4, 5, 72, 1], [4, 6, 69, 2], [5, 2, 67, 1], [5, 3, 69, 3], [6, 0, 64, 1], [6, 1, 67, 1], [6, 2, 69, 2], [6, 5, 67, 1], [6, 6, 64, 2], [7, 2, 62, 1], [7, 3, 64, 3],
    [8, 0, 71, 2], [8, 2, 74, 2], [8, 4, 76, 3], [9, 0, 74, 2], [9, 2, 72, 2], [9, 4, 69, 3], [10, 0, 67, 1], [10, 1, 69, 1], [10, 2, 67, 1], [10, 3, 64, 3], [11, 0, 71, 2], [11, 4, 71, 1], [11, 5, 74, 1], [11, 6, 71, 1],
  ],
  BARS = 12,
  LOOPS = 2; // of the twelve bars, when you play along

const mat = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const guitar = (k, long) => {
  const g = new THREE.Group(),
    add = (geo, m, x = 0, y = 0, z = 0) => {
      const q = new THREE.Mesh(geo, m);
      q.position.set(x, y, z);
      q.castShadow = true;
      g.add(q);
    };
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.045, 24).rotateX(Math.PI / 2).scale(1.1, 1, 1), mat(k, 0.2));
  add(new THREE.CylinderGeometry(0.115, 0.115, 0.045, 24).rotateX(Math.PI / 2), mat(k, 0.2), 0.17);
  add(new THREE.BoxGeometry(long, 0.045, 0.025), mat('#4a2c1a'), 0.2 + long / 2, 0, 0.02);
  add(new THREE.BoxGeometry(0.15, 0.075, 0.02), mat('#1c1c20'), 0.26 + long, 0.01, 0.01);
  add(new THREE.BoxGeometry(0.16, 0.05, 0.01), mat('#e9e6dc', 0.3), 0.03, 0, 0.026);
  return g;
};
const LOOKS = [
  { skin: 'deep', hair: 'curls', hairColor: 'black', wear: 'tee', top: 'black', low: 'jeans', legs: 'black' }, // guitar and voice
  { body: 'fem', skin: 'fair', hair: 'long', hairColor: 'red', wear: 'tee', top: 'white', low: 'jeans', legs: 'denim' }, // bass
  { body: 'fem', skin: 'tan', hair: 'bun', hairColor: 'black', wear: 'tee', top: 'red', low: 'jeans', legs: 'black' }, // voice
  { skin: 'light', hair: 'short', hairColor: 'brown', wear: 'tee', top: 'navy', low: 'jeans', legs: 'denim' }, // drums, until you sit down
];
const TOPS = ['gold', 'green', 'white', 'maroon', 'navy', 'grey', 'black', 'gold'];

// P: floor, stage {x,z,y,w,d,face}, drums {x,z,y,face}, mics [{x,z}], crowd {x,z}
export function createBand({ me, player, ui, students, coarse, quit }, P) {
  const eye = lens({ sample: () => P.floor }),
    face = P.stage.face,
    fx = Math.sin(face),
    fz = Math.cos(face);
  let state = 'off',
    on = false,
    t = 0, // in the piece
    step16 = -1,
    cast = [],
    crowd = [],
    bar = null,
    notes = [],
    heat = 0.6, // how much the room is into it
    wait = 0,
    hitR = 0,
    hitL = 0,
    foot = 0;
  const beatOf = () => t / B;
  const play = (kind, axe) =>
    pose((rig, q, dt, a) => {
      const u = beatOf(),
        n = Math.abs(Math.sin(u * Math.PI)); // down on the beat
      lean(rig, 0.06 + 0.05 * n, 0.05 * Math.sin(u * Math.PI * 0.5), 0.04 * Math.sin(u * Math.PI * 0.5));
      rig.B.hips.position.y -= 0.025 * n;
      if (kind === 'voice') {
        const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 0.25);
        hand(rig, 'R', [-0.05, 1.42, 0.27], [0, 1, 0.2]);
        hand(rig, 'L', [0.28 + 0.14 * k, 1.1 + 0.45 * k, 0.3], [0.2, 0.5, 0.9]);
        return;
      }
      // left hand along the neck, right hand over the strings
      const long = kind === 'bass' ? 0.62 : 0.5,
        z = 0.2 + 0.02 * n,
        s = Math.sin(u * Math.PI * 4) * 0.05;
      axe.position.set(-0.08, 1.02 - 0.02 * n, z);
      axe.rotation.set(-0.1, 0, 0.42);
      hand(rig, 'R', [-0.1 + 0.02, 1.03 + s, z + 0.09], [0.6, 0.3, 0.6], [-1, -0.2, -0.3]);
      const w = 0.3 + long * (0.35 + 0.25 * Math.sin(u * 0.9));
      hand(rig, 'L', [-0.08 + Math.cos(0.42) * w, 1.02 + Math.sin(0.42) * w - 0.03, z + 0.03], [-0.2, 0.9, 0.3], [1, -0.7, -0.2]);
      void a;
    });
  const wood = mat('#d9b98a'),
    held = new Map(); // drumsticks, for whoever sits there
  const sticks = (rig) => {
    if (!held.has(rig)) {
      const two = [0, 1].map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.4, 7).rotateX(Math.PI / 2).translate(0, 0, 0.13), wood));
      rig.group.add(...two);
      held.set(rig, two);
    }
    return held.get(rig);
  };
  const drop = () => {
    for (const two of held.values()) two.forEach((m) => m.removeFromParent());
    held.clear();
  };
  const drum = pose((rig, q, dt) => {
    hitR = toward(hitR, 0, dt, 13);
    hitL = toward(hitL, 0, dt, 13);
    const n = Math.abs(Math.sin(beatOf() * Math.PI));
    lean(rig, 0.16 + 0.04 * n, 0.08 * (hitL - hitR));
    hand(rig, 'R', [-0.1, 1.02 + 0.2 * (1 - hitR), 0.42], [0.1, 0.5 - hitR * 0.6, 1], [-1, -0.3, -0.4]);
    hand(rig, 'L', [0.16, 0.92 + 0.2 * (1 - hitL), 0.4], [-0.1, 0.5 - hitL * 0.6, 1], [1, -0.3, -0.4]);
    const [r, l] = sticks(rig);
    r.position.set(-0.1, 1.0 + 0.2 * (1 - hitR), 0.45);
    r.rotation.set(0.35 - 0.95 * (1 - hitR), -0.25, 0);
    l.position.set(0.16, 0.9 + 0.2 * (1 - hitL), 0.43);
    l.rotation.set(0.35 - 0.95 * (1 - hitL), 0.2, 0);
  }, { seated: true });
  const dance = (o) =>
    pose((rig) => {
      const u = beatOf() + o * 0.05,
        n = Math.abs(Math.sin(u * Math.PI)),
        s = Math.sin(u * Math.PI),
        up = heat > 0.55 && o % 3 !== 1;
      lean(rig, 0.05, 0.12 * s, 0.06 * s);
      rig.B.hips.position.y -= 0.05 * n;
      for (const k of [1, -1])
        hand(rig, k > 0 ? 'L' : 'R', up && (o % 2 ? k > 0 : true) ? [k * 0.3, 1.72 + 0.1 * n, 0.16] : [k * 0.27, 1.12 + 0.08 * s * k, 0.3], [-k * 0.2, 0.7, 0.8], [1, -0.6, -0.4]);
    });
  const put = (s, x, z, y, h) => {
    s.led = (dt) => {
      s.x = x + (s.jig ? Math.sin(beatOf() * Math.PI * 0.25 + s.jig) * 0.12 : 0);
      s.z = z;
      s.y = y;
      s.vx = s.vz = 0;
      s.heading = h;
      s.look2 = h;
      s.nod = 0;
      void dt;
    };
    s.led(0);
  };
  const call = () => {
    const side = P.mics;
    [[side[0], 'guitar', '#a3231d'], [side[2], 'bass', '#d9a520'], [side[1], 'voice']].forEach(([m, kind, k], i) => {
      const back = kind === 'voice' ? 0.32 : 0.55,
        s = students.add({ spot: [m.x - fx * back, m.z - fz * back, face], activity: 'club', look: { extra: 'none', ...LOOKS[i === 0 ? 0 : i === 1 ? 1 : 2] } });
      if (!s) return;
      const axe = k && guitar(k, kind === 'bass' ? 0.62 : 0.5);
      if (axe) s.rig.group.add(axe);
      s.axe = axe;
      s.act = play(kind, axe);
      put(s, m.x - fx * back, m.z - fz * back, P.stage.y, face);
      cast.push(s);
    });
    const d = students.add({ spot: [P.drums.x, P.drums.z, P.drums.face], activity: 'club', look: { extra: 'none', ...LOOKS[3] } });
    if (d) {
      d.drummer = true;
      d.act = drum;
      const p = P.stool || [P.drums.x - fx * 0.62, P.drums.z - fz * 0.62];
      put(d, p[0], p[1], P.drums.y, P.drums.face);
      d.pose = 'chair';
      d.rest = 'chair';
      d.o.seat = 0.5;
      cast.push(d);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i % 2 ? 1 : -1) * (1.25 + ((i >> 1) % 2) * 1.05 + (i > 3 ? 0.35 : 0)), // two groups, with the way to the stage open
        b = -0.5 + (i >> 2) * 1.3 + 0.3 * Math.sin(i * 7),
        x = P.crowd.x + fx * b + fz * a,
        z = P.crowd.z + fz * b - fx * a,
        s = students.add({ spot: [x, z, face + Math.PI], activity: 'club', look: { wear: i % 3 ? 'tee' : 'hoodie', top: TOPS[i], low: 'jeans', legs: i % 2 ? 'denim' : 'black', extra: 'none' } });
      if (!s) continue;
      s.act = dance(i);
      s.jig = i + 1;
      put(s, x, z, P.floor, face + Math.PI);
      crowd.push(s);
    }
  };
  const send = () => {
    drop();
    for (const s of [...cast, ...crowd]) {
      s.axe?.removeFromParent();
      students.remove(s);
    }
    cast = [];
    crowd = [];
  };
  const where = [P.stage.x, P.stage.y + 1, P.stage.z];
  // sixteen steps to a bar
  const band = (yours) => {
    const s = Math.floor((t / B) * 4);
    while (step16 < s) {
      step16++;
      const bars = Math.floor(step16 / 16),
        k = step16 % 16,
        root = ROOT[bars % BARS],
        o = { at: where, gain: yours ? 0.8 : 0.62 };
      if (k % 2 === 0) {
        const e = k / 2;
        sound.play('band-bass', { ...o, power: root - 12 + WALK[e] + 12 });
        if (e % 2 === 0 || e === 3) sound.play('band-chord', { ...o, power: root + 12 + (e === 6 ? 0.6 : 0.15) });
        sound.play('hat', { ...o, power: e % 2 ? 0.2 : 0.9 });
        for (const [b, q, n, l] of LEAD) if (b === bars % BARS && q === e) sound.play('band-lead', { ...o, power: n + Math.min(0.95, (l * B) / 2 / 1.2) });
      }
      if (!yours) {
        if (k === 0 || k === 8 || k === 10) sound.play('kick', o), (foot = 1);
        if (k === 4 || k === 12) sound.play('snare', o), (hitL = 1);
        if (k % 4 === 0) hitR = 1;
      } else if (k % 8 === 0) hitR = Math.max(hitR, 0.5);
      if (k === 0 && bars % BARS === 0) sound.play('crash', o);
    }
  };
  const hit = (kind) => {
    if (state !== 'play') return;
    sound.play(kind === 'L' ? 'kick' : 'snare', { gain: 0.95 });
    if (kind === 'L') hitR = 1;
    else hitL = 1;
    const h = bar.hit(t, kind);
    if (!h) return;
    heat = toward(heat, h.ok ? 1 : 0.2, 1, h.ok ? 0.12 : 0.35);
    chain = h.ok ? chain + 1 : 0;
    top = Math.max(top, chain);
  };
  let chain = 0,
    top = 0;
  const go = () => {
    state = 'play';
    game.act = drum;
    game.rest = 'chair';
    game.seat = 0.5;
    t = -4 * B - 0.4;
    step16 = -1;
    chain = top = 0;
    heat = 0.5;
    notes = [];
    for (let b = 0; b < BARS * LOOPS; b++) {
      const fill = b % 4 === 3;
      for (const [q, k] of fill ? [[0, 'L'], [1, 'R'], [2, 'L'], [2.5, 'R'], [3, 'R']] : [[0, 'L'], [1, 'R'], [2, 'L'], [3, 'R']]) notes.push({ t: (b * 4 + q) * B, key: k, text: k === 'L' ? '←' : '→' });
    }
    bar ??= strip();
    bar.load(notes);
    const d = cast.find((s) => s.drummer);
    if (d) d.led = (() => {
      // your seat: the drummer stands at the side and nods along
      const x = P.drums.x + fz * 1.9,
        z = P.drums.z - fx * 1.9;
      return () => Object.assign(d, { x, z, y: P.drums.y, vx: 0, vz: 0, heading: face, look2: face, nod: 0 });
    })();
    drop();
    if (d) (d.act = dance(1)), (d.rest = d.pose = null);
    eye.cut();
    ui.open('On the drums', true);
    ui.tip(coarse ? 'Tap when an arrow reaches the yellow line: left is the big drum, right the snare' : 'Press the arrow when it reaches the yellow line: left is the big drum, right the snare');
    ui.buttons([{ text: coarse ? 'Big drum' : '', key: '←', main: 1, down: () => hit('L'), up() {} }, { text: coarse ? 'Snare' : '', key: '→', main: 1, down: () => hit('R'), up() {} }, { text: 'Leave', key: 'Esc', go: quit }]);
  };
  const seatOf = () => P.stool || [P.drums.x - fx * 0.62, P.drums.z - fz * 0.62];
  const game = {
    busy: true,
    act: null,
    start() {
      state = 'ask';
      if (!cast.length) call();
      ui.ask('Play with the band', 'They need someone on the drums. Arrows come from the right: left for the big drum, right for the snare. Keep time and the room will dance.', [
        { text: 'Sit down at the drums', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get t() {
      return t;
    },
    get notes() {
      return notes;
    },
    key(code, repeat) {
      if (!repeat && (code === 'ArrowLeft' || code === 'KeyA')) hit('L');
      if (!repeat && (code === 'ArrowRight' || code === 'KeyD')) hit('R');
      return /^(Space|Arrow|Key[A-LO-Z])/.test(code);
    },
    step(dt) {
      me.vx = me.vz = 0;
      if (state === 'ask') return true;
      const p = seatOf();
      Object.assign(me, { x: p[0], z: p[1], y: P.drums.y, heading: face, yaw: face + Math.PI, pitch: 0 });
      if (state === 'after') {
        if (wait > 0 && (wait -= dt) <= 0) {
          const r = game.result;
          ui.ask(r.share > 0.85 ? 'The room wants another one' : r.share > 0.55 ? 'You kept it together' : 'The band followed you, somehow', `${Math.round(r.share * 100)} percent of the beats, ${r.top} in a row.`, [
            { text: 'Play again', main: 1, go },
            { text: 'Leave', go: quit },
          ]);
        }
        return true;
      }
      const was = t;
      t += dt;
      if (t < 0 && Math.floor(t / B) !== Math.floor(was / B)) sound.play('hat', { power: 1, gain: 3 });
      if (t >= 0) band(true);
      if (bar.step(t).length) (chain = 0), (heat = toward(heat, 0.2, 1, 0.12));
      ui.info(chain > 3 ? `${chain} in a row` : ' ');
      ui.meter({ label: 'The room', v: heat });
      if (t > BARS * LOOPS * 4 * B + 0.3) {
        state = 'after';
        game.result = { share: bar.score, top };
        bar.hide();
        ui.meter(null);
        ui.tip('');
        ui.buttons([]);
        sound.play('crash', { at: where });
        sound.play('band-cheer', { at: [P.crowd.x, P.floor + 1.5, P.crowd.z], gain: 1.5 });
        for (const s of crowd) s.act = IDLE.cheer();
        wait = 2.6;
      }
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      const w = Math.sin(performance.now() / 5200),
        [x, z] = seatOf();
      // from the front corner of the stage: you, the kit and the band's side; now and then slowly round
      const a = 0.62 + 0.2 * w,
        d = 2.7,
        ex = x + fx * Math.cos(a) * d - fz * Math.sin(a) * d,
        ez = z + fz * Math.cos(a) * d + fx * Math.sin(a) * d;
      c.position.set(ex, P.drums.y + 1.75, ez);
      c.lookAt(x + fx * 0.35, P.drums.y + 0.86, z + fz * 0.35);
      if (Math.abs(c.fov - 58) > 0.01) (c.fov = 58), c.updateProjectionMatrix();
      return true;
    },
    end() {
      bar?.hide();
      const was = state;
      state = 'off';
      game.act = null;
      game.rest = undefined;
      t = 0;
      step16 = -1;
      send();
      if (was !== 'ask') player.place(P.crowd.x + fx * 2.6, P.crowd.z + fz * 2.6, face, P.floor + 0.05);
    },
    // every frame, also when nobody plays along
    live(dt) {
      if (state !== 'off') return;
      const B0 = P.box,
        near = me.b?.key === P.key && Math.abs(me.y - P.floor) < 2 && me.x > B0[0] - 3 && me.x < B0[2] + 3 && me.z > B0[1] - 3 && me.z < B0[3] + 3;
      if (near !== on) {
        on = near;
        if (on && !cast.length) (t = -0.6), (step16 = -1), call();
        else if (!on) send();
      }
      if (!on) return;
      if (!cast.length) call(), (t = -0.6), (step16 = -1);
      t += dt;
      heat = 0.65;
      if (t >= 0) band(false);
    },
  };
  void foot;
  return game;
}
