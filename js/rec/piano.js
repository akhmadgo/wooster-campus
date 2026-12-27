// The piano: play what you like on the letter keys, or a tune with the notes coming towards a line.
import { V, pose, palm, lean, lens, strip, toward } from '../clubs/kit.js';
import { sound } from '../sports/sounds.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// one struck string: a bright start that fades, the low ones ring longer
const strike = (s, m, g, len = 1) => {
  const f = hz(m),
    d = len * Math.max(0.7, 2.6 - (m - 48) * 0.035);
  for (const [k, v, q] of [[1, 1, 1], [2, 0.42, 0.7], [3, 0.2, 0.5], [4.01, 0.1, 0.35], [6.02, 0.05, 0.2]]) s.tone(f * k, d * q, { gain: g * v, attack: 0.003, wave: k === 1 ? 'triangle' : 'sine' });
  s.noise(0.018, { type: 'lowpass', freq: 1800, gain: g * 0.35 });
};
for (const n of 'abcd') sound.define('piano-' + n, (s, _, p) => strike(s, Math.floor(p), 0.2, 1));
const tone = (m, v = 'a', o = {}) => sound.play('piano-' + v, { ...o, power: m });

// letter keys, laid out like the piano's
const WHITE = [['KeyA', 60], ['KeyS', 62], ['KeyD', 64], ['KeyF', 65], ['KeyG', 67], ['KeyH', 69], ['KeyJ', 71], ['KeyK', 72], ['KeyL', 74]],
  BLACK = [['KeyW', 61], ['KeyE', 63], ['KeyT', 66], ['KeyY', 68], ['KeyU', 70], ['KeyO', 73]],
  KEYS = Object.fromEntries([...WHITE, ...BLACK]),
  NAME = { 60: 'C', 62: 'D', 64: 'E', 65: 'F', 67: 'G', 69: 'A', 71: 'B', 72: 'C' };
// Ode to Joy, Ludwig van Beethoven, 1824: [beats, note]; and the left hand, a chord for each bar
const ODE = [
  [1, 64], [1, 64], [1, 65], [1, 67], [1, 67], [1, 65], [1, 64], [1, 62], [1, 60], [1, 60], [1, 62], [1, 64], [1.5, 64], [0.5, 62], [2, 62],
  [1, 64], [1, 64], [1, 65], [1, 67], [1, 67], [1, 65], [1, 64], [1, 62], [1, 60], [1, 60], [1, 62], [1, 64], [1.5, 62], [0.5, 60], [2, 60],
];
const LEFT = [[48, 52, 55], [43, 50, 55], [48, 52, 55], [43, 47, 53], [48, 52, 55], [43, 50, 55], [48, 52, 55], [48, 52, 55]];

export function createPiano({ me, player, ui, ground, coarse, quit }, P) {
  // P: the middle of the bench, the way you face, the floor
  const eye = lens({ sample: () => P.y }),
    s = Math.sin(P.face),
    c = Math.cos(P.face);
  let state = 'ask',
    t = 0,
    bar = null,
    notes = [],
    left = 0,
    wait = 0,
    last = [60, 55],
    dip = [0, 0];
  const place = (m) => ((m - 66) / 14) * 0.42; // where along the keyboard; to the right is higher
  const act = pose(
    (rig, q, dt) => {
      dip = dip.map((v) => toward(v, 0, dt, 12));
      lean(rig, 0.12 + 0.02 * Math.sin(q * 1.3), 0, 0.03 * Math.sin(q * 0.9));
      const y = 0.83,
        Z = 0.36;
      act.r = toward(act.r ?? 0, place(last[0]), dt, 14);
      act.l = toward(act.l ?? 0, place(last[1]) - 0.05, dt, 14);
      // wrists level above the keys, fingers rounded, elbows hanging
      palm(rig, 'R', V(-Math.max(0.05, act.r + 0.16), y + 0.02 * (1 - dip[0]), Z), V(0.12, -0.3 - 0.12 * dip[0], 1), V(0, -1, -0.2), [0.45, -1, -0.35], 0.42);
      palm(rig, 'L', V(0.2 - act.l * 0.3, y + 0.02 * (1 - dip[1]), Z), V(-0.12, -0.3 - 0.12 * dip[1], 1), V(0, -1, -0.2), [0.45, -1, -0.35], 0.42);
    },
    { seated: true },
  );
  const press = (m) => {
    tone(m, 'a');
    last[0] = m;
    dip[0] = 1;
    if (state !== 'tune') return;
    const h = bar.hit(t, m);
    if (h && !h.ok) game.wrong++;
  };
  const board = () => (coarse ? WHITE.slice(0, state === 'tune' ? 5 : 8).map(([, m]) => ({ text: NAME[m], down: () => press(m), up() {} })) : []);
  const sit = (title) => {
    ui.open(title, true);
    player.place(P.x, P.z, P.face + Math.PI, P.y);
    game.act = act;
    game.rest = 'chair';
    game.seat = 0.5;
    eye.cut();
    ui.buttons([...board(), { text: 'Leave', key: 'Esc', go: quit }]);
  };
  const free = () => {
    state = 'free';
    sit('Piano');
    ui.tip(coarse ? 'Tap the notes' : 'Play with A S D F G H J K L. The black keys are W E T Y U O');
  };
  const tune = () => {
    state = 'tune';
    sit('Ode to Joy');
    const b = 60 / 92;
    let u = 0;
    notes = ODE.map(([n, m]) => {
      const e = { t: u * b, len: n * b, key: m, text: coarse ? NAME[m] : WHITE.find((w) => w[1] === m)[0].slice(3) };
      u += n;
      return e;
    });
    bar ??= strip();
    bar.load(notes);
    t = -3.4;
    left = 0;
    game.wrong = 0;
    ui.tip(coarse ? 'Tap the note when it reaches the yellow line' : 'Press the letter when it reaches the yellow line');
  };
  const done = () => {
    state = 'after';
    const share = bar.score;
    game.result = { share };
    bar.hide();
    ui.tip('');
    wait = 1.8;
  };
  const game = {
    busy: true,
    act: null,
    wrong: 0,
    start() {
      state = 'ask';
      ui.ask('The piano', 'Play what you like, or play Ode to Joy: the letters come from the right, and the left hand plays by itself.', [
        { text: 'Play a tune', main: 1, go: tune },
        { text: 'Play what I like', go: free },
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
      if (state === 'ask') return false;
      if (KEYS[code] && !repeat) press(KEYS[code]);
      return /^(Space|Arrow|Key[A-LO-Z])/.test(code);
    },
    step(dt) {
      me.vx = me.vz = 0;
      if (state === 'ask') return true;
      Object.assign(me, { x: P.x, z: P.z, y: P.y, heading: P.face, yaw: P.face + Math.PI });
      if (state === 'after' && (wait -= dt) <= 0 && wait > -1) {
        wait = -9;
        const r = game.result.share;
        ui.ask(r > 0.9 ? 'Bravo' : r > 0.6 ? 'Nearly there' : 'Keep practising', `You played ${Math.round(r * 100)} percent of the notes.`, [
          { text: 'Play again', main: 1, go: tune },
          { text: 'Play what I like', go: free },
          { text: 'Leave', go: quit },
        ]);
      }
      if (state !== 'tune') return true;
      const b = 60 / 92;
      if (t < 0 && Math.floor(t / b) !== Math.floor((t + dt) / b)) sound.play('step-wood', { power: 0.8 });
      t += dt;
      bar.step(t);
      while (left < LEFT.length * 2 && left * 2 * b <= t) {
        const q = LEFT[left >> 1];
        if (left % 2 === 0) tone(q[0], 'b', { gain: 0.6 });
        else tone(q[1], 'c', { gain: 0.45 }), tone(q[2], 'd', { gain: 0.45 });
        last[1] = q[left % 2];
        dip[1] = 1;
        left++;
      }
      if (t > 32 * b + 1) done();
      return true;
    },
    camera(dt, k) {
      if (state === 'ask') return false;
      // from the right of the bench, over the keys
      return eye.set(dt, k, P.x + s * 0.55, P.y + 0.98, P.z + c * 0.55, P.face + Math.PI * (0.62 + 0.05 * Math.sin(performance.now() / 9000)), k.aspect < 1 ? 1.75 : 2.5, 0.75, k.aspect < 1 ? 56 : 46);
    },
    end() {
      bar?.hide();
      state = 'ask';
      game.act = null;
      game.rest = undefined;
      // stand up beside the bench
      player.place(P.x - s * 0.55, P.z - c * 0.55, P.face + Math.PI, P.y);
    },
  };
  return game;
}
