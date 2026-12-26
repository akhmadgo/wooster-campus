// Guitars: electric ones for the band, and an acoustic one.
import * as THREE from 'three';

export const mat = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const build = (parts) => {
  const g = new THREE.Group();
  for (const [geo, m, x = 0, y = 0, z = 0] of parts) {
    const q = new THREE.Mesh(geo, m);
    q.position.set(x, y, z);
    q.castShadow = true;
    g.add(q);
  }
  return g;
};
const disc = (r, h) => new THREE.CylinderGeometry(r, r, h, 28).rotateX(Math.PI / 2);
// The middle of the body is at 0, the neck goes along +x, the strings are on the side of +z
export const guitar = (k, long) =>
  build([
    [disc(0.15, 0.045).scale(1.1, 1, 1), mat(k, 0.2)],
    [disc(0.115, 0.045), mat(k, 0.2), 0.17],
    [new THREE.BoxGeometry(long, 0.045, 0.025), mat('#4a2c1a'), 0.2 + long / 2, 0, 0.02],
    [new THREE.BoxGeometry(0.15, 0.075, 0.02), mat('#1c1c20'), 0.26 + long, 0.01, 0.01],
    [new THREE.BoxGeometry(0.16, 0.05, 0.01), mat('#e9e6dc', 0.3), 0.03, 0, 0.026],
  ]);
export const acoustic = () => {
  const side = mat('#7a4522', 0.4),
    top = mat('#d29a55', 0.35),
    dark = mat('#2a1810', 0.5);
  return build([
    [disc(0.19, 0.095).scale(1.06, 1, 1), side],
    [disc(0.145, 0.095), side, 0.23],
    [disc(0.184, 0.004).scale(1.06, 1, 1), top, 0, 0, 0.049],
    [disc(0.139, 0.004), top, 0.23, 0, 0.049],
    [disc(0.048, 0.003), dark, 0.15, 0, 0.0525],
    [new THREE.BoxGeometry(0.025, 0.13, 0.012), dark, -0.07, 0, 0.055],
    [new THREE.BoxGeometry(0.5, 0.05, 0.024), dark, 0.49, 0, 0.052],
    [new THREE.BoxGeometry(0.15, 0.07, 0.018), side, 0.79, 0, 0.045],
    [new THREE.BoxGeometry(0.72, 0.028, 0.001), mat('#e9dfc8', 0.3, 0.4), 0.3, 0, 0.066],
  ]);
};
