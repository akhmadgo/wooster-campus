// Building exteriors: walls with real window openings, stone trim, roofs, gables, turrets, steps.
import { Buf, col, shade, inPoly } from './geo.js';

const DOOR = col('#5b3a26'),
  DARK = col('#23262a'),
  GLASS = col('#9fb4bd'),
  FRAME = col('#38342f'),
  STEP = col('#cfc8b8');
const ex = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

// Wall segments with their openings. Shared by the outside and the inside of the walls.
export function openings(b) {
  const S = b.spec,
    D = b.data,
    segs = [];
  for (const [x0, z0, x1, z1, y0, y1, own] of D.w) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      d = [(x1 - x0) / L, (z1 - z0) / L];
    segs.push({ a: [x0, z0], b: [x1, z1], d, n: [d[1], -d[0]], L, y0, y1, own, open: [] });
  }
  const near = (p, n, max) => {
    let best = null,
      bd = max;
    for (const s of segs) {
      if (s.y0 != null) continue;
      if (n && s.n[0] * n[0] + s.n[1] * n[1] < 0.9) continue;
      const u = (p[0] - s.a[0]) * s.d[0] + (p[1] - s.a[1]) * s.d[1];
      if (u < 0.2 || u > s.L - 0.2) continue;
      const q = Math.abs((p[0] - s.a[0]) * s.n[0] + (p[1] - s.a[1]) * s.n[1]);
      if (q < bd) {
        bd = q;
        best = { s, u };
      }
    }
    return best;
  };
  const add = (s, o) => {
    o.u = Math.max(o.w / 2 + 0.12, Math.min(s.L - o.w / 2 - 0.12, o.u));
    if (s.L < o.w + 0.3 || s.open.some((q) => q.floor === o.floor && Math.abs(q.u - o.u) < (q.w + o.w) / 2 + 0.22)) return false;
    s.open.push(o);
    return true;
  };
  const H = b.h,
    dh = Math.min(2.35, H - 0.45);
  if (S.arch)
    for (const z of [S.arch.z0, S.arch.z1]) {
      const q = near([S.arch.x, z], null, 1);
      if (!q) continue;
      add(q.s, { u: q.u, w: S.arch.w, y0: b.f0, y1: b.f0 + S.arch.h, floor: 0, type: 'arch' });
      q.s.done = 1;
      for (const g of [-1, 1]) {
        add(q.s, { u: q.u + g * 1.85, w: 2.5, y0: D.g + 8.1, y1: D.g + 11.4, floor: 5, type: 'win' });
        add(q.s, { u: q.u + g * 1.85, w: 2.5, y0: D.g + 13, y1: D.g + 16.3, floor: 6, type: 'win' });
        add(q.s, { u: q.u + g * 4.55, w: 1, y0: b.f0 + 1, y1: b.f0 + 3.4, floor: 0, type: 'win' });
      }
    }
  for (const q of b.doorAt) {
    const m = near(q.p, q.n, 2.4);
    if (!m) continue;
    const o = {
      u: m.u,
      w: q.w,
      y0: b.f0,
      y1: b.f0 + (q.w > 2.2 ? Math.min(2.7, H - 0.5) : dh),
      floor: 0,
      type: 'door',
      glass: q.glass,
      closed: q.closed,
      main: q.main,
    };
    if (add(m.s, o)) {
      o.seg = m.s;
      b.doors.push(o);
    }
  }
  const wh = (k, y) => {
    const s = b.spec;
    if (k === 'b') return [y + H - 1.35, y + H - 0.65];
    if (s.wide) return [y + 1.05, y + 3.85];
    if (k === 'S') return [y + 0.95, y + Math.min(2.3, H - 0.5)];
    return H > 4 ? [y + 0.9, y + H - 1] : [y + 0.85, y + Math.min(2.35, H - 0.42)];
  };
  for (const w of b.winAt) {
    const m = near(w.p, w.n, 0.75);
    if (!m) continue;
    const [y0, y1] = wh(w.k, w.y);
    if (y1 > m.s.y1 - 0.2) continue;
    add(m.s, { u: m.u, w: w.w, y0, y1, floor: w.floor, type: 'win' });
  }
  // Everything the plans do not cover gets regular bays.
  const gp = [S.glassPart, ...(S.glassParts || [])],
    covered = (s, u) =>
      b.wings.some((w) => {
        if (w.part !== s.own) return false;
        const x = s.a[0] + s.d[0] * u - w.a[0],
          z = s.a[1] + s.d[1] * u - w.a[1],
          t = x * w.d[0] + z * w.d[1],
          q = Math.abs(x * w.n[0] + z * w.n[1]);
        return t > w.t0 - 0.2 && t < w.t1 + 0.2 && q > w.hw - 0.6;
      });
  for (const s of segs) {
    if (s.y0 != null || s.L < 1.6 || s.done) continue;
    const glass = gp.includes(s.own),
      P = D.parts[s.own];
    let sty = S.wide
      ? { w: 2.6, sp: 5.4, a: 1.05, b: 3.85 }
      : S.slits
        ? { w: 0.5, sp: 6.5, a: 0.8, b: 5 }
        : S.tall
          ? { w: 1.5, sp: 3.5, a: 1.4, b: 6 }
          : S.wideWin
            ? { w: 2.6, sp: 4, a: 0.7, b: 2.7 }
            : S.modern
              ? { w: 2.1, sp: 3.3, a: 0.8, b: 2.7 }
              : S.big
                ? { w: 1.7, sp: 3.4, a: 0.85, b: Math.min(3.2, H - 0.6) }
                : { w: 1.25, sp: 3.2, a: 0.85, b: Math.min(2.35, H - 0.42) };
    if (glass) sty = { w: 1.7, sp: 1.95, a: 0.25, b: H - 0.35, glass: 1 };
    if (S.glassWall && s.own === 2 && s.n[1] > 0.5) sty = { w: 4.4, sp: 5, a: 0.4, b: 6.4, glass: 1 };
    if (S.blank && !glass) continue;
    const n = Math.floor(s.L / sty.sp) || (s.L > sty.w + 0.8 ? 1 : 0),
      fl = Math.max(1, Math.min(b.enter ? b.n : 9, Math.floor((P.e - b.f0 + 0.25) / H)));
    for (let f = 0; f < fl; f++)
      for (let i = 0; i < n; i++) {
        const u = (s.L * (i + 0.5)) / n;
        if (covered(s, u)) continue;
        const y0 = b.f0 + f * H + sty.a,
          y1 = Math.min(b.f0 + f * H + Math.min(sty.b, H - 0.3), s.y1 - 0.35);
        if (y1 - y0 < 0.6) continue;
        add(s, { u, w: sty.w, y0, y1, floor: f, type: 'win', glass: sty.glass });
      }
  }
  for (const r of b.solos)
    if (r.attic)
      for (const w of b.wings)
        for (const t of [0, w.L]) {
          const p = w.at(t, 0);
          if (Math.hypot(p[0] - r.c[0], p[1] - r.c[1]) > 2) continue;
          for (const s of segs) {
            const u = (p[0] - s.a[0]) * s.d[0] + (p[1] - s.a[1]) * s.d[1],
              q = Math.abs((p[0] - s.a[0]) * s.n[0] + (p[1] - s.a[1]) * s.n[1]);
            if (s.y0 != null && q < 0.5 && u > 0.6 && u < s.L - 0.6) s.open.push({ u, w: 1.05, y0: s.y0, y1: r.y + 2.14, floor: 9, type: 'gap' });
          }
        }
  for (const s of segs) s.open.sort((p, q) => p.u - q.u);
  b.segs = segs;
}

// Fill a wall rectangle around its openings. Calls put(u0,u1,y0,y1) for each solid piece.
export function solidPieces(b, s, yLow, yTop, put) {
  const cuts = [yLow];
  for (let f = 0; f <= b.n + 8; f++) {
    const y = b.f0 + f * b.h;
    if (y > yLow + 0.05 && y < yTop - 0.05) cuts.push(y);
  }
  cuts.push(yTop);
  for (let i = 0; i < cuts.length - 1; i++) {
    const y0 = cuts[i],
      y1 = cuts[i + 1],
      ops = s.open.filter((o) => o.y0 < y1 - 0.01 && o.y1 > y0 + 0.01);
    let u = 0;
    for (const o of ops) {
      const a = o.u - o.w / 2,
        c = o.u + o.w / 2;
      if (a > u) put(u, a, y0, y1);
      if (o.y0 > y0) put(a, c, y0, o.y0);
      if (o.y1 < y1) put(a, c, o.y1, y1);
      u = Math.max(u, c);
    }
    if (u < s.L) put(u, s.L, y0, y1);
  }
}

export function exterior(b, groundAt) {
  const S = b.spec,
    D = b.data,
    M = { brick: new Buf(), trim: new Buf(), roof: new Buf(), glass: new Buf(), lit: new Buf(), dark: new Buf(), floor: new Buf() };
  const BR = col(S.brick),
    TR = col(S.trim),
    RF = col(S.roof),
    low = D.g - 5,
    seed = (D.g * 97) % 1;
  let rnd = 0;
  const rand = () => (rnd = (rnd * 16807 + 11 + seed * 1000) % 2147483647) / 2147483647;
  const wallB = S.concrete ? M.trim : M.brick;
  const at = (s, u, y, off = 0) => [s.a[0] + s.d[0] * u + s.n[0] * off, y, s.a[1] + s.d[1] * u + s.n[1] * off],
    N = (s) => [s.n[0], 0, s.n[1]];
  const rect = (buf, s, u0, u1, y0, y1, off, k, sc = [1.6, 1.2]) =>
    buf.quad(
      at(s, u0, y0, off),
      at(s, u1, y0, off),
      at(s, u1, y1, off),
      at(s, u0, y1, off),
      N(s),
      [u0 / sc[0], y0 / sc[1], u1 / sc[0], y0 / sc[1], u1 / sc[0], y1 / sc[1], u0 / sc[0], y1 / sc[1]],
      k,
    );
  const bar = (buf, s, u0, u1, y0, y1, o0, o1, k) => {
    const m = at(s, (u0 + u1) / 2, 0, (o0 + o1) / 2);
    buf.box(m[0], m[2], s.d, (u1 - u0) / 2, Math.abs(o1 - o0) / 2, y0, y1, k);
  };
  for (const s of b.segs) {
    const P = D.parts[s.own],
      y0 = s.y0 ?? low;
    solidPieces(b, s, y0, s.y1, (a, c, p, q) => rect(wallB, s, a, c, p, q, 0, BR, S.concrete ? [2.5, 2.5] : [1.6, 1.2]));
    if (s.y0 == null && !S.concrete) bar(M.trim, s, 0, s.L, b.f0 - 0.32, b.f0 - 0.12, 0, 0.07, TR); // water table
    for (const o of s.open) {
      if (o.type === 'gap') continue;
      const a = o.u - o.w / 2,
        c = o.u + o.w / 2,
        dep = -0.3,
        tw = S.big || S.wide || S.gothic ? 0.2 : 0.13;
      for (const [p, q, r2, t, n] of [
        [[a, o.y0], [a, o.y1], 0, 0, 1],
        [[c, o.y0], [c, o.y1], 0, 0, -1],
      ])
        M.trim.quad(
          at(s, p[0], p[1], 0),
          at(s, q[0], q[1], 0),
          at(s, q[0], q[1], dep),
          at(s, p[0], p[1], dep),
          [s.d[0] * n, 0, s.d[1] * n],
          null,
          TR,
        );
      M.trim.quad(at(s, a, o.y1, 0), at(s, c, o.y1, 0), at(s, c, o.y1, dep), at(s, a, o.y1, dep), [0, -1, 0], null, shade(TR, 0.8));
      M.trim.quad(at(s, a, o.y0, 0), at(s, c, o.y0, 0), at(s, c, o.y0, dep), at(s, a, o.y0, dep), [0, 1, 0], null, TR);
      if (o.type === 'arch') {
        arch(M, s, o, at, N, TR, BR);
        continue;
      }
      bar(M.trim, s, a - tw, a, o.y0 - (o.type === 'win' ? 0.16 : 0), o.y1 + tw, 0, 0.05, TR);
      bar(M.trim, s, c, c + tw, o.y0 - (o.type === 'win' ? 0.16 : 0), o.y1 + tw, 0, 0.05, TR);
      bar(M.trim, s, a, c, o.y1, o.y1 + tw, 0, 0.05, TR);
      if (o.type === 'win') {
        bar(M.trim, s, a - tw - 0.04, c + tw + 0.04, o.y0 - 0.16, o.y0, 0, 0.1, TR);
        rect(rand() < 0.42 ? M.lit : M.glass, s, a, c, o.y0, o.y1, -0.13, GLASS);
        const nv = Math.max(1, Math.round(o.w / (S.wide ? 0.68 : 0.85))),
          F = S.wide || S.gothic ? TR : FRAME,
          fw = S.wide ? 0.05 : 0.028;
        for (let i = 0; i <= nv; i++) {
          const u = a + ((c - a) * i) / nv,
            big = S.wide && i === nv / 2;
          bar(M.dark, s, Math.max(a, u - fw * (big ? 2.4 : 1)), Math.min(c, u + fw * (big ? 2.4 : 1)), o.y0, o.y1, -0.16, -0.06, F);
        }
        const hy = o.y0 + (o.y1 - o.y0) * (S.wide ? 0.62 : 0.5);
        for (const y of [o.y0 + 0.03, hy, o.y1 - 0.03]) bar(M.dark, s, a, c, y - 0.028, y + 0.028, -0.15, -0.08, F);
        if (S.shutters)
          for (const g of [-1, 1]) bar(M.dark, s, g < 0 ? a - 0.5 : c + 0.1, g < 0 ? a - 0.1 : c + 0.5, o.y0, o.y1, 0, 0.07, col(S.shutters));
      } else {
        if (S.big || S.gothic || S.trim) bar(M.trim, s, a - 0.5, c + 0.5, o.y1 + 0.13, o.y1 + 0.42, 0, 0.22, TR);
        if (o.closed) {
          rect(M.dark, s, a, c, o.y0, o.y1, -0.12, DOOR);
          bar(M.dark, s, o.u - 0.02, o.u + 0.02, o.y0, o.y1, -0.14, -0.08, DARK);
        }
        stoop(b, M, s, o, at, groundAt);
      }
    }
    if (s.y1 >= P.e - 0.06 && P.t === 'flat' && s.L > 0.3) {
      bar(M.trim, s, 0, s.L, s.y1 - 0.05, s.y1 + 0.28, -0.3, 0.12, TR);
      if (P.par) {
        bar(wallB, s, 0, s.L, s.y1 + 0.28, s.y1 + 0.75, -0.28, 0.04, BR);
        const n = Math.max(1, Math.round(s.L / 2.1));
        for (let i = 0; i < n; i++) {
          const u = (s.L * (i + 0.5)) / n;
          bar(wallB, s, u - 0.55, u + 0.55, s.y1 + 0.75, s.y1 + 1.4, -0.28, 0.04, BR);
          bar(M.trim, s, u - 0.6, u + 0.6, s.y1 + 1.4, s.y1 + 1.52, -0.32, 0.09, TR);
        }
      }
    } else if (s.y1 >= P.e - 0.06) bar(M.trim, s, 0, s.L, s.y1 - 0.3, s.y1 - 0.1, 0, 0.09, TR);
  }
  for (const P of D.parts) roof(b, M, P, RF, TR, BR, wallB);
  for (const g of S.gables || []) gable(b, M, g, RF, TR, BR);
  for (const [pi, sd, n, w] of S.roofDormers || [])
    for (let i = 0; i < n; i++) dormer(D.parts[pi], M, sd === 'P' ? 1 : -1, (i + 0.5) / n, w, RF, TR, BR);
  for (const [x, z, r, h, slim] of S.turrets || []) turret(b, M, x, z, r, h, slim, TR, BR);
  if (S.portico) portico(b, M, S.portico, TR, groundAt);
  if (S.chimney) {
    const [x, z] = S.chimney,
      g = groundAt(x, z);
    M.brick.prism(x, z, 2.5, g - 1, g + 54, 20, BR, { r1: 1.6, s: 1.4 });
    M.trim.prism(x, z, 1.95, g + 54, g + 55.4, 20, TR);
  }
  if (S.colonnade) {
    const [x0, z0, x1, z1] = S.colonnade;
    for (let i = 0; i <= 7; i++) {
      const x = x0 + ((x1 - x0) * i) / 7;
      M.brick.box(x, z0 - 0.55, [1, 0], 0.42, 0.75, D.g - 2, D.parts[1].e - 1.6, BR, 1.4);
    }
    for (let i = 0; i < 7; i++)
      M.glass.quad(
        [x0 + ((x1 - x0) * i) / 7, D.g - 1, z0 - 0.05],
        [x0 + ((x1 - x0) * (i + 1)) / 7, D.g - 1, z0 - 0.05],
        [x0 + ((x1 - x0) * (i + 1)) / 7, D.parts[1].e - 1.8, z0 - 0.05],
        [x0 + ((x1 - x0) * i) / 7, D.parts[1].e - 1.8, z0 - 0.05],
        [0, 0, -1],
        null,
        GLASS,
      );
    M.brick.box((x0 + x1) / 2, z0 - 0.75, [1, 0], (x1 - x0) / 2 + 0.5, 1.05, D.parts[1].e - 1.7, D.parts[1].e + 0.5, BR, 1.4);
  }
  return M;
}

function stoop(b, M, s, o, at, groundAt) {
  const w = o.w / 2 + 0.55,
    land = 1.5,
    f = b.f0;
  let run = 0,
    g = 0;
  for (let i = 0; i < 6; i++) {
    const e = at(s, o.u, 0, land + run);
    g = groundAt(e[0], e[2]);
    run = Math.max(0, f - g) * 2.05;
  }
  const m = at(s, o.u, 0, land / 2 - 0.1);
  M.trim.box(m[0], m[2], s.d, w, land / 2 + 0.1, f - 4, f - 0.015, STEP, 1.5);
  const n = Math.max(0, Math.round((f - g) / 0.165)),
    st = n ? run / n : 0;
  for (let i = 0; i < n; i++) {
    const q = at(s, o.u, 0, land + st * (i + 0.5));
    M.trim.box(q[0], q[2], s.d, w, st / 2 + 0.01, f - 4, f - 0.015 - ((i + 1) * (f - g)) / (n + 0.5), STEP, 1.5);
  }
  if (n > 2)
    for (const sg of [-1, 1]) {
      // rails
      const p = at(s, o.u + sg * (w - 0.08), f + 0.95, 0.1),
        q = at(s, o.u + sg * (w - 0.08), f + 0.95, land),
        r = at(s, o.u + sg * (w - 0.08), g + 0.95, land + run);
      M.dark.beam(p, q, 0.05, DARK);
      M.dark.beam(q, r, 0.05, DARK);
      for (const [a, y] of [
        [p, f],
        [q, f],
        [r, g],
      ])
        M.dark.beam([a[0], y - 0.1, a[2]], a, 0.05, DARK);
    }
  const c = at(s, o.u, 0, 0);
  b.ramps.push({ c: [c[0], c[2]], d: s.d, n: s.n, w, land, run, y0: f, y1: g });
}

function arch(M, s, o, at, N, TR, BR) {
  // four-centred Tudor arch filling the top of a rectangular opening
  const hw = o.w / 2,
    sp = o.y1 - 1.9,
    n = 14,
    pt = (t) => {
      const x = Math.abs(t);
      return sp + 1.9 * Math.pow(1 - Math.pow(x, 2.6), 0.56) * (1 - 0.06 * x);
    },
    nm = N(s);
  for (let i = 0; i < n * 2; i++) {
    const a = -1 + i / n,
      c = a + 1 / n;
    for (const off of [0, -0.3])
      M.trim.quad(
        at(s, o.u + a * hw, pt(a), off),
        at(s, o.u + c * hw, pt(c), off),
        at(s, o.u + c * hw, o.y1, off),
        at(s, o.u + a * hw, o.y1, off),
        off ? nm.map((v) => -v) : nm,
        null,
        TR,
      );
    M.trim.quad(
      at(s, o.u + a * hw, pt(a), 0),
      at(s, o.u + c * hw, pt(c), 0),
      at(s, o.u + c * hw, pt(c), -0.3),
      at(s, o.u + a * hw, pt(a), -0.3),
      [0, -1, 0],
      null,
      shade(TR, 0.85),
    );
    for (const [k, o2] of [
      [1.1, 0.16],
      [1.2, 0.08],
    ])
      M.trim.beam(at(s, o.u + a * hw * k, pt(a) + (k - 1) * 1.6, o2), at(s, o.u + c * hw * k, pt(c) + (k - 1) * 1.6, o2), 0.2, TR);
  }
  for (const g of [-1, 1])
    for (const [k, o2] of [
      [1.1, 0.16],
      [1.2, 0.08],
    ]) {
      const p = at(s, o.u + g * hw * k, 0, o2);
      M.trim.box(p[0], p[2], s.d, 0.1, 0.1, o.y0 - 0.3, sp + 0.2, TR);
    }
  const t = at(s, o.u, 0, 0.09);
  M.trim.box(t[0], t[2], s.d, hw * 1.42, 0.09, o.y1 + 0.42, o.y1 + 0.66, TR);
  for (const g of [-1, 1]) {
    const p = at(s, o.u + g * hw * 1.38, 0, 0.09);
    M.trim.box(p[0], p[2], s.d, 0.12, 0.09, o.y0 - 0.3, o.y1 + 0.5, TR);
  }
}

const frame = (P) => {
  const [ax, az, bx, bz, hw] = P.ax,
    L = Math.hypot(bx - ax, bz - az),
    d = [(bx - ax) / L, (bz - az) / L],
    n = [-d[1], d[0]];
  return { L, hw, d, n, at: (t, s, y) => [ax + d[0] * t + n[0] * s, y, az + d[1] * t + n[1] * s] };
};
function roof(b, M, P, RF, TR, BR, wallB) {
  if (P.t === 'flat') {
    M.roof.poly(P.p, P.e, true, shade(RF, b.spec.roof < '#a' ? 1.1 : 1), 6);
    return;
  }
  if (P.t === 'stand') {
    const F = frame(P),
      n = 12;
    for (let i = 0; i < n; i++) {
      const s = F.hw * (1 - (2 * i) / n) * -1;
      const a = F.at(F.L / 2, -(s - F.hw / n), 0);
      M.trim.box(a[0], a[2], F.d, F.L / 2, F.hw / n, b.data.g - 1, b.data.g + 1 + i * 0.42, TR, 2);
    }
    return;
  }
  const F = frame(P),
    { L, hw, d, n } = F,
    E = P.e,
    R = P.r,
    k = (R - E) / hw,
    o = 0.4,
    hip = P.t === 'hip',
    i = hip ? Math.min(hw * (P.ins || 1), L / 2 - 0.05) : 0,
    e0 = hip ? -o : -0.12,
    e1 = L - e0,
    sl = Math.hypot(hw, R - E);
  for (const s of [1, -1]) {
    const nn = [n[0] * s * k, 1, n[1] * s * k],
      q = Math.hypot(...nn);
    nn.forEach((v, j) => (nn[j] /= q));
    M.roof.quad(
      F.at(e0, s * (hw + o), E - k * o),
      F.at(e1, s * (hw + o), E - k * o),
      F.at(L - i, 0, R),
      F.at(i, 0, R),
      nn,
      [0, 0, L / 3, 0, (L - i) / 3, sl / 3, i / 3, sl / 3],
      RF,
    );
    M.dark.beam(F.at(e0, s * (hw + o - 0.05), E - k * o - 0.04), F.at(e1, s * (hw + o - 0.05), E - k * o - 0.04), 0.14, shade(TR, 0.55));
  }
  for (const [t, sg] of [
    [0, -1],
    [L, 1],
  ]) {
    if (hip) {
      const kk = (R - E) / i,
        nn = [d[0] * sg * kk, 1, d[1] * sg * kk],
        q = Math.hypot(...nn);
      M.roof.tri(
        F.at(t + sg * o, hw + o, E - k * o),
        F.at(t + sg * o, -hw - o, E - k * o),
        F.at(t - sg * i, 0, R),
        nn.map((v) => v / q),
        [0, 0, (2 * hw) / 3, 0, hw / 3, sl / 3],
        RF,
      );
    } else {
      M.brick.tri(
        F.at(t, hw, E),
        F.at(t, -hw, E),
        F.at(t, 0, R),
        [d[0] * sg, 0, d[1] * sg],
        [0, E / 1.2, (2 * hw) / 1.6, E / 1.2, hw / 1.6, R / 1.2],
        BR,
      );
      for (const s of [1, -1]) M.trim.beam(F.at(t + sg * 0.02, s * (hw + 0.1), E - 0.05), F.at(t + sg * 0.02, 0, R + 0.2), 0.34, TR);
      if (R - E > 3) win(M, F, t, 0, E + (R - E) * 0.22, 1.1, Math.min(1.5, (R - E) * 0.35), d, sg, TR);
      if (R - E > 4 && b.spec.year) {
        const c = F.at(t - sg * 0.9, 0, 0);
        M.brick.box(c[0], c[2], d, 0.55, 0.95, R - 1.2, R + 1.7, BR, 1.4);
        M.trim.box(c[0], c[2], d, 0.65, 1.05, R + 1.7, R + 1.9, TR);
      }
    }
  }
}
function win(M, F, t, s, y, w, h, d, sg, TR) {
  const c = F.at(t + d[0] * 0 + sg * 0.04, s, 0),
    p = [-d[1], d[0]];
  M.trim.box(c[0], c[2], p, w / 2 + 0.14, 0.05, y - 0.14, y + h + 0.14, TR);
  const e = F.at(t + sg * 0.1, s, 0);
  M.glass.quad(
    [e[0] - (p[0] * w) / 2, y, e[2] - (p[1] * w) / 2],
    [e[0] + (p[0] * w) / 2, y, e[2] + (p[1] * w) / 2],
    [e[0] + (p[0] * w) / 2, y + h, e[2] + (p[1] * w) / 2],
    [e[0] - (p[0] * w) / 2, y + h, e[2] - (p[1] * w) / 2],
    [d[0] * sg, 0, d[1] * sg],
    null,
    GLASS,
  );
  M.dark.box(e[0], e[2], p, 0.025, 0.03, y, y + h, FRAME);
  M.dark.box(e[0], e[2], p, w / 2, 0.03, y + h / 2 - 0.025, y + h / 2 + 0.025, FRAME);
}

function gable(b, M, [pi, sd, f, w, h], RF, TR, BR) {
  // cross gable flush with the wall below
  const P = b.data.parts[pi],
    F = frame(P),
    s = sd === 'P' ? 1 : -1,
    E = P.e,
    R = P.r ?? E,
    k = (R - E) / F.hw;
  h = Math.min(h, R - E - 0.25);
  const t = F.L * f,
    si = s * (F.hw - h / k),
    so = s * (F.hw + 0.06),
    n = [F.n[0] * s, 0, F.n[1] * s];
  M.brick.tri(
    F.at(t - w / 2, so, E - 0.35),
    F.at(t + w / 2, so, E - 0.35),
    F.at(t, so, E + h),
    n,
    [0, E / 1.2, w / 1.6, E / 1.2, w / 3.2, (E + h) / 1.2],
    BR,
  );
  for (const g of [-1, 1]) {
    const nn = [F.d[0] * g * h, w / 2, F.d[1] * g * h],
      q = Math.hypot(...nn);
    M.roof.tri(
      F.at(t + (g * w) / 2, so, E - 0.02),
      F.at(t, so, E + h),
      F.at(t, si, E + h),
      nn.map((v) => v / q),
      [0, 0, 0.6, h / 3, 2, h / 3],
      RF,
    );
    M.trim.beam(F.at(t + g * (w / 2 + 0.12), so + s * 0.05, E - 0.1), F.at(t, so + s * 0.05, E + h + 0.18), 0.26, TR);
  }
  if (h > 2.4)
    win(
      M,
      { at: (a, c, y) => F.at(t + c, so + s * a, y) },
      0,
      0,
      E + 0.25,
      Math.min(1.1, w * 0.3),
      Math.min(1.35, h * 0.42),
      [F.n[0] * s, F.n[1] * s],
      1,
      TR,
    );
}
function dormer(P, M, s, f, w, RF, TR, BR) {
  const F = frame(P),
    k = (P.r - P.e) / F.hw,
    t = F.L * f,
    so = F.hw * 0.84,
    y0 = P.e + (F.hw - so) * k,
    h = 1.35,
    g = 0.8,
    si = so - h / k,
    sr = so - (h + g) / k,
    n = [F.n[0] * s, 0, F.n[1] * s];
  M.trim.quad(
    F.at(t - w / 2, s * so, y0 - 0.1),
    F.at(t + w / 2, s * so, y0 - 0.1),
    F.at(t + w / 2, s * so, y0 + h),
    F.at(t - w / 2, s * so, y0 + h),
    n,
    null,
    TR,
  );
  M.trim.tri(F.at(t - w / 2, s * so, y0 + h), F.at(t + w / 2, s * so, y0 + h), F.at(t, s * so, y0 + h + g), n, null, TR);
  for (const q of [-1, 1]) {
    M.roof.tri(
      F.at(t + (q * w) / 2, s * so, y0 - 0.1),
      F.at(t + (q * w) / 2, s * so, y0 + h),
      F.at(t + (q * w) / 2, s * si, y0 + h),
      [F.d[0] * q, 0, F.d[1] * q],
      null,
      shade(RF, 0.9),
    );
    const nn = [F.d[0] * q * g, w / 2, F.d[1] * q * g],
      l = Math.hypot(...nn);
    M.roof.quad(
      F.at(t + q * (w / 2 + 0.15), s * (so + 0.2), y0 + h - 0.12),
      F.at(t, s * (so + 0.2), y0 + h + g + 0.04),
      F.at(t, s * sr, y0 + h + g + 0.04),
      F.at(t + q * (w / 2 + 0.15), s * si, y0 + h - 0.12),
      nn.map((v) => v / l),
      null,
      RF,
    );
  }
  win(M, { at: (a, c, y) => F.at(t + c, s * (so + a), y) }, 0, 0, y0 + 0.15, w * 0.62, h - 0.25, [F.n[0] * s, F.n[1] * s], 1, TR);
}
function turret(b, M, x, z, r, h, slim, TR, BR) {
  const g = b.data.g,
    top = g + h;
  M.brick.prism(x, z, r, g - 3, top, 8, BR, { s: 1.4 });
  for (const y of slim ? [g + 6, g + 13.2, top - 2.2, top] : [g + 3.6, g + 7, g + 10.2, top]) M.trim.prism(x, z, r + 0.14, y, y + 0.28, 8, TR);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 4,
      c = [x + Math.cos(a) * r * 0.93, z + Math.sin(a) * r * 0.93],
      e = [-Math.sin(a), Math.cos(a)];
    M.brick.box(c[0], c[1], e, r * 0.24, 0.16, top + 0.28, top + 1.15, BR, 1.4);
    M.trim.box(c[0], c[1], e, r * 0.27, 0.2, top + 1.15, top + 1.27, TR);
    if (!slim)
      for (const y of [g + 1.4, g + 4.6, g + 7.8, g + 11.4]) {
        if (y + 1.7 > top) continue;
        const p = [x + Math.cos(a) * (r * 0.925), z + Math.sin(a) * (r * 0.925)];
        M.trim.box(p[0], p[1], e, 0.44, 0.06, y - 0.12, y + 1.72, TR);
        const q = [p[0] + Math.cos(a) * 0.08, p[1] + Math.sin(a) * 0.08];
        M.glass.quad(
          [q[0] - e[0] * 0.32, y, q[1] - e[1] * 0.32],
          [q[0] + e[0] * 0.32, y, q[1] + e[1] * 0.32],
          [q[0] + e[0] * 0.32, y + 1.6, q[1] + e[1] * 0.32],
          [q[0] - e[0] * 0.32, y + 1.6, q[1] - e[1] * 0.32],
          [Math.cos(a), 0, Math.sin(a)],
          null,
          GLASS,
        );
      }
  }
}
function portico(b, M, [x0, z0, x1, z1], TR, groundAt) {
  const f = b.f0,
    top = b.data.parts[1].e,
    W = col('#f3efe4');
  M.trim.box((x0 + x1) / 2, (z0 + z1) / 2, [1, 0], (x1 - x0) / 2, (z1 - z0) / 2, f - 4, f - 0.015, STEP, 1.5);
  for (let i = 0; i < 4; i++) {
    const x = x0 + 0.6 + ((x1 - x0 - 1.2) * i) / 3;
    M.trim.prism(x, z1 - 0.6, 0.36, f, top - 0.9, 18, W, { r1: 0.3 });
    M.trim.box(x, z1 - 0.6, [1, 0], 0.46, 0.46, f, f + 0.2, W);
    M.trim.box(x, z1 - 0.6, [1, 0], 0.42, 0.42, top - 1.05, top - 0.85, W);
  }
  M.trim.box((x0 + x1) / 2, (z0 + z1) / 2, [1, 0], (x1 - x0) / 2 + 0.15, (z1 - z0) / 2 + 0.15, top - 0.9, top + 0.1, W);
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12;
    M.dark.box(x, z1, [1, 0], 0.03, 0.03, top + 0.1, top + 1, col('#1f5b57'));
  }
  M.dark.beam([x0, top + 1, z1], [x1, top + 1, z1], 0.08, col('#1f5b57'));
  b.ramps = b.ramps.filter((r) => r.n[1] < 0.5);
  const zc = z1;
  let run = 0,
    g = 0;
  for (let i = 0; i < 6; i++) {
    g = groundAt((x0 + x1) / 2, zc + run);
    run = Math.max(0, f - g) * 2;
  }
  const n = Math.round((f - g) / 0.165);
  for (let i = 0; i < n; i++)
    M.trim.box(
      (x0 + x1) / 2,
      zc + (run * (i + 0.5)) / n,
      [1, 0],
      2.4,
      run / n / 2 + 0.01,
      f - 4,
      f - 0.015 - ((i + 1) * (f - g)) / (n + 0.5),
      STEP,
      1.5,
    );
  b.ramps.push({ c: [(x0 + x1) / 2, z0], d: [1, 0], n: [0, 1], w: (x1 - x0) / 2, land: z1 - z0, run: 0, y0: f, y1: f });
  b.ramps.push({ c: [(x0 + x1) / 2, z1], d: [1, 0], n: [0, 1], w: 2.4, land: 0, run, y0: f, y1: g });
}

// Neighbourhood houses: simple volumes with painted-on windows, merged together.
export function houses(list, groundAt) {
  const M = { wall: new Buf(), roof: new Buf(), glass: new Buf() },
    pal = ['#e9e6de', '#d8d2c4', '#b9c0bd', '#c9b48f', '#9c5b46', '#cfd6d8', '#a9a08f', '#8a4a3a', '#dfd3b4'],
    rp = ['#54524f', '#6a5648', '#4a5057', '#73685c', '#5b4a44'];
  list.forEach((D, q) => {
    const K = col(pal[(q * 7) % pal.length]),
      RF = col(rp[(q * 3) % rp.length]),
      H = 2.8;
    for (const [x0, z0, x1, z1, y0, y1] of D.w) {
      const L = Math.hypot(x1 - x0, z1 - z0),
        d = [(x1 - x0) / L, (z1 - z0) / L],
        n = [d[1], 0, -d[0]],
        lo = y0 ?? D.g - 3;
      M.wall.quad([x0, lo, z0], [x1, lo, z1], [x1, y1, z1], [x0, y1, z0], n, [0, lo / 3, L / 3, lo / 3, L / 3, y1 / 3, 0, y1 / 3], K);
      if (y0 == null && L > 2.6)
        for (let f = 0; f < Math.min(3, Math.floor((y1 - D.g + 0.6) / H)); f++)
          for (let i = 0, m = Math.floor(L / 3.1) || 1; i < m; i++) {
            const u = (L * (i + 0.5)) / m,
              y = D.g + 0.5 + f * H + 0.8,
              w = 0.5,
              P = (a, h, o) => [x0 + d[0] * a + n[0] * o, h, z0 + d[1] * a + n[2] * o];
            if (y + 1.3 > y1) continue;
            M.wall.quad(
              P(u - w - 0.1, y - 0.1, 0.03),
              P(u + w + 0.1, y - 0.1, 0.03),
              P(u + w + 0.1, y + 1.4, 0.03),
              P(u - w - 0.1, y + 1.4, 0.03),
              n,
              null,
              col('#f1efe8'),
            );
            M.glass.quad(P(u - w, y, 0.06), P(u + w, y, 0.06), P(u + w, y + 1.3, 0.06), P(u - w, y + 1.3, 0.06), n, null, GLASS);
          }
    }
    for (const P of D.parts)
      roof(
        { data: D, spec: { roof: '#888' } },
        { roof: M.roof, brick: M.wall, trim: M.wall, dark: M.wall, glass: M.glass },
        P,
        RF,
        col('#e4e1d8'),
        K,
        M.wall,
      );
  });
  return M;
}
