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
  t.anisotropy = 8;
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
export const grass = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      x.fillStyle = '#5d7d38';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        const R = 20 + r() * 80,
          a = r() * w,
          b = r() * h,
          q = r();
        for (const dx of [-w, 0, w])
          for (const dy of [-h, 0, h]) {
            const gr = x.createRadialGradient(a + dx, b + dy, 0, a + dx, b + dy, R);
            gr.addColorStop(0, q < 0.5 ? 'rgba(110,138,62,.12)' : 'rgba(52,80,34,.12)');
            gr.addColorStop(1, 'rgba(0,0,0,0)');
            if (a + dx > -R && a + dx < w + R && b + dy > -R && b + dy < h + R) {
              x.fillStyle = gr;
              x.fillRect(a + dx - R, b + dy - R, 2 * R, 2 * R);
            }
          }
      }
      for (let i = 0; i < 70000; i++) {
        const a = r() * w,
          b = r() * h,
          q = r();
        x.strokeStyle = `rgba(${60 + q * 90},${95 + q * 85},${35 + q * 45},.5)`;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(a + r() * 6 - 3, b - 3 - r() * 7);
        x.stroke();
      }
    }),
  );
export const paver = () =>
  tex(
    cv(1024, 1024, (x, w, h, r) => {
      // running bond, 2 m tile
      x.fillStyle = '#8e7466';
      x.fillRect(0, 0, w, h);
      const bh = 51.2,
        bw = 102.4;
      for (let j = 0; j < 20; j++)
        for (let i = -1; i < 10; i++) {
          const q = r(),
            c = [150 + q * 44, 92 + q * 36, 76 + q * 34];
          x.fillStyle = `rgb(${c.map((v) => v | 0)})`;
          x.fillRect(i * bw + ((j % 2) * bw) / 2 + 2, j * bh + 2, bw - 4, bh - 4);
        }
      speckle(x, w, h, r, 12000, 0.12);
    }),
  );
export const asphalt = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#66676a';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 26000, 0.16);
    }),
  );
export const concrete = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.fillStyle = '#c3beb3';
      x.fillRect(0, 0, w, h);
      speckle(x, w, h, r, 20000, 0.1);
      x.fillStyle = 'rgba(70,64,54,.4)';
      x.fillRect(0, 0, w, 3);
      x.fillRect(0, 0, 3, h);
    }),
  );
export const bark = () =>
  tex(
    cv(128, 256, (x, w, h, r) => {
      x.fillStyle = '#6e6456';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const v = r();
        x.fillStyle = `rgba(${40 + v * 90},${36 + v * 80},${30 + v * 66},.5)`;
        x.fillRect(r() * w, r() * h, 2 + r() * 5, 20 + r() * 60);
      }
    }),
  );
export const leaves = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < 1150; i++) {
        const a = r() * 6.283,
          d = Math.sqrt(r()) * 225,
          X = 256 + Math.cos(a) * d,
          Y = 256 + Math.sin(a) * d,
          s = 8 + r() * 9,
          v = (130 + r() * 125) | 0;
        x.save();
        x.translate(X, Y);
        x.rotate(r() * 6.283);
        x.fillStyle = `rgb(${v},${v},${(v * 0.92) | 0})`;
        x.beginPath();
        x.moveTo(-s, 0);
        x.quadraticCurveTo(-s * 0.2, -s * 0.75, s, 0);
        x.quadraticCurveTo(-s * 0.2, s * 0.75, -s, 0);
        x.fill();
        x.strokeStyle = 'rgba(0,0,0,.18)';
        x.beginPath();
        x.moveTo(-s, 0);
        x.lineTo(s, 0);
        x.stroke();
        x.restore();
      }
    }),
    { clamp: 1 },
  );
export const twigs = () =>
  tex(
    cv(512, 512, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = '#fff';
      x.lineCap = 'round';
      const b = (X, Y, a, l, t) => {
        if (l < 9) return;
        const p = X + Math.cos(a) * l,
          q = Y + Math.sin(a) * l,
          v = (150 + r() * 80) | 0;
        x.strokeStyle = g(v);
        x.lineWidth = t;
        x.beginPath();
        x.moveTo(X, Y);
        x.lineTo(p, q);
        x.stroke();
        const n = r() < 0.35 ? 3 : 2;
        for (let i = 0; i < n; i++) b(p, q, a + (r() - 0.5) * 1.5, l * (0.62 + r() * 0.2), Math.max(1.6, t * 0.66));
      };
      for (let i = 0; i < 5; i++) b(256 + r() * 80 - 40, 470, -1.57 + (i - 2) * 0.32, 95, 9);
    }),
    { clamp: 1 },
  );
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
export const needles = () =>
  tex(
    cv(256, 512, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      const twig = (X, Y, a, l) => {
        for (let t = 0; t < l; t += 1.6)
          for (const s of [-1, 1]) {
            const p = X + Math.cos(a) * t,
              q = Y + Math.sin(a) * t,
              b = a + s * (0.75 + r() * 0.3),
              n = 9 + r() * 6,
              v = (110 + r() * 120) | 0;
            x.strokeStyle = g(v);
            x.lineWidth = 1.7;
            x.beginPath();
            x.moveTo(p, q);
            x.lineTo(p + Math.cos(b) * n, q + Math.sin(b) * n);
            x.stroke();
          }
      };
      for (let y = 500; y > 30; y -= 15)
        for (const s of [-1, 1]) twig(128, y, -Math.PI / 2 + s * 1.05, 14 + 105 * Math.min(1, (1 - y / 512) * 3.2) * Math.min(1, y / 260 + 0.12));
      twig(128, 508, -Math.PI / 2, 480);
    }),
    { clamp: 1 },
  );
export const blade = () =>
  tex(
    cv(128, 128, (x, w, h, r) => {
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const a = 14 + r() * 100,
          t = 40 + r() * 75,
          l = (r() - 0.5) * 34,
          v = (150 + r() * 100) | 0;
        x.fillStyle = `rgb(${v},${v},${(v * 0.8) | 0})`;
        x.beginPath();
        x.moveTo(a - 3, h);
        x.quadraticCurveTo(a, h - t * 0.5, a + l, h - t);
        x.quadraticCurveTo(a + 3, h - t * 0.5, a + 3, h);
        x.fill();
      }
    }),
    { clamp: 1 },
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
