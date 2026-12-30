// You: moving around, looking around, getting in and out of carts, and choosing how you look.
import { IDLE } from './clubs/kit.js';
import { sound, around } from './sound.js';
import { createAvatar } from './avatar.js';
import { createCamera } from './camera.js';
import { createCarts, createMotor } from './cart.js';
import { pose as poses, open, lean } from './clubs/kit.js';
import { LOOKS, readLook, saveLook } from './person.js';

const $ = (i) => document.getElementById(i),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)),
  store = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch {}
    return null;
  };

// Metres per second: [the first steps, once you are under way, running]
const PACE = { out: [1.75, 4.9, 8.4], in: [1.6, 2.3, 4.8] };

// Where carts wait: x, z, heading (0 faces south)
const CARTS = [
  [-190.2, 90, Math.PI], // beside the brick walk where you start
  [-206, 30, Math.PI / 2], // Kauke, south side
  [-184, -13, -Math.PI / 2], // Kauke, grove side
  [6, 8, Math.PI], // Lowry
  [-20, 104, 0], // Holden
  [-64, -188, Math.PI / 2], // residential quad
  [-276, -158, 0], // Kenarden
  [-84, -334, Math.PI / 2], // Bornhuetter
  [20, 226, -Math.PI / 2], // Luce
  [394.5, -201, 0], // first tee of the golf course
  [818, -13, 0], // third tee
];

// Where scooters wait
const SCOOTERS = [
  [-197.4, 91, Math.PI], // the brick walk where you start
  [-201.2, 24.6, Math.PI / 2], // Kauke arch
  [-80, -330.2, Math.PI / 2], // Bornhuetter
  [3.3, 13.3, 2.5], // Lowry
  [-60, 104.6, Math.PI / 2], // libraries
  [104.4, -56, Math.PI], // gym
  [-68, -184, Math.PI / 2], // residential quad
  [-277.7, -154, 0], // Kenarden
];

// Where bikes wait
const BIKES = [
  [-187.8, 92, Math.PI], // the brick walk where you start
  [-186, 21, -Math.PI / 2], // Kauke
  [-300, 101, Math.PI / 2], // Taylor
  [0, 16, 2.5], // Lowry
  [-55, 101, Math.PI / 2], // libraries
  [-72, -190, Math.PI / 2], // residential quad
  [-88, -327, Math.PI / 2], // Bornhuetter
  [-24, 108, 0], // Holden
];

export function createPlayer({ scene, cam, ground, collide, coarse, calm, interiors, isNight, onTeleport, surface, air }) {
  const V = $('view'),
    // heading: the way the body faces (0 = +z); yaw: the way you look (0 = -z)
    me = { x: -195.4, z: 96, y: 0, yaw: 0, pitch: 0.06, vx: 0, vz: 0, b: null, bob: 0, heading: 0, cart: null, air: 0, vy: 0, up: false, on: false, from: 0 }, // air: height above the ground while jumping
    look = readLook(),
    avatar = createAvatar(look, !coarse),
    follow = createCamera(cam, collide, ground, calm),
    carts = createCarts({ scene, ground, collide, spots: CARTS, scooters: SCOOTERS, bikes: BIKES, calm }),
    motor = createMotor();
  scene.add(avatar.group);
  let playing = false,
    view = store('campus-view') === 'first' ? 'first' : 'third',
    dressing = false, // the look panel is open
    tour = null, // set by the tour: { on(), end() }
    hail = null, // waving
    game = null, // a sport in progress: { key(code), step(dt, input), act, camera(dt, cam), label }
    people = null, // the students, who are in the way like walls are
    offer = null, // set by the sports: what F would start here, { text, go() } or null
    climb = null; // the same for windows and roof hatches
  const chance = () => offer?.() || (game ? null : climb?.());

  // --- Moving ---
  const move = (dx, dz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < n; i++) {
      const feet = me.y + me.air;
      let [x, z] = collide.pushOut(me.x + dx / n, me.z + dz / n, feet + (me.roof && me.up && me.vy > 0 ? 0.6 : 0));
      const p = me.on || leap ? null : people?.block(x, z);
      if (p) {
        [x, z] = collide.pushOut(p[0], p[1], feet);
        if (people.block(x, z)) continue; // between someone and a wall
      }
      // up on a roof, or on the way down from one, what counts is where your feet are
      if (me.roof) collide.roofs(me.up && me.vy > 0 ? 1.15 : 0.5); // a jump gets you over a parapet
      const s = collide.standing(x, z, me.roof ? feet : me.y);
      if (me.roof && s.b) continue; // the wall of a higher part
      if (me.roof && s.y > -1e8 && !s.b && ground.within(x, z)) {
        me.x = x;
        me.z = z;
        me.b = null;
        me.on = false;
        if (!me.up && s.y < feet - 0.45) {
          // over the edge
          me.up = true;
          me.vy = 0;
          me.from = feet;
        }
        me.y = s.y;
        me.air = me.up ? feet - s.y : 0;
        continue;
      }
      if (s.y < -1e8 || (s.y < me.y - 1.4 && s.b && !me.on && !me.up)) continue;
      if (!ground.within(x, z)) continue;
      // furniture and railings you stand on or come down on
      const top = me.on || me.up ? collide.ledge(x, z, s.y + 0.12, feet + (me.up && me.vy > 0 ? 0 : me.up ? 0.2 : 0.05)) : null;
      if (top != null || me.on || me.up) {
        me.x = x;
        me.z = z;
        me.b = s.b;
        const y = top ?? s.y;
        me.on = top != null;
        if (!me.up && y < me.y - 0.3) {
          // over the edge
          me.up = true;
          me.vy = 0;
          me.from = feet;
        }
        me.y = y;
        me.air = me.up ? feet - y : 0;
        continue;
      }
      me.x = x;
      me.z = z;
      me.b = s.b;
      me.y = s.y > me.y ? s.y : Math.max(s.y, me.y - 0.16);
    }
  };
  const place = (x, z, yaw, y, pitch = 0.02) => {
    if (me.cart) leave();
    ground0();
    me.x = x;
    me.z = z;
    me.yaw = yaw;
    me.heading = yaw + Math.PI;
    me.pitch = pitch;
    me.vx = me.vz = 0;
    roofs(false);
    const s = collide.standing(x, z, y ?? 1e4);
    me.y = s.y;
    me.b = s.b;
    me.on = false;
    avatar.still();
    follow.cut();
    onTeleport(x, z);
  };

  // --- Jumping: about 55 cm high, a little over half a second ---
  // Under a low ceiling you crouch on what you stand on, arms out
  let low = 0;
  const crouch = poses(
    (rig, t) => {
      lean(rig, 0.55 * low, 0, 0.04 * Math.sin(t * 2.6));
      for (const s of [1, -1]) open(rig, s > 0 ? 'L' : 'R', [s * (0.25 + 0.27 * low), 1.0 - 0.1 * low + 0.04 * Math.sin(t * 2.6) * s, 0.12 + 0.2 * low], [0, -1, 0.2], [0.8, -0.6, -0.5], [s * 0.3, 0, 0], 0.1);
    },
    {
      hips(rig) {
        rig.B.hips.position.y -= 0.36 * low;
        rig.B.hips.position.z -= 0.16 * low;
      },
    },
  );
  let leap = null; // on the way up to something: { x, z, y }
  // Something to jump onto right ahead: a table, a railing, a bench
  const ahead1 = () => {
    const v = Math.hypot(me.vx, me.vz),
      dx = v > 0.4 ? me.vx / v : -Math.sin(me.yaw),
      dz = v > 0.4 ? me.vz / v : -Math.cos(me.yaw);
    for (let d = 0.2; d < 1.15; d += 0.08) {
      const x = me.x + dx * d,
        z = me.z + dz * d,
        y = collide.ledge(x, z, me.y + 0.3, me.y + 1.45);
      if (y == null) continue;
      // a little further on, when there is room for both feet
      const far = collide.ledge(x + dx * 0.2, z + dz * 0.2, y - 0.02, y + 0.02) != null ? 0.2 : 0.04,
        X = x + dx * far,
        Z = z + dz * far,
        q = collide.pushOut(X, Z, y);
      if (Math.hypot(q[0] - X, q[1] - Z) > 0.05 || collide.sweep(me.x, y + 0.9, me.z, X, y + 0.9, Z, 0.1) < 1) return null;
      const room = me.b ? collide.headroom(X, Z, y)[1] - y : 9;
      return room < 1.38 ? null : { x: X, z: Z, y, low: room < 1.9 };
    }
    return null;
  };
  let wish = 0; // seconds for which a press just before landing still counts
  const ground0 = () => {
    me.air = me.vy = wish = 0;
    me.up = me.on = false;
    leap = null;
  };
  const hop = () => {
    if (!playing || busy() || me.cart || game?.busy || tour?.on()) return;
    wish = 0.13;
  };
  const fly = (dt, from) => {
    if (!me.up) {
      if (wish <= 0) return;
      wish = 0;
      me.up = true;
      leap = ahead1();
      me.vy = leap ? Math.sqrt(24 * (leap.y - me.y + 0.14)) : 3.65;
      from = me.from = me.y;
      sound.play('step-' + surface(me.x, me.z, me), { at: [me.x, me.y, me.z], power: 0.3, gain: 0.7 });
    }
    wish -= dt;
    me.air += me.vy * dt - 6 * dt * dt;
    me.vy -= 12 * dt;
    if (me.b && me.vy > 0) {
      const over = me.y + me.air + (leap?.low ? 1.38 : 1.84) - collide.headroom(me.x, me.z, me.y + me.air)[1];
      if (over > 0) {
        me.air = Math.max(0, me.air - over);
        me.vy = 0;
      }
    }
    if (me.air > 0) return;
    const drop = me.from - me.y;
    if (drop > 2.2 && !leap) {
      // a long way down: you land in a crouch and need a moment
      me.vx *= 0.25;
      me.vz *= 0.25;
      still = Math.min(1.1, 0.25 + drop * 0.06);
      hard = still + 0.15;
      sound.play('crash', { at: [me.x, me.y, me.z], power: clamp(drop / 14, 0.15, 0.7), gain: 0.5 });
    }
    sound.play('step-' + surface(me.x, me.z, me), { at: [me.x, me.y, me.z], power: clamp(-me.vy / 5, 0.3, 1), gain: 0.95 });
    me.air = me.vy = 0;
    me.up = false;
    if (me.roof) landed();
    if (leap && me.on) (me.vx = me.vz = 0), (still = 0.22); // find your balance
    leap = null;
    down[0] = down[1] = true;
  };

  let hard = 0; // seconds in a crouch after a long fall
  const roofs = (v) => collide.roofs((me.roof = v) ? 0.5 : 0);
  // Back on ordinary ground, such as front steps
  const landed = () => {
    const over = collide.roof(me.x, me.z, me.y) != null; // still one under you
    collide.roofs(0);
    const s = collide.standing(me.x, me.z, me.y);
    roofs(over && (!!s.b || Math.abs(s.y - me.y) > 0.3));
    if (!me.roof) me.b = s.b;
  };
  // Out of a window or a hatch, or back in: to this spot, with this push. b: the building you come into
  const out = (x, y, z, vx, vz, vy, b) => {
    ground0();
    roofs(!b);
    if (!b) [x, z] = collide.pushOut(x, z, y);
    else [x, z] = collide.pushOut(x, z, y);
    const s = collide.standing(x, z, y);
    Object.assign(me, { x, z, b: s.b, y: s.y, vx, vz });
    me.air = Math.max(0, y - s.y);
    if (!b && me.air > 0.02) {
      me.up = true;
      me.vy = vy;
      me.from = y;
    } else me.air = 0;
    avatar.still();
    follow.cut();
    refresh();
  };
  // A free spot a few steps inside a room, so that the camera has space behind you
  const inRoom = (r) => {
    for (const v of [2.2, 1.7, 1.3])
      for (const u of [0, 0.3, -0.3, 0.7, -0.7]) {
        const x = r.c[0] + r.dv[0] * v + r.du[0] * u,
          z = r.c[1] + r.dv[1] * v + r.du[1] * u,
          q = collide.pushOut(x, z, r.y);
        if (v < r.D - 0.6 && Math.hypot(q[0] - x, q[1] - z) < 0.01 && collide.sweep(r.c[0] + r.dv[0] * 1.05, r.y + 1.2, r.c[1] + r.dv[1] * 1.05, x, r.y + 1.2, z, 0.1) === 1) return [x, z];
      }
    return collide.pushOut(r.c[0] + r.dv[0] * 1.05, r.c[1] + r.dv[1] * 1.05, r.y);
  };

  // --- Carts ---
  const leave = () => {
    const c = me.cart;
    if (!c) return null;
    me.cart = null;
    c.off = false;
    c.lean = 0;
    c.slow = false;
    scene.add(avatar.group);
    avatar.still();
    motor.stop();
    sound.play('seat');
    avatar.bones.neck.scale.setScalar(1);
    $('hint').classList.remove('on');
    return c;
  };
  const getIn = (c = carts.nearest(me.x, me.z, 1.5, me.y)) => {
    if (!c || me.cart) return false;
    boarded = [me.x, me.z, me.y];
    ground0();
    me.cart = c;
    c.off = true; // no longer an obstacle to its own driver
    me.vx = me.vz = 0;
    lookOff = wrap(me.yaw - c.heading - Math.PI);
    idleLook = 1;
    c.body.add(avatar.group);
    avatar.group.position.set(0, 0, 0);
    avatar.group.rotation.set(0, 0, 0);
    sound.play('seat');
    if (c.scooter) {
      c.down = 1;
      hint(coarse ? 'Push the left thumb up to go, pull it down to brake. Left and right steer.' : 'Up arrow goes, down arrow or Space brakes, left and right steer. B rings the bell. Press F to get off.', 7000);
    } else if (coarse) hint('Push the left thumb up to go, pull it down to brake and back up. Left and right steer.', 7000);
    else hint('Up arrow goes, down arrow brakes and backs up, left and right steer. Press F to get out.', 7000);
    refresh();
    return true;
  };
  const getOut = () => {
    if (!me.cart) return false;
    if (Math.abs(me.cart.v) > 0.6) {
      stopping = true; // brake first, then get out
      return false;
    }
    stopping = false;
    const c = me.cart,
      at = carts.exit(c) || boarded; // boxed in on all sides: back to where you got in
    leave();
    me.x = at[0];
    me.z = at[1];
    const s = collide.standing(me.x, me.z, (at === boarded ? boarded[2] : c.floor) + 0.3);
    me.y = s.y;
    me.b = s.b;
    me.heading = c.heading;
    me.yaw = c.heading + Math.PI + lookOff;
    refresh();
    return true;
  };
  let stopping = false,
    boarded = null;
  const repair = () => {
    if (!me.cart || me.cart.health >= 1) return;
    carts.fix(me.cart);
    me.cart.told = false;
    sound.play('fix');
    hint('Good as new.', 2500);
    refresh();
  };
  // Hello! People near you wave back
  const wave = () => {
    if (!playing || busy() || game?.busy || me.cart || hail) return;
    hail = IDLE.wave();
    hail.left = 1.9;
    sound.play('hello', { power: look.body === 'fem' ? 1 : 0.3, gain: 0.8 });
    const n = people?.greet?.(IDLE.wave) || 0;
    waved = n;
    if (!n) hint('Nobody is close enough to see you wave.', 1800);
  };
  let waved = 0;
  const act = () => {
    if (game?.busy) return;
    const o = !me.cart && chance();
    return o ? o.go() : me.cart ? getOut() : getIn();
  };

  // --- Input ---
  const keys = {},
    MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']);
  let drag = null,
    stick = null,
    lookOff = 0, // looking aside while driving
    idleLook = 1,
    turnV = 0,
    going = 0,
    jam = 0,
    spinV = 0; // dragging the person round in the look panel
  const lookBy = (dx, dy, k) => {
    if (dressing || !playing) {
      spinV -= dx * 0.009;
      return;
    }
    if (me.cart) {
      lookOff = wrap(lookOff - dx * k);
      idleLook = 0;
    } else me.yaw -= dx * k;
    me.pitch = clamp(me.pitch - dy * k, -1.45, 1.45);
  };
  const busy = () => !$('map').hidden || dressing || !$('help').hidden || !$('clubs').hidden;
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (dressing) return dress(false);
      if (!$('help').hidden) return showHelp(false);
    }
    if (!playing || busy() || /SELECT|INPUT/.test(e.target.tagName)) return;
    if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (game?.key?.(e.code, e.repeat)) return e.preventDefault();
    if (MOVE.has(e.code)) {
      keys[e.code] = 1;
      e.preventDefault();
      if (tour?.on() && !/Shift|Space/.test(e.code)) tour.end();
    }
    if (e.repeat) return;
    if (e.code === 'Space') hop();
    if (e.code === 'KeyE' || e.code === 'KeyF') act();
    if (e.code === 'KeyG') wave();
    if (e.code === 'KeyR') repair();
    if (e.code === 'KeyV' || e.code === 'KeyC') setView(view === 'first' ? 'third' : 'first');
    if (e.code === 'KeyN') setMute(!sound.muted);
    if (e.code === 'KeyB' && me.cart) sound.play(me.cart.scooter ? 'bell' : 'horn');
    if (e.code === 'KeyH') showHelp(true);
  });
  addEventListener('keyup', (e) => {
    keys[e.code] = 0;
    game?.keyUp?.(e.code);
  });
  const release = () => {
    for (const k in keys) keys[k] = 0;
  };
  addEventListener('blur', release);
  const knob = $('stick').firstElementChild,
    letGo = () => {
      stick = null;
      knob.style.transform = '';
      $('stick').style.cssText = '';
    };
  V.addEventListener('pointerdown', (e) => {
    V.focus({ preventScroll: true });
    if (e.pointerType === 'touch' && playing && !dressing && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.3 && !stick) {
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      // the pad comes to the thumb
      $('stick').style.cssText = `left:${clamp(e.clientX - 62, 4, innerWidth)}px;bottom:${Math.max(4, innerHeight - e.clientY - 62)}px`;
    } else if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', far: 0 };
    try {
      V.setPointerCapture(e.pointerId);
    } catch {}
  });
  V.addEventListener('pointermove', (e) => {
    if (document.pointerLockElement === V) return lookBy(e.movementX, e.movementY, 0.0022);
    if (stick?.id === e.pointerId) {
      const dx = e.clientX - stick.x,
        dy = e.clientY - stick.y,
        l = Math.max(48, Math.hypot(dx, dy));
      stick.dx = dx / l;
      stick.dy = dy / l;
      knob.style.transform = `translate(${stick.dx * 36}px,${stick.dy * 36}px)`;
      if (tour?.on() && Math.hypot(dx, dy) > 12) tour.end();
    } else if (drag?.id === e.pointerId) {
      lookBy(e.clientX - drag.x, e.clientY - drag.y, drag.touch ? 0.0052 : 0.0038);
      drag.far += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  const noLock = () => hint('Hold the mouse button and drag to look around.');
  const up = (e) => {
    if (stick?.id === e.pointerId) letGo();
    if (drag?.id === e.pointerId) {
      if (e.type === 'pointerup' && drag.far < 5 && !drag.touch && playing && !busy() && !tour?.on() && document.pointerLockElement !== V)
        try {
          V.requestPointerLock?.()?.catch?.(noLock);
        } catch {
          noLock();
        }
      drag = null;
    }
  };
  V.addEventListener('pointerup', up);
  V.addEventListener('pointercancel', up);
  V.addEventListener(
    'wheel',
    (e) => {
      if (!playing || busy()) return;
      e.preventDefault();
      follow.zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.0025));
    },
    { passive: false },
  );
  V.addEventListener('contextmenu', (e) => e.preventDefault());

  // --- Messages and buttons ---
  let hintT;
  const hint = (t, ms = 5000) => {
    $('hint').textContent = t;
    $('hint').classList.add('on');
    clearTimeout(hintT);
    hintT = setTimeout(() => $('hint').classList.remove('on'), ms);
  };
  const jump = async (f) => {
    $('fade').classList.add('on');
    await new Promise((r) => setTimeout(r, 300));
    f();
    await new Promise((r) => setTimeout(r, 120));
    $('fade').classList.remove('on');
  };
  const setView = (v) => {
    view = v;
    store('campus-view', v);
    refresh();
  };
  const setMute = (m) => {
    sound.mute(m);
    refresh();
  };
  let shown = '';
  const refresh = () => {
    $('viewBtn').textContent = view === 'first' ? 'See myself' : 'Through my eyes';
    $('soundBtn').textContent = sound.muted ? 'Sound on' : 'Sound off';
    let t = '';
    if (playing && !tour?.on() && !busy() && !game?.busy) {
      const o = !me.cart && chance();
      if (o) t = o.text;
      else if (me.cart) t = coarse || Math.abs(me.cart.v) < 2.5 ? (me.cart.scooter ? 'Get off' : 'Get out') : '';
      else if (!me.b) {
        const c = carts.nearest(me.x, me.z, 1.5, me.y);
        if (c) t = c.bike ? 'Ride the bike' : c.scooter ? 'Ride the scooter' : 'Get in the cart';
      }
    }
    $('waveBtn').hidden = $('jumpBtn').hidden = !playing || !!me.cart || !!game?.busy || !!tour?.on() || busy();
    const hurt = !!me.cart && me.cart.health < 0.995 && !tour?.on() && !busy();
    $('wear').hidden = !hurt;
    if (hurt) {
      const h = Math.ceil(me.cart.health * 100);
      $('wearText').textContent = `Cart condition ${h}%`;
      $('wearBar').style.width = `${h}%`;
    }
    if (t === shown) return;
    shown = t;
    $('act').hidden = !t;
    if (t) $('actText').textContent = t;
  };
  $('fixBtn').onclick = () => {
    repair();
    V.focus({ preventScroll: true });
  };
  $('jumpBtn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    hop();
  });
  $('waveBtn').onclick = () => {
    wave();
    V.focus({ preventScroll: true });
  };
  $('act').onclick = () => {
    act();
    V.focus({ preventScroll: true });
  };
  $('viewBtn').onclick = () => {
    setView(view === 'first' ? 'third' : 'first');
    V.focus({ preventScroll: true });
  };
  // Opening the audio device can take a few hundred ms, so do it during the fade after the first click, not when getting into a cart
  document.addEventListener('click', (e) => e.target.closest?.('button') && sound.play('click'));
  for (const id of ['go', 'tourBtn']) $(id).addEventListener('click', () => setTimeout(sound.start, 320), { once: true });
  $('soundBtn').onclick = () => {
    setMute(!sound.muted);
    V.focus({ preventScroll: true });
  };
  $('moreBtn').onclick = () => {
    const open = $('tools').classList.toggle('open');
    $('moreBtn').setAttribute('aria-expanded', open);
    $('moreBtn').textContent = open ? 'Fewer options' : 'More options';
  };
  const showHelp = (on) => {
    $('help').hidden = !on;
    release();
    if (on) {
      document.exitPointerLock?.();
      $('helpX').focus();
    } else V.focus({ preventScroll: true });
    refresh();
  };
  $('helpBtn').onclick = () => showHelp(true);
  $('helpX').onclick = () => showHelp(false);

  // --- Choosing how you look ---
  const styleRow = (k) => {
    const f = document.createElement('fieldset'),
      l = document.createElement('legend'),
      box = document.createElement('div'),
      swatch = LOOKS[k].set[Object.keys(LOOKS[k].set)[0]][0] === '#';
    l.textContent = LOOKS[k].label;
    box.className = 'row';
    for (const [id, v] of Object.entries(LOOKS[k].set)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = id;
      if (swatch) {
        b.className = 'swatch';
        b.style.setProperty('--c', v);
        b.setAttribute('aria-label', id[0].toUpperCase() + id.slice(1));
        b.title = id[0].toUpperCase() + id.slice(1);
      } else b.textContent = v;
      b.setAttribute('aria-pressed', look[k] === id);
      b.onclick = () => {
        look[k] = id;
        for (const q of box.children) q.setAttribute('aria-pressed', q.dataset.id === id);
        avatar.setLook({ ...look });
        saveLook(look);
      };
      box.append(b);
    }
    f.append(l, box);
    return f;
  };
  $('lookRows').append(...Object.keys(LOOKS).map(styleRow));
  let turn = 0.35;
  const dress = (on) => {
    if (on && me.cart && !getOut()) return;
    dressing = on;
    release();
    document.exitPointerLock?.();
    $('look').hidden = !on;
    if (!playing) $('start').hidden = on;
    else $('hud').hidden = on;
    turn = 0.35;
    spinV = 0;
    if (on) $('lookX').focus();
    else {
      follow.cut();
      playing ? V.focus({ preventScroll: true }) : $('go').focus({ preventScroll: true });
    }
    refresh();
  };
  $('lookBtn').onclick = $('lookBtn0').onclick = () => dress(true);
  $('lookX').onclick = () => dress(false);

  const begin = () => {
    const first = !playing;
    playing = true;
    $('start').hidden = true;
    $('hud').hidden = false;
    if (first) follow.cut();
    if (!begin.done) {
      begin.done = 1;
      hint(coarse ? 'Slide your left thumb to walk. Slide your right thumb to look around.' : 'Hold the up arrow to walk. Hold a mouse button and move the mouse to look around.', 9000);
    }
    refresh();
    V.focus({ preventScroll: true });
  };

  // --- Every frame ---
  const step = (dt) => {
    if (!playing || busy() || dt <= 0) return;
    const on = (...k) => (k.some((q) => keys[q]) ? 1 : 0),
      ahead = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - (stick ? stick.dy : 0);
    if (game?.step?.(dt, { ahead, side: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + (stick ? stick.dx : 0) })) return ground0();
    if (me.cart) {
      const c = me.cart,
        left = on('KeyA', 'ArrowLeft') - on('KeyD', 'ArrowRight') - (stick ? stick.dx : 0);
      carts.drive(c, dt, clamp(Math.abs(ahead) < 0.12 ? 0 : ahead * 1.1, -1, 1), clamp(left, -1, 1), !!keys.Space || stopping);
      if (stopping) {
        if (ahead > 0.12) stopping = false; // you drove on instead
        else if (Math.abs(c.v) < 0.5) return void getOut();
      }
      // nose against something: say how to get away
      jam = ahead > 0.3 && c.v < 0.4 && !stopping && c.health > 0 ? jam + dt : 0;
      if (jam > 1.6) {
        jam = -6;
        hint(coarse ? 'Something is in the way. Pull the left thumb down to back up.' : 'Something is in the way. Hold the down arrow to back up.', 4000);
      }
      motor.set(c.v, c.health > 0 ? Math.abs(ahead) : 0, c.scooter, c.bike);
      if (c.health <= 0 && !c.told) {
        c.told = true;
        hint(coarse ? 'The cart broke down. Tap Fix the cart, or get out and find another.' : 'The cart broke down. Press R to fix it, or F to get out and find another.', 8000);
      }
      me.x = c.x;
      me.z = c.z;
      me.y = c.y;
      me.b = c.b;
      me.vx = Math.sin(c.heading) * c.v;
      me.vz = Math.cos(c.heading) * c.v;
      me.heading = c.heading;
      // after a glance aside the view swings back to the road
      idleLook += dt;
      if (idleLook > 1.3 && !drag) {
        lookOff *= Math.exp(-dt * 2.2);
        if (Math.abs(c.v) > 1) me.pitch += (0 - me.pitch) * (1 - Math.exp(-dt * 1.2));
      }
      me.yaw = c.heading + Math.PI + lookOff;
      return;
    }
    const side = on('KeyD') - on('KeyA') + (stick ? stick.dx : 0),
      turnTo = (on('ArrowLeft') - on('ArrowRight')) * 2.35 - (stick && Math.abs(stick.dx) > 0.2 ? stick.dx * 1.35 : 0);
    turnV += (turnTo - turnV) * (1 - Math.exp(-dt * 13));
    me.yaw += turnV * dt;
    const l = Math.hypot(ahead, side),
      full = Math.min(1, l),
      P = me.b && !archway() ? PACE.in : PACE.out,
      run = on('ShiftLeft', 'ShiftRight') || (stick && l > 0.97 && going > 2.2);
    going = l > 0.1 ? going + dt : Math.max(0, going - dt * 4);
    // a walking step or two first, then faster
    const ease = run ? clamp((going - 0.08) / 0.8, 0, 1) : clamp((going - 0.3) / 1.2, 0, 1);
    let sp = (P[0] + (P[run && !stick ? 2 : 1] - P[0]) * ease * ease * (3 - 2 * ease)) * full;
    if (stick && run) sp = P[1] + (P[2] - P[1]) * 0.45;
    // slow down a stride before the stairs, more so on the way down
    const pace = Math.hypot(me.vx, me.vz);
    if (pace > 2.5 && !me.up) {
      const by = 0.35 + pace * 0.13,
        dy = collide.footing(me.x + (me.vx / pace) * by, me.z + (me.vz / pace) * by, me.y) - me.y;
      if (Math.abs(dy) < 1.4) {
        const g = clamp((Math.abs(dy) / by - 0.2) * 4, 0, 1);
        slope += (Math.max(slope, g) - slope) * (1 - Math.exp(-dt * 16));
        downhill += ((dy < 0 ? g : 0) - downhill) * (1 - Math.exp(-dt * 8));
      }
    } else downhill *= Math.exp(-dt * 8);
    // on a hill you keep your pace: only a real climb costs some, and the view follows the ground
    const hill = !me.b && !me.up && !me.on && !me.roof && Math.abs(ground.sample(me.x, me.z) - me.y) < 0.04;
    let g = 0;
    if (hill) {
      const X = -Math.sin(me.yaw) * 2.5,
        Z = -Math.cos(me.yaw) * 2.5;
      g = clamp((ground.sample(me.x + X, me.z + Z) - ground.sample(me.x - X, me.z - Z)) / 5, -0.45, 0.45);
    }
    grade += (g - grade) * (1 - Math.exp(-dt * 3));
    if (hill) sp *= 1 - 0.25 * clamp((Math.abs(grade * ahead) - 0.12) * 4, 0, 1);
    else sp *= (1 - 0.42 * slope) * (1 - 0.3 * downhill);
    const sn = Math.sin(me.yaw),
      cs = Math.cos(me.yaw),
      wx = l > 0.05 ? ((-sn * ahead + cs * side) / l) * sp : 0,
      wz = l > 0.05 ? ((-cs * ahead - sn * side) / l) * sp : 0,
      a = 1 - Math.exp(-dt * (me.up ? 1.6 : l > 0.05 ? 9 : 13)); // in the air you mostly keep going
    me.vx += (wx - me.vx) * a;
    me.vz += (wz - me.vz) * a;
    const v = Math.hypot(me.vx, me.vz),
      ox = me.x,
      oy = me.y,
      oz = me.z;
    if (leap && me.up) {
      // the jump carries you onto it, however you steer
      const over = me.y + me.air - (leap.y - 0.3),
        T = me.vy / 12 + Math.sqrt(Math.max(0.02, (2 * (me.y + me.air + (Math.max(0, me.vy) ** 2) / 24 - leap.y)) / 12));
      const k = over > 0 ? Math.min(6, 1 / Math.max(dt, T)) : 0;
      me.vx = (leap.x - me.x) * k;
      me.vz = (leap.z - me.z) * k;
      move(me.vx * dt, me.vz * dt);
    } else if ((still -= dt) > 0) me.vx = me.vz = 0;
    else if (v > 0.02) move(me.vx * dt, me.vz * dt);
    const got = Math.hypot(me.x - ox, me.z - oz);
    if (got > 0.004) slope += (clamp((Math.abs(me.y - oy) / got - 0.2) * 4, 0, 1) - slope) * (1 - Math.exp(-dt * 8));
    // walking into a wall: the legs slow down with you
    if (v > 0.3 && got < v * dt * 0.7) {
      me.vx += ((me.x - ox) / dt - me.vx) * 0.5;
      me.vz += ((me.z - oz) / dt - me.vz) * 0.5;
    }
    if (!me.up) me.bob += v * dt;
    if (me.roof && !me.up && got > 0.004) landed();
    fly(dt, oy);
    // the body turns to where it is going, or with the view when you turn on the spot
    const want = l > 0.05 && v > 0.2 ? Math.atan2(wx, wz) : view === 'first' || Math.abs(turnV) > 0.4 ? me.yaw + Math.PI : me.heading,
      d = wrap(want - me.heading);
    me.heading += clamp(d * (1 - Math.exp(-dt * 11)), -9 * dt, 9 * dt);
  };
  let still = 0, // seconds to stand after landing on something
    slope = 0,
    grade = 0, // of the hill you walk on, up or down the way you look
    downhill = 0;
  const archway = () => me.b?.spec.arch && Math.abs(me.x - me.b.spec.arch.x) < 2.3 && me.y < me.b.f0 + 1;

  const pose = { floor: (x, z, y) => (me.on ? me.y : collide.footing(x, z, y)) },
    eye = [0, 0, 0];

  // A step sounds when a foot lands
  const down = [true, true];
  const steps = () => {
    avatar.feet.forEach((f, i) => {
      if (f.on && !down[i] && playing && !me.cart && !me.up) {
        const v = Math.hypot(me.vx, me.vz);
        if (v > 0.3) sound.play('step-' + surface(f.x, f.z, me), { at: [f.x, f.y, f.z], power: clamp(v / 9, 0.12, 1), gain: 0.75 });
      }
      down[i] = f.on;
    });
  };
  let tick = 0;
  const update = (dt) => {
    step(dt);
    const look = playing ? me.yaw : 0;
    sound.listen(me.x, me.y + 1.5, me.z, look, me.b ? (/chapel|gym|track/.test(me.b.zones?.[0]?.kind) ? 0.5 : 0.13) : 0);
    around(dt, { x: me.x, y: me.y, z: me.z, inside: me.b, speed: me.cart ? Math.abs(me.cart.v) : 0, ...air(me) });
    for (const c of carts.list) {
      if (c !== me.cart) carts.park(c, dt);
      if (c.crash) {
        const far = Math.hypot(c.x - me.x, c.z - me.z);
        if (far < 60) sound.play('crash', { at: [c.x, c.y, c.z], power: c.crash / 8 });
        c.crash = 0;
        refresh();
      }
      c.group.visible = c === me.cart || Math.hypot(c.x - me.x, c.z - me.z) < 130;
    }
    // the person
    const c = me.cart;
    if (c) {
      pose.sit = carts.seat(c);
      pose.lookYaw = wrap(lookOff + (c.steer * 0.7));
      pose.heading = 0;
    } else {
      pose.sit = null;
      Object.assign(pose, { x: me.x, y: me.y + me.air, up: me.up, vy: me.vy, z: me.z, heading: me.heading, vx: me.vx, vz: me.vz, lookYaw: me.yaw + Math.PI });
    }
    if (!playing || dressing) {
      // facing you on the start screen and in the look panel
      pose.lookYaw = Math.atan2(cam.position.x - me.x, cam.position.z - me.z);
      pose.vx = pose.vz = 0;
    }
    pose.lookPitch = playing && !dressing ? me.pitch : 0;
    if (hail && (hail.left -= dt) <= 0) hail = null;
    hard -= dt;
    const tight = hard > 0 || leap?.low || (me.on && !!me.b && collide.headroom(me.x, me.z, me.y)[1] < me.y + 1.9);
    low += ((tight ? 1 : 0) - low) * (1 - Math.exp(-dt * 11));
    pose.act = game?.act || (low > 0.05 ? crouch : hail);
    pose.rest = game?.rest; // sitting at the piano
    pose.seat = game?.seat;
    if (game?.look) pose.lookYaw = game.look(pose);
    avatar.update(dt, pose);
    steps();
    carts.lights(c, isNight());
    carts.crashes.update(dt, carts.list, me);

    // the camera
    if (!playing || dressing) {
      const phone = innerWidth < 720;
      turn += spinV;
      spinV = 0;
      follow.portrait({
        x: me.x,
        y: me.y,
        z: me.z,
        heading: me.heading,
        turn: playing || dressing ? turn : turn - 0.35,
        dist: dressing ? (phone ? 3.4 : 3.3) : phone ? 4.6 : 3.7,
        look: phone ? 0.95 : dressing ? 0.95 : 1.2,
        pitch: dressing ? -0.03 : phone ? -0.02 : 0.1,
        shift: phone ? [0, 0.42] : dressing ? [0.3, 0] : [0.42, -0.06],
      });
      avatar.show(true);
    } else if (game?.camera?.(dt, cam)) {
      follow.cut();
      avatar.bones.neck.scale.setScalar(1);
      avatar.show(!game.hide);
    } else {
      let e = null;
      if (c) {
        c.group.updateMatrixWorld();
        const h = c.body.matrixWorld.elements,
          own = view === 'first',
          y = own ? (c.bike ? 1.66 * avatar.size : c.scooter ? 1.79 * avatar.size : 1.56) : 1.75,
          x = own && !c.scooter ? 0.27 : 0,
          z = own ? (c.scooter ? 0.06 : -0.27) : 0;
        for (let i = 0; i < 3; i++) eye[i] = h[i] * x + h[i + 4] * y + h[i + 8] * z + h[i + 12];
        if (view !== 'first') eye[0] = c.x, eye[2] = c.z, eye[1] = c.y + y;
        e = eye;
      }
      follow.update(dt, {
        x: me.x,
        y: me.up ? Math.min(me.from, me.y + me.air) : me.y,
        z: me.z,
        yaw: me.yaw,
        pitch: me.pitch,
        bob: me.bob,
        rise: me.up ? Math.max(0, me.y + me.air - me.from) : 0,
        speed: Math.hypot(me.vx, me.vz),
        mode: view === 'first' ? 'first' : c ? 'cart' : 'third',
        indoor: !!me.b && !archway(),
        eye: e,
        slim: c?.scooter,
        slope: c?.pitch || 0,
        grade: calm ? 0 : c ? (c.b ? 0 : c.pitch) : Math.atan(grade),
        low: tour?.on(), // the text covers the lower part of the picture
      });
      if (c?.shake > 0.01) {
        const t = performance.now() / 1000,
          k = c.shake * c.shake * 0.11;
        cam.position.y += Math.sin(t * 61) * k;
        cam.rotateZ(Math.sin(t * 47) * k * 0.35);
        c.shake *= Math.exp(-dt * 5);
      }
      // at the wheel you see your own hands and knees, so only the head goes
      const inside = !!c && view === 'first' && follow.state.back < 0.9;
      avatar.bones.neck.scale.setScalar(inside ? 0.001 : 1);
      avatar.show(inside || (view === 'first' ? follow.state.back > 0.9 : follow.state.gap > 0.5 || !!c));
    }
    if ((tick += dt) > 0.15) {
      tick = 0;
      refresh();
    }
  };
  // Standing on the brick walk, facing the camera with Kauke behind
  const welcome = () => {
    place(-195.4, 96, Math.PI, null);
  };
  refresh();
  return {
    me,
    keys,
    avatar,
    carts,
    motor,
    follow,
    move,
    place,
    inRoom,
    step,
    update,
    hint,
    jump,
    begin,
    welcome,
    release,
    refresh,
    getIn,
    getOut,
    setView,
    dress,
    look,
    archway,
    setTour: (t) => (tour = t),
    setGame: (g) => ((game = g), release(), refresh()),
    setOffer: (f) => (offer = f),
    setClimb: (f) => (climb = f),
    out,
    wave,
    get waved() {
      return waved;
    },
    // clothes for a sport, on top of your own look; nothing: back to your own
    wear: (o) => avatar.setLook({ ...look, ...o }),
    setPeople: (p) => (people = p),
    get cartNear() {
      return me.cart ? null : carts.nearest(me.x, me.z, 1.5, me.y);
    },
    play: () => (playing = true),
    get playing() {
      return playing;
    },
    get view() {
      return view;
    },
  };
}
