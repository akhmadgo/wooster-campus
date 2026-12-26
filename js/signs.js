// Lettering inside buildings: call numbers on shelf ends, names on walls and doors. All signs of a building share one texture.
import * as THREE from 'three';
import { Buf } from './geo.js';

const WIDE = 1024;
// sign: { p: [x, z], y (middle), n: facing, w, h (metres), text, bg, fg, font, res (pixels per metre), flat: lies on the floor }
export function* signMesh(signs) {
  // same text, same look: one place in the texture
  const cells = new Map();
  let x = 0,
    y = 0,
    row = 0;
  for (const s of [...signs].sort((a, b) => b.h * (b.res || 280) - a.h * (a.res || 280))) {
    const key = [s.text, s.w, s.h, s.bg, s.fg, s.font].join('|');
    s.cell = cells.get(key);
    if (s.cell) continue;
    const r = Math.min(s.res || 280, (WIDE - 4) / s.w),
      w = Math.ceil(s.w * r),
      h = Math.ceil(s.h * r);
    if (x + w + 2 > WIDE) {
      x = 0;
      y += row + 2;
      row = 0;
    }
    cells.set(key, (s.cell = { x, y, w, h, s }));
    x += w + 2;
    row = Math.max(row, h);
  }
  const c = document.createElement('canvas');
  c.width = WIDE;
  c.height = Math.max(4, y + row);
  const g = c.getContext('2d');
  let n = 0;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const { x, y, w, h, s } of cells.values()) {
    const lines = s.text.split('\n'),
      face = s.font || '600 1px Georgia,serif',
      lh = h / (lines.length + (lines.length > 1 ? 0.5 : 0.35)),
      set = (z) => (g.font = face.replace('1px', `${z}px`));
    if (s.bg) {
      g.fillStyle = s.bg;
      g.fillRect(x, y, w, h);
    }
    g.fillStyle = s.fg || '#22201d';
    let z = lh * 0.86;
    set(z);
    const m = Math.max(...lines.map((t) => g.measureText(t).width));
    if (m > w * 0.92) set((z *= (w * 0.92) / m));
    lines.forEach((t, i) => g.fillText(t, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * Math.min(lh, z * 1.3)));
    if (++n % 10 === 0) yield;
  }
  const B = new Buf();
  for (const { p, y, n, w, h, cell: q } of signs) {
    const P = (s, t) => [p[0] + (n[1] * w * s) / 2, y + (h * t) / 2, p[1] - (n[0] * w * s) / 2],
      u0 = q.x / WIDE,
      u1 = (q.x + q.w) / WIDE,
      v0 = 1 - (q.y + q.h) / c.height,
      v1 = 1 - q.y / c.height;
    B.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [n[0], 0, n[1]], [u0, v0, u1, v0, u1, v1, u0, v1], [1, 1, 1]);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  yield;
  const m = new THREE.Mesh(B.geometry(), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: true, depthWrite: false }));
  m.renderOrder = 1;
  m.matrixAutoUpdate = false;
  m.userData.own = 1;
  return m;
}
