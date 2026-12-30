// Windows that open, the way out onto the roofs, and what you stand on up there.
import * as THREE from 'three';
import { G } from './render.js';
import { inside } from './layout.js';

// --- The roof as you see it: height of the highest thing at every point of a building, from its own geometry ------------------
const CELL = 0.2,
  NONE = -1e9;
function skin(b) {
  if (b.top) return b.top;
  const x0 = b.box[0] - 1.2,
    z0 = b.box[1] - 1.2,
    w = Math.ceil((b.box[2] - b.box[0] + 2.4) / CELL),
    h = Math.ceil((b.box[3] - b.box[1] + 2.4) / CELL),
    H = new Float32Array(w * h).fill(NONE);
  for (const m of b.skin || []) {
    const P = m.geometry.attributes.position.array,
      I = m.geometry.index?.array,
      n = I ? I.length : P.length / 3;
    for (let t = 0; t < n; t += 3) {
      const [i, j, k] = I ? [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3] : [t * 3, t * 3 + 3, t * 3 + 6],
        ax = (P[i] - x0) / CELL,
        az = (P[i + 2] - z0) / CELL,
        bx = (P[j] - x0) / CELL,
        bz = (P[j + 2] - z0) / CELL,
        cx = (P[k] - x0) / CELL,
        cz = (P[k + 2] - z0) / CELL,
        D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(D) < 1e-4) continue; // upright
      const u1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))),
        v1 = Math.min(h - 1, Math.floor(Math.max(az, bz, cz)));
      for (let v = Math.max(0, Math.ceil(Math.min(az, bz, cz))); v <= v1; v++)
        for (let u = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); u <= u1; u++) {
          const p = ((u - ax) * (cz - az) - (cx - ax) * (v - az)) / D,
            q = ((bx - ax) * (v - az) - (u - ax) * (bz - az)) / D;
          if (p < -0.001 || q < -0.001 || p + q > 1.001) continue;
          const y = P[i + 1] + (P[j + 1] - P[i + 1]) * p + (P[k + 1] - P[i + 1]) * q;
          if (y > H[v * w + u]) H[v * w + u] = y;
        }
    }
  }
  return (b.top = { x0, z0, w, h, H });
}
// Height of the roof at a point, or null beside the building
export function roofAt(b, x, z) {
  const T = skin(b),
    u = (x - T.x0) / CELL,
    v = (z - T.z0) / CELL,
    i = Math.floor(u),
    j = Math.floor(v);
  if (i < 0 || j < 0 || i >= T.w - 1 || j >= T.h - 1) return null;
  const o = j * T.w + i,
    q = [T.H[o], T.H[o + 1], T.H[o + T.w], T.H[o + T.w + 1]],
    near = q[(v - j > 0.5 ? 2 : 0) + (u - i > 0.5 ? 1 : 0)];
  if (near === NONE) return null;
  // smooth on a slope, sharp at an edge
  if (Math.max(...q) - Math.min(...q) > 0.7) return near;
  const a = u - i,
    c = v - j;
  return (q[0] * (1 - a) + q[1] * a) * (1 - c) + (q[2] * (1 - a) + q[3] * a) * c;
}

// --- Windows and hatches ----------------------------------------------------------------------------------------------------
export function createClimb({ scene, me, list, boxD, collide, ground, sound, coarse, onOut }) {
  const open = [], // up to three windows: { b, s, o, a, c, mid, t, group }
    frameM = new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    glassM = new THREE.MeshStandardMaterial({ color: '#9fb6bd', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3 }),
    unit = new THREE.BoxGeometry(1, 1, 1),
    at = (s, u, out) => [s.a[0] + s.d[0] * u + s.n[0] * out, s.a[1] + s.d[1] * u + s.n[1] * out];
  // The lights of a window (the panes between its posts), as window_ in exterior.js lays them out
  const lights = (o, st) => {
    const g = o.l || [1],
      N = g.reduce((p, q) => p + q, 0),
      mw = st.stone ? (st.mull ?? 0.15) : (st.mull ?? 0.07),
      gw = st.pier ?? (st.stone ? 0.34 : 0.16),
      lw = (o.w - (g.length - 1) * gw - (N - g.length) * mw) / N,
      out = [];
    let u = o.u - o.w / 2;
    g.forEach((n, i) => {
      if (i) u += gw;
      for (let j = 0; j < n; j++) {
        if (j) u += mw;
        out.push([u, u + lw]);
        u += lw;
      }
    });
    return out;
  };
  // The window in front of you, from inside
  const facing = () => {
    const b = me.b;
    if (!b?.segs || !b.data || me.up || me.on) return null;
    let best = null,
      bd = 1.6;
    for (const s of b.segs) {
      const px = me.x - s.a[0],
        pz = me.z - s.a[1],
        u = px * s.d[0] + pz * s.d[1],
        q = -(px * s.n[0] + pz * s.n[1]);
      if (q < 0.2 || q > 1.7 || u < -0.3 || u > s.L + 0.3) continue;
      if (-Math.sin(me.yaw) * s.n[0] - Math.cos(me.yaw) * s.n[1] < 0.35) continue; // you look the other way
      for (const o of s.open) {
        if (o.type !== 'win' || o.well || o.floor < 0) continue;
        const up = o.y0 - me.y;
        if (up < -0.2 || up > 1.5 || o.y1 - o.y0 < 1.1) continue;
        for (const [a, c] of lights(o, { ...b.spec.sty, ...o.st })) {
          if (c - a < 0.42) continue;
          const d = Math.max(0, Math.abs(u - (a + c) / 2) - (c - a) / 2) * 2 + q - 0.3;
          if (d < bd) (bd = d), (best = { b, s, o, a, c });
        }
      }
    }
    return best;
  };
  const same = (p, q) => p.o === q.o && p.a === q.a;
  const holes = () => {
    open.forEach((w, i) => {
      const m = at(w.s, (w.a + w.c) / 2, -0.2),
        h = ((w.mid - w.o.y0) * w.t) / 2;
      G.wHoleP.value[i].set(m[0], w.o.y0 + h, m[1], (w.c - w.a) / 2 - 0.001);
      G.wHoleN.value[i].set(w.s.d[0], w.s.d[1], h - 0.001, 0.32);
      w.group.position.y = w.o.y0 + (w.mid - w.o.y0) * w.t;
    });
    for (let i = open.length; i < 3; i++) G.wHoleP.value[i].w = 0;
  };
  const raise = (w) => {
    if (open.length === 3) lower(open[0]);
    const st = { ...w.b.spec.sty, ...w.o.st },
      f = frameM.clone(),
      W = w.c - w.a,
      [x, z] = at(w.s, (w.a + w.c) / 2, -(st.dep ?? 0.2) - 0.05);
    w.mid = w.o.y0 + (st.tr ? (w.o.y1 - w.o.y0) * st.tr : w.o.y1 - w.o.y0) * 0.5;
    if (w.mid - w.o.y0 < 0.72) w.mid = w.o.y0 + 0.72;
    const H = w.mid - w.o.y0;
    f.color.set(st.f || '#2c2825');
    w.t = 0;
    w.want = 1;
    w.group = new THREE.Group();
    w.group.position.set(x, w.o.y0, z);
    w.group.rotation.y = Math.atan2(-w.s.d[1], w.s.d[0]);
    const box = (X, Y, sx, sy, sz, m) => {
      const q = new THREE.Mesh(unit, m);
      q.position.set(X, Y, 0);
      q.scale.set(sx, sy, sz);
      q.receiveShadow = true;
      w.group.add(q);
    };
    box(0, H / 2, W - 0.08, H - 0.06, 0.01, glassM);
    for (const e of [-1, 1]) box(e * (W / 2 - 0.035), H / 2, 0.07, H, 0.045, f);
    for (const y of [0.035, H - 0.03]) box(0, y, W, 0.07, 0.05, f);
    scene.add(w.group);
    open.push(w);
    sound.play('door-open', { at: [x, w.o.y0 + 0.5, z], gain: 0.8 });
    holes();
  };
  const lower = (w) => {
    open.splice(open.indexOf(w), 1);
    scene.remove(w.group);
    w.group.children[1].material.dispose();
    holes();
  };
  // Through an open window: onto the sill and out, or back in
  const out = (w) => {
    // clear of the wall, even where another one stands close by
    let x, z;
    for (const d of [0.42, 0.7, 1]) {
      [x, z] = at(w.s, (w.a + w.c) / 2, d);
      if (!collide.building(x, z, w.o.y0)) break;
    }
    onOut(x, w.o.y0 + 0.05, z, w.s.n[0] * 1.5, w.s.n[1] * 1.5, 1.4);
  };
  const back = () => {
    if (me.b || me.up) return null;
    for (const w of open) {
      const px = me.x - w.s.a[0],
        pz = me.z - w.s.a[1],
        u = px * w.s.d[0] + pz * w.s.d[1],
        q = px * w.s.n[0] + pz * w.s.n[1],
        up = w.o.y0 - me.y;
      if (q > 0 && q < 1.1 && u > w.a - 0.3 && u < w.c + 0.3 && up < 1.7 && up > -0.9) return w;
    }
    return null;
  };
  const enter = (w) => {
    const [x, z] = at(w.s, (w.a + w.c) / 2, -0.75);
    onOut(x, w.b.f0 + w.o.floor * w.b.h + 0.3, z, 0, 0, 0, w.b);
  };

  // Hatches: above the top landing of every main stair
  const hatches = (b) => {
    if (b.hatches) return b.hatches;
    b.hatches = [];
    if (!b.skin?.length || b.old) return b.hatches;
    for (const r of b.stairs) {
      if (!r.last || r.floor !== b.n - 1) continue;
      const x = r.c[0] + r.dv[0] * 0.6,
        z = r.c[1] + r.dv[1] * 0.6;
      // the flattest spot nearby
      let best = null;
      for (let i = -12; i <= 12; i++)
        for (let j = -12; j <= 12; j++) {
          const X = x + i * 0.4,
            Z = z + j * 0.4,
            q = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0, 0.95], [0, 1.3], [0.4, 0.95], [-0.4, 0.95], [0.2, 0.6], [-0.2, 0.6]].map(([p, k]) => roofAt(b, X + p, Z + k));
          if (q.includes(null) || q[0] < r.y + 1.5 || !inside(b, X, Z)) continue;
          if (q.some((v) => Math.abs(v - q[0]) > 0.6)) continue;
          const [px, pz] = collide.pushOut(X + 0.05, Z + 0.95, q[0] + 0.35);
          if (Math.hypot(px - X - 0.05, pz - Z - 0.95) > 0.02) continue; // no room to stand
          const steep = Math.max(...q) - Math.min(...q),
            s = steep * 6 + Math.hypot(X - x, Z - z);
          if (!best || s < best.s) best = { s, x: X, z: Z, y: q[0] };
        }
      if (best) b.hatches.push({ b, r, x, z, y: r.y, top: best });
    }
    return b.hatches;
  };
  const lid = new THREE.Group();
  {
    const m = new THREE.MeshStandardMaterial({ color: '#7d8286', roughness: 0.5, metalness: 0.4 }),
      d = new THREE.MeshStandardMaterial({ color: '#15171a' }),
      add = (x, y, z, a, b, c, k, r = 0) => {
        const q = new THREE.Mesh(unit, k);
        q.position.set(x, y, z);
        q.scale.set(a, b, c);
        q.rotation.x = r;
        q.castShadow = q.receiveShadow = true;
        lid.add(q);
      };
    for (const s of [-1, 1]) add(s * 0.44, 0, 0, 0.06, 0.7, 0.94, m), add(0, 0, s * 0.44, 0.94, 0.7, 0.06, m);
    add(0, 0.27, 0, 0.84, 0.02, 0.84, d);
    add(0, 0.76, -0.62, 0.96, 0.9, 0.05, m, -0.35);
    lid.visible = false;
    scene.add(lid);
  }
  const show = (h) => {
    lid.position.set(h.top.x, h.top.y, h.top.z);
    lid.visible = true;
    lid.at = h;
  };
  const near = (x, z, r) => Math.hypot(me.x - x, me.z - z) < r;
  return {
    roofAt,
    // What F does here
    offer() {
      if (me.cart || me.up) return null;
      const b = me.b;
      if (b) {
        for (const h of b.stairs?.length ? (Math.abs(me.y - b.f0 - (b.n - 1) * b.h) < 0.4 ? hatches(b) : []) : [])
          if (Math.abs(me.y - h.y) < 0.4 && near(h.x, h.z, 1.7))
            return {
              text: 'Climb to the roof',
              go() {
                show(h);
                onOut(h.top.x + 0.05, h.top.y + 0.35, h.top.z + 0.95, 0, 0, 0);
              },
            };
        const w = facing();
        if (!w) return null;
        const o = open.find((q) => same(q, w));
        return o ? (o.t > 0.8 ? { text: 'Climb out of the window', go: () => out(o) } : null) : { text: 'Open the window', go: () => raise(w) };
      }
      if (lid.visible && me.roof && near(lid.position.x, lid.position.z, 1.7) && Math.abs(me.y - lid.position.y) < 1.4)
        return { text: 'Go back inside', go: () => onOut(lid.at.x, lid.at.y + 0.3, lid.at.z, 0, 0, 0, lid.at.b) };
      const w = back();
      return w ? { text: 'Climb in', go: () => enter(w) } : null;
    },
    // Slide the sashes; windows shut behind you when you are far away
    update(dt) {
      if (!open.length) return;
      let on = false;
      for (const w of [...open]) {
        const [x, z] = at(w.s, (w.a + w.c) / 2, 0),
          d = Math.hypot(me.x - x, me.z - z);
        w.want = d > (me.b ? 7 : 30) ? 0 : 1;
        if (w.t !== w.want) {
          w.t += Math.sign(w.want - w.t) * Math.min(Math.abs(w.want - w.t), dt * 2.2);
          on = true;
          if (!w.t) lower(w);
        }
      }
      if (on) holes();
    },
    open,
    hatches,
  };
}
