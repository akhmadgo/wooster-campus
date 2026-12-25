// Draws many people cheaply. Every person is a row in one small texture: twenty bone matrices and a palette.
// Clothes, hair, heads and so on are shared meshes, each drawn once for everybody who wears it.
import * as THREE from 'three';
import { NAMES, SLOTS, skeleton, partsOf, palette, getPart } from './person.js';

const BONES = NAMES.length,
  WIDE = BONES * 3 + SLOTS.length,
  // how coarse the shapes are, and up to what distance they are used
  LEVEL = [
    [2, 8.5],
    [3.8, 30],
    [7.5, 1e9],
  ];

const SKIN = `
attribute float row; attribute vec4 bone, wgt; uniform highp sampler2D uPeople;
mat4 pMat(float b){ivec2 p=ivec2(int(b+.5)*3,int(row+.5));vec4 a=texelFetch(uPeople,p,0),c=texelFetch(uPeople,p+ivec2(1,0),0),d=texelFetch(uPeople,p+ivec2(2,0),0);
return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 pSkin(){vec4 w=wgt/(wgt.x+wgt.y+wgt.z+wgt.w+1e-6);return pMat(bone.x)*w.x+pMat(bone.y)*w.y+pMat(bone.z)*w.z+pMat(bone.w)*w.w;}
`;

export function createCrowd(scene, max = 80) {
  const data = new Float32Array(WIDE * max * 4),
    tex = new THREE.DataTexture(data, WIDE, max, THREE.RGBAFormat, THREE.FloatType),
    uPeople = { value: tex },
    mat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6 }),
    depth = new THREE.MeshDepthMaterial(),
    batches = new Map(),
    group = new THREE.Group(),
    rest = {};
  group.name = 'students';
  scene.add(group);
  tex.needsUpdate = true;
  for (const b of ['masc', 'fem']) rest[b] = Object.values(skeleton(b)).map((e) => e[1]);
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPeople = uPeople;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN}attribute vec3 tone; attribute float slot, rough; varying vec3 vTone; varying float vRough;`)
      .replace('#include <beginnormal_vertex>', 'mat4 pM=pSkin(); vec3 objectNormal=normalize(mat3(pM)*normal);')
      .replace('#include <begin_vertex>', `vec3 transformed=(pM*vec4(position,1.)).xyz; vTone=tone*texelFetch(uPeople,ivec2(${BONES * 3}+int(slot+.5),int(row+.5)),0).rgb; vRough=rough;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying float vRough;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRough;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vTone;');
  };
  depth.onBeforeCompile = (s) => {
    s.uniforms.uPeople = uPeople;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}`).replace('#include <begin_vertex>', 'vec3 transformed=(pSkin()*vec4(position,1.)).xyz;');
  };
  const bufferOf = (p) => {
    const g = new THREE.InstancedBufferGeometry(),
      row = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    row.setUsage(THREE.DynamicDrawUsage);
    const put = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
    put('position', p.pos, 3);
    put('normal', Int8Array.from(p.nor, (v) => Math.round(v * 127)), 3, true);
    put('tone', p.tone, 3);
    put('slot', p.slot, 1);
    put('rough', Uint8Array.from(p.rough, (v) => v * 255), 1, true);
    put('bone', p.bone, 4);
    put('wgt', Uint8Array.from(p.wgt, (v) => Math.round(v * 255)), 4, true);
    g.setAttribute('row', row);
    g.setIndex(new THREE.BufferAttribute(p.slot.length < 65536 ? Uint16Array.from(p.idx) : p.idx, 1));
    g.instanceCount = 0;
    return g;
  };
  const batch = (key, level) => {
    const id = key + ' ' + level;
    let b = batches.get(id);
    if (!b) {
      batches.set(id, (b = { n: 0, near: 0, mesh: null, row: null }));
      getPart(key, LEVEL[level][0]).then((p) => {
        const m = new THREE.Mesh(bufferOf(p), mat);
        m.customDepthMaterial = depth;
        m.castShadow = level < 2;
        m.receiveShadow = true;
        m.frustumCulled = false;
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
        m.visible = false;
        // only those close to you cast shadows; they come first
        m.onBeforeShadow = () => (m.geometry.instanceCount = b.near);
        m.onAfterShadow = () => (m.geometry.instanceCount = b.n);
        b.row = m.geometry.attributes.row;
        b.mesh = m;
        group.add(m);
      });
    }
    return b;
  };
  // Something to compile the shaders with while the campus is loading
  {
    const z = new Float32Array(9),
      g = bufferOf({ pos: z, nor: z, tone: z, slot: new Uint8Array(3), rough: new Float32Array(3), bone: new Uint8Array(12), wgt: new Float32Array(12), idx: new Uint32Array([0, 1, 2]) }),
      m = new THREE.Mesh(g, mat);
    g.instanceCount = 1;
    m.customDepthMaterial = depth;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }

  return {
    group,
    // Everything a person needs, at all distances, or only at some
    dress(row, look) {
      const keys = partsOf(look);
      palette(look).forEach((c, i) => data.set([c.r, c.g, c.b, 1], (row * WIDE + BONES * 3 + i) * 4));
      tex.needsUpdate = true;
      return { rest: rest[look.body], sets: LEVEL.map((_, l) => keys.map((k) => batch(k, l))), phone: LEVEL.map((_, l) => batch(`phone ${look.body}`, l)) };
    },
    // Copy the rig's bones to the texture
    pose(row, rig, kit) {
      let o = row * WIDE * 4;
      for (let i = 0; i < BONES; i++, o += 12) {
        const e = rig.list[i].matrixWorld.elements,
          [x, y, z] = kit.rest[i];
        data[o] = e[0];
        data[o + 1] = e[4];
        data[o + 2] = e[8];
        data[o + 3] = e[12] - e[0] * x - e[4] * y - e[8] * z;
        data[o + 4] = e[1];
        data[o + 5] = e[5];
        data[o + 6] = e[9];
        data[o + 7] = e[13] - e[1] * x - e[5] * y - e[9] * z;
        data[o + 8] = e[2];
        data[o + 9] = e[6];
        data[o + 10] = e[10];
        data[o + 11] = e[14] - e[2] * x - e[6] * y - e[10] * z;
      }
      tex.needsUpdate = true;
    },
    begin() {
      for (const b of batches.values()) b.n = b.near = 0;
    },
    // Call in order of distance, nearest first
    draw(row, kit, dist, shadow, phone) {
      let l = 0;
      while (dist > LEVEL[l][1]) l++;
      // while the right shapes are still being made, use others that are there
      const ready = (q) => kit.sets[q].every((b) => b.mesh);
      if (!ready(l)) l = [2, 1, 0].find(ready) ?? -1;
      if (l < 0) return false;
      const put = (b) => {
        b.row.array[b.n++] = row;
        if (shadow) b.near = b.n;
      };
      for (const b of kit.sets[l]) put(b);
      if (phone && l < 2 && kit.phone[l].mesh) put(kit.phone[l]);
      return true;
    },
    end() {
      for (const b of batches.values()) {
        const m = b.mesh;
        if (!m) continue;
        m.visible = b.n > 0;
        if (!b.n) continue;
        m.geometry.instanceCount = b.n;
        b.row.clearUpdateRanges();
        b.row.addUpdateRange(0, b.n);
        b.row.needsUpdate = true;
      }
    },
    batches,
  };
}
