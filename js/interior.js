// Interiors: partitions, floors, ceilings, stairs and furniture, built when you come close.
import { Buf, col, shade, inPoly, edgeDist } from './geo.js';
import { solidPieces } from './exterior.js';

const WALL = col('#ece6d8'), CEIL = col('#f4f2ec'), OAK = col('#c19a63'), OAKD = col('#8a5a34'), WALNUT = col('#5f3d27'), NAVY = col('#27354a'), WHITE = col('#f1f0ec'), STEEL = col('#a9adb0'), BLACK = col('#26272a'), GREY = col('#7c8187'), ONE = [1, 1, 1];
const ACC = ['#e0ad2b', '#4a6584', '#4f8a88', '#e0ad2b', '#b65b3a', '#6a7f55'].map(col), FAB = ['#5f676c', '#7b6650', '#39506b', '#7a3034', '#6d7358', '#8d8470'].map(col), BED = ['#2b3d5c', '#8c2f39', '#50705c', '#c7b48a', '#5a4a78', '#d6d3cc', '#37393f', '#b26b3c'].map(col);

export function interior(b, solids, build = true) {
  const M = { paint: new Buf(), wood: new Buf(), carpet: new Buf(), tile: new Buf(), furn: new Buf(), books: new Buf(), light: new Buf() }, plates = [], S = b.spec, H = b.h, CT = H - .22;
  let seed = b.name.length * 7919 + 13; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0];
  const solid = (x0, z0, x1, z1, y0, y1) => solids && solids(x0, z0, x1, z1, y0, y1);
  const wall = (a, c, y0, y1, k, th = .11, hit = true) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .03) return; if (build) M.paint.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, [(c[0] - a[0]) / L, (c[1] - a[1]) / L], L / 2, th / 2, y0, y1, k, 1, 'b'); if (hit) solid(...a, ...c, y0, y1); };
  // Wall with a doorway: gap centred at u, optionally with an open door leaf.
  const gapWall = (at, u0, u1, g, gw, y, k, leaf, gh = 2.12) => {
    wall(at(u0), at(g - gw / 2), y, y + CT, k); wall(at(g + gw / 2), at(u1), y, y + CT, k); wall(at(g - gw / 2), at(g + gw / 2), y + gh, y + CT, k, .11, false);
    if (!build) return; const a = at(g - gw / 2), c = at(g + gw / 2), e = [(c[0] - a[0]) / gw, (c[1] - a[1]) / gw];
    for (const p of [a, c]) M.furn.box(p[0], p[1], e, .04, .085, y, y + gh + .06, OAKD); M.furn.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, e, gw / 2, .085, y + gh, y + gh + .06, OAKD);
    if (leaf) { const dv = leaf, h = [a[0] + dv[0] * .5 + e[0] * .06, a[1] + dv[1] * .5 + e[1] * .06]; M.furn.box(h[0], h[1], dv, gw / 2 - .02, .022, y + .01, y + gh - .01, OAKD); const kx = [a[0] + dv[0] * .86 + e[0] * .1, a[1] + dv[1] * .86 + e[1] * .1]; M.furn.box(kx[0], kx[1], dv, .05, .03, y + 1, y + 1.04, STEEL); }
  };
  const panel = (x, z, d, y, w = .3, l = .6, c = CT) => { M.light.box(x, z, d, l, w, y + c - .035, y + c - .005, ONE, 1, 't'); };
  const slab = (pts, y, buf, s = 2, k = ONE) => { M[buf].poly(pts, y, true, k, s); };
  const ceil = (pts, y, c = CT) => M.paint.poly(pts, y + c, false, CEIL, 1);

  // Inner face of the outside walls
  if (build) for (const s of b.segs) {
    if (s.y0 > b.f0 + b.n * H - .5) continue; const at = (u, y, o) => [s.a[0] + s.d[0] * u - s.n[0] * o, y, s.a[1] + s.d[1] * u - s.n[1] * o], n = [-s.n[0], 0, -s.n[1]];
    solidPieces(b, s, Math.max(b.f0, s.y0 ?? -1e9), Math.min(s.y1, b.f0 + b.n * H), (a, c, p, q) => M.paint.quad(at(a, p, .3), at(c, p, .3), at(c, q, .3), at(a, q, .3), n, null, WALL));
  }
  const floorFor = t => 'btVU'.includes(t) && t !== 't' ? 'tile' : t === 'K' ? 'tile' : 'LQGO'.includes(t) ? 'carpet' : S.approx && t !== 'C' && b.key === 'douglass' ? 'tile' : 'wood';

  const box = (r, u0, v0, u1, v1, y0, y1, k, buf = M.furn, s = 1) => { if (!build) return; const m = [(u0 + u1) / 2, (v0 + v1) / 2]; buf.box(r.c[0] + r.du[0] * m[0] + r.dv[0] * m[1], r.c[1] + r.du[1] * m[0] + r.dv[1] * m[1], r.du, Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, r.y + y0, r.y + y1, k, s, y0 <= 0 ? 'b' : ''); };
  const pt = (r, u, v) => [r.c[0] + r.du[0] * u + r.dv[0] * v, r.c[1] + r.du[1] * u + r.dv[1] * v];
  const block = (r, u0, v0, u1, v1, h) => { const P = [pt(r, u0, v0), pt(r, u1, v0), pt(r, u1, v1), pt(r, u0, v1)]; for (let i = 0; i < 4; i++) solid(...P[i], ...P[(i + 1) % 4], r.y, r.y + h); };
  const F = { // furniture, in room coordinates: u across, v from the hallway to the window
    bed(r, sg, v0, bunk) { const e = sg * (r.W / 2 - .1), i = sg * (r.W / 2 - 1.08), k = pick(BED), v1 = v0 + 2.05; for (const v of [v0, v1 - .06]) box(r, e, v, i, v + .06, 0, bunk ? 1.75 : .95, OAK); for (const y of bunk ? [.38, 1.32] : [.42]) { box(r, e, v0, i, v1, y, y + .1, OAK); box(r, e, v0 + .05, i, v1 - .05, y + .1, y + .28, k); box(r, e, v1 - .55, i, v1 - .1, y + .28, y + .4, WHITE); } block(r, e, v0, i, v1, 1); },
    desk(r, sg, v0, k = OAK) { const e = sg * (r.W / 2 - .1), i = sg * (r.W / 2 - .7), v1 = v0 + 1.1; box(r, e, v0, i, v1, .7, .75, k); box(r, e, v0, i, v0 + .04, 0, .7, k); box(r, e, v1 - .4, i, v1, 0, .7, shade(k, .92)); box(r, e, v0, e - sg * .26, v1, 1.1, 1.13, k); box(r, e, v0, e - sg * .26, v1, 1.45, 1.48, k); box(r, e, v0, e - sg * .26, v0 + .03, .75, 1.5, k); box(r, e, v1 - .03, e - sg * .26, v1, .75, 1.5, k); for (let j = 0; j < 6; j++) box(r, e, v0 + .08 + j * .06, e - sg * .2, v0 + .13 + j * .06, 1.13, 1.34 + R() * .08, pick(BED)); box(r, e - sg * .2, v0 + .55, e - sg * .23, v0 + .95, .85, 1.08, BLACK); block(r, e, v0, i, v1, 1); F.chair(r, sg * (r.W / 2 - 1), v0 + .4, sg); },
    chair(r, u, v, sg, k = BLACK) { box(r, u - .21, v - .21, u + .21, v + .21, .43, .47, k); box(r, u - sg * .21, v - .2, u - sg * .18, v + .2, .47, .88, k); for (const a of [-.18, .18]) for (const c of [-.18, .18]) box(r, u + a - .015, v + c - .015, u + a + .015, v + c + .015, 0, .43, STEEL); },
    wardrobe(r, sg) { if (r.attic) return; const e = sg * (r.W / 2 - .08); if (r.W < 2.5) return; const i = Math.max(.62, r.W / 2 - 1.8); box(r, e, .12, sg * i, .72, 0, 2.05, OAK); box(r, sg * (i + r.W / 2 - .08) / 2 - .01, .72, sg * (i + r.W / 2 - .08) / 2 + .01, .735, .1, 2, OAKD); block(r, e, .12, sg * i, .72, 2); },
    sofa(r, u, v, w, facing, k = pick(FAB)) { box(r, u - w / 2, v - .42, u + w / 2, v + .42, .12, .44, k); box(r, u - w / 2, facing > 0 ? v - .42 : v + .2, u + w / 2, facing > 0 ? v - .2 : v + .42, .44, .84, k); for (const g of [-1, 1]) box(r, u + g * w / 2 - .09, v - .42, u + g * w / 2 + .09, v + .42, .12, .62, shade(k, .9)); block(r, u - w / 2, v - .42, u + w / 2, v + .42, .8); },
    table(r, u, v, w, d, h, k = OAK) { box(r, u - w / 2, v - d / 2, u + w / 2, v + d / 2, h - .05, h, k); for (const a of [-1, 1]) for (const c of [-1, 1]) box(r, u + a * (w / 2 - .06) - .03, v + c * (d / 2 - .06) - .03, u + a * (w / 2 - .06) + .03, v + c * (d / 2 - .06) + .03, 0, h - .05, shade(k, .8)); block(r, u - w / 2, v - d / 2, u + w / 2, v + d / 2, h); },
    rug(r, u, v, w, d, k) { box(r, u - w / 2, v - d / 2, u + w / 2, v + d / 2, .004, .014, k); },
    shelf(r, u0, v0, u1, v1, h) { box(r, u0, v0, u1, v1, 0, .08, OAKD); const al = Math.abs(u1 - u0) > Math.abs(v1 - v0), P = (a, c, y0, y1, k) => al ? box(r, u0 + (u1 - u0) * a, v0 + .03, u0 + (u1 - u0) * c, v1 - .03, y0, y1, k, M.books) : box(r, u0 + .03, v0 + (v1 - v0) * a, u1 - .03, v0 + (v1 - v0) * c, y0, y1, k, M.books); for (let y = .08; y < h - .2; y += .36) { box(r, u0, v0, u1, v1, y, y + .025, OAKD); const g = .3 + R() * .5; P(.02, g - .03, y + .025, y + .25 + R() * .05, ONE); P(g + R() * .05, .97 - R() * .2, y + .025, y + .25 + R() * .05, [.9, .86, .8]); } box(r, u0, v0, u1, v1, h - .03, h, OAKD); for (const e of [0, 1]) al ? box(r, e ? u1 : u0, v0, (e ? u1 : u0) + .03, v1, 0, h, OAKD) : box(r, u0, e ? v1 : v0, u1, (e ? v1 : v0) + .03, 0, h, OAKD); block(r, u0, v0, u1, v1, h); },
    board(r, u, v, w, k = pick(ACC)) { box(r, u - w / 2, v - .02, u + w / 2, v + .02, 1, 2, k); },
  };
  const furnish = r => {
    const { W, D, type: t } = r, hi = Math.max(.9, D - 2.2);
    if (t === 's' || t === 'd' || t === 't') {
      const g = R() < .5 ? 1 : -1, acc = pick(ACC);
      if (t === 's') { F.bed(r, g, hi); F.desk(r, -g, Math.min(hi + .2, D - 1.3)); F.wardrobe(r, g); }
      else if (W < 3.2) { F.bed(r, g, hi, 1); F.desk(r, -g, D - 1.3); F.desk(r, -g, D - 2.6); F.wardrobe(r, g); }
      else { F.bed(r, 1, hi, t === 't' && g > 0); F.bed(r, -1, hi, t === 't' && g < 0); if (D > 4) { F.desk(r, 1, hi - 1.35); F.desk(r, -1, hi - 1.35); } F.wardrobe(r, 1); F.wardrobe(r, -1); if (t === 't' && r.solo) F.desk(r, 1, .9); }
      if (build) { box(r, -g * (W / 2 - .062), .75, -g * (W / 2 - .07), D, .1, CT - .05, acc, M.paint); if (R() < .75) F.rug(r, 0, D * .55, Math.min(1.5, W * .4), 2, pick(FAB)); const n = 2 + R() * 4 | 0; for (let i = 0; i < n; i++) { const v = .9 + R() * (D - 1.5), y = 1.55 + R() * .5; box(r, g * (W / 2 - .062), v, g * (W / 2 - .075), v + .3 + R() * .35, y, y + .35 + R() * .2, pick([...ACC, ...BED])); } }
    } else if (t === 'b') { const v0 = W < 2.9 ? D - 1.15 : .15;
      box(r, -W / 2 + .1, v0, -W / 2 + .62, Math.min(D - .3, v0 + 2.25), .78, .86, WHITE); box(r, -W / 2 + .062, v0, -W / 2 + .08, Math.min(D - .3, v0 + 2.25), 1.1, 1.95, col('#cfdadd')); for (let i = 0; i < 2; i++) box(r, -W / 2 + .22, v0 + .3 + i, -W / 2 + .55, v0 + .65 + i, .86, .875, STEEL); block(r, -W / 2, v0, -W / 2 + .62, Math.min(D - .3, v0 + 2.25), .9);
      const n = Math.max(1, Math.floor((D - .4) / 1.05)); if (W > 3.2) for (let i = 0; i < n; i++) { const v = .3 + i * 1.05; box(r, W / 2 - 1.45, v, W / 2 - .06, v + .03, .15, 1.95, GREY); box(r, W / 2 - 1.45, v + .03, W / 2 - 1.42, v + .35, .15, 1.95, GREY); if (i % 3 < 2) { box(r, W / 2 - .75, v + .35, W / 2 - .25, v + .72, 0, .42, WHITE); box(r, W / 2 - .25, v + .3, W / 2 - .08, v + .77, 0, .85, WHITE); } else box(r, W / 2 - 1.3, v + .1, W / 2 - .1, v + 1, .02, .06, STEEL); block(r, W / 2 - 1.45, v, W / 2 - .06, v + .03, 2); }
    } else if (t === 'K') kitchen(r, -W / 2, W / 2, D);
    else if (t === 'L' || t === 'Q' || t === 'A') {
      const n = Math.max(1, Math.floor(W / 4.6)); for (let i = 0; i < n; i++) { const u = -W / 2 + W * (i + .5) / n; if (r.door && Math.abs(u) < 2) continue; if (t === 'Q') { F.table(r, u, D / 2, Math.min(2.2, W / n - 1), 1, .74); for (const a of [-.55, .55]) for (const c of [-1, 1]) chairV(r, u + a, D / 2 + c * .78, c); } else { F.rug(r, u, D / 2, 3, 2.6, pick(FAB)); F.sofa(r, u, D - .75, 2, -1); F.sofa(r, u, D / 2 - 1.15, .85, 1); F.table(r, u, D / 2 + .3, 1.1, .6, .42); } }
      if (build) { box(r, -W / 2 + .062, D * .3, -W / 2 + .1, D * .3 + 1.3, 1.05, 1.8, BLACK); box(r, W / 2 - .062, .8, W / 2 - .07, D, .1, CT - .05, pick(ACC), M.paint); }
      if (t === 'L' && W > 8 && 'andrews luce babcock kenarden'.includes(b.key)) { const q = { ...r, c: pt(r, W / 2 - 1.5, 0) }; box(q, -1.1, .06, 1.1, .5, 0, CT, OAKD); box(q, -.6, .5, .6, .52, 0, .85, BLACK); box(q, -.35, .52, .35, .54, .1, .4, col('#ff9a3c'), M.light); box(q, -1.25, .06, 1.25, .62, 1.2, 1.3, WALNUT); block(q, -1.1, .06, 1.1, .55, 2); }
    } else if (t === 'o' || t === 'E') { if (W > 5) { F.sofa(r, -W / 4, D - .7, 1.9, -1); F.table(r, -W / 4, D - 1.9, .9, .5, .42); F.sofa(r, W / 4, D - .7, 1.9, -1); } else if (r.floor === 0 && build) F.board(r, 0, .04, 0); if (t === 'E' && build) F.rug(r, 0, D - .8, 1.6, 1.4, col('#3b3d40')); }
    else if (t === 'G') { F.table(r, -W / 5, D / 2, 2.6, 1.4, .82, col('#5b3a22')); box(r, -W / 5 - 1.2, D / 2 - .6, -W / 5 + 1.2, D / 2 + .6, .82, .83, col('#1f6b4a')); if (W > 6) { F.table(r, W / 4, D / 2, 1.5, 2.6, .76, col('#1f4f7a')); box(r, W / 4 - .78, D / 2 - .01, W / 4 + .78, D / 2 + .01, .76, .9, WHITE); } }
    else if (t === 'D') for (let u = -W / 2 + 1.5; u < W / 2 - 1; u += 2.6) for (let v = 1.3; v < D - .8; v += 2.1) dine(r, u, v);
    else if (t === 'C') { box(r, -W / 2 + .062, .5, -W / 2 + .09, D - .5, .95, 2.15, col('#26382f')); box(r, -W / 2 + .062, .45, -W / 2 + .12, D - .45, .88, .95, OAK); F.table(r, -W / 2 + 1.5, D / 2, .7, 1.5, .76); for (let u = -W / 2 + 3; u < W / 2 - .6; u += 1.35) for (let v = .9; v < D - .5; v += 1.15) if (Math.abs(u) > .75 || v > 1.4) { box(r, u - .28, v - .3, u + .22, v + .3, .7, .73, OAK); box(r, u - .02, v - .02, u + .02, v + .02, 0, .7, STEEL); F.chair(r, u + .5, v, -1, NAVY); block(r, u - .28, v - .3, u + .22, v + .3, .8); } }
    else if (t === 'O') { F.desk(r, 1, D * .4, OAKD); F.shelf(r, -W / 2 + .08, .9, -W / 2 + .38, D - .4, 2.1); chairV(r, 0, D * .7, 1); }
    else if (t === 'X') F.shelf(r, -W / 2 + .3, D - .5, W / 2 - .3, D - .12, 2);
    else if (t === 'V') { box(r, -.55, -.075, .55, -.055, 0, 2.1, STEEL); box(r, -.008, -.08, .008, -.05, 0, 2.1, BLACK); box(r, .72, -.075, .82, -.055, 1.05, 1.25, STEEL); }
  };
  const chairV = (r, u, v, s, k = BLACK) => { box(r, u - .21, v - .21, u + .21, v + .21, .43, .47, k); box(r, u - .2, v + s * .18, u + .2, v + s * .21, .47, .88, k); for (const a of [-.18, .18]) for (const c of [-.18, .18]) box(r, u + a - .015, v + c - .015, u + a + .015, v + c + .015, 0, .43, STEEL); };
  const dine = (r, u, v) => { F.table(r, u, v, 1.5, .85, .75, OAK); for (const a of [-.4, .4]) for (const s of [-1, 1]) chairV(r, u + a, v + s * .66, s, WALNUT); };
  const kitchen = (r, u0, u1, D) => { const a = u0 + .1, z = Math.min(u1 - .1, u0 + 4.4); box(r, a, D - .66, z - .8, D - .04, 0, .88, OAK); box(r, a, D - .68, z - .8, D - .04, .88, .93, WHITE); box(r, z - .78, D - .74, z, D - .04, 0, 1.85, STEEL); box(r, a + .9, D - .69, a + 1.55, D - .66, .15, .8, BLACK); box(r, a + .95, D - .6, a + 1.5, D - .14, .93, .94, BLACK); box(r, a, D * .45, a + .62, D - .7, 0, .92, OAK); box(r, -.9, D * .42, .9, D * .42 + .8, 0, .95, WHITE); block(r, -.9, D * .42, .9, D * .42 + .8, 1); block(r, a, D - .68, z, D, 1); for (const u of [-.6, 0, .6]) { box(r, u - .18, D * .42 - .45, u + .18, D * .42 - .1, .62, .67, WALNUT); box(r, u - .02, D * .42 - .3, u + .02, D * .42 - .26, 0, .62, STEEL); } };

  const stairs = r => {
    const { W, D } = r, near = 1.25, far = 1.15, run = D - near - far, n = 9, k = r.floor;
    if (k < b.n - 1) {
      if (build) { for (let i = 0; i < n; i++) { const v = near + run * i / n, y = (i + 1) / n * H / 2; box(r, -W / 2 + .06, v, -.05, v + run / n + .01, Math.max(0, y - .32), y, col('#8f8a80')); box(r, -W / 2 + .06, v, -.05, v + .04, y - .02, y + .004, BLACK); const v2 = D - far - run * (i + 1) / n, y2 = H / 2 + (i + 1) / n * H / 2; box(r, .05, v2, W / 2 - .06, v2 + run / n + .01, y2 - .32, y2, col('#8f8a80')); box(r, .05, v2 + run / n - .04, W / 2 - .06, v2 + run / n, y2 - .02, y2 + .004, BLACK); }
        box(r, -W / 2 + .06, D - far, W / 2 - .06, D, H / 2 - .2, H / 2, col('#8f8a80'));
        const q = (u, v, y) => { const p = pt(r, u, v); return [p[0], r.y + y, p[1]]; }; M.furn.beam(q(-.05, near, .95), q(-.05, D - far, H / 2 + .95), .06, OAKD); M.furn.beam(q(.05, D - far, H / 2 + .95), q(.05, near, H + .95), .06, OAKD); for (let i = 0; i <= n; i++) { const v = near + run * i / n; box(r, -.06, v - .012, -.04, v + .012, i / n * H / 2, i / n * H / 2 + .95, BLACK); box(r, .04, v - .012, .06, v + .012, H - i / n * H / 2, H - i / n * H / 2 + .95, BLACK); } }
      const p = pt(r, 0, near), c = pt(r, 0, D - far); solid(...p, ...c, r.y + .3, r.y + H * .98);
    }
    if (k === 0) { const p = pt(r, .05, near), c = pt(r, W / 2, near); if (build) wall(p, c, r.y, r.y + CT, WALL); else solid(...p, ...c, r.y, r.y + CT); }
    if (k === b.n - 1) { const p = pt(r, -W / 2, near), c = pt(r, 0, near); if (build) { box(r, -W / 2, near - .04, 0, near + .04, .9, .96, OAKD); for (let u = -W / 2 + .1; u < 0; u += .14) box(r, u - .012, near - .012, u + .012, near + .012, 0, .9, BLACK); } solid(...p, ...c, r.y, r.y + 1.4); }
  };

  const rectOf = (r, v0 = 0) => [pt(r, -r.W / 2, v0), pt(r, r.W / 2, v0), pt(r, r.W / 2, r.D + (r.solo ? .1 : .02)), pt(r, -r.W / 2, r.D + (r.solo ? .1 : .02))];
  for (const w of b.wings) w.floors.forEach((f, fi) => {
    const y = b.f0 + fi * H, { at, cw, hw, d } = w;
    if (build) {
      const P = [at(w.t0 - .1, -cw), at(w.t1 + .1, -cw), at(w.t1 + .1, cw), at(w.t0 - .1, cw)]; slab(P, y, S.approx && b.key !== 'bornhuetter' ? 'tile' : 'wood'); ceil(P, y);
      for (let t = w.t0 + 2; t < w.t1 - 1; t += 4.5) { const p = at(t, 0); panel(p[0], p[1], d, y); }
    }
    for (const [end, t] of [[w.endA, w.t0], [w.endB, w.t1]]) if (end === 'link' || end === 'solo') { const g = end === 'link' ? cw * 2 - .1 : .95, c = u => at(t + (t === w.t0 ? .2 : -.2), u); gapWall(c, -hw + .3, hw - .3, 0, g, y, WALL, null, end === 'link' ? Math.min(2.6, CT - .3) : 2.12); }
    for (const sg of [1, -1]) {
      const rs = f.rooms.filter(r => r.side === sg);
      rs.forEach((r, i) => {
        const t = r.type, open = t === 'E' || t === 'o', al = u => at((r.t0 + r.t1) / 2 + u, sg * cw);
        if (!open) {
          if (t === 'V') wall(al(-r.W / 2), al(r.W / 2), y, y + CT, WALL);
          else if ('LDG'.includes(t)) gapWall(al, -r.W / 2, r.W / 2, 0, Math.min(2.4, r.W - 1), y, WALL, null, Math.min(2.4, CT - .2));
          else if (t === 'S') gapWall(al, -r.W / 2, r.W / 2, 0, Math.min(r.W - .3, 2.5), y, WALL, null, Math.min(2.3, CT - .2));
          else gapWall(al, -r.W / 2, r.W / 2, 0, .95, y, WALL, t === 'b' ? null : r.dv);
          if (!'SV'.includes(t) && r.num && !/^K/.test(r.num)) plates.push({ text: r.num.replace(/^(\d+)[A-Z]$/, '$1'), p: at((r.t0 + r.t1) / 2 + .72, sg * (cw - .064)), n: [-r.dv[0], -r.dv[1]], y: y + 1.55 });
        }
        if (!open && t !== 'V') { // close the far side where another wing meets this one and there is no outside wall
          let a = null; const miss = u => { const p = pt(r, u, r.D + .3); return !b.segs.some(s => (s.y0 == null || s.y0 < y + .6) && s.y1 > y + 1 && Math.abs(s.d[0] * r.du[0] + s.d[1] * r.du[1]) > .85 && Math.abs((p[0] - s.a[0]) * s.n[0] + (p[1] - s.a[1]) * s.n[1]) < .7 && (p[0] - s.a[0]) * s.d[0] + (p[1] - s.a[1]) * s.d[1] > -.1 && (p[0] - s.a[0]) * s.d[0] + (p[1] - s.a[1]) * s.d[1] < s.L + .1); };
          const nq = Math.ceil(r.W / .4); for (let q = 0; q <= nq; q++) { const u = -r.W / 2 + r.W * q / nq, m = miss(u); if (m && a == null) a = Math.max(-r.W / 2, u - r.W / nq); if (a != null && (!m || q === nq)) { wall(pt(r, a, r.D), pt(r, u, r.D), y, y + CT, WALL); a = null; } }
        }
        const nx = rs[i + 1], op2 = nx && (nx.type === 'E' || nx.type === 'o'); if (nx && !(open && op2)) wall(at(r.t1, sg * cw), at(r.t1, sg * (hw - .3)), y, y + CT, WALL);
        if (t === 'S') { if (build) { slab([pt(r, -r.W / 2, -.02), pt(r, r.W / 2, -.02), pt(r, r.W / 2, 1.25), pt(r, -r.W / 2, 1.25)], y, 'tile'); if (fi === b.n - 1) ceil(rectOf(r), y); else if (fi === 0) slab(rectOf(r), y - .01, 'tile'); } stairs(r); return; }
        if (build) { slab(rectOf(r, -.02), y, floorFor(t)); ceil(rectOf(r, -.02), y); const c = pt(r, 0, r.D / 2); panel(c[0], c[1], r.du, y, .16, Math.min(.9, r.W / 3)); if (r.W > 7) for (const u of [-r.W / 3, r.W / 3]) { const q = pt(r, u, r.D / 2); panel(q[0], q[1], r.du, y, .3, .6); } }
        furnish(r);
      });
    }
  });
  for (const r of b.solos) { if (build) { slab(rectOf(r, -.3), r.y, 'wood'); ceil(rectOf(r, -.3), r.y); const c = pt(r, 0, r.D / 2); panel(c[0], c[1], r.du, r.y); } if (r.attic) { const w = r.W / 2; for (const [p, q] of [[pt(r, -w, 0), pt(r, -w, r.D)], [pt(r, w, 0), pt(r, w, r.D)], [pt(r, -w, r.D), pt(r, w, r.D)]]) wall(p, q, r.y, r.y + CT, WALL); } furnish(r); }

  for (const z of b.zones) for (let fi = z.from; fi < z.to; fi++) {
    const y = b.f0 + fi * H, k = z.kind, P = z.poly;
    if (build) {
      if (S.arch && k === 'link' && fi === 0 && Math.abs(P[0][0] - S.arch.x) > 9) { }
      slab(P, y, { chapel: 'carpet', library: 'carpet', lounge: 'carpet', gym: 'wood', gallery: 'wood', track: 'tile', dining: 'wood' }[k] || 'tile', k === 'gym' ? 3 : 2); const zc = Math.min(CT, ...(z.part != null ? [b.data.parts[z.part].e - y - .06] : [])); ceil(P, y, zc);
      const xs = P.map(p => p[0]), zs = P.map(p => p[1]), st = H > 5 ? 6 : 4; for (let x = Math.min(...xs) + st / 2; x < Math.max(...xs); x += st) for (let q = Math.min(...zs) + st / 2; q < Math.max(...zs); q += st) if (inPoly(x, q, P) && edgeDist(x, q, P) > .8) panel(x, q, [1, 0], y, .3, H > 5 ? 1 : .6, zc);
    }
    zone(z, y, fi);
  }
  function zone(z, y, fi) {
    const P = z.poly, x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1])), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const r = { c: [cx, cz], du: [1, 0], dv: [0, 1], y, W: x1 - x0, D: z1 - z0, floor: fi }, free = (x, q, m) => inPoly(x, q, P) && edgeDist(x, q, P) > m && b.doors.every(d => { const s = d.seg, px = s.a[0] + s.d[0] * d.u, pz = s.a[1] + s.d[1] * d.u; return Math.hypot(px - x, pz - q) > 4.2; });
    const grid = (sx, sz, m, f) => { for (let x = x0 + m + sx / 2; x < x1 - m; x += sx) for (let q = z0 + m + sz / 2; q < z1 - m; q += sz) if (free(x, q, m)) f(x - cx, q - cz); };
    const k = z.kind;
    if (k === 'lounge' || k === 'lobby') { let i = 0; grid(4.4, 4, 1.7, (u, v) => { if (i++ > 9) return; F.rug(r, u, v, 2.8, 2.4, pick(FAB)); F.sofa(r, u, v + 1, 1.9, -1); F.sofa(r, u, v - 1.1, .85, 1); F.table(r, u, v, 1, .5, .42); }); }
    else if (k === 'dining') { grid(3.2, 2.7, 3.4, (u, v) => dine(r, u, v)); if (build) for (const s of b.segs) if (s.y0 == null && s.L > 12 && !s.open.length) { } const w = Math.min(11, r.W * .3); for (const v of [r.D / 2 - 2.2]) { if (!free(cx, cz + v - 1, .5)) continue; box(r, -w, v - .4, w, v + .4, 0, .95, WALNUT); box(r, -w, v - .45, w, v + .45, .95, 1, STEEL); box(r, -w, v - .3, w, v - .27, 1, 1.45, col('#b8ccd0')); for (let u = -w + .6; u < w; u += 1.2) box(r, u - .45, v - .22, u + .45, v + .3, 1, 1.03, pick(ACC)); block(r, -w, v - .45, w, v + .45, 1.4); } }
    else if (k === 'library') { grid(2.5, 5.6, 2.6, (u, v) => { const i = Math.round((u + r.W / 2) / 2.5); if (i % 4 === 3) { F.table(r, u, v, 1.2, 2.4, .74); for (const a of [-.8, .8]) for (const c of [-.7, .3]) F.chair(r, u + a, v + c + .2, -Math.sign(a), WALNUT); box(r, u - .03, v - .03, u + .03, v + .03, .74, 1.1, STEEL); box(r, u - .16, v - .3, u + .16, v + .3, 1.1, 1.16, col('#2f6b4f')); } else F.shelf(r, u - .28, v - 1.9, u + .28, v + 1.9, 2.15); });
      for (const s of b.segs) if (s.y0 == null && s.L > 8) for (let u = 1.6; u < s.L - 1.4; u += 1.35) { const p = [s.a[0] + s.d[0] * u - s.n[0] * .8, s.a[1] + s.d[1] * u - s.n[1] * .8]; if (!free(p[0], p[1], .35)) continue; const q = { c: p, du: s.d, dv: [-s.n[0], -s.n[1]], y, W: 2, D: 2 }; box(q, -.55, -.4, .55, .3, .7, .74, OAK); box(q, -.6, -.42, -.56, .45, 0, 1.35, OAK); box(q, -.55, -.42, .55, -.38, .74, 1.35, OAK); if (R() < .6) box(q, -.4, -.34, -.1, -.1, .74, .8 + R() * .15, pick(BED)); chairV(q, 0, .55, 1, NAVY); block(q, -.6, -.42, .55, .3, 1); } }
    else if (k === 'chapel') { const sx = -247 - cx, sz = 61 - cz; box(r, sx - 9, sz - 5, sx + 7, sz + 1.5, 0, .5, OAKD); block(r, sx - 9, sz - 5, sx + 7, sz + 1.5, 2); box(r, sx - 1.4, sz - .6, sx - .4, sz, .5, 1.6, WALNUT); for (let i = 0; i < 38; i++) { const h = 2.2 + 1.9 * Math.abs(Math.sin(i * .165)); box(r, sx - 7.6 + i * .37, sz - 4.8, sx - 7.36 + i * .37, sz - 4.56, 1.6, 1.6 + h, col('#b9bcc0')); } box(r, sx - 7.8, sz - 5, sx + 6.6, sz - 4.3, .5, 1.6, WALNUT);
      for (let R2 = 7; R2 < 34; R2 += 1.15) { const n = Math.floor(R2 * 1.9); for (let i = 0; i < n; i++) { const a = .25 + 2.64 * i / n; if (Math.abs(a - 1.571) < .75 / R2 * 1.3 || Math.abs(a - .85) < .7 / R2 || Math.abs(a - 2.3) < .7 / R2) continue; const x = cx + sx + Math.cos(a) * R2, q = cz + sz + 2 + Math.sin(a) * R2; if (!free(x, q, 1.2)) continue; const e = [-Math.sin(a), Math.cos(a)], w = 2.64 * R2 / n / 2 + .01; if (build) { M.furn.box(x, q, e, w, .22, y + .4, y + .46, OAK); M.furn.box(x + Math.cos(a) * .24, q + Math.sin(a) * .24, e, w, .025, y + .1, y + .92, OAKD); } solid(x + Math.cos(a) * .24 - e[0] * w, q + Math.sin(a) * .24 - e[1] * w, x + Math.cos(a) * .24 + e[0] * w, q + Math.sin(a) * .24 + e[1] * w, y, y + 1); } } }
    else if (k === 'gym') { court(r, 0, 0, 15.2, 28.6, 0); if (build) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(r, s * (9.5 + i * .85), -13, s * (10.35 + i * .85), 13, 0, .4 + i * .4, i % 2 ? col('#e0ad2b') : BLACK); for (const s of [-1, 1]) block(r, s * 9.5, -13, s * 14.6, 13, 3); }
    else if (k === 'track') { const F2 = b.data.parts[2].ax, L = Math.hypot(F2[2] - F2[0], F2[3] - F2[1]), t = { c: [(F2[0] + F2[2]) / 2, (F2[1] + F2[3]) / 2], du: [(F2[2] - F2[0]) / L, (F2[3] - F2[1]) / L], y }; t.dv = [-t.du[1], t.du[0]]; if (build) { const ov = (u, w) => { const A = [], hx = L / 2 - 5 - w - 17, rr = 21 - w; for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + Math.PI * i / 40; A.push(pt(t, hx + Math.cos(a) * rr, Math.sin(a) * rr)); } for (let i = 0; i <= 40; i++) { const a = Math.PI / 2 + Math.PI * i / 40; A.push(pt(t, -hx + Math.cos(a) * rr, Math.sin(a) * rr)); } return A; }; M.furn.poly(ov(0, 0), y + .01, true, col('#a4493b'), 1); for (let i = 0; i < 7; i++) { const A = ov(0, .05 + i * 1.05); for (let j = 0; j < A.length; j++) { const p = A[j], q = A[(j + 1) % A.length]; M.furn.beam([p[0], y + .013, p[1]], [q[0], y + .013, q[1]], .05, WHITE); } } M.furn.poly(ov(0, 6.4), y + .02, true, col('#c9cdd0'), 1); } for (const u of [-20, 0, 20]) court({ ...t, W: 0, D: 0 }, u, 0, 15.2, 24, .02); }
    else if (k === 'gallery') grid(5, 5, 2.4, (u, v) => { box(r, u - 1.8, v - .1, u + 1.8, v + .1, 0, 3, WHITE); block(r, u - 1.8, v - .1, u + 1.8, v + .1, 3); for (const s of [-1, 1]) { box(r, u - .75, v + s * .1, u + .75, v + s * .14, .95, 2.05, BLACK); for (let i = 0; i < 9; i++) { const a = u - .7 + R() * .9, c = 1 + R() * .6; box(r, a, v + s * .14, a + .15 + R() * .35, v + s * (.145 + i * .0008), c, c + .12 + R() * .35, pick([...ACC, ...BED])); } } });
  }
  function court(r, u, v, w, l, up) {
    const ln = (a, c, e, f) => box(r, u + Math.min(a, e), v + Math.min(c, f), u + Math.max(a, e), v + Math.max(c, f), up + .014, up + .02, WHITE); if (build) { box(r, u - w / 2, v - l / 2, u + w / 2, v + l / 2, up + .006, up + .014, col('#d9a662')); for (const s of [-1, 1]) { ln(s * w / 2 - .03, -l / 2, s * w / 2 + .03, l / 2); ln(-w / 2, s * l / 2 - .03, w / 2, s * l / 2 + .03); box(r, u - 2.45, v + s * l / 2, u + 2.45, v + s * (l / 2 - 5.8), up + .014, up + .018, col('#26272a')); for (let i = 0; i < 24; i++) { const a = Math.PI * i / 24, c = a + Math.PI / 24, R3 = 6.75; const p = pt(r, u + Math.cos(a) * R3, v + s * (l / 2 - 1.6 - Math.sin(a) * R3)), q = pt(r, u + Math.cos(c) * R3, v + s * (l / 2 - 1.6 - Math.sin(c) * R3)); M.furn.beam([p[0], r.y + up + .015, p[1]], [q[0], r.y + up + .015, q[1]], .05, WHITE); } } ln(-w / 2, -.03, w / 2, .03); for (let i = 0; i < 28; i++) { const a = i * .2244, c = a + .2244, p = pt(r, u + Math.cos(a) * 1.8, v + Math.sin(a) * 1.8), q = pt(r, u + Math.cos(c) * 1.8, v + Math.sin(c) * 1.8); M.furn.beam([p[0], r.y + up + .015, p[1]], [q[0], r.y + up + .015, q[1]], .05, WHITE); } }
    for (const s of [-1, 1]) { const e = v + s * l / 2; box(r, u - .12, e + s * .9, u + .12, e + s * 1.14, 0, 3, BLACK); box(r, u - .06, e - s * 1.1, u + .06, e + s, 2.95, 3.1, BLACK); box(r, u - .9, e - s * 1.2, u + .9, e - s * 1.15, 2.9, 3.95, WHITE); box(r, u - .23, e - s * 1.66, u + .23, e - s * 1.2, 3.03, 3.06, col('#d8542a')); block(r, u - .2, e + s * .8, u + .2, e + s * 1.2, 3); }
  }
  if (S.arch && true) { // walk-through archway: stone walls with plaques, and a door each side
    const A = S.arch; for (const g of [-1, 1]) { const x = A.x + g * (A.w / 2 + .1); gapWall(u => [x, u], A.z0 + .3, A.z1 - .3, 7.6, 1.7, b.f0, col('#cfc6b2'), null, 2.5); if (build) { for (const q of [3, 5, 11.4, 13.2]) M.furn.box(A.x + g * (A.w / 2 - .0), q, [0, 1], .5, .05, b.f0 + 1.3, b.f0 + 1.95, col('#4b5a50')); M.paint.box(A.x + g * (A.w / 2 + .02), 7.6, [0, 1], 8.4, .08, b.f0, b.f0 + .001, WALL); } }
    if (build) { M.tile.poly([[A.x - A.w / 2, A.z0], [A.x + A.w / 2, A.z0], [A.x + A.w / 2, A.z1], [A.x - A.w / 2, A.z1]], b.f0 + .01, true, col('#b59484'), 2); const n = 12; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, c = Math.PI * (i + 1) / n, X = q => A.x + Math.cos(q) * A.w / 2, Y = q => b.f0 + 2.9 + Math.sin(q) * 1.85, m = (a + c) / 2; M.paint.quad([X(a), Y(a), A.z0 + .3], [X(c), Y(c), A.z0 + .3], [X(c), Y(c), A.z1 - .3], [X(a), Y(a), A.z1 - .3], [-Math.cos(m), -Math.sin(m), 0], null, col('#d8d0be')); } for (const q of [4, 11]) M.light.box(A.x, q, [1, 0], .2, .2, b.f0 + 4.4, b.f0 + 4.6, ONE); }
  }
  return { M, plates };
}
