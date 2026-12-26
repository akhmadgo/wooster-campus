// Clubs, rackets and balls. The grip end is at the origin and the shaft runs down to -y; +z is the side that hits.
import * as THREE from 'three';
import { Buf, col } from '../geo.js';

const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 });
const tool = (...parts) => {
  const g = new THREE.Group();
  for (const m of parts) {
    m.castShadow = true;
    g.add(m);
  }
  g.matrixAutoUpdate = false;
  return g;
};
const paint = (g, c) => {
  const k = new THREE.Color(c),
    n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [k.r, k.g, k.b][i % 3]), 3));
  return g;
};
const rod = (b, y0, y1, r0, r1, c) => b.prism(0, 0, r1, y1, y0, 8, col(c), { r1: r0 });

// kind: wood, iron or putter
export function club(kind, len) {
  const b = new Buf();
  rod(b, 0, -0.27, 0.0135, 0.011, '#1a1a1c');
  rod(b, -0.27, -len + 0.03, 0.0075, 0.0055, kind === 'wood' ? '#2a2d33' : '#c9ccd0');
  const m = mat(),
    parts = [new THREE.Mesh(b.geometry(), m)];
  if (kind === 'wood') {
    const g = new THREE.SphereGeometry(1, 18, 12).scale(0.058, 0.032, 0.052).translate(-0.03, -len + 0.03, -0.012);
    parts.push(new THREE.Mesh(paint(g, '#17181b'), m));
    parts.push(new THREE.Mesh(paint(new THREE.BoxGeometry(0.075, 0.036, 0.006).translate(-0.028, -len + 0.028, 0.036), '#b9bdc2'), m));
  } else if (kind === 'putter') parts.push(new THREE.Mesh(paint(new THREE.BoxGeometry(0.105, 0.024, 0.026).translate(-0.03, -len + 0.012, 0), '#aeb3b8'), m));
  else {
    const g = new THREE.BoxGeometry(0.078, 0.05, 0.014).translate(-0.034, 0.02, 0).rotateX(-0.45);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > -0.03 && p.getY(i) > 0.02) p.setY(i, p.getY(i) - 0.018);
    parts.push(new THREE.Mesh(paint(g.translate(0, -len, 0), '#c6cace'), m));
  }
  return tool(...parts);
}

export function racket(color = '#c9962f') {
  const b = new Buf();
  rod(b, 0, -0.2, 0.0165, 0.0155, '#1c1c1f');
  rod(b, -0.2, -0.27, 0.0125, 0.0125, color);
  for (const s of [-1, 1]) b.beam([s * 0.006, -0.26, 0], [s * 0.062, -0.365, 0], 0.013, col(color), 0.02);
  const m = mat(),
    hoop = new THREE.TorusGeometry(1, 0.075, 8, 34);
  const p = hoop.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.128, p.getY(i) * 0.165 - 0.515, p.getZ(i) * 0.14);
  hoop.computeVertexNormals();
  const L = [];
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.0185,
      h = 0.158 * Math.sqrt(1 - (x / 0.123) ** 2);
    L.push(x, -0.515 - h, 0, x, -0.515 + h, 0);
  }
  for (let i = -8; i <= 8; i++) {
    const y = i * 0.0185,
      w = 0.122 * Math.sqrt(1 - (y / 0.16) ** 2);
    L.push(-w, -0.515 + y, 0, w, -0.515 + y, 0);
  }
  const s = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(L, 3)), new THREE.LineBasicMaterial({ color: '#e8e6da', transparent: true, opacity: 0.75 }));
  const g = tool(new THREE.Mesh(b.geometry(), m), new THREE.Mesh(paint(hoop, color), m), s);
  s.castShadow = false;
  return g;
}

export const ball = (r, color, glow = 0) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: glow }));
  m.castShadow = true;
  m.visible = false;
  return m;
};
