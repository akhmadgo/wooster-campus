// Golf on holes 1, 2 and 9: aim, hold to swing back, let go to hit. The club, the line and the power are suggested.
import * as THREE from 'three';
import { GOLF, lie } from './places.js';
import { golfBall, CLUBS } from './flight.js';
import { golfer } from '../moves.js';
import { club, ball as makeBall } from './gear.js';
import { sound } from './sounds.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)),
  yards = (m) => Math.round(m * 1.0936),
  PUTTER = CLUBS.length - 1,
  FULL = 0.94, // beyond this mark the swing is too hard and the ball strays
  MOST = 10, // strokes, then on to the next hole
  ON = { green: 'on the green', sand: 'in the sand', tee: 'on the tee', fairway: 'on the fairway', rough: 'in the rough' };

export function createGolf({ me, player, ui, ground, collide, scene, trees, coarse, calm, winter, night, quit }) {
  const sim = golfBall(ground.sample, trees),
    open = golfBall(ground.sample, []), // the same without trees, to work out line and power
    tools = { wood: club('wood', 1.12), iron: club('iron', 0.93), putter: club('putter', 0.88) },
    // the clubs share one swing; its grip position is written into this stand-in and copied to the club in use
    grip = new THREE.Group(),
    man = golfer(grip),
    pose = man.body,
    B = makeBall(0.0214, '#ffffff'),
    round = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const q = c.getContext('2d');
      q.fillStyle = '#fff';
      q.arc(16, 16, 14, 0, 7);
      q.fill();
      return new THREE.CanvasTexture(c);
    })(),
    dots = (n, size, color) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setDrawRange(0, 0);
      const m = new THREE.Points(g, new THREE.PointsMaterial({ size: size * Math.min(2, devicePixelRatio), sizeAttenuation: false, map: round, color, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
      return {
        m,
        n: 0,
        clear() {
          this.n = 0;
          g.setDrawRange(0, 0);
        },
        add(x, y, z) {
          if (this.n >= n) return;
          g.attributes.position.setXYZ(this.n++, x, y, z);
          g.setDrawRange(0, this.n);
          g.attributes.position.needsUpdate = true;
        },
      };
    },
    trail = dots(500, 4.5, '#ffffff'),
    line = dots(90, 5, '#ffd23c'),
    sign = (paint) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      paint(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true, fog: false, toneMapped: false }));
      s.center.set(0.5, 0);
      s.scale.setScalar(0.045);
      s.visible = false;
      s.renderOrder = 9;
      scene.add(s);
      return s;
    },
    arrow = (color) =>
      sign((c) => {
        c.fillStyle = color;
        c.strokeStyle = '#1d1b18';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(32, 60);
        c.lineTo(8, 14);
        c.lineTo(56, 14);
        c.closePath();
        c.stroke();
        c.fill();
      }),
    toPin = arrow('#f2b51d'),
    toBall = arrow('#ffffff'),
    ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23c', transparent: true, opacity: 0.85, depthTest: false, fog: false, toneMapped: false }));
  ring.visible = false;
  ring.renderOrder = 8;
  scene.add(ring, B);
  for (const k in tools) {
    tools[k].visible = false;
    player.avatar.group.add(tools[k]);
  }

  man.body = (rig, dt) => {
    pose(rig, dt);
    const T = tools[CLUBS[ci].kind];
    T.matrix.copy(grip.matrix);
    T.matrixWorldNeedsUpdate = true;
  };

  let state = 'off', // aim, back, down, fly, rest, walk, card
    hole = 0,
    spot = { x: 0, y: 0, z: 0 }, // where the ball lies
    b = null, // the ball in flight
    dir = 0,
    ci = 0, // club
    own = false, // the player chose the club
    v = 0, // meter
    up = 1,
    hit = 0,
    t = 0,
    rest = 0, // time left over for the ball
    strokes = 0,
    score = [],
    plan = null, // suggestion being worked out: { p, dir, ... }
    cam = null,
    from = null,
    cart = null,
    held = false;
  const H = () => GOLF.holes[hole],
    far = () => Math.hypot(H().pin[0] - spot.x, H().pin[1] - spot.z),
    putting = () => ci === PUTTER;

  // The next thing to aim at: the flag if the club can reach it, otherwise the bend of the fairway
  const goal = () => {
    const h = H(),
      reach = CLUBS[lie(spot.x, spot.z) === 'tee' ? 0 : 1].carry * power();
    if (far() < reach) return h.pin;
    const a = h.aim.find((p) => Math.hypot(p[0] - spot.x, p[1] - spot.z) > 60 && Math.hypot(p[0] - h.pin[0], p[1] - h.pin[1]) < far() - 40);
    return a && Math.hypot(a[0] - spot.x, a[1] - spot.z) < reach + 30 ? a : h.pin;
  };
  // Long grass and sand take speed away
  const power = () => ({ rough: 0.86, sand: 0.7 })[lie(spot.x, spot.z)] || 1;
  const shot = () => {
    const c = CLUBS[ci];
    if (c.putt) return { ...c, putt: clamp(far() * 1.7, 5, 34) };
    return { ...c, v: c.v * power() ** 0.56 };
  };
  const autoClub = () => {
    const on = lie(spot.x, spot.z),
      g = goal(),
      d = Math.hypot(g[0] - spot.x, g[1] - spot.z);
    if (on === 'green' || (on === 'fairway' && far() < 9)) return PUTTER;
    for (let i = PUTTER - 1; i > 0; i--) if (CLUBS[i].carry * power() * 0.98 > d) return i;
    return on === 'tee' ? 0 : on === 'fairway' ? 1 : on === 'rough' ? 2 : 4;
  };
  // Try shots until one ends where it should: one try per frame, so nothing stalls
  const newPlan = (free) => {
    const g = goal(),
      d = Math.hypot(g[0] - spot.x, g[1] - spot.z);
    plan = { free, g, d: putting() ? d + 0.3 : d, p: clamp(d / (putting() ? shot().putt : CLUBS[ci].carry), 0.02, 1), n: 0, a: free ? Math.atan2(g[0] - spot.x, g[1] - spot.z) : dir, done: false, side: 0 };
    if (free) turnTo(plan.a);
  };
  const think = () => {
    if (!plan || plan.done) return;
    const c = shot(),
      want = Math.atan2(plan.g[0] - spot.x, plan.g[1] - spot.z);
    if (plan.found) {
      // line and power are known: look for a tree in the way, and for a gap a little to one side
      const q = sim.play(sim.launch(spot, plan.a, c, plan.p), null, 18);
      if (!q.leaves || !plan.free || plan.side === 9) {
        plan.end = [q.x, q.z];
        plan.done = true;
        return show();
      }
      plan.side++;
      plan.a = plan.line + (plan.side === 9 ? 0 : (plan.side % 2 ? 1 : -1) * Math.ceil(plan.side / 2) * 0.08);
      return turnTo(plan.a);
    }
    const q = open.play(open.launch(spot, plan.a, c, plan.p), null, 18),
      gx = q.x - spot.x,
      gz = q.z - spot.z,
      got = Math.hypot(gx, gz),
      off = wrap(want - Math.atan2(gx, gz));
    plan.n++;
    if (plan.free && got > 0.3) {
      plan.a += clamp(off, -0.25, 0.25) * 0.85;
      turnTo(plan.a);
    }
    const next = clamp(plan.p * clamp(plan.d / Math.max(got, 0.2), 0.4, 2.2) ** 0.9, 0.015, 1);
    plan.found = plan.n > 9 || (Math.abs(next - plan.p) < 0.006 && (!plan.free || Math.abs(off) < 0.004));
    plan.p = next;
    plan.line = plan.a;
  };
  // Line of the putt, or a ring where the ball should come down to rest
  const show = () => {
    line.clear();
    const c = shot(),
      q = sim.launch(spot, dir, c, plan.p);
    if (putting()) {
      let next = 0;
      for (let i = 0; i < 1800 && !q.stop; i++) {
        if (i >= next) {
          line.add(q.x, q.y + 0.01, q.z);
          next = i + Math.max(6, 0.22 / Math.max(0.05, Math.hypot(q.vx, q.vz) * sim.STEP));
        }
        sim.step(q, H().pin);
      }
      line.m.visible = true;
      ring.visible = toBall.visible = false;
    } else {
      line.m.visible = false;
      ring.position.set(plan.end[0], ground.sample(...plan.end) + 0.15, plan.end[1]);
      ring.scale.setScalar(clamp(Math.hypot(plan.end[0] - spot.x, plan.end[1] - spot.z) * 0.02, 0.5, 4));
      ring.visible = true;
      toBall.position.set(plan.end[0], ring.position.y, plan.end[1]);
      toBall.visible = true;
    }
  };
  const turnTo = (a) => {
    dir = a;
    me.yaw = a + Math.PI;
  };
  const fit = () => {
    // stand so that the club rests behind the ball
    const c = CLUBS[ci],
      h = dir - Math.PI / 2,
      s = Math.sin(h),
      o = Math.cos(h),
      z = man.reach(c.len, !!c.putt),
      x = 0.02;
    man.length = c.len;
    man.putt = !!c.putt;
    me.heading = h;
    me.x = spot.x - (o * x + s * z);
    me.z = spot.z - (-s * x + o * z);
    me.y = ground.sample(me.x, me.z);
    me.b = null;
    me.vx = me.vz = 0;
  };
  const setClub = (i, mine) => {
    ci = i;
    own = !!mine;
    newPlan(!mine || putting());
  };
  const other = (d) => setClub((ci + d + CLUBS.length) % CLUBS.length, true);

  const show3 = (on) => {
    for (const k in tools) tools[k].visible = on && k === CLUBS[ci].kind;
  };
  const buttons = () => {
    if (state === 'walk') return ui.quiet(false), ui.buttons([{ text: 'Go to the ball', key: 'G', main: 1, go: toStance }, { text: 'Leave golf', key: 'Esc', go: quit }]);
ui.quiet(state !== 'aim' && state !== 'back');
    ui.buttons([
      { text: putting() ? 'Hold to putt' : 'Hold to swing', key: 'Space', main: 1, down: press, up: letGo },
      { text: CLUBS[ci].name, key: 'C', go: () => other(1) },
      { text: 'Leave', key: 'Esc', go: quit },
    ]);
  };
  const info = () => {
    const h = H(),
      d = far();
    ui.title(`Hole ${h.n}, par ${h.par}`);
    ui.info(`${strokes ? `${strokes} ${strokes === 1 ? 'stroke' : 'strokes'} so far` : 'First stroke'}\n${d < 25 ? `${d.toFixed(d < 3 ? 1 : 0)} m` : `${yards(d)} yards`} to the flag`);
  };
  const address = () => {
    state = 'aim';
    v = t = 0;
    up = 1;
    held = false;
    cam = null;
    b = null;
    from = null;
    man.phase = 'back';
    man.t = 0;
    game.busy = true;
    game.act = man;
    trail.clear();
    trail.m.visible = false;
    toBall.visible = false;
    spot.y = ground.sample(spot.x, spot.z) + 0.0214;
    B.position.set(spot.x, spot.y, spot.z);
    B.visible = true;
    look();
    setClub(autoClub());
    fit();
    ui.busy(true);
    ui.say('');
    info();
  };
  // white ball; orange in snow, bright at night
  const look = () => {
    B.material.color.set(winter() ? '#ff7a1c' : '#ffffff');
    B.material.emissive.set(winter() ? '#ff5a00' : '#ffffff');
    B.material.emissiveIntensity = night() ? 0.9 : winter() ? 0.15 : 0.05;
  };
  // Bring the cart along, a few steps behind the ball
  // or out of the way if it stands right beside it
  const bringCart = (a) => {
    cart ||= player.carts.list.filter((c) => !c.scooter).reduce((p, c) => (Math.hypot(c.x - me.x, c.z - me.z) < Math.hypot(p.x - me.x, p.z - me.z) ? c : p));
    const d = cart ? Math.hypot(cart.x - spot.x, cart.z - spot.z) : 0;
    if (!cart || (d > 7 && d < 18) || (d > 18 && far() < 25)) return;
    for (const [f, s] of [
      [-6, 6],
      [-7, -6],
      [-11, 7],
      [-10, 0],
      [-15, 8],
      [-15, -8],
    ]) {
      const x = spot.x + Math.sin(a) * f + Math.cos(a) * s,
        z = spot.z + Math.cos(a) * f - Math.sin(a) * s,
        on = lie(x, z);
      if (on === 'green' || on === 'sand' || on === 'tee' || !ground.within(x, z, 4) || !player.carts.free(cart, x, z, a)) continue;
      Object.assign(cart, { x, z, y: ground.sample(x, z), heading: a, v: 0, kx: 0, kz: 0, kr: 0, steer: 0 });
      return;
    }
  };
  const toStance = () => {
    if (state === 'moving') return;
    state = 'moving';
    player.jump(() => {
      if (state !== 'moving') return;
      const g = goal(),
        a = Math.atan2(g[0] - spot.x, g[1] - spot.z);
      if (me.cart && !me.cart.scooter) cart = me.cart;
      player.place(spot.x - Math.sin(a), spot.z - Math.cos(a), a + Math.PI);
      bringCart(a);
      address();
    });
  };
  const tee = (i) => {
    hole = i;
    strokes = 0;
    const h = H();
    spot = { x: h.tee[0], y: 0, z: h.tee[1] };
    toPin.position.set(h.pin[0], ground.sample(...h.pin) + 2.7, h.pin[1]);
    toPin.visible = true;
    state = 'walk';
    toStance();
  };
  const press = () => {
    if (state !== 'aim') return;
    state = 'back';
    held = true;
    v = 0;
    up = 1;
  };
  const letGo = () => {
    if (state !== 'back') return;
    held = false;
    if (v < 0.03) {
      state = 'aim';
      v = 0;
      man.t = 0;
      return;
    }
    hit = v;
    state = 'down';
    man.phase = 'down';
    man.power = clamp(hit, 0.25, 1);
    man.t = t = 0;
    ring.visible = toBall.visible = false;
    if (!putting()) sound.play('golf-swish', { power: hit });
    buttons();
  };
  const strike = () => {
    const c = shot(),
      over = Math.max(0, hit - FULL) / (1 - FULL),
      wild = putting() ? 0 : (Math.random() - 0.5) * 0.035 + (over ? (Math.random() < 0.5 ? -1 : 1) * over * 0.1 : 0);
    strokes++;
    from = { ...spot };
    b = sim.launch(spot, dir + wild, c, Math.min(1, hit / (putting() ? 1 : FULL)));
    rest = 0;
    state = 'fly';
    t = 0;
    trail.clear();
    trail.m.visible = !putting();
    sound.play(putting() ? 'golf-putt' : c.kind === 'wood' ? 'golf-drive' : lie(spot.x, spot.z) === 'sand' ? 'golf-sand' : 'golf-iron', { power: hit });
    info();
  };
  const heard = (what, p) => sound.play(what === 'tree' ? 'golf-tree' : what === 'sand' ? 'golf-sand' : what === 'green' ? 'golf-green' : 'golf-grass', { at: [b.x, b.y, b.z], power: p });
  const out = (x, z) => {
    let c = false;
    const p = GOLF.bounds;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
    return !c;
  };
  const settled = () => {
    state = 'rest';
    t = 0;
    line.m.visible = false;
    if (b.in) {
      sound.play('golf-cup');
      const d = strokes - H().par;
      ui.say(strokes === 1 ? 'Hole in one!' : { [-2]: 'In the hole! Eagle, two under par', [-1]: 'In the hole! Birdie, one under par', 0: 'In the hole! Par', 1: 'In the hole! Bogey, one over par' }[d] || `In the hole after ${strokes} strokes`, 0);
      if (d <= 0) sound.play('win', { wait: 0.4 });
      B.visible = false;
      return;
    }
    if (out(b.x, b.z)) {
      strokes++;
      ui.say('Off the course. One extra stroke, play again from the same place.', 0);
      b = { ...from, out: true };
      return;
    }
    const d = Math.hypot(b.x - from.x, b.z - from.z);
    spot = { x: b.x, y: b.y, z: b.z };
    if (putting()) ui.say(far() < 0.6 ? 'So close' : `${far().toFixed(1)} m left`, 0);
    else ui.say(`${yards(d)} yards, ${ON[lie(b.x, b.z)]}`, 0);
    info();
  };
  const next = () => {
    if (b.in || strokes >= MOST) {
      score[hole] = strokes;
      return card(b.in);
    }
    if (b.out) spot = { x: from.x, y: from.y, z: from.z };
    if (b.out || Math.hypot(spot.x - me.x, spot.z - me.z) < 22) return toStance();
    // walk or drive there yourself, or be taken there
    state = 'walk';
    game.busy = false;
    game.act = null;
    show3(false);
    trail.m.visible = false;
    toBall.position.set(spot.x, spot.y + 0.35, spot.z);
    toBall.visible = true;
    me.yaw = Math.atan2(me.x - spot.x, me.z - spot.z);
    me.pitch = 0;
    ui.busy(false);
    ui.say('');
    ui.tip(coarse ? 'Tap Go to the ball. Or walk there, or take the cart.' : 'Press G to go to the ball. Or walk there, or take the cart.');
    game.tipped = 0;
    buttons();
    info();
  };
  const card = (made) => {
    state = 'card';
    game.act = null;
    show3(false);
    line.m.visible = ring.visible = trail.m.visible = false;
    ui.buttons([]);
    const done = GOLF.holes.map((h, i) => [`Hole ${h.n}`, `${h.par}`, score[i] ? `${score[i]}` : '']),
      par = GOLF.holes.reduce((s, h, i) => s + (score[i] ? h.par : 0), 0),
      sum = score.reduce((s, q) => s + (q || 0), 0),
      d = sum - par,
      words = d === 0 ? 'level with par' : `${Math.abs(d)} ${d > 0 ? 'over' : 'under'} par`,
      last = hole === GOLF.holes.length - 1;
    game.result = { hole: H().n, strokes, made, sum, par };
    ui.ask(
      last ? `Round finished, ${words}` : `Hole ${H().n}: ${strokes} strokes`,
      made ? `You are ${words}.` : `Ten strokes is the limit, so this hole ends here. You are ${words}.`,
      [
        last ? { text: 'Play again', main: 1, go: () => ((score = []), tee(0)) } : { text: `Go to hole ${GOLF.holes[hole + 1].n}`, main: 1, go: () => tee(hole + 1) },
        ...(last ? [] : [{ text: 'Play this hole again', go: () => ((score[hole] = 0), tee(hole)) }]),
        { text: 'Leave golf', go: quit },
      ],
      [['', 'Par', 'You'], ...done, ['Total', `${par}`, `${sum}`]],
    );
  };

  const game = {
    busy: true,
    act: null,
    get state() {
      return state;
    },
    // for tests
    get now() {
      return { state, hole, strokes, far: far(), club: CLUBS[ci].name, mark: plan?.p, ready: !!plan?.done, v, spot: { ...spot }, lie: lie(spot.x, spot.z), dir };
    },
    start(i = 0) {
      score = [];
      cart = null;
      tee(i);
    },
    // offered when you reach your ball on foot
    offer: () => (state === 'walk' && !me.cart && Math.hypot(spot.x - me.x, spot.z - me.z) < 4 ? { text: 'Play your next stroke', go: toStance } : null),
    key(code, repeat) {
      if (state === 'walk') {
        if (code === 'KeyG' && !repeat) toStance();
        return code === 'KeyG';
      }
      if (code === 'Space') {
        if (!repeat) press();
        return true;
      }
      if ((code === 'KeyC' || code === 'ArrowDown') && !repeat && state === 'aim') other(1);
      if (code === 'ArrowUp' && !repeat && state === 'aim') other(-1);
      return !/^Arrow(Left|Right)|^Key[ADHM]$|^Shift/.test(code);
    },
    keyUp(code) {
      if (code === 'Space') letGo();
    },
    step(dt, input) {
      if (state === 'walk') {
        if ((game.tipped += dt) > 9) ui.tip('');
        const d = Math.hypot(spot.x - me.x, spot.z - me.z);
        toBall.visible = d > 2;
        ui.info(`${strokes} ${strokes === 1 ? 'stroke' : 'strokes'} so far\nYour ball is ${yards(d)} yards away`);
        return false;
      }
      if (state === 'moving' || state === 'card') {
        me.vx = me.vz = 0;
        return !me.cart;
      }
      t += dt;
      if (state === 'aim') {
        // drag or arrow keys turn the aim; close to the hole it turns more slowly
        const drag = wrap(me.yaw - Math.PI - dir) * (putting() ? 0.12 : 0.3),
          turn = drag - (Math.abs(input.side) > 0.15 ? input.side : 0) * dt * (putting() ? 0.1 : 0.32);
        me.pitch = -0.05;
        turnTo(wrap(dir + turn));
        if (Math.abs(turn) > 1e-5) {
          game.turned = 0.12;
          line.m.visible = false;
          if (!putting()) ring.visible = toBall.visible = false;
        } else if (game.turned > 0 && (game.turned -= dt) <= 0) newPlan(false);
        think();
        fit();
      } else if (state === 'back') {
        v += up * dt * (putting() ? 0.5 : 0.62);
        if (v >= 1) {
          v = 1;
          up = -1;
        } else if (v <= 0) {
          v = 0;
          up = 1;
        }
        man.t = v;
      } else if (state === 'down') {
        man.t = Math.min(1, t / (putting() ? 0.3 : 0.25));
        if (man.t >= 1) {
          strike();
          man.phase = 'through';
          man.t = 0;
        }
      } else {
        man.t = Math.min(1, man.t + dt / (putting() ? 0.45 : 0.85));
        if (state === 'fly') {
          rest += dt * (putting() || t < 0.6 || b.roll ? 1 : 1.25); // the middle of a long flight runs a little faster
          while (rest > 0 && !b.stop) {
            sim.step(b, H().pin, heard);
            rest -= sim.STEP;
          }
          B.position.set(b.x, b.y, b.z);
          const n = trail.n * 3,
            p = trail.m.geometry.attributes.position.array;
          if (trail.m.visible && (!trail.n || Math.hypot(p[n - 3] - b.x, p[n - 2] - b.y, p[n - 1] - b.z) > 0.7)) trail.add(b.x, b.y, b.z);
          if (b.stop || t > 25 || !ground.within(b.x, b.z, 1)) settled();
        } else if (state === 'rest' && t > (b.in ? 2.6 : 1.9)) return next(), true;
      }
      if (state === 'aim' || state === 'back') {
        const mark = plan ? plan.p * (putting() ? 1 : FULL) : null;
        ui.meter({ label: v > 0.03 ? 'Let go to hit' : 'Power', v, mark, over: putting() ? 0 : 1 - FULL });
        ui.light(state === 'back' && Math.abs(v - mark) < 0.035);
        ui.tip(
          state === 'back'
            ? 'Let go when the red bar reaches the gold line.'
            : `${coarse ? 'Hold the button' : 'Hold the space bar'} to swing back. ${coarse ? 'Slide a finger sideways' : 'Left and right arrows'} to aim.${putting() ? '' : ' The white mark shows where the ball should stop.'}`,
        );
        buttons();
      } else {
        ui.meter(null);
        ui.tip('');
      }
      const T = tools[CLUBS[ci].kind];
      if (!T.visible) show3(true);
      // things that should keep their size on the screen
      toPin.visible = far() > 6;
      return true;
    },
    look: () => (state === 'fly' || state === 'rest' ? Math.atan2(b.x - me.x, b.z - me.z) : me.heading),
    camera(dt, c) {
      if (state === 'walk' || state === 'moving' || me.cart) return false;
      if (state === 'card' && !cam) return false;
      const tall = c.aspect < 1,
        near = putting(),
        s = Math.sin(dir),
        o = Math.cos(dir);
      let x, y, z, a, p;
      if ((state === 'fly' || state === 'rest' || state === 'card') && !near && (t > 0.45 || state !== 'fly')) {
        // follow the ball from behind and above
        const d = Math.hypot(b.x - from.x, b.z - from.z),
          back = clamp(d * 0.35, 5, state === 'fly' ? 15 : 8);
        x = b.x - s * back;
        z = b.z - o * back;
        y = Math.max(ground.sample(b.x, b.z) + 2.6, b.y + 1.2);
        y = Math.max(y, ground.sample(x, z) + 2.2);
        a = Math.atan2(b.x - x, b.z - z);
        p = Math.atan2(b.y - y, back);
      } else {
        // behind the ball, looking along the line, with the golfer on the left
        const back = near ? 2.9 : tall ? 5 : 4.3,
          right = near ? 0.35 : 0.3;
        x = spot.x - s * back - o * right;
        z = spot.z - o * back + s * right;
        y = Math.max(ground.sample(x, z), ground.sample(spot.x, spot.z)) + (near ? 1.75 : 1.95);
        a = dir;
        const g = plan?.g || H().pin;
        p = near ? clamp(Math.atan2(ground.sample(...g) - y, Math.hypot(g[0] - x, g[1] - z)) * 0.6 - 0.16, -0.5, -0.12) : -0.13;
      }
      if (!cam) cam = { x, y, z, a, p };
      const k = 1 - Math.exp(-dt * (state === 'fly' ? (calm ? 9 : 4.5) : 7));
      cam.x += (x - cam.x) * k;
      cam.y += (y - cam.y) * k;
      cam.z += (z - cam.z) * k;
      if (state === 'fly' && !near) {
        // always look at the ball itself
        a = Math.atan2(b.x - cam.x, b.z - cam.z);
        p = Math.atan2(b.y - cam.y, Math.hypot(b.x - cam.x, b.z - cam.z)) * (t < 0.45 ? 0.4 : 0.85);
      }
      cam.a += wrap(a - cam.a) * (state === 'aim' || state === 'back' ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 8));
      cam.p += (p - cam.p) * (1 - Math.exp(-dt * 7));
      // a golf ball is tiny: draw it larger when it is far from you
      B.scale.setScalar(clamp(Math.hypot(B.position.x - cam.x, B.position.y - cam.y, B.position.z - cam.z) * 0.3, 1.2, 9));
      c.position.set(cam.x, Math.max(cam.y, ground.sample(cam.x, cam.z) + 0.5), cam.z);
      c.rotation.set(cam.p, cam.a + Math.PI, 0);
      return true;
    },
    end() {
      state = 'off';
      show3(false);
      B.visible = ring.visible = toPin.visible = toBall.visible = line.m.visible = trail.m.visible = false;
      game.act = null;
      game.busy = true;
    },
  };
  return game;
}
