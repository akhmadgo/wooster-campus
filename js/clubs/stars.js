// Astronomy: a telescope on the lawn. What you can see depends on the season. The views are drawn, not photographs.
import * as THREE from 'three';
import { pose, hand, lean, lens, clamp } from './kit.js';
import { sound } from '../sports/sounds.js';

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const dots = (c, r, n, W, big = 1, tint) => {
  for (let i = 0; i < n; i++) {
    const m = r() ** 7;
    c.fillStyle = tint?.(r()) || ['#fff', '#dfe8ff', '#fff1dd'][(r() * 3) | 0];
    c.globalAlpha = 0.25 + 0.75 * m;
    c.beginPath();
    c.arc(r() * W, r() * W, (0.5 + 2.1 * m) * big, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
};
const glow = (c, x, y, R, col, a = 1, sx = 1, sy = 1, rot = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, sy);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a;
  c.fillStyle = g;
  c.fillRect(-R, -R, R * 2, R * 2);
  c.restore();
};
const star = (c, x, y, s, col = '#fff') => {
  glow(c, x, y, s * 5, col, 0.55);
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, s, 0, 7);
  c.fill();
};
// draw(context, random, width): the middle of the picture is the object
const SKY = {
  moon: { name: 'The Moon', text: 'About 384,000 km away. The dark plains are old lava, and the craters stand out best along the shadow line.', draw(c, r, W) {
    const m = W / 2, R = W * 0.36;
    c.save(); c.beginPath(); c.arc(m, m, R, 0, 7); c.clip();
    c.fillStyle = '#cfcac0'; c.fillRect(0, 0, W, W);
    for (const [x, y, s] of [[-0.35, -0.35, 0.3], [0.12, -0.38, 0.2], [0.3, -0.1, 0.22], [0.42, 0.14, 0.17], [-0.5, 0.05, 0.32], [0.62, -0.22, 0.1]]) glow(c, m + x * R, m + y * R, s * R * 1.5, '#77746e', 0.9);
    for (let i = 0; i < 170; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * R, s = 1.5 + r() ** 4 * 15, x = m + Math.cos(a) * d, y = m + Math.sin(a) * d;
      c.fillStyle = 'rgba(90,86,80,.45)'; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
      c.strokeStyle = 'rgba(244,240,230,.6)'; c.lineWidth = Math.max(0.7, s * 0.16); c.beginPath(); c.arc(x, y, s, 0.6, 3.6); c.stroke();
    }
    const g = c.createLinearGradient(m - R, 0, m + R, 0); g.addColorStop(0.18, 'rgba(0,0,0,.97)'); g.addColorStop(0.46, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.restore();
  } },
  orion: { name: 'Orion Nebula', text: 'A cloud of gas where stars are being born, about 1,300 light years away. The four stars in the middle light it up.', draw(c, r, W) {
    dots(c, r, 170, W); const m = W / 2;
    for (let i = 0; i < 26; i++) glow(c, m + (r() - 0.5) * W * 0.34, m + (r() - 0.35) * W * 0.28, W * (0.08 + r() * 0.12), i % 3 ? '#4f7a78' : '#7a4a5c', 0.28, 1.5, 0.9, r() * 3);
    glow(c, m, m, W * 0.14, '#c9e6df', 0.7); glow(c, m - 30, m - 60, W * 0.09, '#05070b', 0.8);
    for (const [x, y] of [[-7, -5], [6, -8], [9, 5], [-3, 7]]) star(c, m + x, m + y, 2);
  } },
  pleiades: { name: 'The Pleiades', text: 'A young star cluster, about 440 light years away. Many people can count six with the bare eye.', draw(c, r, W) {
    dots(c, r, 150, W); const m = W / 2;
    for (const [x, y, s] of [[0, 0, 5], [-120, 26, 4.2], [104, -52, 3.8], [92, 34, 3.9], [128, -8, 3.2], [58, -78, 3], [-126, -2, 2.6], [70, -98, 2.2]]) { glow(c, m + x, m + y, s * 16, '#7fa4ff', 0.35); star(c, m + x, m + y, s, '#dbe6ff'); }
  } },
  double: { name: 'Double Cluster', text: 'Two star clusters side by side in Perseus, about 7,500 light years away.', draw(c, r, W) {
    dots(c, r, 200, W); const m = W / 2;
    for (const x of [-105, 105]) for (let i = 0; i < 95; i++) { const a = r() * 7, d = r() ** 1.7 * 95; star(c, m + x + Math.cos(a) * d, m + Math.sin(a) * d, 0.6 + r() ** 4 * 2.4, r() < 0.06 ? '#ffb27a' : '#e4ecff'); }
  } },
  andromeda: { name: 'Andromeda Galaxy', text: 'The closest large galaxy, about 2.5 million light years away. The light you see is older than our species.', draw(c, r, W) {
    dots(c, r, 220, W); const m = W / 2;
    for (const [R, a, y] of [[0.46, 0.35, 0.27], [0.33, 0.45, 0.28], [0.2, 0.6, 0.36], [0.08, 1, 0.75]]) glow(c, m, m, W * R, '#e9dcc4', a, 1, y, -0.6);
    c.save(); c.translate(m, m); c.rotate(-0.6); c.strokeStyle = 'rgba(8,8,12,.4)'; c.lineWidth = 6; for (const k of [0.2, 0.29]) { c.beginPath(); c.ellipse(0, 0, W * k, W * k * 0.27, 0, 0.1, 3); c.stroke(); } c.restore();
    glow(c, m + 80, m + 74, 26, '#dcd4c4', 0.6);
  } },
  hercules: { name: 'Hercules Cluster', text: 'A ball of several hundred thousand stars, about 22,000 light years away.', draw(c, r, W) {
    dots(c, r, 130, W); const m = W / 2; glow(c, m, m, W * 0.2, '#fff3d8', 0.55);
    for (let i = 0; i < 1300; i++) { const a = r() * 7, d = r() ** 2.3 * W * 0.27; c.globalAlpha = 0.35 + r() * 0.65; c.fillStyle = r() < 0.15 ? '#ffd2a0' : '#fff'; c.beginPath(); c.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 0.5 + r() ** 5 * 1.6, 0, 7); c.fill(); } c.globalAlpha = 1;
  } },
  ring: { name: 'Ring Nebula', text: 'The outer layers of a dying star, roughly 2,500 light years away. Our Sun may end like this.', draw(c, r, W) {
    dots(c, r, 210, W); const m = W / 2; c.save(); c.translate(m, m); c.rotate(0.5); c.scale(1.25, 1);
    for (const [R, w, col, a] of [[62, 34, '#8b3f3a', 0.4], [55, 24, '#b98a4a', 0.5], [46, 18, '#5f9a92', 0.6]]) { c.globalAlpha = a; c.filter = 'blur(7px)'; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); } c.restore();
    star(c, m, m, 1.3);
  } },
  albireo: { name: 'Albireo', text: 'Looks like one star to the bare eye. The telescope shows two, one golden and one blue.', draw(c, r, W) {
    dots(c, r, 230, W); const m = W / 2; star(c, m - 13, m + 8, 6, '#ffbf6b'); star(c, m + 20, m - 13, 3.8, '#8fb6ff');
  } },
};
const BY = { spring: ['moon', 'hercules', 'ring', 'albireo'], summer: ['moon', 'hercules', 'ring', 'albireo'], fall: ['moon', 'andromeda', 'double', 'pleiades'], winter: ['moon', 'orion', 'pleiades', 'double'] };

export const telescope = () => {
  const g = new THREE.Group(),
    white = new THREE.MeshStandardMaterial({ color: '#e9e7e0', roughness: 0.4 }),
    dark = new THREE.MeshStandardMaterial({ color: '#222429', roughness: 0.6 }),
    add = (geo, m) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = true;
      g.add(q);
      return q;
    };
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + Math.PI / 3,
      q = add(new THREE.CylinderGeometry(0.018, 0.022, 1.12, 8), dark);
    q.position.set(Math.sin(a) * 0.24, 0.52, Math.cos(a) * 0.24);
    q.rotation.set(-Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44);
  }
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 14).translate(0, 1.08, 0), dark);
  const tube = new THREE.Group();
  for (const [r0, r1, l, y, m] of [[0.075, 0.075, 0.95, 0.12, white], [0.088, 0.088, 0.17, 0.64, dark], [0.032, 0.032, 0.17, -0.42, dark], [0.02, 0.02, 0.4, 0, dark]]) {
    const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 20).translate(l === 0.4 ? 0.105 : 0, y, 0), m);
    q.castShadow = true;
    tube.add(q);
  }
  tube.position.y = 1.2;
  tube.rotation.x = 0.85;
  g.add(tube);
  g.userData.tube = tube;
  return g;
};

export function createStars({ me, player, ui, ground, coarse, quit, season, night, dark }, club) {
  const eye = lens(ground),
    W = 640,
    pic = document.createElement('canvas'),
    see = document.createElement('canvas');
  pic.width = pic.height = see.width = see.height = W;
  see.id = 'gScope';
  see.hidden = true;
  document.getElementById('game').append(see);
  let list = [],
    now = null,
    x = 0,
    y = 0,
    vx = 0,
    vy = 0,
    t = 0,
    held = { x: 0, y: 0 };
  const act = pose((rig) => {
    lean(rig, 0.42);
    hand(rig, 'R', [-0.12, 1.08, 0.42], [0.3, 0.4, 0.8]);
    hand(rig, 'L', [0.2, 0.92, 0.2], [-0.3, -0.4, 0.8]);
  });
  const point = (k) => {
    now = SKY[k];
    const c = pic.getContext('2d');
    c.globalAlpha = 1;
    c.fillStyle = '#05070c';
    c.fillRect(0, 0, W, W);
    now.draw(c, rnd(k.length * 977 + k.charCodeAt(0)), W);
    // it is never in the middle at first
    const a = Math.random() * 6.28;
    x = Math.cos(a) * 210;
    y = Math.sin(a) * 210;
    vx = vy = 0;
    t = 0;
    game.seen.add(k);
    see.hidden = false;
    sound.play('shuffle', { power: 0.3 });
    ui.title(now.name);
    ui.info(coarse ? 'Arrows: bring it\nto the middle' : 'Arrow keys: bring\nit to the middle');
    ui.tip(now.text);
    const pad = (text, dx, dy) => ({ text, down: () => (held = { x: dx, y: dy }), up: () => (held = { x: 0, y: 0 }) });
    ui.buttons([
      ...list.map((q) => ({ text: SKY[q].name, main: q === k, go: () => point(q) })),
      ...(coarse ? [pad('◀', -1, 0), pad('▲', 0, -1), pad('▼', 0, 1), pad('▶', 1, 0)] : []),
      { text: 'Leave', key: 'Esc', go: quit },
    ]);
  };
  const go = () => {
    list = BY[season()];
    game.seen = new Set();
    game.act = act;
    const h = club.view + Math.PI;
    player.place(club.x - Math.sin(h) * 0.72, club.z - Math.cos(h) * 0.72, h + Math.PI, null);
    ui.open('Telescope', true);
    point(list[1]);
  };
  const game = {
    busy: true,
    walks: true, // the arrows or the stick move you
    act: null,
    seen: new Set(),
    start() {
      if (night()) ui.ask('Look through the telescope', 'The club has set it up on the lawn. Choose what to look at, and keep it in the middle.', [{ text: 'Look', main: 1, go }, { text: 'Leave', go: quit }]);
      else
        ui.ask('Too bright for stars', 'The telescope needs a dark sky. Wait here until night?', [
          { text: 'Wait until night', main: 1, go: () => player.jump(() => (dark(), go())) },
          { text: 'Leave', go: quit },
        ]);
    },
    get on() {
      return !see.hidden;
    },
    get off() {
      return Math.hypot(x, y);
    },
    key: (code) => /^(Space|Arrow|Key[A-Z])/.test(code) && code !== 'KeyM',
    step(dt, input) {
      me.vx = me.vz = 0;
      if (see.hidden) return true;
      t += dt;
      const ax = input.side + held.x,
        ay = -input.ahead + held.y;
      vx += (ax * 170 - vx) * (1 - Math.exp(-dt * 5));
      vy += (ay * 170 - vy) * (1 - Math.exp(-dt * 5));
      // push the tube towards it, and it comes to the middle
      x = clamp(x - vx * dt + 6 * dt, -330, 330);
      y = clamp(y - vy * dt + 1.5 * dt, -330, 330);
      const c = see.getContext('2d'),
        r = W / 2 - 6;
      c.clearRect(0, 0, W, W);
      c.save();
      c.beginPath();
      c.arc(W / 2, W / 2, r, 0, 7);
      c.fillStyle = '#05070c';
      c.fill();
      c.clip();
      // the air shimmers a little
      c.drawImage(pic, x + Math.sin(t * 7) * 0.7, y + Math.cos(t * 9) * 0.7);
      const g = c.createRadialGradient(W / 2, W / 2, r * 0.8, W / 2, W / 2, r);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.95)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, W);
      c.restore();
      return true;
    },
    camera(dt, c) {
      if (see.hidden) return false;
      return eye.set(dt, c, club.x, me.y + 1.1, club.z, club.view + 1.2, 4.2, 0.4, 46);
    },
    end() {
      see.hidden = true;
      held = { x: 0, y: 0 };
    },
  };
  return game;
}
