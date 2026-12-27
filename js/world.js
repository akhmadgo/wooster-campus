// Terrain, ground painting, sky, trees and outdoor objects.
import * as THREE from 'three';
import { Buf, col, inPoly, edgeDist } from './geo.js';
import * as T from './textures.js';
import { SITE_GLSL, scenery, seeThrough } from './render.js';
import { LAND_GLSL, leaves, birds, squirrel } from './life.js';
import { furnish, flowerBeds, saplings, pads } from './props.js';
import { punch, bounds } from './punch.js';
import { APRON } from './cafe.js';
import { WALK } from './underground.js';

// A long part that stands at a slight angle, as a row of boxes along the axes of the map
const strips = ([x0, z0, x1, z1, hw]) => {
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0),
    n = Math.max(1, Math.ceil(Math.min(Math.abs(x1 - x0), Math.abs(z1 - z0)) / 0.15)),
    h = hw - 0.1;
  return Array.from({ length: n }, (_, i) => {
    const [a, b, c, d] = [i / n, (i + 1) / n].flatMap((f) => [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f]);
    return along ? [Math.min(a, c), (b + d) / 2 - h, Math.max(a, c), (b + d) / 2 + h] : [(a + c) / 2 - h, Math.min(b, d), (a + c) / 2 + h, Math.max(b, d)];
  });
};

export function terrain(t, blds) {
  const raw = Uint8Array.from(atob(t.b || t.d), (c) => c.charCodeAt(0)),
    { x0, z0, s, nx, nz } = t,
    h = new Float32Array(nx * nz);
  if (t.b) new Uint16Array(raw.buffer).forEach((v, i) => (h[i] = v / 100 + 290));
  else {
    // the first height of each row, then steps of one byte
    const step = new Int8Array(raw.buffer);
    for (let j = 0, o = 0; j < nz; j++) for (let i = 0, v = t.a[j]; i < nx; i++, o++) h[o] = (v += i ? step[o] : 0) / 100 + 290;
  }
  const sample = (x, z) => {
    const a = Math.max(0, Math.min(nx - 1.001, (x - x0) / s)),
      b = Math.max(0, Math.min(nz - 1.001, (z - z0) / s)),
      i = a | 0,
      j = b | 0,
      f = a - i,
      g = b - j,
      o = j * nx + i;
    return f + g < 1
      ? h[o] + (h[o + 1] - h[o]) * f + (h[o + nx] - h[o]) * g
      : h[o + nx + 1] + (h[o + nx] - h[o + nx + 1]) * (1 - f) + (h[o + 1] - h[o + nx + 1]) * (1 - g);
  };
  const each = (ax, az, bx, bz, f) => {
    for (let j = Math.max(0, Math.floor((az - z0) / s)); j <= Math.min(nz - 1, Math.ceil((bz - z0) / s)); j++)
      for (let i = Math.max(0, Math.floor((ax - x0) / s)); i <= Math.min(nx - 1, Math.ceil((bx - x0) / s)); i++)
        f(x0 + i * s, z0 + j * s, j * nx + i);
  };
  // Change heights inside a rectangle: f(x, z, height) gives the new one
  const reshape = (ax, az, bx, bz, f) => each(ax, az, bx, bz, (x, z, o) => (h[o] = f(x, z, h[o])));
  // Keep the hillside out of the ground floors and away from the doors.
  const carve = () => {
    for (const b of blds) {
      if (!b.enter) continue;
      for (const [ax, az, bx, bz, y] of b.spec.level || []) each(ax, az, bx, bz, (x, z, o) => x >= ax && x <= bx && z >= az && z <= bz && (h[o] = y));
      for (const P of b.spec.dig ? [] : b.data.parts) {
        if (P.open) continue;
        const X = P.p.map((p) => p[0]),
          Z = P.p.map((p) => p[1]);
        each(Math.min(...X) - 3, Math.min(...Z) - 3, Math.max(...X) + 3, Math.max(...Z) + 3, (x, z, o) => {
          // under the libraries the ground is cut away instead (punch.js), so it may stay as it is along their walls
          if (inPoly(x, z, P.p) && !(b.plan && (!b.plan.boxes || b.plan.pits) && edgeDist(x, z, P.p) < 2.9)) h[o] = Math.min(h[o], b.f0 - 0.6 - (b.sink || 0));
          else if (edgeDist(x, z, P.p) < 2.3) h[o] = Math.min(h[o], b.f0 - 0.1 + (b.spec.rim || 0));
        });
      }
      if (b.cellar) each(...b.cellar.flat.box, (x, z, o) => (h[o] = b.cellar.flat.y)); // level ground round the way down
      for (const d of b.doors) {
        const S = d.seg,
          x = S.a[0] + S.d[0] * d.u + S.n[0] * 2.6,
          z = S.a[1] + S.d[1] * d.u + S.n[1] * 2.6;
        each(x - 4, z - 4, x + 4, z + 4, (a, c, o) => {
          if (Math.hypot(a - x, c - z) < 4) h[o] = d.fill ? d.y0 - 0.06 : Math.min(h[o], d.y0 - 0.06);
        });
      }
    }
  };
  // 64 m tiles, so tiles behind you are skipped and far ones use a coarser grid.
  const mesh = (mat) => {
    const N = 32,
      group = new THREE.Group(),
      blocks = new Map(),
      at = (i, j) => h[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))],
      W = N + 1,
      ring = [];
    for (let i = 0; i <= N; i++) ring.push([i, 0], [i, N], [0, i], [N, i]);
    const grid = (q) => {
      const I = [];
      for (let j = 0; j < N; j += q)
        for (let i = 0; i < N; i += q) {
          const a = j * W + i;
          I.push(a, a + q * W, a + q, a + q, a + q * W, a + q * W + q);
        }
      // a short wall hangs from each edge and hides gaps between fine and coarse tiles
      for (let e = 0; e < 4; e++)
        for (let i = 0; i < N; i += q) {
          const a = W * W + i * 4 + e,
            b = a + q * 4,
            t = (k) => ring[k - W * W][1] * W + ring[k - W * W][0];
          I.push(t(a), t(b), a, t(b), b, a, t(a), a, t(b), t(b), a, b);
        }
      return new THREE.BufferAttribute(new Uint16Array(I), 1);
    };
    const lods = [1, 2, 4].map(grid),
      // no ground inside buildings with floors below it
      pits = blds
        .filter((b) => (b.plan && !b.plan.boxes) || b.spec.dig)
        .flatMap((b) => b.data.parts.filter((P) => !P.open && !P.annex).map((P) => bounds(P.p)))
        .concat(
          blds.flatMap((b) => b.cellar?.pits || b.plan?.pits || []),
          blds.filter((b) => b.low).flatMap((b) => [
            ...b.wings.filter((w) => w.floors[-1]).flatMap((w) => strips(b.data.parts[w.part].ax)),
            ...(b.spec.solos || []).filter((s) => s.base).flatMap((s) => strips(b.data.parts[s.part].ax)),
            ...b.zones.filter((z) => z.from < 0 && z.part != null).flatMap((z) => strips(b.data.parts[z.part].ax)),
          ]),
        );
    for (let tj = 0; tj < nz - 1; tj += N)
      for (let ti = 0; ti < nx - 1; ti += N) {
        const m = W * W + ring.length,
          p = new Float32Array(m * 3),
          n = new Float32Array(m * 3),
          v = new THREE.Vector3(),
          box = new THREE.Box3();
        for (let k = 0; k < m; k++) {
          const e = k >= W * W,
            i = Math.min(nx - 1, ti + (e ? ring[k - W * W][0] : k % W)),
            j = Math.min(nz - 1, tj + (e ? ring[k - W * W][1] : (k / W) | 0));
          v.set(x0 + i * s, at(i, j) - (e ? 0.7 : 0), z0 + j * s).toArray(p, k * 3);
          box.expandByPoint(v);
          v.set(at(i - 1, j) - at(i + 1, j), 2 * s, at(i, j - 1) - at(i, j + 1))
            .normalize()
            .toArray(n, k * 3);
        }
        const P = new THREE.BufferAttribute(p, 3),
          Q = new THREE.BufferAttribute(n, 3),
          g = lods.map((I) => {
            const o = new THREE.BufferGeometry();
            o.setAttribute('position', P);
            o.setAttribute('normal', Q);
            o.setIndex(I);
            o.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
            return o;
          }),
          holes = pits.filter((q) => q[2] > x0 + ti * s && q[0] < x0 + (ti + N) * s && q[3] > z0 + tj * s && q[1] < z0 + (tj + N) * s);
        if (holes.length) g[0] = punch(g[0], holes);
        // tiles are drawn in blocks of six by six
        const key = [(ti / N / 6) | 0, (tj / N / 6) | 0].join(),
          B = blocks.get(key) || { t: [], P: [], N: [], v: 0, most: 0, box: new THREE.Box3() },
          put = (o) => (B.P.push(o.attributes.position.array), B.N.push(o.attributes.normal.array), (B.v += o.attributes.position.count), B.v - o.attributes.position.count),
          first = put(g[1]),
          from = holes.length ? put(g[0]) : first;
        blocks.set(key, B);
        B.box.union(box);
        B.most += Math.max(...g.map((o) => o.index.count));
        B.t.push({ I: g.map((o) => o.index.array), at: [from, first, first], lod: -1, x: x0 + (ti + N / 2) * s, z: z0 + (tj + N / 2) * s });
      }
    for (const B of blocks.values()) {
      const join = (L) => {
          const a = new Float32Array(B.v * 3);
          let o = 0;
          for (const q of L) a.set(q, o), (o += q.length);
          return new THREE.BufferAttribute(a, 3);
        },
        o = (B.g = new THREE.BufferGeometry());
      o.setAttribute('position', join(B.P));
      o.setAttribute('normal', join(B.N));
      o.setIndex(new THREE.BufferAttribute(new Uint32Array(B.most), 1));
      o.index.setUsage(THREE.DynamicDrawUsage);
      o.boundingSphere = B.box.getBoundingSphere(new THREE.Sphere());
      B.P = B.N = null;
      const M = new THREE.Mesh(o, mat);
      M.receiveShadow = true;
      M.matrixAutoUpdate = false;
      group.add(M);
    }
    // Flat land beyond the survey
    {
      const P = [],
        I = [],
        st = 10,
        edge = [];
      for (let i = 0; i < nx - 1; i += st) edge.push([i, 0]);
      for (let j = 0; j < nz - 1; j += st) edge.push([nx - 1, j]);
      for (let i = nx - 1; i > 0; i -= st) edge.push([i, nz - 1]);
      for (let j = nz - 1; j > 0; j -= st) edge.push([0, j]);
      edge.forEach(([i, j], k) => {
        const x = x0 + i * s,
          z = z0 + j * s,
          dx = i - (nx - 1) / 2,
          dz = j - (nz - 1) / 2,
          l = Math.hypot(dx, dz);
        P.push(x, at(i, j) - 0.05, z, x + (dx / l) * 1600, at(i, j), z + (dz / l) * 1600);
        const a = k * 2,
          b = ((k + 1) % edge.length) * 2;
        I.push(a, b, a + 1, b, b + 1, a + 1);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(
          P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
          3,
        ),
      );
      g.setIndex(I);
      const M = new THREE.Mesh(g, mat);
      M.frustumCulled = false;
      M.receiveShadow = true;
      group.add(M);
    }
    group.userData.update = (x, z) => {
      mat.userData.around?.(x, z);
      for (const B of blocks.values()) {
        let fresh = false;
        for (const t of B.t) {
          const d = Math.hypot(t.x - x, t.z - z),
            l = d < 150 ? 0 : d < 330 ? 1 : 2;
          if (l !== t.lod) (t.lod = l), (fresh = true);
        }
        if (!fresh) continue;
        const to = B.g.index.array;
        let n = 0;
        for (const t of B.t) {
          const I = t.I[t.lod],
            v = t.at[t.lod];
          for (let i = 0; i < I.length; i++) to[n++] = I[i] + v;
        }
        B.g.setDrawRange(0, n);
        B.g.index.clearUpdateRanges();
        B.g.index.addUpdateRange(0, n);
        B.g.index.needsUpdate = true;
      }
    };
    return scenery(group);
  };
  // Heights for the shaders, relative to 320 m
  const texture = () => {
    const d = new Uint16Array(nx * nz);
    for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(h[i] - 320);
    const q = new THREE.DataTexture(d, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
    q.minFilter = q.magFilter = THREE.LinearFilter;
    q.needsUpdate = true;
    q.clone = () => q;
    return q;
  };
  return { sample, carve, reshape, mesh, texture, x0, z0, s, nx, nz, w: (nx - 1) * s, d: (nz - 1) * s };
}

const isBrick = (w) => {
  if (!/footway|path|residential/.test(w.h) || w.s === 'asphalt') return false;
  if (w.s === 'paving_stones') return true;
  if (/sidewalk|crossing/.test(w.c)) return false;
  const n = w.p.length,
    x = w.p.reduce((s, p) => s + p[0], 0) / n,
    z = w.p.reduce((s, p) => s + p[1], 0) / n;
  return (x > -226 && x < -160 && z > -2 && z < 240) || (x > -290 && x < -70 && z > -84 && z < 0);
};
// Corrections to the map data, read off the 2023 aerial photo.
const amend = (D) => {
  if (D.amended) return;
  D.amended = true;
  for (const w of D.ways) {
    if (/Beall/.test(w.n)) w.w = 12; // two lanes and a turning lane
    w.brick = isBrick(w);
  }
  for (const p of [
    [[-117, -299], [-76, -299], [-76, -258], [-160, -258], [-160, -279], [-117, -279]],
    [[-121, 212], [-92, 212], [-83, 222], [-83, 232], [-121, 243]],
  ])
    D.areas.push({ k: 'parking', n: '', p });
  for (const p of [
    [[-1, -16], [15.4, -16], [15.4, -5], [-1, -9]],
    [[78.7, -28], [94, -28], [94, 2], [78.7, 2]],
    [[88, -2], [116, -2], [116, 2], [88, 2]],
    [[82, 14], [122, 5], [129, 14], [110, 28], [105, 47], [106, 54], [91, 45], [84, 30]],
  ])
    D.areas.push({ k: 'plaza', n: '', p });
};
// Colour-coded ground cover: red concrete, green brick, blue asphalt, yellow clay. k: pixels per metre.
// With `view` ({ x, z, size, canvas }) only that square is painted, for the sharp picture around the camera.
export function paint(D, ground, k, view) {
  amend(D);
  const c = view ? view.canvas : document.createElement('canvas');
  if (!view) {
    c.width = ground.w * k;
    c.height = ground.d * k;
  }
  const x = c.getContext('2d', { willReadFrequently: k < 3 });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.scale(k, k);
  x.translate(-(view ? view.x : ground.x0), -(view ? view.z : ground.z0));
  x.lineCap = 'butt';
  x.lineJoin = 'round';
  const seen = (p, m) => {
    if (!view) return true;
    let a = 1e9,
      b = 1e9,
      e = -1e9,
      f = -1e9;
    for (const [X, Z] of p) {
      if (X < a) a = X;
      if (X > e) e = X;
      if (Z < b) b = Z;
      if (Z > f) f = Z;
    }
    return a - m < view.x + view.size && e + m > view.x && b - m < view.z + view.size && f + m > view.z;
  };
  const line = (w, q, st) => {
      if (!seen(w.p, q)) return;
      x.strokeStyle = st;
      x.lineWidth = q;
      x.beginPath();
      w.p.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      x.stroke();
    },
    poly = (p, st) => {
      if (!seen(p, 1)) return;
      x.fillStyle = st;
      x.beginPath();
      p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
      x.fill();
    };
  const road = (w) => !/footway|path|cycleway|steps/.test(w.h) && !w.brick,
    street = (w) => road(w) && w.h !== 'service';
  for (const w of D.ways) if (street(w)) line(w, w.w + 0.5, '#f00');
  x.lineCap = 'round';
  for (const a of D.areas) if (a.k === 'parking') poly(a.p, '#00f');
  for (const w of D.ways) if (road(w) && !street(w)) line(w, w.w, '#00f');
  for (const a of D.areas) if (a.k === 'plaza') poly(a.p, '#f00');
  // sidewalks run on across drives, but stop at the kerb of a street
  for (const w of D.ways) if (!road(w) && !w.brick) line(w, w.w, '#f00');
  for (const w of D.ways) if (street(w)) line(w, w.w, '#00f');
  poly(APRON.map(([a, c]) => [a + Math.sign(a + 195.4) * 0.35, c + 0.35]), '#f00');
  poly(APRON, '#0f0');
  poly(WALK, '#f00');
  // The broad walk to Kauke arch is wider than the mapped line. All kerbs go down before any brick, so junctions stay open.
  const bricks = D.ways.filter((w) => w.brick),
    broad = { w: 3.4, p: [[-195.4, 16], [-195.4, 122]] };
  for (const w of [...bricks, broad]) line(w, w.w + 1, '#f00');
  for (const w of [...bricks, broad]) line(w, w.w + 0.4, '#0f0');
  for (const [X, Z, r] of [
    [273, -145, 21],
    [-200.6, -381.5, 17],
  ]) {
    if (!seen([[X, Z]], r)) continue;
    x.fillStyle = '#ff0';
    x.beginPath();
    x.arc(X, Z, r, 0, 7);
    x.fill();
  }
  if (seen([[273, -145]], 15)) {
    x.save();
    x.translate(273, -145);
    x.rotate(0.785);
    x.fillStyle = '#000';
    x.fillRect(-10, -10, 20, 20);
    x.restore();
  }
  if (view) return c;
  if (k === 2) paint.low = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
  // Repaints the sharp square around a point
  c.close = (canvas, X, Z, size) => paint(D, ground, canvas.width / size, { canvas, x: X, z: Z, size });
  return c;
}

// Planting beds along the walls, with the shrubs that stand in them. Positions are invented: the survey and the
// map data do not record them. Photos of the campus show beds like these around most buildings.
export function planting(blds, isGrass, kind) {
  const beds = [],
    shrubs = [],
    R = T.rng(2024);
  const doorsAll = blds.flatMap((b) => b.doors.map((d) => [d.seg.a[0] + d.seg.d[0] * d.u + d.seg.n[0] * 2, d.seg.a[1] + d.seg.d[1] * d.u + d.seg.n[1] * 2]));
  for (const b of blds) if (b.spec.arch) for (const z of [b.spec.arch.z0 - 2, b.spec.arch.z1 + 2]) for (const o of [-1.8, 1.8]) doorsAll.push([b.spec.arch.x + o, z]);
  for (const b of blds) {
    if (/stand|power/.test(b.key)) continue;
    for (const s of b.segs) {
      if (s.y0 != null || s.L < 3) continue;
      const deep = 1.5 + R() * 0.9;
      let run = 0,
        type = 0,
        next = 0,
        size = 1;
      for (let u = 0.3; u < s.L - 0.3; u += 0.5) {
        const at = (o) => [s.a[0] + s.d[0] * u + s.n[0] * o, s.a[1] + s.d[1] * u + s.n[1] * o],
          q = at(deep),
          m = at(0.9);
        const ok =
          isGrass(...m) &&
          isGrass(...q) &&
          isGrass(...at(deep + 0.7)) &&
          !doorsAll.some((d) => Math.hypot(d[0] - m[0], d[1] - m[1]) < 3.4) &&
          !b.data.parts.some((p) => inPoly(...m, p.p) || inPoly(...q, p.p));
        if (!ok) {
          run = 0;
          continue;
        }
        if (run-- <= 0) {
          run = 8 + R() * 18;
          type = R() < 0.14 ? -1 : [0, 0, 1, 1, 2, 2][(R() * 6) | 0];
          size = 0.85 + R() * 0.35;
        }
        if (type < 0) continue;
        beds.push([...at(deep * 0.45), s.d, s.n, deep * (0.62 + 0.1 * Math.sin(u * 1.3))]);
        if (u < next) continue;
        const [h, r, gap, off] = [
          [1.05, 0.78, 1.45, 0.95],
          [1.5, 1.05, 2.1, 1.15],
          [0.6, 0.5, 0.85, 0.75 + R() * 0.7],
        ][type];
        next = u + gap * (0.85 + R() * 0.45);
        const k = size * (0.85 + R() * 0.3),
          p = at(off + (b.low ? 0.4 : 0.1)); // no leaves through the walls of a basement
        if (blds.some((o) => o !== b && o.low && o.data.parts.some((q) => edgeDist(p[0], p[1], q.p) < r * k + 0.35))) continue; // nor of the one next door
        if (blds.some((o) => o.cellar?.well.covers(p[0], p[1], r * k + 0.7))) continue; // nor over steps that lead down
        solids.push([p[0], p[1], r * k * 0.55]);
        shrubs.push([p[0], p[1], h * k, r * k, kind + type, (type ? (((Math.floor(b.data.parts[0].p[0][0] + u / 9) * 0.377) % 1) + 1) % 1 : 0.3) * 0.9 + R() * 0.1]);
      }
    }
  }
  return { beds: [...beds, ...flowerBeds], shrubs };
}

// Where blades may grow: lawn, minus buildings and painted fields. One byte per half metre.
export function lawnMask(cover, ground, blocked) {
  const w = cover.width,
    h = cover.height,
    c = document.createElement('canvas'),
    data = new Uint8Array(w * h);
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(cover, 0, 0);
  x.scale(w / ground.w, h / ground.d);
  x.translate(-ground.x0, -ground.z0);
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineWidth = 0.5;
  for (const p of [...blocked, ...pads]) {
    x.beginPath();
    p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    x.fill();
    x.stroke();
  }
  const d = x.getImageData(0, 0, w, h).data;
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, 255 - 2 * (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]));
  return { data, w, h };
}

// Woodland and yard trees past the edge of the survey, so the land does not end in an empty plain. Invented.
export function horizon(ground) {
  const R = T.rng(31),
    out = [...saplings];
  for (let i = 0; out.length < 3600 && i < 30000; i++) {
    const a = R() * 6.283,
      d = 470 + R() ** 1.5 * 750,
      x = Math.cos(a) * d * 0.92,
      z = Math.sin(a) * d * 1.12;
    if (x > ground.x0 - 6 && x < ground.x0 + ground.w + 6 && z > ground.z0 - 6 && z < ground.z0 + ground.d + 6) continue;
    if (Math.sin(x * 0.013 + 1) + Math.sin(z * 0.017) + Math.sin((x + z) * 0.03) * 0.6 < 0.15) continue;
    const h = 11 + R() * 13;
    out.push([x, z, h, h * (0.26 + R() * 0.12), [0, 1, 2, 4, 5, 8][(R() * 6) | 0], R()]);
  }
  return out;
}

// Baked site map: R lamp light, G shade at the foot of walls, B tree cover, A planting beds and mulch.
export function siteMap(ground, footprints, trees, lamps, beds, isGrass) {
  const k = 2,
    w = ground.w * k,
    h = ground.d * k,
    out = new Uint8Array(w * h * 4);
  const layer = (ch, draw, blur, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(k, k);
    x.translate(-ground.x0, -ground.z0);
    draw(x);
    const d = x.getImageData(0, 0, w, h).data;
    let a = new Float32Array(w * h),
      b = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4];
    const raw = blur && f.length > 1 ? a.slice() : null;
    for (let p = 0; p < (blur ? 2 : 0); p++) {
      // box blur, rows then columns
      const go = (n, m, sn, sm) => {
        for (let j = 0; j < m; j++) {
          let q = 0;
          for (let i = -blur; i <= blur; i++) q += a[Math.max(0, Math.min(n - 1, i)) * sn + j * sm];
          for (let i = 0; i < n; i++) {
            b[i * sn + j * sm] = q / (2 * blur + 1);
            q += a[Math.min(n - 1, i + blur + 1) * sn + j * sm] - a[Math.max(0, i - blur) * sn + j * sm];
          }
        }
        [a, b] = [b, a];
      };
      go(w, h, 1, w);
      go(h, w, w, 1);
    }
    for (let i = 0; i < a.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, f(a[i], raw ? raw[i] : 0)));
  };
  const poly = (x, p) => {
    x.beginPath();
    p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    x.fill();
  };
  layer(
    0,
    (x) => {
      x.globalCompositeOperation = 'lighter';
      for (const l of lamps) {
        const g = x.createRadialGradient(l[0], l[2], 0, l[0], l[2], 14);
        for (let i = 0; i <= 12; i++) {
          const d = (i / 12) * 14,
            e = Math.sqrt(Math.pow(1 + (d / 4) ** 2, -1.5)) * (1 - i / 12);
          g.addColorStop(i / 12, `rgb(${(e * 255) | 0},0,0)`);
        }
        x.fillStyle = g;
        x.fillRect(l[0] - 14, l[2] - 14, 28, 28);
      }
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#000';
      for (const p of footprints) poly(x, p);
    },
    0,
    (v) => v,
  );
  layer(
    1,
    (x) => {
      x.fillStyle = '#fff';
      for (const p of footprints) poly(x, p);
    },
    3,
    (v, raw) => (raw > 200 ? 255 : 255 - v * 1.25),
  );
  layer(
    2,
    (x) => {
      x.fillStyle = 'rgba(255,255,255,.62)';
      for (const t of trees) {
        x.beginPath();
        x.arc(t.x, t.z, t.r * 0.95, 0, 7);
        x.fill();
      }
    },
    3,
    (v) => v,
  );
  layer(
    3,
    (x) => {
      x.fillStyle = '#fff';
      for (const [X, Z, d, n, r] of beds) {
        x.save();
        x.transform(d[0], d[1], n[0], n[1], X, Z);
        x.fillRect(-0.5, -r - 0.4, 1, 2 * r + 0.4);
        x.restore();
      }
      for (const t of trees) {
        if (t.hue < 0.25 || !isGrass(t.x, t.z)) continue;
        x.beginPath();
        x.arc(t.x, t.z, 0.4 + t.h * 0.02 + t.hue * 0.3, 0, 7);
        x.fill();
      }
    },
    0,
    (v) => v,
  );
  const t = new THREE.DataTexture(out, w, h);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.clone = () => t;
  return t;
}

// Lawn colour, shared by the ground and the grass blades. a and b are two samples of the noise texture.
const LAWN = `
uniform sampler2D tNoise; uniform float uSnow,uFall;
vec3 lawn(vec4 a,vec4 b,float shade){
  vec3 c=mix(vec3(.092,.142,.032),vec3(.158,.222,.05),smoothstep(.2,.7,a.r*.55+b.g*.45));
  c=mix(c,vec3(.225,.265,.075),smoothstep(.45,.85,b.r*.5+a.g*.5)*.65);
  c=mix(c,vec3(.19,.17,.075),smoothstep(.62,.9,b.b*.45+a.r*.55)*.4);
  c=mix(c,vec3(.075,.078,.032),smoothstep(.35,.95,shade)*.55*smoothstep(.3,.7,b.a*.4+b.g*.6));
  c=mix(c,c*vec3(1.35,1.05,.85),uFall*.55);
  return c;
}`;

export function groundMaterial(mask, ground, U) {
  const tx = new THREE.CanvasTexture(mask);
  tx.anisotropy = 8;
  tx.generateMipmaps = true;
  tx.flipY = false;
  const m = new THREE.MeshLambertMaterial();
  U.tNoise = { value: T.noise() };
  // The same picture at 16 pixels a metre for the 64 m around you, repainted as you walk on
  const near = document.createElement('canvas'),
    size = 64;
  near.width = near.height = 1024;
  const fine = new THREE.CanvasTexture(near),
    square = { value: new THREE.Vector4(1e6, 1e6, 1 / size, 0) };
  fine.flipY = false;
  fine.generateMipmaps = false;
  fine.minFilter = THREE.LinearFilter;
  m.userData.around = (x, z) => {
    const X = Math.round(x - size / 2),
      Z = Math.round(z - size / 2);
    if (X === square.value.x && Z === square.value.y) return;
    mask.close(near, X, Z, size);
    square.value.set(X, Z, 1 / size, 0);
    fine.needsUpdate = true;
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSnow: U.uSnow,
      uFall: U.uFall,
      uWet: U.uWet,
      uSkyC: U.uSkyC,
      tNoise: U.tNoise,
      tMask: { value: tx },
      tFine: { value: fine },
      uFine: square,
      tGrass: { value: T.grass() },
      tBrick: { value: T.paver() },
      tCon: { value: T.concrete() },
      tAsp: { value: T.asphalt() },
      tLitter: { value: T.litter() },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tMask,tFine,tGrass,tBrick,tCon,tAsp,tLitter; uniform vec4 uFine; uniform float uWet; uniform vec3 uSkyC;${LAWN}
// Smooth (B-spline) lookup up close, so path edges are curves instead of stair steps
vec3 maskAt(vec2 uv,vec2 px,vec2 py){
  if(max(dot(px,px),dot(py,py))>.01) return texture2D(tMask,uv).rgb;
  vec2 S=vec2(textureSize(tMask,0)),q=uv*S-.5,f=fract(q); q-=f; vec2 f2=f*f,f3=f2*f,
  w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(q-.5+w1/g0)/S,h1=(q+1.5+w3/g1)/S;
  return (textureLod(tMask,h0,0.).rgb*g0.x+textureLod(tMask,vec2(h1.x,h0.y),0.).rgb*g1.x)*g0.y+(textureLod(tMask,vec2(h0.x,h1.y),0.).rgb*g0.x+textureLod(tMask,h1,0.).rgb*g1.x)*g1.y;
}`)
      .replace(
        '#include <map_fragment>',
        `
vec2 p=vW.xz, uv=wUv(p), px=dFdx(p), py=dFdy(p); vec4 na=texture2D(tNoise,p/83.), nb=texture2D(tNoise,p.yx/13.7+.31), nc=texture2D(tNoise,p/2.6+.6), site=texture2D(wSite,uv);
vec3 k=maskAt(uv,px,py)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.4995);
// sharp picture nearby; grass and dirt creep over the edges by a few centimetres
vec2 fq=(p-uFine.xy)*uFine.z; float inF=1.-smoothstep(.4,.49,max(abs(fq.x-.5),abs(fq.y-.5))), creep=0., top=max(max(k.r,k.g),k.b);
if(inF>0.&&top>.004&&top<.996){ vec4 nd=textureGrad(tNoise,p/.71+.13,px/.71,py/.71); vec2 cr=(nc.rg-.5)*.045+(nd.gb-.5)*.045;
  vec3 kf=textureLod(tFine,(p+cr-uFine.xy)*uFine.z,0.).rgb; vec2 off=vec2(.16,0.)*uFine.z; vec2 cq=fq+cr*uFine.z;
  float wide=.25*(dot(textureLod(tFine,cq+off,0.).rgb,vec3(1.))+dot(textureLod(tFine,cq-off,0.).rgb,vec3(1.))+dot(textureLod(tFine,cq+off.yx,0.).rgb,vec3(1.))+dot(textureLod(tFine,cq-off.yx,0.).rgb,vec3(1.)));
  creep=(1.-min(wide,1.))*inF*smoothstep(.35,.7,nb.g*.55+nd.r*.45); k=mix(k,kf,inF); }
float edge=min(1.,k.r+k.g+k.b);
float e=max(length(px)+length(py),.02), lo=.5-min(.45,e)+(nc.b-.5)*.03, hi=lo+2.*min(.45,e);
float cl=smoothstep(.7,.9,min(k.r,k.g)), co=smoothstep(lo,hi,k.r)*(1.-cl), br=smoothstep(lo,hi,k.g)*(1.-cl), as=smoothstep(lo,hi,k.b);
float hard=max(smoothstep(lo,hi,edge),max(max(as,co),max(br,cl))), far=smoothstep(8.,70.,distance(vW,cameraPosition)), blade=1.;
// Each part is only worked out where it shows; tx() keeps texture detail right inside the branches.
#define tx(t,q,s) textureGrad(t,(q)/(s),px/(s),py/(s))
vec3 c=vec3(0.);
if(hard<1.){
  float rim=smoothstep(.06,.45,edge), view=normalize(cameraPosition-vW).y;
  blade=far<1.?mix(tx(tGrass,p,1.8).r,texture2D(tGrass,p.yx/7.1+.37).r,.35)/.45:1.;
  c=lawn(na,nb,site.b)*mix(.1+.94*blade,1.04,far*.4);
  c*=1.+.05*sin(dot(p,vec2(.93,.37))*2.4)*far*(1.-site.b);
  c=mix(c,c*vec3(1.4,1.32,1.2),pow(1.-view,4.)*.55*(1.-uSnow));
  c=mix(c,vec3(.055,.045,.03)*(.6+.6*blade),rim*.55);
  float bed=smoothstep(.42,.6,site.a+(nc.b-.5)*.35);
  if(bed>0.) c=mix(c,mix(vec3(.042,.027,.018),vec3(.135,.088,.058),tx(tGrass,p,.9).r*1.35)*mix(.8,1.15,nc.r),bed);
}
if(hard>0.){
  vec3 h=vec3(0.), stain=vec3(mix(.72,1.06,nb.r*.6+nc.r*.4));
  if(as>0.) h=tx(tAsp,p,3.).rgb*vec3(.62,.62,.64)*mix(.75,1.15,na.g*.5+nb.g*.5);
  if(co>0.) h=mix(h,tx(tCon,p,1.8).rgb*stain*vec3(.93,.94,.95),co/max(co,max(as,co)));
  if(br>0.) h=mix(h,tx(tBrick,p,2.).rgb*stain*mix(vec3(1.),vec3(.93,.95,.9),nb.b),br/max(br,max(as,co)));
  if(cl>0.) h=mix(h,vec3(.34,.17,.09)*mix(.85,1.1,nb.r),cl);
  h*=1.-.28*(1.-smoothstep(.55,1.,edge));
  h=mix(h,mix(vec3(.05,.045,.028),vec3(.07,.085,.03),nc.g),creep*.8*(1.-uSnow)); // soil and moss along the rim
  c=mix(c,h,hard);
}
if(uFall>0.){
  float drop=smoothstep(.18,.75,site.b*.75+nb.r*.42+nc.g*.12)*(1.-.55*hard)*(.2+.8*smoothstep(0.,.25,site.b));
  vec4 lf=texture2D(tLitter,p/2.4),lg=texture2D(tLitter,p.yx/2.9+.4);
  vec2 pick=vec2(texture2D(tNoise,floor(p*5.)/53.).a,texture2D(tNoise,floor(p*5.+.5)/47.).a)*.55+.12; // whole leaves come and go
  float soft=.04+far*.3;
  c=mix(c,lf.rgb*.72,lf.a*smoothstep(pick.x,pick.x+soft,drop)); c=mix(c,lg.rgb*.68,lg.a*smoothstep(pick.y+.2,pick.y+.2+soft,drop));
}
if(uWet>0.){ // darker when wet, and puddles on the walks that mirror the sky
  float low=1.-normalize(cameraPosition-vW).y, pud=smoothstep(.54,.62,nb.g*.55+nc.r*.25+na.r*.2)*hard;
  c*=mix(1.,mix(.84,.6,hard)*(1.-.35*pud),uWet);
  c+=uWet*hard*(.025+.34*pud)*(.15+.85*low*low*low)*vec3(.62,.7,.78);
}
float sn=0.; if(uSnow>0.){
  float thin=smoothstep(.55,.95,site.b*.8+nb.r*.45), lawnS=1.-.75*thin*smoothstep(.45,.75,nc.b*.6+blade*.25)-.5*smoothstep(.6,.85,nc.a*.5+nb.b*.5)*smoothstep(1.05,1.5,blade);
  float path=smoothstep(.5,.72,nb.r*.5+nb.b*.3+na.g*.25)*.85; path=max(path,.8*(1.-smoothstep(.5,.95,edge)));
  sn=mix(clamp(lawnS,0.,1.),path,hard);
  c=mix(mix(c,vec3(.16,.13,.065)*(.5+.6*blade),.7),c*mix(1.,.55,hard),hard);
  c=mix(c,vec3(.74,.785,.86)*mix(.9,1.04,nc.r*.5+nb.b*.5),sn);
}
diffuseColor.rgb=c;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if(uSnow>0.&&far<1.){vec2 q=p/2.6+.6;float o=.012;vec2 gr=vec2(texture2D(tNoise,q+vec2(o,0.)).r-nc.r,texture2D(tNoise,q+vec2(0.,o)).r-nc.r)*4.*sn*(1.-far);normal=normalize(normal-(viewMatrix*vec4(gr.x,0.,gr.y,0.)).xyz);}`,
      );
  };
  return m;
}

// Grass blades around the camera. A fixed set of tufts wraps around as you walk, entirely in the vertex shader.
export function grass(U, ground, mask, coarse) {
  const size = coarse ? 13 : 19,
    n = coarse ? 9000 : 52000,
    R = T.rng(8),
    P = [],
    K = [],
    seed = new Float32Array(n * 4).map(() => R());
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.283,
      o = 0.01 + R() * 0.07,
      b = R() * 6.283,
      w = 0.0042,
      x = Math.cos(b) * o,
      z = Math.sin(b) * o,
      l = 0.6 + R() * 0.55,
      lean = 0.25 + R() * 0.5;
    P.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + Math.cos(a) * lean * 0.07, l, z + Math.sin(a) * lean * 0.07);
    K.push(0, 0, 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0), 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(K, 1));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = n;
  const cover = new THREE.DataTexture(mask.data, mask.w, mask.h, THREE.RedFormat);
  cover.minFilter = cover.magFilter = THREE.LinearFilter;
  cover.unpackAlignment = 1;
  cover.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    centre = { value: new THREE.Vector2() };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: U.uT, uSnow: U.uSnow, uFall: U.uFall, tNoise: U.tNoise, tCover: { value: cover }, uCentre: centre });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float tip; attribute vec4 seed; uniform float uT; uniform vec2 uCentre; uniform sampler2D tCover; varying vec3 vCol;${SITE_GLSL}${LAWN}${LAND_GLSL(ground.s)}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace(
        '#include <begin_vertex>',
        `const float S=${size.toFixed(1)}; vec2 c=seed.xy*S; c+=S*floor((uCentre-c)/S+.5);
vec2 u=wUv(c); vec4 st=texture2D(wSite,u);
float ed=1.-smoothstep(S*.34,S*.5,length(c-uCentre)), ok=texture2D(tCover,u).r*step(st.a,.35)*ed;
vec4 na=texture2D(tNoise,c/83.),nb=texture2D(tNoise,c.yx/13.7+.31);
float a=seed.z*6.283,cs=cos(a),sn=sin(a),tall=(.04+.055*seed.w+.03*nb.b)*(1.-.35*st.b)*smoothstep(.3,.8,ok);
vec3 transformed=vec3(c.x+(position.x*cs-position.z*sn)*(1.+tip),land(c)+wLamp.w-.008+position.y*tall,c.y+(position.x*sn+position.z*cs)*(1.+tip));
transformed.xz+=tip*tall*.35*vec2(sin(uT*1.7+c.x*.8+c.y*.5),cos(uT*1.3+c.y*.9));
if(tall<.012) transformed=vec3(0.,-1e4,0.);
vCol=lawn(na,nb,st.b)*mix(.55,1.75,tip)*(.75+.6*seed.w);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCol;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb=vCol;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const M = new THREE.Mesh(g, m);
  M.frustumCulled = false;
  M.receiveShadow = true;
  M.layers.set(1);
  M.userData.follow = (x, z, yaw) => centre.value.set(x - Math.sin(yaw) * size * 0.33, z - Math.cos(yaw) * size * 0.33);
  return M;
}

const solids = []; // round obstacles: [x, z, radius]. planting() adds the shrubs.
export const seats = []; // places to sit: { x, y, z, heading, kind }, y = height of the seat, heading 0 = facing south

export function props(D, ground, blds, isGrass, U) {
  const G = new THREE.Group(),
    std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true, ...o }),
    add = (b, m, sh = true) => {
      const q = new THREE.Mesh(b.geometry(), m);
      q.castShadow = sh;
      q.receiveShadow = true;
      G.add(q);
      return q;
    };
  const lamps = [],
    bk = col('#1d1f21'),
    post = new Buf(),
    globe = new Buf(),
    misc = new Buf();
  solids.length = 0;
  const clear = (x, z) =>
    isGrass(x, z) &&
    !blds.some((b) => b.data.parts.some((p) => inPoly(x, z, p.p) || edgeDist(x, z, p.p) < 1.4)) &&
    !lamps.some((l) => Math.hypot(l[0] - x, l[2] - z) < 17);
  for (const w of D.ways) {
    if (!/footway|path/.test(w.h) || /crossing/.test(w.c)) continue;
    let acc = 9,
      side = 1;
    for (let i = 1; i < w.p.length; i++) {
      const [ax, az] = w.p[i - 1],
        [bx, bz] = w.p[i],
        L = Math.hypot(bx - ax, bz - az),
        dx = (bx - ax) / L,
        dz = (bz - az) / L;
      for (let t = 0; t < L; t += 1) {
        if (++acc < 22) continue;
        for (const s of [side, -side]) {
          const x = ax + dx * t - dz * s * (w.w / 2 + 1.1),
            z = az + dz * t + dx * s * (w.w / 2 + 1.1);
          if (x > -345 && x < 215 && z > -400 && z < 262 && clear(x, z)) {
            lamps.push([x, ground.sample(x, z), z]);
            acc = 0;
            side = -side;
            break;
          }
        }
      }
    }
  }
  post.prism(0, 0, 0.17, 0, 0.5, 10, bk, { r1: 0.11 });
  post.prism(0, 0, 0.07, 0.5, 3.1, 8, bk, { r1: 0.05 });
  post.prism(0, 0, 0.13, 3.1, 3.25, 8, bk);
  post.prism(0, 0, 0.12, 3.86, 4.02, 8, bk, { r1: 0.02 });
  globe.prism(0, 0, 0.13, 3.25, 3.6, 10, [1, 1, 1], { r1: 0.22, open: 1 });
  globe.prism(0, 0, 0.22, 3.6, 3.88, 10, [1, 1, 1], { r1: 0.11 });
  const inst = (b, m, sh) => {
    const q = new THREE.InstancedMesh(b.geometry(), m, lamps.length),
      M = new THREE.Matrix4();
    lamps.forEach((l, i) => q.setMatrixAt(i, M.setPosition(...l)));
    q.castShadow = sh;
    q.frustumCulled = false;
    G.add(q);
    return q;
  };
  inst(post, seeThrough(std({ roughness: 0.5, metalness: 0.4 })), true);
  const glow = seeThrough(std({ color: '#fff7e4', emissive: '#ffd694', emissiveIntensity: 0.15 }));
  inst(globe, glow, false);
  for (const l of lamps) solids.push([l[0], l[2], 0.15]);
  const yard = furnish({ D, ground, blds, isGrass, cover: paint.low, lamps, solids, U, glow, root: G });
  seats.length = 0;
  seats.push(...yard.seats);
  // For the students, one entry per bench: x, y of the ground, z and the way someone sitting there faces
  const pairs = [];
  for (const q of seats.filter((q) => q.kind === 'bench')) {
    const p = pairs.find((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1.1 && Math.abs(p.heading - q.heading) < 0.1);
    if (p) Object.assign(p, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
    else pairs.push({ ...q });
  }
  const benches = pairs.map((q) => [q.x, ground.sample(q.x, q.z), q.z, q.heading]);
  // Flags on Kauke
  const kb = blds.find((b) => b.key === 'kauke'),
    flags = [];
  {
    const top = kb.data.g + 23.6;
    for (const [x, k2] of [
      [-201, 0],
      [-189.8, 1],
    ]) {
      misc.prism(x, 15.6, 0.06, top, top + 7.4, 6, col('#dcdcd8'));
      const t = T.field(3, 1.8, 64, (c, w, h) => {
        if (!k2) {
          for (let i = 0; i < 13; i++) {
            c.fillStyle = i % 2 ? '#f3f1ec' : '#b3263a';
            c.fillRect(0, (i * h) / 13, w, h / 13 + 0.01);
          }
          c.fillStyle = '#26325c';
          c.fillRect(0, 0, w * 0.42, (h * 7) / 13);
          c.fillStyle = '#fff';
          for (let i = 0; i < 30; i++) c.fillRect(0.08 + (i % 6) * 0.2, 0.08 + ((i / 6) | 0) * 0.18, 0.06, 0.06);
        } else {
          c.fillStyle = '#eeb111';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#141416';
          c.font = '700 1.5px Georgia';
          c.textAlign = 'center';
          c.fillText('W', w / 2, h * 0.8);
        }
      });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 14, 1), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
      f.position.set(x + 1.36, top + 6.4, 15.6);
      G.add(f);
      flags.push(f);
    }
  }
  add(misc, std());
  // Black squirrels, a familiar sight in Wooster
  const sq = [];
  {
    const g = squirrel().geometry(),
      m = std();
    for (let i = 0; i < 12; i++) {
      const q = new THREE.Mesh(g, m);
      const a = i * 2.1,
        x = -190 + Math.cos(a) * (30 + i * 6),
        z = -40 + Math.sin(a) * (22 + i * 4);
      q.userData = { x, z, tx: x, tz: z, t: i, hx: x, hz: z };
      q.castShadow = true;
      G.add(q);
      sq.push(q);
    }
  }
  const litter = leaves(U, ground, matchMedia('(pointer: coarse)').matches),
    flock = birds(ground, isGrass);
  G.add(litter, flock.root);
  // Called every frame with the camera's place and direction
  const update = (dt, x, z, yaw) => {
    yard.update(x, z);
    litter.visible = U.uFall.value > 0.5;
    litter.userData.follow(x, z, yaw);
    flock.update(dt, U.uT.value, x, z, glow.emissiveIntensity > 2);
  };
  return { G, lamps, glow, flags, sq, solids, seats, benches, update };
}
