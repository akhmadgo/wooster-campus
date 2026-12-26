// Improv comedy: a scene with three others. The rule is to say yes and add something.
import { pose, hand, lean, lens, IDLE } from './kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('crowd-laugh', (s, p) => {
  for (let i = 0; i < 16; i++) {
    const f = 170 + Math.random() * 260,
      t = Math.random() * 0.25;
    for (let k = 0; k < 4; k++) s.tone(f * (1 - k * 0.05), 0.11, { end: f * 0.72, gain: 0.018 + 0.02 * p, delay: t + k * (0.15 + Math.random() * 0.02), attack: 0.02, wave: 'triangle' });
  }
});
D('crowd-clap', (s, p) => {
  for (let i = 0; i < 70; i++) s.noise(0.025, { freq: 900 + Math.random() * 1500, q: 0.9, gain: 0.05 + 0.07 * p, delay: Math.random() * 1.9 });
});

// Each line is said to you; the first answer agrees and adds something. They are shuffled on screen.
const SCENES = [
  {
    from: 'a squirrel in the library',
    lines: [
      ['"Shh! The new librarian is a squirrel."', 'Yes, and it wants my overdue acorns.', 'No, that is a chair.', 'I have to go to class.'],
      ['"It has stamped my hand. What does that mean?"', 'You are due back in two weeks!', 'Nothing.', 'Squirrels cannot stamp.'],
      ['"The whole reading room is burying books."', 'I will dig up the index in spring.', 'I do not see any books.', 'Can we do another scene?'],
      ['"It wants us to be quiet. Forever."', '(You mime eating a nut, very slowly.)', 'OK.', 'That is not funny.'],
    ],
  },
  {
    from: 'Independent Study, due in one hour',
    lines: [
      ['"My thesis is due in one hour and it is about soup."', 'Good, I brought the bibliography. It is still hot.', 'No, it is about history.', 'You should have started earlier.'],
      ['"The advisor asked for one more chapter."', 'Then we add noodles.', 'Tell them no.', 'What advisor?'],
      ['"Page forty is leaking!"', 'Quick, a footnote! Use crackers!', 'Paper does not leak.', 'I am tired.'],
      ['"We made it. What do we get?"', 'A Tootsie Roll, and a very long nap.', 'Nothing.', 'I was not listening.'],
    ],
  },
  {
    from: 'a bagpiper who lost the pipes',
    lines: [
      ['"I am the piper, and somebody took my pipes."', 'Do not panic. Play this goose.', 'No, you are a dentist.', 'Buy new ones.'],
      ['"The goose only knows one song."', 'Then the whole parade walks in a circle!', 'Geese cannot sing.', 'Stop.'],
      ['"The band is following the goose to the pond."', 'Kilts up, everyone, we are swimming!', 'There is no pond.', 'I will wait here.'],
      ['"The crowd wants one more."', '(You bow. The goose bows lower.)', 'No.', 'Is it over?'],
    ],
  },
];
const act = (big) =>
  pose((rig, t) => {
    const w = Math.sin(t * (2 + big * 2.5));
    lean(rig, 0.06 + 0.12 * big * w, 0.25 * Math.sin(t * 1.3));
    for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * (0.26 + 0.12 * big + 0.05 * w * s), 1.12 + big * (0.28 + 0.2 * Math.sin(t * 2.7 + s)), 0.34], [-s * 0.3, 0.7, 0.5]);
  });

export function createImprov({ me, player, ui, ground, quit }, club) {
  const eye = lens(ground);
  let S = null,
    i = 0,
    n = 0,
    wait = 0,
    next = null,
    turn = 0,
    t = 0,
    last = -1;
  const later = (s, f) => ((wait = s), (next = f));
  const face = (k) => club.cast.forEach((s, j) => (s.act = j === k ? act(1) : null));
  const go = () => {
    last = (last < 0 ? (Math.random() * SCENES.length) | 0 : last + 1) % SCENES.length;
    S = SCENES[last];
    i = n = 0;
    ui.open('Improv scene', true);
    ui.info(`From the audience: ${S.from}`);
    player.place(club.x, club.z + 0.4, club.view + Math.PI, null);
    eye.cut();
    ui.say(`"${S.from[0].toUpperCase() + S.from.slice(1)}!"`, 1800);
    sound.play('crowd-clap', { power: 0.3 });
    game.playing = true;
    later(2.1, line);
  };
  const line = () => {
    const [say, ...a] = S.lines[i];
    turn = i % Math.max(1, club.cast.length);
    face(turn);
    game.act = null;
    sound.play('murmur', { gain: 0.9 });
    const c = a.map((text, k) => ({ text, go: () => answer(k === 0, text) }));
    c.sort(() => Math.random() - 0.5);
    ui.ask(say, 'What do you say?', c);
  };
  const answer = (yes, text) => {
    if (yes) n++;
    game.act = act(yes ? 1 : 0.1);
    game.act.wide = undefined;
    club.cast.forEach((s) => (s.act = yes ? IDLE.clap(9) : IDLE.hips()));
    ui.say(yes ? 'The audience laughs' : 'Silence. Somebody coughs', 1700);
    ui.info(`${n} of ${i + 1} got a laugh`);
    sound.play(yes ? 'crowd-laugh' : 'breath', { power: yes ? 0.4 + n * 0.15 : 0.4 });
    game.said = text;
    later(2.3, ++i < S.lines.length ? line : done);
  };
  const done = () => {
    game.act = IDLE.cheer();
    club.cast.forEach((s) => (s.act = IDLE.cheer()));
    sound.play('crowd-clap', { power: 0.3 + n * 0.17 });
    game.result = { n };
    later(2.2, () => {
      ui.ask(n > 3 ? 'The audience is on its feet' : n > 1 ? 'A good scene' : 'Every scene ends', n > 3 ? 'You said yes to everything and added something each time. That is improv.' : 'Hint: agree with what the others say, and add something of your own.', [
        { text: 'Another scene', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    });
  };
  const game = {
    busy: true,
    act: null,
    start() {
      game.playing = false;
      ui.ask('Join the improv scene', 'The audience calls out an idea, and nobody knows what comes next. Pick what you say. There is one rule: agree, and add something.', [
        { text: 'Go on stage', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    },
    get line() {
      return S?.lines[i]?.[1];
    },
    key: (code) => /^(Arrow|Key[A-Z])/.test(code) && code !== 'KeyM',
    step(dt) {
      t += dt;
      me.vx = me.vz = 0;
      if (wait > 0 && (wait -= dt) <= 0) next();
      return true;
    },
    camera(dt, c) {
      if (!game.playing) return false;
      return eye.set(dt, c, club.x, me.y + 1.5, club.z, club.view + 0.25 * Math.sin(t * 0.12), 5.6, 0.35, 46);
    },
    end() {
      wait = 0;
      game.playing = false;
    },
  };
  return game;
}
