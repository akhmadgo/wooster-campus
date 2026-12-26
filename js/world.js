// Terrain, ground painting, sky, trees and outdoor objects.
import * as THREE from 'three';
import { Buf, col, inPoly, edgeDist } from './geo.js';
import * as T from './textures.js';
import { SITE_GLSL, scenery } from './render.js';
import { punch, bounds } from './punch.js';

export function terrain(t, blds) {
  const raw = Uint8Array.from(atob(t.b), (c) => c.charCodeAt(0)),
    u = new Uint16Array(raw.buffer),
    h = Float32Array.from(u, (v) => v / 100 + 290),
    { x0, z0, s, nx, nz } = t;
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
  // Keep the hillside out of the ground floors and away from the doors.
  const carve = () => {
    for (const b of blds) {
      if (!b.enter) continue;
      for (const P of b.data.parts) {
        if (P.open) continue;
        const X = P.p.map((p) => p[0]),
          Z = P.p.map((p) => p[1]);
        each(Math.min(...X) - 3, Math.min(...Z) - 3, Math.max(...X) + 3, Math.max(...Z) + 3, (x, z, o) => {
          // under the libraries the ground is cut away instead (punch.js), so it may stay as it is along their walls
          if (inPoly(x, z, P.p) && !(b.plan && !b.plan.boxes && edgeDist(x, z, P.p) < 2.9)) h[o] = Math.min(h[o], b.f0 - 0.6 - (b.sink || 0));
          else if (edgeDist(x, z, P.p) < 2.3) h[o] = Math.min(h[o], b.f0 - 0.1 + (b.spec.rim || 0));
        });
      }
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
      tiles = [],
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
      pits = blds.filter((b) => b.plan && !b.plan.boxes).flatMap((b) => b.data.parts.map((P) => bounds(P.p)));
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
          holes = pits.filter((q) => q[2] > x0 + ti * s && q[0] < x0 + (ti + N) * s && q[3] > z0 + tj * s && q[1] < z0 + (tj + N) * s),
          M = new THREE.Mesh(g[0], mat);
        if (holes.length) g[0] = punch(g[0], holes);
        M.receiveShadow = true;
        M.matrixAutoUpdate = false;
        group.add(M);
        tiles.push({ M, g, x: x0 + (ti + N / 2) * s, z: z0 + (tj + N / 2) * s });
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
      for (const t of tiles) {
        const d = Math.hypot(t.x - x, t.z - z);
        t.M.geometry = t.g[d < 150 ? 0 : d < 330 ? 1 : 2];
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
  return { sample, carve, mesh, texture, x0, z0, s, nx, nz, w: (nx - 1) * s, d: (nz - 1) * s };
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
export function paint(D, ground, k) {
  // colour-coded ground cover: red concrete, green brick, blue asphalt, yellow clay
  const c = document.createElement('canvas');
  c.width = ground.w * k;
  c.height = ground.d * k;
  const x = c.getContext('2d', { willReadFrequently: k < 3 });
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.scale(k, k);
  x.translate(-ground.x0, -ground.z0);
  x.lineCap = 'butt';
  x.lineJoin = 'round';
  const line = (w, q, st) => {
      x.strokeStyle = st;
      x.lineWidth = q;
      x.beginPath();
      w.p.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      x.stroke();
    },
    poly = (p, st) => {
      x.fillStyle = st;
      x.beginPath();
      p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
      x.fill();
    };
  const road = (w) => !/footway|path|cycleway|steps/.test(w.h) && !isBrick(w);
  for (const w of D.ways) if (road(w) && w.h !== 'service') line(w, w.w + 0.5, '#f00');
  x.lineCap = 'round';
  for (const a of D.areas) if (a.k === 'parking') poly(a.p, '#00f');
  for (const w of D.ways) if (road(w)) line(w, w.w, '#00f');
  for (const w of D.ways) if (!road(w) && !isBrick(w)) line(w, w.w, /crossing/.test(w.c) ? '#f00' : '#f00');
  // The broad walk to Kauke arch is wider than the mapped line. All kerbs go down before any brick, so junctions stay open.
  const bricks = D.ways.filter(isBrick),
    broad = { w: 3.4, p: [[-195.4, 16], [-195.4, 122]] };
  for (const w of [...bricks, broad]) line(w, w.w + 1, '#f00');
  for (const w of [...bricks, broad]) line(w, w.w + 0.4, '#0f0');
  for (const [X, Z, r] of [
    [273, -145, 21],
    [-200.6, -381.5, 17],
  ]) {
    x.fillStyle = '#ff0';
    x.beginPath();
    x.arc(X, Z, r, 0, 7);
    x.fill();
  }
  x.save();
  x.translate(273, -145);
  x.rotate(0.785);
  x.fillStyle = '#000';
  x.fillRect(-10, -10, 20, 20);
  x.restore();
  return c;
}

// Planting beds along the walls, with the shrubs that stand in them. Positions are invented: the survey and the
// map data do not record them. Photos of the campus show beds like these around most buildings.
export function planting(blds, isGrass, kind) {
  const beds = [],
    shrubs = [],
    R = T.rng(2024);
  const doorsAll = blds.flatMap((b) => b.doors.map((d) => [d.seg.a[0] + d.seg.d[0] * d.u + d.seg.n[0] * 2, d.seg.a[1] + d.seg.d[1] * d.u + d.seg.n[1] * 2]));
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
          p = at(off + 0.1);
        shrubs.push([p[0], p[1], h * k, r * k, kind + type, (type ? (((Math.floor(b.data.parts[0].p[0][0] + u / 9) * 0.377) % 1) + 1) % 1 : 0.3) * 0.9 + R() * 0.1]);
      }
    }
  }
  return { beds, shrubs };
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
  for (const p of blocked) {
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
    out = [];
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
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSnow: U.uSnow,
      uFall: U.uFall,
      tNoise: U.tNoise,
      tMask: { value: tx },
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tMask,tGrass,tBrick,tCon,tAsp,tLitter;${LAWN}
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
vec3 k=maskAt(uv,px,py)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.4995); float edge=max(max(k.r,k.g),k.b);
float e=max(length(px)+length(py),.02), lo=.5-min(.45,e)+(nc.b-.5)*.03, hi=lo+2.*min(.45,e);
float cl=smoothstep(.7,.9,min(k.r,k.g)), co=smoothstep(lo,hi,k.r)*(1.-cl), br=smoothstep(lo,hi,k.g)*(1.-cl), as=smoothstep(lo,hi,k.b);
float hard=max(max(as,co),max(br,cl)), far=smoothstep(8.,70.,distance(vW,cameraPosition)), blade=1.;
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
  c=mix(c,h,hard);
}
if(uFall>0.){
  float drop=smoothstep(.18,.75,site.b*.75+nb.r*.42+nc.g*.12)*(1.-.55*hard)*(.2+.8*smoothstep(0.,.25,site.b));
  vec4 lf=texture2D(tLitter,p/2.4),lg=texture2D(tLitter,p.yx/2.9+.4);
  vec2 pick=vec2(texture2D(tNoise,floor(p*5.)/53.).a,texture2D(tNoise,floor(p*5.+.5)/47.).a)*.55+.12; // whole leaves come and go
  float soft=.04+far*.3;
  c=mix(c,lf.rgb*.72,lf.a*smoothstep(pick.x,pick.x+soft,drop)); c=mix(c,lg.rgb*.68,lg.a*smoothstep(pick.y+.2,pick.y+.2+soft,drop));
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
attribute float tip; attribute vec4 seed; uniform float uT; uniform vec2 uCentre; uniform sampler2D tCover; varying vec3 vCol;${SITE_GLSL}${LAWN}
float hAt(ivec2 i){return texelFetch(wHgt,i,0).r;}
float land(vec2 p){vec2 q=(p-wBox.xy)/${ground.s.toFixed(1)};ivec2 i=ivec2(floor(q));vec2 f=q-vec2(i);
  float b=hAt(i+ivec2(1,0)),c=hAt(i+ivec2(0,1));
  if(f.x+f.y<1.){float a=hAt(i);return a+(b-a)*f.x+(c-a)*f.y;} float d=hAt(i+1);return d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`,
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

export function props(D, ground, blds, isGrass) {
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
    misc = new Buf(),
    stoneB = new Buf(),
    solids = [];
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
  inst(post, std({ roughness: 0.5, metalness: 0.4 }), true);
  const glow = std({ color: '#fff7e4', emissive: '#ffd694', emissiveIntensity: 0.15 });
  inst(globe, glow, false);
  for (const l of lamps) solids.push([l[0], l[2], 0.15]);
  // benches beside the brick walks
  let k = 0;
  for (const w of D.ways)
    if (isBrick(w))
      for (let i = 1; i < w.p.length; i++) {
        const [ax, az] = w.p[i - 1],
          [bx, bz] = w.p[i],
          L = Math.hypot(bx - ax, bz - az);
        if (L < 14 || ++k % 2) continue;
        const d = [(bx - ax) / L, (bz - az) / L],
          s = k % 4 ? 1 : -1,
          t = L * 0.42,
          n = [-d[1] * s, d[0] * s],
          x = ax + d[0] * t + n[0] * (w.w / 2 + 0.9),
          z = az + d[1] * t + n[1] * (w.w / 2 + 0.9);
        if (!isGrass(x, z)) continue;
        const y = ground.sample(x, z),
          W = col('#7b5836');
        for (let q = 0; q < 4; q++) misc.box(x + n[0] * (q * 0.13 - 0.2), z + n[1] * (q * 0.13 - 0.2), d, 0.85, 0.055, y + 0.43, y + 0.47, W);
        for (let q = 0; q < 3; q++) misc.box(x + n[0] * 0.3, z + n[1] * 0.3, d, 0.85, 0.02, y + 0.55 + q * 0.14, y + 0.65 + q * 0.14, W);
        for (const e of [-0.6, 0, 0.6]) solids.push([x + d[0] * e, z + d[1] * e, 0.3]);
        for (const e of [-0.7, 0.7]) misc.box(x + d[0] * e + n[0] * 0.05, z + d[1] * e + n[1] * 0.05, n, 0.3, 0.03, y - 0.1, y + 0.44, bk);
      }
  // College sign at the foot of the walk
  {
    const x = -211,
      z = 236,
      y = ground.sample(x, z),
      S = col('#c9bea8');
    stoneB.box(x, z, [1, 0], 3.2, 0.3, y - 0.5, y + 1.25, S, 1.5);
    stoneB.box(x, z, [1, 0], 3.35, 0.4, y + 1.25, y + 1.4, col('#e4dcc9'), 1.5);
    for (const s of [-1, 1]) stoneB.box(x + s * 3.5, z, [1, 0], 0.45, 0.45, y - 0.5, y + 1.7, S, 1.5);
    const t = T.label('THE COLLEGE OF WOOSTER', { bg: '#d9c9a4', color: '#26221c' }),
      q = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    q.position.set(x, y + 0.78, z + 0.31);
    G.add(q);
    solids.push([x - 2, z, 0.8], [x, z, 0.8], [x + 2, z, 0.8]);
  }
  // Red steel sculpture between Scovel and Severance
  {
    const x = -207,
      z = 146,
      y = ground.sample(x, z),
      r1 = col('#7d2733'),
      r2 = col('#2b2a2d');
    stoneB.box(x, z, [1, 0], 2.1, 1.5, y - 0.4, y + 0.45, col('#8f8c84'), 1.5);
    misc.box(x, z, [0.96, 0.28], 0.85, 0.75, y + 0.45, y + 1.6, r1);
    misc.beam([x - 0.7, y + 1.7, z - 0.3], [x + 0.8, y + 2.7, z + 0.2], 1.05, r2);
    misc.beam([x + 0.7, y + 2.5, z], [x - 0.7, y + 3.6, z + 0.3], 1.1, r1);
    misc.beam([x - 0.3, y + 3.3, z], [x + 0.5, y + 4.3, z - 0.2], 0.7, r1);
    solids.push([x, z, 1.8]);
  }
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
          c.fillStyle = '#16161a';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#f2b51d';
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
  // Parked cars
  {
    const cb = new Buf(),
      gl = new Buf(),
      W = [1, 1, 1],
      blk = col('#17181a');
    cb.box(0, 0, [1, 0], 2.2, 0.86, 0.32, 0.78, W);
    cb.box(-0.1, 0, [1, 0], 2.05, 0.84, 0.78, 0.92, W);
    gl.box(-0.25, 0, [1, 0], 1.2, 0.74, 0.92, 1.36, col('#20272c'));
    cb.box(-0.25, 0, [1, 0], 1.0, 0.7, 1.36, 1.44, W);
    for (const a of [-1.35, 1.35])
      for (const s of [-0.8, 0.8]) {
        gl.box(a, s, [1, 0], 0.32, 0.1, 0.02, 0.64, blk);
      }
    gl.box(2.15, 0, [1, 0], 0.08, 0.7, 0.55, 0.72, col('#e9e6da'));
    gl.box(-2.15, 0, [1, 0], 0.08, 0.7, 0.6, 0.74, col('#9b1f1f'));
    const P = [],
      R = T.rng(5);
    for (const a of D.areas)
      if (a.k === 'parking')
        for (let i = 1; i < a.p.length; i++) {
          const [ax, az] = a.p[i - 1],
            [bx, bz] = a.p[i],
            L = Math.hypot(bx - ax, bz - az),
            d = [(bx - ax) / L, (bz - az) / L];
          for (let t = 2; t < L - 1.5; t += 2.8)
            for (const s of [1, -1]) {
              const n = [-d[1] * s, d[0] * s],
                x = ax + d[0] * t + n[0] * 2.9,
                z = az + d[1] * t + n[1] * 2.9;
              if (inPoly(x, z, a.p) && edgeDist(x, z, a.p) > 1.8 && R() < 0.62 && !P.some((q) => Math.hypot(q.x - x, q.z - z) < 2.7))
                P.push({ x, z, a: Math.atan2(-n[1], n[0]) + (R() < 0.5 ? Math.PI : 0) });
            }
        }
    const pal = ['#b9bcbf', '#e8e8e6', '#2a2c30', '#7a1f24', '#27405f', '#5b6268', '#8a8f76', '#c8c3b6'],
      M = new THREE.Matrix4(),
      I = [
        [cb, std({ roughness: 0.3, metalness: 0.35 })],
        [gl, std({ roughness: 0.3 })],
      ].map(([b, m]) => {
        const q = new THREE.InstancedMesh(b.geometry(), m, P.length);
        q.castShadow = q.receiveShadow = true;
        q.frustumCulled = false;
        G.add(q);
        return q;
      });
    P.forEach((c, i) => {
      M.makeRotationY(c.a);
      M.setPosition(c.x, ground.sample(c.x, c.z), c.z);
      I[0].setMatrixAt(i, M);
      I[1].setMatrixAt(i, M);
      I[0].setColorAt(i, new THREE.Color(pal[(R() * 8) | 0]));
      for (const t of [-1.35, 0, 1.35]) solids.push([c.x + Math.cos(c.a) * t, c.z - Math.sin(c.a) * t, 0.88]);
    });
  }
  add(misc, std());
  add(stoneB, std({ map: T.stone() }));
  // Sports fields as draped, painted sheets
  const drape = (cx, cz, a, w, d, tex) => {
    const nx = Math.ceil(w / 2),
      nz = Math.ceil(d / 2),
      g = new THREE.PlaneGeometry(w, d, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.rotateY(a);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground.sample(p.getX(i), p.getZ(i)) + 0.07);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    m.receiveShadow = true;
    G.add(m);
    return m;
  };
  const ff = D.areas.find((a) => /football/.test(a.k));
  if (ff) {
    let b = null,
      L = 0;
    for (let i = 1; i < ff.p.length; i++) {
      const l = Math.hypot(ff.p[i][0] - ff.p[i - 1][0], ff.p[i][1] - ff.p[i - 1][1]);
      if (l > L) {
        L = l;
        b = Math.atan2(-(ff.p[i][1] - ff.p[i - 1][1]), ff.p[i][0] - ff.p[i - 1][0]);
      }
    }
    const X = ff.p.map((p) => p[0]),
      Z = ff.p.map((p) => p[1]),
      cx = (Math.min(...X) + Math.max(...X)) / 2,
      cz = (Math.min(...Z) + Math.max(...Z)) / 2;
    drape(
      cx,
      cz,
      b,
      182,
      100,
      T.field(182, 100, 11, (c, w, h) => {
        c.translate(w / 2, h / 2);
        const ov = (r, l) => {
          c.beginPath();
          c.arc(l, 0, r, -Math.PI / 2, Math.PI / 2);
          c.arc(-l, 0, r, Math.PI / 2, -Math.PI / 2);
          c.closePath();
        };
        c.fillStyle = '#a34b3f';
        ov(46, 42);
        c.fill();
        c.strokeStyle = '#efe8df';
        c.lineWidth = 0.09;
        for (let i = 0; i <= 8; i++) {
          ov(45.6 - i * 1.1, 42);
          c.stroke();
        }
        c.fillStyle = '#3f6b35';
        ov(36.6, 42);
        c.fill();
        for (let i = 0; i < 24; i++) {
          c.fillStyle = i % 2 ? '#3a6a35' : '#437a3c';
          c.fillRect(-54.85 + i * 4.57, -24.4, 4.57, 48.8);
        }
        c.fillStyle = '#17171a';
        c.fillRect(-54.85, -24.4, 9.14, 48.8);
        c.fillRect(45.7, -24.4, 9.14, 48.8);
        c.strokeStyle = '#f4f4f0';
        c.lineWidth = 0.16;
        c.strokeRect(-54.85, -24.4, 109.7, 48.8);
        for (let i = 0; i <= 20; i++) {
          c.beginPath();
          c.moveTo(-45.7 + i * 4.57, -24.4);
          c.lineTo(-45.7 + i * 4.57, 24.4);
          c.stroke();
        }
        c.fillStyle = '#f4f4f0';
        c.font = '700 3px Georgia';
        c.textAlign = 'center';
        for (let i = 1; i < 10; i++) {
          const n = 10 * Math.min(i, 10 - i);
          c.fillText(n, -45.7 + i * 9.14, 17);
          c.save();
          c.rotate(Math.PI);
          c.fillText(n, -(-45.7 + i * 9.14), 17);
          c.restore();
        }
        c.font = '700 15px "Zilla Slab",Georgia';
        c.fillStyle = '#f2b51d';
        c.fillText('W', 0, 5);
        c.fillStyle = '#f2b51d';
        c.font = '700 5.4px Georgia';
        for (const s of [-1, 1]) {
          c.save();
          c.translate(s * 50.3, 0);
          c.rotate((-s * Math.PI) / 2);
          c.fillText('WOOSTER', 0, 1.9);
          c.restore();
        }
      }),
    );
    for (const s of [-1, 1]) {
      const e = [Math.cos(b), -Math.sin(b)],
        x = cx + e[0] * s * 54.8,
        z = cz + e[1] * s * 54.8,
        y = ground.sample(x, z),
        Y = col('#e8c32a'),
        n = [-e[1], e[0]],
        q = new Buf();
      q.prism(x + e[0] * s, z + e[1] * s, 0.1, y, y + 3, 8, Y);
      q.box(x, z, n, 2.85, 0.06, y + 3, y + 3.12, Y);
      for (const g of [-1, 1]) q.prism(x + n[0] * 2.8 * g, z + n[1] * 2.8 * g, 0.06, y + 3, y + 9.2, 6, Y);
      add(q, std());
    }
  }
  const lines = (w, h) =>
    T.field(w, h, 9, (c) => {
      c.fillStyle = 'rgba(74,118,52,.95)';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++)
        if (i % 2) {
          c.fillStyle = 'rgba(98,142,66,.9)';
          c.fillRect((i * w) / 12, 0, w / 12, h);
        }
      c.strokeStyle = '#f3f3ee';
      c.lineWidth = 0.14;
      const x0 = 3,
        y0 = 3,
        W = w - 6,
        H = h - 6;
      c.strokeRect(x0, y0, W, H);
      c.beginPath();
      c.moveTo(w / 2, y0);
      c.lineTo(w / 2, h - 3);
      c.stroke();
      c.beginPath();
      c.arc(w / 2, h / 2, 9.15, 0, 7);
      c.stroke();
      for (const s of [0, 1]) {
        const X = s ? w - 3 : 3,
          g = s ? -1 : 1;
        c.strokeRect(Math.min(X, X + g * 16.5), h / 2 - 20, 16.5, 40);
        c.strokeRect(Math.min(X, X + g * 5.5), h / 2 - 9, 5.5, 18);
      }
    });
  for (const a of D.areas)
    if (/soccer/.test(a.k) || a.n === 'Cindy Barr Field') {
      const X = a.p.map((p) => p[0]),
        Z = a.p.map((p) => p[1]),
        w = Math.max(...X) - Math.min(...X) - 2,
        d = Math.max(...Z) - Math.min(...Z) - 2,
        cx = (Math.max(...X) + Math.min(...X)) / 2,
        cz = (Math.max(...Z) + Math.min(...Z)) / 2;
      w > d ? drape(cx, cz, 0, w, d, lines(w, d)) : drape(cx, cz, Math.PI / 2, d, w, lines(d, w));
    }
  // Black squirrels, a familiar sight in Wooster
  const sq = [];
  {
    const b = new Buf(),
      k3 = col('#1c1a1b');
    b.box(0, 0, [1, 0], 0.13, 0.05, 0.05, 0.17, k3);
    b.box(0.15, 0, [1, 0], 0.055, 0.04, 0.13, 0.23, k3);
    b.beam([-0.12, 0.1, 0], [-0.22, 0.32, 0], 0.09, k3);
    b.beam([-0.22, 0.32, 0], [-0.3, 0.3, 0], 0.08, k3);
    const g = b.geometry(),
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
  return { G, lamps, glow, flags, sq, solids };
}
