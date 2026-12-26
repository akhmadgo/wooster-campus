// Cuts rectangular holes into the ground, for buildings with lower floors.
import * as THREE from 'three';

export const bounds = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
// The part of polygon A (points [x, y, z, nx, ny, nz]) where f >= 0; f is a signed distance.
const clip = (A, f) => {
  const out = [];
  A.forEach((p, i) => {
    const q = A[(i + 1) % A.length],
      a = f(p),
      c = f(q);
    if (a >= 0) out.push(p);
    if (a >= 0 !== c >= 0) out.push(p.map((v, j) => v + ((q[j] - v) * a) / (a - c)));
  });
  return out.length > 2 ? out : null;
};
export function punch(g, holes) {
  const p = g.attributes.position.array,
    n = g.attributes.normal.array,
    P = [],
    N = [],
    I = [],
    at = new Map(),
    vert = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]],
    add = (v) => (P.push(v[0], v[1], v[2]), N.push(v[3], v[4], v[5]), P.length / 3 - 1),
    old = (i) => at.get(i) ?? (at.set(i, add(vert(i))), at.get(i));
  const ix = g.index.array;
  for (let k = 0; k < ix.length; k += 3) {
    const T = [ix[k], ix[k + 1], ix[k + 2]],
      V = T.map(vert),
      X = V.map((v) => v[0]),
      Z = V.map((v) => v[2]),
      hit = holes.filter((h) => Math.max(...X) > h[0] && Math.min(...X) < h[2] && Math.max(...Z) > h[1] && Math.min(...Z) < h[3]);
    if (!hit.length) {
      I.push(...T.map(old));
      continue;
    }
    let rest = [V];
    for (const h of hit)
      rest = rest.flatMap((A) => {
        const out = [];
        let r = A;
        for (const [i, w, s] of [
          [0, h[0], 1],
          [0, h[2], -1],
          [2, h[1], 1],
          [2, h[3], -1],
        ]) {
          const o = r && clip(r, (v) => s * (w - v[i]));
          if (o) out.push(o);
          r = r && clip(r, (v) => s * (v[i] - w));
        }
        return out;
      });
    for (const A of rest) {
      const q = A.map(add);
      for (let i = 1; i < q.length - 1; i++) I.push(q[0], q[i], q[i + 1]);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  G.setIndex(I);
  G.boundingSphere = g.boundingSphere;
  return G;
}
