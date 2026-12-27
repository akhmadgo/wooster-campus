// Singing with an a cappella group: one button, in time with the words.
import { V, pose, open, palm, lean, lens, strip, toward, wrap, IDLE } from './kit.js';
import { syne, valley, note } from './tunes.js';
import { acoustic } from './guitar.js';
import { sound } from '../sports/sounds.js';

const sway = (o, beat) =>
  pose((rig, t, dt, a) => {
    const w = Math.sin(((a.at ?? t) / beat) * Math.PI * 0.5 + o * 0.05);
    lean(rig, -0.02, 0, 0.05 * w);
    const k = (a.open = toward(a.open || 0, a.sings ? 1 : 0, dt, 5));
    for (const s of [1, -1]) open(rig, s > 0 ? 'L' : 'R', [s * (0.17 + 0.13 * k), 1.02 + 0.16 * k + 0.02 * w * s, 0.24 + 0.06 * k], [-s, 0.2 + 0.7 * k, 0], [1, -0.8, -0.3]);
  });

// Sitting in the ring: swaying, hands on the knees, one patting in time; some clap along
const w1 = V(),
  f1 = V(),
  p1 = V();
const sit = (o, beat) =>
  pose((rig, t, dt, a) => {
    const u = (a.at ?? t) / beat,
      w = Math.sin(u * Math.PI * 0.5 + o * 0.4),
      claps = o % 3 === 1;
    lean(rig, 0.1 + 0.02 * w, 0.05 * w, 0.07 * w);
    // apart, and together on every second beat
    const c = Math.pow(Math.abs(Math.cos((u * Math.PI) / 2)), 1.6),
      pat = Math.pow(Math.abs(Math.sin(u * Math.PI)), 0.7);
    for (const s of [1, -1]) {
      const S = s > 0 ? 'L' : 'R';
      if (claps) palm(rig, S, w1.set(s * (0.03 + 0.09 * c), 0.55 + s * 0.008, 0.27), f1.set(-s * 0.05, 0.62, 0.78), p1.set(-s, 0, 0), [0.8, -1, -0.2], 0.12);
      else palm(rig, S, w1.set(s * 0.225, 0.315 + (s < 0 ? 0.05 * pat : 0), 0.235), f1.set(s * 0.45, -0.3 + (s < 0 ? 0.25 * pat : 0), 0.85), p1.set(0, -1, -0.2), [0.9, -0.5, -0.5], 0.22);
    }
  }, { seated: true });
// Playing: the left hand comes from below, its fingers over the strings; the right one strums at the sound hole
const strum = (axe, beat) => {
  const along = V(),
    up = V(),
    out = V();
  return pose((rig, t, dt, a) => {
    const u = (a.at ?? t) / beat,
      w = Math.sin(u * Math.PI * 0.5);
    lean(rig, 0.16, -0.06, 0.03 * w);
    axe.position.set(-0.1, 0.375, 0.25);
    axe.rotation.set(-0.2, -0.3, 0.46, 'YXZ');
    along.set(1, 0, 0).applyQuaternion(axe.quaternion);
    up.set(0, 1, 0).applyQuaternion(axe.quaternion);
    out.set(0, 0, 1).applyQuaternion(axe.quaternion);
    const on = (v, x, y, z) => v.copy(axe.position).addScaledVector(along, x * axe.scale.x).addScaledVector(up, y * axe.scale.x).addScaledVector(out, z * axe.scale.x);
    // from chord to chord the hand slides along the neck
    const c = u / 4,
      n = Math.floor(c),
      place = (i) => 0.56 + 0.055 * Math.sin(i * 2.1),
      k = Math.min(1, (c - n) * 9),
      x = place(n - 1) + (place(n) - place(n - 1)) * k * k * (3 - 2 * k);
    on(w1, x, -0.125, 0.04);
    f1.copy(up).multiplyScalar(0.86).addScaledVector(out, 0.5);
    p1.copy(out).multiplyScalar(-0.86).addScaledVector(up, 0.5);
    palm(rig, 'L', w1, f1, p1, [0.7, -1, -0.1], 0.62 - 0.14 * Math.sin(Math.min(1, k) * Math.PI));
    // down on the beat, up in between
    const s = Math.cos(u * Math.PI * 2);
    on(w1, 0.075, 0.075 + 0.035 * s, 0.115);
    f1.copy(along).multiplyScalar(0.72).addScaledVector(up, -0.68 + 0.22 * s).addScaledVector(out, -0.12);
    p1.copy(out).negate().addScaledVector(up, -0.25);
    palm(rig, 'R', w1, f1, p1, [1, -0.15, -0.35], 0.4);
  }, { seated: true });
};
// What is sung, and how. you: your place from the middle of the group, and which way you face
const SONGS = {
  syne: { title: 'Auld Lang Syne', make: syne, you: [0, 1.1, Math.PI], me: (b) => sway(2, b), act: (s, j, b) => sway(j, b), ask: 'Sing with the a cappella group', about: 'Five voices, no instruments. The song is Auld Lang Syne.', cam: [-0.2, 1.12, 5.1, 48] },
  valley: {
    title: 'Red River Valley', make: valley, you: [0, 1.25, Math.PI], low: true, me: (b) => sit(3, b), act: (s, j, b) => (s.axe ? strum(s.axe, b) : sit(j, b)),
    ask: 'Sing along', about: 'Someone brought a guitar. The song is Red River Valley, an old folk song.', cam: [0, 0.55, 3.9, 46],
  },
};
export function createSing({ me, player, ui, ground, coarse, quit }, club, which = 'syne') {
  const song = SONGS[which];
  const eye = lens(ground);
  let far = null,
    state = 'ask',
    t = 0,
    S = null,
    i = 0,
    k = 0,
    v = 0,
    mine = null,
    bar = null,
    chain = 0,
    top = 0,
    wait = 0;
  const go = () => {
    S = song.make();
    bar ??= strip();
    const words = S.lead.filter((n) => n.w);
    bar.load(words.map((n) => ({ t: n.t, text: n.w, n })));
    state = 'sing';
    t = -3.2;
    i = k = v = chain = top = 0;
    mine = song.me(S.beat);
    game.rest = song.low ? 'cross' : undefined;
    game.act = mine;
    // you take the free place in the half circle
    player.place(club.x + song.you[0], club.z + song.you[1], 0, null);
    me.heading = song.you[2];
    club.cast.forEach((s, j) => {
      s.act = song.act(s, j, S.beat);
    });
    eye.cut();
    ui.open(song.title, true);
    ui.tip(coarse ? 'Tap Sing when a word reaches the yellow line' : 'Press the space bar when a word reaches the yellow line');
    ui.buttons([{ text: 'Sing', key: 'Space', main: 1, down: sing }, { text: 'Leave', key: 'Esc', go: quit }]);
  };
  const sing = () => {
    if (state !== 'sing') return;
    const h = bar.hit(t);
    if (!h) return;
    chain++;
    top = Math.max(top, chain);
    // your voice carries the tune, over all notes up to the next word
    const L = S.lead,
      a = L.indexOf(h.n);
    for (let q = a; q < L.length && (q === a || !L[q].w); q++) {
      const late = L[q].t - t;
      note('sing-lead', L[q].p, L[q].len * 1.05, { wait: Math.max(0, late) });
    }
    mine.until = t + h.n.len;
    ui.light(true);
  };
  const done = () => {
    state = 'after';
    const share = bar.score;
    game.result = { share, top };
    bar.hide();
    ui.tip('');
    ui.buttons([]);
    sound.play('finish');
    if (!song.low) {
      club.cast.forEach((s) => (s.act = IDLE.clap()));
      game.act = IDLE.clap();
    }
    wait = 2.4;
    game.last = () =>
      ui.ask(
        share > 0.9 ? 'You are in the group!' : share > 0.6 ? 'That sounded good' : 'The others carried you',
        `You sang ${Math.round(share * 100)} percent of the words, ${top} in a row.`,
        [
          { text: 'Sing again', main: 1, go },
          { text: 'Leave', go: quit },
        ],
      );
  };
  const game = {
    busy: true,
    act: null,
    start() {
      state = 'ask';
      ui.ask(song.ask, `${song.about} Words come from the right; press ${coarse ? 'Sing' : 'the space bar'} when one reaches the yellow line. The tune is yours to carry.`, [
        { text: 'Sing', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get t() {
      return t;
    },
    key(code, repeat) {
      if (code === 'Space' && !repeat) sing();
      return /^(Space|Arrow|Key[A-Z])/.test(code) && code !== 'KeyM';
    },
    step(dt) {
      me.vx = me.vz = 0;
      if (state === 'after' && wait > 0 && (wait -= dt) <= 0) game.last();
      if (state !== 'sing') return true;
      t += dt;
      const beat = Math.floor(t / S.beat);
      if (t < 0 && beat !== game.beat) sound.play('step-stone', { power: 0.9 }); // counted in with the foot
      game.beat = beat;
      if (bar.step(t).length) chain = 0;
      while (k < S.chords.length && S.chords[k].t <= t) {
        const c = S.chords[k++];
        note('sing-c', c.p[0] + 12, c.len * 1.02);
        note('sing-a', c.p[2], c.len * 1.02);
        note('sing-b', c.p[3], c.len * 1.02);
        note('strings2', c.p[1], c.len, { gain: 0.35 });
      }
      if (S.picks) {
        while (i < S.picks.length && S.picks[i].t <= t) note('guitar', S.picks[i].p, S.picks[i++].len);
        while (v < S.lead.length && S.lead[v].t <= t) note('sing-far', S.lead[v].p, S.lead[v++].len, { gain: 0.35 });
      }
      for (const s of club.cast) if (s.act) (s.act.at = t), (s.act.sings = t > 0);
      mine.at = t;
      mine.sings = t < (mine.until ?? -1);
      if (!mine.sings) ui.light(false);
      ui.info(chain > 1 ? `${chain} in a row` : ' ');
      if (t > S.end + 0.4) done();
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      return eye.set(dt, c, club.x, me.y + song.cam[1], club.z + song.cam[0], Math.sin(t * 0.09) * 0.55, song.cam[2], song.low ? 0.9 : 0.45, song.cam[3]);
    },
    end() {
      bar?.hide();
      state = 'ask';
      game.act = null;
      game.rest = undefined;
      far = null;
    },
    // They sing by themselves too; you hear it as you come near
    live(dt) {
      if (which !== 'valley' || !club.cast.length) return void (far = null);
      if (state !== 'ask' || Math.hypot(me.x - club.x, me.z - club.z) > 45) return;
      if (!far) {
        far = { S: song.make(), t: -1, i: 0, v: 0 };
        club.cast.forEach((s, j) => (s.act = song.act(s, j, far.S.beat)));
      }
      far.t += dt;
      const at = [club.x, me.y + 1, club.z];
      while (far.i < far.S.picks.length && far.S.picks[far.i].t <= far.t) note('guitar', far.S.picks[far.i].p, far.S.picks[far.i++].len, { at, gain: 1.5 });
      while (far.v < far.S.lead.length && far.S.lead[far.v].t <= far.t) {
        const n = far.S.lead[far.v++];
        note('sing-far', n.p, n.len, { at, gain: 1.5 });
      }
      for (const s of club.cast) if (s.act) s.act.at = far.t;
      if (far.t > far.S.end + 3) far = null;
    },
  };
  return game;
}
// Things they bring along: the first one has the guitar
export const bring = (s, i) => {
  if (i) return;
  s.axe = acoustic();
  s.axe.scale.setScalar(0.88);
  s.rig.group.add(s.axe);
};
// In a half circle, facing south, out of the arch
export const CHOIR = [-2, -1, 1, 2].map((j) => {
  const a = j * 0.52;
  return { x: Math.sin(a) * 1.75, z: 1.1 - 1.75 * (1 - Math.cos(a)) * -0.9 - (Math.abs(j) === 1 ? 0.12 : 0), h: -a * 0.75 };
});
export { wrap };
