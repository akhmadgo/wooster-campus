// Winter: fill Kauke Arch with snow, together, before the first class.
import * as THREE from 'three';
import { pose, hand, lean, toward, clamp, mix, ease, wrap, IDLE } from './kit.js';
import { sound } from '../sports/sounds.js';

const D = sound.define;
D('snow-scoop', (s, p) => {
  for (let i = 0; i < 3; i++) s.noise(0.09, { freq: 1500 + Math.random() * 900, q: 0.8, gain: 0.16 + 0.12 * p, delay: i * 0.09 });
});
D('snow-pack', (s, p) => {
  s.noise(0.12, { type: 'lowpass', freq: 1500, gain: 0.3 + 0.3 * p });
  s.tone(95, 0.09, { end: 55, gain: 0.3 * p });
});
const LONG = 90, // seconds, one for each minute from 6:30 to 8:00
  HALF = 2.3, // of the opening
  SPRING = 2.95,
  RISE = 1.75,
  MOUTH = 16.4,
  roof = (x) => SPRING + RISE * Math.pow(1 - Math.pow(Math.min(1, Math.abs(x) / HALF), 2.4), 0.6);
const rnd = (a, b) => a + Math.random() * (b - a);

const carrier = (ball) =>
  pose((rig, t, dt, a) => {
    const c = a.carry,
      th = a.toss,
      k = a.scoop,
      y = mix(1.05, 0.62, k) + 0.75 * th,
      z = mix(0.42, 0.55, k) + 0.12 * th,
      r = 0.05 + 0.13 * a.size;
    lean(rig, mix(0.08, 0.75, k) - 0.18 * th);
    if (c > 0.05 || k > 0.05 || th > 0.05) for (const s of [1, -1]) hand(rig, s > 0 ? 'L' : 'R', [s * (r + 0.03), y, z], [-s * 0.3, 0.5, 0.8]);
    ball.visible = a.size > 0.02 && c > 0.5;
    ball.scale.setScalar(Math.max(0.01, a.size));
    ball.position.set(0, y, z + 0.04);
  }, { carry: 0, toss: 0, scoop: 0, size: 0, hips(rig) { rig.B.hips.position.y -= 0.24 * this.scoop; rig.B.hips.position.z -= 0.14 * this.scoop; } });

// The one on top of the pile: pats the snow down, straightens up and calls for more. low: how much the roof makes them duck
const packer = () =>
  pose((rig, t, dt, a) => {
    a.pat = toward(a.pat, a.busy > 0 || a.low > 0.55 ? 1 : 0, dt, 6);
    const k = Math.max(a.pat, a.low),
      up = 1 - k,
      n = Math.abs(Math.sin(t * 6.5)) * a.pat;
    lean(rig, 0.05 + 0.72 * k, 0.12 * Math.sin(t * 3.2) * a.pat);
    for (const s of [1, -1]) {
      const m = s > 0 ? n : Math.abs(Math.cos(t * 6.5)) * a.pat;
      // down on the snow; or one hand calling, the other on the hip
      if (s < 0) hand(rig, 'R', [mix(-0.2, -0.34, up), mix(0.36 + 0.2 * m, 1.62 + 0.1 * Math.sin(t * 7), up), mix(0.5, 0.26, up)], [0.3, 0.5, 0.8]);
      else hand(rig, 'L', [mix(0.2, 0.25, up), mix(0.36 + 0.2 * m, 0.99, up), mix(0.5, 0.06, up)], [-0.4, mix(0.5, -0.5, up), 0.8], [1, -0.4, -0.5]);
      rig.curl(s > 0 ? 'L' : 'R', 0.15);
    }
  }, { pat: 0, low: 0, busy: 0, hips(rig) { const k = Math.max(this.pat * 0.75, this.low); rig.B.hips.position.y -= 0.4 * k; rig.B.hips.position.z -= 0.2 * k; } });

export function createArch({ me, player, ui, scene, ground, collide, byKey, list, coarse, calm, quit }, club) {
  const b = list.find((q) => q.key === 'kauke'),
    X = b.spec.arch.x,
    floor = b.f0,
    white = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.95 }),
    lump = new THREE.IcosahedronGeometry(1, 1),
    mound = new THREE.SphereGeometry(1, 28, 18);
  for (const g of [lump, mound]) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const n = 0.86 + 0.2 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 7.3 + p.getZ(i) * 3.7));
      p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n);
    }
    g.computeVertexNormals();
  }
  // The plug: lumps in the shape of the arch, the lowest first
  const L = [];
  for (let layer = 0; layer < 3; layer++)
    for (let y = 0.1; y < SPRING + RISE; y += 0.33)
      for (let x = -HALF + 0.12; x <= HALF - 0.1; x += 0.37) {
        const px = x + rnd(-0.08, 0.08),
          py = y + rnd(-0.07, 0.07);
        if (py > roof(px) - 0.12) continue;
        // it leans back a little towards the top
        L.push({ x: px, y: py, z: MOUTH + 0.35 - layer * 0.42 - py * 0.13 + rnd(-0.1, 0.1), r: rnd(0.27, 0.36), o: py + Math.abs(px) * -0.12 + rnd(-0.35, 0.35) + layer * 0.05, k: 0 });
      }
  L.sort((p, q) => p.o - q.o);
  // how high the pile is when so much of it lies there
  const top = (f) => {
    const n = clamp(Math.floor(f * L.length), 0, L.length);
    if (n < 25) return (n / 25) * 0.35;
    let y = 0;
    for (let i = n - 25; i < n; i++) y += L[i].y / 25;
    return y + 0.12;
  };
  const plug = new THREE.InstancedMesh(lump, white, L.length),
    heaps = [-5.2, 5.2].map((x) => {
      const m = new THREE.Mesh(mound, white);
      m.scale.set(1.7, 0.75, 1.3);
      m.position.set(X + x, 0, 0);
      m.receiveShadow = m.castShadow = true;
      return m;
    }),
    group = new THREE.Group();
  plug.castShadow = plug.receiveShadow = true;
  plug.frustumCulled = false;
  group.add(plug, ...heaps);
  const m4 = new THREE.Matrix4(),
    q4 = new THREE.Quaternion(),
    ax = new THREE.Vector3(0.4, 1, 0.2).normalize(),
    v3 = new THREE.Vector3(),
    s3 = new THREE.Vector3();
  const makeBall = () => {
    const m = new THREE.Mesh(lump, white);
    const g = new THREE.Group();
    m.scale.setScalar(0.19);
    m.castShadow = true;
    g.add(m);
    return g;
  };
  let state = 'ask',
    t = 0,
    full = 0,
    seen = 0,
    act = null,
    ball = null,
    team = [],
    air = [],
    charge = false,
    vx = 0,
    vz = 0,
    foot = 0,
    wait = 0,
    loads = 0,
    camK = 0,
    said = 0;
  let mate = null; // on top of the pile
  const HEAP = 27.5; // z of the two heaps
  const redraw = (dt) => {
    const n = full * L.length;
    seen = Math.min(n, seen + dt * 60);
    L.forEach((l, i) => {
      l.k = toward(l.k, i < seen ? 1 : 0, dt, 9);
      const r = Math.max(0.0001, l.r * ease(clamp(l.k, 0, 1)));
      m4.compose(v3.set(X + l.x, floor + l.y, l.z), q4.setFromAxisAngle(ax, i * 1.7), s3.set(r * 1.15, r, r));
      plug.setMatrixAt(i, m4);
    });
    plug.instanceMatrix.needsUpdate = true;
  };
  // where a snowball belongs now: on top of what is there
  const target = () => {
    const l = L[clamp(Math.floor(full * L.length) + ((Math.random() * 14) | 0), 0, L.length - 1)];
    return [X + l.x, floor + l.y, l.z + 0.2];
  };
  const toss = (x, y, z, size, worth) => {
    const g = makeBall(),
      to = target();
    g.scale.setScalar(size);
    scene.add(g);
    air.push({ g, x, y, z, to, k: 0, worth, size });
  };
  const near = () => (Math.min(...heaps.map((h) => Math.hypot(me.x - h.position.x, me.z - h.position.z))) < 2.7 ? 'heap' : me.z < 21.5 && Math.abs(me.x - X) < 3.4 ? 'arch' : '');
  const press = () => {
    if (state !== 'play') return;
    const at = near();
    if (act.size < 0.05 && at === 'heap') {
      charge = true;
      sound.play('snow-scoop');
    } else if (act.size >= 0.05 && at === 'arch') {
      loads++;
      toss(me.x + Math.sin(me.heading) * 0.5, me.y + 1.7, me.z + Math.cos(me.heading) * 0.5, act.size, 0.016 + 0.034 * act.size);
      act.size = 0;
      act.tossed = 0.3;
    }
  };
  const loose = () => (charge = false);
  const go = () => {
    state = 'play';
    t = LONG;
    full = seen = 0;
    vx = vz = loads = said = 0;
    L.forEach((l) => (l.k = 0));
    scene.add(group);
    for (const h of heaps) (h.position.z = HEAP), (h.position.y = ground.sample(h.position.x, HEAP) + 0.1);
    player.place(X, 24.5, 0, null);
    ball = makeBall();
    act = carrier(ball);
    player.avatar.group.add(ball);
    game.act = act;
    const [first, ...others] = club.cast;
    mate = first && { s: first, p: packer(), x: 0, to: 0.4, down: 0, from: null };
    if (mate) {
      Object.assign(first, { x: X, z: MOUTH - 0.1, y: floor, vx: 0, vz: 0, heading: 0 });
      first.act = mate.p;
      first.led = (dt) => pack(mate, dt);
    }
    team = others.map((s, i) => {
      const g = makeBall(),
        p = carrier(g);
      s.rig.group.add(g);
      s.act = p;
      const w = { s, p, g, heap: heaps[i % 2], off: rnd(-1.1, 1.1), job: 'heap', v: 0, wait: i * 0.4, quick: rnd(2.3, 3.1) };
      s.led = (dt) => work(w, dt);
      return w;
    });
    camK = 0;
    ui.open('Fill the arch', true);
    ui.say('Fill it before the first class!', 1800);
    ui.buttons([{ text: 'Snow', key: 'Space', main: 1, down: press, up: loose }, { text: 'Leave', key: 'Esc', go: quit }]);
    tip();
  };
  const tip = () => {
    const n = act.size >= 0.05 && !charge ? 1 : 0,
      k = coarse ? 'Snow' : 'the space bar';
    ui.tip(n ? `Run to the arch and press ${k} to throw` : `Go to a heap of snow and hold ${k} for a bigger snowball`);
  };
  // On top: goes where the last snow landed, rises with the pile and jumps off before the gap is too low
  const pack = (w, dt) => {
    const { s, p } = w,
      h = top(seen / L.length),
      room = roof(w.x) - h;
    s.look2 = s.heading;
    s.nod = 0.15 * p.pat;
    if (w.down || room < 1.3 || state === 'after') {
      if (!w.from) (w.from = [s.x, s.y, s.z]), (w.goal = [X + (w.x > 0 ? 1.1 : -1.1), 18.9]);
      const was = w.down;
      w.down = Math.min(1, w.down + dt / 0.75);
      const u = w.down,
        y1 = collide.standing(w.goal[0], w.goal[1], floor + 0.6).y,
        y = y1 < -1e8 ? floor : y1;
      s.x = mix(w.from[0], w.goal[0], u);
      s.z = mix(w.from[2], w.goal[1], u);
      s.y = mix(w.from[1], y, u * u) + 0.25 * Math.sin(u * Math.PI);
      s.vx = s.vz = 0;
      if (was < 1 && u >= 1) (s.act = IDLE.cheer()), sound.play('snow-pack', { at: [s.x, s.y, s.z], power: 1 });
      p.low = toward(p.low, u < 0.25 ? 0.6 : 0, dt, 9);
      p.busy = 0;
      if (u >= 1) s.heading += wrap((state === 'after' ? 0 : Math.PI) - s.heading) * (1 - Math.exp(-dt * 6));
      return;
    }
    const d = w.to - w.x,
      v = p.low > 0.3 ? 0.5 : 0.9;
    s.vx = Math.abs(d) > 0.08 && p.pat < 0.4 ? Math.sign(d) * Math.min(v, Math.abs(d) * 3) : 0;
    s.vz = 0;
    w.x = clamp(w.x + s.vx * dt, -1.15, 1.15);
    s.x = X + w.x;
    s.y = toward(s.y, floor + h, dt, 5);
    s.z = MOUTH - 0.05 - h * 0.13;
    s.heading += wrap((s.vx ? Math.sign(s.vx) * 0.5 : 0) - s.heading) * (1 - Math.exp(-dt * 6));
    p.busy -= dt;
    p.low = toward(p.low, clamp((2.1 - room) / 0.6, 0, 1), dt, 5);
  };
  // The others: fetch, carry, throw
  const work = (w, dt) => {
    const { s, p } = w,
      heap = w.job === 'heap',
      gx = heap ? w.heap.position.x + w.off * 0.8 - Math.sign(w.heap.position.x - X) * 1.2 : X + w.off * 1.5,
      gz = heap ? HEAP - 1.9 + Math.abs(w.off) * 0.4 : 18.9 + Math.abs(w.off) * 0.7,
      dx = gx - s.x,
      dz = gz - s.z,
      d = Math.hypot(dx, dz),
      done = state === 'after';
    const want = d < 0.25 || w.wait > 0 || done ? 0 : Math.min(w.quick, 0.5 + d * 2);
    w.v = toward(w.v, want, dt, 5);
    s.vx = want ? (dx / d) * w.v : 0;
    s.vz = want ? (dz / d) * w.v : 0;
    let x = s.x + s.vx * dt,
      z = s.z + s.vz * dt;
    // nobody walks through anybody
    for (const o of [me, ...team.map((q) => q.s), ...(mate?.down ? [mate.s] : [])]) {
      if (o === s) continue;
      const a = x - o.x,
        c = z - o.z,
        l = Math.hypot(a, c);
      if (l < 0.62 && l > 1e-3) (x += (a / l) * (0.62 - l) * 0.5), (z += (c / l) * (0.62 - l) * 0.5);
    }
    [x, z] = collide.pushOut(x, z, s.y);
    s.x = x;
    s.z = z;
    const y = collide.standing(x, z, s.y + 0.3).y;
    s.y = y < -1e8 ? ground.sample(x, z) : y;
    const face = want ? Math.atan2(dx, dz) : done ? Math.atan2(X - s.x, 40 - s.z) : heap ? Math.atan2(w.heap.position.x - s.x, w.heap.position.z - s.z) : Math.PI;
    s.heading += wrap(face - s.heading) * (1 - Math.exp(-dt * 8));
    s.look2 = s.heading;
    s.nod = 0;
    if (done) return;
    p.scoop = toward(p.scoop, heap && d < 0.3 && w.wait > 0 ? 1 : 0, dt, 7);
    p.toss = toward(p.toss, w.tossed > 0 ? 1 : 0, dt, 14);
    p.carry = toward(p.carry, p.size > 0 ? 1 : 0, dt, 9);
    w.tossed -= dt;
    if (d < 0.3 && !(w.wait > 0) && !w.at) (w.at = true), (w.wait = heap ? 1 : 0.35);
    if (w.wait > 0) {
      w.wait -= dt;
      if (heap && w.at) p.size = toward(p.size, 0.75, dt, 3);
      if (w.wait <= 0 && w.at) {
        w.at = false;
        if (!heap) {
          toss(s.x, s.y + 1.7, s.z - 0.5, p.size, 0.009);
          p.size = 0;
          w.tossed = 0.3;
        }
        w.job = heap ? 'arch' : 'heap';
        w.off = rnd(-1.1, 1.1);
      }
    }
  };
  const over = () => {
    state = 'after';
    const won = full >= 1;
    game.result = { won, full, loads };
    ui.meter(null);
    ui.tip('');
    ui.buttons([]);
    act.size = 0;
    game.act = won ? IDLE.cheer() : IDLE.hips();
    if (mate?.down >= 1) mate.s.act = won ? IDLE.cheer() : IDLE.hips();
    for (const w of team) (w.g.visible = false), (w.s.act = won ? IDLE.cheer() : IDLE.hips());
    ball.visible = false;
    sound.play(won ? 'win' : 'finish');
    ui.say(won ? 'The arch is full!' : 'The bell rings', 2600);
    wait = 3.4;
  };
  const clear = () => {
    for (const a of air) a.g.removeFromParent();
    air = [];
    for (const w of team) w.g.removeFromParent();
    ball?.removeFromParent();
    group.removeFromParent();
    team = [];
    mate = null;
  };
  const game = {
    busy: true,
    walks: true, // the arrows or the stick move you
    act: null,
    start() {
      state = 'ask';
      ui.ask('Fill the arch with snow', `A Wooster tradition after a heavy snowfall. The hope: a full arch, and no classes. Fetch snow from the heaps, carry it to the arch, and throw it on the pile. Someone on top packs it down. You all have until eight o'clock.`, [
        { text: 'Start', main: 1, go },
        { text: 'Leave', go: quit },
      ]);
    },
    get state() {
      return state;
    },
    get at() {
      return { full, size: act?.size, heap: heaps[0].position, near: near(), loads };
    },
    // for pictures: how full it is, 0 to 1
    fill(v) {
      full = v;
      seen = v * L.length;
      L.forEach((l, i) => (l.k = i < seen ? 1 : 0));
    },
    key(code, repeat) {
      if (code === 'Space' && !repeat) press();
      return code === 'Space';
    },
    keyUp(code) {
      if (code === 'Space') loose();
    },
    step(dt, input) {
      if (state === 'ask') {
        me.vx = me.vz = 0;
        return true;
      }
      const play = state === 'play';
      let gx = 0,
        gz = 0;
      if (play) {
        t -= dt;
        const l = Math.hypot(input.ahead, input.side) || 1,
          v = 4.6 - act.size * 1.1;
        if (!charge) (gx = (input.side / l) * v), (gz = (-input.ahead / l) * v);
      }
      vx = toward(vx, gx, dt, 8);
      vz = toward(vz, gz, dt, 8);
      if (Math.hypot(vx, vz) < 0.15) vx = vz = 0;
      let [x, z] = collide.pushOut(me.x + vx * dt, me.z + vz * dt, me.y);
      x = clamp(x, X - 9, X + 9);
      z = clamp(z, 17.7, 33);
      for (const h of heaps) {
        const a = x - h.position.x,
          c = z - h.position.z,
          l = Math.hypot(a, c);
        if (l < 1.55 && l > 1e-3) (x = h.position.x + (a / l) * 1.55), (z = h.position.z + (c / l) * 1.55);
      }
      me.x = x;
      me.z = z;
      const y = collide.standing(x, z, me.y + 0.3).y;
      me.y = y < -1e8 ? ground.sample(x, z) : y;
      me.b = null;
      me.vx = vx;
      me.vz = vz;
      const v = Math.hypot(vx, vz);
      if ((foot += v * dt) > 1.4) (foot = 0), sound.play('step-snow', { power: 0.6 });
      const at = near(),
        h = v > 0.6 ? Math.atan2(vx, vz) : at === 'arch' ? Math.atan2(X - x, 15 - z) : at === 'heap' ? Math.atan2(...heaps.map((q) => [q.position.x - x, q.position.z - z]).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0]) : me.heading;
      me.heading += wrap(h - me.heading) * (1 - Math.exp(-dt * 10));
      me.yaw = Math.PI;
      if (play) {
        if (charge) act.size = Math.min(1, act.size + dt * 0.95);
        act.scoop = toward(act.scoop, charge ? 1 : 0, dt, 9);
        act.carry = toward(act.carry, act.size > 0 ? 1 : 0, dt, 12);
        act.tossed = (act.tossed || 0) - dt;
        act.toss = toward(act.toss, act.tossed > 0 ? 1 : 0, dt, 15);
        tip();
        const m = 480 - Math.max(0, t),
          H = Math.floor(m / 60);
        ui.info(`${H}:${String(Math.floor(m % 60)).padStart(2, '0')} in the morning`);
        ui.meter({ label: `Arch ${Math.floor(Math.min(1, full) * 100)} percent full`, v: full });
        for (const k of [0.5, 0.85]) if (full >= k && said < k) (said = k), ui.say(k < 0.6 ? 'Halfway!' : 'Almost full!', 1200);
        if (full >= 1 || t <= 0) over();
      } else if (wait > 0 && (wait -= dt) <= 0) {
        const r = game.result;
        ui.ask(r.won ? 'The arch is full' : `${Math.floor(r.full * 100)} percent full at eight`, r.won ? `You threw ${r.loads} of the snowballs yourself. Now everyone waits for the email.` : 'Classes are on. Bigger snowballs fill it faster.', [
          { text: r.won ? 'Do it again' : 'Try again', main: 1, go: () => (clear(), go()) },
          { text: 'Leave', go: quit },
        ]);
      }
      for (const a of [...air]) {
        a.k = Math.min(1, a.k + dt / 0.55);
        const u = a.k;
        a.g.position.set(mix(a.x, a.to[0], u), mix(a.y, a.to[1], u) + Math.sin(u * Math.PI) * 0.9, mix(a.z, a.to[2], u));
        a.g.rotation.x = -u * 5;
        if (u >= 1) {
          full = Math.min(1, full + (state === 'play' ? a.worth : 0));
          sound.play('snow-pack', { at: a.to, power: a.size });
          if (mate) (mate.to = clamp(a.to[0] - X, -1.1, 1.1)), (mate.p.busy = 0.9);
          a.g.removeFromParent();
          air.splice(air.indexOf(a), 1);
        }
      }
      redraw(dt);
      return true;
    },
    camera(dt, c) {
      if (state === 'ask') return false;
      camK += dt;
      const tall = c.aspect < 1,
        x = X + (me.x - X) * 0.4;
      c.position.set(x + (calm ? 0 : Math.sin(camK * 0.2) * 0.4), floor + 3.4, (tall ? 38 : 34.5) + clamp(me.z - 27, 0, 4) * 0.5);
      c.lookAt(X + (me.x - X) * 0.25, floor + 1.7, 18);
      const f = tall ? 62 : 44;
      if (Math.abs(c.fov - f) > 0.05) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      return true;
    },
    end() {
      clear();
      state = 'ask';
    },
  };
  return game;
}
