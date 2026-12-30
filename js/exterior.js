// Building exteriors: walls with real window openings, stone trim, roofs, gables, turrets, steps.
// What each facade looks like is described in facades.js; this file turns that into geometry.
import { Buf, col, shade } from './geo.js';
import { B } from './plans.js';
import { FACADES, STYLES } from './facades.js';
import { trimPlan } from './library-plans.js';
import { terrace } from './cafe.js';
import { steps } from './underground.js';

for (const k in FACADES) Object.assign(B[k], FACADES[k]);

const GLASS = col('#9fb4bd'),
  BLIND = col('#a5a294'),
  STEP = col('#cbc5b8'),
  IRON = col('#23262a'),
  COPPER = col('#7fa595');
const down = [0, -1, 0],
  up = [0, 1, 0];
const shade2 = (k) => '#' + col(k).map((v) => Math.round(255 * Math.min(1, Math.pow(v, 1 / 2.2)) * 0.86).toString(16).padStart(2, '0')).join('');
const styleOf = (S, o) => ({ ...STYLES[S.st || 'stone'], ...S.sty, ...o });

// ---------------------------------------------------------------------------
// Openings
// ---------------------------------------------------------------------------

// Side name used by the facade descriptions: part number, compass letter, 'u' for a wall above a lower roof.
const compass = (n) => (n[1] > 0.75 ? 'S' : n[1] < -0.75 ? 'N' : n[0] > 0.75 ? 'E' : n[0] < -0.75 ? 'W' : 'X');
export const sideKey = (s) => s.own + compass(s.n) + (s.y0 != null ? 'u' : '');

// Extent of one side of a building part, measured from its west or north end.
function sideRange(P, s) {
  const e = Math.abs(s.d[0]) >= Math.abs(s.d[1]) ? (s.d[0] > 0 ? 1 : -1) : s.d[1] > 0 ? 1 : -1,
    v = [s.d[0] * e, s.d[1] * e];
  let lo = 1e9,
    hi = -1e9;
  for (const [x, z] of P.p) {
    const q = (x - s.a[0]) * s.n[0] + (z - s.a[1]) * s.n[1];
    if (Math.abs(q) > 1.4) continue;
    const t = x * v[0] + z * v[1];
    lo = Math.min(lo, t);
    hi = Math.max(hi, t);
  }
  return { v, lo, hi };
}

// 'Q:8 | t*2 C:5' -> positions along the side. Weights are widths in metres, scaled to fit.
function bays(str) {
  const out = [];
  for (const q of str.trim().split(/\s+/)) {
    if (q === '|') {
      out.push({ k: '|', w: 0 });
      continue;
    }
    const [, k, w, n] = q.match(/^([^:*]+)(?::([\d.]+))?(?:\*(\d+))?$/);
    for (let i = 0; i < (+n || 1); i++) out.push({ k, w: +(w || 4) });
  }
  const sum = out.reduce((a, b) => a + b.w, 0);
  let t = 0;
  for (const o of out) {
    o.t = (t + o.w / 2) / sum;
    o.span = o.w / sum;
    t += o.w;
  }
  return out;
}

const overlaps = (s, o, gap = 0.2) => s.open.some((q) => Math.abs(q.u - o.u) < (q.w + o.w) / 2 + gap && q.y0 < o.y1 + 0.05 && q.y1 > o.y0 - 0.05);

// Wall segments with their openings. Shared by the outside and the inside of the walls.
export function openings(b) {
  const S = b.spec,
    D = b.data,
    segs = [];
  for (const [x0, z0, x1, z1, y0, y1, own] of D.w) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      d = [(x1 - x0) / L, (z1 - z0) / L];
    const s = { a: [x0, z0], b: [x1, z1], d, n: [d[1], -d[0]], L, y0, y1, own, open: [], spouts: [] };
    s.key = sideKey(s);
    segs.push(s);
  }
  // y: how high the thing starts; walls that begin above a lower roof count too, if they begin below it
  const near = (p, n, max, y) => {
    let best = null,
      bd = max;
    for (const s of segs) {
      if (s.y0 != null && !(y > s.y0 + 0.1)) continue;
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
  const add = (s, o, clamp = true) => {
    const m = o.w / 2 + 0.12;
    if (s.L < o.w + 0.3 || (o.type === 'win' && S.noWin?.includes(s.key))) return false;
    if (clamp) o.u = Math.max(m, Math.min(s.L - m, o.u));
    else if (o.u < m || o.u > s.L - m) return false;
    if (overlaps(s, o)) return false;
    s.open.push(o);
    return true;
  };
  const H = b.h,
    dh = Math.min(2.35, H - 0.45);
  if (S.arch)
    for (const z of [S.arch.z0, S.arch.z1]) {
      const q = near([S.arch.x, z], null, 1);
      if (q) add(q.s, { u: q.u, w: S.arch.w, y0: b.f0, y1: b.f0 + S.arch.h, floor: 0, type: 'arch' });
      // the café door under the bridge
      if (q && b.cellar && z > 0) add(q.s, { u: q.u, w: 4.3, y0: b.cellar.f0, y1: b.f0 - 0.4, floor: -1, type: 'gap', closed: 1 });
    }
  // the door of The Underground, below the ground floor
  if (b.cellar?.way) {
    const { at, w, h } = b.cellar.way,
      m = near(at, [1, 0], 1);
    if (m) add(m.s, { u: m.u, w, y0: b.cellar.f0, y1: b.cellar.f0 + h, floor: -1, type: 'gap', deep: 1 });
  }
  for (const q of b.doorAt) {
    const m = near(q.p, q.n, 2.4),
      f = b.f0 + (q.floor || 0) * H;
    if (!m) continue;
    const o = {
      u: m.u,
      w: q.w,
      y0: f,
      y1: f + (q.w > 2.2 ? Math.min(2.7, H - 0.5) : dh),
      floor: q.floor || 0,
      fill: q.fill,
      type: q.gap ? 'gap' : 'door',
      glass: q.glass,
      closed: q.closed,
      main: q.main,
    };
    if (add(m.s, o)) {
      o.seg = m.s;
      if (!q.gap) b.doors.push(o);
    }
  }

  // Facades described bay by bay.
  const g = D.g,
    top = (s) => s.y1 - 0.3;
  const place = (s, k, u) => {
    const B0 = S.bays[k];
    if (!B0) return;
    for (const r of B0.rows ? B0.rows.split('') : Object.keys(S.rows)) {
      const [y0, y1, st] = B0.y?.[r] || S.rows[r],
        o = { u, w: B0.w, y0: g + y0, y1: g + y1, floor: r === 'b' ? -1 : +r - 1, type: 'win', l: B0.l, st: { ...st, ...B0.st } };
      if (s.y0 != null && o.y0 < s.y0 + 0.15) continue;
      if (o.y1 > top(s)) continue;
      if (st?.w) o.w = Math.min(o.w, st.w * o.l.flat().reduce((a, c) => a + c, 0));
      if (o.st?.split && o.l.length + (o.l[0] || 0) > 1) {
        // one plain window per light or per pair
        const n = o.l.length > 1 ? o.l.length : o.l[0],
          p = B0.w / n;
        for (let i = 0; i < n; i++) add(s, { ...o, u: u + p * (i + 0.5 - n / 2), w: Math.min(1.35, p - 0.35), l: [1] }, false);
        continue;
      }
      add(s, o, false);
    }
    for (const [y0, y1, kind] of B0.panels || []) (s.panels ||= []).push({ u, w: B0.w, y0: g + y0, y1: g + y1, kind });
  };
  if (S.bays)
    for (const s of segs) {
      let str = S.sides?.[s.key];
      if (str === '') continue;
      const R = sideRange(D.parts[s.own], s),
        W = R.hi - R.lo;
      if (str == null) {
        if (!S.fill || (s.y0 != null && !S.fillUp) || s.L < 1.6) continue;
        const [k, sp] = S.fill;
        str = `${k}*${Math.max(1, Math.round(W / sp))}`;
      }
      for (const q of bays(str)) {
        const t = R.lo + q.t * W,
          u = (t - (s.a[0] * R.v[0] + s.a[1] * R.v[1])) * (s.d[0] * R.v[0] + s.d[1] * R.v[1]);
        if (u < 0 || u > s.L) continue;
        if (q.k === '|') s.spouts.push(u);
        else place(s, q.k, u);
      }
    }

  // Residence halls: windows follow the rooms.
  const kinds = { ...{ d: [1.8, [2]], s: [1.1, [1]], b: [0.7, [1]], S: [1, [1]], end: [1.1, [1]] }, ...S.win };
  const wh = (k, y, q) => {
    if (q.floor < 0) return [y + H - 1.12, y + H - 0.42]; // small and high, under the ceiling
    if (S.tall?.[k]) return S.tall[k].map((v) => y + v);
    if (k === 'b') return [y + H - 1.35, y + H - 0.62];
    const [a, c] = (q.floor === 0 && S.win?.y1) || S.win?.y || [0.85, 2.35];
    return [y + (k === 'S' ? a + 0.1 : a), y + Math.min(c, H - 0.42)];
  };
  if (!S.own)
    for (const w of b.winAt) {
      const [y0, y1] = wh(w.k, w.y, w),
        m = near(w.p, w.n, 0.75, y0);
      if (!m) continue;
      if (y1 > m.s.y1 - 0.2) continue;
      const [ww, l] = kinds[w.k] || kinds[w.w > 1.6 ? 'd' : w.w > 1.2 ? 'L' : 's'] || kinds.d,
        fit = S.tall?.[w.k] && !S.win?.[w.k] ? w.w : w.w < 0.95 && w.k !== 'b' ? Math.min(ww, 1) : ww;
      const o = { w: fit, y0, y1, floor: w.floor, type: 'win', l: fit < ww || S.tall?.[w.k] ? [1] : l };
      if (w.floor < 0) add(m.s, { ...o, u: m.u, w: Math.min(1.1, fit), l: [1], st: STYLES.basement }, false);
      else if (S.win?.split && l.length === 2) {
        // two separate windows, closer together in narrow rooms
        const p = Math.min(1, w.w * 0.5);
        for (const q of [-p, p]) add(m.s, { ...o, u: m.u + q, w: Math.min(1.15, p * 2 - 0.5), l: [1] });
      } else add(m.s, { ...o, u: m.u });
    }
  // Everything the plans do not cover gets regular bays; basements get small windows.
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
  if (!S.bays || gp.length > 1 || gp[0] != null)
    for (const s of segs) {
      if ((s.y0 != null && !S.fillUpper) || s.L < 1.6 || S.blankParts?.includes(s.own)) continue;
      const glass = gp.includes(s.own),
        P = D.parts[s.own];
      if (S.bays && !glass) continue;
      const [kw, kl] = kinds.fill || [1.2, [1]],
        sty = glass ? { w: 1.75, sp: 1.95, a: 0.25, b: H - 0.35 } : { w: kw, sp: S.fillStep || 3.2, a: 0.85, b: Math.min(2.35, H - 0.42) },
        n = Math.floor(s.L / sty.sp) || (s.L > sty.w + 0.8 ? 1 : 0),
        fl = Math.max(1, Math.min(b.enter ? b.n : 9, Math.floor((P.e - b.f0 + 0.25) / H)));
      for (let f = 0; f < fl; f++)
        for (let i = 0; i < n; i++) {
          const u = (s.L * (i + 0.5)) / n;
          if (!glass && covered(s, u)) continue;
          const y0 = b.f0 + f * H + sty.a,
            y1 = Math.min(b.f0 + f * H + Math.min(sty.b, H - 0.3), s.y1 - 0.35);
          if (y1 - y0 < 0.6 || y0 < (s.y0 ?? -1e9) + 0.15) continue;
          add(s, { u, w: sty.w, y0, y1, floor: f, type: 'win', l: glass ? [1] : kl, st: glass ? STYLES.curtain : null });
        }
    }
  if (S.basement)
    for (const s of segs) {
      if (s.y0 != null || s.L < 3) continue;
      if (b.wings.some((w) => w.floors[-1] && w.part === s.own)) continue; // real rooms, with their own windows
      const src = s.open.filter((o) => o.floor === 0 && o.type === 'win'),
        y1 = b.f0 - 0.42;
      for (const o of src)
        add(s, { u: o.u, w: Math.min(1.1, o.w), y0: y1 - S.basement, y1, floor: -1, type: 'win', l: [1], st: STYLES.basement }, false);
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
  trimPlan(b);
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
    if (!ops.length) {
      put(0, s.L, y0, y1);
      continue;
    }
    const us = [...new Set([0, s.L, ...ops.flatMap((o) => [o.u - o.w / 2, o.u + o.w / 2])].map((v) => +v.toFixed(4)))].sort((p, q) => p - q);
    for (let j = 0; j < us.length - 1; j++) {
      const a = us[j],
        c = us[j + 1],
        m = (a + c) / 2;
      if (c - a < 0.002) continue;
      let y = y0;
      for (const o of ops.filter((o) => Math.abs(o.u - m) < o.w / 2).sort((p, q) => p.y0 - q.y0)) {
        if (o.y0 > y + 0.001) put(a, c, y, o.y0);
        y = Math.max(y, o.y1);
      }
      if (y < y1 - 0.001) put(a, c, y, y1);
    }
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers on a wall plane. A plane is {a, d, n}: origin, direction and outward normal in x,z.
// ---------------------------------------------------------------------------
const at = (s, u, y, off = 0) => [s.a[0] + s.d[0] * u + s.n[0] * off, y, s.a[1] + s.d[1] * u + s.n[1] * off];
const rect = (buf, s, u0, u1, y0, y1, off, k, sx = 1, sy = sx) =>
  buf.quad(
    at(s, u0, y0, off),
    at(s, u1, y0, off),
    at(s, u1, y1, off),
    at(s, u0, y1, off),
    [s.n[0], 0, s.n[1]],
    [u0 / sx, y0 / sy, u1 / sx, y0 / sy, u1 / sx, y1 / sy, u0 / sx, y1 / sy],
    k,
  );
// Block fixed to the wall: front face plus the sides asked for (l r t b), no hidden faces.
function plate(buf, s, u0, u1, y0, y1, o1, k, sides = 'lrtb', o0 = 0) {
  rect(buf, s, u0, u1, y0, y1, o1, k, 1.6);
  const h = Math.abs(o1 - o0),
    uvV = [0, y0 / 1.6, h / 1.6, y0 / 1.6, h / 1.6, y1 / 1.6, 0, y1 / 1.6],
    uvH = [u0 / 1.6, 0, u1 / 1.6, 0, u1 / 1.6, h / 1.6, u0 / 1.6, h / 1.6];
  if (sides.includes('l')) buf.quad(at(s, u0, y0, o0), at(s, u0, y0, o1), at(s, u0, y1, o1), at(s, u0, y1, o0), [-s.d[0], 0, -s.d[1]], uvV, k);
  if (sides.includes('r')) buf.quad(at(s, u1, y0, o0), at(s, u1, y0, o1), at(s, u1, y1, o1), at(s, u1, y1, o0), [s.d[0], 0, s.d[1]], uvV, k);
  if (sides.includes('t')) buf.quad(at(s, u0, y1, o0), at(s, u1, y1, o0), at(s, u1, y1, o1), at(s, u0, y1, o1), up, uvH, k);
  if (sides.includes('b')) buf.quad(at(s, u0, y0, o0), at(s, u1, y0, o0), at(s, u1, y0, o1), at(s, u0, y0, o1), down, uvH, shade(k, 0.75));
}
// Full box straddling the wall plane, for copings and merlons.
const block = (buf, s, u0, u1, y0, y1, o0, o1, k, t = 1.6, skip = '') => {
  const m = at(s, (u0 + u1) / 2, 0, (o0 + o1) / 2);
  buf.box(m[0], m[2], s.d, (u1 - u0) / 2, Math.abs(o1 - o0) / 2, y0, y1, k, t, skip);
};

// Four-centred (Tudor) arch profile: height above the springing at -1..1.
const tudor = (t, rise) => rise * Math.pow(1 - Math.pow(Math.min(1, Math.abs(t)), 2.4), 0.6);
// Arched band: a moulding of width w that follows the arch.
function archRing(buf, s, u, hw, ys, rise, w, off, k, n = 7) {
  for (let i = 0; i < n * 2; i++) {
    const p = -1 + i / n,
      q = p + 1 / n,
      A = (t, g) => at(s, u + t * (hw + g), ys + tudor(t, rise + g), off),
      N = [s.n[0], 0, s.n[1]];
    buf.quad(A(p, 0), A(q, 0), A(q, w), A(p, w), N, null, k);
    const m = (p + q) / 2;
    buf.quad(
      A(p, w),
      A(q, w),
      at(s, u + q * (hw + w), ys + tudor(q, rise + w), 0),
      at(s, u + p * (hw + w), ys + tudor(p, rise + w), 0),
      [s.d[0] * m, 1 - Math.abs(m) * 0.5, s.d[1] * m],
      null,
      k,
    );
  }
}
// Solid area under an arch (tympanum, blind arch) or between an arch and a square head (spandrels).
function archFill(buf, s, u, hw, ys, rise, off, k, yTop = null, n = 7) {
  for (let i = 0; i < n * 2; i++) {
    const p = -1 + i / n,
      q = p + 1 / n,
      f = (t) => ys + tudor(t, rise);
    const y0 = yTop == null ? [ys, ys] : [f(p), f(q)],
      y1 = yTop == null ? [f(p), f(q)] : [yTop, yTop],
      U = (t) => u + t * hw;
    buf.quad(at(s, U(p), y0[0], off), at(s, U(q), y0[1], off), at(s, U(q), y1[1], off), at(s, U(p), y1[0], off), [s.n[0], 0, s.n[1]], null, k);
  }
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------
// st: sur stone surround width, tooth quoined jambs, hood label mould, sill, stone mullions, tr transom position,
//     dh meeting rail, g [columns, rows] of small panes, f frame colour, dep reveal depth
function window_(M, s, o, st, TR, BR, rand) {
  const a = o.u - o.w / 2,
    c = o.u + o.w / 2,
    dep = -(st.dep ?? 0.2),
    F = col(st.f || '#2c2825'),
    ST = st.trim ? col(st.trim) : TR,
    lin = st.sur ? ST : shade(BR, 0.92),
    lb = st.sur ? M.trim : M.brick,
    sur = st.sur || 0,
    { y0, y1 } = o;
  // reveals
  for (const [u, sg] of [
    [a, 1],
    [c, -1],
  ])
    lb.quad(
      at(s, u, y0, 0),
      at(s, u, y0, dep),
      at(s, u, y1, dep),
      at(s, u, y1, 0),
      [s.d[0] * sg, 0, s.d[1] * sg],
      [0, 0, 0.15, 0, 0.15, (y1 - y0) / 1.6, 0, (y1 - y0) / 1.6],
      lin,
    );
  lb.quad(
    at(s, a, y1, 0),
    at(s, c, y1, 0),
    at(s, c, y1, dep),
    at(s, a, y1, dep),
    down,
    [0, 0, o.w / 1.6, 0, o.w / 1.6, 0.1, 0, 0.1],
    shade(lin, 0.7),
  );
  M.trim.quad(at(s, a, y0, 0), at(s, c, y0, 0), at(s, c, y0, dep), at(s, a, y0, dep), up, [0, 0, o.w / 1.6, 0, o.w / 1.6, 0.1, 0, 0.1], ST);
  // surround, hood, lintel, sill
  if (sur) {
    const p = st.proj ?? 0.045;
    plate(M.trim, s, a - sur, a, y0, y1, p, ST, 'l');
    plate(M.trim, s, c, c + sur, y0, y1, p, ST, 'r');
    plate(M.trim, s, a - sur, c + sur, y1, y1 + sur, p, ST, 'tlr');
    const free = (e) => !s.open.some((q) => q !== o && q.y0 < y1 && q.y1 > y0 && Math.abs(q.u - e) < q.w / 2 + 0.4),
      tl = st.tooth && free(a - sur),
      tr = st.tooth && free(c + sur);
    if (tl || tr)
      for (let y = y0 + 0.1; y + 0.3 < y1; y += 0.62) {
        if (tl) rect(M.trim, s, a - sur - 0.14, a - sur, y, y + 0.3, p * 0.5, ST, 1.6);
        if (tr) rect(M.trim, s, c + sur, c + sur + 0.14, y, y + 0.3, p * 0.5, ST, 1.6);
      }
  }
  if (st.lintel) plate(M.trim, s, a - 0.18, c + 0.18, y1 + sur, y1 + sur + st.lintel, 0.05, ST, 'tb');
  if (st.hood) {
    const e = sur + 0.1,
      h = y1 + sur;
    plate(M.trim, s, a - e, c + e, h, h + 0.12, 0.15, ST, 'tblr');
    for (const [u0, u1] of [
      [a - e, a - e + 0.11],
      [c + e - 0.11, c + e],
    ]) {
      plate(M.trim, s, u0, u1, h - st.hood, h, 0.12, ST, 'lr');
      plate(M.trim, s, u0 - 0.05, u1 + 0.05, h - st.hood - 0.16, h - st.hood, 0.17, ST, 'tblr');
    }
  }
  if (st.sill !== 0) plate(M.trim, s, a - sur - 0.07, c + sur + 0.07, y0 - (st.sill || 0.14), y0, 0.1, ST, 'tblr');
  if (st.shutter && o.w < 2.3 && o.floor >= 0)
    for (const [u0, u1] of [
      [a - 0.42, a - 0.03],
      [c + 0.03, c + 0.42],
    ]) {
      plate(M.dark, s, u0, u1, y0, y1, 0.05, col(st.shutter), 'lrt');
      for (const q of [0.06, 0.53])
        rect(M.dark, s, u0 + 0.06, u1 - 0.06, y0 + (y1 - y0) * q, y0 + (y1 - y0) * (q + 0.41), 0.056, shade(col(st.shutter), 0.75));
    }
  // glass, then blinds behind some of the lights
  rect(rand() < 0.42 ? M.lit : M.glass, s, a, c, y0, y1, dep, GLASS);
  const groups = o.l || [1],
    N = groups.reduce((p, q) => p + q, 0),
    mw = st.stone ? (st.mull ?? 0.15) : (st.mull ?? 0.07),
    gw = st.pier ?? (st.stone ? 0.34 : 0.16),
    lw = (o.w - (groups.length - 1) * gw - (N - groups.length) * mw) / N,
    ty = st.tr ? y0 + (y1 - y0) * st.tr : null,
    fw = st.fw ?? 0.06,
    fo = dep + 0.045,
    mo = st.stone ? -0.05 : dep + 0.06,
    MB = st.stone ? M.trim : M.dark,
    MC = st.stone ? ST : F;
  let u = a;
  groups.forEach((n, gi) => {
    if (gi) {
      plate(MB, s, u, u + gw, y0, y1, st.stone ? 0.03 : mo, MC, 'lr', dep);
      u += gw;
    }
    const g0 = u;
    for (let i = 0; i < n; i++) {
      if (i) {
        plate(MB, s, u, u + mw, y0, y1, mo, MC, st.stone ? 'lr' : '', dep);
        u += mw;
      }
      const v = u + lw,
        r = rand();
      if (st.blind !== 0 && r < 0.2) rect(M.dark, s, u, v, y1 - (y1 - y0) * (0.2 + r * 2), y1, dep + 0.012, BLIND);
      if (fw) {
        rect(M.dark, s, u, u + fw, y0, y1, fo, F);
        rect(M.dark, s, v - fw, v, y0, y1, fo, F);
        rect(M.dark, s, u + fw, v - fw, y0, y0 + fw * 1.25, fo, F);
        rect(M.dark, s, u + fw, v - fw, y1 - fw, y1, fo, F);
      }
      const sash = ty ?? y1;
      if (st.dh) {
        const y = y0 + (sash - y0) * 0.5;
        rect(M.dark, s, u + fw, v - fw, y - 0.035, y + 0.035, fo, F);
      }
      if (st.g) {
        const [nx, ny] = st.g,
          b2 = st.bar ?? 0.022;
        for (let j = 1; j < nx; j++) {
          const q = u + (lw * j) / nx;
          rect(M.dark, s, q - b2 / 2, q + b2 / 2, y0 + fw, y1 - fw, fo - 0.012, F);
        }
        for (let j = 1; j < ny; j++) {
          const q = y0 + ((y1 - y0) * j) / ny;
          rect(M.dark, s, u + fw, v - fw, q - b2 / 2, q + b2 / 2, fo - 0.012, F);
        }
      }
      u = v;
    }
    if (ty) {
      const wood = !st.stone || st.trWood,
        h = wood ? 0.06 : 0.08;
      plate(wood ? M.dark : M.trim, s, g0, u, ty - h, ty + h, wood ? dep + 0.07 : mo, wood ? F : ST, wood ? '' : 'tb', dep);
    }
  });
}
// Window on a wall that is not cut open (gables, dormers, turrets): the surround stands proud and the glass sits back in it.
function applied(M, s, u, y, w, h, TR, o = {}) {
  const f = col(o.f || '#2c2825'),
    t = o.sur ?? 0.13,
    a = u - w / 2,
    c = u + w / 2;
  if (t) {
    plate(M.trim, s, a - t, a, y - t, y + h + t, 0.1, TR, 'lr');
    plate(M.trim, s, c, c + t, y - t, y + h + t, 0.1, TR, 'lr');
    plate(M.trim, s, a, c, y + h, y + h + t, 0.1, TR, 'tb');
    plate(M.trim, s, a, c, y - t, y, 0.13, TR, 'tb');
  }
  if (o.vent) {
    rect(M.dark, s, a, c, y, y + h, 0.015, col('#3a3631'));
    for (let i = 1; i < 6; i++) rect(M.dark, s, a, c, y + (h * i) / 6 - 0.03, y + (h * i) / 6 + 0.03, 0.03, col('#6e675c'));
    return;
  }
  const n = o.n || 1;
  rect(M.glass, s, a, c, y, y + h, 0.02, GLASS);
  for (const [p, q] of [
    [a, a + 0.05],
    [c - 0.05, c],
  ])
    rect(M.dark, s, p, q, y, y + h, 0.045, f);
  for (const v of [y + 0.03, y + h * 0.5, y + h - 0.03]) rect(M.dark, s, a, c, v - 0.03, v + 0.03, 0.045, f);
  for (let i = 1; i < n; i++) {
    const v = a + (w * i) / n;
    if (o.stone) plate(M.trim, s, v - 0.07, v + 0.07, y, y + h, 0.09, TR, 'lr');
    else rect(M.dark, s, v - 0.05, v + 0.05, y, y + h, 0.05, f);
  }
}

// ---------------------------------------------------------------------------
// Doors
// ---------------------------------------------------------------------------
function door(b, M, s, o, TR, BR, groundAt) {
  const S = b.spec,
    a = o.u - o.w / 2,
    c = o.u + o.w / 2,
    dep = -0.28,
    kind = (o.closed && S.closedDoor) || (o.glass && S.door !== 'plain' && S.door !== 'slab' ? 'glass' : S.door || 'flat'),
    lin = kind === 'plain' ? BR : TR,
    lb = kind === 'plain' ? M.brick : M.trim,
    DK = col(S.doorColor || '#5d3a26'),
    hw = o.w / 2;
  for (const [u, sg] of [
    [a, 1],
    [c, -1],
  ])
    lb.quad(
      at(s, u, o.y0, 0),
      at(s, u, o.y0, dep),
      at(s, u, o.y1, dep),
      at(s, u, o.y1, 0),
      [s.d[0] * sg, 0, s.d[1] * sg],
      [0, 0, 0.2, 0, 0.2, 1.4, 0, 1.4],
      lin,
    );
  lb.quad(at(s, a, o.y1, 0), at(s, c, o.y1, 0), at(s, c, o.y1, dep), at(s, a, o.y1, dep), down, null, shade(lin, 0.7));
  M.trim.quad(at(s, a, o.y0, 0), at(s, c, o.y0, 0), at(s, c, o.y0, dep), at(s, a, o.y0, dep), up, null, STEP);
  if (kind === 'tudor' || kind === 'ogee') {
    // stone portal with a carved arch over the doors
    const rise = Math.min(0.75, o.w * 0.36),
      ys = o.y1 - 0.02,
      j = 0.42,
      yt = ys + rise + 0.45;
    plate(M.trim, s, a - j, a, o.y0 - 0.2, yt, 0.1, TR, 'lr');
    plate(M.trim, s, c, c + j, o.y0 - 0.2, yt, 0.1, TR, 'lr');
    archFill(M.trim, s, o.u, hw, ys, rise, 0.1, TR, yt);
    archRing(M.trim, s, o.u, hw, ys, rise, 0.13, 0.17, TR);
    archFill(M.dark, s, o.u, hw, ys, rise, 0.02, shade(DK, 0.8));
    for (const t of [-0.5, 0, 0.5])
      rect(M.dark, s, o.u + t * hw * 1.1 - 0.12, o.u + t * hw * 1.1 + 0.12, ys + 0.1, ys + rise * (0.82 - Math.abs(t) * 0.35), 0.035, col('#26292b'));
    plate(M.trim, s, a, c, ys, ys + 0.1, 0.09, shade(DK, 0.9), 'tb');
    plate(M.trim, s, a - j - 0.1, c + j + 0.1, yt, yt + 0.14, 0.2, TR, 'tblr');
    for (const u of [a - j - 0.1, c + j]) {
      plate(M.trim, s, u, u + 0.1, yt - 0.7, yt, 0.16, TR, 'lr');
      plate(M.trim, s, u - 0.06, u + 0.16, yt - 0.9, yt - 0.7, 0.2, TR, 'tblr');
    }
    if (kind === 'ogee') {
      // ogee gable with a finial, as on the Kauke wing doors
      const k = (t) => yt + 0.14 + 1.25 * Math.pow(1 - Math.abs(t), 2.2);
      for (let i = 0; i < 12; i++) {
        const p = -1 + i / 6,
          q = p + 1 / 6;
        M.trim.quad(
          at(s, o.u + p * hw, yt + 0.14, 0.08),
          at(s, o.u + q * hw, yt + 0.14, 0.08),
          at(s, o.u + q * hw, k(q), 0.08),
          at(s, o.u + p * hw, k(p), 0.08),
          [s.n[0], 0, s.n[1]],
          null,
          TR,
        );
        M.trim.beam(at(s, o.u + p * hw, k(p), 0.1), at(s, o.u + q * hw, k(q), 0.1), 0.13, TR);
      }
      const y = yt + 1.35;
      plate(M.trim, s, o.u - 0.07, o.u + 0.07, y, y + 0.5, 0.18, TR);
      plate(M.trim, s, o.u - 0.2, o.u + 0.2, y + 0.18, y + 0.34, 0.2, TR);
      for (const q of [-1, 1]) {
        plate(M.trim, s, o.u + q * (hw + 0.36) - 0.1, o.u + q * (hw + 0.36) + 0.1, yt + 0.14, yt + 1.05, 0.16, TR);
        plate(M.trim, s, o.u + q * (hw + 0.36) - 0.05, o.u + q * (hw + 0.36) + 0.05, yt + 1.05, yt + 1.35, 0.12, TR);
      }
    }
  } else if (kind === 'copper' || kind === 'hood') {
    // small metal hood on brackets
    const C = kind === 'copper' ? col(S.hoodColor || '#7fa595') : col('#3a3733'),
      y = o.y1 + 0.25,
      h2 = hw + 0.45,
      E = 0.95;
    M.dark.quad(
      at(s, o.u - h2, y, E),
      at(s, o.u + h2, y, E),
      at(s, o.u + h2 * 0.55, y + 0.75, 0.02),
      at(s, o.u - h2 * 0.55, y + 0.75, 0.02),
      [s.n[0] * 0.6, 0.8, s.n[1] * 0.6],
      null,
      C,
    );
    for (const g of [-1, 1]) {
      M.dark.tri(
        at(s, o.u + g * h2, y, E),
        at(s, o.u + g * h2, y, 0.02),
        at(s, o.u + g * h2 * 0.55, y + 0.75, 0.02),
        [s.d[0] * g * 0.8, 0.6, s.d[1] * g * 0.8],
        null,
        C,
      );
      M.dark.beam(at(s, o.u + g * (hw + 0.25), y - 0.75, 0.05), at(s, o.u + g * (hw + 0.25), y - 0.05, 0.75), 0.1, shade(C, 0.5));
    }
    plate(M.dark, s, o.u - h2, o.u + h2, y - 0.1, y, E, shade(C, 0.75));
    plate(M.trim, s, a - 0.14, a, o.y0, o.y1 + 0.14, 0.05, TR, 'l');
    plate(M.trim, s, c, c + 0.14, o.y0, o.y1 + 0.14, 0.05, TR, 'r');
    plate(M.trim, s, a, c, o.y1, o.y1 + 0.14, 0.05, TR, 't');
  } else if (kind === 'slab') {
    plate(M.trim, s, a - 0.6, c + 0.6, o.y1 + 0.12, o.y1 + 0.36, 1.3, TR);
  } else if (kind !== 'plain') {
    const j = kind === 'glass' ? 0.12 : 0.24;
    plate(M.trim, s, a - j, a, o.y0, o.y1 + j, 0.06, TR, 'l');
    plate(M.trim, s, c, c + j, o.y0, o.y1 + j, 0.06, TR, 'r');
    plate(M.trim, s, a, c, o.y1, o.y1 + j, 0.06, TR, '');
    if (kind === 'flat') plate(M.trim, s, a - 0.4, c + 0.4, o.y1 + j, o.y1 + j + 0.16, 0.2, TR);
  }
  if (S.lanterns !== 0 && (o.main || S.lanterns))
    for (const g of [-1, 1]) {
      const u = o.u + g * (hw + 0.8);
      plate(M.dark, s, u - 0.09, u + 0.09, o.y0 + 1.7, o.y0 + 2.15, 0.24, col('#e9e2cc'), 'lrtb', 0.06);
      plate(M.dark, s, u - 0.12, u + 0.12, o.y0 + 2.15, o.y0 + 2.27, 0.28, IRON);
      plate(M.dark, s, u - 0.1, u + 0.1, o.y0 + 1.62, o.y0 + 1.7, 0.26, IRON);
    }
  if (o.closed) leaves(M, s, o, DK, S);
  if (!S.noStoop) stoop(b, M, s, o, groundAt);
}
// Pair of panelled leaves with small lights, for buildings you cannot enter.
function leaves(M, s, o, k, S) {
  const n = o.w > 1.35 ? 2 : 1,
    w = o.w / n,
    d = -0.14,
    h = o.y1 - o.y0;
  rect(M.dark, s, o.u - o.w / 2, o.u + o.w / 2, o.y0, o.y1, d, k);
  for (let i = 0; i < n; i++) {
    const a = o.u - o.w / 2 + i * w;
    if (o.glass) {
      rect(M.glass, s, a + 0.09, a + w - 0.09, o.y0 + 0.14, o.y1 - 0.1, d + 0.01, GLASS);
      continue;
    }
    for (const [p, q] of [
      [a + 0.12, a + w / 2 - 0.04],
      [a + w / 2 + 0.04, a + w - 0.12],
    ]) {
      rect(M.dark, s, p, q, o.y0 + 0.16, o.y0 + h * 0.42, d + 0.012, shade(k, 0.72));
      rect(M.dark, s, p, q, o.y0 + h * 0.5, o.y0 + h * 0.86, d + 0.012, S.hinges ? shade(k, 0.72) : col('#3a4449'));
    }
    if (S.hinges) {
      rect(M.dark, s, a + w * 0.3, a + w * 0.7, o.y0 + h * 0.62, o.y0 + h * 0.76, d + 0.02, col('#30393d'));
      for (const y of [0.24, 0.84])
        rect(M.dark, s, i ? a + w * 0.35 : a + 0.03, i ? a + w - 0.03 : a + w * 0.65, o.y0 + h * y, o.y0 + h * y + 0.06, d + 0.025, IRON);
    }
    const x = n === 2 ? (i ? a + 0.07 : a + w - 0.07) : a + w - 0.1;
    plate(M.dark, s, x - 0.02, x + 0.02, o.y0 + 0.95, o.y0 + 1.25, d + 0.07, IRON, 'lr', d);
  }
  rect(M.dark, s, o.u - 0.012, o.u + 0.012, o.y0, o.y1, d + 0.015, IRON);
}

function stoop(b, M, s, o, groundAt) {
  const w = o.w / 2 + 0.55,
    land = 1.5,
    f = o.y0,
    deep = b.spec.dig && o.floor ? 0.25 : 4; // rooms below
  let run = 0,
    g = 0;
  for (let i = 0; i < 6; i++) {
    const e = at(s, o.u, 0, land + run);
    g = groundAt(e[0], e[2]);
    run = Math.max(0, f - g) * 2.05;
  }
  const m = at(s, o.u, 0, land / 2 - 0.1);
  M.trim.box(m[0], m[2], s.d, w, land / 2 + 0.1, f - deep, f - 0.015, STEP, 1.5, 'b');
  const n = Math.max(0, Math.round((f - g) / 0.165)),
    st = n ? run / n : 0;
  for (let i = 0; i < n; i++) {
    const q = at(s, o.u, 0, land + st * (i + 0.5));
    M.trim.box(q[0], q[2], s.d, w, st / 2 + 0.01, f - deep, f - 0.015 - ((i + 1) * (f - g)) / (n + 0.5), STEP, 1.5, 'b');
  }
  if (n > 2)
    for (const sg of [-1, 1]) {
      // rails
      const e = o.u + sg * (w - 0.08),
        p = at(s, e, f + 0.95, 0.1),
        q = at(s, e, f + 0.95, land),
        r = at(s, e, g + 0.95, land + run);
      M.dark.beam(p, q, 0.05, IRON);
      M.dark.beam(q, r, 0.05, IRON);
      for (const [a, y] of [
        [p, f],
        [q, f],
        [r, g],
      ])
        M.dark.beam([a[0], y - 0.1, a[2]], a, 0.05, IRON);
    }
  const c = at(s, o.u, 0, 0);
  b.ramps.push({ c: [c[0], c[2]], d: s.d, n: s.n, w, land, run, y0: f, y1: g });
}

// ---------------------------------------------------------------------------
// Whole building
// ---------------------------------------------------------------------------
export function exterior(b, groundAt) {
  const S = b.spec,
    D = b.data,
    M = { brick: new Buf(), trim: new Buf(), roof: new Buf(), glass: new Buf(), lit: new Buf(), dark: new Buf(), floor: new Buf() };
  const BR = col(S.brick),
    TR = col(S.trim),
    RF = col(S.roof),
    SP = col(S.spout || '#3b3833'),
    g = D.g,
    low = g - 5;
  let seed = 7 + b.key.length * 31 + b.key.charCodeAt(0);
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) rand();
  const smooth = S.concrete || S.stone,
    wallB = smooth ? M.trim : M.brick,
    sc = smooth ? [2.5, 2.5] : [1.6, 1.2],
    C = { b, S, D, M, BR, TR, RF, SP, g, wallB, rand, groundAt };
  for (const s of b.segs) {
    const P = D.parts[s.own],
      y0 = s.y0 ?? low,
      scoop = S.scoops?.[s.own];
    const T = scoop ? [scoopTop(P, scoop, s.a), scoopTop(P, scoop, s.b)] : null,
      yt = T ? Math.min(...T) : s.y1;
    const skin = S.skins?.[s.key] || (P.hang && S.skins?.hang);
    solidPieces(b, s, y0, yt, (a, c, p, q) => {
      if (!skin) return rect(wallB, s, a, c, p, q, 0, BR, ...sc);
      // sheet metal or boards, with a seam every so often
      const [k, st] = skin,
        K = col(k);
      rect(M.dark, s, a, c, p, q, 0, K, 6);
      for (let u = Math.ceil(a / st) * st; u < c; u += st) if (u > a + 0.02) rect(M.dark, s, u - 0.012, u + 0.012, p, q, 0.006, shade(K, 0.62), 6);
    });
    if (T && Math.abs(T[0] - T[1]) > 0.02)
      wallB.tri(
        at(s, 0, yt),
        at(s, s.L, yt),
        T[0] > T[1] ? at(s, 0, T[0]) : at(s, s.L, T[1]),
        [s.n[0], 0, s.n[1]],
        [0, 0, s.L / 2.5, 0, T[0] > T[1] ? 0 : s.L / 2.5, 1],
        BR,
      );
    if (s.y0 == null && S.water !== 0 && !S.concrete) {
      const y = S.water ? g + S.water : b.f0 - 0.14;
      if (y > groundAt(...[at(s, s.L / 2, 0)].flatMap((p) => [p[0], p[2]])) + 0.15)
        around(s, y - 0.2, y, (a, c) => plate(M.trim, s, a, c, y - 0.2, y, 0.08, TR, 'tb'));
    }
    for (const o of s.open) {
      if (o.type === 'gap') continue;
      if (o.type === 'arch') {
        mainArch(M, s, o, TR, BR);
        // the ground falls away on the north side, so the walk climbs a few steps there
        if (s.n[1] < 0) stoop(b, M, s, o, groundAt);
      } else if (o.type === 'win') window_(M, s, o, styleOf(S, skin ? { ...o.st, sur: 0.07, trim: shade2(skin[0]) } : o.st), TR, BR, rand);
      else door(b, M, s, o, TR, BR, groundAt);
    }
    for (const p of s.panels || []) panel(M, s, p, TR);
    // string courses and cornices, in metres above the ground
    for (const [y, h, pr, keys, stud] of S.bands || []) {
      if (
        g + y + h > s.y1 + 0.05 ||
        (s.y0 != null && g + y < s.y0) ||
        (keys && !keys.split(' ').includes(s.key) && !keys.split(' ').includes(String(s.own))) ||
        s.L < 0.3
      )
        continue;
      around(s, g + y, g + y + h, (a, c) => plate(M.trim, s, a, c, g + y, g + y + h, pr, TR, 'tb'));
      if (stud && s.L > 3) {
        const n = Math.max(1, Math.round(s.L / stud));
        for (let i = 0; i < n; i++) {
          const u = (s.L * (i + 0.5)) / n;
          plate(M.trim, s, u - 0.17, u + 0.17, g + y - 0.16, g + y + h + 0.05, pr + 0.13, shade(TR, 0.93));
        }
      }
    }
    for (const u of s.spouts) spout(M, s, u, g, S.spoutTop ? g + S.spoutTop : s.y1 - 0.15, SP);
    eaves(C, s, P);
  }
  // where two wall lines miss each other by a few centimetres, a brick post closes the corner
  const ground = b.segs.filter((s) => s.y0 == null);
  for (const s of ground)
    for (const u of [0, s.L]) {
      const p = u ? s.b : s.a;
      if (ground.some((q) => q !== s && [q.a, q.b].some((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < 0.015))) continue;
      const c = at(s, u, 0, -0.1);
      wallB.box(c[0], c[2], s.d, 0.12, 0.09, low, s.y1 - 0.05, BR, 1.4, 'b');
    }
  b.solids = []; // extra collision lines, used by main.js
  D.parts.forEach((P, i) => !(P.open && S.court === i) && roof(C, P, i));
  for (const q of S.gables || []) gable(C, q);
  for (const [pi, sd, ts, w, o] of S.roofDormers || []) for (const t of ts) dormer(C, D.parts[pi], sd === 'P' ? 1 : -1, t, w, o || {});
  for (const [x, z, r, h, slim] of S.turrets || []) turret(C, x, z, r, h, slim);
  for (const q of S.chimneys || []) chimney(C, q);
  // lettering is drawn by main.js: [text, x, y, z, width, yaw, colour]
  b.signs = [];
  for (const [k, ...q] of S.extras || []) EXTRA[k](C, ...q);

  for (const [text, key, t, y, w, k, off] of S.signs || [])
    if (Array.isArray(key)) b.signs.push([text, key[0], g + key[1], key[2], w, key[3], k]);
    else
      for (const s of b.segs) {
        if (s.key !== key) continue;
        const u = sideAt(b, s, t);
        if (u < 0 || u > s.L) continue;
        const p = at(s, u, g + y, off);
        b.signs.push([text, ...p, w, Math.atan2(s.n[0], s.n[1]), k]);
      }
  if (S.portico) portico(b, M, S.portico, TR, groundAt);
  if (S.chimney) {
    const [x, z] = S.chimney,
      y = groundAt(x, z);
    M.brick.prism(x, z, 2.5, y - 1, y + 54, 20, BR, { r1: 1.6, s: 1.4 });
    M.trim.prism(x, z, 1.95, y + 54, y + 55.4, 20, TR);
  }
  return M;
}

// Distance along a wall segment of position t (0..1) on its whole side
function sideAt(b, s, t) {
  const R = sideRange(b.data.parts[s.own], s);
  return (R.lo + (R.hi - R.lo) * t - (s.a[0] * R.v[0] + s.a[1] * R.v[1])) * (s.d[0] * R.v[0] + s.d[1] * R.v[1]);
}
// Run a horizontal band along a wall, stopping at any opening it would cross.
function around(s, y0, y1, put) {
  let u = 0;
  for (const o of s.open) {
    if (o.y0 > y1 || o.y1 < y0) continue;
    const m = o.type === 'win' ? 0.02 : 0.45;
    if (o.u - o.w / 2 - m > u) put(u, o.u - o.w / 2 - m);
    u = Math.max(u, o.u + o.w / 2 + m);
  }
  if (u < s.L) put(u, s.L);
}
function spout(M, s, u, g, y1, k) {
  plate(M.dark, s, u - 0.06, u + 0.06, g - 0.5, y1 - 0.3, 0.15, k, 'lr', 0.03);
  plate(M.dark, s, u - 0.17, u + 0.17, y1 - 0.42, y1, 0.3, k);
}
// Carved stone panel between storeys: a row of shields.
function panel(M, s, p, TR) {
  const a = p.u - p.w / 2,
    n = Math.max(1, Math.round(p.w / 1.05)),
    w = p.w / n,
    h = p.y1 - p.y0;
  plate(M.trim, s, a, a + p.w, p.y0, p.y1, 0.05, TR, 'lr');
  if (p.kind === 'plain') return;
  for (let i = 0; i < n; i++) {
    const u = a + w * (i + 0.5),
      q = Math.min(w * 0.36, h * 0.42),
      y = p.y0 + h * 0.52;
    plate(M.trim, s, u - q, u + q, y - q * 0.3, y + q, 0.13, shade(TR, 0.88), 'lrt');
    M.trim.tri(
      at(s, u - q, y - q * 0.3, 0.13),
      at(s, u + q, y - q * 0.3, 0.13),
      at(s, u, y - q * 1.25, 0.09),
      [s.n[0], -0.3, s.n[1]],
      null,
      shade(TR, 0.88),
    );
  }
}

// Top edge of a wall: parapet, battlement, coping or eaves board.
function eaves(C, s, P) {
  const { b, S, M, TR, BR, wallB, g } = C;
  if (s.y1 < P.e - 0.06 || s.L < 0.3 || S.scoops?.[s.own]) return;
  const par = S.parapet?.[s.own] ?? (P.par ? 'crenel' : null),
    y = s.y1;
  if (par === 'crenel') {
    // brick parapet with stepped merlons and stone copings
    const lo = y + 0.42,
      hi = y + 1.2,
      n = Math.max(1, Math.round(s.L / (S.merlon || 2.5)));
    block(wallB, s, 0, s.L, y, lo, -0.36, 0, BR, 1.4, 'b');
    block(M.trim, s, 0, s.L, lo, lo + 0.13, -0.42, 0.07, TR, 1.6);
    if (s.L < 2) return;
    for (let i = 0; i < n; i++) {
      const u = (s.L * (i + 0.5)) / n,
        w = (s.L / n) * 0.29;
      block(wallB, s, u - w, u + w, lo + 0.13, hi, -0.36, 0, BR, 1.4, 'b');
      block(M.trim, s, u - w - 0.06, u + w + 0.06, hi, hi + 0.15, -0.42, 0.07, TR, 1.6);
    }
  } else if (par) {
    block(wallB, s, -0.02, s.L + 0.02, y - 0.02, y + par, -0.36, 0, BR, 1.4, 'b');
    block(M.trim, s, -0.04, s.L + 0.04, y + par, y + par + 0.15, -0.42, 0.07, TR, 1.6);
    const st = S.steps?.[s.key];
    if (st)
      for (const [t, list, niche] of st) {
        const u = sideAt(b, s, t);
        if (u < 0 || u > s.L) continue;
        let y0 = y + par + 0.15;
        for (const [w, h] of list) {
          block(wallB, s, u - w / 2, u + w / 2, y0 - 0.15, y0 + h, -0.38, 0.02, BR, 1.4, 'b');
          block(M.trim, s, u - w / 2 - 0.07, u + w / 2 + 0.07, y0 + h, y0 + h + 0.14, -0.44, 0.09, TR, 1.6);
          y0 += h + 0.14;
        }
        if (niche) panel(M, s, { u, w: 1.1, y0: y0 - 1.7, y1: y0 - 0.25 }, TR);
      }
  } else if (P.t === 'flat' || S.setback?.[s.own])
    block(M.trim, s, -0.04, s.L + 0.04, y - 0.05, y + (S.fascia ?? 0.26), -0.34, 0.12, S.fasciaColor ? col(S.fasciaColor) : TR, 1.6);
  else if (!S.concrete) plate(M.trim, s, 0, s.L, y - 0.28, y - 0.08, 0.08, S.frieze ? col(S.frieze) : TR, 'b');
}

// The big south and north arches of Kauke: deep stepped mouldings, spandrels, square label and a small battlement above.
function mainArch(M, s, o, TR) {
  const hw = o.w / 2,
    rise = 1.75,
    ys = o.y1 - rise,
    J = 1.35,
    yt = o.y1 + 0.75,
    a = o.u - hw,
    c = o.u + hw;
  for (const off of [0.14]) archFill(M.trim, s, o.u, hw, ys, rise, off, TR, yt, 10);
  archFill(M.trim, { ...s, n: [-s.n[0], -s.n[1]] }, o.u, hw, ys, rise, 0.3, TR, o.y1, 10);
  for (let i = 0; i < 20; i++) {
    const p = -1 + i / 10,
      q = p + 0.1;
    M.trim.quad(
      at(s, o.u + p * hw, ys + tudor(p, rise), 0.14),
      at(s, o.u + q * hw, ys + tudor(q, rise), 0.14),
      at(s, o.u + q * hw, ys + tudor(q, rise), -0.3),
      at(s, o.u + p * hw, ys + tudor(p, rise), -0.3),
      [0, -1, 0],
      null,
      shade(TR, 0.8),
    );
  }
  for (const [u0, u1] of [
    [a - J, a],
    [c, c + J],
  ])
    plate(M.trim, s, u0, u1, o.y0 - 0.4, yt, 0.14, TR, 'lr', -0.3);
  for (const [w, off, gap] of [
    [0.13, 0.34, 0],
    [0.1, 0.27, 0.24],
    [0.12, 0.38, 0.46],
  ]) {
    archRing(M.trim, s, o.u, hw + gap, ys, rise + gap * 0.8, w, off, TR, 9);
    for (const g of [-1, 1]) {
      const e = o.u + g * (hw + gap + w / 2);
      plate(M.trim, s, e - w / 2, e + w / 2, o.y0 - 0.3, ys + 0.03, off, TR, 'lr');
    }
  }
  // carved spandrels
  for (const g of [-1, 1]) {
    const u = o.u + g * (hw * 0.86);
    for (const [dx, dy, r] of [
      [0, 0.42, 0.24],
      [-g * 0.52, 0.52, 0.12],
      [g * 0.05, -0.08, 0.12],
    ])
      plate(M.trim, s, u + dx - r, u + dx + r, o.y1 + dy - r, o.y1 + dy + r, 0.2, shade(TR, 0.92));
  }
  plate(M.trim, s, a - J - 0.12, c + J + 0.12, yt, yt + 0.2, 0.3, TR);
  for (const u of [a - J - 0.12, c + J - 0.06]) plate(M.trim, s, u, u + 0.18, ys - 0.1, yt, 0.24, TR, 'lrb');
  for (const g of [-1, 1]) {
    // lanterns either side
    const u = o.u + g * (hw + J + 0.55);
    M.dark.prism(...[at(s, u, 0, s.n[1] > 0 ? 0.9 : 0.3)].flatMap((p) => [p[0], p[2]]), 0.13, o.y0 + 2.2, o.y0 + 2.65, 6, col('#ece5d0'));
    M.dark.prism(...[at(s, u, 0, s.n[1] > 0 ? 0.9 : 0.3)].flatMap((p) => [p[0], p[2]]), 0.17, o.y0 + 2.65, o.y0 + 3.05, 6, col('#8a5a3c'), {
      r1: 0.02,
    });
  }
}

// ---------------------------------------------------------------------------
// Roofs, gables, dormers, chimneys
// ---------------------------------------------------------------------------
const frame = (P) => {
  const [ax, az, bx, bz, hw] = P.ax,
    L = Math.hypot(bx - ax, bz - az),
    d = [(bx - ax) / L, (bz - az) / L],
    n = [-d[1], d[0]];
  return { L, hw, d, n, at: (t, s, y) => [ax + d[0] * t + n[0] * s, y, az + d[1] * t + n[1] * s] };
};
// Wall plane seen from outside at the end of a frame (sg -1 start, +1 end) or along its side.
const endPlane = (F, t, sg) => {
  const o = F.at(t, 0, 0);
  return { a: [o[0], o[2]], d: F.n, n: [F.d[0] * sg, F.d[1] * sg] };
};
const sidePlane = (F, s, off) => {
  const o = F.at(0, s * off, 0);
  return { a: [o[0], o[2]], d: F.d, n: [F.n[0] * s, F.n[1] * s] };
};
const norm = (v) => {
  const q = Math.hypot(...v);
  return v.map((x) => x / q);
};
// Parapet on a gable slope: brick upstand with a stone cap, from (sideways q, height y) to the apex.
function rake(C, pl, u0, y0, u1, y1, o0, o1, h = 0.32) {
  const { M, S, TR, BR } = C;
  const p = (u, y, o) => at(pl, u, y, o),
    f = (off, n) =>
      M.brick.quad(p(u0, y0 - 0.12, off), p(u1, y1 - 0.12, off), p(u1, y1 + h, off), p(u0, y0 + h, off), n, [0, 0, 1, 0, 1, 0.3, 0, 0.3], BR);
  f(o1, [pl.n[0], 0, pl.n[1]]);
  f(o0, [-pl.n[0], 0, -pl.n[1]]);
  const m = (o0 + o1) / 2,
    w = Math.abs(o1 - o0) + 0.14;
  M.trim.beam(p(u0, y0 + h + 0.05, m), p(u1, y1 + h + 0.05, m), w, S.coping ? col(S.coping) : TR, 0.13);
}

function roof(C, P, i) {
  const { S, M, BR, TR, wallB, g } = C,
    RF = S.partRoof?.[i] ? col(S.partRoof[i]) : C.RF,
    gut = col(S.gutter || '#3b3833');
  if (S.scoops?.[i]) {
    const q = P.p.map((p) => [p[0], scoopTop(P, S.scoops[i], p), p[1]]);
    for (let j = 1; j < q.length - 1; j++) M.trim.tri(q[0], q[j], q[j + 1], up, null, TR);
    return;
  }
  const sb = !P.upper && S.setback?.[i];
  if (sb) {
    // flat ledge, then a low upper storey under the hipped roof
    const F = frame(P),
      [q, h] = sb,
      a = F.at(q, 0, 0),
      c = F.at(F.L - q, 0, 0),
      U = { ...P, upper: 1, e: P.e + h, ax: [a[0], a[2], c[0], c[2], F.hw - q] },
      G = frame(U),
      mid = G.at(G.L / 2, 0, 0);
    M.roof.poly(P.p, P.e + 0.06, true, col('#a8aaa2'), 6);
    wallB.box(mid[0], mid[2], G.d, G.L / 2, G.hw, P.e, U.e, BR, 1.6, 'tb');
    for (const s of [1, -1]) {
      const pl = sidePlane(G, s, G.hw),
        n = Math.round(G.L / 3.1);
      for (let j = 0; j < n; j++) applied(M, pl, (G.L * (j + 0.5)) / n, P.e + 0.45, 0.85, 0.75, TR, { sur: 0.08, f: '#3a3c3b' });
      const pe = endPlane(G, s > 0 ? G.L : 0, s),
        m = Math.round((2 * G.hw) / 3.1);
      for (let j = 0; j < m; j++) applied(M, pe, -G.hw + (2 * G.hw * (j + 0.5)) / m, P.e + 0.45, 0.85, 0.75, TR, { sur: 0.08, f: '#3a3c3b' });
    }
    return roof(C, U, i);
  }
  if (P.t === 'flat') {
    M.roof.poly(P.p, P.e + (P.par || S.parapet?.[i] ? 0.02 : 0.08), true, S.flat ? col(S.flat) : RF, 6);
    return;
  }
  if (P.t === 'stand') {
    const F = frame(P),
      n = 12;
    for (let j = 0; j < n; j++) {
      const s = F.hw * (1 - (2 * j) / n) * -1,
        a = F.at(F.L / 2, -(s - F.hw / n), 0);
      M.trim.box(a[0], a[2], F.d, F.L / 2, F.hw / n, g - 1, g + 1 + j * 0.42, TR, 2, 'b');
    }
    return;
  }
  const F = frame(P),
    { L, hw, d, n } = F,
    par = S.parapet?.[i],
    E = par ? P.e - (S.sunk ?? 0.7) : P.e,
    R = P.r,
    k = (R - E) / hw,
    o = par ? -0.05 : (S.ov ?? 0.4),
    hip = P.t === 'hip' || par || S.hip?.includes(i),
    cope = !hip && S.cope !== 0,
    ins = hip ? Math.min(hw * (P.ins || 1), L / 2 - 0.05) : 0,
    e0 = hip ? -o : cope ? 0.02 : -0.25,
    e1 = L - e0,
    sl = Math.hypot(hw, R - E);
  for (const s of [1, -1]) {
    const V = S.valley?.[0] === i && S.valley[1] === s && S.valley;
    if (V)
      // the triangle of this slope that lies inside the roof of the other wing is left out: somebody lives there
      for (const [a, c, m] of [[e0, V[2], e0], [V[3], e1, e1]]) {
        const P4 = [[a, 1], [c, 1], m === e0 ? [V[4], 0] : [m, 0], m === e0 ? [m, 0] : [V[4], 0]];
        M.roof.quad(...P4.map(([t, q]) => (q ? F.at(t, s * (hw + o), E - k * o) : F.at(t, 0, R))), norm([n[0] * s * k, 1, n[1] * s * k]), P4.flatMap(([t, q]) => [t / 3, q ? 0 : sl / 3]), RF);
      }
    else M.roof.quad(
      F.at(e0, s * (hw + o), E - k * o),
      F.at(e1, s * (hw + o), E - k * o),
      F.at(hip ? L - ins : e1, 0, R),
      F.at(hip ? ins : e0, 0, R),
      norm([n[0] * s * k, 1, n[1] * s * k]),
      [0, 0, L / 3, 0, (L - ins) / 3, sl / 3, ins / 3, sl / 3],
      RF,
    );
    if (!par) {
      const y = E - k * o;
      M.dark.beam(F.at(e0, s * (hw + o + 0.02), y - 0.03), F.at(e1, s * (hw + o + 0.02), y - 0.03), 0.15, gut);
      M.dark.quad(
        F.at(e0, s * hw, y - 0.05),
        F.at(e1, s * hw, y - 0.05),
        F.at(e1, s * (hw + o), y - 0.05),
        F.at(e0, s * (hw + o), y - 0.05),
        down,
        null,
        shade(TR, 0.55),
      );
    }
  }
  if (!hip) M.dark.beam(F.at(e0, 0, R + 0.02), F.at(e1, 0, R + 0.02), 0.16, shade(RF, 0.75));
  for (const [t, sg] of [
    [0, -1],
    [L, 1],
  ]) {
    if (hip) {
      const kk = (R - E) / ins;
      M.roof.tri(
        F.at(t + sg * o, hw + o, E - k * o),
        F.at(t + sg * o, -hw - o, E - k * o),
        F.at(t - sg * ins, 0, R),
        norm([d[0] * sg * kk, 1, d[1] * sg * kk]),
        [0, 0, (2 * hw) / 3, 0, hw / 3, sl / 3],
        RF,
      );
      if (!par) {
        const y = E - k * o;
        M.dark.beam(F.at(t + sg * (o + 0.02), hw + o, y - 0.03), F.at(t + sg * (o + 0.02), -hw - o, y - 0.03), 0.15, gut);
        M.dark.quad(
          F.at(t, hw + o, y - 0.05),
          F.at(t, -hw - o, y - 0.05),
          F.at(t + sg * o, -hw - o, y - 0.05),
          F.at(t + sg * o, hw + o, y - 0.05),
          down,
          null,
          shade(TR, 0.55),
        );
      }
      continue;
    }
    const pl = endPlane(F, t, sg);
    wallB.tri(
      F.at(t, hw, E - 0.02),
      F.at(t, -hw, E - 0.02),
      F.at(t, 0, R),
      [d[0] * sg, 0, d[1] * sg],
      [0, E / 1.2, (2 * hw) / 1.6, E / 1.2, hw / 1.6, R / 1.2],
      BR,
    );
    if (cope) {
      for (const s of [1, -1]) {
        rake(C, pl, s * (hw + 0.02), E, 0, R, -0.4, 0.03);
        if (S.knee === 0) continue;
        // kneeler at the foot of the gable
        const q = at(pl, s * (hw - 0.12), 0, -0.18);
        wallB.box(q[0], q[2], pl.d, 0.42, 0.22, E - 0.7, E + 0.62, BR, 1.4, 'b');
        M.trim.box(q[0], q[2], pl.d, 0.48, 0.28, E + 0.62, E + 0.76, TR, 1.6);
      }
    } else
      for (const s of [1, -1]) {
        const v = [s * (hw + o), E - k * o - 0.06],
          a = at(pl, v[0], v[1], 0.2);
        M.trim.beam(a, at(pl, 0, R - 0.06, 0.2), 0.08, S.frieze ? col(S.frieze) : TR, 0.26);
        M.trim.quad(
          at(pl, v[0], v[1] - 0.05, 0),
          at(pl, v[0], v[1] - 0.05, 0.25),
          at(pl, 0, R - 0.1, 0.25),
          at(pl, 0, R - 0.1, 0),
          [pl.d[0] * s * k, -1, pl.d[1] * s * k],
          null,
          shade(TR, 0.6),
        );
      }
    // attic windows in the end wall
    const A = S.attic ?? (R - E > 3 ? [[0, 0.2, 1, 1.4]] : []);
    for (const [q, f, w, h, opt] of A) if (h < (R - E) * (1 - f) - 0.35) applied(M, pl, q, E + (R - E) * f, w, h, TR, opt || S.atticOpt);
  }
}

// Cross gable flush with the wall below. [part, side, position, width, height, options]
function gable(C, [pi, sd, f, w, h, o = {}]) {
  const { S, D, M, BR, TR, RF, wallB } = C,
    P = D.parts[pi],
    F = frame(P),
    s = sd === 'P' ? 1 : -1,
    E = P.e,
    R = P.r ?? E,
    k = (R - E) / F.hw;
  h = Math.min(h, R - E - 0.15);
  const t = F.L * f,
    pr = o.pr ?? 0.1,
    so = F.hw + pr,
    si = s * (F.hw - h / k),
    n = [F.n[0] * s, 0, F.n[1] * s],
    pl = sidePlane(F, s, so),
    y0 = E - 0.45,
    sh = o.sh ?? 0,
    hw = w / 2,
    cap = o.clip ?? 0,
    stone = o.stone ? M.trim : wallB,
    SB = o.stone ? TR : BR;
  // wall, with a short upright at each shoulder
  stone.quad(
    at(pl, t - hw, y0),
    at(pl, t + hw, y0),
    at(pl, t + hw, E + sh),
    at(pl, t - hw, E + sh),
    n,
    [0, y0 / 1.2, w / 1.6, y0 / 1.2, w / 1.6, (E + sh) / 1.2, 0, (E + sh) / 1.2],
    SB,
  );
  const top = cap ? E + h - cap : E + h,
    tw = cap ? (hw * cap) / (h - sh) : 0;
  stone.quad(
    at(pl, t - hw, E + sh),
    at(pl, t + hw, E + sh),
    at(pl, t + tw, top),
    at(pl, t - tw, top),
    n,
    [0, 0, w / 1.6, 0, w / 3.2 + tw / 1.6, h / 1.2, w / 3.2 - tw / 1.6, h / 1.2],
    SB,
  );
  M.trim.quad(at(pl, t - hw, y0), at(pl, t + hw, y0), at(pl, t + hw, y0, -pr), at(pl, t - hw, y0, -pr), down, null, shade(TR, 0.7));
  for (const g of [-1, 1]) {
    stone.quad(
      at(pl, t + g * hw, y0),
      at(pl, t + g * hw, E + sh),
      at(pl, t + g * hw, E + sh, -pr - (sh / k + 0.05)),
      at(pl, t + g * hw, y0, -pr),
      [F.d[0] * g, 0, F.d[1] * g],
      null,
      SB,
    );
    const nn = norm([F.d[0] * g * (h - sh), hw, F.d[1] * g * (h - sh)]),
      e = o.eave ?? 0,
      y1 = E + sh - (e * (h - sh)) / hw;
    // bare: its roof would run inside the roof of the other wing
    if (!o.bare) M.roof.quad(
      F.at(t + g * (hw + e), s * (so + (o.over ?? 0)), y1),
      F.at(t + g * tw, s * (so + (o.over ?? 0)), top),
      F.at(t + g * tw, s * (F.hw - (top - E) / k), top),
      F.at(t + g * (hw + e), s * (F.hw - Math.max(0, y1 - E) / k), y1),
      nn,
      [0, 0, 0, h / 2, 1.6, h / 2, 0.4, 0],
      RF,
    );
    if (o.over)
      M.trim.beam(at(pl, t + g * (hw + e), y1 - 0.05, o.over), at(pl, t + g * tw, top - 0.05, o.over), 0.07, col(o.board || S.board || S.trim), 0.24);
    else {
      rake(C, pl, t + g * (hw + 0.02), E + sh, t, E + h, -0.34, 0.03, o.lip ?? 0.25);
      if ((w > 4 && S.knee !== 0) || o.knee)
        block(M.trim, pl, t + g * hw - 0.22, t + g * hw + 0.22, E + sh - 0.15, E + sh + 0.5, -0.36, 0.08, TR, 1.6);
    }
  }
  if (cap) {
    M.roof.tri(
      at(pl, t - tw, top, o.over ?? 0),
      at(pl, t + tw, top, o.over ?? 0),
      F.at(t, s * (F.hw - (h - cap * 0.2) / k), E + h),
      norm([n[0] * 0.8, 1, n[2] * 0.8]),
      null,
      RF,
    );
    M.trim.beam(at(pl, t - tw, top - 0.05, o.over), at(pl, t + tw, top - 0.05, o.over), 0.07, col(S.board || S.trim), 0.24);
  }
  if (o.round) halfRound(M, pl, t, E + (o.round[1] ?? 0.2), o.round[0], TR);
  else if (o.finial) block(M.trim, pl, t - 0.12, t + 0.12, E + h + 0.3, E + h + 0.95, -0.28, -0.04, TR);
  const v = o.win;
  if (v) applied(M, pl, t, E + v[0], v[1], v[2], TR, { n: v[3] || 1, stone: v[4], ...(v[5] || S.atticOpt) });
}
function halfRound(M, s, u, y, r, TR) {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * i) / n,
      c = (Math.PI * (i + 1)) / n,
      p = (t, q, o) => at(s, u - Math.cos(t) * q, y + Math.sin(t) * q, o),
      N = [s.n[0], 0, s.n[1]];
    M.glass.tri(at(s, u, y, 0.02), p(a, r, 0.02), p(c, r, 0.02), N, null, GLASS);
    M.trim.quad(p(a, r, 0.09), p(c, r, 0.09), p(c, r + 0.16, 0.09), p(a, r + 0.16, 0.09), N, null, TR);
  }
  for (const q of [-0.45, 0.45]) rect(M.trim, s, u + q * r - 0.035, u + q * r + 0.035, y, y + r * 0.89, 0.05, TR);
  plate(M.trim, s, u - r - 0.16, u + r + 0.16, y - 0.12, y, 0.12, TR);
}

function dormer(C, P, s, f, w, o) {
  const { M, RF, TR } = C,
    F = frame(P),
    k = (P.r - P.e) / F.hw,
    t = F.L * f,
    so = F.hw * (o.at ?? 0.84),
    y0 = P.e + (F.hw - so) * k,
    h = o.h ?? 1.35,
    g = o.g ?? 0.8,
    hw = w / 2,
    n = [F.n[0] * s, 0, F.n[1] * s],
    pl = sidePlane(F, s, so),
    W = o.wall ? col(o.wall) : TR,
    BF = o.brick ? M.brick : M.trim,
    RC = o.roof ? col(o.roof) : RF,
    si = so - h / k,
    sr = so - Math.min(so, (h + g) / k);
  BF.quad(at(pl, t - hw, y0 - 0.1), at(pl, t + hw, y0 - 0.1), at(pl, t + hw, y0 + h), at(pl, t - hw, y0 + h), n, null, W);
  for (const q of [-1, 1])
    BF.tri(
      at(pl, t + q * hw, y0 - 0.1),
      at(pl, t + q * hw, y0 + h),
      F.at(t + q * hw, s * si, y0 + h),
      [F.d[0] * q, 0, F.d[1] * q],
      null,
      shade(W, 0.92),
    );
  const E2 = 0.16;
  if (o.hip) {
    // small hipped cap
    const r = y0 + h + g;
    for (const q of [-1, 1])
      M.roof.quad(
        F.at(t + q * (hw + E2), s * (so + E2), y0 + h),
        F.at(t, s * (so - hw * 0.7), r),
        F.at(t, s * sr, r),
        F.at(t + q * (hw + E2), s * si, y0 + h),
        norm([F.d[0] * q * g, hw, F.d[1] * q * g]),
        null,
        RC,
      );
    M.roof.tri(
      F.at(t - hw - E2, s * (so + E2), y0 + h),
      F.at(t + hw + E2, s * (so + E2), y0 + h),
      F.at(t, s * (so - hw * 0.7), r),
      norm([n[0] * g, hw * 0.7, n[2] * g]),
      null,
      RC,
    );
    plate(M.trim, pl, t - hw - E2, t + hw + E2, y0 + h - 0.12, y0 + h, E2, shade(TR, 0.9), 'lrb');
  } else if (o.flat) {
    M.roof.quad(
      F.at(t - hw - E2, s * (so + E2), y0 + h),
      F.at(t + hw + E2, s * (so + E2), y0 + h),
      F.at(t + hw + E2, s * (si - 0.4), y0 + h + 0.35 * k),
      F.at(t - hw - E2, s * (si - 0.4), y0 + h + 0.35 * k),
      up,
      null,
      RC,
    );
    plate(M.trim, pl, t - hw - E2, t + hw + E2, y0 + h - 0.14, y0 + h, E2, W, 'lrb');
  } else {
    BF.tri(at(pl, t - hw, y0 + h), at(pl, t + hw, y0 + h), at(pl, t, y0 + h + g), n, null, W);
    for (const q of [-1, 1]) {
      M.roof.quad(
        F.at(t + q * (hw + E2), s * (so + 0.2), y0 + h - 0.12),
        F.at(t, s * (so + 0.2), y0 + h + g + 0.04),
        F.at(t, s * sr, y0 + h + g + 0.04),
        F.at(t + q * (hw + E2), s * si, y0 + h - 0.12),
        norm([F.d[0] * q * g, hw, F.d[1] * q * g]),
        null,
        RC,
      );
      M.dark.beam(at(pl, t + q * (hw + E2), y0 + h - 0.16, 0.2), at(pl, t, y0 + h + g, 0.2), 0.07, col(o.board || '#4a443d'), 0.18);
    }
  }
  const v = o.win || [w * 0.62, h - 0.25, 1];
  applied(M, pl, t, y0 + 0.12, v[0], v[1], TR, { n: v[2], f: v[3], sur: v[4] ?? 0.09, vent: v[5] });
}

// [part, along 0..1, across in metres, width along the ridge, depth, height above the ridge, options]
function chimney(C, [pi, f, q, w, d, h, o = {}]) {
  const { D, M, BR, TR } = C,
    P = D.parts[pi],
    F = frame(P),
    p = F.at(F.L * f + (o.dt || 0), q, 0),
    y0 = o.over ? D.parts[o.over].e : (P.r ?? P.e) - Math.abs(q) * ((P.r - P.e) / F.hw) - 0.8,
    y1 = (P.r ?? P.e) + h;
  M.brick.box(p[0], p[2], F.d, w / 2, d / 2, y0, y1, BR, 1.4, 'b');
  M.brick.box(p[0], p[2], F.d, w / 2 + 0.09, d / 2 + 0.09, y1 - 0.55, y1 - 0.3, shade(BR, 0.92), 1.4);
  M.trim.box(p[0], p[2], F.d, w / 2 + 0.13, d / 2 + 0.13, y1, y1 + 0.16, TR);
  for (let i = 0; i < (o.pots || 0); i++) {
    const e = (i + 0.5) / o.pots - 0.5,
      c = w > d ? [F.d[0] * e * w, F.d[1] * e * w] : [F.n[0] * e * d, F.n[1] * e * d];
    M.brick.prism(p[0] + c[0], p[2] + c[1], 0.24, y1 + 0.16, y1 + 0.75, 8, shade(BR, 0.85), { r1: 0.2 });
  }
}

function turret(C, x, z, r, h, slim) {
  const { M, TR, BR, g } = C,
    top = g + h,
    ST = slim ? [6.3, 11.9, 17.1, h] : [3.7, 6.6, 9.7, h];
  M.brick.prism(x, z, r, g - 3, top, 8, BR, { s: 1.4 });
  if (slim) M.trim.prism(x, z, r + 0.22, g - 3, g + 1.4, 8, TR, { s: 1.4, r1: r + 0.1 });
  for (const y of ST) M.trim.prism(x, z, r + 0.06, g + y - 0.12, g + y + 0.16, 8, TR, { r1: r + 0.17 });
  M.brick.prism(x, z, r + 0.12, top + 0.16, top + 0.62, 8, BR, { s: 1.4 });
  M.trim.prism(x, z, r + 0.17, top + 0.62, top + 0.72, 8, TR);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 4,
      e = [-Math.sin(a), Math.cos(a)],
      n = [Math.cos(a), Math.sin(a)],
      R = r * Math.cos(Math.PI / 8),
      c = [x + n[0] * (R + 0.0), z + n[1] * (R + 0.0)];
    M.brick.box(c[0], c[1], e, r * 0.24, 0.14, top + 0.72, top + 1.35, BR, 1.4, 'b');
    M.trim.box(c[0], c[1], e, r * 0.28, 0.2, top + 1.35, top + 1.49, TR, 1.6);
    if (slim) continue;
    const pl = { a: [x + n[0] * R, z + n[1] * R], d: e, n };
    for (const [y, q] of [
      [1.55, 1.75],
      [4.3, 1.75],
      [7.2, 1.85],
      [10.15, 1.75],
    ])
      if (y + q < h - 0.2) applied(M, pl, 0, g + y, 0.78, q, TR, { sur: 0.14 });
  }
}

function portico(b, M, [x0, z0, x1, z1], TR, groundAt) {
  const f = b.f0,
    top = b.data.parts[1].e,
    W = col('#ece6d8'),
    GR = col('#24584f');
  M.trim.box((x0 + x1) / 2, (z0 + z1) / 2, [1, 0], (x1 - x0) / 2, (z1 - z0) / 2, f - 4, f - 0.015, STEP, 1.5);
  for (let i = 0; i < 4; i++) {
    const x = x0 + 0.6 + ((x1 - x0 - 1.2) * i) / 3;
    M.trim.prism(x, z1 - 0.6, 0.42, f, top - 0.9, 16, W, { r1: 0.34 });
    M.trim.box(x, z1 - 0.6, [1, 0], 0.52, 0.52, f, f + 0.2, W);
    M.trim.box(x, z1 - 0.6, [1, 0], 0.46, 0.46, top - 1.05, top - 0.85, W);
  }
  M.trim.box((x0 + x1) / 2, (z0 + z1) / 2, [1, 0], (x1 - x0) / 2 + 0.05, (z1 - z0) / 2 + 0.05, top - 0.9, top - 0.05, W);
  M.trim.box((x0 + x1) / 2, (z0 + z1) / 2, [1, 0], (x1 - x0) / 2 + 0.35, (z1 - z0) / 2 + 0.35, top - 0.05, top + 0.16, W);
  for (let i = 0; i <= 28; i++) {
    const x = x0 + ((x1 - x0) * i) / 28,
      q = i % 7 ? 0.02 : 0.07;
    M.dark.box(x, z1, [1, 0], q, q, top + 0.16, top + 1.1, GR, 1, 'tb');
  }
  for (const y of [0.3, 1.1]) M.dark.beam([x0, top + y, z1], [x1, top + y, z1], 0.07, GR);
  b.ramps = b.ramps.filter((r) => r.n[1] < 0.5);
  const zc = z1;
  let run = 0,
    g = 0;
  for (let i = 0; i < 6; i++) {
    g = groundAt((x0 + x1) / 2, zc + run);
    run = Math.max(0, f - g) * 2;
  }
  const n = Math.round((f - g) / 0.165),
    xm = (x0 + x1) / 2;
  for (let i = 0; i < n; i++)
    M.trim.box(xm, zc + (run * (i + 0.5)) / n, [1, 0], 2.4, run / n / 2 + 0.01, f - 4, f - 0.015 - ((i + 1) * (f - g)) / (n + 0.5), STEP, 1.5, 'b');
  for (const q of [-2.35, 2.35]) {
    M.dark.beam([xm + q, f + 0.95, zc], [xm + q, g + 0.95, zc + run], 0.06, GR);
    for (let i = 0; i <= 4; i++) {
      const y = f + ((g - f) * i) / 4,
        z = zc + (run * i) / 4;
      M.dark.beam([xm + q, y - 0.1, z], [xm + q, y + 0.95, z], 0.05, GR);
    }
  }
  b.ramps.push({ c: [xm, z0], d: [1, 0], n: [0, 1], w: (x1 - x0) / 2, land: z1 - z0, run: 0, y0: f, y1: f });
  b.ramps.push({ c: [xm, z1], d: [1, 0], n: [0, 1], w: 2.4, land: 0, run, y0: f, y1: g });
}

// Light scoops of McGaw Chapel: blocks whose roofs slope up and outwards. scoop = [dx, dz, low, high]
function scoopTop(P, [dx, dz, lo, hi], p) {
  const v = P.p.map((q) => q[0] * dx + q[1] * dz),
    a = Math.min(...v),
    b = Math.max(...v),
    t = Math.max(0, Math.min(1, (p[0] * dx + p[1] * dz - a) / (b - a)));
  return P.e + lo + (hi - lo) * t;
}

// ---------------------------------------------------------------------------
// One-off features, called from the `extras` lists in facades.js. Heights are metres above the building's ground.
// ---------------------------------------------------------------------------
const EXTRA = {
  // Plain block: buffer name, centre, half sizes, heights, colour, yaw
  box({ M, g }, buf, x, z, hx, hz, y0, y1, k, a = 0) {
    M[buf].box(x, z, [Math.cos(a), Math.sin(a)], hx, hz, g + y0, g + y1, col(k), buf === 'brick' ? 1.4 : 1.6, 'b');
  },
  // Projecting piers on a side: positions 0..1 along it
  piers({ b, M, BR, TR, g }, key, ts, w, d, y0, y1, stone) {
    for (const s of b.segs)
      if (s.key === key) {
        for (const t of ts) {
          const u = sideAt(b, s, t);
          if (u < -0.1 || u > s.L + 0.1) continue;
          block(stone ? M.trim : M.brick, s, u - w / 2, u + w / 2, g + y0, g + y1, 0, d, stone ? TR : BR, stone ? 1.6 : 1.4, 'b');
          if (stone !== 1) block(M.trim, s, u - w / 2 - 0.03, u + w / 2 + 0.03, g + y1, g + y1 + 0.18, 0, d + 0.05, TR, 1.6);
        }
      }
  },
  // Facing of another material over part of a side
  clad({ b, M, g }, key, t0, t1, y0, y1, k, off = 0.06) {
    for (const s of b.segs)
      if (s.key === key) {
        const [a, c] = [sideAt(b, s, t0), sideAt(b, s, t1)].sort((p, q) => p - q),
          p = Math.max(0, a),
          q = Math.min(s.L, c);
        if (q - p < 0.2) continue;
        const cut = {
          ...s,
          open: s.open.filter((o) => o.u > p && o.u < q).map((o) => ({ ...o, w: o.w + 0.16, y0: o.y0 - 0.14, y1: o.y1 + 0.08, u: o.u })),
        };
        solidPieces({ n: 0, f0: -1e4, h: 1 }, cut, g + y0, g + y1, (u0, u1, v0, v1) => {
          const x = Math.max(p, u0),
            y = Math.min(q, u1);
          if (y > x) rect(M.trim, s, x, y, v0, v1, off, col(k), 2.4);
        });
        for (const [u, n] of [
          [p, -1],
          [q, 1],
        ])
          M.trim.quad(
            at(s, u, g + y0, 0),
            at(s, u, g + y0, off),
            at(s, u, g + y1, off),
            at(s, u, g + y1, 0),
            [s.d[0] * n, 0, s.d[1] * n],
            null,
            col(k),
          );
        M.trim.quad(at(s, p, g + y1, 0), at(s, q, g + y1, 0), at(s, q, g + y1, off), at(s, p, g + y1, off), up, null, col(k));
      }
  },
  // Canted stone bay window: [part, side, position, width, projection], floors [[y0,y1,lights]], bottom, top
  bow({ D, M, TR, g }, pi, sd, f, w, pr, rows, y0, y1, copper) {
    const F = frame(D.parts[pi]),
      s = sd === 'P' ? 1 : -1,
      P = sidePlane(F, s, F.hw),
      t = F.L * f,
      c = pr * 0.85,
      pts = [
        [t - w / 2, 0],
        [t - w / 2 + c, pr],
        [t + w / 2 - c, pr],
        [t + w / 2, 0],
      ];
    for (let i = 0; i < 3; i++) {
      const [u0, o0] = pts[i],
        [u1, o1] = pts[i + 1],
        a = at(P, u0, 0, o0),
        e = at(P, u1, 0, o1),
        L = Math.hypot(e[0] - a[0], e[2] - a[2]),
        d = [(e[0] - a[0]) / L, (e[2] - a[2]) / L];
      let n = [d[1], -d[0]];
      if (n[0] * P.n[0] + n[1] * P.n[1] < 0) n = [-n[0], -n[1]];
      const q = { a: [a[0], a[2]], d, n, L };
      rect(M.trim, q, 0, L, g + y0, g + y1, 0, TR, 1.6);
      for (const [r0, r1, k] of rows) {
        const m = i === 1 ? k : 1,
          lw = (L - 0.16 - (m + 1) * 0.12) / m;
        for (let j = 0; j < m; j++) applied(M, q, 0.08 + 0.12 + lw / 2 + j * (lw + 0.12), g + r0, lw, r1 - r0, TR, { sur: 0, f: '#28251f' });
        plate(M.trim, q, 0, L, g + r0 - 0.16, g + r0 - 0.02, 0.09, TR, 'tb');
        plate(M.trim, q, 0, L, g + r1 + 0.02, g + r1 + 0.16, 0.07, TR, 'tb');
      }
      plate(M.trim, q, -0.04, L + 0.04, g + y1 - 0.12, g + y1 + 0.08, 0.12, TR, 'tb');
    }
    for (const [y, n, k] of [
      [y0, down, shade(TR, 0.7)],
      [y1 + 0.08, up, copper ? COPPER : TR],
    ])
      M.trim.quad(...pts.map(([u, o]) => at(P, u, g + y, o)), n, null, k);
  },
  // Octagonal cupola with louvred lantern and dome
  cupola({ M }, x, z, y, r) {
    const K = col('#3e4a45'),
      L = col('#56635c');
    M.trim.prism(x, z, r * 1.15, y - 2, y + 0.5, 8, col('#cfc6b0'), { s: 1.4 });
    M.dark.prism(x, z, r, y + 0.5, y + 0.75, 8, L);
    M.dark.prism(x, z, r * 0.7, y + 0.75, y + 2.7, 8, col('#22282a'));
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      M.dark.prism(x + Math.cos(a) * r * 0.82, z + Math.sin(a) * r * 0.82, 0.11, y + 0.75, y + 2.7, 4, L);
    }
    M.dark.prism(x, z, r * 1.05, y + 2.7, y + 2.95, 8, L);
    let p = r * 0.92;
    for (let i = 1; i <= 5; i++) {
      const q = r * 0.92 * Math.cos((i / 5) * 1.42);
      M.dark.prism(x, z, p, y + 2.95 + Math.sin(((i - 1) / 5) * 1.5) * r * 1.05, y + 2.95 + Math.sin((i / 5) * 1.5) * r * 1.05, 8, K, { r1: q });
      p = q;
    }
    M.dark.prism(x, z, 0.12, y + 2.9 + r, y + 3.9 + r, 6, K, { r1: 0.03 });
    M.dark.prism(x, z, 0.24, y + 3.05 + r, y + 3.3 + r, 6, K);
  },
  // Upright flat slab of glass with mullions, framed in brick or stone
  curtain({ b, M, g }, key, t0, t1, y0, y1, nx, ny, off = 0.06, f = '#d9dcd8') {
    for (const s of b.segs)
      if (s.key === key) {
        const [a0, c0] = [sideAt(b, s, t0), sideAt(b, s, t1)].sort((p, r) => p - r),
          a = Math.max(0, a0),
          c = Math.min(s.L, c0),
          K = col(f);
        if (c - a < 1) continue;
        rect(M.glass, s, a, c, g + y0, g + y1, off, GLASS);
        for (let i = 0; i <= nx; i++) {
          const u = a + ((c - a) * i) / nx;
          plate(M.dark, s, u - 0.045, u + 0.045, g + y0, g + y1, off + 0.12, K, 'lr', off);
        }
        for (let i = 0; i <= ny; i++) {
          const y = g + y0 + ((y1 - y0) * i) / ny;
          plate(M.dark, s, a, c, y - 0.045, y + 0.045, off + 0.09, K, 'tb', off);
        }
      }
  },
  // Wall of glass between two points on the outline: panes from y0 to y1 with nx by ny divisions
  glazing({ b, M, g }, x0, z0, x1, z1, y0, y1, nx, ny, f = '#3b4044', off = 0.3) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      s = { a: [x0, z0], d: [(x1 - x0) / L, (z1 - z0) / L] },
      K = col(f);
    s.n = [-s.d[1], s.d[0]];
    const out = b.segs.find((q) => Math.abs(q.n[0] * s.n[0] + q.n[1] * s.n[1]) > 0.98 && Math.abs((x0 - q.a[0]) * q.n[0] + (z0 - q.a[1]) * q.n[1]) < 0.4);
    if (out) s.n = out.n;
    rect(M.lit, s, 0, L, g + y0, g + y1, off, GLASS); // a hall behind it, so all of it glows after dark
    for (let i = 0; i <= nx; i++) plate(M.dark, s, (L * i) / nx - 0.035, (L * i) / nx + 0.035, g + y0, g + y1, off + 0.1, K, 'lr', i % nx ? off : 0);
    for (let i = 0; i <= ny; i++) plate(M.dark, s, 0, L, g + y0 + ((y1 - y0) * i) / ny - 0.045, g + y0 + ((y1 - y0) * i) / ny + 0.045, off + 0.08, K, 'tb', i % ny ? off : 0);
  },
  // Glasshouse on a flat roof, ridge along x
  glasshouse({ M, g }, x0, z0, x1, z1, y, h, rise) {
    const Y = g + y,
      m = (z0 + z1) / 2,
      K = col('#c9cfd0'),
      n = Math.round((x1 - x0) / 1.4),
      e = Math.hypot(rise, m - z0);
    for (const [z, q] of [[z0, -1], [z1, 1]]) {
      M.lit.quad([x0, Y, z], [x1, Y, z], [x1, Y + h, z], [x0, Y + h, z], [0, 0, q], null, GLASS);
      M.lit.quad([x0, Y + h, z], [x1, Y + h, z], [x1, Y + h + rise, m], [x0, Y + h + rise, m], [0, (m - z0) / e, (q * rise) / e], null, GLASS);
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        M.dark.beam([x, Y, z], [x, Y + h, z], 0.07, K);
        M.dark.beam([x, Y + h, z], [x, Y + h + rise, m], 0.07, K);
      }
      M.dark.beam([x0, Y + h, z], [x1, Y + h, z], 0.09, K);
    }
    M.dark.beam([x0, Y + h + rise, m], [x1, Y + h + rise, m], 0.1, K);
    for (const [x, q] of [[x0, -1], [x1, 1]]) {
      M.lit.quad([x, Y, z0], [x, Y, z1], [x, Y + h, z1], [x, Y + h, z0], [q, 0, 0], null, GLASS);
      M.lit.tri([x, Y + h, z0], [x, Y + h, z1], [x, Y + h + rise, m], [q, 0, 0], null, GLASS);
    }
  },
  // Kittredge: steps down to The Underground
  ugSteps: steps,
  // Kauke: clock and crest on the south front of the tower, ironwork and planters by the arch
  kaukeFront({ b, M, TR, BR, D, g, groundAt }) {
    const P = D.parts[3],
      z = P.ax[3],
      s = { a: [-195.4, z], d: [1, 0], n: [0, 1] },
      y = P.e + 0.4;
    // raised centre of the parapet
    block(M.brick, s, -1.75, 1.75, y, y + 1.3, -0.4, 0.02, BR, 1.4);
    block(M.trim, s, -1.82, 1.82, y + 1.3, y + 1.45, -0.46, 0.09, TR);
    block(M.trim, s, -0.95, 0.95, y - 0.9, y + 2.15, -0.3, 0.12, TR);
    block(M.trim, s, -1.05, 1.05, y + 2.15, y + 2.32, -0.36, 0.2, TR);
    plate(M.trim, s, -0.45, 0.45, y + 1.0, y + 1.85, 0.2, shade(TR, 0.93), 'lrtb', 0.12);
    // clock face
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = a + Math.PI / 10,
        q = (t, r, o) => at(s, Math.cos(t) * r, y + 0.1 + Math.sin(t) * r, o);
      M.dark.tri(at(s, 0, y + 0.1, 0.16), q(a, 0.68, 0.16), q(c, 0.68, 0.16), [0, 0, 1], null, col('#f1efe6'));
      M.dark.quad(q(a, 0.68, 0.18), q(c, 0.68, 0.18), q(c, 0.78, 0.18), q(a, 0.78, 0.18), [0, 0, 1], null, IRON);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      M.dark.beam(
        at(s, Math.cos(a) * 0.5, y + 0.1 + Math.sin(a) * 0.5, 0.17),
        at(s, Math.cos(a) * 0.62, y + 0.1 + Math.sin(a) * 0.62, 0.17),
        0.045,
        IRON,
        0.02,
      );
    }
    M.dark.beam(at(s, 0, y + 0.1, 0.18), at(s, 0.3, y + 0.35, 0.18), 0.06, IRON, 0.02);
    M.dark.beam(at(s, 0, y + 0.1, 0.18), at(s, -0.12, y + 0.66, 0.18), 0.045, IRON, 0.02);
    // below the turrets the front is one flat mass with a single window either side of the arch
    for (const q of [-1, 1]) {
      const [a, c] = [q * 3.66, q * 7.35].sort((m, n) => m - n);
      block(M.brick, s, a, c, g - 2, g + 6.45, -3.4, 0.62, BR, 1.4, 'b');
      block(M.trim, s, a, c + 0.02, g + 6.45, g + 6.75, -3.4, 0.74, TR);
      block(M.trim, s, a, c, g - 2, g + 1.6, -3.4, 0.7, TR, 1.6, 'b');
      const pl = { ...s, a: [s.a[0], z + 0.62] };
      applied(M, pl, q * 5.5, g + 2.9, 1.1, 2.3, TR, { sur: 0.22 });
      plate(M.trim, pl, q * 5.5 - 0.95, q * 5.5 + 0.95, g + 5.42, g + 5.55, 0.2, TR);
      b.solids.push([s.a[0] + a, z + 0.6, s.a[0] + c, z + 0.6], [s.a[0] + q * 7.35, z - 3.4, s.a[0] + q * 7.35, z + 0.6]);
    }
    terrace({ b, M, TR, BR });
  },
  // Holden: stone shelf over the arched door between the twin turrets
  shelf({ M, TR, g }, x, z0, z1, y) {
    const s = { a: [x, z0], d: [0, 1], n: [-1, 0] };
    block(M.trim, s, 0, z1 - z0, g + y, g + y + 0.3, -0.1, 0.5, TR);
  },
  // Classical frame: pilasters, entablature and pediment. side, position, width, bottom, top, rise, depth, pilaster width
  pediment({ b, M, TR, g }, key, t, w, y0, y1, rise, d, pw) {
    for (const s of b.segs) {
      if (s.key !== key) continue;
      const u = sideAt(b, s, t),
        h = w / 2;
      if (u < h || u > s.L - h) continue;
      for (const q of [-1, 1]) {
        const c = u + q * (h - pw / 2);
        plate(M.trim, s, c - pw / 2, c + pw / 2, g + y0, g + y1 - 0.45, d * 0.6, TR, 'lr');
        plate(M.trim, s, c - pw / 2 - 0.06, c + pw / 2 + 0.06, g + y1 - 0.62, g + y1 - 0.45, d * 0.75, TR);
      }
      plate(M.trim, s, u - h - 0.05, u + h + 0.05, g + y1 - 0.45, g + y1, d * 0.8, TR);
      plate(M.trim, s, u - h - 0.18, u + h + 0.18, g + y1, g + y1 + 0.13, d + 0.12, TR);
      M.trim.tri(
        at(s, u - h, g + y1 + 0.13, d * 0.7),
        at(s, u + h, g + y1 + 0.13, d * 0.7),
        at(s, u, g + y1 + 0.1 + rise, d * 0.7),
        [s.n[0], 0, s.n[1]],
        null,
        TR,
      );
      for (const q of [-1, 1]) M.trim.beam(at(s, u + q * (h + 0.16), g + y1 + 0.16, d / 2), at(s, u, g + y1 + 0.16 + rise, d / 2), d + 0.2, TR, 0.14);
    }
  },
  // Raised glazed lantern along a ridge: part, length, half width, height
  monitor({ D, M, TR, RF }, pi, len, hw, h) {
    const P = D.parts[pi],
      F = frame(P),
      y = P.r - (hw * (P.r - P.e)) / F.hw,
      p = F.at(F.L / 2, 0, 0),
      U = { ax: [...F.at(F.L / 2 - len / 2, 0, 0), ...F.at(F.L / 2 + len / 2, 0, 0)].filter((_, i) => i % 3 !== 1).concat(hw) },
      G = frame(U),
      yt = P.r + h - 0.2;
    M.trim.box(p[0], p[2], F.d, len / 2, hw, y - 0.3, yt, TR, 2, 'tb');
    for (const s of [1, -1]) {
      const pl = sidePlane(G, s, hw);
      for (let i = 0; i < 6; i++) applied(M, pl, (len * (i + 0.5)) / 6, yt - 1.1, len / 6 - 0.3, 0.85, TR, { sur: 0 });
      M.roof.quad(
        G.at(-0.4, s * (hw + 0.4), yt),
        G.at(len + 0.4, s * (hw + 0.4), yt),
        G.at(len - hw, 0, yt + 1.9),
        G.at(hw, 0, yt + 1.9),
        norm([F.n[0] * s * 0.4, 1, F.n[1] * s * 0.4]),
        null,
        RF,
      );
      const t = s > 0 ? len + 0.4 : -0.4;
      M.roof.tri(
        G.at(t, hw + 0.4, yt),
        G.at(t, -hw - 0.4, yt),
        G.at(s > 0 ? len - hw : hw, 0, yt + 1.9),
        norm([F.d[0] * s * 0.4, 1, F.d[1] * s * 0.4]),
        null,
        RF,
      );
    }
  },
  // Rough stone facing in courses of mixed colour
  rubble({ b, M, g, rand }, key, t0, t1, y0, y1, d) {
    const K = ['#ab9b82', '#9c8d77', '#b3a288', '#a08369', '#98907f', '#bbad93'].map(col);
    for (const s of b.segs) {
      if (s.key !== key) continue;
      const [a, c] = [sideAt(b, s, t0), sideAt(b, s, t1)].sort((p, q) => p - q),
        p = Math.max(0, a),
        q = Math.min(s.L, c);
      if (q - p < 1) continue;
      const dr = s.open.filter((o) => o.u > p && o.u < q);
      block(M.trim, s, p, q, g + y1, g + y1 + 0.2, 0, d + 0.06, col('#d3ccbd'));
      for (const [u, n] of [
        [p, -1],
        [q, 1],
      ])
        M.trim.quad(at(s, u, g + y0, 0), at(s, u, g + y0, d), at(s, u, g + y1, d), at(s, u, g + y1, 0), [s.d[0] * n, 0, s.d[1] * n], null, K[0]);
      for (let y = g + y0; y < g + y1 - 0.05;) {
        const h = Math.min(0.3 + rand() * 0.25, g + y1 - y);
        for (let u = p; u < q - 0.01;) {
          const w = Math.min(0.5 + rand() * 0.8, q - u),
            e = q - u - w < 0.4 ? q : u + w;
          if (!dr.some((o) => o.u - o.w / 2 < e && o.u + o.w / 2 > u && o.y0 < y + h && o.y1 > y))
            rect(M.trim, s, u, e, y, y + h, d, K[(rand() * 6) | 0], 0.8);
          u = e;
        }
        y += h;
      }
      for (const o of dr) block(M.trim, s, o.u - o.w / 2 - 0.4, o.u + o.w / 2 + 0.4, o.y1 + 0.02, o.y1 + 0.35, 0, d + 0.05, col('#d3ccbd'));
    }
  },
  // Galpin: high front walls between stone-chequered octagonal turrets, with a deep pointed recess of tall windows
  galpinFront({ M, TR, BR, D, g, rand }) {
    const P = D.parts[1],
      F = frame(P);
    for (const [t, sg] of [
      [0, -1],
      [F.L, 1],
    ]) {
      const s = endPlane(F, t, sg),
        hw = 2.35,
        ys = g + 10.9,
        rise = 2,
        W = P.ax[4];
      block(M.brick, s, -W, W, P.e - 0.1, g + 15.9, -0.7, 0, BR, 1.4, 'b');
      block(M.trim, s, -W, W, g + 15.9, g + 16.1, -0.78, 0.08, TR);
      for (const q of [-1, 1]) {
        const c = at(s, q * (W - 0.55), 0, -0.2),
          r = 1.25,
          R = r * Math.cos(Math.PI / 8);
        M.brick.prism(c[0], c[2], r, g - 3, g + 16.5, 8, BR, { s: 1.4 });
        for (const y of [2.1, 11.6, 16.5]) M.trim.prism(c[0], c[2], r + 0.09, g + y, g + y + 0.24, 8, TR);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4,
            n = [Math.cos(a), Math.sin(a)],
            pl = { a: [c[0] + n[0] * R, c[2] + n[1] * R], d: [-n[1], n[0]], n },
            h = r * Math.sin(Math.PI / 8);
          M.trim.box(c[0] + n[0] * 1.03, c[2] + n[1] * 1.03, pl.d, 0.27, 0.13, g + 16.74, g + 17.3, TR);
          for (let y = 2.5 + (i % 2) * 0.45; y < 16; y += 0.9) {
            const e = rand() < 0.5 ? -h : h - 0.42;
            if (rand() < 0.75) rect(M.trim, pl, e, e + 0.42, g + y, g + y + 0.44, 0.012, shade(TR, 0.92 + rand() * 0.1));
          }
        }
      }
      rect(M.trim, s, -hw, hw, g + 4.5, ys, 0.01, shade(TR, 0.72));
      archFill(M.trim, s, 0, hw, ys, rise, 0.01, shade(TR, 0.72));
      archRing(M.trim, s, 0, hw, ys, rise, 0.34, 0.3, TR);
      for (const q of [-1, 1]) plate(M.trim, s, q > 0 ? hw : -hw - 0.34, q > 0 ? hw + 0.34 : -hw, g + 4.5, ys, 0.3, TR, 'lr');
      const pl = { ...s, a: at(s, 0, 0, 0.04).filter((_, j) => j !== 1) };
      for (const [y, h] of [
        [5.0, 2.2],
        [7.75, 3.6],
      ])
        for (const q of [-1.42, 0, 1.42]) applied(M, pl, q, g + y, 1.05, h + (y > 7 && !q ? 0.75 : 0), TR, { sur: 0.13, f: '#2b2825' });
      plate(M.trim, s, -hw - 0.4, hw + 0.4, g + 4.25, g + 4.5, 0.36, TR);
    }
  },
  // Square-piered loggia
  loggia({ b, M, TR, g }, x, z0, z1, n, dx, h, k) {
    const K = k ? col(k) : TR;
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      M.trim.box(x + dx, z, [1, 0], 0.3, 0.32, g - 2, g + h, K, 1.6, 'tb');
      b.solids.push([x + dx, z - 0.3, x + dx, z + 0.3]);
    }
    M.trim.box(
      x + dx / 2 + Math.sign(dx) * 0.15,
      (z0 + z1) / 2,
      [1, 0],
      Math.abs(dx) / 2 + 0.2,
      Math.abs(z1 - z0) / 2 + 0.35,
      g + h,
      g + h + 0.75,
      K,
      1.6,
    );
    M.trim.box(x + dx / 2 + Math.sign(dx) * 0.15, (z0 + z1) / 2, [1, 0], Math.abs(dx) / 2 + 0.15, Math.abs(z1 - z0) / 2 + 0.6, g - 2, g + 0.18, STEP, 1.6, 'b');
  },
  // Bornhuetter: the open yard between the wings, behind a frame of brick and concrete with upright glass fins,
  // after the plans and photographs of the architects (LTL)
  bornCourt({ b, D, M, BR, TR, g }) {
    const GR = col('#86a8a2'),
      WD = col('#96694a'),
      DK = col('#4d675e'),
      PV = col('#917a70'),
      y1 = b.f0 + b.h, // first floor and yard
      y2 = y1 + b.h,
      floor = y1 - 0.03,
      A = [-65.53, -342.4],
      C = [-56.2, -342.7], // line of the fins
      E = [-52.7, -353.5],
      C2 = [-54.5, -342.45], // line of the brick above, which stands further out
      E2 = [-50.8, -353.5],
      F0 = [-52.57, -355.1],
      soffit = b.f0 + 10.55,
      eave = 345.86,
      peak = 348.9;
    const wall = (buf, p, q, a0, a1, b0, b1, k, sc = 1.4) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = [(q[1] - p[1]) / L, 0, -(q[0] - p[0]) / L];
      buf.quad([p[0], a0, p[1]], [q[0], b0, q[1]], [q[0], b1, q[1]], [p[0], a1, p[1]], n, [0, a0 / sc, L / sc, b0 / sc, L / sc, b1 / sc, 0, a1 / sc], k);
    };
    // a straight beam or wall with its ends at different heights; t = thickness, to the left of p -> q
    const slab = (buf, p, q, y0, a1, b1, t, k, sc) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        m = [(-(q[1] - p[1]) / L) * t, ((q[0] - p[0]) / L) * t],
        P = [p[0] + m[0], p[1] + m[1]],
        Q = [q[0] + m[0], q[1] + m[1]];
      wall(buf, p, q, y0, a1, y0, b1, k, sc);
      wall(buf, Q, P, y0, b1, y0, a1, k, sc);
      wall(buf, P, p, y0, a1, y0, a1, k, sc);
      wall(buf, q, Q, y0, b1, y0, b1, k, sc);
      M.dark.quad([p[0], a1, p[1]], [q[0], b1, q[1]], [Q[0], b1, Q[1]], [P[0], a1, P[1]], up, null, TR);
      M.dark.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [Q[0], y0, Q[1]], [P[0], y0, P[1]], down, null, shade(TR, 0.8));
    };
    // green gables
    for (const [i, t] of [
      [0, 1],
      [1, 1],
    ]) {
      const P = D.parts[i],
        F = frame(P),
        x = F.L + 0.06,
        k = (P.r - P.e) / F.hw;
      M.dark.tri(F.at(x, F.hw, P.e - 0.02), F.at(x, -F.hw, P.e - 0.02), F.at(x, 0, P.r), [F.d[0] * t, 0, F.d[1] * t], null, GR);
      for (let u = -F.hw + 0.62; u < F.hw; u += 0.62) {
        const pl = endPlane(F, x + 0.006, 1);
        rect(M.dark, pl, u - 0.012, u + 0.012, P.e, P.r - k * Math.abs(u), 0, shade(GR, 0.62), 6);
      }
      for (const s of [1, -1]) M.dark.beam(F.at(F.L + 0.1, s * (F.hw + 0.3), P.e - k * 0.3), F.at(F.L + 0.1, 0, P.r + 0.03), 0.14, DK, 0.2);
    }
    // the yard: brick paving on a base of concrete, a bench wall along its south side, planting below
    const yard = [
      [-65.5, -355.1],
      [-50.9, -355.1],
      [-52.4, -350.2],
      [-53.9, -346.6],
      [-65.5, -346.6],
    ];
    M.brick.poly(yard, floor, true, PV, 0.8);
    for (const [p, q] of [
      [yard[0], yard[4]],
      [yard[4], yard[3]],
      [yard[3], yard[2]],
      [yard[2], yard[1]],
    ])
      wall(M.dark, p, q, g - 2, floor, g - 2, floor, TR, 2);
    slab(M.dark, [-65.4, -346.62], [-56.9, -346.62], g, floor + 0.46, floor + 0.46, 0.45, TR, 2);
    M.dark.box(-61.2, -347.05, [1, 0], 4.1, 0.24, floor + 0.38, floor + 0.46, col('#8b7a63'), 1.2);
    b.solids.push([-65.4, -346.6, -56.9, -346.6, floor - 3, floor + 1.1], [-56.9, -346.6, -56.9, -346.1, floor - 3, floor + 1.1]);
    // passage: paving under it and the ceiling, seen before the rooms are built
    const pass = [
      [-70.4, -356.1],
      [-65.5, -356.1],
      [-65.5, -353.3],
    ];
    M.brick.poly(pass, y1 + 0.012, true, PV, 0.8);
    M.dark.poly(pass, y2 - 0.32, false, TR, 2);
    // concrete columns
    for (const [x, z] of [
      [-60.9, -342.9],
      [-56.1, -342.9],
      [-54.9, -346.6],
      [-53.8, -350],
    ]) {
      M.dark.prism(x, z, 0.3, g - 2, y2 - 0.6, 14, TR);
      b.solids.push([x - 0.25, z, x + 0.25, z], [x, z - 0.25, x, z + 0.25]);
    }
    // pier at the north end
    M.dark.box(-51.75, -353.5, [1, 0], 0.95, 0.18, g - 2, soffit, TR, 2);
    b.solids.push([-52.7, -353.5, -50.8, -353.5]);
    // lettered beam, fins, top beam, brick
    slab(M.dark, A, C, y2 - 0.6, y2 + 0.32, y2 + 0.32, -0.45, TR, 2);
    slab(M.dark, [C[0] + 0.19, C[1] - 0.06], [E[0] + 0.1, E[1]], y2 - 0.6, y2 + 0.32, y2 + 0.32, -0.55, TR, 2);
    const FN = col('#a9d3cb');
    for (const [p, q] of [
      [A, C],
      [C, E],
    ]) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
        n = Math.round(L / 0.36);
      for (let i = 1; i < n; i++) {
        const x = p[0] + (d[0] * L * i) / n - d[1] * -0.22,
          z = p[1] + (d[1] * L * i) / n + d[0] * -0.22,
          t = 0.55, // each strip of glass is turned a little
          e = [d[0] * Math.cos(t) - d[1] * Math.sin(t), d[0] * Math.sin(t) + d[1] * Math.cos(t)];
        M.dark.box(x, z, e, 0.115, 0.012, y2 + 0.32, soffit, FN, 3, 'tb');
      }
      for (let i = 0; i <= 2; i++) M.dark.box(p[0] + (d[0] * L * i) / 2, p[1] + (d[1] * L * i) / 2, d, 0.06, 0.06, y2 + 0.3, soffit, col('#6e7b78'), 2, 'tb');
    }
    const S2 = [A, C2, E2, E, C];
    M.dark.poly(S2, soffit, false, TR, 2);
    for (const [p, q] of [
      [A, C2],
      [C2, E2],
    ]) {
      const s = { a: p, d: [(q[0] - p[0]) / Math.hypot(q[0] - p[0], q[1] - p[1]), (q[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1])] };
      s.n = [-s.d[1], s.d[0]];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      plate(M.dark, s, 0, L, soffit - 0.02, soffit + 0.34, 0.05, TR, 'tb');
    }
    slab(M.brick, A, C2, soffit + 0.1, eave, peak, -0.42, BR);
    slab(M.brick, C2, E2, soffit + 0.1, peak, eave + 0.9, -0.42, BR);
    slab(M.brick, E2, F0, soffit + 0.1, eave + 0.9, eave, -0.42, BR);
    M.dark.poly([E2, F0, E], soffit + 0.08, false, TR, 2);
    // entrances: a wooden box round each door
    for (const [x, z, d, n, side] of [
      [-65.5, -348.55, [0, 1], [1, 0], 1],
      [-59.75, -355.1, [-1, 0], [0, 1], 1],
    ]) {
      const w = 1.45,
        o = 1.75,
        s = { a: [x - d[0] * w, z - d[1] * w], d, n };
      block(M.dark, s, -0.1, 2 * w + 0.1, y1 + 2.45, y1 + 2.75, 0, o + 0.15, WD, 1.2);
      block(M.dark, s, 2 * w - 0.14, 2 * w, y1 - 0.3, y1 + 2.45, 0, o, WD, 1.2, 't');
      block(M.dark, s, w + 0.75, 2 * w - 0.14, y1 - 0.3, y1 + 0.55, 0.4, o, WD, 1.2);
      for (const [u, v] of [
        [0.05, o - 0.06],
        [w + 0.75, o - 0.06],
        [w + 0.75, 0.06],
      ])
        block(M.dark, s, u - 0.04, u + 0.04, y1, y1 + 2.45, v - 0.04, v + 0.04, col('#8d958f'), 2, 'tb');
      rect(M.glass, s, w + 0.79, 2 * w - 0.14, y1 + 0.55, y1 + 2.45, o - 0.06, GLASS);
      const Q = (u, v) => [s.a[0] + d[0] * u + n[0] * v, s.a[1] + d[1] * u + n[1] * v];
      b.solids.push([...Q(w + 0.72, 0.4), ...Q(w + 0.72, o)], [...Q(w + 0.72, o), ...Q(2 * w, o)], [...Q(2 * w, 0), ...Q(2 * w, o)]);
    }
    // undersides of the nooks
    for (const P of D.parts) if (P.hang) M.dark.poly(P.p, P.hang - 0.02, false, WD, 1.2);
    // small dark awnings over the windows, green downpipes
    for (const s of b.segs) {
      if (!['0S', '0N', '1E', '1W'].includes(s.key)) continue;
      for (const o of s.open) if (o.type === 'win' && o.w > 1.2 && o.w < 1.3 && o.floor > 0) plate(M.dark, s, o.u - 0.72, o.u + 0.72, o.y1 + 0.02, o.y1 + 0.1, 0.5, DK, 'lrtb');
      for (let u = 6.7; u < s.L - 2; u += 7.52) plate(M.dark, s, u - 0.06, u + 0.06, g, s.y1 - 0.2, 0.12, GR, 'lr');
    }
  },
  // Scot Center: brick piers under the deep green eaves, brick infill between tall windows, solar panels
  scotHall({ D, M, BR, TR, g }) {
    const P = D.parts[2],
      F = frame(P),
      k = (P.r - P.e) / F.hw,
      GN = col('#23483f'),
      BL = col('#26364f');
    for (const s of [1, -1]) {
      const pl = sidePlane(F, s, F.hw),
        n = 16;
      for (let i = 0; i <= n; i++) {
        const u = 1 + ((F.L - 2) * i) / n;
        block(M.brick, pl, u - 0.42, u + 0.42, g - 6, P.e - 0.2, 0.02, 0.75, BR, 1.4, 'b');
        block(M.trim, pl, u - 0.5, u + 0.5, g - 6, g - 0.4, 0.02, 0.85, TR, 1.6, 'b');
        plate(M.dark, pl, u - 0.07, u + 0.07, g - 2, P.e - 0.2, 0.9, GN, 'lr', 0.76);
      }
      M.dark.beam(at(pl, -1, P.e - k * 1.2 - 0.05, 1.25), at(pl, F.L + 1, P.e - k * 1.2 - 0.05, 1.25), 0.3, GN, 0.55);
    }
    for (const [t0, t1] of [[0.12, 0.88]])
      for (const [a, c] of [
        [0.3, 0.55],
        [0.6, 0.85],
      ]) {
        const n = [F.n[0] * k, 1, F.n[1] * k],
          y = (q) => P.r - k * F.hw * q + 0.12;
        const N = 24;
        for (let i = 0; i < N; i++) {
          const p = F.L * (t0 + ((t1 - t0) * (i + 0.04)) / N),
            q = F.L * (t0 + ((t1 - t0) * (i + 0.96)) / N);
          M.dark.quad(F.at(p, F.hw * a, y(a)), F.at(q, F.hw * a, y(a)), F.at(q, F.hw * c, y(c)), F.at(p, F.hw * c, y(c)), n, null, BL);
        }
      }
    for (const t of [0.29, 0.68]) {
      const p = F.at(F.L * t, 0, 0);
      M.trim.box(p[0], p[2], F.d, 3.6, 2, P.r - 1.5, P.r + 1.3, col('#8f928c'), 2);
      M.trim.box(p[0], p[2], F.d, 3.9, 2.3, P.r + 1.3, P.r + 1.5, GN, 2);
    }
  },
  // Belvedere tower at the Scot Center entrance: louvres, tall arched window, battlement
  scotTower({ D, M, TR, g }) {
    const P = D.parts[1],
      F = frame(P),
      z = P.e;
    for (const s of [endPlane(F, F.L, 1), sidePlane(F, 1, F.hw), sidePlane(F, -1, F.hw)]) {
      const u = s.d === F.d ? F.L / 2 : 0;
      for (const q of [-1.2, 1.2]) applied(M, s, u + q, z - 3.6, 1.5, 2.2, TR, { vent: 1 });
      plate(M.trim, s, u - 3.6, u + 3.6, z - 4.5, z - 4.2, 0.12, TR, 'tb');
      rect(M.glass, s, u - 1.7, u + 1.7, g + 2.4, g + 9.6, 0.05, GLASS);
      archFill(M.glass, s, u, 1.7, g + 9.6, 1.5, 0.05, GLASS);
      archRing(M.trim, s, u, 1.7, g + 9.6, 1.5, 0.3, 0.16, TR);
      for (const q of [-1.7, -0.6, 0.6, 1.7]) plate(M.dark, s, u + q - 0.05, u + q + 0.05, g + 2.4, g + 9.6, 0.12, col('#23483f'), 'lr', 0.05);
      for (const y of [4.2, 6, 7.8, 9.6]) rect(M.dark, s, u - 1.7, u + 1.7, g + y - 0.05, g + y + 0.05, 0.11, col('#23483f'));
    }
  },
  // Freedlander: seven tall dark windows between brick piers under a deep brick fascia
  colonnade({ D, M, BR, g }, x0, z0, x1) {
    const n = 7,
      top = D.parts[1].e,
      w = (x1 - x0) / n;
    for (let i = 0; i <= n; i++) M.brick.box(x0 + w * i, z0 - 0.62, [1, 0], 0.46, 0.85, g - 2, top - 2, BR, 1.4, 'b');
    for (let i = 0; i < n; i++) {
      const s = { a: [x0 + w * (i + 1), z0 - 0.06], d: [-1, 0], n: [0, -1] };
      rect(M.glass, s, 0.46, w - 0.46, g - 1, top - 2, 0, GLASS);
      for (const u of [0.5, w * 0.37, w * 0.63, w - 0.5]) plate(M.dark, s, u - 0.05, u + 0.05, g - 1, top - 2, 0.1, IRON, 'lr');
      for (const y of [g + 2.9, g + 5.2]) plate(M.dark, s, 0.46, w - 0.46, y - 0.05, y + 0.05, 0.08, IRON, 'tb');
    }
    M.brick.box((x0 + x1) / 2, z0 - 0.75, [1, 0], (x1 - x0) / 2 + 0.55, 1.1, top - 2, top + 0.55, BR, 1.4);
    M.trim.box((x0 + x1) / 2, z0 - 0.75, [1, 0], (x1 - x0) / 2 + 0.6, 1.15, top + 0.55, top + 0.7, col('#6d6252'), 1.6);
  },
  // Quoined corners
  quoins({ b, M, TR, g }, part, y1) {
    for (const s of b.segs)
      if (s.own === part && s.y0 == null && s.L > 4)
        for (const [u, q] of [
          [0, 1],
          [s.L, -1],
        ])
          for (let y = 0.1, i = 0; y < y1 - 0.4; y += 0.45, i++) {
            const w = i % 2 ? 0.34 : 0.6;
            plate(M.trim, s, Math.min(u, u + q * w), Math.max(u, u + q * w), g + y, g + y + 0.4, 0.04, TR, 'tb');
          }
  },
  // Simple porch: roof slab on posts along a side
  porch({ M, TR, RF, g }, x, z, hx, hz, h, k) {
    const K = k ? col(k) : TR;
    M.trim.box(x, z, [1, 0], hx, hz, g - 1, g + 0.45, STEP, 1.6, 'b');
    for (const i of [-1, -0.33, 0.33, 1])
      for (const j of [-1, 1]) M.trim.box(x + i * (hx - 0.2), z + j * (hz - 0.2), [1, 0], 0.12, 0.12, g + 0.45, g + h, K, 1.6, 'tb');
    M.trim.box(x, z, [1, 0], hx + 0.15, hz + 0.15, g + h, g + h + 0.3, K, 1.6);
    M.roof.box(x, z, [1, 0], hx + 0.25, hz + 0.25, g + h + 0.3, g + h + 0.42, RF, 2);
  },
};

// For the student houses in old-houses.js
export { applied, at, chimney, dormer, frame, plate, rect, roof };

// ---------------------------------------------------------------------------
// Neighbourhood houses: two-storey frame and brick houses with porches, gables and chimneys, kept cheap.
// ---------------------------------------------------------------------------
const SIDING = ['#e4e2da', '#d6d0c2', '#b4bcb8', '#c4b594', '#94604c', '#c6ced1', '#a59c8c', '#83503f', '#d9cfb4', '#8f9b8c', '#ebe8df', '#b9a78a'],
  SHINGLE = ['#54524f', '#62564a', '#4a5057', '#69625a', '#5b4a44', '#474747'];
export function houses(list, groundAt, ways = []) {
  const M = { wall: new Buf(), roof: new Buf(), glass: new Buf() },
    white = col('#efece4'),
    pts = ways
      .filter((w) => !/foot|path|steps|cycle/.test(w.h))
      .flatMap((w) => w.p.map((p, i) => [p, w.p[i + 1]]))
      .filter((q) => q[1]);
  const roadDist = (x, z) => {
    let m = 1e9;
    for (const [p, q] of pts) {
      const dx = q[0] - p[0],
        dz = q[1] - p[1],
        t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
      m = Math.min(m, Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t));
    }
    return m;
  };
  list.forEach((D, q) => {
    const r = (n) => (Math.imul(q * 73 + n * 151 + 17, 2654435761) >>> 0) / 4294967296,
      K = col(SIDING[(r(1) * SIDING.length) | 0]),
      RF = col(SHINGLE[(r(2) * SHINGLE.length) | 0]),
      small = Math.max(...D.parts.map((p) => p.e)) - D.g < 3.1,
      area = D.w.reduce((s, w) => s + Math.hypot(w[2] - w[0], w[3] - w[1]), 0),
      home = area < 75 && !(small && area < 30),
      H = 2.75;
    // the front faces the nearest street
    let front = null,
      best = 1e9;
    const S = D.w.map(([x0, z0, x1, z1, y0, y1, own]) => {
      const L = Math.hypot(x1 - x0, z1 - z0),
        d = [(x1 - x0) / L, (z1 - z0) / L],
        s = { a: [x0, z0], d, n: [d[1], -d[0]], L, y0, y1, own };
      if (home && y0 == null && L > 4.5) {
        const p = at(s, L / 2, 0, 5),
          m = roadDist(p[0], p[2]);
        if (m < best) {
          best = m;
          front = s;
        }
      }
      return s;
    });
    for (const s of S) {
      const lo = s.y0 ?? D.g - 3,
        { L, y1 } = s;
      rect(M.wall, s, 0, L, lo, y1, 0, K, 1.2);
      if (s.y0 == null && home) rect(M.wall, s, 0, L, lo, D.g + 0.45, 0.03, col('#8d8a82'), 3);
      if (s.y0 != null || L < 2.4) continue;
      const m = Math.max(1, Math.floor(L / 3)),
        door = s === front ? (r(3) * m) | 0 : -1;
      for (let f = 0; f < Math.min(3, Math.floor((y1 - D.g + 0.4) / H)); f++)
        for (let i = 0; i < m; i++) {
          const u = (L * (i + 0.5)) / m,
            y = D.g + 0.55 + f * H + 0.75;
          if (f === 0 && i === door) {
            rect(M.wall, s, u - 0.62, u + 0.62, D.g + 0.45, D.g + 2.75, 0.03, white, 3);
            rect(M.wall, s, u - 0.48, u + 0.48, D.g + 0.45, D.g + 2.6, 0.05, col(['#5b2f28', '#2f4238', '#36424f', '#6b4a30'][(r(4) * 4) | 0]), 3);
            rect(M.glass, s, u - 0.3, u + 0.3, D.g + 1.6, D.g + 2.4, 0.07, GLASS);
            continue;
          }
          if (y + 1.5 > y1 || r(20 + f * 9 + i) < 0.12) continue;
          const w = r(5) < 0.3 && f === 0 ? 0.85 : 0.44;
          rect(M.wall, s, u - w - 0.1, u + w + 0.1, y - 0.12, y + 1.42, 0.03, white, 3);
          rect(M.glass, s, u - w, u + w, y, y + 1.3, 0.05, GLASS);
          rect(M.wall, s, u - w, u + w, y + 0.62, y + 0.68, 0.06, white, 3);
          if (w > 0.6) rect(M.wall, s, u - 0.04, u + 0.04, y, y + 1.3, 0.06, white, 3);
        }
    }
    if (front && r(6) < 0.8 && front.y1 - D.g > 2.9) {
      // front porch with posts and steps
      const s = front,
        full = r(7) < 0.6,
        a = full ? 0.15 : s.L * 0.22,
        c = full ? s.L - 0.15 : s.L * 0.78,
        dp = 1.9,
        y = D.g + 0.42,
        yt = D.g + 2.95,
        box = (u0, u1, o0, o1, y0, y2, k, skip = '') => {
          const m = at(s, (u0 + u1) / 2, 0, (o0 + o1) / 2);
          M.wall.box(m[0], m[2], s.d, (u1 - u0) / 2, (o1 - o0) / 2, y0, y2, k, 3, skip);
        };
      box(a, c, 0, dp, D.g - 1.5, y, col('#a39d92'), 'b');
      const n = full ? 4 : 2;
      for (let i = 0; i <= n - 1; i++) {
        const u = a + 0.15 + ((c - a - 0.3) * i) / (n - 1);
        box(u - 0.08, u + 0.08, dp - 0.25, dp - 0.09, y, yt, white, 'tb');
      }
      box(a, c, dp - 0.3, dp - 0.04, yt - 0.18, yt + 0.02, white);
      const N = [s.n[0] * 0.35, 1, s.n[1] * 0.35];
      M.roof.quad(
        at(s, a - 0.25, yt, dp + 0.2),
        at(s, c + 0.25, yt, dp + 0.2),
        at(s, c + 0.25, yt + 0.8, 0.01),
        at(s, a - 0.25, yt + 0.8, 0.01),
        N,
        [0, 0, 2, 0, 2, 0.7, 0, 0.7],
        RF,
      );
      for (const u of [a - 0.25, c + 0.25])
        M.wall.tri(
          at(s, u, yt, dp + 0.2),
          at(s, u, yt, 0),
          at(s, u, yt + 0.8, 0),
          [s.d[0] * (u > a ? 1 : -1), 0, s.d[1] * (u > a ? 1 : -1)],
          null,
          white,
        );
      const p = at(s, (a + c) / 2, 0, dp + 0.4),
        gy = groundAt(p[0], p[2]);
      box((a + c) / 2 - 0.7, (a + c) / 2 + 0.7, dp, dp + 0.6, gy - 1, (gy + y) / 2, col('#a39d92'), 'b');
    }
    const C = {
      b: { data: D },
      S: { cope: 0, ov: 0.35, attic: home ? [[0, 0.16, 0.8, 1.05]] : [], atticOpt: { f: '#efece4', sur: 0.09 }, trim: '#e4e1d8', gutter: '#d8d5cb' },
      D,
      M: { roof: M.roof, brick: M.wall, trim: M.wall, dark: M.wall, glass: M.glass },
      BR: K,
      TR: white,
      RF,
      wallB: M.wall,
      g: D.g,
    };
    D.parts.forEach((P, i) => !(P.open && S.court === i) && roof(C, P, i));
    // a cross gable and a chimney break up the bigger roofs
    let big = -1,
      bl = 0;
    D.parts.forEach((P, i) => {
      if ((P.t === 'gable' || P.t === 'hip') && P.r - P.e > 1.8) {
        const l = Math.hypot(P.ax[2] - P.ax[0], P.ax[3] - P.ax[1]);
        if (l > bl) {
          bl = l;
          big = i;
        }
      }
    });
    if (home && big >= 0) {
      const P = D.parts[big],
        F = frame(P);
      if (r(8) < 0.75) {
        const p = F.at(F.L * (0.25 + 0.5 * r(9)), (r(10) - 0.5) * 1.4, 0);
        M.wall.box(p[0], p[2], F.d, 0.42, 0.42, P.r - 1.2, P.r + 0.9, col('#7d4c3d'), 3, 'b');
      }
      if (P.t === 'gable' && front && front.own === big && Math.abs(front.d[0] * F.d[0] + front.d[1] * F.d[1]) > 0.8 && F.L > 7 && r(11) < 0.6) {
        const s = front.n[0] * F.n[0] + front.n[1] * F.n[1] > 0 ? 'P' : 'M';
        gable(C, [
          big,
          s,
          0.3 + 0.4 * r(12),
          Math.min(4.2, F.L * 0.4),
          2.6,
          { pr: 0.05, over: 0.25, eave: 0.25, board: '#e4e1d8', win: [0.25, 0.75, 1] },
        ]);
      }
    }
  });
  return M;
}
