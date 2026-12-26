// Old tunes, played from notes: Auld Lang Syne (words by Robert Burns, 1788), Red River Valley (a North American folk song of the 19th century) and a waltz after The Blue Danube (Johann Strauss, 1867).
import { sound } from '../sports/sounds.js';
const D = sound.define,
  hz = (m) => 440 * 2 ** ((m - 69) / 12);
// one sung note: a few detuned voices with a soft start. power carries the pitch, so that one sound serves every note
const voice = (name, wave, parts, g, attack) =>
  D(name, (s, _, p) => {
    const f = hz(Math.floor(p)),
      len = (p % 1) * 10; // seconds, in the decimals
    for (const [k, v, d] of parts) s.tone(f * k * (1 + d), len, { gain: g * v, attack, wave });
  });
voice('sing-lead', 'triangle', [[1, 1, 0], [1, 0.5, 0.004], [2, 0.32, 0.001], [3, 0.13, 0]], 0.13, 0.05);
voice('sing-a', 'triangle', [[1, 1, 0.002], [2, 0.18, 0], [1, 0.6, -0.004]], 0.05, 0.12);
voice('sing-b', 'triangle', [[1, 1, -0.002], [2, 0.22, 0]], 0.055, 0.12);
voice('sing-c', 'triangle', [[1, 1, 0], [2, 0.5, 0.002], [3, 0.15, 0]], 0.075, 0.1);
voice('strings', 'sawtooth', [[1, 0.5, 0.002], [1, 0.5, -0.003]], 0.035, 0.05);
voice('strings2', 'triangle', [[1, 1, 0]], 0.09, 0.02);
voice('pluck-a', 'triangle', [[1, 1, 0], [2, 0.3, 0]], 0.07, 0.004);
voice('pluck-b', 'triangle', [[1, 1, 0]], 0.07, 0.004);
voice('guitar', 'triangle', [[1, 1, 0], [2, 0.45, 0.001], [3, 0.2, 0], [4, 0.08, 0]], 0.15, 0.003);
voice('sing-far', 'triangle', [[1, 1, 0.003], [1, 0.7, -0.004], [2, 0.3, 0], [0.5, 0.35, 0]], 0.13, 0.07);
voice('bass', 'triangle', [[1, 1, 0], [2, 0.5, 0]], 0.16, 0.006);
export const note = (name, midi, len, o = {}) => sound.play(name, { ...o, power: midi + Math.min(0.99, len / 10) });

// [beats, pitch, word]; the pitch is a MIDI number
const F = 65, G = 67, A = 69, C = 60, D4 = 62, c = 72, d = 74;
const SYNE = [
  [1, C, 'Should'], [1.5, F, 'auld'], [0.5, F, 'ac-'], [1, F, 'quain-'], [1, A, 'tance'], [1.5, G, 'be'], [0.5, F, 'for-'], [1, G, 'got'], [1, A, 'and'],
  [1.5, F, 'nev-'], [0.5, F, 'er'], [1, A, 'brought'], [1, c, 'to'], [3, d, 'mind?'],
  [1, d, 'Should'], [1.5, c, 'auld'], [0.5, A, 'ac-'], [1, A, 'quain-'], [1, F, 'tance'], [1.5, G, 'be'], [0.5, F, 'for-'], [1, G, 'got'], [1, A, 'and'],
  [1.5, F, 'auld'], [0.5, D4], [1, D4, 'lang'], [1, C], [3, F, 'syne?'],
  [1, d, 'For'], [1.5, c, 'auld'], [0.5, A], [1, A, 'lang'], [1, F], [1.5, G, 'syne,'], [0.5, F, 'my'], [1, G, 'dear,'], [1, d, 'for'],
  [1.5, c, 'auld'], [0.5, A], [1, A, 'lang'], [1, c], [3, d, 'syne,'],
  [1, d, "we'll"], [1.5, c, "tak'"], [0.5, A, 'a'], [1, A, 'cup'], [1, F, "o'"], [1.5, G, 'kind-'], [0.5, F, 'ness'], [1, G, 'yet,'], [1, A, 'for'],
  [1.5, F, 'auld'], [0.5, D4], [1, D4, 'lang'], [1, C], [4, F, 'syne.'],
];
const CHORDS = { F: [41, 57, 60, 65], C: [36, 58, 60, 64], B: [46, 58, 62, 65], d: [38, 57, 62, 65] };
const BARS = 'F C F B F C d F F C F B F C d F'.split(' ');
// times in seconds from the first note
export const syne = (bpm = 96) => {
  const b = 60 / bpm;
  let t = 0;
  const lead = SYNE.map(([n, p, w]) => {
    const e = { t: t * b, len: n * b, p, w };
    t += n;
    return e;
  });
  const chords = [];
  BARS.forEach((k, i) => {
    // the seventh bar of a verse goes home over C
    const parts = k === 'd' ? [['d', 2], ['C', 2]] : [[k, 4]];
    let u = 1 + i * 4;
    for (const [q, n] of parts) {
      chords.push({ t: u * b, len: n * b, p: CHORDS[q] });
      u += n;
    }
  });
  return { lead, chords, end: t * b, beat: b };
};

// Red River Valley, two verses: [beats, pitch, sounding beats]; a verse has 38 syllables
const VALLEY = [
    [1, 62], [1, 67], [1.5, 71], [0.5, 71], [1, 69], [1, 67], [1.5, 69], [0.5, 67], [2, 64], [6, 67, 4.5],
    [1, 62], [1, 67], [1.5, 71], [0.5, 67], [1, 71], [1, 74], [1.5, 72], [0.5, 71], [8, 69, 5.5],
    [1, 74], [1, 72], [1.5, 71], [0.5, 71], [1, 69], [1, 67], [1.5, 69], [0.5, 71], [2, 74], [6, 72, 4.5],
    [1, 64], [1, 64], [1.5, 62], [0.5, 66], [1, 67], [1, 69], [1.5, 71], [0.5, 69], [8, 67, 6],
  ],
  WORDS = [
    'From this val- ley they say you are go- ing, we will miss your bright eyes and sweet smile, for they say you are tak- ing the sun- shine that has bright- ened our path- way a while.',
    'Come and sit by my side if you love me, do not has- ten to bid me a- dieu, but re- mem- ber the Red Riv- er Val- ley and the cow- boy who loved you so true.',
  ].map((v) => v.split(' ')),
  STRUM = { G: [43, 55, 59, 62, 67], D: [38, 57, 62, 66, 69], C: [48, 55, 60, 64, 67], g: [43, 53, 59, 62, 67] },
  ROAD = 'G D G G G D D D G g C C D G G G'.split(' ');
export const valley = (bpm = 100) => {
  const b = 60 / bpm,
    lead = [],
    picks = [];
  let t = 0;
  WORDS.forEach((words) => VALLEY.forEach(([n, p, l], i) => {
    lead.push({ t: t * b, len: (l || n) * b, p, w: words[i] });
    t += n;
  }));
  // the guitar: a bass note, then the strings one after another
  for (let i = 0; i < ROAD.length * 2; i++) {
    const c = STRUM[ROAD[i % ROAD.length]],
      u = 2 + i * 4;
    [0, 2, 3, 4, 1, 3, 4, 2].forEach((q, k) => picks.push({ t: (u + k / 2) * b, p: c[q], len: k % 4 ? 0.9 : 1.6 }));
  }
  return { lead, chords: [], picks, end: t * b, beat: b };
};

// The waltz, in bars of three beats: melody [beat, length, pitch], and the chord of each bar
const W = [
  ['D', [[2, 1, 62]]], ['D', [[0, 1, 62], [1, 1, 66], [2, 1, 69]]], ['D', [[0, 2, 69], [2, 1, 81]]], ['D', [[0, 1, 81], [2, 1, 78]]], ['D', [[0, 1, 78], [2, 1, 62]]],
  ['D', [[0, 1, 62], [1, 1, 66], [2, 1, 69]]], ['A', [[0, 2, 69], [2, 1, 81]]], ['A', [[0, 1, 81], [2, 1, 79]]], ['A', [[0, 1, 79], [2, 1, 61]]],
  ['A', [[0, 1, 61], [1, 1, 64], [2, 1, 71]]], ['A', [[0, 2, 71], [2, 1, 83]]], ['A', [[0, 1, 83], [2, 1, 79]]], ['A', [[0, 1, 79], [2, 1, 61]]],
  ['A', [[0, 1, 61], [1, 1, 64], [2, 1, 71]]], ['D', [[0, 2, 71], [2, 1, 83]]], ['D', [[0, 1, 83], [2, 1, 78]]], ['D', [[0, 1, 78], [2, 1, 62]]],
  ['D', [[0, 1, 62], [1, 1, 66], [2, 1, 69]]], ['D', [[0, 2, 74], [2, 1, 86]]], ['D', [[0, 1, 86], [2, 1, 81]]], ['D', [[0, 1, 81], [2, 1, 62]]],
  ['D', [[0, 1, 62], [1, 1, 66], [2, 1, 69]]], ['G', [[0, 2, 74], [2, 1, 86]]], ['G', [[0, 1, 86], [2, 1, 83]]], ['G', [[0, 1, 83], [2, 1, 64]]],
  ['G', [[0, 1, 64], [1, 1, 67], [2, 1, 71]]], ['G', [[0, 2, 71], [2, 1, 73]]], ['D', [[0, 2, 78], [2, 1, 74]]], ['A', [[0, 2, 76], [2, 1, 73]]], ['D', [[0, 3, 74]]], ['D', [[0, 2, 74]]],
];
const OOM = { D: [38, 57, 62, 66], A: [45, 57, 61, 67], G: [43, 59, 62, 67] };
export const waltz = (bpm = 156) => {
  const b = 60 / bpm,
    ev = [];
  W.forEach(([k, m], i) => {
    const t = i * 3 * b,
      c4 = OOM[k];
    ev.push({ t, name: 'bass', p: c4[0], len: b * 1.4 });
    if (i < W.length - 1)
      for (const q of [1, 2]) {
        ev.push({ t: t + q * b, name: 'pluck-a', p: c4[2], len: b * 0.5 }, { t: t + q * b, name: 'pluck-b', p: c4[3], len: b * 0.5 });
      }
    for (const [q, n, p] of m) ev.push({ t: t + q * b, name: 'strings', p, len: n * b * 1.05 }, { t: t + q * b, name: 'strings2', p, len: n * b });
  });
  ev.sort((x, y) => x.t - y.t);
  return { ev, bar: 3 * b, bars: W.length, end: W.length * 3 * b };
};
