import * as THREE from 'three';
import { B, DORMS } from './plans.js';
import { layout, roomAt, roomName, numOf, FL } from './layout.js';
import { openings, exterior, houses } from './exterior.js';
import { buildOld, level, oldHouses } from './old-houses.js';
import { sound } from './sound.js';
import { styleOf } from './interior-kit.js';
import { planWalls } from './library-plans.js';
import { colliders, interiorSteps, dropInterior, prepareInteriors } from './interior.js';
import { materials as roomMaterials } from './interior-textures.js';
import { inPoly, edgeDist, segDist } from './geo.js';
import * as T from './textures.js';
import * as W from './world.js';
import { createCollision } from './collide.js';
import { createPlayer } from './player.js';
import { createTour } from './tour.js';
import { trees as plantTrees, SHRUB } from './trees.js';
import { G, scenery, sunlight, settle } from './render.js';
import { joinNear, batchParts } from './batch.js';
import { skyLight, skyUniforms } from './sky.js';
import { streamer } from './stream.js';
import { createClimb } from './climb.js';
import { loadEast, joinLand, eastMesh } from './sports/land.js';
import { rain, another } from './weather.js';
import { fields, neutralEdge } from './sports/fields.js';
import { TRACK_EDGE } from './sports/places.js';
import { createBuggy } from './buggy.js';
import { createSports } from './sports/index.js';
import { createStudents } from './students.js';

const $ = (i) => document.getElementById(i),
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
    if (!r.ok) throw new Error('campus.json ' + r.status);
    D = await r.json();
    await loadEast(D);
  } catch (e) {
    if (!window.again?.()) say('Could not load the campus. Reload to retry.');
    throw e;
  }
  say('Raising buildings…');
  await pause();

  let renderer;
  try {
    // An opaque canvas: three.js always asks for alpha, and soft leaf edges would then let the page show through.
    const want = { alpha: false, antialias: true, stencil: false, powerPreference: 'high-performance' };
    const context = $('view').getContext('webgl2', want);
    if (!context) throw new Error('no WebGL 2');
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), context, ...want });
  } catch (e) {
    say('This browser cannot show 3D graphics.');
    return;
  }
  renderer.debug.checkShaderErrors = false; // asking for them makes the browser wait for the graphics card
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // filtering happens in render.js
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Sharpness: as high as this computer can draw at 60 frames a second, see sharpen()
  const most = () => Math.min(devicePixelRatio, coarse ? 1.4 : 1.55, Math.sqrt(4.6e6 / (innerWidth * innerHeight))),
    least = () => Math.min(0.9, most());
  let ratio = most();
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(66, 1, 0.08, 2600);
  cam.rotation.order = 'YXZ';
  cam.layers.enable(1);
  scene.fog = new THREE.FogExp2(0xffffff, 0.0011);

  // --- Buildings ---
  const old = oldHouses(D), // the student houses, which come with their own outside
    list = D.b.filter((b) => !b.h).map(layout),
    every = [...list, ...old]; // all you can walk into
  for (const b of list) {
    b.doors = [];
    b.ramps = [];
    openings(b);
  }
  const ground = W.terrain(D.t, list);
  ground.carve();
  joinLand(ground, D);
  level(old, ground);
  const U = {
    uT: { value: 0 },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSnow: { value: 0 },
    uFall: { value: 0 },
    uWet: { value: 0 },
  };
  skyUniforms(U);
  const tb = T.brick(),
    bump = T.brickBump(),
    ts = T.stone(),
    tsh = T.shingle(),
    seam = T.seam();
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

  // --- Collision ---
  const bbox = (b) => {
    const X = b.data.parts.flatMap((p) => p.p.map((q) => q[0])),
      Z = b.data.parts.flatMap((p) => p.p.map((q) => q[1]));
    return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
  };
  for (const b of list) b.box = bbox(b);
  const boxD = (b, x, z) => Math.hypot(Math.max(b.box[0] - x, 0, x - b.box[2]), Math.max(b.box[1] - z, 0, z - b.box[3])),
    collide = createCollision(ground, every, boxD),
    { solid, pin, gate, standing, pushOut } = collide;
  for (const b of list) {
    const next = list.filter((q) => q !== b && q.box[0] < b.box[2] + 1 && q.box[2] > b.box[0] - 1 && q.box[1] < b.box[3] + 1 && q.box[3] > b.box[1] - 1);
    for (const s of b.segs) {
      // no window looks straight into the wall of the building next door
      s.open = s.open.filter((o) => {
        const x = s.a[0] + s.d[0] * o.u + s.n[0] * 0.8,
          z = s.a[1] + s.d[1] * o.u + s.n[1] * 0.8;
        return o.type !== 'win' || !next.some((q) => q.data.parts.some((p) => p.e > o.y1 && inPoly(x, z, p.p)));
      });
      // where the hillside covers the wall there is no window
      if (b.spec.dig || b.low)
        s.open = s.open.filter((o) => {
          if (!b.spec.dig && o.floor >= 0) return true;
          const x = s.a[0] + s.d[0] * o.u + s.n[0] * 0.5,
            z = s.a[1] + s.d[1] * o.u + s.n[1] * 0.5;
          return o.type !== 'win' || ((o.floor < 0 ? (o.well = ground.sample(x, z) > o.y0 + 0.05) || 1 : ground.sample(x, z) < o.y0 + 0.5) && !b.data.parts.some((p) => !p.open && !p.annex && inPoly(x, z, p.p)));
        });
      // outside walls, with gaps where you can walk through
      if (s.y0 != null) {
        const top = s.y1;
        let u = 0;
        const Q = (u) => [s.a[0] + s.d[0] * u, s.a[1] + s.d[1] * u];
        for (const o of s.open) {
          if (o.type !== 'gap') continue;
          solid(...Q(u), ...Q(o.u - o.w / 2), s.y0, top);
          u = o.u + o.w / 2;
        }
        solid(...Q(u), ...s.b, s.y0, top);
        continue;
      }
      if (b.plan || b.spec.dig) {
        planWalls(s, solid);
        continue;
      }
      const P = (u) => [s.a[0] + s.d[0] * u, s.a[1] + s.d[1] * u];
      const n = b.enter ? s.n : null; // you walk on the inner side of these
      let u = 0;
      for (const o of s.open)
        if (o.type !== 'win' && !o.closed && b.enter) {
          solid(...P(u), ...P(o.u - o.w / 2 + 0.05), -1e3, s.y1, n);
          solid(...P(o.u - o.w / 2), ...P(o.u + o.w / 2), o.y1 - 0.3, s.y1);
          if (b.low && !o.deep) solid(...P(o.u - o.w / 2), ...P(o.u + o.w / 2), -1e3, b.f0 - b.h + 1); // no way out through the basement wall
          u = o.u + o.w / 2 - 0.05;
        }
      solid(...P(u), ...P(s.L), -1e3, s.y1, n);
    }
  }
  for (const b of old) for (const s of b.segs) if (s.y0 == null) planWalls(s, solid);
  for (const b of D.b) if (b.h && !b.old) for (const w of b.w) if (w[4] == null) solid(w[0], w[1], w[2], w[3], -1e3, 1e3);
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
  const yard = buildOld(old, ground.sample);
  for (const b of every) {
    const M = b.old ? {} : exterior(b, ground.sample),
      flat = !/^#(5|6|7d3|7d4|7a|4|8e|92|a4)/.test(b.spec.roof) || b.key === 'mcgaw';
    for (const k in M)
      if (!M[k].empty) {
        const g = mesh(M[k], k === 'roof' ? (flat ? mat.flat : mat.roof) : mat[k], k !== 'glass' && k !== 'lit');
        campus.add(g);
        if (b.box && k !== 'glass' && k !== 'lit' && k !== 'floor') (b.skin ||= []).push(g);
      }
    for (const q of b.solids) solid(...q.slice(0, 4), q[4] ?? -1e3, q[5] ?? 1e3);
    if (b.enter) colliders(b, solid);
    for (const q of b.cellar?.walls || []) solid(...q);
    const leafM = b.spec.doorColor ? std({ color: b.spec.doorColor, vertexColors: false, roughness: 0.55 }) : doorM;
    for (const o of [...b.doors, ...(b.cellar?.doors || [])]) {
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
        doors.push({ g, a, sg, b, n: s.n, x: s.a[0] + s.d[0] * o.u, z: s.a[1] + s.d[1] * o.u, y: o.y0, low: o.low, t: 0, hold: 0 });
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
        D.b.filter((b) => b.h && !b.old),
        ground.sample,
        D.ways,
      ),
      Q = yard;
    campus.add(mesh(M.wall, wallM), mesh(M.roof, mat.roof), mesh(M.glass, mat.glass, false));
    campus.add(mesh(Q.wall, wallM), mesh(Q.roof, mat.roof), mesh(Q.glass, mat.glass, false), mesh(Q.paint, mat.dark), mesh(Q.brick, mat.brick));
  }

  // --- Ground, trees, props ---
  scenery(campus);
  joinNear(campus);
  for (const d of doors) d.g.traverse((o) => o.layers.set(0));
  // all doors in a few batches; the wooden ones differ only in colour
  const leaf = std({ vertexColors: false, roughness: 0.55 }),
    swing = batchParts(campus, doors.map((d) => d.g), (m) => (m === metal || m === glassDoor || m === mat.glassy ? { material: m } : { material: leaf, color: m.color }));
  say('Planting trees…');
  await pause();
  const big = Math.min(4.76, (renderer.capabilities.maxTextureSize >= 8192 && !coarse ? 5100 : 4000) / ground.d),
    mask = W.paint(D, ground, big),
    land = ground.mesh(W.groundMaterial(mask, ground, U));
  eastMesh(D, ground, land, U, coarse);
  scene.add(land);
  const lowC = W.paint(D, ground, 2),
    lowD = lowC.getContext('2d').getImageData(0, 0, lowC.width, lowC.height).data;
  const fieldsBox = D.areas.filter((a) => /football|soccer/.test(a.k) || a.n === 'Cindy Barr Field').map((a) => a.p).concat([ground.edge, TRACK_EDGE]);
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
  D.old = old;
  const props = W.props(D, ground, list, isGrass, U);
  const tl = D.trees.filter((t) => doorClear(t[0], t[1]) && !(Math.abs(t[0] + 195.4) < 3.4 && t[1] > 14 && t[1] < 122)),
    { beds, shrubs } = W.planting(list, isGrass, SHRUB),
    trees = plantTrees(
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
      [...shrubs.filter((s) => !list.some((b) => b.data.parts.some((p) => inPoly(s[0], s[1], p.p)))), ...W.horizon(ground).filter((t) => !ground.over(t[0], t[1]))],
      ground,
      U,
      renderer,
      coarse,
    );
  scene.add(trees.group);
  for (const t of trees.data) pin(t.x, t.z, 0.14 + t.h * 0.011);
  scenery(props.G);
  for (const q of props.sq) q.layers.set(0);
  scene.add(props.G);
  for (const s of props.solids) pin(...s);
  const inFoot = (x, z) => nearB(x, z, 0.3),
    footprints = D.b.flatMap((b) => b.parts.map((p) => p.p)),
    blades = W.grass(U, ground, W.lawnMask(lowC, ground, [...footprints, ...fieldsBox]), coarse);
  scene.add(blades);
  G.wHgt.value = ground.texture();
  G.wLamp.value.w = 320;
  G.wBox.value.set(ground.x0, ground.z0, 1 / ground.w, 1 / ground.d);
  G.wSite.value = W.siteMap(ground, footprints, trees.data, props.lamps, beds, isGrass);
  neutralEdge(G.wSite.value);
  const grounds = fields({ D, ground, U, collide, scene });

  Object.entries({ campus, land, trees: trees.group, props: props.G, blades }).forEach(([k, o]) => (o.name = k));

  // --- Light: see render.js and sky.js ---
  const sunny = sunlight(renderer, scene, [ground.x0, ground.z0, ground.w, ground.d], coarse, trees.casters),
    sky = skyLight(renderer, scene, U, sunny.sun, coarse);
  let time = 'day',
    season = 'summer',
    weather = 'clear',
    change = 0; // seconds until the weather changes by itself, if it does
  const drops = rain(scene, U, coarse);
  const light = () => {
    const t = sky.set(time, season, weather);
    sunny.reset(U.uSun.value);
    props.glow.emissiveIntensity = t.lamp;
    grounds.light(time);
    mat.lit.emissiveIntensity = t.win;
  };
  const setSeason = () => {
    U.uSnow.value = season === 'winter' ? 1 : 0;
    U.uFall.value = season === 'fall' ? 1 : 0;
    trees.season(season);
    blades.visible = season !== 'winter';
    tx = 1e9;
    snow.visible = season === 'winter' && weather === 'wet';
    $('weather').options[2].textContent = season === 'winter' ? 'Snow' : 'Rain';
    drops.visible = season !== 'winter' && weather === 'wet';
    U.uWet.value = drops.visible ? 1 : 0;
    light();
  };
  // null: it changes by itself
  const setWeather = (w) => {
    change = w ? 0 : 100;
    weather = w || another(season, weather);
    setSeason();
  };
  const snow = (() => {
    const g = new THREE.BufferGeometry(),
      N = 2600,
      p = new Float32Array(N * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random() * 40;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: 0.055, transparent: true, opacity: 0.85, depthWrite: false }));
    m.material.onBeforeCompile = (q) => {
      q.fragmentShader = q.fragmentShader.replace('#include <map_particle_fragment>', 'float d=length(gl_PointCoord-.5); if(d>.5) discard; diffuseColor.a*=1.-d*1.5;');
    };
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  })();

  // --- Interiors come and go with distance ---
  // Carts take the steps in front of the doors, but not from the side
  for (const b of every)
    for (const r of b.ramps) {
      const at = (u, v) => [r.c[0] + r.d[0] * u + r.n[0] * v, r.c[1] + r.d[1] * u + r.n[1] * v],
        P = [at(-r.w, 0), at(-r.w, r.land + r.run), at(r.w, r.land + r.run), at(r.w, 0)];
      for (const i of [0, 2]) gate(...P[i], ...P[i + 1]);
    }
  // Send each storey to the graphics card in its own frame, before it is needed.
  const finish = function* (b, G) {
    b.mesh = scenery(G);
    G.visible = false;
    scene.add(G);
    for (const s of G.children) {
      for (const o of G.children) o.visible = o === s;
      s.traverse((q) => (q.frustumCulled = false));
      G.visible = true;
      yield 'frame';
      s.traverse((q) => (q.frustumCulled = true));
    }
    G.visible = false;
    for (const o of G.children) o.visible = true;
  };
  const drop = (b) => {
    dropInterior(b.mesh);
    b.mesh = null;
  };
  const halls = streamer({
    list: every,
    scene,
    dist: boxD,
    open: interiorSteps,
    finish,
    drop,
    changed: () => sunny.touch(),
    keep: coarse ? 4 : 12,
  });

  // --- What is underfoot, for the sound of steps ---
  const FLOOR = { carpet: 'carpet', greycarpet: 'carpet', darkvct: 'tile', tile: 'tile', terrazzo: 'tile', grey: 'tile', vct: 'tile' };
  const surface = (x, z, p) => {
    if (p.b) {
      const r = roomAt(p.b, x, z, p.y).room,
        s = styleOf(p.b);
      if (r && 'bUVXS'.includes(r.type)) return 'tile';
      const k = r ? s.floor : (s.hall ?? s.floor);
      return FLOOR[k] || (/carpet/.test(k) ? 'carpet' : 'wood');
    }
    if (inPoly(x, z, TRACK_EDGE) && !D.areas.some((q) => /football/.test(q.k) && inPoly(x, z, q.p))) return 'track';
    if (fieldsBox.some((q) => inPoly(x, z, q))) return season === 'winter' ? 'snow' : 'grass';
    if (!isGrass(x, z) || Math.abs(p.y - ground.sample(x, z)) > 0.08) return 'stone';
    return season === 'winter' ? 'snow' : season === 'fall' && near(x, z) ? 'leaves' : 'grass';
  };
  let atX = 1e9,
    atZ = 0,
    trunks = 0;
  // Trees within 14 m; looked up again after a few steps
  const near = (x, z) => {
    if (Math.hypot(x - atX, z - atZ) > 4) {
      atX = x;
      atZ = z;
      trunks = 0;
      for (const t of trees.data) if (Math.abs(t.x - x) < 14 && Math.abs(t.z - z) < 14) trunks++;
    }
    return trunks;
  };

  // --- Player ---
  let tx = 1e9, // where the trees were last sorted from, and which way you looked
    tz = 0,
    ta = 0,
    tw = 0;
  const TURN = 0.3;
  const player = createPlayer({
      scene,
      cam,
      ground,
      collide,
      coarse,
      calm,
      isNight: () => time === 'night',
      surface,
      air: (p) => ({ season, time, rain: U.uWet.value > 0, quiet: /lib/.test(p.b?.key), cafe: p.b?.cellar && p.y < p.b.f0 - 1.1 && Math.hypot(p.x + 195.4, p.z - 9) < 11 ? [-192, 8.5] : null, trees: p.b ? 0 : Math.min(1, near(p.x, p.z) / 7) }),
      onTeleport: (x, z) => {
        halls.now(x, z);
        tx = 1e9;
      },
    }),
    { me, place, jump, begin } = player,
    students = createStudents({ scene, cam, ways: D.ways, ground, collide, list, doors: doors.filter((d) => !d.low && !d.b.old), benches: props.benches, isGrass, me, carts: player.carts.list, coarse, when: () => [season, time, U.uWet.value > 0], sun: () => U.uSun.value, posing: () => !player.playing || !$('look').hidden }),
    V = $('view'),
    byKey = (k) => list.find((b) => b.key === k) || old.find((b) => b.key === k);
  player.setPeople(students);
  const door = (b) => {
    if (b.front) return b.front;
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

  const tour = createTour({ player, ground, byKey }),
    sports = createSports({ player, ground, collide, scene, cam, trees: trees.data, coarse, calm, winter: () => season === 'winter', night: () => time === 'night', students, list, isGrass, wet: () => U.uWet.value > 0, season: () => season, dark: () => window.campus?.set(season, 'night', 'clear') });
  const climb = createClimb({ scene, me, list: every, boxD, collide, ground, sound, coarse, onOut: player.out });
  player.setClimb(climb.offer);
  const buggy = createBuggy({ scene, ground, me, students, night: () => time === 'night' });
  $('go').onclick = () =>
    jump(() => {
      place(-195.4, 96, 0, null, 0.06);
      begin();
    });
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !$('map').hidden) return closeMap();
    if (e.code === 'Escape' && !$('clubs').hidden) return showClubs(false);
    if (e.code === 'KeyL' && !e.metaKey && !e.ctrlKey && !e.altKey && player.playing && $('look').hidden && $('map').hidden && $('help').hidden && !/SELECT|INPUT/.test(e.target.tagName)) return showClubs($('clubs').hidden);
    if (e.code === 'KeyM' && player.playing && $('look').hidden && $('clubs').hidden && !/SELECT|INPUT/.test(e.target.tagName)) $('map').hidden ? openMap() : closeMap();
  });

  // --- Map ---
  const EXT = { x0: -350, x1: 300, z0: -440, z1: 330, x2: 795 }, // up to x2 with the courts and the western half of the golf course
    COURSE = { x0: 380, x1: 1180, z0: -340, z1: 460 }, // the whole golf course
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
      sports.paint(c, path, S);
      c.fillStyle = 'rgba(70,104,52,.5)';
      for (const t of trees.data) {
        c.beginPath();
        c.arc(X(t.x), Z(t.z), t.r * S * 0.8, 0, 7);
        c.fill();
      }
      c.fillStyle = '#cbbfa8';
      for (const b of D.b)
        if (b.h) {
          c.fillStyle = !b.old ? '#cbbfa8' : sel?.data === b ? '#f2b51d' : '#b98f6b';
          for (const p of b.old ? b.parts : [b.parts[0]]) {
            path(p.p);
            c.fill();
          }
        }
      for (const b of list) {
        c.fillStyle = b === sel ? '#f2b51d' : DORMS.includes(b.key) ? '#8c3b2c' : b.enter ? '#3b4a5f' : '#8b8171';
        for (const p of b.data.parts) {
          path(p.p);
          c.fill();
        }
      }
    };
  const sorted = [...list, ...old].filter((b) => !['power', 'stand'].includes(b.key)),
    short = (b) =>
      b.name
        .replace(/ \(.*| in Frick Hall| \/ .*/g, '')
        .replace('Ruth W. Williams Hall of Life Science', 'Williams Hall')
        .replace(' Student Wellness Center', ' Wellness Center');
  let sel = byKey('kauke'),
    view;
  const groups = [
    ['Residence halls you can enter', (b) => DORMS.includes(b.key)],
    ['Student houses you can enter', (b) => b.old],
    ['Other buildings you can enter', (b) => b.enter && !b.old && !DORMS.includes(b.key)],
    ['Outside only', (b) => !b.enter],
  ];
  for (const [t, f] of groups) {
    const g = document.createElement('optgroup');
    g.label = t;
    for (const b of sorted.filter(f).sort((p, q) => p.name.localeCompare(q.name))) g.append(new Option(b.name, b.key));
    $('find').append(g);
  }
  {
    const g = document.createElement('optgroup');
    g.label = 'Sports and clubs';
    for (const v of sports.venues) g.append(new Option(v.name, v.key));
    $('find').prepend(g);
  }
  const food = list.flatMap((b) => b.cellar?.go || []);
  {
    const g = document.createElement('optgroup');
    g.label = 'Café and bar';
    for (const v of food) g.append(new Option(v.name, v.key));
    $('find').prepend(g);
  }
  const pick = (b) => {
    sel = b;
    $('find').value = b.key;
    $('bName').textContent = b.name;
    $('bNote').textContent = (b.spec.year && b.key !== 'kauke' ? `Built ${b.spec.year}. ` : '') + (b.spec.note || '');
    $('bGo').textContent = b.go || 'Go to the door';
    $('bSrc').textContent = b.src
      ? b.src
      : !b.enter
      ? 'The outside is measured. The inside is not modelled.'
      : b.spec.approx
        ? 'The outside is measured. No floor plan is published for this one, so the inside is an impression.'
        : 'Rooms follow the published floor plan. Furniture and wall colours are typical, not exact.';
    const R = b.spec.approx ? [] : b.rooms.filter((r) => ('sdtLKDGQ'.includes(r.type) || r.flat) && r.num);
    $('roomRow').hidden = !R.length;
    $('room').replaceChildren(
      ...R.sort((p, q) => parseInt(p.num) - parseInt(q.num)).map(
        (r) => new Option(`${numOf(r.num)} · ${r.name || roomName(r).toLowerCase()}`, b.rooms.indexOf(r)),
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
    // the whole width if it fits well; on a phone the part you are looking at
    const golf = sel.key === 'golf' || me.x > EXT.x2,
      Z = golf ? COURSE : EXT,
      fit = (a, b) => Math.min(c.width / (b - a), c.height / (Z.z1 - Z.z0)),
      all = fit(EXT.x0, EXT.x2) > fit(EXT.x0, EXT.x1) * 0.62,
      east = !all && sel.box[0] > EXT.x1,
      x0 = golf ? COURSE.x0 : east ? EXT.x2 - (EXT.x1 - EXT.x0) : EXT.x0,
      x1 = golf ? COURSE.x1 : all || east ? EXT.x2 : EXT.x1,
      S = fit(x0, x1),
      ox = (x0 + x1) / 2 - c.width / S / 2,
      oz = (Z.z0 + Z.z1) / 2 - c.height / S / 2,
      x = c.getContext('2d');
    view = { S: S / k, ox, oz };
    drawMap(x, S, ox, oz, null, sel);
    x.textAlign = 'center';
    x.font = `600 ${12.5 * k}px sans-serif`;
    x.lineWidth = 3.5 * k;
    x.strokeStyle = 'rgba(255,252,243,.92)';
    x.fillStyle = '#1d1b18';
    const used = [];
    for (const b of [sel, ...sports.venues.filter((q) => q !== sel), ...sorted.filter((q) => q !== sel && (DORMS.includes(q.key) || q.enter)), ...sorted.filter((q) => !q.enter)]) {
      const cx = ((b.box[0] + b.box[2]) / 2 - ox) * S,
        cy = ((b.box[1] + b.box[3]) / 2 - oz) * S + 4 * k,
        t = short(b).replace(/ (Hall|Lodge)$/, ''),
        w = x.measureText(t).width / 2 + 3 * k;
      if (used.some((u) => Math.abs(u[0] - cx) < u[2] + w && Math.abs(u[1] - cy) < 15 * k)) continue;
      used.push([cx, cy, w]);
      x.strokeText(t, cx, cy);
      x.fillText(t, cx, cy);
    }
    cartMarks(x, S, ox, oz, 5 * k);
    arrow(x, (me.x - ox) * S, (me.z - oz) * S, 11 * k);
  };
  const cartMarks = (x, S, ox, oz, s) => {
    for (const c of player.carts.list) {
      if (c === me.cart) continue;
      const a = (c.x - ox) * S,
        b = (c.z - oz) * S;
      x.fillStyle = '#1d1b18';
      x.fillRect(a - s, b - s, s * 2, s * 2);
      x.fillStyle = c.bike ? '#e2683c' : c.scooter ? '#3fb6c6' : '#f2b51d';
      x.fillRect(a - s * 0.7, b - s * 0.7, s * 1.4, s * 1.4);
    }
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
      player.release();
      $('map').hidden = false;
      player.refresh();
      pick(me.b && sorted.includes(me.b) ? me.b : sel);
      $('mapX').focus();
    },
    closeMap = () => {
      $('map').hidden = true;
      player.refresh();
      V.focus();
    };
  $('mapBtn').onclick = $('mini').onclick = openMap;
  $('mapX').onclick = closeMap;
  $('find').onchange = (e) => pick(byKey(e.target.value) || [...food, ...sports.venues].find((v) => v.key === e.target.value));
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
    best ||= sports.venues.find((v) => Math.hypot(v.mark[0] - x, v.mark[1] - z) < (v.key === 'golf' ? 190 : 55));
    if (best) pick(best);
  };
  // Go to the place that is chosen: a door, a sport or a club
  const goTo = () => {
    tour.close();
    sports.stop();
    jump(() => {
      // some things belong to a season or to the night
      for (const [id, want, is] of [['season', sel.cold ? 'winter' : sel.season || (sel.night && season === 'winter' && 'fall'), season], ['time', sel.night ? 'night' : sel.day && time === 'night' && 'day', time]])
        if (want && want !== is) {
          $(id).value = want;
          $(id).onchange({ target: $(id) });
        }
      const [x, z, y] = sel.venue ? sel.at : door(sel);
      const q = pushOut(x, z, sel.y ?? ground.sample(x, z));
      place(q[0], q[1], y, sel.y ?? null, sel.y ? 0 : 0.08);
      begin();
    });
  };
  $('bGo').onclick = () => {
    closeMap();
    goTo();
  };
  // The list of clubs
  const showClubs = (on) => {
    if (on) {
      document.exitPointerLock?.();
      player.release();
    }
    $('clubs').hidden = !on;
    player.refresh();
    on ? $('clubsX').focus() : V.focus();
  };
  const CLUBS = ['acappella', 'ballroom', 'fencing', 'frisbee', 'improv', 'astronomy'];
  for (const v of [...sports.venues].sort((a, b) => a.name.localeCompare(b.name))) {
    const li = document.createElement('li'),
      name = document.createElement('strong'),
      note = document.createElement('span'),
      b = document.createElement('button');
    name.textContent = v.name;
    note.textContent = v.spec.note;
    b.textContent = 'Take me there';
    b.setAttribute('aria-label', `Take me to ${v.name}`);
    b.onclick = () => {
      showClubs(false);
      sel = v;
      goTo();
    };
    li.append(name, note, b);
    $(CLUBS.includes(v.key) ? 'clubsA' : 'clubsB').append(li);
  }
  $('clubsBtn').onclick = () => showClubs($('clubs').hidden);
  $('clubsX').onclick = () => showClubs(false);
  $('rGo').onclick = () => {
    closeMap();
    tour.close();
    sports.stop();
    const r = sel.rooms[$('room').value];
    jump(() => {
      const q = player.inRoom(r);
      place(q[0], q[1], Math.atan2(-r.dv[0], -r.dv[1]), r.y + 0.3, -0.06);
      begin();
    });
  };
  $('season').onchange = (e) => {
    const was = season;
    season = e.target.value;
    // it snows in winter unless you choose otherwise
    if (!change && season === 'winter' && weather === 'clear') weather = $('weather').value = 'wet';
    else if (!change && was === 'winter' && weather === 'wet') weather = $('weather').value = 'clear';
    setSeason();
    V.focus();
  };
  $('weather').onchange = (e) => {
    setWeather(e.target.value === 'auto' ? null : e.target.value);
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
    base.width = (COURSE.x1 - EXT.x0) * 2;
    base.height = (COURSE.z1 - EXT.z0) * 2;
    drawMap(base.getContext('2d'), 2, EXT.x0, EXT.z0);
  }
  const mini = () => {
    const s = 170,
      k = 1.5;
    mc.fillStyle = '#9bb374';
    mc.fillRect(0, 0, 340, 340);
    mc.drawImage(base, (me.x - EXT.x0) * 2 - s / k, (me.z - EXT.z0) * 2 - s / k, 340 / k, 340 / k, 0, 0, 340, 340);
    cartMarks(mc, 2 * k, me.x - 170 / (2 * k), me.z - 170 / (2 * k), 8);
    arrow(mc, 170, 170, 17);
  };

  const where = () => {
    let t = 'Campus',
      s = '';
    if (me.b) {
      const q = roomAt(me.b, me.x, me.z, me.y);
      t = me.b.name;
      s = me.b.n > 1 ? (me.b.spec.names || FL)[q.floor] : 'Inside';
      if (me.b.spec.arch && Math.abs(me.x - me.b.spec.arch.x) < 2.3 && q.floor === 0) s = 'Delmar Archway';
      else if (q.room)
        s +=
          ', ' +
          (q.room.num && !/^K/.test(q.room.num) && 'sdt'.includes(q.room.type) ? `room ${numOf(q.room.num)}` : q.room.name || roomName(q.room).toLowerCase());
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
        s = b.sub || (b.enter ? 'Go in through any door' : 'Outside only');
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
        const v = sports.where();
        if (v) return ($('pName').textContent = v[0]), ($('pSub').textContent = v[1]);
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
  // How high something is, looking straight down: tells which things can be jumped on
  {
    const ray = new THREE.Raycaster(),
      from = new THREE.Vector3(),
      down = new THREE.Vector3(0, -1, 0);
    ray.layers.enableAll();
    collide.look((x, z, y1, y0) => {
      ray.set(from.set(x, y1, z), down);
      ray.far = y1 - y0;
      const b = list.find((b) => b.mesh && b.enter && boxD(b, x, z) <= 0);
      return ray.intersectObject(b ? b.mesh : props.G, true)[0]?.point.y ?? null;
    });
  }
  // Buildings, ground and trees stand still; doors do not
  const moving = new Set(doors.map((d) => d.g));
  for (const q of [campus, land, trees.group]) settle(q, moving);
  let last = performance.now(),
    acc = 0,
    sum = 0,
    seen = 0,
    fine = 0, // seconds without trouble
    late = 0, // slow stretches in a row
    wait = 20, // how many quiet seconds before asking for more again
    before = 0, // frame time before the last resize
    stuck = false, // a smaller picture did not help here
    lawn = 1; // share of the grass blades that is drawn
  const tufts = blades.geometry.instanceCount,
    mow = (k) => (blades.geometry.instanceCount = Math.round(tufts * (lawn = k))),
    resize = (k) => {
      ratio = k;
      renderer.setPixelRatio(ratio);
    };
  // Keeps the picture moving. Thinner grass costs nothing to switch to, so it comes first. A new picture size
  // stops everything for a moment: it is tried only after that, not again if it did not help, and never upwards in a game.
  const sharpen = (raw) => {
    if (raw > 400 || document.hidden) return; // a pause, not a slow picture
    sum += Math.min(raw, 100);
    if (++seen < 40) return;
    const ms = sum / seen;
    fine += sum / 1000;
    sum = seen = 0;
    if (ms > 19.5) {
      if (before && ms > before * 0.9) stuck = true;
      before = 0;
      if (++late < 2) return;
      late = 0;
      if (fine < 6) wait = Math.min(240, wait * 2); // the last step up was too much
      fine = 0;
      if (lawn > 0.3) mow(lawn > 0.6 ? 0.55 : 0.25);
      else if (!stuck && ratio > least() + 0.01) {
        before = ms;
        resize(Math.max(least(), ratio * 0.72));
      }
      return;
    }
    before = late = 0;
    if (fine < wait) return;
    fine = 0;
    if (ratio < most() - 0.01) !sports.on && resize(most());
    else if (lawn < 1) mow(lawn < 0.5 ? 0.55 : 1);
  };
  const frameFn = (now) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame can carry an earlier time stamp
    const raw = now - last;
    last = now;
    U.uT.value += dt;
    player.update(dt);
    sports.update(dt);
    climb.update(dt);
    students.update(dt);
    buggy.update(dt);
    const playing = player.playing;
    const px = cam.position.x,
      pz = cam.position.z;
    // half the width of the picture as an angle; looking steeply up or down you see all round
    const yaw = cam.rotation.y,
      wide = Math.abs(cam.rotation.x) > 0.6 ? 0 : Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + TURN + 0.06,
      moved = Math.hypot(px - tx, pz - tz) > 9;
    if (moved || !!wide !== !!tw || wide > tw + 0.02 || (wide && Math.abs(Math.atan2(Math.sin(yaw - ta), Math.cos(yaw - ta))) > TURN)) {
      ta = yaw;
      tw = wide;
      trees.update(px, pz, wide && wide < 1.5 ? [-Math.sin(yaw), -Math.cos(yaw), Math.cos(wide), Math.sin(wide)] : null);
      if (moved) {
        tx = px;
        tz = pz;
        land.userData.update(px, pz);
      }
    }
    // upstairs the lawn is too far below for its blades to be seen
    blades.visible = season !== 'winter' && !(me.b && playing && cam.position.y - ground.sample(px, pz) > 3.4);
    blades.userData.follow(px, pz, cam.rotation.y);
    sunny.follow(px, playing ? me.y : 334, pz, cam.rotation.y, me.x, me.y, me.z);
    const inside = !me.b || !playing ? 0 : me.b.spec.arch && Math.abs(me.x - me.b.spec.arch.x) < 2.4 ? 0.7 : (me.b.cellar?.dim?.(me.y, time) ?? 1);
    sky.frame(dt, inside, px, cam.position.y, pz, sports?.glow);
    halls.tick(me.x, me.z, 3);
    for (const d of doors) {
      const o = Math.abs(d.y - me.y) < 2.2 && Math.hypot(d.x - me.x, d.z - me.z) < 3.4 || d.hold > students.clock ? 1 : 0;
      if (d.t !== o) {
        const was = d.t;
        if (!was && playing) sound.play('door-open', { at: [d.x, d.y + 1, d.z] });
        d.t += Math.sign(o - d.t) * Math.min(Math.abs(o - d.t), dt * 2.6);
        d.g.rotation.y = d.a + d.sg * -1.5 * d.t * d.t * (3 - 2 * d.t) * -1;
        swing(d.g);
        if (!d.t && was) sound.play('door-shut', { at: [d.x, d.y + 1, d.z] });
      }
    }
    const t = U.uT.value;
    props.update(dt, px, pz, cam.rotation.y);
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
      } else if (s.t < 0 || Math.hypot(me.x - s.x, me.z - s.z) < 3) {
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
    if (weather === 'wet' && season !== 'winter') drops.visible = !(me.b && playing);
    if (change > 0 && playing && (change -= dt) <= 0) setWeather(null);
    if ((acc += dt) > 0.2) {
      acc = 0;
      if (playing) {
        where();
        mini();
      }
    }
    sharpen(raw);
    renderer.render(scene, cam);
    requestAnimationFrame(frameFn);
  };
  say('Furnishing rooms…');
  await pause();
  for (const _ of prepareInteriors());
  // Compile every material now, so none stalls the first walk past it.
  {
    const warm = new THREE.Group(),
      g = new THREE.BoxGeometry(),
      plate = new THREE.MeshStandardMaterial({ map: T.label(' '), side: THREE.DoubleSide, roughness: 0.5 });
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(72), 3));
    for (const m of [...Object.values(mat), ...roomMaterials(), ...player.carts.looks, plate])
      for (const r of [true, false]) {
        const q = new THREE.Mesh(g, m);
        q.receiveShadow = r;
        warm.add(q);
      }
    setSeason();
    scene.add(warm);
    renderer.compile(scene, cam);
    scene.remove(warm);
  }
  size();
  if (saved?.x != null) {
    season = $('season').value = saved.season;
    time = $('time').value = saved.time;
    weather = $('weather').value = saved.weather || (season === 'winter' ? 'wet' : 'clear');
    setSeason();
    place(saved.x, saved.z, saved.yaw, saved.y + 0.3, saved.pitch);
    begin();
  } else player.welcome();
  window.claude?.hot?.snapshot?.(() => (player.playing ? { x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, season, time, weather } : {}));
  await player.avatar.ready;
  requestAnimationFrame(frameFn);
  say('Start walking');
  $('go').disabled = $('tourBtn').disabled = $('lookBtn0').disabled = false;
  $('go').focus({ preventScroll: true });
  window.started?.();
  window.campus = {
    climb,
    collide,
    trees: (near, mid) => {
      trees.reach(near, mid);
      tx = 1e9;
    },
    sound,
    buggy,
    playSound: (n) => sound.play(n, { power: 0.8 }),
    surface: () => surface(me.x, me.z, me),
    me,
    player,
    students,
    avatar: player.avatar,
    carts: player.carts.list,
    get cart() {
      return me.cart;
    },
    // 'first' or 'third'
    view: player.setView,
    collide,
    place,
    list,
    byKey,
    cam,
    scene,
    renderer,
    move: player.move,
    standing,
    pushOut,
    begin,
    goStop: tour.go,
    door,
    ground,
    set: (s, t, w = s === 'winter' ? 'wet' : 'clear') => {
      season = $('season').value = s;
      time = $('time').value = t;
      weather = $('weather').value = w;
      change = 0;
      setSeason();
    },
    sports,
    step: player.step,
    keys: player.keys,
    STOPS: tour.STOPS,
    STOPSn: tour.STOPS.length,
  };
}
const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => boot(d));
else boot(hot?.data);
