// An arcade machine with one game: a black squirrel, as they live on campus, gathers acorns and keeps clear of snowballs.
import { pose, hand, lean, lens, clamp } from '../clubs/kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('arc-get', (s) => [880, 1320].forEach((f, i) => s.tone(f, 0.07, { gain: 0.09, delay: i * 0.06, wave: 'square' })));
D('arc-hit', (s) => s.tone(220, 0.35, { end: 60, gain: 0.14, wave: 'square' }));
D('arc-over', (s) => [440, 392, 330, 262].forEach((f, i) => s.tone(f, 0.16, { gain: 0.09, delay: i * 0.15, wave: 'square' })));
const W = 160,
  H = 120;
const best = () => +(localStorage.getItem('wooster-arcade') || 0),
  keep = (n) => {
    try {
      localStorage.setItem('wooster-arcade', n);
    } catch {}
  };

export function createArcade({ me, player, ui, coarse, quit }, P) {
  const eye = lens({ sample: () => P.y }),
    c = document.createElement('canvas');
  c.id = 'gArcade';
  c.width = W;
  c.height = H;
  c.hidden = true;
  document.getElementById('game').prepend(c);
  const g = c.getContext('2d');
  let state = 'ask',
    x = W / 2,
    v = 0,
    things = [],
    next = 0,
    t = 0,
    score = 0,
    lives = 3,
    safe = 0,
    face = 1,
    wait = 0,
    held = 0;
  const act = pose((rig, q) => {
    lean(rig, 0.14);
    hand(rig, 'L', [0.06 + v * 0.0006, 1.1, 0.42], [0, 0.5, 0.8]);
    hand(rig, 'R', [-0.15, 1.06 + 0.012 * Math.sin(q * 13), 0.42], [0, 0.3, 0.9]);
  });
  const squirrel = (px, py, f, run) => {
    g.fillStyle = '#17161b';
    const b = run ? Math.floor(t * 12) % 2 : 0;
    g.fillRect(px - 6, py - 7 + b, 11, 6);
    g.fillRect(f > 0 ? px + 3 : px - 8, py - 11 + b, 6, 6);
    g.fillRect(f > 0 ? px + 4 : px - 6, py - 13 + b, 2, 2);
    g.fillRect(f > 0 ? px - 11 : px + 6, py - 14 + b, 5, 11);
    g.fillRect(f > 0 ? px - 9 : px + 3, py - 17 + b, 6, 4);
    g.fillRect(px - 5 + b * 2, py - 1, 2, 2);
    g.fillRect(px + 2 - b * 2, py - 1, 2, 2);
    g.fillStyle = '#f5d36b';
    g.fillRect(f > 0 ? px + 6 : px - 7, py - 9 + b, 1, 1);
  };
  const draw = () => {
    g.fillStyle = '#7fb4dd';
    g.fillRect(0, 0, W, H);
    // the towers of Kauke
    g.fillStyle = '#d8cba6';
    g.fillRect(18, 62, 124, 40);
    for (const tx of [62, 88]) {
      g.fillRect(tx, 36, 12, 66);
      for (let i = 0; i < 3; i++) g.fillRect(tx + i * 5, 32, 2, 4);
    }
    g.fillStyle = '#4b5a72';
    for (let i = 0; i < 12; i++) if (i < 4 || i > 7) for (const y of [68, 80]) g.fillRect(23 + i * 10, y, 5, 7);
    g.fillStyle = '#30384a';
    g.fillRect(76, 86, 10, 16);
    g.fillStyle = '#4d8a3f';
    g.fillRect(0, 102, W, 18);
    g.fillStyle = '#3f7434';
    for (let i = 0; i < 40; i++) g.fillRect((i * 37) % W, 103 + ((i * 13) % 15), 2, 1);
    for (const o of things) {
      if (o.bad) {
        g.fillStyle = '#ffffff';
        g.fillRect(o.x - 4, o.y - 3, 8, 6);
        g.fillRect(o.x - 3, o.y - 4, 6, 8);
        g.fillStyle = '#c9dcec';
        g.fillRect(o.x - 1, o.y + 1, 4, 2);
      } else {
        g.fillStyle = o.gold ? '#f7c531' : '#b06a2c';
        g.fillRect(o.x - 3, o.y - 1, 6, 5);
        g.fillStyle = '#5f3a1a';
        g.fillRect(o.x - 4, o.y - 3, 8, 3);
        g.fillRect(o.x - 1, o.y - 5, 2, 2);
      }
    }
    if (!(safe > 0 && Math.floor(t * 14) % 2)) squirrel(Math.round(x), 110, face, Math.abs(v) > 5);
    g.fillStyle = '#17161b';
    g.fillRect(0, 0, W, 11);
    g.font = '8px monospace';
    g.fillStyle = '#f5c518';
    g.fillText(`ACORNS ${score}`, 4, 8);
    g.fillText(`BEST ${Math.max(score, best())}`, 64, 8);
    g.fillStyle = '#e4564a';
    for (let i = 0; i < lives; i++) g.fillRect(W - 10 - i * 9, 3, 6, 5);
    if (state === 'over') {
      g.fillStyle = 'rgba(16,14,20,.75)';
      g.fillRect(22, 44, W - 44, 28);
      g.fillStyle = '#ffffff';
      g.fillText('GAME OVER', 58, 61);
    }
  };
  const go = () => {
    state = 'play';
    things = [];
    t = score = 0;
    lives = 3;
    x = W / 2;
    v = held = 0;
    safe = 0;
    next = 0.3;
    c.hidden = false;
    eye.cut();
    game.act = act;
    player.place(P.x, P.z, P.face + Math.PI, P.y);
    ui.open('Squirrel run', true);
    ui.tip(coarse ? 'Catch the acorns, keep clear of the snowballs' : 'Left and right arrows. Catch the acorns, keep clear of the snowballs');
    ui.buttons([
      ...(coarse ? [{ text: '◀', main: 1, down: () => (held = -1), up: () => (held = 0) }, { text: '▶', main: 1, down: () => (held = 1), up: () => (held = 0) }] : []),
      { text: 'Leave', key: 'Esc', go: quit },
    ]);
  };
  const game = {
    busy: true,
    act: null,
    start() {
      state = 'ask';
      ui.ask('Squirrel run', 'An arcade game with a Wooster black squirrel. Catch acorns; a golden one counts five. Three snowballs and it is over.', [
        { text: 'Play', main: 1, go },
        { text: 'Leave', go: quit },
      ], best() ? [['Best on this machine'], [`${best()} acorns`]] : null);
    },
    get state() {
      return state;
    },
    get at() {
      return { x, things: things.map((o) => ({ ...o })), score, lives };
    },
    key: (code) => /^Space$/.test(code),
    step(dt, input) {
      me.vx = me.vz = 0;
      if (state === 'ask') return true;
      Object.assign(me, { heading: P.face, yaw: P.face + Math.PI });
      if (state === 'over') {
        if (wait > 0 && (wait -= dt) <= 0) {
          c.hidden = true;
          ui.ask(`${score} acorns`, game.result.top ? 'A new best on this machine.' : `The best on this machine is ${best()}.`, [
            { text: 'Play again', main: 1, go },
            { text: 'Leave', go: quit },
          ]);
        }
        return true;
      }
      t += dt;
      safe -= dt;
      const s = clamp(input.side + held, -1, 1);
      v += (s * 105 - v) * (1 - Math.exp(-dt * 12));
      if (Math.abs(v) > 4) face = Math.sign(v);
      x = clamp(x + v * dt, 9, W - 9);
      const quick = 1 + t / 45;
      if ((next -= dt) <= 0) {
        next = (0.35 + Math.random() * 0.55) / quick;
        const bad = Math.random() < clamp(0.25 + t / 200, 0, 0.5);
        things.push({ x: 8 + Math.random() * (W - 16), y: 12, v: (34 + Math.random() * 26) * quick, bad, gold: !bad && Math.random() < 0.08 });
      }
      for (const o of [...things]) {
        o.y += o.v * dt;
        const hit = Math.abs(o.x - x) < 11 && o.y > 96 && o.y < 112;
        if (hit && o.bad && safe <= 0) {
          lives--;
          safe = 1.3;
          sound.play('arc-hit');
        } else if (hit && !o.bad) {
          score += o.gold ? 5 : 1;
          sound.play('arc-get');
        }
        if (hit || o.y > 116) things.splice(things.indexOf(o), 1);
      }
      if (lives <= 0) {
        state = 'over';
        wait = 1.4;
        game.result = { score, top: score > best() };
        if (score > best()) keep(score);
        sound.play('arc-over');
        ui.buttons([]);
        ui.tip('');
      }
      draw();
      return true;
    },
    camera(dt, k) {
      if (state === 'ask') return false;
      return eye.set(dt, k, P.x + Math.sin(P.face) * 0.3, P.y + 1.25, P.z + Math.cos(P.face) * 0.3, P.face + Math.PI * 0.8, 2.1, 0.5, 50);
    },
    end() {
      c.hidden = true;
      state = 'ask';
      game.act = null;
    },
  };
  return game;
}
