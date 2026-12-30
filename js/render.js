// Shared light for the whole scene: sun shadows, baked ground shade, lamp pools, sky and time of day.
//
// Three shadow maps, all lit from the same sun direction:
//   far   the whole campus, drawn once per time of day or season
//   near  about 60 m around you, redrawn only when you have walked a few metres
//   actor things that move (people, carts, doors), redrawn every frame because it is small
// Every lit material samples them through the patched shader chunks below, so new objects need no setup.
// Layers: 0 moving things and lights, 1 scenery (see `scenery`), 2 stand-ins that only cast shadows.
import * as THREE from 'three';

const shared = (v) => {
  v.clone = () => v; // keeps one instance when three.js clones a material's uniforms
  return v;
};
export const G = {
  wNear: { value: null },
  wFar: { value: null },
  wActor: { value: null },
  wFarS: { value: shared(new THREE.Vector3(1, 1, 1)) },
  wFarO: { value: shared(new THREE.Vector3()) },
  wActS: { value: shared(new THREE.Vector3(1, 1, 1)) },
  wActO: { value: shared(new THREE.Vector3(9, 9, 9)) },
  wTexel: { value: shared(new THREE.Vector4()) }, // one texel of near, far, actor map
  wSite: { value: null }, // R lamp light, G wall shade, B tree cover, A planting beds
  wHgt: { value: null }, // ground height
  uFarM: { value: shared(new THREE.Matrix4()) }, // world to far map
  wBox: { value: shared(new THREE.Vector4(0, 0, 1, 1)) },
  wSkyE: { value: shared(new THREE.Vector3()) }, // sky light for simple (Lambert) materials, which ignore the environment map
  wGndE: { value: shared(new THREE.Vector3()) },
  wFloodA: { value: shared(new THREE.Vector4(0, 0, 1, 0)) }, // floodlit sports grounds: middle line of the stadium, box of the tennis courts, colour
  wFloodB: { value: shared(new THREE.Vector4(0, 0, 0, 0)) },
  wFloodC: { value: shared(new THREE.Vector4(0, 0, 0, 0)) },
  wLamp: { value: shared(new THREE.Vector4(0, 0, 0, 0)) }, // lamp colour, height offset of wHgt
  // open windows, up to three: middle and half width (0: none), direction with half height and half depth
  wHoleP: { value: [0, 1, 2].map(() => shared(new THREE.Vector4())) },
  wHoleN: { value: [0, 1, 2].map(() => shared(new THREE.Vector4())) },
  wClear: { value: shared(new THREE.Vector4(0, 0, -1, 0)) }, // the person as the camera sees them; w = 0 turns it off
};
// Dissolves posts and branches that stand between the camera and the person. Call nearClear(vViewPosition).
export const NEAR_GLSL = `
uniform vec4 wClear;
void nearClear(vec3 v){
  if(wClear.w>0.){
    vec3 q=wClear.xyz,p=-v; float t=dot(p,q)/dot(q,q);
    if(t<.86){ t=max(t,0.); vec3 o=p-q*t; o.y*=.5; float r=.22+.5*t, k=smoothstep(r*.6,r,length(o));
      if(k<fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))) discard; }
  }
}`;
// For things that never move: their place is worked out once instead of every frame. `moving` lists what is left alone.
export const settle = (root, moving) => {
  if (moving?.has(root)) return;
  root.updateMatrix();
  root.matrixAutoUpdate = false;
  root.matrixWorldNeedsUpdate = true;
  for (const q of root.children) settle(q, moving);
};
export const seeThrough = (m) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + NEAR_GLSL).replace('#include <map_fragment>', '#include <map_fragment>\nnearClear(vViewPosition);');
  };
  m.customProgramCacheKey = () => 'near';
  return m;
};

// Site maps and light terms, also used by the foliage and ground shaders.
export const SITE_GLSL = `
uniform sampler2D wSite,wHgt; uniform vec4 wBox,wLamp;
vec2 wUv(vec2 p){return (p-wBox.xy)*wBox.zw;}
float wGround(vec2 p){return texture2D(wHgt,wUv(p)).r+wLamp.w;}
`;
const SHADOW_GLSL = `
uniform sampler2DShadow wNear,wFar,wActor; uniform vec3 wFarS,wFarO,wActS,wActO; uniform vec4 wTexel;
float wTap(sampler2DShadow m,vec3 c,float t){return .2*(texture(m,c)+texture(m,c+vec3(t,t*.4,0.))+texture(m,c+vec3(-t*.4,t,0.))+texture(m,c+vec3(-t,-t*.4,0.))+texture(m,c+vec3(t*.4,-t,0.)));}
float wSun(vec3 c){
  vec2 e=abs(c.xy-.5); float k=smoothstep(.42,.495,max(e.x,e.y)),s=1.;
  if(k<1.) s=wTap(wNear,c,wTexel.x*1.7);
  if(k>0.){vec3 f=c*wFarS+wFarO; f.z-=.0011; s=mix(s,all(lessThan(abs(f.xy-.5),vec2(.5)))?wTap(wFar,f,wTexel.y):1.,k);}
  vec3 a=c*wActS+wActO; if(all(lessThan(abs(a.xy-.5),vec2(.49)))) s=min(s,wTap(wActor,a,wTexel.z*1.2));
  return s;
}
`;
{
  const C = THREE.ShaderChunk;
  const i = C.shadowmap_pars_fragment.lastIndexOf('#endif');
  C.shadowmap_pars_fragment =
    C.shadowmap_pars_fragment.slice(0, i) + '#if NUM_DIR_LIGHT_SHADOWS > 0\n' + SHADOW_GLSL + '#endif\n' + C.shadowmap_pars_fragment.slice(i);
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    /getShadow\( directionalShadowMap\[ i \][^?]*?vDirectionalShadowCoord\[ i \] \)/,
    'wSun( vDirectionalShadowCoord[ i ].xyz + vec3( 0., 0., directionalLightShadow.shadowBias ) )',
  );
  if (!C.lights_fragment_begin.includes('wSun(')) console.warn('Sun shadow patch did not apply');
  C.lights_pars_begin += '\n#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )\n' + SITE_GLSL + 'uniform vec3 wSkyE,wGndE; uniform vec4 wFloodA,wFloodB,wFloodC; uniform vec4 wHoleP[3],wHoleN[3];\n#endif\n';
  // Soft shade where walls meet the ground and under trees, plus light from the lamp posts.
  C.aomap_fragment += `
#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
{
  mat3 wV=mat3(viewMatrix); vec3 wP=cameraPosition-vViewPosition*wV, wN=normal*wV;
  if(wHoleP[0].w>0.) for(int i=0;i<3;i++){
    vec3 q=wP-wHoleP[i].xyz; vec4 n=wHoleN[i];
    if(abs(dot(q.xz,n.xy))<wHoleP[i].w&&abs(q.y)<n.z&&abs(dot(q.xz,vec2(n.y,-n.x)))<n.w) discard; }
  vec2 wQ=wUv(wP.xz+wN.xz*.8); vec4 wS=texture2D(wSite,wQ);
  float wH=max(wP.y-texture2D(wHgt,wQ).r-wLamp.w,0.);
  #ifdef LAMBERT
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*.3183*mix(wGndE,wSkyE,wN.y*.5+.5);
  #endif
  float wO=mix(1.,wS.g,exp(-wH*1.1))*(1.-wS.b*.5*exp(-wH*.12));
  reflectedLight.indirectDiffuse*=wO; reflectedLight.indirectSpecular*=wO;
  float wL=wS.r*wS.r*exp(-max(wH-2.8,0.)*.55)*(.55+.45*abs(wN.y));
  reflectedLight.directDiffuse+=diffuseColor.rgb*wLamp.rgb*wL;
  if(wFloodC.a>0.){
    vec2 wB=wFloodA.zw-wFloodA.xy,wD=wP.xz-wFloodA.xy,wE=max(wFloodB.xy-wP.xz,wP.xz-wFloodB.zw);
    float wF=min(length(wD-wB*clamp(dot(wD,wB)/dot(wB,wB),0.,1.))-42.,max(wE.x,wE.y));
    reflectedLight.directDiffuse+=diffuseColor.rgb*wFloodC.rgb*smoothstep(15.,-2.,wF)*(.5+.5*abs(wN.y));
  }
}
#endif
`;
  for (const k of ['lambert', 'phong', 'standard', 'physical']) Object.assign(THREE.ShaderLib[k].uniforms, G);
}

export const scenery = (o) => {
  o.traverse((q) => q.layers.set(1));
  return o;
};

const depthMap = (n) => {
  const t = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
  t.format = THREE.DepthFormat;
  t.compareFunction = THREE.LessEqualCompare;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  shared(t);
  return new THREE.WebGLRenderTarget(n, n, { depthTexture: t, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
};

// Owns the sun and its shadow maps. `casters(x,z,r)` is told which stand-in trees to draw.
export function sunlight(renderer, scene, box, coarse, casters) {
  const size = coarse ? [1536, 2048, 512] : [3072, 4096, 1024],
    R = [60, 0, 20],
    lights = [0, 1, 2].map((i) => {
      const l = new THREE.DirectionalLight(0xffffff, 3);
      l.castShadow = true;
      l.shadow.mapSize.set(size[i], size[i]);
      l.shadow.map = depthMap(size[i]);
      return l;
    }),
    [sun, farL, actL] = lights,
    eye = new THREE.Camera();
  G.wNear.value = sun.shadow.map.depthTexture;
  G.wFar.value = farL.shadow.map.depthTexture;
  G.wActor.value = actL.shadow.map.depthTexture;
  G.wTexel.value.set(...size.map((s) => 1 / s), 0);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const dir = new THREE.Vector3(0, 1, 0),
    ax = new THREE.Vector3(),
    ay = new THREE.Vector3(),
    p = new THREE.Vector3(),
    m = new THREE.Matrix4();
  const aim = (l, x, y, z, r, depth) => {
    // move in whole texels so shadow edges do not crawl
    const t = (2 * r) / l.shadow.mapSize.x,
      snap = (a) => p.addScaledVector(a, Math.round(p.dot(a) / t) * t - p.dot(a));
    p.set(x, y, z);
    snap(ax);
    snap(ay);
    l.target.position.copy(p);
    l.position.copy(p).addScaledVector(dir, depth);
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
    Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: depth * 2 });
    l.shadow.camera.updateProjectionMatrix();
  };
  // Coordinates in one map are a scaled and shifted copy of those in another.
  const relate = (l, S, O) => {
    m.copy(sun.shadow.matrix).invert().premultiply(l.shadow.matrix);
    const e = m.elements;
    S.set(e[0], e[5], e[10]);
    O.set(e[12], e[13], e[14]);
  };
  const draw = renderer.shadowMap.render,
    pass = (l, mask) => {
      eye.layers.mask = mask;
      l.shadow.needsUpdate = true;
      draw.call(renderer.shadowMap, [l], scene, eye);
    };
  let near = true,
    far = true,
    nx = 1e9,
    nz = 1e9,
    want = [0, 0, 0],
    actor = [0, 0, 0];
  const mid = [box[0] + box[2] / 2, 320, box[1] + box[3] / 2];
  R[1] = Math.hypot(box[2], box[3]) / 2;
  renderer.shadowMap.render = (L) => {
    if (!L.includes(sun)) return;
    const fresh = near || far,
      all = far; // instance buffers can be sent once per frame, so the near map reuses the full set
    if (far) {
      casters(mid[0], mid[2], 1e4);
      aim(farL, ...mid, R[1], 900);
      pass(farL, 6);
      G.uFarM.value.copy(farL.shadow.matrix);
      far = false;
      near = true;
    }
    if (near) {
      if (!all) casters(want[0], want[2], R[0] + 40);
      aim(sun, ...want, R[0], 190);
      pass(sun, 6);
      near = false;
    }
    if (fresh) relate(farL, G.wFarS.value, G.wFarO.value);
    aim(actL, ...actor, R[2], 60);
    pass(actL, 1);
    relate(actL, G.wActS.value, G.wActO.value);
  };
  return {
    sun,
    // New sun direction or scenery everywhere.
    reset(d) {
      if (d) {
        dir.copy(d).normalize();
        ax.set(0, 1, 0).cross(dir).normalize();
        ay.crossVectors(dir, ax).normalize();
      }
      far = near = true;
    },
    // Scenery nearby changed.
    touch() {
      near = true;
    },
    follow(x, y, z, yaw, px, py, pz) {
      const wx = x - Math.sin(yaw) * 24,
        wz = z - Math.cos(yaw) * 24;
      if (Math.hypot(wx - nx, wz - nz) > 12) {
        nx = wx;
        nz = wz;
        want = [wx, y, wz];
        near = true;
      }
      actor = [px, py, pz];
    },
  };
}
