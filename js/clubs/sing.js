// Singing with an a cappella group: one button, in time with the words.
import { pose, hand, lean, lens, strip, toward, wrap, IDLE } from './kit.js';
import { syne, note } from './tunes.js';
import { sound } from '../sports/sounds.js';

const sway = (o, beat) =>
  pose((rig, t, dt, a) => {
    const w = Math.sin(((a.at ?? t) / beat) * Math.PI * 0.5 + o * 0.05);
    lean(rig, -0.02, 0, 0.05 * w);
    const k = (a.open = toward(a.open || 0, a.sings ? 1 : 0, dt, 5));
    for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * (0.17 + 0.13 * k), 1.02 + 0.16 * k + 0.02 * w * s, 0.24 + 0.06 * k], [-s * 0.5, 0.1, 0.8], [1, -0.8, -0.3]);
  });

export function createSing({ me, player, ui, ground, coarse, quit }, club) {
  const eye = lens(ground);
  let state = 'ask',
    t = 0,
    S = null,
    i = 0,
    k = 0,
    mine = null,
    bar = null,
    chain = 0,
    top = 0,
    wait = 0;
  const go = () => {
    S = syne();
    bar ??= strip();
    const words = S.lead.filter((n) => n.w);
    bar.load(words.map((n) => ({ t: n.t, text: n.w, n })));
    state = 'sing';
    t = -3.2;
    i = k = chain = top = 0;
    mine = sway(2, S.beat);
    game.act = mine;
    // you take the free place in the half circle
    player.place(club.x, club.z + 1.1, Math.PI, null);
    club.cast.forEach((s, j) => {
      s.act = sway(j, S.beat);
    });
    eye.cut();
    ui.open('Auld Lang Syne', true);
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
    club.cast.forEach((s) => (s.act = IDLE.clap()));
    game.act = IDLE.clap();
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
      ui.ask('Sing with the a cappella group', `Five voices, no instruments. The song is Auld Lang Syne. Words come from the right; press ${coarse ? 'Sing' : 'the space bar'} when one reaches the yellow line. The tune is yours to carry.`, [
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
      while (i < S.lead.length && S.lead[i].t <= t) i++;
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
      return eye.set(dt, c, club.x, me.y + 1.12, club.z - 0.2, Math.sin(t * 0.09) * 0.55, 5.1, 0.45, 48);
    },
    end() {
      bar?.hide();
      state = 'ask';
    },
  };
  return game;
}
// In a half circle, facing south, out of the arch
export const CHOIR = [-2, -1, 1, 2].map((j) => {
  const a = j * 0.52;
  return { x: Math.sin(a) * 1.75, z: 1.1 - 1.75 * (1 - Math.cos(a)) * -0.9 - (Math.abs(j) === 1 ? 0.12 : 0), h: -a * 0.75 };
});
export { wrap };
