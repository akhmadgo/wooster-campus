// Procedural textures, all drawn on canvas at load. Wall and floor textures tile in metres.
import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
}
const cv = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h, rng(w * 31 + h * 7 + f.length));
  return c;
};
const tex = (c, o = {}) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = o.data ? 2 : 6;
  if (!o.data) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const g = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
const speckle = (x, w, h, r, n, a) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * a})`;
    x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
};

// Neutral grey brick, tinted per building through vertex colours. One tile = 1.6 m x 1.2 m.
export const brick = () =>
  tex(
    cv(1024, 768, (x, w, h, r) => {
      x.fillStyle = g(206);
      x.fillRect(0, 0, w, h);
      const rows = 16,
        cols = 8,
        bh = h / rows,
        bw = w / cols;
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          const o = j % 2 ? bw / 2 : 0,
            v = 214 + r() * 41 - (r() < 0.12 ? 34 : 0),
            warm = r() * 10;
          x.fillStyle = `rgb(${Math.min(255, v + 4)},${(v - warm * 0.5) | 0},${(v - warm * 1.6) | 0})`;
          x.fillRect(i * bw + o + 2, j * bh + 2, bw - 4, bh - 4);
          if (i === -1 || i === cols - 1) {
            x.fillRect(((i + cols) % cols) * bw + o + 2, j * bh + 2, bw - 4, bh - 4);
          }
        }
      speckle(x, w, h, r, 9000, 0.08);
    }),
  );
export const brickBump = () =>
  tex(
    cv(512, 384, (x, w, h) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff';
      const bh = h / 16,
        bw = w / 8;
      for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) x.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 1.5, j * bh + 1.5, bw - 3, bh - 3);
    }),
    { data: 1 },
  );
export const stone = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = g(208);
      x.fillRect(0, 0, w, h);
      let y = 0;
      while (y < h) {
        const hh = Math.min(h - y, 40 + r() * 50);
        let a = 0;
        while (a < w) {
          const ww = Math.min(w - a, 60 + r() * 130),
            v = 226 + r() * 24;
          x.fillStyle = g(v);
          x.fillRect(a + 1, y + 1, ww - 2, hh - 2);
          a += ww;
        }
        y += hh;
      }
      speckle(x, w, h, r, 5000, 0.06);
    }),
  );
export const shingle = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      const n = 16;
      for (let j = 0; j < n; j++)
        for (let i = -1; i < 16; i++) {
          const v = 178 + r() * 70;
          x.fillStyle = g(v);
          x.fillRect(i * 32 + (j % 2) * 16, j * 32, 32, 32);
          x.fillStyle = 'rgba(0,0,0,.35)';
          x.fillRect(i * 32 + (j % 2) * 16, j * 32 + 28, 32, 4);
          x.fillRect(i * 32 + (j % 2) * 16, j * 32, 1.5, 32);
        }
    }),
  );
export const seam = () =>
  tex(
    cv(256, 256, (x, w, h, r) => {
      x.fillStyle = g(232);
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        x.fillStyle = 'rgba(0,0,0,.35)';
        x.fillRect(i * 64, 0, 3, h);
        x.fillStyle = 'rgba(255,255,255,.7)';
        x.fillRect(i * 64 + 3, 0, 3, h);
      }
      speckle(x, w, h, r, 2500, 0.07);
    }),
  );
export const wood = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      const n = 8;
      for (let j = 0; j < n; j++) {
        let a = -r() * 400;
        while (a < w) {
          const L = 380 + r() * 420,
            v = r();
          const c = [150 + v * 40, 105 + v * 32, 66 + v * 24];
          x.fillStyle = `rgb(${c.map((q) => q | 0)})`;
          x.fillRect(a, j * 128, L, 128);
          for (let k = 0; k < 26; k++) {
            x.strokeStyle = `rgba(60,32,14,${r() * 0.16})`;
            x.beginPath();
            const yy = j * 128 + r() * 128;
            x.moveTo(a, yy);
            x.bezierCurveTo(a + L * 0.3, yy + r() * 10 - 5, a + L * 0.6, yy + r() * 10 - 5, a + L, yy);
            x.stroke();
          }
          x.fillStyle = 'rgba(30,15,6,.6)';
          x.fillRect(a, j * 128, 2.5, 128);
          a += L;
        }
        x.fillStyle = 'rgba(30,15,6,.6)';
        x.fillRect(0, j * 128, w, 2.5);
      }
    }),
  );
export const carpet = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#7c7a75';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) {
        const v = 90 + r() * 80;
        x.fillStyle = `rgba(${v},${v - 2},${v - 8},.5)`;
        x.fillRect(r() * w, r() * h, 1 + r() * 14, 1.5);
      }
    }),
  );
export const tileFloor = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#d6d2c8';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 16000, 0.28);
      x.fillStyle = 'rgba(0,0,0,.12)';
      for (let i = 0; i < 4; i++) {
        x.fillRect(i * 128, 0, 2, h);
        x.fillRect(0, i * 128, w, 2);
      }
    }),
  );
// Lawn seen from above: blade detail only, around mid grey. The ground shader supplies the colour.
export const grass = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      x.fillStyle = g(38);
      x.fillRect(0, 0, w, h);
      x.lineCap = 'round';
      for (let i = 0; i < 30000; i++) {
        const a = r() * w,
          b = r() * h,
          q = i / 30000,
          v = (30 + q * 125 + r() * 75) | 0,
          t = r() * 6.283,
          l = 9 + r() * 17,
          cx = Math.cos(t) * l,
          cy = Math.sin(t) * l;
        x.strokeStyle = `rgba(${v},${v},${v},${0.55 + q * 0.4})`;
        x.lineWidth = 1.2 + r() * 1.9;
        for (const dx of a < 28 ? [0, w] : a > w - 28 ? [0, -w] : [0])
          for (const dy of b < 28 ? [0, h] : b > h - 28 ? [0, -h] : [0]) {
            x.beginPath();
            x.moveTo(a + dx, b + dy);
            x.quadraticCurveTo(a + dx + cx * 0.6 + r() * 3, b + dy + cy * 0.6, a + dx + cx, b + dy + cy);
            x.stroke();
          }
      }
    }),
    { data: 1 },
  );
// Smooth tiling noise. R and G are broad patches, B is finer, A is speckle.
export const noise = () => {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    r = rng(99),
    f = (t) => t * t * (3 - 2 * t);
  const layer = (c, first, count) => {
    const o = [];
    for (let k = 0; k < count; k++) {
      const s = first << k;
      o.push([s, Float32Array.from({ length: s * s }, r)]);
    }
    const v = new Float32Array(n * n);
    let lo = 9,
      hi = -9;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let q = 0,
          a = 1;
        for (const [s, L] of o) {
          const X = (x / n) * s,
            Y = (y / n) * s,
            i = X | 0,
            j = Y | 0,
            u = f(X - i),
            w = f(Y - j),
            i1 = (i + 1) % s,
            j1 = (j + 1) % s;
          q += a * ((L[j * s + i] * (1 - u) + L[j * s + i1] * u) * (1 - w) + (L[j1 * s + i] * (1 - u) + L[j1 * s + i1] * u) * w);
          a *= 0.52;
        }
        v[y * n + x] = q;
        lo = Math.min(lo, q);
        hi = Math.max(hi, q);
      }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = ((v[i] - lo) / (hi - lo)) * 255;
  };
  layer(0, 4, 6);
  layer(1, 4, 6);
  layer(2, 16, 4);
  layer(3, 64, 2);
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
};
export const paver = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      // worn clay pavers, running bond, 2 m tile
      x.fillStyle = '#8c8072';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 9000, 0.12);
      const bh = 51.2,
        bw = 102.4;
      for (let j = 0; j < 20; j++) {
        const row = Array.from({ length: 10 }, () => [r(), r(), r()]);
        for (let i = -1; i < 10; i++) {
          const [q, t, u] = row[(i + 10) % 10],
            c = u < 0.16 ? [138 + q * 26, 112 + q * 22, 100 + q * 20] : [156 + q * 36, 112 + q * 34 + t * 14, 95 + q * 30 + t * 14],
            X = i * bw + ((j % 2) * bw) / 2 + 2,
            Y = j * bh + 2;
          x.fillStyle = `rgb(${c.map((v) => v | 0)})`;
          x.fillRect(X, Y, bw - 4, bh - 4);
          x.fillStyle = 'rgba(255,235,215,.13)';
          x.fillRect(X, Y, bw - 4, 2.5);
          x.fillStyle = 'rgba(40,20,10,.2)';
          x.fillRect(X, Y + bh - 7, bw - 4, 3);
          x.fillRect(X + bw - 6.5, Y, 2.5, bh - 4);
        }
      }
      speckle(x, w, h, r, 22000, 0.14);
    }),
  );
export const asphalt = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#626263';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 40000, 0.22);
    }),
  );
export const concrete = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#b3aca0';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 26000, 0.12);
      x.fillStyle = 'rgba(60,54,46,.5)';
      x.fillRect(0, 0, w, 4);
      x.fillRect(0, 0, 4, h);
    }),
  );
// Fallen leaves on transparent ground, 2.4 m tile
export const litter = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      const P = ['#8a4a1e', '#a8651f', '#b98a2e', '#6f4a28', '#7a3a22', '#7f6a34', '#5d3f27'];
      for (let i = 0; i < 900; i++) {
        const a = 24 + r() * (w - 48),
          b = 24 + r() * (h - 48);
        x.save();
        x.translate(a, b);
        x.rotate(r() * 6.283);
        x.scale(1, 0.55 + r() * 0.45);
        x.fillStyle = 'rgba(20,12,6,.35)';
        lobed(x, 21, 2);
        x.fillStyle = P[(r() * 7) | 0];
        lobed(x, 13 + r() * 8, 0);
        x.restore();
      }
    }),
  );
const lobed = (x, s, o) => {
  // oak-like outline, stem at the origin, pointing along +x
  x.beginPath();
  x.moveTo(o, o);
  for (const k of [1, -1]) {
    const P = k > 0 ? [0.12, 0.1, 0.3, 0.36, 0.42, 0.16, 0.62, 0.42, 0.72, 0.17, 0.88, 0.26, 1, 0] : [0.88, -0.26, 0.72, -0.17, 0.62, -0.42, 0.42, -0.16, 0.3, -0.36, 0.12, -0.1, 0, 0];
    for (let i = 0; i < P.length; i += 2) x.lineTo(o + (P[i] - 0.5) * 2 * s, o + P[i + 1] * 1.7 * s);
  }
  x.fill();
};
// Wood of a shade tree: vertical plates with dark furrows
export const bark = () =>
  tex(
    cv(256, 512, (x, w, h, r) => {
      x.fillStyle = '#57504a';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 520; i++) {
        const v = 92 + r() * 70,
          a = r() * w,
          b = r() * h,
          q = 7 + r() * 12,
          l = 26 + r() * 64;
        x.fillStyle = `rgba(${v + 6},${v},${v - 8},.62)`;
        for (const dx of [-w, 0, w])
          for (const dy of [-h, 0, h]) {
            x.beginPath();
            x.ellipse(a + dx, b + dy, q / 2, l / 2, (r() - 0.5) * 0.16, 0, 7);
            x.fill();
          }
      }
      for (let i = 0; i < 150; i++) {
        x.strokeStyle = `rgba(28,24,20,${0.2 + r() * 0.35})`;
        x.lineWidth = 1 + r() * 2.5;
        const a = r() * w,
          b = r() * h;
        x.beginPath();
        x.moveTo(a, b);
        x.quadraticCurveTo(a + r() * 14 - 7, b + 30, a + r() * 10 - 5, b + 50 + r() * 50);
        x.stroke();
      }
      speckle(x, w, h, r, 6000, 0.12);
    }),
  );
// Foliage atlas, 4 x 2 pictures. Each spray starts at the left edge and grows right.
// Top row: oak, mixed, small leaves, evergreen shrub. Bottom row: two spruce boughs, two bare twigs.
// Red is brightness, green picks between the two leaf colours, alpha is the cut-out.
export const foliage = () => {
  const S = 512,
    c = cv(S * 4, S * 2, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      x.lineCap = 'round';
      const cell = (i, f) => {
        x.save();
        x.beginPath();
        x.rect((i % 4) * S + 3, (i >> 2) * S + 3, S - 6, S - 6);
        x.clip();
        x.translate((i % 4) * S, (i >> 2) * S + S / 2);
        f();
        x.restore();
      };
      const stick = (P, t, v) => {
        x.strokeStyle = `rgb(${v},90,0)`;
        x.lineWidth = t;
        x.beginPath();
        x.moveTo(P[0], P[1]);
        x.quadraticCurveTo(P[2], P[3], P[4], P[5]);
        x.stroke();
      };
      const leaves = (n, size, kind, spread) => {
        const tw = [];
        stick([20, 0, 200, r() * 40 - 20, 440, r() * 40 - 20], 7, 70);
        for (let i = 0; i < 11; i++) {
          const a = 60 + i * 34,
            s = i % 2 ? 1 : -1,
            l = spread * (1 - Math.abs(i - 4.5) / 11) * (0.75 + r() * 0.4),
            b = a + l * (0.45 + r() * 0.35),
            y = s * l;
          stick([a, 0, a + l * 0.2, y * 0.6, b, y], 3.5, 80);
          tw.push([a, 0, b, y]);
        }
        tw.push([330, 0, 455, 0], [100, 0, 330, 0]);
        for (let i = 0; i < n; i++) {
          const q = tw[(r() * tw.length) | 0],
            t = 0.25 + r() * 0.8,
            f = i / n;
          x.save();
          x.translate(q[0] + (q[2] - q[0]) * t + (r() - 0.5) * 40, q[1] + (q[3] - q[1]) * t + (r() - 0.5) * 40);
          x.rotate(Math.atan2(q[3] - q[1], q[2] - q[0]) + (r() - 0.5) * 2.4);
          x.scale(1, 0.5 + r() * 0.5);
          const v = (40 + f * 110 + r() * 105) | 0,
            hue = (r() * 255) | 0,
            s = size * (0.75 + r() * 0.5);
          x.fillStyle = `rgb(${v},${hue},0)`;
          if (kind) {
            x.beginPath();
            x.moveTo(-s, 0);
            x.quadraticCurveTo(-s * 0.1, -s * 0.85, s, 0);
            x.quadraticCurveTo(-s * 0.1, s * 0.85, -s, 0);
            x.fill();
          } else lobed(x, s, 0);
          x.strokeStyle = `rgba(${Math.min(255, v + 45)},${hue},0,.8)`;
          x.lineWidth = 1.4;
          x.beginPath();
          x.moveTo(-s, 0);
          x.lineTo(s * 0.9, 0);
          x.stroke();
          x.restore();
        }
      };
      cell(0, () => leaves(430, 16.5, 0, 235));
      cell(1, () => leaves(430, 14.5, 1, 235));
      cell(2, () => leaves(440, 14, 1, 225));
      cell(3, () => leaves(760, 10, 1, 225));
      const bough = () => {
        // needles on a fan of thin twigs that hug the main stem
        const twig = (X, Y, a, l, d) => {
          x.strokeStyle = 'rgb(60,40,0)';
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(X, Y);
          x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l);
          x.stroke();
          for (let t = 0; t < l; t += 1.5)
            for (const s of [-1, 1]) {
              const p = X + Math.cos(a) * t,
                q = Y + Math.sin(a) * t,
                b = a + s * (0.35 + r() * 0.5),
                n = 7 + r() * 7,
                v = (35 + r() * 135 + (t / l) * 60) | 0;
              x.strokeStyle = `rgb(${v},${Math.min(255, d * 90 + (t / l) ** 2 * 165) | 0},0)`;
              x.lineWidth = 1.5;
              x.beginPath();
              x.moveTo(p, q);
              x.lineTo(p + Math.cos(b) * n, q + Math.sin(b) * n);
              x.stroke();
            }
        };
        for (let a = 16; a < 440; a += 11 + r() * 9)
          for (const s of [-1, 1]) {
            const l = (60 + 150 * r()) * Math.pow(1 - a / 520, 0.6),
              t = s * (0.4 + r() * 0.55);
            twig(a, 0, t, l, 0);
            for (let k = 0.3; k < 0.8; k += 0.22) twig(a + Math.cos(t) * l * k, Math.sin(t) * l * k, t + (r() - 0.5) * 1.5, l * 0.42, 0.25);
          }
        twig(12, 0, 0, 480, 0.4);
      };
      cell(4, bough);
      cell(5, bough);
      const bare = () => {
        const b = (X, Y, a, l, t) => {
          let v = (90 + r() * 90) | 0;
          for (let i = 0; i < 4; i++) {
            const p = X + (Math.cos(a) * l) / 4,
              q = Y + (Math.sin(a) * l) / 4;
            stick([X, Y, (X + p) / 2, (Y + q) / 2, p, q], t, v);
            if (l > 34) b(p, q, a + (i % 2 ? 1 : -1) * (0.4 + r() * 0.45), l * (0.3 + r() * 0.3), Math.max(1.5, t * 0.62));
            a += (r() - 0.5) * 0.3;
            X = p;
            Y = q;
            t = Math.max(1.5, t * 0.86);
            v += 8;
          }
        };
        b(14, 0, 0, 440, 5.5);
        b(40, 0, 0.5, 260, 3.5);
        b(80, 0, -0.5, 260, 3.5);
      };
      cell(6, bare);
      cell(7, bare);
    }),
    t = tex(c, { data: 1, clamp: 1 });
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  return t;
};
export const books = () =>
  tex(
    cv(1024, 256, (x, w, h, r) => {
      x.fillStyle = '#1b1613';
      x.fillRect(0, 0, w, h);
      const P = ['#6b2a26', '#23364f', '#2f4d3b', '#8a6a35', '#4b3a5c', '#b9ab8d', '#2b2b2e', '#7c4a2c', '#9a8f7e', '#3f6472'];
      for (let a = 0; a < w;) {
        const q = 20 + r() * 34;
        x.fillStyle = P[(r() * 10) | 0];
        x.fillRect(a, 0, q - 1.5, h);
        x.fillStyle = 'rgba(255,255,255,.1)';
        x.fillRect(a, 0, 3, h);
        x.fillStyle = 'rgba(240,220,170,.55)';
        for (const y of [0.1, 0.16, 0.8]) x.fillRect(a + 3, h * (1 - y * 0.28), q - 8, 1.5);
        a += q;
      }
    }),
  );
export const label = (text, o = {}) => {
  const c = document.createElement('canvas');
  const x = c.getContext('2d'),
    f = o.font || '600 64px Georgia, serif';
  x.font = f;
  const w = Math.ceil(x.measureText(text).width) + 48;
  c.width = w;
  c.height = 100;
  x.font = f;
  if (o.bg) {
    x.fillStyle = o.bg;
    x.fillRect(0, 0, w, 100);
  }
  x.fillStyle = o.color || '#2a2622';
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  x.fillText(text, w / 2, 54);
  const t = tex(c, { clamp: 1 });
  t.userData = { aspect: w / 100 };
  return t;
};
export const field = (w, h, k, draw) => {
  const c = document.createElement('canvas');
  c.width = w * k;
  c.height = h * k;
  const x = c.getContext('2d');
  x.scale(k, k);
  draw(x, w, h);
  return tex(c, { clamp: 1 });
};
