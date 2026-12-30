// What you can stand on and what stops you: walls, tree trunks, furniture, stairs, steps and terrain.
import { floorsAt, inside } from './layout.js';
import { roofAt } from './climb.js';

const CELL = 4,
  END = 0.5, // near its ends a wall counts as thin, so that corners and doorways stay passable
  key = (i, j) => i * 100003 + j;

export function createCollision(ground, list, boxD) {
  const cells = new Map(), // walls
    pins = new Map(), // round things: [x, z, radius]
    gates = new Map(), // walls only a vehicle feels: the open sides of front steps
    screens = new Map(), // open door leaves
    tops = new Map(), // flat tops of furniture
    movers = []; // vehicles: { x, z, heading, off, kind: { discs, r } }
  const add = (map, x0, z0, x1, z1, item) => {
    for (let i = Math.floor((Math.min(x0, x1) - 0.4) / CELL); i <= Math.floor((Math.max(x0, x1) + 0.4) / CELL); i++)
      for (let j = Math.floor((Math.min(z0, z1) - 0.4) / CELL); j <= Math.floor((Math.max(z0, z1) + 0.4) / CELL); j++) {
        const k = key(i, j);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(item);
      }
  };
  // n: outward normal of an outside wall whose inner face is 0.3 m further in
  const solid = (x0, z0, x1, z1, y0, y1, n) => add(cells, x0, z0, x1, z1, [x0, z0, x1, z1, y0, y1, n, Math.hypot(x1 - x0, z1 - z0)]);
  // A solid thing with a flat top you can stand on, such as a table. P: its four corners, y1: about how high it is
  solid.box = (P, y0, y1) => {
    const box = { P, y: y1, base: y0, sides: [], fit: false };
    P.forEach((p, i) => {
      const q = P[(i + 1) % 4],
        s = [...p, ...q, y0, y1, undefined, Math.hypot(q[0] - p[0], q[1] - p[1]), box];
      box.sides.push(s);
      add(cells, ...p, ...q, s);
    });
    const X = P.map((p) => p[0]),
      Z = P.map((p) => p[1]);
    add(tops, Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), box);
  };
  // stops only the camera
  solid.screen = (x0, z0, x1, z1, y0, y1) => add(screens, x0, z0, x1, z1, [x0, z0, x1, z1, y0, y1]);
  const gate = (x0, z0, x1, z1) => add(gates, x0, z0, x1, z1, [x0, z0, x1, z1, -1e3, 1e3]);
  const pin = (x, z, r) => {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    if (!pins.has(k)) pins.set(k, []);
    pins.get(k).push([x, z, r]);
  };

  // Offset that moves a disc of radius r out of wall s, or null
  const off = [0, 0];
  const press = (s, x, z, r, th = 0.2) => {
    const dx = s[2] - s[0],
      dz = s[3] - s[1],
      t = ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1),
      c = t < 0 ? 0 : t > 1 ? 1 : t,
      px = x - s[0] - dx * c,
      pz = z - s[1] - dz * c,
      d = Math.hypot(px, pz);
    if (s[6] && c === t && Math.min(t, 1 - t) * s[7] > END && px * s[6][0] + pz * s[6][1] < 0) r += th;
    if (d >= r || d < 1e-5) return null;
    off[0] = (px / d) * (r - d);
    off[1] = (pz / d) * (r - d);
    return off;
  };
  const pushOut = (x, z, y) => {
    for (let k = 0; k < 3; k++) {
      let hit = false;
      for (const s of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
        if (s[4] > y + 1.6 || s[5] < y + 0.35) continue;
        const o = press(s, x, z, 0.27);
        if (!o) continue;
        x += o[0];
        z += o[1];
        hit = true;
      }
      const i = Math.floor(x / CELL),
        j = Math.floor(z / CELL);
      for (let a = -1; a < 2; a++)
        for (let c = -1; c < 2; c++)
          for (const p of pins.get(key(i + a, j + c)) || []) {
            const px = x - p[0],
              pz = z - p[1],
              d = Math.hypot(px, pz),
              R = p[2] + 0.26;
            if (p[3] < y + 0.35) continue; // you are above it
            if (d < R && d > 1e-5) {
              x += (px / d) * (R - d);
              z += (pz / d) * (R - d);
              hit = true;
            }
          }
      for (const m of movers) {
        if (m.off || Math.abs(m.x - x) > 3 || Math.abs(m.z - z) > 3 || Math.abs(m.y - y) > 1.7) continue;
        for (const c of m.kind.discs) {
          const px = x - m.x - Math.sin(m.heading) * c,
            pz = z - m.z - Math.cos(m.heading) * c,
            d = Math.hypot(px, pz),
            R = m.kind.r + 0.24;
          if (d < R && d > 1e-5) {
            x += (px / d) * (R - d);
            z += (pz / d) * (R - d);
            hit = true;
          }
        }
      }
      if (!hit) break;
    }
    return [x, z];
  };

  // How far a vehicle disc must move to be clear of everything, and the other vehicle if one is in the way: [dx, dz, vehicle]
  const hull = (x, z, r, y, self) => {
    let X = x,
      Z = z,
      other = null;
    for (let k = 0; k < 3; k++) {
      let hit = false;
      const i = Math.floor(X / CELL),
        j = Math.floor(Z / CELL);
      const circle = (cx, cz, R) => {
        const px = X - cx,
          pz = Z - cz,
          d = Math.hypot(px, pz);
        if (d < R && d > 1e-5) {
          X += (px / d) * (R - d);
          Z += (pz / d) * (R - d);
          hit = true;
          return true;
        }
      };
      for (let a = -1; a < 2; a++)
        for (let c = -1; c < 2; c++) {
          const q = key(i + a, j + c);
          for (const m of [cells, gates])
            for (const s of m.get(q) || []) {
              if (s[4] > y + 1.8 || s[5] < y + 0.3) continue;
              const o = press(s, X, Z, r);
              if (!o) continue;
              X += o[0];
              Z += o[1];
              hit = true;
            }
          for (const p of pins.get(q) || []) circle(p[0], p[1], p[2] + r);
        }
      for (const m of movers)
        if (m !== self && Math.abs(m.x - X) < 4 && Math.abs(m.z - Z) < 4 && Math.abs(m.y - y) < 1.7)
          for (const c of m.kind.discs) if (circle(m.x + Math.sin(m.heading) * c, m.z + Math.cos(m.heading) * c, m.kind.r + r)) other = m;
      if (!hit) break;
    }
    return [X - x, Z - z, other];
  };

  // --- Things to jump on: furniture, railings, low walls, benches ---
  // probe(x, z, y1, y0): height of the first thing seen from above, or null. Set by main.js
  let probe = null;
  const fit = (box) => {
    box.fit = true;
    const [a, b, c, d] = box.P,
      H = [];
    for (const [u, v] of [[0.5, 0.5], [0.22, 0.25], [0.78, 0.25], [0.22, 0.75], [0.78, 0.75]]) {
      const at = (i) => a[i] * (1 - u) * (1 - v) + b[i] * u * (1 - v) + c[i] * u * v + d[i] * (1 - u) * v,
        h = probe?.(at(0), at(1), box.y + 0.5, box.base + 0.2);
      if (h != null) H.push(h);
    }
    if (H.length < 3) return;
    box.y = H.sort((p, q) => p - q)[(H.length - 1) >> 1]; // a book or a laptop on top does not count
    for (const s of box.sides) s[5] = box.y;
  };
  const within = (P, x, z) => {
    let side = 0;
    for (let i = 0; i < 4; i++) {
      const p = P[i],
        q = P[(i + 1) % 4],
        k = (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
      if (Math.abs(k) < 1e-6) continue;
      if (side && Math.sign(k) !== side) return false;
      side = Math.sign(k);
    }
    return true;
  };
  // Highest top at a point between y0 and y1, or null
  const ledge = (x, z, y0, y1) => {
    let best = null;
    const see = (y) => y > y0 && y <= y1 && (best == null || y > best) && (best = y),
      k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    for (const b of tops.get(k) || []) {
      if (b.y < y0 - 0.5 || b.y > y1 + 0.5 || !within(b.P, x, z)) continue;
      if (!b.fit) fit(b);
      see(b.y);
    }
    for (const s of cells.get(k) || []) {
      if (s[8] || s[5] > 900 || s[5] <= y0 || s[5] > y1) continue;
      const dx = s[2] - s[0],
        dz = s[3] - s[1],
        t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) < 0.15) see(s[5]);
    }
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL);
    for (let a = -1; a < 2; a++)
      for (let c = -1; c < 2; c++)
        for (const p of pins.get(key(i + a, j + c)) || []) {
          if (Math.hypot(x - p[0], z - p[1]) > p[2] + 0.06) continue;
          if (p[3] === undefined) {
            const g = ground.sample(p[0], p[1]),
              h = p[2] < 0.7 ? probe?.(p[0], p[1], g + 6, g + 0.2) : null;
            p[3] = h != null && h < g + 1.5 ? h : NaN;
          }
          see(p[3]);
        }
    return best;
  };

  const cand = [];
  let high = 0; // more than 0: you are up on the roofs or falling from them: then they carry you
  const onTop = (x, z, y) => {
    for (const b of list)
      if (b.skin && boxD(b, x, z) < 1) {
        const h = roofAt(b, x, z);
        if (h != null && y > h - high) return h;
      }
    return null;
  };
  // Sunken terraces: open air with floors of their own
  const wells = list.filter((b) => b.cellar).map((b) => b.cellar.well),
    well = (x, z) => wells.find((w) => w.covers(x, z));
  // The wings of a building do not meet exactly: a crack between two of them is still indoors
  const SEAM = 0.12,
    seam = (b, x, z, y) =>
      [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]].some(([u, v]) => inside(b, x + u * SEAM, z + v * SEAM, y) && inside(b, x - u * SEAM, z - v * SEAM, y));
  const building = (x, z, y) => list.find((b) => b.enter && boxD(b, x, z) <= 0 && (inside(b, x, z, y) || seam(b, x, z, y))) || null;
  // Every walkable height at a point, and the building it belongs to
  const heights = (x, z, y) => {
    cand.length = 0;
    if (high) {
      const h = onTop(x, z, y);
      if (h != null) {
        cand.push(h);
        return null;
      }
    }
    const bl = building(x, z, y);
    const w = !bl && well(x, z);
    if (bl) floorsAt(bl, x, z, cand);
    else if (w) w.heights(x, z, cand);
    else cand.push(ground.sample(x, z));
    for (const b of list)
      if (boxD(b, x, z) < 9)
        for (const r of b.ramps) {
          const px = x - r.c[0],
            pz = z - r.c[1],
            u = px * r.d[0] + pz * r.d[1],
            v = px * r.n[0] + pz * r.n[1];
          if (Math.abs(u) > r.w || v < (bl ? 9 : -0.4) || v > r.land + r.run) continue;
          cand.push(v <= r.land ? r.y0 : r.y0 + ((r.y1 - r.y0) * (v - r.land)) / r.run);
        }
    return bl;
  };
  const standing = (x, z, y) => {
    const b = heights(x, z, y);
    let best = -1e9;
    for (const c of cand) if (c <= y + 0.55 && c > best) best = c;
    return { y: best, b };
  };
  // Height for a foot: like standing(), but on the steps themselves instead of a smooth ramp
  const footing = (x, z, y) => {
    const s = standing(x, z, y);
    if (s.y < -1e8 || Math.abs(s.y - y) > 0.6) return y;
    if (s.b)
      for (const r of s.b.stairs) {
        const px = x - r.c[0],
          pz = z - r.c[1],
          u = px * r.du[0] + pz * r.du[1],
          v = px * r.dv[0] + pz * r.dv[1],
          f = (v - 1.25) / (r.D - 2.4);
        if (Math.abs(u) > r.W / 2 || f <= 0 || f >= 1 || r.last) continue;
        const h = s.b.f0 + (u < 0 ? r.floor + Math.ceil(f * 9) / 18 : r.floor + 0.5 + Math.ceil((1 - f) * 9) / 18) * s.b.h;
        if (Math.abs(h - s.y) < 0.3) return h;
      }
    else
      for (const b of list)
        if (boxD(b, x, z) < 9)
          for (const r of b.ramps) {
            const px = x - r.c[0],
              pz = z - r.c[1],
              v = px * r.n[0] + pz * r.n[1] - r.land,
              n = Math.round((r.y0 - r.y1) / 0.165);
            if (n < 1 || Math.abs(px * r.d[0] + pz * r.d[1]) > r.w || v <= 0 || v >= r.run) continue;
            const h = r.y0 - 0.015 - ((Math.floor((v / r.run) * n) + 1) * (r.y0 - r.y1)) / (n + 0.5);
            if (Math.abs(h - s.y) < 0.3) return Math.max(h, ground.sample(x, z));
          }
    return s.y;
  };

  // Walk a small ball from a to b; returns how much of the way is free (0 to 1)
  const sweep = (ax, ay, az, bx, by, bz, r) => {
    const L = Math.hypot(bx - ax, by - ay, bz - az),
      n = Math.max(1, Math.ceil(L / 0.09));
    for (let q = 1; q <= n; q++) {
      const t = q / n,
        x = ax + (bx - ax) * t,
        y = ay + (by - ay) * t,
        z = az + (bz - az) * t,
        i = Math.floor(x / CELL),
        j = Math.floor(z / CELL);
      for (const m of [cells, screens]) for (const s of m.get(key(i, j)) || []) if (s[4] < y + r && s[5] > y - r && press(s, x, z, m === screens ? 0.1 : r, 0.3)) return (q - 1) / n;
      for (let a = -1; a < 2; a++)
        for (let c = -1; c < 2; c++) for (const p of pins.get(key(i + a, j + c)) || []) if (p[2] > 0.9 && Math.hypot(x - p[0], z - p[1]) < p[2] + r) return (q - 1) / n;
    }
    return 1;
  };
  // Lowest and highest place for the camera above a point, for someone standing at height y
  const headroom = (x, z, y) => {
    const bl = heights(x, z, y),
      b = bl || well(x, z);
    let low = b ? -1e9 : ground.sample(x, z),
      high = 1e9;
    for (const c of cand)
      if (c <= y + 1.05) low = Math.max(low, c);
      else if (b) high = Math.min(high, c - 0.36);
    if (bl) high = Math.min(high, bl.f0 + bl.n * bl.h + (y > bl.f0 + bl.n * bl.h - 1.2 && bl.spec?.lofts ? 1.9 : -0.24));
    return [low, high];
  };
  // roofs(reach): how high a step up there may be, 0 when you are not on a roof
  return { roofs: (v) => (high = v), roof: onTop, solid, gate, pin, movers, ledge, look: (f) => (probe = f), pushOut, hull, building, standing, footing, sweep, headroom };
}
