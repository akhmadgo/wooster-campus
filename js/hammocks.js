// Hammocks between the trees, in summer: some with a reader in them, some free for you.
// That students hang them up every summer is known; which trees they use is not, so any two good trees near a path will do.
import * as THREE from 'three';
import { pose, hand, toward, palm } from './clubs/kit.js';
import { sound } from './sports/sounds.js';

const KNOT = 1.62, // height of the ends of the cloth; the straps rise from there to the trunks
  LOW = 0.52, // of the cloth in the middle
  CLOTH = ['#c4502f', '#2f7f8c', '#d9a339', '#5a7f3c', '#7a4f8f', '#3a5f9f', '#c76a86', '#cfc4a4'],
  COVER = ['#7a2a30', '#254a63', '#d8b04a', '#33513a', '#c9c2b0'],
  sag = (u) => LOW + (KNOT - 0.12 - LOW) * Math.pow(Math.abs(u), 1.4); // u: -1 at one end of the cloth, 1 at the other

const book = (k) => {
  const g = new THREE.Group(),
    cover = new THREE.MeshStandardMaterial({ color: k, roughness: 0.7 }),
    paper = new THREE.MeshStandardMaterial({ color: '#efe9d8', roughness: 0.9 });
  for (const s of [1, -1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.185, 0.006), cover),
      p = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.175, 0.012), paper);
    for (const [m, z] of [[c, 0.009], [p, 0]]) {
      m.position.set(s * 0.061, 0, z + 0.016);
      const h = new THREE.Group();
      h.rotation.y = s * 0.32;
      h.add(m);
      g.add(h);
    }
  }
  return g;
};
// Lying back with a book in both hands; now and then a page is turned
const reader = (leaf) => {
  const o = Math.random() * 20;
  return pose((rig, t) => {
    const p = rig.B.chest.userData.p,
      u = (t + o) % 17,
      k = u < 1.3 ? Math.sin((u / 1.3) * Math.PI) : 0,
      y = p.y + 0.3 + 0.006 * Math.sin(t * 1.4),
      z = p.z + 0.36;
    leaf.position.set(0, y, z);
    leaf.rotation.set(0.5, 0, 0); // the pages towards the reader, the cover outward
    hand(rig, 'L', [0.105, y - 0.05, z + 0.005], [-0.25, 0.9, -0.2], [1, -0.6, -0.2]);
    hand(rig, 'R', [-0.105 + 0.15 * k, y - 0.05 + 0.06 * k, z + 0.005 - 0.05 * k], [0.25, 0.9, -0.2], [1, -0.6, -0.2]);
  }, { seated: true });
};
// Hands clasped behind the head, elbows out
const wrist = new THREE.Vector3(),
  fingers = new THREE.Vector3(),
  facing = new THREE.Vector3();
const doze = () => pose((rig, t) => {
  const c = rig.B.chest.userData;
  for (const s of [1, -1]) {
    wrist.set(s * 0.125, 0.4 + 0.004 * Math.sin(t * 1.4), -0.085).applyQuaternion(c.q).add(c.p);
    fingers.set(-s, 0.35, -0.12).applyQuaternion(c.q);
    facing.set(-s * 0.1, 0.1, 1).applyQuaternion(c.q);
    palm(rig, s > 0 ? 'L' : 'R', wrist, fingers, facing, [1, 0.35, 0.25], 0.25);
  }
}, { seated: true });

export function createHammocks({ me, player, ui, scene, trees, ground, collide, students, season, isGrass, calm, quit, wet }) {
  // Two trunks three and a half to five metres apart on level grass, nothing in between
  const T = trees.filter((t) => t.h > 6.5 && t.h < 32 && !t.con && t.z > -330 && t.z < 260 && t.x > -330 && t.x < 230),
    found = [];
  for (let i = 0; i < T.length; i++)
    for (let j = i + 1; j < T.length; j++) {
      const a = T[i],
        b = T[j],
        d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 3.6 || d > 9.4) continue;
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2,
        dx = (b.x - a.x) / d,
        dz = (b.z - a.z) / d,
        g = ground.sample(x, z);
      if (![-0.35, -0.2, 0, 0.2, 0.35].every((u) => [-0.9, 0, 0.9].every((w) => isGrass(x + dx * u * d + dz * w, z + dz * u * d - dx * w)))) continue;
      if (Math.abs(ground.sample(a.x, a.z) - g) > 0.22 || Math.abs(ground.sample(b.x, b.z) - g) > 0.22 || collide.building(x, z)) continue;
      if (trees.some((t) => t !== a && t !== b && Math.hypot(t.x - x, t.z - z) < 1.7)) continue;
      // the closer to the middle of campus, the better
      found.push({ a, b, d, x, z, dx, dz, y: g, far: Math.hypot(x + 195, z - 70) });
    }
  found.sort((p, q) => p.far - q.far);
  const list = [];
  for (const f of found) if (list.length < 9 && list.every((q) => Math.hypot(q.x - f.x, q.z - f.z) > 13)) list.push(f);

  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const rope = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.9 });
  list.forEach((h, n) => {
    const g = (h.g = new THREE.Group()),
      half = h.d / 2,
      end = Math.min(half - 0.42, 1.75),
      N = 28,
      M = 12,
      P = [],
      I = [];
    // the cloth: gathered at the ends, wide and curled up at the sides in the middle
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const u = (i / N) * 2 - 1,
          w = (j / M) * 2 - 1,
          wide = 0.04 + 0.5 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.8),
          fold = 0.012 * Math.sin(w * 16) * Math.abs(u);
        P.push(u * end, sag(u) + 0.27 * w * w * (1 - Math.abs(u) ** 2) + fold - 0.03 * (1 - w * w), w * wide);
        if (i < N && j < M) {
          const a = i * (M + 1) + j;
          I.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setIndex(I);
    geo.computeVertexNormals();
    const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: CLOTH[n % CLOTH.length], roughness: 0.85, side: THREE.DoubleSide }));
    cloth.castShadow = cloth.receiveShadow = true;
    // it swings about the line between the knots
    h.swing = new THREE.Group();
    h.swing.position.y = KNOT;
    cloth.position.y = -KNOT;
    h.swing.add(cloth);
    g.add(h.swing);
    for (const [s, t] of [[-1, h.a], [1, h.b]]) {
      const r = 0.14 + t.h * 0.011,
        from = new THREE.Vector3(s * end, sag(1), 0),
        tie = KNOT + 0.3 * (half - end - 0.4),
        to = new THREE.Vector3(s * (half - r * 0.8), tie, 0),
        l = from.distanceTo(to),
        c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, l, 6), rope),
        band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.04, 0.05, 18, 1, true), rope);
      c.position.lerpVectors(from, to, 0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      band.position.set(s * half, tie, 0);
      g.add(c, band);
    }
    g.position.set(h.x, h.y, h.z);
    h.turn = Math.atan2(-h.dz, h.dx);
    g.rotation.y = h.turn;
    group.add(g);
    h.free = n % 3 === 1;
    h.head = h.turn + (n % 2 ? Math.PI / 2 : -Math.PI / 2); // the way the feet point
    h.t = n * 1.7;
    h.push = 0;
    h.who = null;
    h.leaf = null;
    h.look = undefined;
  });
  const lie = (h, o) => {
    const a = h.roll || 0,
      side = Math.sin(a) * (KNOT - LOW);
    // the cloth swings to the side, and whoever lies in it goes along
    return Object.assign(o, { x: h.x - h.dz * side, z: h.z + h.dx * side, y: h.y, vx: 0, vz: 0, heading: h.head });
  };
  const fetch = (h) => {
    const s = students.add({ spot: [h.x, h.z, h.head], activity: 'club', look: { wear: 'tee', low: Math.random() < 0.85 ? 'shorts' : 'jeans', extra: Math.random() < 0.3 ? 'glasses' : 'none' } });
    if (!s) return;
    h.leaf = book(COVER[(Math.random() * COVER.length) | 0]);
    s.rig.group.add(h.leaf);
    s.act = reader(h.leaf);
    s.o.seat = LOW + 0.1;
    s.led = () => {
      lie(h, s);
      s.pose = s.rest = 'lie';
      s.look2 = h.head;
      s.nod = -0.35;
    };
    s.led();
    h.who = s;
  };
  const send = (h) => {
    h.leaf?.removeFromParent();
    if (h.who) students.remove(h.who);
    h.who = h.leaf = null;
  };
  let mine = null,
    t = 0,
    beat = 0,
    leaf = null,
    reads = false,
    state = 'off';
  const near = () => {
    if (!group.visible || me.b) return null;
    let best = null,
      d = 2.4;
    for (const h of list) {
      const q = Math.hypot(me.x - h.x, me.z - h.z);
      if (h.free && q < d) (best = h), (d = q);
    }
    return best;
  };
  const kick = () => {
    if (!mine) return;
    mine.push = Math.min(0.42, (mine.push || 0) + 0.2);
    sound.play('step-grass', { power: 0.8 });
  };
  const how = (r) => {
    reads = r;
    leaf ??= book(COVER[0]);
    if (r) player.avatar.group.add(leaf);
    else leaf.removeFromParent();
    game.act = r ? reader(leaf) : doze();
    ui.buttons([
      { text: 'Swing', key: 'Space', main: 1, down: kick },
      { text: r ? 'Close the book' : 'Read', key: 'R', go: () => how(!r) },
      { text: 'Get up', key: 'Esc', go: quit },
    ]);
  };
  const game = {
    busy: true,
    act: null,
    start() {
      mine = near() || list.find((h) => h.free);
      state = 'lie';
      t = 0;
      game.rest = 'lie';
      game.seat = LOW + 0.1;
      ui.open('In the hammock', true);
      ui.tip('');
      how(true);
    },
    get state() {
      return state;
    },
    key(code, repeat) {
      if (repeat) return /^(Space|Arrow)/.test(code);
      if (code === 'Space') kick();
      if (code === 'KeyR') how(!reads);
      return /^(Space|Arrow|Key[A-LN-Z])/.test(code);
    },
    step(dt) {
      t += dt;
      lie(mine, me);
      me.yaw = mine.head + Math.PI;
      return true;
    },
    look: () => mine.head,
    camera(dt, c) {
      const a = mine.head + 0.95 + (calm ? 0 : 0.35 * Math.sin(t * 0.07)),
        tall = c.aspect < 1,
        d = tall ? 4.4 : 3.5;
      c.position.set(mine.x + Math.sin(a) * d, mine.y + 1.75, mine.z + Math.cos(a) * d);
      c.lookAt(mine.x, mine.y + 0.8, mine.z);
      const f = tall ? 58 : 48;
      if (Math.abs(c.fov - f) > 0.05) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      return true;
    },
    end() {
      leaf?.removeFromParent();
      game.act = null;
      game.rest = undefined;
      state = 'off';
      const h = mine;
      mine = null;
      // out over the side
      player.place(h.x + h.dz * 1.3, h.z - h.dx * 1.3, h.turn, null);
    },
  };
  const spot = list.find((h) => h.free);
  return {
    list,
    game,
    offer: near,
    update(dt) {
      const on = season() === 'summer';
      group.visible = on;
      if ((beat -= dt) < 0) {
        beat = 0.5;
        const dry = on && !wet?.();
        for (const h of list) {
          const d = Math.hypot(me.x - h.x, me.z - h.z);
          if (h.who && (!dry || d > 120)) send(h);
          else if (!h.who && !h.free && dry && d < 95) fetch(h);
        }
      }
      if (!on) return;
      for (const h of list) {
        if (Math.hypot(me.x - h.x, me.z - h.z) > 90) continue;
        h.t += dt;
        h.push = toward(h.push, h.who || h === mine ? 0.05 : 0.015, dt, 0.12);
        h.roll = h.push * Math.sin(h.t * 2.5);
        h.swing.rotation.x = -h.roll;
      }
    },
    venue: spot && {
      key: 'hammock',
      name: 'Hammocks',
      go: 'Go there',
      note: 'In summer, students hang hammocks between the trees and read. One is free: lie down, swing, or open a book. Going there brings the summer.',
      src: 'That there are hammocks in summer is known. Which trees they hang from is guessed.',
      season: 'summer',
      at: [spot.x + spot.dz * 2, spot.z - spot.dx * 2, Math.atan2(spot.dz, -spot.dx)],
      mark: [spot.x, spot.z],
    },
  };
}
