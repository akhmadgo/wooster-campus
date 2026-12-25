// Terrain, ground painting, sky, trees and outdoor objects.
import * as THREE from 'three';
import { Buf, col, inPoly, edgeDist } from './geo.js';
import * as T from './textures.js';
import { B } from './plans.js';

export function terrain(t, blds) {
  const raw = Uint8Array.from(atob(t.b), (c) => c.charCodeAt(0)),
    u = new Uint16Array(raw.buffer),
    h = Float32Array.from(u, (v) => v / 100 + 290),
    { x0, z0, s, nx, nz } = t;
  const sample = (x, z) => {
    const a = Math.max(0, Math.min(nx - 1.001, (x - x0) / s)),
      b = Math.max(0, Math.min(nz - 1.001, (z - z0) / s)),
      i = a | 0,
      j = b | 0,
      f = a - i,
      g = b - j,
      o = j * nx + i;
    return f + g < 1
      ? h[o] + (h[o + 1] - h[o]) * f + (h[o + nx] - h[o]) * g
      : h[o + nx + 1] + (h[o + nx] - h[o + nx + 1]) * (1 - f) + (h[o + 1] - h[o + nx + 1]) * (1 - g);
  };
  const each = (ax, az, bx, bz, f) => {
    for (let j = Math.max(0, Math.floor((az - z0) / s)); j <= Math.min(nz - 1, Math.ceil((bz - z0) / s)); j++)
      for (let i = Math.max(0, Math.floor((ax - x0) / s)); i <= Math.min(nx - 1, Math.ceil((bx - x0) / s)); i++)
        f(x0 + i * s, z0 + j * s, j * nx + i);
  };
  // Keep the hillside out of the ground floors and away from the doors.
  const carve = () => {
    for (const b of blds) {
      if (!b.enter) continue;
      for (const P of b.data.parts) {
        if (P.open) continue;
        const X = P.p.map((p) => p[0]),
          Z = P.p.map((p) => p[1]);
        each(Math.min(...X) - 3, Math.min(...Z) - 3, Math.max(...X) + 3, Math.max(...Z) + 3, (x, z, o) => {
          if (inPoly(x, z, P.p)) h[o] = Math.min(h[o], b.f0 - 0.6);
          else if (edgeDist(x, z, P.p) < 2.3) h[o] = Math.min(h[o], b.f0 - 0.1);
        });
      }
      for (const d of b.doors) {
        const S = d.seg,
          x = S.a[0] + S.d[0] * d.u + S.n[0] * 2.6,
          z = S.a[1] + S.d[1] * d.u + S.n[1] * 2.6;
        each(x - 4, z - 4, x + 4, z + 4, (a, c, o) => {
          if (Math.hypot(a - x, c - z) < 4) h[o] = Math.min(h[o], b.f0 - 0.06);
        });
      }
    }
  };
  const mesh = (mat) => {
    const g = new THREE.BufferGeometry(),
      m = (nx + 2) * (nz + 2),
      p = new Float32Array(m * 3),
      I = new Uint32Array((nx + 1) * (nz + 1) * 6);
    let k = 0,
      q = 0;
    for (let j = -1; j <= nz; j++)
      for (let i = -1; i <= nx; i++) {
        const ci = Math.max(0, Math.min(nx - 1, i)),
          cj = Math.max(0, Math.min(nz - 1, j));
        p[k++] = x0 + ci * s + (i < 0 ? -1500 : i >= nx ? 1500 : 0);
        p[k++] = h[cj * nx + ci];
        p[k++] = z0 + cj * s + (j < 0 ? -1500 : j >= nz ? 1500 : 0);
      }
    const w = nx + 2;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const a = j * w + i;
        I[q++] = a;
        I[q++] = a + w;
        I[q++] = a + 1;
        I[q++] = a + 1;
        I[q++] = a + w;
        I[q++] = a + w + 1;
      }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.computeVertexNormals();
    const M = new THREE.Mesh(g, mat);
    M.receiveShadow = true;
    return M;
  };
  return { sample, carve, mesh, x0, z0, w: (nx - 1) * s, d: (nz - 1) * s };
}

const isBrick = (w) => {
  if (!/footway|path|residential/.test(w.h) || w.s === 'asphalt') return false;
  if (w.s === 'paving_stones') return true;
  if (/sidewalk|crossing/.test(w.c)) return false;
  const n = w.p.length,
    x = w.p.reduce((s, p) => s + p[0], 0) / n,
    z = w.p.reduce((s, p) => s + p[1], 0) / n;
  return (x > -226 && x < -160 && z > -2 && z < 240) || (x > -290 && x < -70 && z > -84 && z < 0);
};
export function paint(D, ground, k) {
  // colour-coded ground cover: red concrete, green brick, blue asphalt, yellow clay
  const c = document.createElement('canvas');
  c.width = ground.w * k;
  c.height = ground.d * k;
  const x = c.getContext('2d', { willReadFrequently: k < 3 });
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.scale(k, k);
  x.translate(-ground.x0, -ground.z0);
  x.lineCap = 'butt';
  x.lineJoin = 'round';
  const line = (w, q, st) => {
      x.strokeStyle = st;
      x.lineWidth = q;
      x.beginPath();
      w.p.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      x.stroke();
    },
    poly = (p, st) => {
      x.fillStyle = st;
      x.beginPath();
      p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
      x.fill();
    };
  const road = (w) => !/footway|path|cycleway|steps/.test(w.h) && !isBrick(w);
  for (const w of D.ways) if (road(w) && w.h !== 'service') line(w, w.w + 0.5, '#f00');
  x.lineCap = 'round';
  for (const a of D.areas) if (a.k === 'parking') poly(a.p, '#00f');
  for (const w of D.ways) if (road(w)) line(w, w.w, '#00f');
  for (const w of D.ways) if (!road(w) && !isBrick(w)) line(w, w.w, /crossing/.test(w.c) ? '#f00' : '#f00');
  for (const w of D.ways)
    if (isBrick(w)) {
      line(w, w.w + 0.9, '#f00');
    }
  for (const w of D.ways) if (isBrick(w)) line(w, w.w + 0.4, '#0f0');
  line(
    {
      p: [
        [-195.4, 16],
        [-195.4, 122],
      ],
    },
    4.4,
    '#f00',
  );
  line(
    {
      p: [
        [-195.4, 16],
        [-195.4, 122],
      ],
    },
    3.8,
    '#0f0',
  );
  for (const [X, Z, r] of [
    [273, -145, 21],
    [-200.6, -381.5, 17],
  ]) {
    x.fillStyle = '#ff0';
    x.beginPath();
    x.arc(X, Z, r, 0, 7);
    x.fill();
  }
  x.save();
  x.translate(273, -145);
  x.rotate(0.785);
  x.fillStyle = '#000';
  x.fillRect(-10, -10, 20, 20);
  x.restore();
  return c;
}

export function groundMaterial(mask, ground, U) {
  const tx = new THREE.CanvasTexture(mask);
  tx.anisotropy = 8;
  tx.generateMipmaps = true;
  tx.flipY = false;
  const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.35 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, {
      tMask: { value: tx },
      tGrass: { value: T.grass() },
      tBrick: { value: T.paver() },
      tCon: { value: T.concrete() },
      tAsp: { value: T.asphalt() },
      uBox: { value: new THREE.Vector4(ground.x0, ground.z0, ground.w, ground.d) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vW; uniform sampler2D tMask,tGrass,tBrick,tCon,tAsp; uniform vec4 uBox; uniform float uSnow,uFall;
float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        `
vec2 p=vW.xz, uv=(p-uBox.xy)/uBox.zw; vec3 k=texture2D(tMask,uv).rgb; float e=max(fwidth(p.x)+fwidth(p.y),.02)*2.; float lo=.5-min(.45,e), hi=.5+min(.45,e);
float cl=smoothstep(.7,.9,min(k.r,k.g)), co=smoothstep(lo,hi,k.r)*(1.-cl), br=smoothstep(lo,hi,k.g)*(1.-cl), as=smoothstep(lo,hi,k.b);
float n1=vn(p*.05), n2=vn(p*.6), n3=vn(p*.013);
vec3 g1=texture2D(tGrass,p/3.1).rgb, g2=texture2D(tGrass,p.yx/17.3+.37).rgb; vec3 c=mix(g1,g2,.45)*mix(vec3(.86,.92,.82),vec3(1.14,1.08,1.),n1)*mix(.92,1.08,n3);
c=mix(c,c*vec3(1.18,1.02,.78),uFall*.5); float lf=smoothstep(.62,.78,vn(p*7.3)*.6+vn(p*2.1)*.35+n1*.12)*uFall; c=mix(c,mix(vec3(.5,.2,.05),vec3(.62,.38,.08),h2(floor(p*9.))),lf*.75);
c=mix(c,texture2D(tAsp,p/4.).rgb*mix(.82,1.05,n1),as); c=mix(c,texture2D(tCon,p/1.8).rgb*mix(.86,1.04,n2),co); c=mix(c,texture2D(tBrick,p/2.).rgb*mix(.84,1.08,n2),br); c=mix(c,vec3(.52,.27,.15)*mix(.85,1.1,n2),cl);
float hard=max(max(as,co),max(br,cl)); float sn=uSnow*mix(1.,smoothstep(.5,.75,n2*.6+n1*.5)*.75,hard); c=mix(c,vec3(.9,.93,.97)*mix(.93,1.03,n2),sn);
diffuseColor.rgb=c;`,
      );
  };
  return m;
}

export function sky(U) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 uSun,uTop,uHor,uGlow;uniform float uT,uCloud,uStar;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,uSun),0.);vec3 c=mix(uHor,uTop,pow(y,.48));c+=uGlow*(pow(s,8.)*.35+pow(s,60.)*.5)+vec3(1.,.95,.85)*smoothstep(.9996,.9999,s)*6.*(1.-uStar);
if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.5+uT*.004;float q=fb(p),r=fb(p+uSun.xz*.12);float a=smoothstep(.62-uCloud*.25,.95-uCloud*.2,q)*smoothstep(.01,.16,v.y);vec3 k=mix(vec3(1.),uHor*.75,clamp((r-q)*2.+.45,0.,1.))*mix(1.,.12,uStar);c=mix(c,k+uGlow*.25*s,a*.9);
c+=vec3(step(.9985,h(floor(v.xz/(v.y+.3)*260.))))*uStar*(1.-a)*.8;}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}

export function trees(list, ground, U) {
  const R = T.rng(77),
    group = new THREE.Group(),
    leaf = T.leaves(),
    twig = T.twigs(),
    needle = T.needles(),
    bark = T.bark();
  const crown = (n, size) => {
    const b = new Buf();
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996 + R() * 0.5,
        q = Math.sqrt(1 - y * y),
        rr = 0.62 + 0.32 * Math.sqrt(R()),
        N = [q * Math.cos(a), y, q * Math.sin(a)],
        c = N.map((v) => v * rr);
      const e = new THREE.Euler(R() * 6.3, R() * 6.3, R() * 6.3),
        X = new THREE.Vector3(size, 0, 0).applyEuler(e),
        Y = new THREE.Vector3(0, size, 0).applyEuler(e);
      const P = (s, t) => [c[0] + X.x * s + Y.x * t, c[1] + X.y * s + Y.y * t, c[2] + X.z * s + Y.z * t],
        sh = 0.62 + 0.38 * (y * 0.5 + 0.5) * (0.75 + 0.25 * R());
      b.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [N[0] * 0.8, N[1] * 0.8 + 0.35, N[2] * 0.8], null, [sh, sh, sh]);
    }
    return b.geometry();
  };
  const trunk = (() => {
    const b = new Buf(),
      W = [1, 1, 1];
    b.prism(0, 0, 0.5, -0.06, 0.04, 8, W, { r1: 0.34, open: 1 });
    b.prism(0, 0, 0.34, 0.04, 0.38, 8, W, { r1: 0.25, open: 1 });
    b.prism(0, 0, 0.25, 0.38, 0.8, 7, W, { r1: 0.07, open: 1 });
    return b.geometry();
  })();
  const limbs = (() => {
    const b = new Buf();
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        y = 0.28 + i * 0.055,
        r = 0.75 - i * 0.05;
      b.beam([0, y, 0], [Math.cos(a) * r, y + 0.24, Math.sin(a) * r], 0.055, [1, 1, 1]);
    }
    return b.geometry();
  })();
  const bare = (() => {
    const b = new Buf();
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        y = -0.9 + i * 0.085,
        c = [Math.cos(a) * 0.22, y, Math.sin(a) * 0.22],
        X = [Math.cos(a), Math.sin(a)],
        h = 1.05,
        l = 0.95;
      for (const [px, pz] of [X, [-X[1], X[0]]])
        b.quad(
          [c[0] - px * 0.5, y, c[2] - pz * 0.5],
          [c[0] + px * 0.5, y, c[2] + pz * 0.5],
          [c[0] + px * 0.5 + X[0] * 0.55, y + h * 0.8, c[2] + pz * 0.5 + X[1] * 0.55],
          [c[0] - px * 0.5 + X[0] * 0.55, y + h * 0.8, c[2] - pz * 0.5 + X[1] * 0.55],
          [0, 1, 0],
          null,
          [1, 1, 1],
        );
    }
    return b.geometry();
  })();
  const fir = (() => {
    const b = new Buf();
    for (let t = 0; t < 17; t++) {
      const y = t / 17,
        r = (1 - y) * 1.02 + 0.06,
        n = 11;
      for (let i = 0; i < n; i++) {
        const a = ((i + t * 0.5) / n) * 6.283,
          c = Math.cos(a),
          s = Math.sin(a),
          w = r * 0.36;
        b.quad(
          [-s * w, y + 0.1, c * w],
          [c * r - s * w, y - 0.05, s * r + c * w],
          [c * r + s * w, y - 0.05, s * r - c * w],
          [s * w, y + 0.1, -c * w],
          [c * 0.5, 0.8, s * 0.5],
          [0, 1, 0, 0, 1, 0, 1, 1],
          [0.5 + y * 0.5, 0.5 + y * 0.5, 0.5 + y * 0.5],
        );
      }
    }
    return b.geometry();
  })();
  const mk = (map, o = {}) => {
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, ...o });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = U.uT;
      s.uniforms.uAmb = U.uAmb;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uT;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed+=vec3(sin(uT*1.1+ph+position.y*2.),0.,cos(uT*.9+ph))*.018*(1.+position.y)+sin(uT*2.7+position.x*9.+position.z*7.)*.006;\n#endif',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <common>', '#include <common>\nuniform float uAmb;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uAmb;');
    };
    return m;
  };
  const mats = {
    leaf: mk(leaf),
    far: mk(leaf),
    fir: mk(needle),
    bare: mk(twig, { alphaTest: 0.25 }),
    bark: new THREE.MeshLambertMaterial({ map: bark, vertexColors: true }),
  };
  const N = list.length,
    G = { near: crown(190, 0.235), far: crown(40, 0.42) },
    im = (g, m, sh) => {
      const q = new THREE.InstancedMesh(g, m, N);
      q.count = 0;
      q.frustumCulled = false;
      q.castShadow = sh;
      q.receiveShadow = false;
      if (sh && m.map && m !== mats.bark)
        q.customDepthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: m.map,
          alphaTest: 0.42,
          side: THREE.DoubleSide,
        });
      group.add(q);
      return q;
    };
  const I = {
    near: im(G.near, mats.leaf, true),
    far: im(G.far, mats.far, false),
    fir: im(fir, mats.fir, true),
    bare: im(bare, mats.bare, true),
    trunk: im(trunk, mats.bark, true),
    limb: im(limbs, mats.bark, true),
  };
  const data = list.map(([x, z, h, r], i) => {
    const q = R(),
      con = h > 9 && r < h * 0.3 && q < 0.35;
    return { x, z, h, r, y: ground.sample(x, z), rot: q * 6.28, con, hue: R(), v: 0.85 + R() * 0.3 };
  });
  const m4 = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(),
    qt = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    K = new THREE.Color();
  let season = 'summer';
  const FALL = ['#d98a1f', '#c9561c', '#e2b02c', '#a83a20', '#b9862f', '#8f8a35'];
  const update = (px, pz) => {
    for (const k in I) I[k].count = 0;
    const put = (k, t, y, sx, sy, c) => {
      const a = I[k],
        n = a.count++;
      m4.compose(p.set(t.x, y, t.z), qt.setFromAxisAngle(up, t.rot), s.set(sx, sy, sx));
      a.setMatrixAt(n, m4);
      if (c) a.setColorAt(n, c);
    };
    for (const t of data) {
      const d = Math.hypot(t.x - px, t.z - pz);
      if (d > 620) continue;
      const winter = season === 'winter';
      put('trunk', t, t.y, 0.22 + t.h * 0.021, t.h * (t.con ? 1.15 : 0.92), K.set(winter ? '#a39c92' : '#b8ab9a').multiplyScalar(2.1));
      if (t.con) {
        put('fir', t, t.y + t.h * 0.1, t.r * 1.15, t.h * 0.92, K.set(winter ? '#7f978c' : '#3f6448').multiplyScalar(t.v * 1.35));
        continue;
      }
      const low = t.h * (t.h > 14 ? 0.3 : 0.22),
        ch = (t.h - low) / 2;
      if (d < 130) put('limb', t, t.y, t.r * 0.8, t.h * 0.95, K.set('#a89d8d').multiplyScalar(1.7));
      if (winter) {
        if (d < 330) put('bare', t, t.y + low + ch * 0.92, t.r * 1.05, ch, K.set('#8a8078'));
        continue;
      }
      if (season === 'fall') K.set(FALL[(t.hue * 6) | 0]).multiplyScalar(t.v * 1.02);
      else K.setHSL(0.235 + t.hue * 0.055, 0.42 + t.hue * 0.1, 0.3 * t.v + 0.06);
      put(d < 75 ? 'near' : 'far', t, t.y + low + ch, t.r * 1.12, ch * 1.12, K);
    }
    for (const k in I) {
      I[k].instanceMatrix.needsUpdate = true;
      if (I[k].instanceColor) I[k].instanceColor.needsUpdate = true;
    }
  };
  return {
    group,
    update,
    data,
    season(v) {
      season = v;
    },
  };
}

export function grassBlades(U, isGrass, ground) {
  const n = 9000,
    b = new Buf(),
    W = [1, 1, 1];
  for (const a of [0, 1.05, 2.1]) {
    const c = Math.cos(a) * 0.16,
      s = Math.sin(a) * 0.16;
    b.quad([-c, 0, -s], [c, 0, s], [c, 0.2, s], [-c, 0.2, -s], [0, 1, 0], null, W);
  }
  const m = new THREE.MeshLambertMaterial({ map: T.blade(), alphaTest: 0.4, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const I = new THREE.InstancedMesh(b.geometry(), m, n);
  I.frustumCulled = false;
  I.receiveShadow = true;
  const M = new THREE.Matrix4(),
    K = new THREE.Color();
  let lx = 1e9,
    lz = 0,
    fall = 0;
  I.userData = {
    fall(v) {
      fall = v;
      lx = 1e9;
    },
    update(x, z) {
      if (Math.hypot(x - lx, z - lz) < 2.5) return;
      lx = x;
      lz = z;
      let k = 0;
      const st = 0.32,
        r = 15;
      const i0 = Math.round(x / st),
        j0 = Math.round(z / st),
        w = (r / st) | 0;
      for (let j = -w; j <= w && k < n; j++)
        for (let i = -w; i <= w && k < n; i++) {
          const a = i0 + i,
            c = j0 + j,
            h = Math.abs(Math.sin(a * 127.1 + c * 311.7) * 43758.5) % 1,
            h2 = Math.abs(Math.sin(a * 269.5 + c * 183.3) * 28001.8) % 1,
            X = (a + h) * st,
            Z = (c + h2) * st,
            d = Math.hypot(X - x, Z - z);
          if (d > r || !isGrass(X, Z)) continue;
          const q = (0.5 + h * 0.55) * Math.min(1, (r - d) / 4);
          M.makeRotationY(h2 * 6.3).scale({ x: 1, y: q, z: 1 });
          M.setPosition(X, ground.sample(X, Z) - 0.02, Z);
          I.setMatrixAt(k, M);
          K.setHSL((fall ? 0.22 : 0.262) + h * 0.025, 0.4, 0.245 + h2 * 0.08);
          I.setColorAt(k++, K);
        }
      I.count = k;
      I.instanceMatrix.needsUpdate = true;
      if (I.instanceColor) I.instanceColor.needsUpdate = true;
    },
  };
  return I;
}

export function props(D, ground, blds, isGrass) {
  const G = new THREE.Group(),
    std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true, ...o }),
    add = (b, m, sh = true) => {
      const q = new THREE.Mesh(b.geometry(), m);
      q.castShadow = sh;
      q.receiveShadow = true;
      G.add(q);
      return q;
    };
  const lamps = [],
    bk = col('#1d1f21'),
    post = new Buf(),
    globe = new Buf(),
    misc = new Buf(),
    stoneB = new Buf(),
    solids = [];
  const clear = (x, z) =>
    isGrass(x, z) &&
    !blds.some((b) => b.data.parts.some((p) => inPoly(x, z, p.p) || edgeDist(x, z, p.p) < 1.4)) &&
    !lamps.some((l) => Math.hypot(l[0] - x, l[2] - z) < 17);
  for (const w of D.ways) {
    if (!/footway|path/.test(w.h) || /crossing/.test(w.c)) continue;
    let acc = 9,
      side = 1;
    for (let i = 1; i < w.p.length; i++) {
      const [ax, az] = w.p[i - 1],
        [bx, bz] = w.p[i],
        L = Math.hypot(bx - ax, bz - az),
        dx = (bx - ax) / L,
        dz = (bz - az) / L;
      for (let t = 0; t < L; t += 1) {
        if (++acc < 22) continue;
        for (const s of [side, -side]) {
          const x = ax + dx * t - dz * s * (w.w / 2 + 1.1),
            z = az + dz * t + dx * s * (w.w / 2 + 1.1);
          if (x > -345 && x < 215 && z > -400 && z < 262 && clear(x, z)) {
            lamps.push([x, ground.sample(x, z), z]);
            acc = 0;
            side = -side;
            break;
          }
        }
      }
    }
  }
  post.prism(0, 0, 0.17, 0, 0.5, 10, bk, { r1: 0.11 });
  post.prism(0, 0, 0.07, 0.5, 3.1, 8, bk, { r1: 0.05 });
  post.prism(0, 0, 0.13, 3.1, 3.25, 8, bk);
  post.prism(0, 0, 0.12, 3.86, 4.02, 8, bk, { r1: 0.02 });
  globe.prism(0, 0, 0.13, 3.25, 3.6, 10, [1, 1, 1], { r1: 0.22, open: 1 });
  globe.prism(0, 0, 0.22, 3.6, 3.88, 10, [1, 1, 1], { r1: 0.11 });
  const inst = (b, m, sh) => {
    const q = new THREE.InstancedMesh(b.geometry(), m, lamps.length),
      M = new THREE.Matrix4();
    lamps.forEach((l, i) => q.setMatrixAt(i, M.setPosition(...l)));
    q.castShadow = sh;
    q.frustumCulled = false;
    G.add(q);
    return q;
  };
  inst(post, std({ roughness: 0.5, metalness: 0.4 }), true);
  const glow = std({ color: '#fff7e4', emissive: '#ffd694', emissiveIntensity: 0.15 });
  inst(globe, glow, false);
  for (const l of lamps) solids.push([l[0], l[2], 0.15]);
  // benches beside the brick walks
  let k = 0;
  for (const w of D.ways)
    if (isBrick(w))
      for (let i = 1; i < w.p.length; i++) {
        const [ax, az] = w.p[i - 1],
          [bx, bz] = w.p[i],
          L = Math.hypot(bx - ax, bz - az);
        if (L < 14 || ++k % 2) continue;
        const d = [(bx - ax) / L, (bz - az) / L],
          s = k % 4 ? 1 : -1,
          t = L * 0.42,
          n = [-d[1] * s, d[0] * s],
          x = ax + d[0] * t + n[0] * (w.w / 2 + 0.9),
          z = az + d[1] * t + n[1] * (w.w / 2 + 0.9);
        if (!isGrass(x, z)) continue;
        const y = ground.sample(x, z),
          W = col('#7b5836');
        for (let q = 0; q < 4; q++) misc.box(x + n[0] * (q * 0.13 - 0.2), z + n[1] * (q * 0.13 - 0.2), d, 0.85, 0.055, y + 0.43, y + 0.47, W);
        for (let q = 0; q < 3; q++) misc.box(x + n[0] * 0.3, z + n[1] * 0.3, d, 0.85, 0.02, y + 0.55 + q * 0.14, y + 0.65 + q * 0.14, W);
        for (const e of [-0.6, 0, 0.6]) solids.push([x + d[0] * e, z + d[1] * e, 0.3]);
        for (const e of [-0.7, 0.7]) misc.box(x + d[0] * e + n[0] * 0.05, z + d[1] * e + n[1] * 0.05, n, 0.3, 0.03, y - 0.1, y + 0.44, bk);
      }
  // College sign at the foot of the walk
  {
    const x = -211,
      z = 236,
      y = ground.sample(x, z),
      S = col('#c9bea8');
    stoneB.box(x, z, [1, 0], 3.2, 0.3, y - 0.5, y + 1.25, S, 1.5);
    stoneB.box(x, z, [1, 0], 3.35, 0.4, y + 1.25, y + 1.4, col('#e4dcc9'), 1.5);
    for (const s of [-1, 1]) stoneB.box(x + s * 3.5, z, [1, 0], 0.45, 0.45, y - 0.5, y + 1.7, S, 1.5);
    const t = T.label('THE COLLEGE OF WOOSTER', { bg: '#d9c9a4', color: '#26221c' }),
      q = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    q.position.set(x, y + 0.78, z + 0.31);
    G.add(q);
    solids.push([x - 2, z, 0.8], [x, z, 0.8], [x + 2, z, 0.8]);
  }
  // Red steel sculpture between Scovel and Severance
  {
    const x = -207,
      z = 146,
      y = ground.sample(x, z),
      r1 = col('#7d2733'),
      r2 = col('#2b2a2d');
    stoneB.box(x, z, [1, 0], 2.1, 1.5, y - 0.4, y + 0.45, col('#8f8c84'), 1.5);
    misc.box(x, z, [0.96, 0.28], 0.85, 0.75, y + 0.45, y + 1.6, r1);
    misc.beam([x - 0.7, y + 1.7, z - 0.3], [x + 0.8, y + 2.7, z + 0.2], 1.05, r2);
    misc.beam([x + 0.7, y + 2.5, z], [x - 0.7, y + 3.6, z + 0.3], 1.1, r1);
    misc.beam([x - 0.3, y + 3.3, z], [x + 0.5, y + 4.3, z - 0.2], 0.7, r1);
    solids.push([x, z, 1.8]);
  }
  // Flags on Kauke, crest on the tower
  const kb = blds.find((b) => b.key === 'kauke'),
    flags = [];
  {
    const top = kb.data.g + 23;
    for (const [x, k2] of [
      [-201, 0],
      [-189.8, 1],
    ]) {
      misc.prism(x, 15.6, 0.06, top, top + 7.4, 6, col('#dcdcd8'));
      const t = T.field(3, 1.8, 64, (c, w, h) => {
        if (!k2) {
          for (let i = 0; i < 13; i++) {
            c.fillStyle = i % 2 ? '#f3f1ec' : '#b3263a';
            c.fillRect(0, (i * h) / 13, w, h / 13 + 0.01);
          }
          c.fillStyle = '#26325c';
          c.fillRect(0, 0, w * 0.42, (h * 7) / 13);
          c.fillStyle = '#fff';
          for (let i = 0; i < 30; i++) c.fillRect(0.08 + (i % 6) * 0.2, 0.08 + ((i / 6) | 0) * 0.18, 0.06, 0.06);
        } else {
          c.fillStyle = '#16161a';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#f2b51d';
          c.font = '700 1.5px Georgia';
          c.textAlign = 'center';
          c.fillText('W', w / 2, h * 0.8);
        }
      });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 14, 1), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
      f.position.set(x + 1.36, top + 6.4, 15.6);
      G.add(f);
      flags.push(f);
    }
    const y = kb.data.g + 20.1;
    misc.box(-195.4, 16.55, [1, 0], 1.15, 0.22, y, y + 2.6, col('#dcd3bb'));
    misc.box(-195.4, 16.8, [1, 0], 0.6, 0.06, y + 0.6, y + 1.9, col('#c9bd9f'));
    misc.prism(-195.4, 16.62, 0.8, y + 2.6, y + 2.62, 4, col('#dcd3bb'));
  }
  // Parked cars
  {
    const cb = new Buf(),
      gl = new Buf(),
      W = [1, 1, 1],
      blk = col('#17181a');
    cb.box(0, 0, [1, 0], 2.2, 0.86, 0.32, 0.78, W);
    cb.box(-0.1, 0, [1, 0], 2.05, 0.84, 0.78, 0.92, W);
    gl.box(-0.25, 0, [1, 0], 1.2, 0.74, 0.92, 1.36, col('#20272c'));
    cb.box(-0.25, 0, [1, 0], 1.0, 0.7, 1.36, 1.44, W);
    for (const a of [-1.35, 1.35])
      for (const s of [-0.8, 0.8]) {
        gl.box(a, s, [1, 0], 0.32, 0.1, 0.02, 0.64, blk);
      }
    gl.box(2.15, 0, [1, 0], 0.08, 0.7, 0.55, 0.72, col('#e9e6da'));
    gl.box(-2.15, 0, [1, 0], 0.08, 0.7, 0.6, 0.74, col('#9b1f1f'));
    const P = [],
      R = T.rng(5);
    for (const a of D.areas)
      if (a.k === 'parking')
        for (let i = 1; i < a.p.length; i++) {
          const [ax, az] = a.p[i - 1],
            [bx, bz] = a.p[i],
            L = Math.hypot(bx - ax, bz - az),
            d = [(bx - ax) / L, (bz - az) / L];
          for (let t = 2; t < L - 1.5; t += 2.8)
            for (const s of [1, -1]) {
              const n = [-d[1] * s, d[0] * s],
                x = ax + d[0] * t + n[0] * 2.9,
                z = az + d[1] * t + n[1] * 2.9;
              if (inPoly(x, z, a.p) && edgeDist(x, z, a.p) > 1.8 && R() < 0.62 && !P.some((q) => Math.hypot(q.x - x, q.z - z) < 2.7))
                P.push({ x, z, a: Math.atan2(-n[1], n[0]) + (R() < 0.5 ? Math.PI : 0) });
            }
        }
    const pal = ['#b9bcbf', '#e8e8e6', '#2a2c30', '#7a1f24', '#27405f', '#5b6268', '#8a8f76', '#c8c3b6'],
      M = new THREE.Matrix4(),
      I = [
        [cb, std({ roughness: 0.3, metalness: 0.35 })],
        [gl, std({ roughness: 0.3 })],
      ].map(([b, m]) => {
        const q = new THREE.InstancedMesh(b.geometry(), m, P.length);
        q.castShadow = q.receiveShadow = true;
        q.frustumCulled = false;
        G.add(q);
        return q;
      });
    P.forEach((c, i) => {
      M.makeRotationY(c.a);
      M.setPosition(c.x, ground.sample(c.x, c.z), c.z);
      I[0].setMatrixAt(i, M);
      I[1].setMatrixAt(i, M);
      I[0].setColorAt(i, new THREE.Color(pal[(R() * 8) | 0]));
      for (const t of [-1.35, 0, 1.35]) solids.push([c.x + Math.cos(c.a) * t, c.z - Math.sin(c.a) * t, 0.88]);
    });
  }
  add(misc, std());
  add(stoneB, std({ map: T.stone() }));
  // Sports fields as draped, painted sheets
  const drape = (cx, cz, a, w, d, tex) => {
    const nx = Math.ceil(w / 2),
      nz = Math.ceil(d / 2),
      g = new THREE.PlaneGeometry(w, d, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.rotateY(a);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground.sample(p.getX(i), p.getZ(i)) + 0.07);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    m.receiveShadow = true;
    G.add(m);
    return m;
  };
  const ff = D.areas.find((a) => /football/.test(a.k));
  if (ff) {
    let b = null,
      L = 0;
    for (let i = 1; i < ff.p.length; i++) {
      const l = Math.hypot(ff.p[i][0] - ff.p[i - 1][0], ff.p[i][1] - ff.p[i - 1][1]);
      if (l > L) {
        L = l;
        b = Math.atan2(-(ff.p[i][1] - ff.p[i - 1][1]), ff.p[i][0] - ff.p[i - 1][0]);
      }
    }
    const X = ff.p.map((p) => p[0]),
      Z = ff.p.map((p) => p[1]),
      cx = (Math.min(...X) + Math.max(...X)) / 2,
      cz = (Math.min(...Z) + Math.max(...Z)) / 2;
    drape(
      cx,
      cz,
      b,
      182,
      100,
      T.field(182, 100, 11, (c, w, h) => {
        c.translate(w / 2, h / 2);
        const ov = (r, l) => {
          c.beginPath();
          c.arc(l, 0, r, -Math.PI / 2, Math.PI / 2);
          c.arc(-l, 0, r, Math.PI / 2, -Math.PI / 2);
          c.closePath();
        };
        c.fillStyle = '#a34b3f';
        ov(46, 42);
        c.fill();
        c.strokeStyle = '#efe8df';
        c.lineWidth = 0.09;
        for (let i = 0; i <= 8; i++) {
          ov(45.6 - i * 1.1, 42);
          c.stroke();
        }
        c.fillStyle = '#3f6b35';
        ov(36.6, 42);
        c.fill();
        for (let i = 0; i < 24; i++) {
          c.fillStyle = i % 2 ? '#3a6a35' : '#437a3c';
          c.fillRect(-54.85 + i * 4.57, -24.4, 4.57, 48.8);
        }
        c.fillStyle = '#17171a';
        c.fillRect(-54.85, -24.4, 9.14, 48.8);
        c.fillRect(45.7, -24.4, 9.14, 48.8);
        c.strokeStyle = '#f4f4f0';
        c.lineWidth = 0.16;
        c.strokeRect(-54.85, -24.4, 109.7, 48.8);
        for (let i = 0; i <= 20; i++) {
          c.beginPath();
          c.moveTo(-45.7 + i * 4.57, -24.4);
          c.lineTo(-45.7 + i * 4.57, 24.4);
          c.stroke();
        }
        c.fillStyle = '#f4f4f0';
        c.font = '700 3px Georgia';
        c.textAlign = 'center';
        for (let i = 1; i < 10; i++) {
          const n = 10 * Math.min(i, 10 - i);
          c.fillText(n, -45.7 + i * 9.14, 17);
          c.save();
          c.rotate(Math.PI);
          c.fillText(n, -(-45.7 + i * 9.14), 17);
          c.restore();
        }
        c.font = '700 15px "Zilla Slab",Georgia';
        c.fillStyle = '#f2b51d';
        c.fillText('W', 0, 5);
        c.fillStyle = '#f2b51d';
        c.font = '700 5.4px Georgia';
        for (const s of [-1, 1]) {
          c.save();
          c.translate(s * 50.3, 0);
          c.rotate((-s * Math.PI) / 2);
          c.fillText('WOOSTER', 0, 1.9);
          c.restore();
        }
      }),
    );
    for (const s of [-1, 1]) {
      const e = [Math.cos(b), -Math.sin(b)],
        x = cx + e[0] * s * 54.8,
        z = cz + e[1] * s * 54.8,
        y = ground.sample(x, z),
        Y = col('#e8c32a'),
        n = [-e[1], e[0]],
        q = new Buf();
      q.prism(x + e[0] * s, z + e[1] * s, 0.1, y, y + 3, 8, Y);
      q.box(x, z, n, 2.85, 0.06, y + 3, y + 3.12, Y);
      for (const g of [-1, 1]) q.prism(x + n[0] * 2.8 * g, z + n[1] * 2.8 * g, 0.06, y + 3, y + 9.2, 6, Y);
      add(q, std());
    }
  }
  const lines = (w, h) =>
    T.field(w, h, 9, (c) => {
      c.fillStyle = 'rgba(74,118,52,.95)';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++)
        if (i % 2) {
          c.fillStyle = 'rgba(98,142,66,.9)';
          c.fillRect((i * w) / 12, 0, w / 12, h);
        }
      c.strokeStyle = '#f3f3ee';
      c.lineWidth = 0.14;
      const x0 = 3,
        y0 = 3,
        W = w - 6,
        H = h - 6;
      c.strokeRect(x0, y0, W, H);
      c.beginPath();
      c.moveTo(w / 2, y0);
      c.lineTo(w / 2, h - 3);
      c.stroke();
      c.beginPath();
      c.arc(w / 2, h / 2, 9.15, 0, 7);
      c.stroke();
      for (const s of [0, 1]) {
        const X = s ? w - 3 : 3,
          g = s ? -1 : 1;
        c.strokeRect(Math.min(X, X + g * 16.5), h / 2 - 20, 16.5, 40);
        c.strokeRect(Math.min(X, X + g * 5.5), h / 2 - 9, 5.5, 18);
      }
    });
  for (const a of D.areas)
    if (/soccer/.test(a.k) || a.n === 'Cindy Barr Field') {
      const X = a.p.map((p) => p[0]),
        Z = a.p.map((p) => p[1]),
        w = Math.max(...X) - Math.min(...X) - 2,
        d = Math.max(...Z) - Math.min(...Z) - 2,
        cx = (Math.max(...X) + Math.min(...X)) / 2,
        cz = (Math.max(...Z) + Math.min(...Z)) / 2;
      w > d ? drape(cx, cz, 0, w, d, lines(w, d)) : drape(cx, cz, Math.PI / 2, d, w, lines(d, w));
    }
  // Black squirrels, a familiar sight in Wooster
  const sq = [];
  {
    const b = new Buf(),
      k3 = col('#1c1a1b');
    b.box(0, 0, [1, 0], 0.13, 0.05, 0.05, 0.17, k3);
    b.box(0.15, 0, [1, 0], 0.055, 0.04, 0.13, 0.23, k3);
    b.beam([-0.12, 0.1, 0], [-0.22, 0.32, 0], 0.09, k3);
    b.beam([-0.22, 0.32, 0], [-0.3, 0.3, 0], 0.08, k3);
    const g = b.geometry(),
      m = std();
    for (let i = 0; i < 12; i++) {
      const q = new THREE.Mesh(g, m);
      const a = i * 2.1,
        x = -190 + Math.cos(a) * (30 + i * 6),
        z = -40 + Math.sin(a) * (22 + i * 4);
      q.userData = { x, z, tx: x, tz: z, t: i, hx: x, hz: z };
      q.castShadow = true;
      G.add(q);
      sq.push(q);
    }
  }
  return { G, lamps, glow, flags, sq, solids };
}
