import * as THREE from 'three';
import { B, DORMS } from './plans.js';
import { layout, floorsAt, inside, roomAt, roomName, FL } from './layout.js';
import { openings, exterior, houses } from './exterior.js';
import { interior } from './interior.js';
import { inPoly, edgeDist, segDist } from './geo.js';
import * as T from './textures.js';
import * as W from './world.js';

const $ = (i) => document.getElementById(i),
  EYE = 1.66,
  coarse = matchMedia('(pointer: coarse)').matches,
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = () => new Promise((r) => setTimeout(r, 0));

async function boot(saved) {
  const say = (t) => {
    $('go').textContent = t;
  };
  let D;
  try {
    const r = await fetch('campus.json');
    D = await r.json();
  } catch (e) {
    say('Could not load the campus. Reload to retry.');
    throw e;
  }
  say('Raising buildings…');
  await pause();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    say('This browser cannot show 3D graphics.');
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75);
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(66, 1, 0.08, 2600);
  cam.rotation.order = 'YXZ';
  scene.fog = new THREE.FogExp2(0xffffff, 0.0011);

  // --- Buildings ---
  const list = D.b.filter((b) => !b.h).map(layout);
  for (const b of list) {
    b.doors = [];
    b.ramps = [];
    openings(b);
  }
  const ground = W.terrain(D.t, list);
  ground.carve();
  const U = {
    uT: { value: 0 },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uTop: { value: new THREE.Color() },
    uHor: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uCloud: { value: 0.5 },
    uStar: { value: 0 },
    uSnow: { value: 0 },
    uAmb: { value: 0.3 },
    uFall: { value: 0 },
  };
  const tb = T.brick(),
    bump = T.brickBump(),
    ts = T.stone(),
    tsh = T.shingle(),
    seam = T.seam(),
    tw = T.wood(),
    tc = T.carpet(),
    tt = T.tileFloor();
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.55, ...o });
  const snowy = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uSnow = U.uSnow;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vUp;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp=normal.y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vUp;uniform float uSnow;')
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.94,.97),uSnow*smoothstep(.3,.75,vUp)*.92);',
        );
    };
    return m;
  };
  const mat = {
    brick: std({ map: tb, bumpMap: bump, bumpScale: 1.2 }),
    trim: snowy(std({ map: ts })),
    roof: snowy(std({ map: tsh, side: THREE.DoubleSide })),
    flat: snowy(std({ map: seam, side: THREE.DoubleSide })),
    dark: std({ roughness: 0.5, side: THREE.DoubleSide }),
    glass: std({ roughness: 0.06, metalness: 0.55, envMapIntensity: 1.35, color: '#6f7a7e' }),
    lit: std({ roughness: 0.06, metalness: 0.5, envMapIntensity: 1.25, color: '#6f7a7e', emissive: '#ffc873', emissiveIntensity: 0 }),
    floor: std({}),
    paint: std({ envMapIntensity: 0.75, side: THREE.DoubleSide }),
    wood: std({ map: tw, roughness: 0.5, envMapIntensity: 0.6 }),
    carpet: std({ map: tc }),
    tile: std({ map: tt, roughness: 0.45, envMapIntensity: 0.6 }),
    furn: std({ roughness: 0.7, envMapIntensity: 0.75 }),
    books: std({ map: T.books() }),
    light: new THREE.MeshBasicMaterial({ color: '#fffaf0', vertexColors: true }),
  };
  const wallM = snowy(
    std({
      map: (() => {
        const t = T.seam();
        t.rotation = Math.PI / 2;
        return t;
      })(),
    }),
  );

  // --- Collision: walls live in a grid of 4 m cells ---
  const cells = new Map(),
    key = (i, j) => i * 100003 + j,
    pins = new Map();
  const solid = (x0, z0, x1, z1, y0, y1) => {
    const s = [x0, z0, x1, z1, y0, y1];
    for (let i = Math.floor((Math.min(x0, x1) - 0.4) / 4); i <= Math.floor((Math.max(x0, x1) + 0.4) / 4); i++)
      for (let j = Math.floor((Math.min(z0, z1) - 0.4) / 4); j <= Math.floor((Math.max(z0, z1) + 0.4) / 4); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(s);
      }
  };
  const pin = (x, z, r) => {
    const k = key(Math.floor(x / 4), Math.floor(z / 4));
    if (!pins.has(k)) pins.set(k, []);
    pins.get(k).push([x, z, r]);
  };
  for (const b of list)
    for (const s of b.segs) {
      // outside walls, with gaps where you can walk through
      if (s.y0 != null) {
        let u = 0;
        const Q = (u) => [s.a[0] + s.d[0] * u, s.a[1] + s.d[1] * u];
        for (const o of s.open) {
          if (o.type !== 'gap') continue;
          solid(...Q(u), ...Q(o.u - o.w / 2), s.y0, 1e3);
          u = o.u + o.w / 2;
        }
        solid(...Q(u), ...s.b, s.y0, 1e3);
        continue;
      }
      const P = (u) => [s.a[0] + s.d[0] * u, s.a[1] + s.d[1] * u];
      let u = 0;
      for (const o of s.open)
        if (o.type !== 'win' && !o.closed && b.enter) {
          solid(...P(u), ...P(o.u - o.w / 2 + 0.05), -1e3, 1e3);
          solid(...P(o.u - o.w / 2), ...P(o.u + o.w / 2), o.y1 - 0.3, 1e3);
          u = o.u + o.w / 2 - 0.05;
        }
      solid(...P(u), ...P(s.L), -1e3, 1e3);
    }
  for (const b of D.b) if (b.h) for (const w of b.w) if (w[4] == null) solid(w[0], w[1], w[2], w[3], -1e3, 1e3);
  for (const b of list) for (const [x, z, r] of b.spec.turrets || []) pin(x, z, r);
  if (B.power.chimney) pin(...B.power.chimney, 2.5);

  const doors = [],
    campus = new THREE.Group();
  scene.add(campus);
  const mesh = (buf, m, sh = true) => {
    const q = new THREE.Mesh(buf.geometry(), m);
    q.castShadow = sh;
    q.receiveShadow = true;
    q.matrixAutoUpdate = false;
    return q;
  };
  const doorM = std({ color: '#6b4228', vertexColors: false, roughness: 0.55 }),
    glassDoor = new THREE.MeshStandardMaterial({ color: '#9fb6bd', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 }),
    metal = std({ vertexColors: false, color: '#34373a', roughness: 0.4, metalness: 0.5 });
  let n = 0;
  for (const b of list) {
    const M = exterior(b, ground.sample),
      flat = !/^#(5|6|7d3|7d4|7a|4|8e|92|a4)/.test(b.spec.roof) || b.key === 'mcgaw';
    for (const k in M)
      if (!M[k].empty) {
        const g = mesh(M[k], k === 'roof' ? (flat ? mat.flat : mat.roof) : mat[k], k !== 'glass' && k !== 'lit');
        campus.add(g);
      }
    for (const q of b.solids) solid(...q, -1e3, 1e3);
    if (b.enter) interior(b, solid, false);
    const leafM = b.spec.doorColor ? std({ color: b.spec.doorColor, vertexColors: false, roughness: 0.55 }) : doorM;
    for (const o of b.doors) {
      if (o.closed || !b.enter) continue;
      const s = o.seg,
        leaves = o.w > 1.35 ? 2 : 1,
        w = o.w / leaves,
        h = o.y1 - o.y0;
      for (let i = 0; i < leaves; i++) {
        const g = new THREE.Group(),
          sg = i ? 1 : -1,
          u = o.u + (sg * o.w) / 2,
          a = Math.atan2(-s.d[1], s.d[0]);
        g.position.set(s.a[0] + s.d[0] * u - s.n[0] * 0.16, o.y0, s.a[1] + s.d[1] * u - s.n[1] * 0.16);
        g.rotation.y = a;
        const add = (x, y, z, W2, H2, D2, m) => {
          const q = new THREE.Mesh(new THREE.BoxGeometry(W2, H2, D2), m);
          q.position.set(-sg * x, y, z);
          q.castShadow = m !== glassDoor;
          q.receiveShadow = true;
          g.add(q);
        };
        if (o.glass) {
          add(w / 2, h / 2, 0, w - 0.06, h - 0.06, 0.02, glassDoor);
          for (const x of [0.04, w - 0.04]) add(x, h / 2, 0, 0.07, h, 0.05, metal);
          for (const y of [0.06, h - 0.05]) add(w / 2, y, 0, w, 0.1, 0.05, metal);
          add(w - 0.14, 1.05, 0.06, 0.03, 0.5, 0.03, metal);
          add(w - 0.14, 1.05, -0.06, 0.03, 0.5, 0.03, metal);
        } else {
          add(w / 2, h / 2, 0, w - 0.02, h - 0.02, 0.055, leafM);
          add(
            w / 2,
            h * 0.7,
            0,
            w * 0.5,
            h * 0.34,
            0.07,
            (mat.glassy ||= std({ vertexColors: false, color: '#2c3a42', roughness: 0.1, metalness: 0.4 })),
          );
          add(w - 0.1, 1.02, 0, 0.04, 0.16, 0.16, metal);
        }
        campus.add(g);
        doors.push({ g, a, sg, x: s.a[0] + s.d[0] * o.u, z: s.a[1] + s.d[1] * o.u, y: o.y0, t: 0 });
      }
    }
    if (b.spec.sign) {
      const [t, x, z, w] = b.spec.sign,
        q = new THREE.Mesh(
          new THREE.PlaneGeometry(w, w * 0.09),
          new THREE.MeshStandardMaterial({ map: T.label(t, { color: '#2b2621', font: '700 60px Georgia,serif' }), transparent: true }),
        );
      q.position.set(x, b.key === 'freedlander' ? b.data.parts[1].e - 0.55 : b.f0 + 4, z - (b.key === 'freedlander' ? 1.75 : 0.06));
      q.rotation.y = Math.PI;
      campus.add(q);
    }
    for (const [t, x, y, z, w, yaw, k] of b.signs) {
      const q = new THREE.Mesh(
        new THREE.PlaneGeometry(w, w * 0.09),
        new THREE.MeshStandardMaterial({ map: T.label(t, { color: k, font: '700 60px Georgia,serif' }), transparent: true }),
      );
      q.position.set(x, y, z);
      q.rotation.y = yaw;
      campus.add(q);
    }
    if (++n % 8 === 0) {
      say(`Raising buildings… ${Math.round((n / list.length) * 100)}%`);
      await pause();
    }
  }
  {
    const M = houses(
      D.b.filter((b) => b.h),
      ground.sample,
      D.ways,
    );
    campus.add(mesh(M.wall, wallM), mesh(M.roof, mat.roof), mesh(M.glass, mat.glass, false));
  }

  // --- Ground, trees, props ---
  say('Planting trees…');
  await pause();
  const big = Math.min(4.76, (renderer.capabilities.maxTextureSize >= 8192 && !coarse ? 5100 : 4000) / ground.d),
    mask = W.paint(D, ground, big);
  scene.add(ground.mesh(W.groundMaterial(mask, ground, U)));
  const lowC = W.paint(D, ground, 2),
    lowD = lowC.getContext('2d').getImageData(0, 0, lowC.width, lowC.height).data;
  const fieldsBox = D.areas.filter((a) => /football|soccer/.test(a.k) || a.n === 'Cindy Barr Field').map((a) => a.p);
  const isGrass = (x, z) => {
    const i = Math.round((x - ground.x0) * 2),
      j = Math.round((z - ground.z0) * 2);
    if (i < 0 || j < 0 || i >= lowC.width || j >= lowC.height) return true;
    const o = (j * lowC.width + i) * 4;
    return lowD[o] + lowD[o + 1] + lowD[o + 2] < 60 && !fieldsBox.some((p) => inPoly(x, z, p));
  };
  const nearB = (x, z, m) => list.some((b) => b.data.parts.some((p) => inPoly(x, z, p.p) || edgeDist(x, z, p.p) < m));
  const doorClear = (x, z) =>
    !list.some((b) =>
      b.doors.some((d) => {
        const s = d.seg;
        return Math.hypot(s.a[0] + s.d[0] * d.u + s.n[0] * 3 - x, s.a[1] + s.d[1] * d.u + s.n[1] * 3 - z) < 3;
      }),
    );
  const tl = D.trees.filter((t) => doorClear(t[0], t[1]) && !(Math.abs(t[0] + 195.4) < 3.4 && t[1] > 14 && t[1] < 122)),
    trees = W.trees(
      tl
        .map(([x, z, h, r]) => {
          let e = 1e9;
          for (const b of list)
            if (x > b.data.parts[0].p[0][0] - 200)
              for (const p of b.data.parts) {
                if (p.open) continue;
                const d = inPoly(x, z, p.p) ? -1 : edgeDist(x, z, p.p);
                if (d < e) e = d;
              }
          return e < 0.6 ? null : [x, z, h, Math.max(1.1, Math.min(r, (e - 0.1) / 1.35))];
        })
        .filter(Boolean),
      ground,
      U,
    );
  scene.add(trees.group);
  for (const t of trees.data) pin(t.x, t.z, 0.14 + t.h * 0.011);
  const props = W.props(D, ground, list, isGrass);
  scene.add(props.G);
  for (const s of props.solids) pin(...s);
  const inFoot = (x, z) => nearB(x, z, 0.3),
    blades = W.grassBlades(U, (x, z) => isGrass(x, z) && !inFoot(x, z), ground);
  if (!coarse) scene.add(blades);

  // --- Light ---
  const sky = W.sky(U);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 3),
    hemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1536 : 3072, coarse ? 1536 : 3072);
  const sc = sun.shadow.camera,
    SR = 62;
  Object.assign(sc, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 420 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, hemi);
  const lampL = Array.from({ length: 5 }, () => {
      const l = new THREE.PointLight('#ffd08a', 0, 26, 1.6);
      scene.add(l);
      return l;
    }),
    room = new THREE.PointLight('#fff3df', 0, 14, 1.2);
  scene.add(room);
  const pm = new THREE.PMREMGenerator(renderer),
    envS = new THREE.Scene();
  let time = 'day',
    season = 'summer',
    envRT;
  const TIMES = {
    day: {
      sun: [0.42, 0.8, 0.55],
      c: '#fff3e2',
      i: 3.6,
      top: '#2f6fb8',
      hor: '#b9d3e6',
      glow: '#fff0d0',
      hemi: 0.95,
      hs: '#e3e9ee',
      hg: '#8b8464',
      exp: 0.78,
      cloud: 0.5,
      star: 0,
      lamp: 0.1,
      win: 0,
    },
    gold: {
      sun: [-0.86, 0.3, 0.42],
      c: '#ffc07a',
      i: 3.9,
      top: '#3f6fa6',
      hor: '#f0c9a0',
      glow: '#ff9a45',
      hemi: 0.8,
      hs: '#cbd3e6',
      hg: '#8a6f4e',
      exp: 0.84,
      cloud: 0.55,
      star: 0,
      lamp: 0.9,
      win: 0.55,
    },
    night: {
      sun: [-0.45, 0.65, -0.35],
      c: '#9db4e6',
      i: 1.05,
      top: '#0a1430',
      hor: '#26304e',
      glow: '#202c4c',
      hemi: 0.62,
      hs: '#6f80ad',
      hg: '#3a3736',
      exp: 1.2,
      cloud: 0.35,
      star: 1,
      lamp: 2.6,
      win: 1.5,
    },
  };
  const light = () => {
    const t = TIMES[time],
      w = season === 'winter';
    U.uSun.value.set(...t.sun).normalize();
    U.uTop.value.set(t.top).multiplyScalar(w ? 0.9 : 1);
    U.uHor.value.set(w && time === 'day' ? '#cfd9e2' : t.hor);
    U.uGlow.value.set(t.glow);
    U.uCloud.value = w ? 0.85 : t.cloud;
    U.uStar.value = t.star;
    U.uAmb.value = { day: 0.34, gold: 0.22, night: 0.015 }[time];
    sun.color.set(t.c);
    sun.intensity = t.i * (w ? 0.8 : 1);
    hemi.color.set(t.hs);
    hemi.groundColor.set(w ? '#b9c0ca' : t.hg);
    hemi.userData.i = t.hemi;
    renderer.toneMappingExposure = t.exp;
    scene.fog.color.copy(U.uHor.value).multiplyScalar(time === 'night' ? 0.55 : 0.93);
    scene.fog.density = w ? 0.0016 : 0.0011;
    props.glow.emissiveIntensity = t.lamp;
    mat.lit.emissiveIntensity = t.win;
    envS.add(sky);
    const o = envRT;
    envRT = pm.fromScene(envS, 0, 0.1, 10);
    scene.add(sky);
    scene.environment = envRT.texture;
    scene.environmentIntensity = time === 'night' ? 0.5 : 0.8;
    o?.dispose();
  };
  const setSeason = () => {
    U.uSnow.value = season === 'winter' ? 1 : 0;
    U.uFall.value = season === 'fall' ? 1 : 0;
    trees.season(season);
    blades.visible = season !== 'winter';
    blades.userData.fall(season === 'fall');
    tx = 1e9;
    snow.visible = season === 'winter';
    light();
  };
  const snow = (() => {
    const g = new THREE.BufferGeometry(),
      N = 2600,
      p = new Float32Array(N * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random() * 40;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: 0.055, transparent: true, opacity: 0.85, depthWrite: false }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  })();

  // --- Interiors come and go with distance ---
  const bbox = (b) => {
    const X = b.data.parts.flatMap((p) => p.p.map((q) => q[0])),
      Z = b.data.parts.flatMap((p) => p.p.map((q) => q[1]));
    return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
  };
  for (const b of list) b.box = bbox(b);
  const boxD = (b, x, z) => Math.hypot(Math.max(b.box[0] - x, 0, x - b.box[2]), Math.max(b.box[1] - z, 0, z - b.box[3]));
  const build = (b) => {
    const { M, plates } = interior(b, null, true),
      G = new THREE.Group();
    for (const k in M)
      if (!M[k].empty) {
        const q = mesh(M[k], mat[k], k === 'paint');
        G.add(q);
      }
    if (plates.length) {
      const cw = 128,
        ch = 64,
        cols = 8,
        rows = Math.ceil(plates.length / cols),
        c = document.createElement('canvas');
      c.width = cw * cols;
      c.height = ch * rows;
      const x = c.getContext('2d'),
        P = [],
        Q = [],
        I = [],
        Nn = [];
      plates.forEach((p, i) => {
        const a = (i % cols) * cw,
          d = ((i / cols) | 0) * ch;
        x.fillStyle = '#2a2622';
        x.fillRect(a, d, cw, ch);
        x.fillStyle = '#f2b51d';
        x.fillRect(a, d, cw, 6);
        x.fillStyle = '#fff';
        x.font = '700 40px Georgia';
        x.textAlign = 'center';
        x.fillText(p.text, a + cw / 2, d + 49);
        const [nx, nz] = p.n,
          e = [nz, -nx],
          w = 0.13,
          h = 0.065,
          o = P.length / 3;
        for (const [s, t] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          P.push(p.p[0] + e[0] * w * s, p.y + h * t, p.p[1] + e[1] * w * s);
          Nn.push(nx, 0, nz);
          Q.push((a + ((s + 1) / 2) * cw) / c.width, 1 - (d + (1 - (t + 1) / 2) * ch) / c.height);
        }
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
      g.setIndex(I);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      G.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.5 })));
    }
    b.mesh = G;
    scene.add(G);
  };
  const drop = (b) => {
    scene.remove(b.mesh);
    b.mesh.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        if (o.material.map?.isCanvasTexture && !Object.values(mat).includes(o.material)) {
          o.material.map.dispose();
          o.material.dispose();
        }
      }
    });
    b.mesh = null;
  };
  const interiors = (x, z, all) => {
    let made = 0;
    for (const b of list) {
      if (!b.enter) continue;
      const d = boxD(b, x, z);
      if (d < 26 && !b.mesh && (all || !made)) {
        build(b);
        made++;
      } else if (b.mesh && d > 70) drop(b);
    }
  };

  // --- Player ---
  const me = { x: -195.4, z: 96, y: 0, yaw: 0, pitch: 0.06, vx: 0, vz: 0, b: null, bob: 0 };
  const cand = [];
  const standing = (x, z, y) => {
    cand.length = 0;
    let bl = null;
    for (const b of list) {
      if (!b.enter || boxD(b, x, z) > 0) continue;
      if (inside(b, x, z)) {
        bl = b;
        floorsAt(b, x, z, cand);
        break;
      }
    }
    if (!bl) {
      cand.push(ground.sample(x, z));
    }
    for (const b of list)
      if (boxD(b, x, z) < 9)
        for (const r of b.ramps) {
          const px = x - r.c[0],
            pz = z - r.c[1],
            u = px * r.d[0] + pz * r.d[1],
            v = px * r.n[0] + pz * r.n[1];
          if (Math.abs(u) > r.w || v < (bl ? 9 : -0.4) || v > r.land + r.run) continue;
          cand.push(v <= r.land ? r.y0 : r.y0 + ((r.y1 - r.y0) * (v - r.land)) / r.run);
        }
    let best = -1e9;
    for (const c of cand) if (c <= y + 0.55 && c > best) best = c;
    return { y: best, b: bl };
  };
  const pushOut = (x, z, y) => {
    for (let k = 0; k < 3; k++) {
      let hit = false;
      const i = Math.floor(x / 4),
        j = Math.floor(z / 4);
      for (const s of cells.get(key(i, j)) || []) {
        if (s[4] > y + 1.6 || s[5] < y + 0.35) continue;
        const dx = s[2] - s[0],
          dz = s[3] - s[1],
          t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))),
          px = x - s[0] - dx * t,
          pz = z - s[1] - dz * t,
          d = Math.hypot(px, pz),
          R = 0.27;
        if (d < R && d > 1e-5) {
          x += (px / d) * (R - d);
          z += (pz / d) * (R - d);
          hit = true;
        }
      }
      for (let a = -1; a < 2; a++)
        for (let c = -1; c < 2; c++)
          for (const p of pins.get(key(i + a, j + c)) || []) {
            const px = x - p[0],
              pz = z - p[1],
              d = Math.hypot(px, pz),
              R = p[2] + 0.26;
            if (d < R && d > 1e-5) {
              x += (px / d) * (R - d);
              z += (pz / d) * (R - d);
              hit = true;
            }
          }
      if (!hit) break;
    }
    return [x, z];
  };
  const move = (dx, dz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < n; i++) {
      const [x, z] = pushOut(me.x + dx / n, me.z + dz / n, me.y),
        s = standing(x, z, me.y);
      if (s.y < -1e8 || (s.y < me.y - 1.4 && s.b)) continue;
      if (Math.abs(x) > 420 || Math.abs(z) > 515) continue;
      me.x = x;
      me.z = z;
      me.b = s.b;
      me.y = s.y > me.y ? s.y : Math.max(s.y, me.y - 0.16);
    }
  };
  const place = (x, z, yaw, y, pitch = 0.02) => {
    me.x = x;
    me.z = z;
    me.yaw = yaw;
    me.pitch = pitch;
    const s = standing(x, z, y ?? 1e4);
    me.y = s.y;
    me.b = s.b;
    interiors(x, z, true);
    tx = 1e9;
  };
  const door = (b) => {
    const o = b.doors.find((d) => d.main) || b.doors.find((d) => !d.closed) || b.doors[0];
    if (!o) {
      const [a, , c, e] = b.box;
      return [(a + c) / 2, e + 9, 0];
    }
    const s = o.seg,
      P = b.ramps.find((r) => Math.hypot(r.c[0] - s.a[0] - s.d[0] * o.u, r.c[1] - s.a[1] - s.d[1] * o.u) < 1),
      D2 = b.spec.portico ? 11 : Math.max(5.5, (P ? P.land + P.run : 0) + 3);
    return [s.a[0] + s.d[0] * o.u + s.n[0] * D2, s.a[1] + s.d[1] * o.u + s.n[1] * D2, Math.atan2(s.n[0], s.n[1])];
  };

  // --- Controls ---
  const keys = {};
  let playing = false,
    drag = null,
    stick = null,
    tx = 1e9,
    tz = 0,
    fly = null,
    tour = -1;
  const MOVE = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ShiftLeft: 1, ShiftRight: 1 };
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !$('map').hidden) return closeMap();
    if (!playing || /SELECT|INPUT/.test(e.target.tagName)) return;
    if (MOVE[e.code]) {
      keys[e.code] = 1;
      e.preventDefault();
      if (tour >= 0 && !/Shift/.test(e.code)) endTour();
    }
    if (e.code === 'KeyM') $('map').hidden ? openMap() : closeMap();
  });
  addEventListener('keyup', (e) => {
    keys[e.code] = 0;
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = 0;
  });
  const V = $('view'),
    look = (dx, dy, k) => {
      me.yaw -= dx * k;
      me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - dy * k));
    };
  V.addEventListener('pointerdown', (e) => {
    V.focus();
    if (!playing) return;
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && !stick) {
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    } else if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
    V.setPointerCapture?.(e.pointerId);
  });
  V.addEventListener('pointermove', (e) => {
    if (document.pointerLockElement === V) return look(e.movementX, e.movementY, 0.0022);
    if (stick?.id === e.pointerId) {
      const k = 50,
        dx = e.clientX - stick.x,
        dy = e.clientY - stick.y,
        l = Math.max(k, Math.hypot(dx, dy));
      stick.dx = dx / l;
      stick.dy = dy / l;
      $('stick').firstElementChild.style.transform = `translate(${stick.dx * 36}px,${stick.dy * 36}px)`;
      if (tour >= 0) endTour();
    } else if (drag?.id === e.pointerId) {
      look(e.clientX - drag.x, e.clientY - drag.y, drag.touch ? 0.005 : 0.0038);
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moved = 1;
    }
  });
  const up = (e) => {
    if (stick?.id === e.pointerId) {
      stick = null;
      $('stick').firstElementChild.style.transform = '';
    }
    if (drag?.id === e.pointerId) {
      if (!drag.moved && !drag.touch && tour < 0)
        try {
          V.requestPointerLock?.()?.catch?.(noLock);
        } catch {
          noLock();
        }
      drag = null;
    }
  };
  V.addEventListener('pointerup', up);
  V.addEventListener('pointercancel', up);
  let hintT;
  const hint = (t, ms = 5000) => {
    $('hint').textContent = t;
    $('hint').classList.add('on');
    clearTimeout(hintT);
    hintT = setTimeout(() => $('hint').classList.remove('on'), ms);
  };
  const noLock = () => hint('Hold the mouse button and drag to look around.');
  const jump = async (f) => {
    $('fade').classList.add('on');
    await new Promise((r) => setTimeout(r, 300));
    f();
    await new Promise((r) => setTimeout(r, 120));
    $('fade').classList.remove('on');
  };

  // --- Guided tour ---
  const byKey = (k) => list.find((b) => b.key === k),
    dbl = (k, num) => {
      const b = byKey(k),
        r = b.rooms.find((q) => q.num === num);
      return [r.c[0] + r.dv[0] * 1.05, r.y, r.c[1] + r.dv[1] * 1.05, Math.atan2(-r.dv[0], -r.dv[1])];
    },
    outside = (x, z, up = 0) => [x, ground.sample(x, z) + up, z];
  const lookAt = (p, x, z) => [...p, Math.atan2(p[0] - x, p[2] - z)];
  const STOPS = [
    ['The heart of campus', B.kauke.note + ' You are on the brick walk that leads to the arch.', () => [...outside(-195.4, 72), 0, 0.12]],
    [
      'Through the Delmar Archway',
      'Bronze plaques line both walls. The doors in the middle lead into the classroom wings.',
      () => [-195.4, byKey('kauke').f0, 14, 0, 0.06],
    ],
    [
      'The oak grove',
      'North of Kauke, brick walks cross under old oaks between Galpin, Ebert and Beall Avenue. Every tree here stands where the laser survey found one.',
      () => [...lookAt(outside(-195, -24), -170, -70), 0.1],
    ],
    ['Kenarden Lodge', B.kenarden.note, () => [...lookAt(outside(-286, -166, 0), -318, -204), 0.1]],
    ['Inside Armington Hall', B.armington.note, () => [...dbl('armington', '127'), -0.05]],
    [
      'A double in Babcock',
      'Room 201. Every residence hall has its rooms in the order of the published plans, numbered beside the doors.',
      () => [...dbl('babcock', '201'), -0.08],
    ],
    ['Holden Hall', B.holden.note, () => [...lookAt(outside(-14, 112), 8, 92), 0.18]],
    ['McGaw Chapel', B.mcgaw.note, () => [-247, byKey('mcgaw').f0, 84, 0, 0.03]],
    [
      'Papp Stadium',
      'Home of the Fighting Scots football and track teams, beside the Scot Center fieldhouse.',
      () => [...lookAt(outside(242, 47), 278, 24), -0.03],
    ],
  ];
  const goStop = (i) => {
    tour = i;
    const [t, x, f] = STOPS[i];
    $('tTitle').textContent = t;
    $('tText').textContent = x;
    $('tPrev').disabled = !i;
    $('tNext').textContent = i === STOPS.length - 1 ? 'Finish' : 'Next stop';
    $('tour').hidden = false;
    $('start').hidden = true;
    const [px, y, z, yaw, pitch] = f();
    jump(() => {
      place(px, z, yaw, y + 0.3, pitch);
    });
  };
  const endTour = () => {
    tour = -1;
    $('tour').hidden = true;
    begin();
  };
  $('tNext').onclick = () => (tour < STOPS.length - 1 ? goStop(tour + 1) : endTour());
  $('tPrev').onclick = () => tour > 0 && goStop(tour - 1);
  $('tEnd').onclick = endTour;
  const begin = () => {
    playing = true;
    $('start').hidden = true;
    $('hud').hidden = false;
    if (!begin.done) {
      begin.done = 1;
      if (!coarse) hint('Arrow keys walk. Drag to look around, or click once to steer with the mouse. Esc frees it.', 8000);
    }
    V.focus();
  };
  $('go').onclick = () =>
    jump(() => {
      place(-195.4, 96, 0, null, 0.08);
      begin();
    });
  $('tourBtn').onclick = () => {
    playing = true;
    $('hud').hidden = false;
    begin.done = 1;
    goStop(0);
  };

  // --- Map ---
  const EXT = { x0: -350, x1: 300, z0: -410, z1: 330 },
    drawMap = (c, S, ox, oz, me2, sel) => {
      // S px per metre
      const X = (v) => (v - ox) * S,
        Z = (v) => (v - oz) * S;
      c.fillStyle = '#9bb374';
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.lineJoin = c.lineCap = 'round';
      const path = (p) => {
        c.beginPath();
        p.forEach((q, i) => (i ? c.lineTo(X(q[0]), Z(q[1])) : c.moveTo(X(q[0]), Z(q[1]))));
      };
      c.fillStyle = '#7f9f5a';
      for (const a of D.areas)
        if (/pitch/.test(a.k)) {
          path(a.p);
          c.fill();
        }
      c.fillStyle = '#d5d2ca';
      for (const a of D.areas)
        if (a.k === 'parking') {
          path(a.p);
          c.fill();
        }
      for (const w of D.ways) {
        const road = !/footway|path|cycle|steps/.test(w.h);
        c.strokeStyle = road ? '#f4f1e8' : '#e3cdb2';
        c.lineWidth = Math.max(1, w.w * S);
        path(w.p);
        c.stroke();
      }
      c.fillStyle = 'rgba(70,104,52,.5)';
      for (const t of trees.data) {
        c.beginPath();
        c.arc(X(t.x), Z(t.z), t.r * S * 0.8, 0, 7);
        c.fill();
      }
      c.fillStyle = '#cbbfa8';
      for (const b of D.b)
        if (b.h) {
          path(b.parts[0].p);
          c.fill();
        }
      for (const b of list) {
        c.fillStyle = b === sel ? '#f2b51d' : DORMS.includes(b.key) ? '#8c3b2c' : b.enter ? '#3b4a5f' : '#8b8171';
        for (const p of b.data.parts) {
          path(p.p);
          c.fill();
        }
      }
    };
  const sorted = [...list].filter((b) => !['power', 'stand'].includes(b.key)),
    short = (b) =>
      b.name
        .replace(/ \(.*| in Frick Hall| \/ .*/g, '')
        .replace('Ruth W. Williams Hall of Life Science', 'Williams Hall')
        .replace(' Student Wellness Center', ' Wellness Center');
  let sel = byKey('kauke'),
    view;
  const groups = [
    ['Residence halls you can enter', (b) => DORMS.includes(b.key)],
    ['Other buildings you can enter', (b) => b.enter && !DORMS.includes(b.key)],
    ['Outside only', (b) => !b.enter],
  ];
  for (const [t, f] of groups) {
    const g = document.createElement('optgroup');
    g.label = t;
    for (const b of sorted.filter(f).sort((p, q) => p.name.localeCompare(q.name))) g.append(new Option(b.name, b.key));
    $('find').append(g);
  }
  const pick = (b) => {
    sel = b;
    $('find').value = b.key;
    $('bName').textContent = b.name;
    $('bNote').textContent = (b.spec.year && b.key !== 'kauke' ? `Built ${b.spec.year}. ` : '') + (b.spec.note || '');
    $('bSrc').textContent = !b.enter
      ? 'The outside is measured. The inside is not modelled.'
      : b.spec.approx
        ? 'The outside is measured. No floor plan is published for this one, so the inside is an impression.'
        : 'Rooms follow the published floor plan. Furniture and wall colours are typical, not exact.';
    const R = b.spec.approx ? [] : b.rooms.filter((r) => 'sdtLKDGQ'.includes(r.type) && r.num);
    $('roomRow').hidden = !R.length;
    $('room').replaceChildren(
      ...R.sort((p, q) => parseInt(p.num) - parseInt(q.num)).map(
        (r) => new Option(`${parseInt(r.num)} · ${roomName(r).toLowerCase()}`, b.rooms.indexOf(r)),
      ),
    );
    drawBig();
  };
  const drawBig = () => {
    if ($('map').hidden) return;
    const c = $('mapC'),
      r = c.getBoundingClientRect(),
      k = Math.min(devicePixelRatio, 2);
    c.width = r.width * k;
    c.height = r.height * k;
    const S = Math.min(c.width / (EXT.x1 - EXT.x0), c.height / (EXT.z1 - EXT.z0)),
      ox = (EXT.x0 + EXT.x1) / 2 - c.width / S / 2,
      oz = (EXT.z0 + EXT.z1) / 2 - c.height / S / 2,
      x = c.getContext('2d');
    view = { S: S / k, ox, oz };
    drawMap(x, S, ox, oz, null, sel);
    x.textAlign = 'center';
    x.font = `600 ${12.5 * k}px sans-serif`;
    x.lineWidth = 3.5 * k;
    x.strokeStyle = 'rgba(255,252,243,.92)';
    x.fillStyle = '#1d1b18';
    const used = [];
    for (const b of [sel, ...sorted.filter((q) => q !== sel && (DORMS.includes(q.key) || q.enter)), ...sorted.filter((q) => !q.enter)]) {
      const cx = ((b.box[0] + b.box[2]) / 2 - ox) * S,
        cy = ((b.box[1] + b.box[3]) / 2 - oz) * S + 4 * k,
        t = short(b).replace(/ (Hall|Lodge)$/, ''),
        w = x.measureText(t).width / 2 + 3 * k;
      if (used.some((u) => Math.abs(u[0] - cx) < u[2] + w && Math.abs(u[1] - cy) < 15 * k)) continue;
      used.push([cx, cy, w]);
      x.strokeText(t, cx, cy);
      x.fillText(t, cx, cy);
    }
    arrow(x, (me.x - ox) * S, (me.z - oz) * S, 11 * k);
  };
  const arrow = (x, a, b, s) => {
    x.save();
    x.translate(a, b);
    x.rotate(-me.yaw);
    x.beginPath();
    x.moveTo(0, -s);
    x.lineTo(s * 0.7, s * 0.8);
    x.lineTo(0, s * 0.4);
    x.lineTo(-s * 0.7, s * 0.8);
    x.closePath();
    x.fillStyle = '#f2b51d';
    x.strokeStyle = '#1d1b18';
    x.lineWidth = s * 0.2;
    x.stroke();
    x.fill();
    x.restore();
  };
  const openMap = () => {
      document.exitPointerLock?.();
      $('map').hidden = false;
      pick(me.b && sorted.includes(me.b) ? me.b : sel);
      $('mapX').focus();
    },
    closeMap = () => {
      $('map').hidden = true;
      V.focus();
    };
  $('mapBtn').onclick = $('mini').onclick = openMap;
  $('mapX').onclick = closeMap;
  $('find').onchange = (e) => pick(byKey(e.target.value));
  $('mapC').onclick = (e) => {
    const r = $('mapC').getBoundingClientRect(),
      x = view.ox + (e.clientX - r.left) / view.S,
      z = view.oz + (e.clientY - r.top) / view.S;
    let best = null,
      bd = 9;
    for (const b of sorted)
      for (const p of b.data.parts) {
        const d = inPoly(x, z, p.p) ? 0 : edgeDist(x, z, p.p);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    if (best) pick(best);
  };
  $('bGo').onclick = () => {
    closeMap();
    if (tour >= 0) {
      tour = -1;
      $('tour').hidden = true;
    }
    jump(() => {
      const [x, z, y] = door(sel);
      const q = pushOut(x, z, ground.sample(x, z));
      place(q[0], q[1], y, null, 0.08);
      begin();
    });
  };
  $('rGo').onclick = () => {
    closeMap();
    if (tour >= 0) {
      tour = -1;
      $('tour').hidden = true;
    }
    const r = sel.rooms[$('room').value];
    jump(() => {
      const q = pushOut(r.c[0] + r.dv[0] * 1.05, r.c[1] + r.dv[1] * 1.05, r.y);
      place(q[0], q[1], Math.atan2(-r.dv[0], -r.dv[1]), r.y + 0.3, -0.06);
      begin();
    });
  };
  $('season').onchange = (e) => {
    season = e.target.value;
    setSeason();
    V.focus();
  };
  $('time').onchange = (e) => {
    time = e.target.value;
    light();
    V.focus();
  };
  const mc = $('mini').getContext('2d'),
    base = document.createElement('canvas');
  {
    base.width = 1300;
    base.height = 1480;
    drawMap(base.getContext('2d'), 2, EXT.x0, EXT.z0);
  }
  const mini = () => {
    const s = 170,
      k = 1.5;
    mc.fillStyle = '#9bb374';
    mc.fillRect(0, 0, 340, 340);
    mc.drawImage(base, (me.x - EXT.x0) * 2 - s / k, (me.z - EXT.z0) * 2 - s / k, 340 / k, 340 / k, 0, 0, 340, 340);
    arrow(mc, 170, 170, 17);
  };

  const where = () => {
    let t = 'Campus',
      s = '';
    if (me.b) {
      const q = roomAt(me.b, me.x, me.z, me.y);
      t = me.b.name;
      s = me.b.n > 1 ? FL[q.floor] : 'Inside';
      if (me.b.spec.arch && Math.abs(me.x - me.b.spec.arch.x) < 2.3 && q.floor === 0) s = 'Delmar Archway';
      else if (q.room)
        s +=
          ', ' +
          (q.room.num && !/^K/.test(q.room.num) && 'sdt'.includes(q.room.type) ? `room ${parseInt(q.room.num)}` : roomName(q.room).toLowerCase());
    } else {
      let bd = 14,
        b = null;
      for (const q of sorted) {
        let d = boxD(q, me.x, me.z);
        if (d < bd) {
          d = Math.min(...q.data.parts.map((p) => edgeDist(me.x, me.z, p.p)));
          if (d < bd) {
            bd = d;
            b = q;
          }
        }
      }
      if (b) {
        t = b.name;
        s = b.enter ? 'Go in through any door' : 'Outside only';
      } else {
        let r = null,
          rd = 9;
        for (const w of D.ways)
          if (w.n)
            for (let i = 1; i < w.p.length; i++) {
              const d = segDist(me.x, me.z, ...w.p[i - 1], ...w.p[i]);
              if (d < rd) {
                rd = d;
                r = w.n;
              }
            }
        if (r) t = r;
        else if (me.x > -300 && me.x < -45 && me.z > -85 && me.z < 0) t = 'Oak grove';
        else if (me.x > -200 && me.x < -45 && me.z > -240 && me.z < -120) t = 'Residential quad';
        else if (
          inPoly(me.x, me.z, [
            [-219, 13],
            [-170, 13],
            [-170, 122],
            [-219, 122],
          ])
        )
          t = 'Quinby Quadrangle';
        s = 'The College of Wooster';
      }
    }
    $('pName').textContent = t;
    $('pSub').textContent = s;
  };

  // --- Loop ---
  const size = () => {
    const w = innerWidth,
      h = innerHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w < h ? 78 : 66;
    cam.updateProjectionMatrix();
    drawBig();
  };
  addEventListener('resize', size);
  const WARM = new THREE.Color('#fff0da'),
    WARM2 = new THREE.Color('#c2ab8c');
  let last = performance.now(),
    acc = 0,
    slow = 0,
    orbit = 0,
    inK = 0;
  const step = (dt) => {
    if (playing && $('map').hidden) {
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - (stick ? stick.dy : 0),
        s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (stick ? stick.dx : 0),
        turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
      me.yaw += turn * 1.9 * dt;
      const l = Math.max(1, Math.hypot(f, s)),
        sp = keys.ShiftLeft || keys.ShiftRight ? 7.5 : me.b ? 2.7 : 3.6,
        sn = Math.sin(me.yaw),
        cs = Math.cos(me.yaw),
        wx = ((-sn * f + cs * s) / l) * sp,
        wz = ((-cs * f - sn * s) / l) * sp,
        a = 1 - Math.exp(-dt * 11);
      me.vx += (wx - me.vx) * a;
      me.vz += (wz - me.vz) * a;
      if (Math.hypot(me.vx, me.vz) > 0.02) move(me.vx * dt, me.vz * dt);
      me.bob += Math.hypot(me.vx, me.vz) * dt;
    }
  };
  const frameFn = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    const raw = now - last;
    last = now;
    U.uT.value += dt;
    step(dt);
    if (playing) {
      cam.position.set(
        me.x,
        (cam.userData.y =
          cam.userData.y == null || Math.abs(cam.userData.y - me.y) > 1.2 ? me.y : cam.userData.y + (me.y - cam.userData.y) * Math.min(1, dt * 14)) +
          EYE +
          (calm ? 0 : Math.sin(me.bob * 4.4) * 0.018),
        me.z,
      );
      cam.rotation.set(me.pitch, me.yaw, 0);
    } else {
      orbit += dt * (calm ? 0 : 0.02);
      const a = 0.42 + Math.sin(orbit) * 0.3,
        R2 = 78;
      cam.position.set(-195 + Math.sin(a) * R2, ground.sample(-195, 60) + 13, 8 + Math.cos(a) * R2);
      cam.lookAt(-206, 341, 6);
      me.x = -195.4;
      me.z = 40;
    }
    const px = cam.position.x,
      pz = cam.position.z;
    if (Math.hypot(px - tx, pz - tz) > 9) {
      tx = px;
      tz = pz;
      trees.update(px, pz);
    }
    if (!coarse && blades.visible) blades.userData.update(px, pz);
    const g = 4,
      sx = Math.round((px - Math.sin(cam.rotation.y) * 26) / g) * g,
      sz = Math.round((pz - Math.cos(cam.rotation.y) * 26) / g) * g,
      sy = playing ? me.y : 334;
    sun.target.position.set(sx, sy, sz);
    sun.position.set(sx, sy, sz).addScaledVector(U.uSun.value, 190);
    inK +=
      ((me.b && playing && !(me.b.spec.arch && Math.abs(me.x - me.b.spec.arch.x) < 2.4) ? 1 : me.b && playing ? 0.7 : 0) - inK) * Math.min(1, dt * 4);
    hemi.intensity = hemi.userData.i * (1 + inK * (time === 'night' ? 2.2 : 0.75));
    hemi.color.set(TIMES[time].hs).lerp(WARM, inK);
    hemi.groundColor.set(season === 'winter' ? '#b9c0ca' : TIMES[time].hg).lerp(WARM2, inK);
    scene.environmentIntensity = (time === 'night' ? 0.5 : 0.8) * (1 - inK * 0.72);
    room.intensity = inK * (time === 'night' ? 9 : 5);
    room.position.set(px, cam.position.y + 0.75, pz);
    for (const d of doors) {
      const o = Math.abs(d.y - me.y) < 2.2 && Math.hypot(d.x - px, d.z - pz) < 3.4 ? 1 : 0;
      if (d.t !== o) {
        d.t += Math.sign(o - d.t) * Math.min(Math.abs(o - d.t), dt * 2.6);
        d.g.rotation.y = d.a + d.sg * -1.5 * d.t * d.t * (3 - 2 * d.t) * -1;
      }
    }
    const t = U.uT.value;
    for (const f of props.flags) {
      const p = f.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, (Math.sin(p.getX(i) * 2.6 - t * 5) * 0.16 * (p.getX(i) + 1.3)) / 2);
      p.needsUpdate = true;
    }
    for (const q of props.sq) {
      const s = q.userData,
        d = Math.hypot(s.tx - s.x, s.tz - s.z);
      s.t -= dt;
      if (d > 0.15) {
        const v = Math.min(d, dt * 3.4);
        s.x += ((s.tx - s.x) / d) * v;
        s.z += ((s.tz - s.z) / d) * v;
        q.rotation.y = Math.atan2(-(s.tz - s.z), s.tx - s.x);
        q.position.set(s.x, ground.sample(s.x, s.z) + Math.abs(Math.sin(t * 13 + s.hx)) * 0.09, s.z);
      } else if (s.t < 0 || Math.hypot(px - s.x, pz - s.z) < 3) {
        s.t = 2 + Math.random() * 6;
        const a = Math.random() * 6.3,
          r = 3 + Math.random() * 9,
          x = s.hx + Math.cos(a) * r,
          z = s.hz + Math.sin(a) * r;
        if (isGrass(x, z) && !inFoot(x, z)) {
          s.tx = x;
          s.tz = z;
        }
      }
    }
    if (time === 'night') {
      const L = props.lamps.map((l) => [Math.hypot(l[0] - px, l[2] - pz), l]).sort((a, b) => a[0] - b[0]);
      lampL.forEach((l, i) => {
        const q = L[i][1];
        l.position.set(q[0], q[1] + 3.6, q[2]);
        l.intensity = 34;
      });
    } else for (const l of lampL) l.intensity = 0;
    if (snow.visible) {
      snow.position.set(px - 20, cam.position.y - 14, pz - 20);
      snow.visible = true;
      const p = snow.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * (1.1 + (i % 5) * 0.16);
        if (y < 0) y += 40;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }
    snow.material.opacity = me.b && playing ? 0 : 0.85;
    if ((acc += dt) > 0.2) {
      acc = 0;
      if (playing) {
        interiors(me.x, me.z);
        where();
        mini();
      }
    }
    if (raw > 34 && raw < 400 && playing) {
      if (++slow > 50 && ratio > 0.8) {
        slow = 0;
        ratio *= 0.85;
        renderer.setPixelRatio(ratio);
        size();
      }
    } else slow = Math.max(0, slow - 1);
    renderer.render(scene, cam);
    requestAnimationFrame(frameFn);
  };
  light();
  setSeason();
  size();
  if (saved?.x != null) {
    season = $('season').value = saved.season;
    time = $('time').value = saved.time;
    setSeason();
    place(saved.x, saved.z, saved.yaw, saved.y + 0.3, saved.pitch);
    begin();
  }
  window.claude?.hot?.snapshot?.(() => (playing ? { x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, season, time } : {}));
  requestAnimationFrame(frameFn);
  say('Start walking');
  $('go').disabled = $('tourBtn').disabled = false;
  $('go').focus({ preventScroll: true });
  window.campus = {
    me,
    place,
    list,
    byKey,
    cam,
    scene,
    renderer,
    move,
    standing,
    pushOut,
    begin,
    goStop,
    door,
    ground,
    set: (s, t) => {
      season = s;
      time = t;
      setSeason();
    },
    step,
    keys,
    STOPS,
    STOPSn: STOPS.length,
  };
}
const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => boot(d));
else boot(hot?.data);
