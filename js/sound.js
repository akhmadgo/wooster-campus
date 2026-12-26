// Every sound is made in code: no recordings. Nothing plays before you press a button on the start screen, and one switch mutes all of it.
//
// sound.play(name, { at: [x, y, z], power: 0..1, gain: 1 })   plays a sound; at places it in the world, without it the sound is yours
// sound.define(name, (s, power) => {...})                     adds one; s has the building blocks below: s.noise(), s.tone(), s.t
// sound.loop(name)                                            a steady sound: .set(gain, { freq, pitch, at }); quiet at gain 0

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  rnd = (a, b) => a + Math.random() * (b - a);
let ctx = null,
  bus = null, // all sounds
  dry = null,
  echo = null, // what the room gives back
  white = null,
  muted = false,
  live = 0;
const ear = { x: 0, y: 0, z: 0, c: 1, s: 0, room: 0 },
  loops = {},
  last = {},
  bank = {};
try {
  muted = localStorage.getItem('campus-mute') === '1';
} catch {}

const build = () => {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  bus = ctx.createGain();
  bus.gain.value = 0;
  const press = ctx.createDynamicsCompressor();
  press.threshold.value = -16;
  press.ratio.value = 5;
  bus.connect(press).connect(ctx.destination);
  dry = ctx.createGain();
  dry.connect(bus);
  const n = ctx.sampleRate;
  white = ctx.createBuffer(1, n * 3, n);
  const w = white.getChannelData(0);
  for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  const hall = ctx.createBuffer(2, n * 0.9, n);
  for (let c = 0; c < 2; c++) {
    const h = hall.getChannelData(c);
    for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3.2;
  }
  echo = ctx.createGain();
  echo.gain.value = 0;
  const conv = ctx.createConvolver();
  conv.buffer = hall;
  echo.connect(conv).connect(bus);
};
const start = () => {
  if (muted) return;
  try {
    if (!ctx) build();
    ctx.resume?.()?.catch?.(() => {});
    bus.gain.setTargetAtTime(2, ctx.currentTime, 0.25);
  } catch {
    ctx = null; // sound is refused here; everything else still works
  }
};
const mute = (m) => {
  muted = m;
  try {
    localStorage.setItem('campus-mute', m ? '1' : '0');
  } catch {}
  if (!m) start();
  else if (ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
};

// Loudness and left/right for a place in the world
const heard = (at) => {
  if (!at) return [1, 0];
  const dx = at[0] - ear.x,
    dy = (at[1] ?? ear.y) - ear.y,
    dz = at[2] - ear.z,
    d = Math.hypot(dx, dy * 2.5, dz); // floors and ceilings muffle
  return [1 / (1 + (d / 5) ** 1.6), clamp((dx * ear.c - dz * ear.s) / Math.max(d, 2.5), -1, 1) * 0.8];
};
const define = (name, make) => (bank[name] = make);
const play = (name, { at, power = 0.7, gain = 1, wait = 0 } = {}) => {
  if (!ctx || muted || ctx.state !== 'running' || !bank[name] || live > 60) return;
  const now = ctx.currentTime + wait,
    [near, side] = heard(at),
    level = gain * near;
  if (level < 0.012 || now - (last[name] ?? -9) < 0.03) return;
  last[name] = now;
  const out = ctx.createGain(),
    pan = ctx.createStereoPanner();
  out.gain.value = level;
  pan.pan.value = side;
  out.connect(pan);
  pan.connect(dry);
  pan.connect(echo);
  let open = 0;
  const shape = (node, len, { gain: g = 0.3, delay = 0, attack = 0.003, type, freq = 1000, to, q = 0.7 }) => {
    const t = now + delay,
      env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(g, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(len, attack + 0.01));
    let from = node;
    if (type) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
      f.Q.value = q;
      from = node.connect(f);
    }
    from.connect(env).connect(out);
    open++;
    live++;
    node.onended = () => {
      live--;
      if (!--open) pan.disconnect();
    };
    node.stop(t + len + 0.03);
  };
  bank[name](
    {
      t: now,
      ctx,
      // filtered hiss: len seconds, { type, freq, to, q, gain, delay, attack }
      noise(len, o = {}) {
        const n = ctx.createBufferSource();
        n.buffer = white;
        n.loop = true;
        n.start(now + (o.delay || 0), Math.random() * 2);
        shape(n, len, { type: 'bandpass', ...o });
      },
      // a note sliding from f to { end }, { wave, gain, delay, attack }
      tone(f, len, o = {}) {
        const n = ctx.createOscillator(),
          t = now + (o.delay || 0);
        n.type = o.wave || 'sine';
        n.frequency.setValueAtTime(f, t);
        if (o.end) n.frequency.exponentialRampToValueAtTime(o.end, t + (o.glide || len));
        n.start(t);
        shape(n, len, o);
      },
    },
    clamp(power, 0, 1),
    power, // as given: music sends its notes this way
  );
};

// Steady sounds. kind: 'noise' or a waveform.
const loop = (name, kind = 'noise', o = {}) => {
  let n = null;
  const L = (loops[name] ??= {
    set(gain, { freq, pitch, at } = {}) {
      if (!ctx || (!n && (gain <= 0 || muted))) return;
      if (!n) {
        const src = kind === 'noise' ? ctx.createBufferSource() : ctx.createOscillator(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain(),
          p = ctx.createStereoPanner();
        if (kind === 'noise') {
          src.buffer = white;
          src.loop = true;
        } else {
          src.type = kind;
          src.frequency.value = o.pitch || 100;
        }
        f.type = o.type || 'lowpass';
        f.frequency.value = o.freq || 600;
        f.Q.value = o.q || 0.6;
        g.gain.value = 0;
        src.connect(f).connect(g).connect(p).connect(dry);
        src.start();
        n = { src, f, g, p };
      }
      const [near, side] = heard(at),
        t = ctx.currentTime,
        k = o.ease || 0.15;
      n.g.gain.setTargetAtTime(gain * near, t, k);
      n.p.pan.setTargetAtTime(side, t, k);
      if (freq) n.f.frequency.setTargetAtTime(freq, t, k);
      if (pitch && n.src.frequency) n.src.frequency.setTargetAtTime(pitch, t, k);
    },
  });
  return L;
};
// Once a frame: where you are, which way you look (yaw 0 = towards -z), and how much the place echoes (0 to 1)
const listen = (x, y, z, yaw, room = 0) => {
  Object.assign(ear, { x, y, z, c: Math.cos(yaw), s: Math.sin(yaw) });
  if (ctx && Math.abs(room - ear.room) > 0.01) echo.gain.setTargetAtTime(room, ctx.currentTime, 0.3);
  ear.room = room;
};

export const sound = {
  start,
  mute,
  play,
  define,
  loop,
  listen,
  names: () => Object.keys(bank),
  get muted() { return muted; },
  get running() { return !!ctx && ctx.state === 'running'; },
  get ctx() { return ctx; },
};

// --- Steps ---
const step = (name, f) => define('step-' + name, f);
step('stone', (s, p) => {
  s.noise(0.055, { freq: rnd(1500, 2100), q: 0.9, gain: 0.2 + p * 0.25 });
  s.tone(rnd(105, 130), 0.07, { end: 60, gain: 0.12 + p * 0.2 });
  s.noise(0.05, { freq: 3200, gain: 0.05 + p * 0.06, delay: rnd(0.05, 0.08) });
});
step('grass', (s, p) => {
  s.noise(0.13, { type: 'lowpass', freq: rnd(900, 1300), gain: 0.16 + p * 0.2, attack: 0.02 });
  s.noise(0.1, { freq: rnd(4200, 5600), gain: 0.03 + p * 0.05, attack: 0.03, delay: 0.02 });
});
step('leaves', (s, p) => {
  s.noise(0.12, { type: 'lowpass', freq: 1000, gain: 0.12 + p * 0.14, attack: 0.02 });
  for (let i = 0; i < 6; i++) s.noise(rnd(0.015, 0.04), { type: 'highpass', freq: rnd(2600, 5200), gain: rnd(0.05, 0.16) * (0.6 + p), delay: rnd(0, 0.15) });
});
step('snow', (s, p) => {
  for (let i = 0; i < 5; i++) s.noise(rnd(0.03, 0.06), { freq: rnd(900, 2300), q: 2.2, gain: rnd(0.12, 0.26) * (0.6 + p * 0.6), delay: i * rnd(0.018, 0.03), attack: 0.008 });
});
step('wood', (s, p) => {
  s.tone(rnd(150, 190), 0.09, { end: 85, gain: 0.2 + p * 0.25, wave: 'triangle' });
  s.noise(0.04, { freq: rnd(900, 1300), q: 1.5, gain: 0.16 + p * 0.16 });
});
step('tile', (s, p) => {
  s.noise(0.035, { freq: rnd(2300, 2900), q: 1.4, gain: 0.2 + p * 0.22 });
  s.tone(rnd(130, 160), 0.05, { end: 80, gain: 0.1 + p * 0.14 });
});
step('carpet', (s, p) => s.noise(0.09, { type: 'lowpass', freq: rnd(330, 460), gain: 0.3 + p * 0.3, attack: 0.012 }));
step('track', (s, p) => {
  s.noise(0.07, { type: 'lowpass', freq: rnd(700, 900), gain: 0.22 + p * 0.25, attack: 0.006 });
  s.tone(95, 0.06, { end: 55, gain: 0.12 + p * 0.16 });
});

// --- Doors, buttons, carts ---
define('door-open', (s) => {
  s.noise(0.05, { freq: 1900, q: 3, gain: 0.35 });
  s.tone(210, 0.05, { end: 120, gain: 0.22, wave: 'triangle' });
  s.noise(0.45, { type: 'lowpass', freq: 500, to: 220, gain: 0.12, attack: 0.12, delay: 0.05 });
});
define('door-shut', (s) => {
  s.tone(120, 0.16, { end: 55, gain: 0.5 });
  s.noise(0.09, { type: 'lowpass', freq: 800, gain: 0.4 });
  s.noise(0.03, { freq: 2300, q: 4, gain: 0.3, delay: 0.07 });
});
// The café: a cup set down on its saucer, and the milk steamer
define('cup', (s) => {
  const f = 2300 + Math.random() * 1500;
  s.tone(f, 0.11, { end: f * 0.99, gain: 0.05 });
  s.tone(f * 1.63, 0.07, { gain: 0.025 });
  if (Math.random() < 0.5) s.tone(f * 1.08, 0.08, { gain: 0.03, delay: 0.09 });
});
define('steam', (s) => {
  s.noise(1.9, { type: 'highpass', freq: 2600, to: 3800, gain: 0.05, attack: 0.25 });
  s.noise(1.5, { freq: 640, to: 900, q: 5, gain: 0.05, attack: 0.3, delay: 0.2 });
});
define('click', (s) => {
  s.tone(620, 0.045, { end: 430, gain: 0.09, wave: 'triangle' });
});
define('bump', (s, p) => {
  s.noise(0.09, { type: 'lowpass', freq: 420, gain: 0.3 + p * 0.4, attack: 0.004 });
  s.tone(120, 0.09, { end: 62, gain: 0.14 + p * 0.22 });
});
define('seat', (s) => {
  s.noise(0.16, { type: 'lowpass', freq: 520, gain: 0.32, attack: 0.02 });
  s.tone(300, 0.07, { end: 210, gain: 0.05, wave: 'triangle', delay: 0.09 });
});
define('fix', (s) => {
  for (let i = 0; i < 5; i++) s.noise(0.03, { freq: 2600 + i * 90, q: 6, gain: 0.55, delay: i * 0.075 });
  s.tone(660, 0.22, { gain: 0.1, delay: 0.45 });
  s.tone(990, 0.32, { gain: 0.1, delay: 0.55 });
});
define('horn', (s) => {
  for (const f of [415, 523]) s.tone(f, 0.38, { wave: 'square', gain: 0.1, type: 'lowpass', freq: 1700, attack: 0.012 });
});
define('bell', (s) => {
  for (const t of [0, 0.13]) for (const [f, g] of [[2350, 0.09], [3720, 0.05], [5900, 0.025]]) s.tone(f, 0.5, { gain: g, attack: 0.002, delay: t });
});
// Thud, crunch and a rattle of metal
define('crash', (s, p) => {
  const k = 0.35 + p;
  s.tone(120, 0.3, { end: 40, gain: 0.55 * k });
  s.noise(0.24, { freq: 900, q: 0.6, gain: 0.55 * k });
  if (p > 0.3) {
    s.noise(0.36, { freq: 2600, q: 5, gain: 0.95 * p, delay: 0.02 });
    for (let i = 0; i < 6; i++) s.noise(rnd(0.05, 0.16), { freq: rnd(2200, 5200), q: 12, gain: rnd(0.4, 1.2) * p, delay: rnd(0.05, 0.6) });
  }
});
define('glass', (s) => {
  for (let i = 0; i < 10; i++) s.tone(rnd(2400, 6800), rnd(0.05, 0.22), { gain: rnd(0.02, 0.07), delay: rnd(0, 0.32) });
  s.noise(0.12, { type: 'highpass', freq: 5000, gain: 0.22 });
});

// --- Birds and insects ---
define('bird-robin', (s) => {
  let t = 0;
  for (let i = 0, n = 4 + Math.random() * 4; i < n; i++) {
    const f = rnd(2100, 3000);
    s.tone(f, 0.13, { end: f * rnd(0.78, 1.3), gain: 0.05, attack: 0.025, delay: t });
    s.tone(f * 1.15, 0.1, { end: f * rnd(0.9, 1.2), gain: 0.04, attack: 0.02, delay: t + 0.13 });
    t += rnd(0.28, 0.42);
  }
});
define('bird-cardinal', (s) => {
  for (let i = 0, n = 4 + Math.random() * 3; i < n; i++) s.tone(3900, 0.2, { end: 1900, gain: 0.05, attack: 0.02, delay: i * 0.29 });
});
define('bird-sparrow', (s) => {
  for (let i = 0, n = 2 + Math.random() * 5; i < n; i++) s.tone(rnd(4200, 5200), 0.055, { end: rnd(3300, 3900), gain: 0.04, attack: 0.008, delay: i * rnd(0.1, 0.2) });
});
define('bird-crow', (s) => {
  for (let i = 0, n = 2 + Math.random() * 2; i < n; i++) s.tone(rnd(480, 560), 0.24, { end: 400, wave: 'sawtooth', type: 'bandpass', freq: 1350, q: 1.6, gain: 0.13, attack: 0.03, delay: i * 0.42 });
});
define('cricket', (s) => {
  const f = rnd(4100, 4700);
  for (let i = 0; i < 3; i++) s.tone(f, 0.035, { gain: 0.035, attack: 0.008, delay: i * 0.05 });
});

// --- The air around you ---
let wind,
  drops,
  roof, leaves, hush, hum, tyres;
let gust = 0,
  clink = 1,
  chirp = 2,
  insect = 0,
  clock = 0;
// where: { x, y, z, season, time, inside (building key or null), quiet (a library), trees (0 to 1), speed (of a cart) }
export const around = (dt, w) => {
  if (!ctx || muted) return;
  drops ??= loop('rain', 'noise', { type: 'highpass', freq: 1500, ease: 0.6 });
  roof ??= loop('roof', 'noise', { type: 'lowpass', freq: 700, ease: 0.6 });
  wind ??= loop('wind', 'noise', { type: 'lowpass', freq: 260, ease: 0.6 });
  leaves ??= loop('leaves', 'noise', { type: 'bandpass', freq: 3000, q: 0.5, ease: 0.6 });
  hush ??= loop('room', 'noise', { type: 'lowpass', freq: 210, ease: 0.5 });
  hum ??= loop('lamps', 'triangle', { pitch: 120, type: 'lowpass', freq: 420, ease: 0.5 });
  tyres ??= loop('air', 'noise', { type: 'bandpass', freq: 700, q: 0.4 });
  clock += dt;
  gust = 0.5 + 0.3 * Math.sin(clock * 0.23) + 0.2 * Math.sin(clock * 0.61 + 1.7);
  const out = !w.inside,
    night = w.time === 'night',
    winter = w.season === 'winter';
  wind.set(out ? (winter ? 0.13 : 0.06) + gust * (winter ? 0.12 : 0.05) : 0.012, { freq: (winter ? 330 : 220) + gust * 220 });
  leaves.set(out && !winter ? w.trees * (0.008 + gust * gust * 0.03) * (w.season === 'fall' ? 1.5 : 1) : 0, { freq: 2600 + gust * 900 });
  drops.set(w.rain && out ? 0.085 + gust * 0.03 : 0);
  roof.set(w.rain ? (out ? 0.03 : 0.035) : 0);
  hush.set(out ? 0 : w.quiet ? 0.045 : 0.085);
  hum.set(out ? 0 : 0.006);
  tyres.set(w.speed > 0.5 ? Math.min(1, w.speed / 9) ** 2 * 0.1 : 0);
  const spot = (r, h) => {
    const a = Math.random() * 6.283,
      d = rnd(r * 0.3, r);
    return [w.x + Math.cos(a) * d, w.y + h * 0.4, w.z + Math.sin(a) * d];
  };
  if (w.cafe && (clink -= dt) < 0) {
    clink = rnd(0.7, 3.2);
    play(Math.random() < 0.12 ? 'steam' : 'cup', { at: [w.cafe[0] + rnd(-1, 1), w.y + 1, w.cafe[1] + rnd(-2, 2)] });
  }
  if (!out) return;
  if (!night && !w.rain && (chirp -= dt) < 0) {
    chirp = winter ? rnd(9, 22) : w.season === 'fall' ? rnd(4, 11) : rnd(1.6, 6);
    const who = winter ? ['crow', 'cardinal', 'sparrow'] : w.season === 'fall' ? ['crow', 'sparrow', 'robin'] : ['robin', 'robin', 'cardinal', 'sparrow', 'sparrow'];
    play('bird-' + who[(Math.random() * who.length) | 0], { at: spot(16, 8), gain: 1.5 });
  }
  if (night && !winter && (insect -= dt) < 0) {
    insect = rnd(0.12, 0.5) * (w.season === 'fall' ? 2 : 1);
    play('cricket', { at: spot(14, 0), gain: 1.4 });
  }
};
