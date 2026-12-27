// Fewer, larger pieces to draw. Every separate mesh costs the processor time in every frame, however small it is.
import * as THREE from 'three';

// Joins the still meshes directly in a group that share a material and lie in the same square of the campus.
// Their vertices must be in the group's own space already.
export function joinNear(group, cell = 180) {
  const sets = new Map(),
    c = new THREE.Vector3(),
    unit = new THREE.Matrix4();
  for (const q of [...group.children]) {
    const g = q.geometry;
    if (!q.isMesh || q.isInstancedMesh || q.isBatchedMesh || Array.isArray(q.material) || q.children.length || !g.index || !q.matrix.equals(unit) || q.position.lengthSq() || !q.visible) continue;
    g.computeBoundingSphere();
    c.copy(g.boundingSphere.center);
    const wide = g.boundingSphere.radius > cell * 1.5, // spread over the whole campus: stays as it is
      key = [q.material.uuid, q.castShadow, q.receiveShadow, q.renderOrder, q.layers.mask, Object.entries(g.attributes).map(([n, a]) => n + a.itemSize + a.array.constructor.name + a.normalized).sort(), Math.floor(c.x / cell), Math.floor(c.z / cell)].join();
    if (wide) continue;
    sets.has(key) ? sets.get(key).push(q) : sets.set(key, [q]);
  }
  for (const S of sets.values()) {
    if (S.length < 2) continue;
    const g = new THREE.BufferGeometry(),
      n = S.reduce((k, q) => k + q.geometry.attributes.position.count, 0),
      I = new Uint32Array(S.reduce((k, q) => k + q.geometry.index.count, 0));
    for (const [name, a] of Object.entries(S[0].geometry.attributes)) {
      const all = new a.array.constructor(n * a.itemSize);
      let o = 0;
      for (const q of S) all.set(q.geometry.attributes[name].array, o), (o += q.geometry.attributes[name].array.length);
      g.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized));
    }
    let o = 0,
      v = 0;
    for (const q of S) {
      const J = q.geometry.index.array;
      for (let i = 0; i < J.length; i++) I[o++] = J[i] + v;
      v += q.geometry.attributes.position.count;
      q.geometry.dispose();
      group.remove(q);
    }
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, S[0].material);
    for (const k of ['castShadow', 'receiveShadow', 'renderOrder']) m[k] = S[0][k];
    m.layers.mask = S[0].layers.mask;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
}

// Small things that move now and then, such as doors: one batch for each material.
// The groups stay where they are in the scene and are only looked at when sync() is called for them.
export function batchParts(parent, groups, plain) {
  const sets = new Map(),
    own = new Map();
  for (const g of groups) {
    own.set(g, []);
    for (const q of [...g.children]) {
      const { material, color } = plain(q.material);
      q.updateMatrix();
      const s = sets.get(material) || { list: [], cast: q.castShadow, mask: q.layers.mask };
      sets.set(material, s);
      s.list.push({ g, q, color });
    }
  }
  for (const [material, { list, cast, mask }] of sets) {
    const b = new THREE.BatchedMesh(
      list.length,
      list.reduce((k, e) => k + e.q.geometry.attributes.position.count, 0),
      list.reduce((k, e) => k + e.q.geometry.index.count, 0),
      material,
    );
    b.sortObjects = false;
    b.castShadow = cast;
    b.receiveShadow = true;
    b.frustumCulled = false; // each part is looked at by itself
    b.layers.mask = mask;
    b.matrixAutoUpdate = false;
    for (const { g, q, color } of list) {
      const id = b.addInstance(b.addGeometry(q.geometry));
      if (color) b.setColorAt(id, color);
      own.get(g).push({ b, id, m: q.matrix.clone() });
      q.geometry.dispose();
      g.remove(q);
    }
    parent.add(b);
  }
  const m = new THREE.Matrix4(),
    sync = (g) => {
      g.updateMatrix();
      for (const p of own.get(g)) p.b.setMatrixAt(p.id, m.multiplyMatrices(g.matrix, p.m));
    };
  groups.forEach(sync);
  return sync;
}
