// The ground of the golf course and tennis courts: a second piece of terrain that joins the campus along Gasche Street.
import * as THREE from 'three';
import * as W from '../world.js';
import { inPoly, edgeDist } from '../geo.js';
import { smooth } from '../surface.js';
import { TRACK, COURTS, GOLF, PAVED } from './places.js';

const SEAM = 428; // west of this line the new sheet lies over the campus terrain

const file = fetch('campus-east.json').then((r) => r.json()); // asked for at once, with campus.json
file.catch(() => {});

// Adds the trees, streets and houses of the eastern piece to the map data
export async function loadEast(D) {
  const E = await file;
  D.trees = D.trees.filter((t) => !(t[0] > 390 && t[1] > -318 && t[1] < -224)); // these made way for the tennis courts
  D.trees.push(...E.trees);
  D.ways.push(...E.ways);
  D.b.push(...E.b);
  D.areas.push({ k: 'parking', n: '', p: PAVED.asphalt[1] });
  D.east = E.t;
}

// Levels the track and the courts, then makes ground.sample work across both pieces
export function joinLand(ground, D) {
  const east = W.terrain(D.east, []),
    box = [east.x0, east.z0, east.x0 + east.w, east.z0 + east.d];
  ground.reshape(TRACK.x - 100, TRACK.z - 100, TRACK.x + 100, TRACK.z + 100, (x, z, y) => {
    const d = TRACK.out(x, z) - TRACK.lanes * TRACK.wide;
    return d > 6 ? y : TRACK.y - 0.025 + (y - TRACK.y) * smooth(1.6, 6, d);
  });
  const old = ground.sample;
  // The two surveys were gridded apart: campus heights up to the seam, then a gentle change over 12 m
  const shift = new Map();
  for (let z = east.z0; z <= box[3]; z += east.s) shift.set(z, old(SEAM + 2, z) - east.sample(SEAM + 2, z));
  east.reshape(...box, (x, z, y) => (x <= SEAM + 2 ? old(x, z) : x < SEAM + 14 ? y + shift.get(z) * (1 - (x - SEAM - 2) / 12) : y));
  const P = COURTS.pad;
  east.reshape(P[0] - 9, P[1] - 9, P[2] + 9, P[3] + 9, (x, z, y) => {
    const d = Math.hypot(Math.max(P[0] - x, 0, x - P[2]), Math.max(P[1] - z, 0, z - P[3]));
    return COURTS.y + (y - COURTS.y) * smooth(1.5, 9, d);
  });
  for (const b of GOLF.bunkers) {
    const X = b.map((p) => p[0]),
      Z = b.map((p) => p[1]);
    east.reshape(Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), (x, z, y) => (inPoly(x, z, b) ? y - 0.42 * smooth(0, 1.6, edgeDist(x, z, b)) : y));
  }
  // out of sight below the new sheet
  ground.reshape(box[0] + 2, box[1] + 2, SEAM + 2, box[3] - 2, (x, z, y) => Math.min(y, east.sample(x, z)) - (x > SEAM ? 0.03 : 0.9));
  const over = (x, z) => x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3];
  ground.sample = (x, z) => (over(x, z) ? east.sample(x, z) : old(x, z));
  // where you can go
  ground.within = (x, z, m = 0) => (Math.abs(x) < 420 - m && Math.abs(z) < 515 - m) || (x > 378 + m && x < 796 - m && z > -326 + m && z < 94 - m);
  ground.east = east;
  ground.over = over;
  ground.edge = [[388, box[1]], [box[0] + 60, box[1]], [box[0] + 60, box[3]], [388, box[3]]]; // no grass blades here: they only know the campus heights
  return east;
}

// Ground cover of the new sheet. First canvas: red concrete, green brick, blue asphalt, as on the campus. Second: red fairway, green green, blue sand.
const covers = (D, east, k) => {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = east.w * k;
    c.height = east.d * k;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.scale(k, k);
    x.translate(-east.x0, -east.z0);
    x.lineJoin = 'round';
    return x;
  };
  const a = make(),
    b = make();
  const trace = (x, p, round) => {
      x.beginPath();
      if (round) {
        const m = (i) => [(p[i % p.length][0] + p[(i + 1) % p.length][0]) / 2, (p[i % p.length][1] + p[(i + 1) % p.length][1]) / 2];
        x.moveTo(...m(0));
        for (let i = 1; i <= p.length; i++) x.quadraticCurveTo(...p[i % p.length], ...m(i));
      } else p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    },
    fill = (x, p, c, round) => {
      trace(x, p, round);
      x.fillStyle = c;
      x.fill();
    },
    line = (x, p, w, c) => {
      trace(x, p);
      x.strokeStyle = c;
      x.lineWidth = w;
      x.stroke();
    };
  const foot = (w) => /footway|path/.test(w.h),
    near = D.ways.filter((w) => w.p.some((p) => p[0] > 380));
  for (const w of near) if (!foot(w) && w.h !== 'service') line(a, w.p, w.w + 0.5, '#f00');
  for (const p of PAVED.asphalt) fill(a, p, '#00f');
  for (const p of PAVED.concrete) fill(a, p, '#f00');
  for (const p of PAVED.gravel) fill(b, p, '#00f');
  a.lineCap = 'round';
  for (const w of near) if (!foot(w)) line(a, w.p, w.w, '#00f');
  for (const w of near) if (foot(w)) line(a, w.p, w.w, '#f00');
  for (const p of PAVED.paths) line(a, p, 2, '#f00');
  for (const p of GOLF.fairways) fill(b, p, '#f00', 1);
  for (const h of GOLF.holes) fill(b, h.teeBox, '#f50');
  for (const p of GOLF.greens) {
    trace(b, p, 1);
    b.strokeStyle = '#f00';
    b.lineWidth = 5;
    b.stroke();
    b.fillStyle = '#0f0';
    b.fill();
  }
  for (const p of GOLF.bunkers) fill(b, p, '#00f', 1);
  return [a.canvas, b.canvas];
};

export function eastMesh(D, ground, land, U, coarse) {
  const east = ground.east,
    base = land.children[0].material,
    [a, b] = covers(D, east, coarse ? 2 : 4),
    tex = (c) => {
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.anisotropy = 8;
      return t;
    },
    tA = tex(a),
    tB = tex(b),
    mat = base.clone(),
    box = new THREE.Vector4(east.x0, east.z0, 1 / east.w, 1 / east.d);
  mat.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r);
    Object.assign(s.uniforms, { tMask: { value: tA }, tTurf: { value: tB }, uEast: { value: box } });
    const swap = (from, to) => {
      if (!s.fragmentShader.includes(from)) console.warn('The golf course ground did not find its place in the lawn shader:', from.slice(0, 40));
      s.fragmentShader = s.fragmentShader.replace(from, to);
    };
    swap('uniform sampler2D tMask,', 'uniform sampler2D tTurf; uniform vec4 uEast; uniform sampler2D tMask,');
    swap(/vec3 k=maskAt\([^;]*;/.exec(s.fragmentShader)?.[0] || '?', 'vec2 ue=(p-uEast.xy)*uEast.zw; site=vec4(0.,1.,0.,0.); vec3 k=maskAt(ue,px,py), tf=texture2D(tTurf,ue).rgb;');
    // greens are kept clear of snow, more or less
    swap('float sn=0.;', 'float sn=0., keep=1.-.8*smoothstep(.4,.6,tf.g)-.2*smoothstep(.35,.65,tf.r);');
    swap('sn=mix(clamp(lawnS,0.,1.),', 'sn=mix(clamp(lawnS,0.,1.)*keep,');
    swap(
      'c*=1.+.05*sin(',
      `float fw=smoothstep(.35,.65,tf.r)*(1.-uSnow*.55), gr=smoothstep(.4,.6,tf.g), sd=smoothstep(.4+(nc.b-.5)*.2,.6+(nc.b-.5)*.2,tf.b);
  float mow=smoothstep(-.12,.12,sin(dot(p,vec2(.12,.99))*.9));
  c=mix(c,mix(vec3(.105,.185,.038),vec3(.135,.225,.052),mow)*mix(.86,1.1,blade*.6+nb.r*.4),fw*.9);
  c=mix(c,mix(vec3(.13,.235,.062),vec3(.155,.265,.075),smoothstep(-.1,.1,sin(dot(p,vec2(.8,.6))*2.6)))*mix(.95,1.05,nc.r),gr);
  c=mix(c,vec3(.62,.53,.37)*mix(.8,1.08,nc.g*.6+nb.r*.4),sd);
  c*=1.+.05*sin(`,
    );
  };
  mat.customProgramCacheKey = () => 'east-ground';
  const g = east.mesh(mat);
  // One flat apron around both pieces, in place of the campus one
  for (const o of [land, g]) {
    const last = o.children[o.children.length - 1];
    o.remove(last);
    last.geometry.dispose();
  }
  land.add(apron(ground, base));
  land.userData.east = g;
  const near = land.userData.update;
  land.userData.update = (x, z) => {
    near(x, z);
    g.userData.update(x, z);
  };
  g.name = 'east';
  land.add(g);
}

// Flat land beyond both surveys
const apron = (ground, mat) => {
  const M = ground,
    E = ground.east,
    x1 = M.x0 + M.w,
    z1 = M.z0 + M.d,
    ex = E.x0 + E.w,
    ez = E.z0 + E.d,
    st = 20,
    edge = [],
    P = [],
    I = [];
  const run = (ax, az, bx, bz) => {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / st);
    for (let i = 0; i < n; i++) edge.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
  };
  run(M.x0, M.z0, x1, M.z0);
  run(x1, M.z0, x1, E.z0);
  run(x1, E.z0, ex, E.z0);
  run(ex, E.z0, ex, ez);
  run(ex, ez, x1, ez);
  run(x1, ez, x1, z1);
  run(x1, z1, M.x0, z1);
  run(M.x0, z1, M.x0, M.z0);
  edge.forEach(([x, z], k) => {
    const y = ground.sample(x, z) - 0.05,
      l = Math.hypot(x, z * 0.9);
    P.push(x, y, z, x + (x / l) * 1600, y, z + ((z * 0.9) / l) * 1600);
    const a = k * 2,
      b = ((k + 1) % edge.length) * 2;
    I.push(a, b, a + 1, b, b + 1, a + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(I);
  const q = new THREE.Mesh(g, mat);
  q.frustumCulled = false;
  q.receiveShadow = true;
  q.layers.set(1);
  return q;
};
