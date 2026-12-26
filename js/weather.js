// Rain, snow, fog and clouds. What falls is drawn around the camera; the rest is light, see sky.js.
import * as THREE from 'three';

// What the weather menu offers. 'wet' is rain, and snow in winter.
export const WEATHERS = ['clear', 'cloudy', 'wet', 'fog'];
const NEXT = {
  spring: { clear: 4, cloudy: 3, wet: 3, fog: 1 },
  summer: { clear: 6, cloudy: 2, wet: 2 },
  fall: { clear: 4, cloudy: 3, wet: 2, fog: 2 },
  winter: { clear: 2, cloudy: 3, wet: 5, fog: 1 },
};
export const another = (season, now) => {
  const o = { ...NEXT[season], [now]: 0 };
  let r = Math.random() * Object.values(o).reduce((a, b) => a + b, 0);
  for (const k in o) if ((r -= o[k]) < 0) return k;
  return 'clear';
};

// Streaks in a box that moves along with the camera; every drop keeps its place in the world
export function rain(scene, U, coarse) {
  const n = coarse ? 900 : 2600,
    g = new THREE.BufferGeometry(),
    a = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const s = [Math.random(), Math.random(), Math.random()];
    a.set([...s, 0, ...s, 1], i * 8);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({
      uniforms: { uT: U.uT, uSkyC: U.uSkyC },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 seed; uniform float uT; varying float vA;
void main(){ vec3 S=vec3(26.,15.,26.), v=vec3(.9,-9.5-2.*fract(seed.x*7.3),.5);
  vec3 p=seed.xyz*S+v*uT; vec3 o=cameraPosition-S*.5; p=o+mod(p-o,S); p-=v*.045*seed.w;
  vec4 q=viewMatrix*vec4(p,1.); float d=-q.z; vA=(.2+.8*(1.-seed.w))*smoothstep(.6,2.,d)*(1.-smoothstep(8.,13.,d)); gl_Position=projectionMatrix*q; }`,
      fragmentShader: `uniform vec3 uSkyC; varying float vA; void main(){ gl_FragColor=vec4(uSkyC*.55+.12,vA*.5);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }),
    q = new THREE.LineSegments(g, m);
  q.frustumCulled = false;
  q.visible = false;
  q.renderOrder = 11;
  scene.add(q);
  return q;
}
