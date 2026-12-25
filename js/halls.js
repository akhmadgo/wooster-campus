// Large open spaces: lounges between wings, dining halls, libraries, the chapel, sports halls, the museum, Kauke's arch.
import { CELL } from './interior-textures.js';
import { inPoly, edgeDist } from './geo.js';
import { TONE, col, IN, OUT } from './interior-kit.js';
import { seat, seating, tableSet, hearth, highTop, motif } from './rooms.js';

const STEEL = '#b9bcbf',
  BLACK = '#1b1b1e',
  GOLD = '#e0ad2b';

// Finishes of the open spaces: floor, wall colour, ceiling
export const HALLS = {
  chapel: { floor: 'carpet', wall: '#e9e5da', ceil: 'plaster', light: 'lightCan', step: 3.2 },
  library: { floor: 'greencarpet', wall: '#ece6d6', ceil: 'grid', light: 'lightTroffer', step: 3.3 },
  dining: { floor: 'grey', wall: '#ece5d3', ceil: 'grid', light: 'lightTroffer', step: 3.4 },
  gym: { floor: 'oak', wall: '#d9d5c9', ceil: 'plaster', ceilK: '#8f9398', light: 'lightLinear', step: 5 },
  track: { floor: 'plaster', floorK: '#a9adb0', wall: '#d8d6ce', ceil: 'plaster', ceilK: '#c9ccd0', light: 'lightLinear', step: 7 },
  gallery: { floor: 'walnut', wall: '#f3f1ec', ceil: 'plaster', light: 'lightCan', step: 2.6 },
  lobby: { floor: 'terrazzo', wall: '#ebe7dc', ceil: 'grid', light: 'lightTroffer', step: 3.6 },
};

export function hall(kit, z, y, fi, ceil) {
  const b = kit.b,
    P = z.poly,
    X = P.map((p) => p[0]),
    Z = P.map((p) => p[1]),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    z0 = Math.min(...Z),
    z1 = Math.max(...Z),
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    r = { c: [cx, cz], du: [1, 0], dv: [0, 1], y, W: x1 - x0, D: z1 - z0, floor: fi };
  const free = (x, q, m, way = 4) =>
    inPoly(x, q, P) &&
    edgeDist(x, q, P) > m &&
    b.doors.every((d) => {
      const s = d.seg;
      return Math.hypot(s.a[0] + s.d[0] * d.u - x, s.a[1] + s.d[1] * d.u - q) > way;
    });
  const grid = (sx, sz, m, f, way) => {
    const nx = Math.max(1, Math.floor((r.W - 2 * m) / sx)),
      nz = Math.max(1, Math.floor((r.D - 2 * m) / sz));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const u = (i - (nx - 1) / 2) * sx,
          v = (j - (nz - 1) / 2) * sz;
        if (free(cx + u, cz + v, m, way)) f(u, v, i, j, nx, nz);
      }
  };
  // Walk the outside walls of this zone: f(frame facing in, distance along, length, segment)
  const walls = (min, pitch, off, f) => {
    for (const s of b.segs) {
      if (s.L < min || (s.y0 != null && s.y0 > y + 0.5) || s.y1 < y + 2) continue;
      const m = [s.a[0] + (s.d[0] * s.L) / 2 - s.n[0] * 1.2, s.a[1] + (s.d[1] * s.L) / 2 - s.n[1] * 1.2];
      if (!inPoly(...m, P)) continue;
      const n = Math.floor((s.L - 1.2) / pitch);
      for (let i = 0; i < n; i++) {
        const u = s.L / 2 + (i - (n - 1) / 2) * pitch,
          x = s.a[0] + s.d[0] * u - s.n[0] * (0.31 + off),
          q = s.a[1] + s.d[1] * u - s.n[1] * (0.31 + off);
        f(kit.frame(x, y, q, Math.atan2(-s.n[0], -s.n[1])), u, s, i);
      }
    }
  };
  const windowAt = (s, u, w) => s.open.some((o) => Math.abs(o.u - u) < (o.w + w) / 2 && o.y0 < y + 2.2 && o.y1 > y + 0.3);
  const column = (u, v, R = 0.24, k = '#e9e4d6') => {
    const f = kit.at(r, u, v);
    f.add('post', { s: [2 * R, ceil, 2 * R], k }).add('post', { s: [2 * R + 0.06, 0.24, 2 * R + 0.06], k: '#3a2c25' });
    for (const a of [0, Math.PI / 2]) kit.solid(f.at(0, 0, 0, a).p(-R, 0), f.at(0, 0, 0, a).p(R, 0), y, y + 3);
  };
  const k = z.kind;

  if (k === 'lounge' || k === 'lobby' || k === 'bend') {
    if (k === 'bend') {
      // Compton's formal lounge: panelled fireplace, big window to the terrace, seating on green carpet
      const q = b.rooms.find((o) => o.num === '124'),
        w = q.wing.at(q.t0 - 0.055, q.side * (q.wing.cw + q.D / 2)),
        H = kit.frame(w[0], y, w[1], OUT); // on the wall of room 124, looking north
      hearth(kit, H, 0);
      H.box(-2.6, 0, -0.02, 2.6, ceil - 0.02, 0.03, '#96684c', 'woodcube');
      for (const x of [-2.5, 2.5]) H.box(x - 0.16, 0, 0, x + 0.16, ceil - 0.02, 0.1, '#83604a', 'woodcube');
      H.box(-2.7, ceil - 0.2, 0, 2.7, ceil - 0.02, 0.14, '#83604a', 'woodbar');
      const rug = (f, hx, hz) => {
        if (!kit.build) return;
        const c = [f.p(-hx, -hz), f.p(hx, -hz), f.p(hx, hz), f.p(-hx, hz)];
        kit.buf('greencarpet').quad(...c.map((o) => [o[0], y + 0.006, o[1]]), [0, 1, 0], c.flat(), [1, 1, 1]);
      };
      rug(H.at(0, 0, 2.7), 2.7, 1.9);
      seat(kit, H.at(0, 0, 4.0, Math.PI), 'sofa', 0);
      for (const s of [-1, 1]) seat(kit, H.at(s * 1.95, 0, 2.2, (-s * Math.PI) / 2), 'armchair', s > 0 ? 2 : 0);
      H.at(0, 0, 2.4).add('lowTable', { k: kit.S.table }).block(0.55, 0.32, 0.45);
      const g = kit.frame(26.2, y, -276.4, 0);
      rug(g, 2.4, 2.2);
      seating(kit, g.at(0, 0, -1.6), { chairs: 2, rug: false });
      const g2 = kit.frame(20.9, y, -277.6, Math.PI / 2);
      rug(g2.at(0, 0, 0.2), 1.6, 1.8);
      seating(kit, g2.at(0, 0, -1.4), { chairs: 1, rug: false, sofa: 'loveseat' });
    } else if (b.key === 'wagner') {
      // the ground-floor lounge: maroon sofas, a big screen, round high tables, white columns on patterned tile
      if (kit.build) motif(kit, { ...r, c: [cx, z0], D: r.D });
      const long = r.D > r.W,
        n = Math.max(2, Math.floor(Math.max(r.W, r.D) / 4.6)),
        half = Math.min(r.W, r.D) / 2;
      for (let i = 0; i < n; i++) {
        const t = (long ? r.D : r.W) * ((i + 0.5) / n - 0.5),
          at = (s, e, a) => (long ? kit.at(r, s * e, t, (-s * Math.PI) / 2 + a) : kit.at(r, t, s * e, (s > 0 ? Math.PI : 0) + a));
        for (const s of [-1, 1]) {
          const f = at(s, half - 0.42, 0),
            q = f.p(0, 1.4);
          if (!free(...q, 1, 2.6)) continue;
          if ((i + (s > 0 ? 1 : 0)) % 3 === 2) highTop(kit, f.at(0, 0, 1.1));
          else seating(kit, f, { rug: false, chairs: half > 3.4 ? 2 : 0, sofa: 'sofa' });
        }
        if (i && half > 2.6) column(...(long ? [0, t - r.D / n / 2] : [t - r.W / n / 2, 0]));
      }
    } else {
      let i = 0;
      const every = Math.max(1, Math.round((r.W * r.D) / 230));
      grid(4.6, 4.2, 1.9, (u, v) => {
        // Large lobbies get the same few groups, spread out
        if (i++ % every) return;
        if (((i / every) | 0) % 3 === 2) tableSet(kit, kit.at(r, u, v), { name: 'roundTable' });
        else seating(kit, kit.at(r, u, v + 1.4, OUT), {});
      });
      if (r.W > 12 && k === 'lobby') for (const u of [-r.W / 4, r.W / 4]) column(u, 0);
    }
  } else if (k === 'formal') {
    // Babcock's formal lounge: fireplace on the north wall, bay window to the east
    hearth(kit, kit.frame(cx, y, z0 + 0.33, 0), 0);
    seating(kit, kit.frame(cx + 0.2, y, z0 + 4.5, Math.PI), { chairs: 0 });
    for (const s of [-1, 1]) seat(kit, kit.frame(cx + s * 1.7, y, z0 + 2.6, -s * 1.2), 'armchair', 1);
    seating(kit, kit.frame(cx, y, z1 - 0.55, Math.PI), { chairs: 2 });
    kit
      .frame(x1 - 0.9, y, cz, -Math.PI / 2)
      .add('studyTable', { s: [0.6, 1, 0.6], k: TONE.cherry })
      .block(0.72, 0.36, 0.8);
  } else if (k === 'bay') {
    for (const q of [cz - 1.35, cz + 1.35])
      kit
        .frame(cx + 0.15, y, q, Math.PI / 2 + (q > cz ? Math.PI : 0) + (q > cz ? 1.2 : -1.2))
        .add('armchair', { k: '#8a8d90', cell: CELL.weave })
        .block(0.4, 0.38, 0.8);
  } else if (k === 'landing' || k === 'link' || k === 'porch' || k === 'annex') {
    if (k === 'link' && b.key === 'kauke')
      walls(3, 4, 0.02, (f, u, s) => !windowAt(s, u, 1.6) && f.add('corkboard', { y: 1.05, s: [1.5, 0.95, 1], k: TONE.oak }));
    if (b.key === 'kenarden' && k === 'landing')
      kit
        .frame(x0 + 1.1, y, z1 - 1.0, 2)
        .add('spiral')
        .block(0.75, 0.75, 2.5);
  } else if (k === 'dining') dining();
  else if (k === 'library') library();
  else if (k === 'chapel') chapel();
  else if (k === 'gym') gym();
  else if (k === 'track') track();
  else if (k === 'gallery') gallery();

  function dining() {
    const low = b.key === 'lowry',
      wall = b.segs
        .filter(
          (s) =>
            (s.y0 == null || s.y0 < y + 0.5) &&
            s.y1 > y + 2 &&
            !s.open.some((o) => o.type === 'door') &&
            inPoly(s.a[0] + (s.d[0] * s.L) / 2 - s.n[0] * 2, s.a[1] + (s.d[1] * s.L) / 2 - s.n[1] * 2, P),
        )
        .sort((p, q) => q.L - p.L)[0],
      line =
        fi === 0 &&
        wall &&
        wall.L > 6 &&
        kit.frame(
          wall.a[0] + (wall.d[0] * wall.L) / 2 - wall.n[0] * 1.9,
          y,
          wall.a[1] + (wall.d[1] * wall.L) / 2 - wall.n[1] * 1.9,
          Math.atan2(-wall.n[0], -wall.n[1]),
        ),
      n = line ? Math.min(low ? 10 : 7, Math.floor((wall.L - 3) / 1.2)) : 0;
    if (line) {
      const f = line;
      for (let i = 0; i < n; i++) f.add('serving', { x: (i - (n - 1) / 2) * 1.2, k: TONE.walnut });
      f.block((n * 1.2) / 2, 0.55, 1.3, 0, 0.12);
      f.at(0, 2.35, 0.3).box(-n * 0.6, 0, -0.03, n * 0.6, 0.5, 0.03, low ? '#2a2622' : '#5b3a28');
      for (let i = 0; i < n; i += 2) f.at((i - (n - 1) / 2) * 1.2, 2.42, 0.335).add('poster', { s: [1.1, 0.36, 1], cell: CELL.board });
      for (let i = 0; i < n; i += 2) f.at((i - (n - 1) / 2) * 1.2, ceil, 0.2).add('pendant');
    }
    const pitch = low ? 3.1 : 2.9;
    grid(pitch, 2.75, 1.7, (u, v, i, j) => {
      if (line) {
        const dx = cx + u - line.x,
          dz = cz + v - line.z,
          X = dx * line.c - dz * line.s,
          Z = dx * line.s + dz * line.c;
        if (Math.abs(X) < n * 0.6 + 1.5 && Math.abs(Z) < 3) return;
      }
      const kind = low ? (i + j * 2) % 5 : (i + j) % 3;
      if (kind === 0)
        tableSet(kit, kit.at(r, u, v, kit.rnd() * 2), { name: 'roundTable', chairName: 'chairSlat', k: TONE.honey, ck: TONE.walnut, load: 0 });
      else
        tableSet(kit, kit.at(r, u, v, low && kind === 1 ? Math.PI / 2 : 0), {
          k: TONE.honey,
          ck: kind === 2 && low ? '#2b2b2f' : TONE.walnut,
          load: 0,
        });
      if (kit.rnd() < 0.3) kit.at(r, u + 0.3, v, kit.rnd() * 6).add('cups', { y: 0.75 });
    });
    grid(9.3, 8.25, 3, (u, v) => column(u + pitch / 2, v + 1.37), 3);
    walls(6, 5, 0.02, (f, u, s, i) => {
      if (windowAt(s, u, 1.2)) return;
      i % 2
        ? f.add('banner', { y: 1.3, s: [0.9, 1.3, 1], k: BLACK })
        : f.add('frame', { y: 1.35, s: [1.1, 0.8, 1], cell: CELL.poster + (i % 8), k: TONE.walnut });
    });
  }
  function library() {
    const quiet = b.key === 'timken',
      carrels = b.key === 'gaultlib';
    if (quiet) {
      // tall reading room: long tables with lamps, bookcases round the walls
      grid(3.9, 3.0, 2.2, (u, v) => {
        const f = kit.at(r, u, v);
        f.add('studyTable', { k: TONE.honey }).block(1.2, 0.6, 0.8);
        for (const x of [-0.75, 0, 0.75])
          for (const s of [-1, 1])
            if (kit.rnd() < 0.85) f.at(x, 0, s * 0.85, (s > 0 ? Math.PI : 0) + (kit.rnd() - 0.5) * 0.5).add('chairSlat', { k: TONE.walnut });
        if (kit.rnd() < 0.5) f.add(kit.pick(['laptop', 'bookstack']), { y: 0.75, x: 0, z: 0.35 });
      });
    } else {
      const bays = 4;
      grid(2.15, 5.6, 2.7, (u, v, i) => {
        if (i % (carrels ? 5 : 6) > (carrels ? 2 : 3)) {
          if (i % (carrels ? 5 : 6) !== (carrels ? 3 : 4)) return;
          for (const q of [-1.35, 1.35]) {
            const f = kit.at(r, u + 1.05, v + q, Math.PI / 2);
            f.add('studyTable', { k: TONE.oak, s: [0.85, 1, 0.9] }).block(1.02, 0.54, 0.8);
            for (const x of [-0.5, 0.5])
              for (const s of [-1, 1])
                f.at(x, 0, s * 0.8, s > 0 ? Math.PI : 0)
                  .at(0, 0, 0, (kit.rnd() - 0.5) * 0.5)
                  .add('chairSlat', { k: TONE.honey });
            if (kit.rnd() < 0.6) f.add(kit.pick(['laptop', 'bookstack']), { y: 0.75, x: 0.5, z: 0.25 });
          }
          return;
        }
        const f = kit.at(r, u, v, Math.PI / 2);
        for (let q = 0; q < bays; q++) f.add('stack', { x: (q - (bays - 1) / 2) * 0.9, k: '#8d8a80' });
        for (const s of [-1, 1]) f.at(s * bays * 0.45, 0, 0, s > 0 ? 0 : Math.PI).add('stackEnd', { k: TONE.oak });
        f.block(bays * 0.45 + 0.03, 0.28, 2.2);
      });
    }
    // I.S. carrels along the windows, bookcases where the wall is blind
    walls(5, 1.28, 0.42, (f, u, s) => {
      const c = f.p();
      if (!free(c[0], c[1], 0.3, 2.4)) return;
      if (quiet && !windowAt(s, u, 1.1)) {
        f.at(0, 0, -0.2)
          .add('bookcase', { k: TONE.honey, s: [1.5, 2.3, 1] })
          .block(0.6, 0.16, 2);
        return;
      }
      if (quiet && kit.rnd() < 0.5) return;
      const q = f.at(0, 0, 0, Math.PI);
      q.add('carrel', { k: TONE.oak }).block(0.6, 0.36, 1.3).at(0, 0, 0);
      f.at(kit.rnd() * 0.1, 0, 0.6, (kit.rnd() - 0.5) * 0.6 + Math.PI).add('chairSwivel', { k: kit.pick(['#2b3a5c', '#4a4d52', '#6b2a2f']) });
      if (kit.rnd() < 0.55) q.add(kit.pick(['laptop', 'bookstack', 'clutter']), { y: 0.74, x: kit.rnd() * 0.3 });
    });
  }
  function chapel() {
    // McGaw: benches curve round a low stage at the foot of a sloping floor. The angles are estimates.
    const [sx, sz] = b.rake.at,
      Y = (x, q) => b.rake.y(x, q),
      yS = y - b.rake.sink,
      deckK = TONE.honey,
      st = kit.frame(sx, yS, sz);
    st.box(-9, 0, -5.5, 7.5, 0.45, 1.5, deckK, 'woodbar').block(0, 0, 0);
    for (const [p, q] of [
      [st.p(-9, 1.5), st.p(-1.2, 1.5)],
      [st.p(1.2, 1.5), st.p(7.5, 1.5)],
      [st.p(-9, -5.5), st.p(-9, 1.5)],
      [st.p(7.5, -5.5), st.p(7.5, 1.5)],
      [st.p(-1.2, 1.5), st.p(1.2, 1.5)],
    ])
      kit.solid(p, q, yS, yS + 1.4);
    // the organ: case, ranks of pipes rising to the middle, console
    st.box(-6.2, 0.45, -5.4, 5.2, 1.5, -4.2, TONE.walnut, 'woodbar');
    for (let i = 0; i < 46; i++) {
      const t = i / 45,
        x = -6 + t * 11,
        h = 1.7 + 2.1 * Math.abs(Math.sin(t * Math.PI * 3)) ** 0.7,
        w = 0.1 + 0.09 * Math.abs(Math.sin(t * Math.PI * 3));
      st.add('pipe', { x, y: 1.5, z: -4.55 - (i % 2) * 0.16, s: [w, h, w], k: '#d9dadc' });
      if (i % 3 === 0) st.add('pipe', { x: x + 0.12, y: 1.5, z: -5.05, s: [0.22, h + 0.7, 0.22], k: '#a87a45' });
    }
    st.at(3.2, 0.45, -2.0, 0.5).add('console', { k: TONE.walnut });
    st.at(-4.6, 0.45, -1.3, 0.9).add('piano');
    st.at(0, 0.45, 0.6, 0).add('lectern', { k: TONE.walnut });
    for (let i = 0; i < 9; i++) st.at(-2.6 + (i % 5) * 0.75, 0.45, -3.4 + ((i / 5) | 0) * 0.85, 0).add('chairSlat', { k: BLACK });
    for (let R = 7.5; R < 38; R += 1.12) {
      const n = Math.round((2.7 * R) / 1.0),
        w = (2.7 * R) / n;
      for (let i = 0; i < n; i++) {
        const a = 0.22 + (2.7 * (i + 0.5)) / n;
        if ([1.571, 0.82, 2.32].some((q) => Math.abs(a - q) * R < w / 2 + 0.62)) continue; // aisles
        const x = sx + Math.cos(a) * R,
          q = sz + 2 + Math.sin(a) * R;
        if (!free(x, q, 1.5, 3.6)) continue;
        const f = kit.frame(x, Y(x, q), q, Math.PI / 2 - a);
        f.add('pew', { k: TONE.oak, s: [w + 0.03, 1, 1] });
        kit.solid(f.p(-w / 2, 0.2), f.p(w / 2, 0.2), f.y, f.y + 0.95);
      }
    }
  }
  function court(f, w, l) {
    if (kit.build) {
      const B = kit.buf('plaster'),
        q = (u0, v0, u1, v1, h, k) =>
          B.quad(
            ...[
              [u0, v0],
              [u1, v0],
              [u1, v1],
              [u0, v1],
            ].map(([u, v]) => {
              const p = f.p(u, v);
              return [p[0], f.y + h, p[1]];
            }),
            [0, 1, 0],
            null,
            col(k),
          ),
        W = '#f1efe8',
        ring = (cu, cv, R, a0, a1, n) => {
          for (let i = 0; i < n; i++) {
            const a = a0 + ((a1 - a0) * i) / n,
              c = a0 + ((a1 - a0) * (i + 1)) / n,
              P = (t, e) => {
                const p = f.p(cu + Math.cos(t) * e, cv + Math.sin(t) * e);
                return [p[0], f.y + 0.02, p[1]];
              };
            B.quad(P(a, R), P(c, R), P(c, R - 0.05), P(a, R - 0.05), [0, 1, 0], null, col(W));
          }
        };
      if (k === 'track') {
        const F = kit.buf('oak');
        F.quad(
          ...[
            [-w / 2, -l / 2],
            [w / 2, -l / 2],
            [w / 2, l / 2],
            [-w / 2, l / 2],
          ].map(([u, v]) => {
            const p = f.p(u, v);
            return [p[0], f.y + 0.012, p[1]];
          }),
          [0, 1, 0],
          [0, 0, 0, w, l, w, l, 0],
          [1, 1, 1],
        );
      }
      for (const s of [-1, 1]) {
        q((s * w) / 2 - 0.03, -l / 2, (s * w) / 2 + 0.03, l / 2, 0.02, W);
        q(-w / 2, (s * l) / 2 - 0.03, w / 2, (s * l) / 2 + 0.03, 0.02, W);
        q(-2.45, s * (l / 2 - 5.8), 2.45, (s * l) / 2, 0.018, '#2a2a2e');
        ring(0, s * (l / 2 - 5.8), 1.8, 0, Math.PI * 2, 32);
        ring(0, s * (l / 2 - 1.6), 6.75, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI, 28);
      }
      q(-w / 2, -0.03, w / 2, 0.03, 0.02, W);
      ring(0, 0, 1.8, 0, Math.PI * 2, 32);
      if (k === 'gym') ring(0, 0, 1.7, 0, Math.PI * 2, 32);
    }
    for (const s of [-1, 1]) {
      const h = f.at(0, 0, s * (l / 2 - 1.2), s > 0 ? Math.PI : 0);
      h.add('hoop').shadow(0.5, 0.5, 0, -1.1);
      for (const x of [-0.5, 0.5]) kit.solid(h.p(x, -1.6), h.p(x, -0.6), y, y + 2.5);
      kit.solid(h.p(-0.5, -0.6), h.p(0.5, -0.6), y, y + 2.5);
    }
  }
  function gym() {
    court(kit.at(r, 0, 0), 15.2, 28.6);
    for (const s of [-1, 1]) {
      const rows = 7,
        f = kit.at(r, s * 9.6, 0, (-s * Math.PI) / 2);
      for (let i = 0; i < rows; i++)
        for (let q = -13; q < 13; q += 2)
          if (Math.abs(q + 1) > 0.9 || i > 90) f.add('bleacher', { x: q + 1, y: i * 0.38, z: -i * 0.84, s: [2, 1, 1], k: i % 2 ? GOLD : '#232327' });
      f.block(13, 2.9, 3, 0, -2.6);
      for (let q = -9; q <= 9; q += 4.5) f.add('banner', { x: q, y: 4.6, z: -5.4, s: [1.5, 2.2, 1], k: BLACK });
    }
    for (const s of [-1, 1]) {
      const f = kit.at(r, 0, s * (r.D / 2 - 0.35), s > 0 ? OUT : IN);
      for (let q = -5; q <= 5; q++) f.add('gymMat', { x: q * 1.22, y: 0.1, s: [1.2, 1.9, 1], k: q % 2 ? '#1f1f23' : GOLD });
      f.at(0, 4.4, 0)
        .box(-2.2, 0, 0, 2.2, 1.7, 0.12, BLACK)
        .at(0, 0, 0.13)
        .add('glowcube', { x: -1.4, y: 0.5, s: [0.7, 0.5, 0.01], k: [1.2, 0.35, 0.2] })
        .add('glowcube', { x: 1.4, y: 0.5, s: [0.7, 0.5, 0.01], k: [1.2, 0.35, 0.2] })
        .add('glowcube', { x: 0, y: 0.95, s: [0.9, 0.45, 0.01], k: [1.3, 0.8, 0.2] });
    }
  }
  function track() {
    const A = b.data.parts[z.part].ax,
      L = Math.hypot(A[2] - A[0], A[3] - A[1]),
      d = [(A[2] - A[0]) / L, (A[3] - A[1]) / L],
      f = kit.frame((A[0] + A[2]) / 2, y, (A[1] + A[3]) / 2, Math.atan2(-d[1], d[0])),
      oval = (w) => {
        const o = [],
          hx = L / 2 - 22,
          R = 21 - w;
        for (let i = 0; i <= 40; i++)
          o.push(f.p(hx + Math.cos(-Math.PI / 2 + (Math.PI * i) / 40) * R, Math.sin(-Math.PI / 2 + (Math.PI * i) / 40) * R));
        for (let i = 0; i <= 40; i++)
          o.push(f.p(-hx + Math.cos(Math.PI / 2 + (Math.PI * i) / 40) * R, Math.sin(Math.PI / 2 + (Math.PI * i) / 40) * R));
        return o;
      };
    if (kit.build) {
      kit.buf('darkvct').poly(oval(0), y + 0.006, true, [5.5, 1.5, 1.1]);
      kit.buf('plaster').poly(oval(6.4), y + 0.011, true, col('#9fa8ad'));
      for (let i = 0; i < 7; i++) {
        const P = oval(0.05 + i * 1.05),
          Q = oval(0.1 + i * 1.05),
          B = kit.buf('plaster');
        for (let j = 0; j < P.length; j++) {
          const e = (j + 1) % P.length;
          B.quad(
            [P[j][0], y + 0.012, P[j][1]],
            [P[e][0], y + 0.012, P[e][1]],
            [Q[e][0], y + 0.012, Q[e][1]],
            [Q[j][0], y + 0.012, Q[j][1]],
            [0, 1, 0],
            null,
            [0.85, 0.85, 0.85],
          );
        }
      }
    }
    for (const u of [-20, 0, 20]) court(f.at(u, 0, 0), 15.2, 24);
    // exercise machines along one long side
    const e = f.at(0, 0, 22.3, Math.PI);
    for (let i = -9; i <= 9; i++) {
      const c = e.p(i * 1.7, 0);
      if (!free(c[0], c[1], 1.1, 6)) continue;
      if (i % 5 === 0)
        e.at(i * 1.7, 0, 0)
          .add('dumbbells', { s: [0.8, 1, 1] })
          .block(0.72, 0.25, 0.9);
      else
        e.at(i * 1.7, 0, 0, Math.PI)
          .add('treadmill')
          .block(0.4, 0.85, 1);
    }
  }
  function gallery() {
    if (fi) {
      // studios above the museum
      grid(3.4, 3.4, 2, (u, v, i, j) => {
        if ((i + j) % 3 === 2) return tableSet(kit, kit.at(r, u, v), { k: TONE.birch, ck: '#4a4d52', load: 0.8 });
        const f = kit.at(r, u, v, kit.rnd() * 6);
        f.add('easel', { cell: CELL.poster + ((kit.rnd() * 8) | 0) }).block(0.35, 0.35, 1.5);
        f.at(0.1, 0, 1.1, Math.PI).add('stool', { k: TONE.birch, s: [1, 0.85, 1] });
      });
      return;
    }
    grid(5.2, 5, 2.4, (u, v, i, j) => {
      if ((i + j) % 3 === 2) {
        const f = kit.at(r, u, v);
        f.box(-0.35, 0, -0.35, 0.35, 1.0, 0.35, '#f4f2ee').block(0.36, 0.36, 1.4);
        kit.rnd() < 0.5
          ? f.add('tableLamp', { y: 1, k: '#8a4b2a', s: 1.2 })
          : f
              .box(-0.16, 1, -0.12, 0.16, 1.22, 0.12, '#3f4a50')
              .box(-0.06, 1.22, -0.06, 0.06, 1.62, 0.06, '#8a4b2a')
              .box(-0.2, 1.62, -0.07, 0.14, 1.74, 0.07, '#b98a3c');
        return;
      }
      const f = kit.at(r, u, v, (i + j) % 2 ? Math.PI / 2 : 0);
      f.box(-1.8, 0, -0.1, 1.8, 3, 0.1, '#f4f2ee').block(1.8, 0.1, 3);
      for (const s of [0, Math.PI])
        f.at(0, 0, 0, s)
          .at(0, 0, 0.1)
          .add('frame', { x: -0.75, y: 1.05, s: [1.1, 0.95, 1], cell: CELL.poster + ((kit.rnd() * 8) | 0), k: BLACK })
          .add('frame', { x: 0.85, y: 1.15, s: [0.75, 0.95, 1], cell: CELL.poster + ((kit.rnd() * 8) | 0), k: TONE.honey });
    });
    walls(4, 2.6, 0, (f, u, s) => {
      if (!windowAt(s, u, 1.4)) f.add('frame', { y: 1.1, s: [1.2, 0.95, 1], cell: CELL.poster + ((kit.rnd() * 8) | 0), k: BLACK });
    });
  }
}

// Delmar Archway: a walk-through vault with plaques, and a door on each side
export function archway(kit) {
  const b = kit.b,
    A = b.spec.arch,
    y = b.f0,
    zm = (A.z0 + A.z1) / 2,
    L = A.z1 - A.z0 - 0.6;
  for (const g of [-1, 1]) {
    const x = A.x + g * (A.w / 2 + 0.05),
      zd = 7.6,
      hole = [{ u0: zd - A.z0 - 0.3 - 0.85, u1: zd - A.z0 - 0.3 + 0.85, y0: y, y1: y + 2.5 }],
      p = [x - g * 0.05, A.z0 + 0.3],
      q = [x - g * 0.05, A.z1 - 0.3];
    kit.face('stone', p, q, [-g, 0], y, y + 5, col('#e6ddc8'), { holes: hole });
    kit.face('plaster', [x + g * 0.06, p[1]], [x + g * 0.06, q[1]], [g, 0], y, y + kit.CT, col(kit.S.wall), { holes: hole });
    kit.solid([x, A.z0 + 0.3], [x, zd - 0.85], y, y + 4);
    kit.solid([x, zd + 0.85], [x, A.z1 - 0.3], y, y + 4);
    const f = kit.frame(x, y, zd, (-g * Math.PI) / 2);
    for (const s of [-1, 1]) f.box(s * 0.85 - 0.09, 0, -0.14, s * 0.85 + 0.09, 2.6, 0.14, kit.S.trim, 'woodcube');
    f.box(-0.94, 2.5, -0.14, 0.94, 2.72, 0.14, kit.S.trim, 'woodbar');
    for (const v of [3, 5, 11.4, 13.2])
      kit
        .frame(x - g * 0.05, y, v, (-g * Math.PI) / 2)
        .box(-0.5, 1.3, 0, 0.5, 1.95, 0.04, '#4a3d26')
        .box(-0.45, 1.35, 0.04, 0.45, 1.9, 0.045, '#8a7245');
  }
  if (!kit.build) return;
  const B = kit.buf('stone'),
    X0 = A.x - A.w / 2,
    X1 = A.x + A.w / 2;
  B.quad(
    [X0, y + 0.01, A.z0],
    [X1, y + 0.01, A.z0],
    [X1, y + 0.01, A.z1],
    [X0, y + 0.01, A.z1],
    [0, 1, 0],
    [0, 0, A.w, 0, A.w, L, 0, L],
    [0.86, 0.72, 0.64],
  );
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * i) / n,
      c = (Math.PI * (i + 1)) / n,
      P = (t, z) => [A.x + (Math.cos(t) * A.w) / 2, y + 2.9 + Math.sin(t) * 1.85, z],
      m = (a + c) / 2;
    B.quad(
      P(a, A.z0 + 0.3),
      P(c, A.z0 + 0.3),
      P(c, A.z1 - 0.3),
      P(a, A.z1 - 0.3),
      [-Math.cos(m), -Math.sin(m), 0],
      [0, a * 2, 0, c * 2, L, c * 2, L, a * 2],
      col('#e2dac6'),
    );
  }
  for (const z of [zm - 4, zm + 4])
    kit
      .frame(A.x, y + 4.72, z)
      .add('pendant', { s: 1.3 })
      .box(-0.14, -1.25, -0.14, 0.14, -0.85, 0.14, [1, 0.85, 0.55], 'glowcube');
}
