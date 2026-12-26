// Sounds of the sports, made from the building blocks of js/sound.js.
import { sound } from '../sound.js';
const D = sound.define,
  rnd = (a, b) => a + Math.random() * (b - a);

D('golf-swish', (s, p) => s.noise(0.24, { type: 'bandpass', freq: 500, to: 2200, q: 1.2, gain: 0.08 + p * 0.22, attack: 0.12 }));
D('golf-drive', (s, p) => {
  s.noise(0.02, { type: 'highpass', freq: 3500, gain: 0.5 + p * 0.5 });
  s.tone(1750, 0.09, { end: 1300, gain: 0.16 + p * 0.2, wave: 'triangle' });
  s.tone(420, 0.07, { end: 190, gain: 0.4 });
});
D('golf-iron', (s, p) => {
  s.noise(0.018, { freq: 3000, q: 1, gain: 0.55 + p * 0.4 });
  s.tone(950, 0.05, { end: 520, gain: 0.22 + p * 0.15, wave: 'triangle' });
  s.noise(0.1, { type: 'lowpass', freq: 700, gain: 0.16 + p * 0.2, delay: 0.012 });
});
D('golf-putt', (s, p) => {
  s.tone(1350, 0.045, { end: 1050, gain: 0.14 + p * 0.12, wave: 'triangle' });
  s.noise(0.012, { freq: 2600, q: 2, gain: 0.2 });
});
D('golf-grass', (s, p) => {
  s.tone(130, 0.08, { end: 60, gain: 0.25 + p * 0.5 });
  s.noise(0.08, { type: 'lowpass', freq: 900, gain: 0.15 + p * 0.3 });
});
D('golf-green', (s, p) => {
  s.tone(175, 0.09, { end: 85, gain: 0.3 + p * 0.45 });
  s.noise(0.04, { type: 'lowpass', freq: 600, gain: 0.15 + p * 0.2 });
});
D('golf-sand', (s, p) => {
  s.noise(0.3, { type: 'bandpass', freq: 1700, to: 700, q: 0.5, gain: 0.25 + p * 0.45, attack: 0.01 });
  s.tone(90, 0.09, { end: 45, gain: 0.3 });
});
D('golf-water', (s) => {
  s.noise(0.35, { type: 'bandpass', freq: 900, to: 350, q: 0.7, gain: 0.5, attack: 0.008 });
  s.tone(260, 0.16, { end: 90, gain: 0.35 });
  s.tone(520, 0.1, { end: 900, gain: 0.14, delay: 0.14 });
});
D('golf-tree', (s, p) => {
  s.tone(300, 0.07, { end: 170, gain: 0.4, wave: 'triangle' });
  for (let i = 0; i < 6; i++) s.noise(0.05, { type: 'highpass', freq: rnd(2200, 4500), gain: 0.1 + p * 0.1, delay: rnd(0, 0.3) });
});
D('golf-cup', (s) => {
  for (const [t, f, g] of [
    [0, 520, 0.4],
    [0.085, 470, 0.26],
    [0.15, 505, 0.18],
    [0.2, 480, 0.1],
  ]) {
    s.tone(f, 0.07, { end: f * 0.75, gain: g, wave: 'triangle', delay: t });
    s.noise(0.02, { freq: 1500, q: 3, gain: g * 0.6, delay: t });
  }
});
D('racket', (s, p) => {
  s.tone(230, 0.09, { end: 130, gain: 0.35 + p * 0.35 });
  s.tone(610, 0.05, { end: 420, gain: 0.12 + p * 0.12, wave: 'triangle' });
  s.noise(0.03, { freq: 1700, q: 0.8, gain: 0.25 + p * 0.35 });
});
D('racket-air', (s, p) => s.noise(0.2, { freq: 700, to: 2400, q: 1.4, gain: 0.06 + p * 0.14, attack: 0.09 }));
D('tennis-bounce', (s, p) => {
  s.tone(165, 0.07, { end: 90, gain: 0.3 + p * 0.4 });
  s.noise(0.035, { freq: 1150, q: 1, gain: 0.16 + p * 0.25 });
});
D('tennis-net', (s) => {
  s.noise(0.2, { type: 'lowpass', freq: 850, gain: 0.4, attack: 0.01 });
  s.tone(120, 0.13, { end: 65, gain: 0.25 });
});
D('beep', (s) => s.tone(660, 0.14, { gain: 0.16, attack: 0.008 }));
D('beep-go', (s) => s.tone(990, 0.4, { gain: 0.18, attack: 0.008 }));
D('start-gun', (s) => {
  s.noise(0.05, { type: 'highpass', freq: 900, gain: 0.8 });
  s.noise(0.45, { type: 'lowpass', freq: 2600, to: 260, gain: 0.7 });
  s.tone(150, 0.16, { end: 45, gain: 0.5 });
});
D('lap-bell', (s) => {
  for (let i = 0; i < 7; i++)
    for (const [f, g] of [
      [1180, 0.12],
      [1905, 0.07],
      [2870, 0.05],
    ])
      s.tone(f, 0.5, { gain: g, delay: i * 0.17, attack: 0.002 });
});
D('breath', (s, p) => {
  s.noise(0.28, { freq: 1250, q: 0.8, gain: 0.025 + p * 0.05, attack: 0.12 });
  s.noise(0.34, { freq: 720, q: 0.7, gain: 0.03 + p * 0.06, attack: 0.1, delay: 0.36 });
});
D('point-won', (s) => [523, 784].forEach((f, i) => s.tone(f, 0.22, { gain: 0.09, delay: i * 0.1, attack: 0.01, wave: 'triangle' })));
D('point-lost', (s) => [392, 311].forEach((f, i) => s.tone(f, 0.24, { gain: 0.08, delay: i * 0.12, attack: 0.01, wave: 'triangle' })));
D('win', (s) => [523, 659, 784, 1047].forEach((f, i) => {
  s.tone(f, i === 3 ? 0.8 : 0.26, { gain: 0.12, delay: i * 0.13, attack: 0.01, wave: 'triangle' });
  s.tone(f / 2, i === 3 ? 0.8 : 0.26, { gain: 0.06, delay: i * 0.13, attack: 0.01 });
}));
D('finish', (s) => [440, 554, 659].forEach((f, i) => s.tone(f, 0.4, { gain: 0.09, delay: i * 0.12, attack: 0.01, wave: 'triangle' })));
// Two syllables, hel-lo: power near 1 is a higher voice
D('hello', (s, p) => {
  const f = 128 + 100 * p + rnd(-8, 14);
  for (const [k, g] of [[1, 0.2], [2, 0.12], [3, 0.09], [5, 0.03]]) {
    s.tone(f * k, 0.13, { end: f * k * 1.06, gain: g, attack: 0.03, wave: 'triangle' });
    s.tone(f * k * 1.3, 0.3, { end: f * k * 0.96, gain: g * 1.1, attack: 0.04, delay: 0.13, wave: 'triangle' });
  }
});
export { sound };
