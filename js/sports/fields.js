// The sports grounds as you see them: stadium and running track, tennis courts, playing fields, golf flags and tees, signs, floodlights.
import * as THREE from 'three';
import { Buf, col } from '../geo.js';
import { G as L, scenery } from '../render.js';
import * as T from '../textures.js';
import { TRACK, COURTS, GOLF } from './places.js';

const f1 = (v) => (Number.isInteger(v) ? v + '.' : v.toFixed(4)),
  FIELD_U = -2.3; // the football field sits a little west of the middle of the track

// A flat sheet painted by a formula: sharp lines at any distance. paint gets q (metres on the sheet) and sets c, rough and on (0 = not there).
const PEN = `
float pen(float d,float w){float f=max(fwidth(d),1e-4);return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.*w/f);}
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}`;
const sheet = (U, paint, { maps = {}, pars = '', rough = 0.92 } = {}) => {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, envMapIntensity: 0.5, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSnow = U.uSnow;
    for (const k in maps) s.uniforms[k] = { value: maps[k] };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vQ;uniform float uSnow;${Object.keys(maps).map((k) => `uniform sampler2D ${k};`).join('')}${PEN}${pars}`)
      .replace('#include <map_fragment>', `vec2 q=vQ;vec3 c=vec3(0.);float on=1.;float fine=1.-smoothstep(.004,.03,length(fwidth(q)));${paint}\ndiffuseColor=vec4(c,on);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(diffuseColor.a<.02) discard;');
  };
  m.customProgramCacheKey = () => paint;
  return m;
};
const plate = (corner, x0, z0, x1, z1, y, mat) => {
  // corner maps sheet metres to the world
  const g = new THREE.BufferGeometry(),
    P = [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => {
    const [x, z] = corner(...p);
    return [x, y, z];
  }), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flat(), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const q = new THREE.Mesh(g, mat);
  q.receiveShadow = true;
  return q;
};

const football = () =>
  T.field(117, 66, 12, (c, w, h) => {
    c.translate(w / 2, h / 2);
    const G1 = '#48723a',
      G2 = '#375c33';
    c.fillStyle = G2;
    c.fillRect(-w / 2, -h / 2, w, h);
    // benches stand on gold and black stripes
    for (const s of [-1, 1]) {
      c.save();
      c.beginPath();
      c.rect(-27.5, s > 0 ? 25.6 : -29.6, 55, 4);
      c.clip();
      c.fillStyle = '#d3a53a';
      c.fillRect(-28, -30, 56, 60);
      c.fillStyle = '#1b1a18';
      for (let i = -30; i < 32; i += 6.9) {
        c.beginPath();
        c.moveTo(i, s * 25.6);
        c.lineTo(i + 2.6, s * 25.6);
        c.lineTo(i + 5.2, s * 29.6);
        c.lineTo(i + 2.6, s * 29.6);
        c.fill();
      }
      c.restore();
    }
    c.fillStyle = '#efefe9';
    c.fillRect(-56.7, -26.2, 113.4, 52.4);
    for (let i = 0; i < 24; i++) {
      c.fillStyle = i % 2 ? G1 : G2;
      c.fillRect(-54.86 + i * 4.572, -24.38, 4.572, 48.76);
    }
    c.fillStyle = '#1b1d20';
    c.fillRect(-54.86, -24.38, 9.144, 48.76);
    c.fillRect(45.72, -24.38, 9.144, 48.76);
    c.fillStyle = '#efefe9';
    for (let i = 0; i <= 20; i++) c.fillRect(-45.72 + i * 4.572 - 0.05, -24.38, 0.1, 48.76);
    for (let i = 1; i < 100; i++) for (const y of [-24, -6.1, 5.5, 23.4]) c.fillRect(-45.72 + i * 0.9144 - 0.05, y, 0.1, 0.6);
    c.textAlign = 'center';
    c.font = '700 2.6px Georgia, serif';
    for (let i = 1; i < 10; i++) {
      const n = 10 * Math.min(i, 10 - i);
      for (const s of [0, Math.PI]) {
        c.save();
        c.rotate(s);
        c.fillText(String(n).split('').join(' '), (s ? -1 : 1) * (-45.72 + i * 9.144), 18.2);
        c.restore();
      }
    }
    // our own drawing of a W, not the college's emblem
    c.fillStyle = '#d3a53a';
    c.strokeStyle = '#2a2113';
    c.lineWidth = 0.35;
    c.font = '700 14px Rockwell, Georgia, serif';
    c.strokeText('W', 0, 5);
    c.fillText('W', 0, 5);
    c.font = '700 5.2px Rockwell, Georgia, serif';
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 50.3, 0);
      c.rotate((s * Math.PI) / 2);
      c.fillText('WOOSTER', 0, 1.8);
      c.restore();
    }
  });
const digits = () =>
  T.field(8, 1, 96, (c) => {
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 1px Arial, sans-serif';
    for (let i = 0; i < 8; i++) c.fillText(i + 1, i + 0.5, 0.55);
  });

const trackPaint = () => {
  const { half: H, r: R, lanes: n, wide: w } = TRACK,
    W = n * w;
  return `
float H=${f1(H)},R=${f1(R)},w=${f1(w)},W=${f1(W)}, bx=abs(q.x)-H, d=length(vec2(max(bx,0.),q.y))-R;
vec2 fu=q-vec2(${f1(FIELD_U)},0.);
float yard=step(abs(q.x+88.),8.)*step(-24.,q.y)*step(q.y,30.), rub=step(0.,d)*step(d,W+.1)+step(W+.1,d)*yard+step(d,0.)*step(57.2,fu.x);
on=min(1.,rub+step(d,0.));
vec4 ft=texture2D(tField,vec2(fu.x/117.+.5,.5-fu.y/66.));
vec3 turf=vec3(.047,.093,.033); if(abs(fu.x)<58.&&abs(fu.y)<32.8) turf=ft.rgb;
turf*=mix(1.,.8+.4*hs(floor(q*160.)),fine)*mix(.93,1.05,ns(q*.6));
vec3 r3=vec3(.083,.096,.106)*mix(.86,1.1,ns(q*.35)*.6+ns(q*2.)*.4)*mix(1.,.55+.9*hs(floor(q*230.)),fine);
c=mix(turf,r3,min(rub,1.));
float white=0., lane=clamp(floor(d/w),0.,7.), in8=step(-.05,d)*step(d,W+.05);
if(in8>0.){
  white=pen(d-w*floor(d/w+.5),.025);
  float m=R+lane*w+(lane>.5?.2:.3), a=0.;
  if(q.y>0.&&abs(bx)<8.){ // finish line, numbers and the 100 m start
    white=max(white,pen(q.x-H,.05));
    vec2 k=vec2((lane+(d-lane*w)/w)/8.,(q.x-H+3.1)/1.07); if(k.y>0.&&k.y<1.) white=max(white,texture2D(tNum,vec2(k.x,k.y)).a);
    if(q.x<-H){ a=atan(-H-q.x,q.y)*m-(100.-2.*H); white=max(white,pen(a,.025)); k.y=(-a-1.2)/1.07; if(k.y>0.&&k.y<1.) white=max(white,texture2D(tNum,vec2(k.x,k.y)).a); }
  }
  if(q.x>H){ a=atan(q.x-H,q.y)*m-6.28318*(m-R-.3); white=max(white,pen(a,.025)); }
}
c=mix(c,vec3(.78),white*.95);
if(uSnow>0.){ float s=mix(smoothstep(.1,.35,ns(q*1.7)*.5+.5),smoothstep(.72,.9,ns(q*.7)*.6+ns(q*4.)*.4)*.75,min(rub,1.)*step(0.,d));
  c=mix(c,vec3(.72,.77,.85),s*uSnow); }`;
};

const courtPaint = (k) => `
vec2 o=vec2(${f1(COURTS.list[k * 6].x)},${f1(COURTS.list[k * 6].z)}); float i=clamp(floor((q.x-o.x)/14.72+.5),0.,5.);
vec2 l=q-o-vec2(i*14.72,0.),a=abs(l); float side=max(a.x-5.485,a.y-11.885), in1=clamp(.5-side/max(fwidth(side),1e-4),0.,1.);
c=mix(vec3(.205,.31,.085),vec3(.085,.135,.165),in1)*mix(.92,1.05,ns(q*.8)*.6+ns(q*5.)*.4)*mix(1.,.86+.28*hs(floor(q*260.)),fine);
float ln=0.; if(side<.06){
  ln=max(pen(a.x-5.46,.025),pen(a.y-11.835,.05)); if(a.x<4.14) ln=max(ln,pen(a.y-6.4,.025)); ln=max(ln,pen(a.x-4.115,.025));
  if(a.y<6.42||a.y>11.68) ln=max(ln,pen(l.x,.025)); }
c=mix(c,vec3(.8),ln);
if(uSnow>0.) c=mix(c,vec3(.72,.77,.85),uSnow*max(smoothstep(.66,.86,ns(q*.6)*.6+ns(q*3.)*.4)*.55,smoothstep(3.6,6.,side+ns(q)*2.)));`;

// Text on a board between two posts, readable from the side it faces (heading as for people: 0 faces +z)
const board = (G, B, x, z, y, h, lines, w = 2) => {
  const H = 0.24 + lines.length * 0.26,
    t = T.field(w, H, 220, (c) => {
      c.fillStyle = '#1d1b18';
      c.fillRect(0, 0, w, H);
      c.fillStyle = '#c9962f';
      c.fillRect(0, 0, w, 0.05);
      c.textAlign = 'center';
      lines.forEach((s, i) => {
        c.fillStyle = i ? '#f3ecdc' : '#f2b51d';
        let f = i ? 0.17 : 0.22;
        c.font = `700 ${f}px Rockwell, Georgia, serif`;
        while (c.measureText(s).width > w - 0.2) c.font = `700 ${(f -= 0.01)}px Rockwell, Georgia, serif`;
        c.fillText(s, w / 2, 0.3 + i * 0.25);
      });
    }),
    m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })),
    s = Math.sin(h),
    c = Math.cos(h);
  m.position.set(x + s * 0.045, y + 0.85 + H / 2, z + c * 0.045);
  m.rotation.y = h;
  G.add(m);
  B.box(x, z, [c, -s], w / 2 + 0.02, 0.035, y + 0.83, y + 0.87 + H, col('#2a2622'));
  for (const e of [-1, 1]) B.box(x + c * e * (w / 2 + 0.05), z - s * e * (w / 2 + 0.05), [c, -s], 0.05, 0.05, y - 0.3, y + 1 + H, col('#6b4a2c'));
};

// Everything that stands or lies on the sports grounds. Returns what changes with the time of day.
export function fields({ D, ground, U, collide, scene }) {
  const G = new THREE.Group(),
    std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true, ...o }),
    B = new Buf(),
    lampB = new Buf();

  // --- Stadium ---
  const both = { tField: football(), tNum: digits() };
  G.add(plate(TRACK.at, -97, -43, 93, 43, TRACK.y, sheet(U, trackPaint(), { maps: both })));
  {
    const e = [Math.cos(TRACK.a), Math.sin(TRACK.a)],
      n = [-e[1], e[0]],
      Y = col('#e8c32a'),
      y = TRACK.y;
    for (const s of [-1, 1]) {
      const [x, z] = TRACK.at(FIELD_U + s * 54.8, 0);
      B.prism(x + e[0] * s * 1.6, z + e[1] * s * 1.6, 0.1, y, y + 2.6, 8, Y);
      B.beam([x + e[0] * s * 1.6, y + 2.55, z + e[1] * s * 1.6], [x, y + 3.05, z], 0.16, Y);
      B.box(x, z, n, 2.85, 0.06, y + 3, y + 3.12, Y);
      for (const g of [-1, 1]) B.prism(x + n[0] * 2.8 * g, z + n[1] * 2.8 * g, 0.05, y + 3, y + 9.2, 6, Y);
      collide.pin(x + e[0] * s * 1.6, z + e[1] * s * 1.6, 0.2);
    }
    // kerb on the inner edge of lane 1
    const K = col('#d9d9d4');
    for (let i = 0; i < 100; i++) {
      const p = (k) => {
        const q = TRACK.run(0, (k / 100) * TRACK.lap(0)),
          [u, v] = TRACK.uv(q.x, q.z),
          c = Math.max(-TRACK.half, Math.min(TRACK.half, u)),
          l = Math.hypot(u - c, v),
          r = TRACK.r - 0.05;
        return TRACK.at(c + ((u - c) / l) * r, (v / l) * r);
      };
      const a = p(i),
        b = p(i + 1);
      B.beam([a[0], y + 0.02, a[1]], [b[0], y + 0.02, b[1]], 0.06, K, 0.07);
    }
    // four lighting masts, where their shadows fall on the aerial picture
    for (const [u, v] of [
      [-36, -46.5],
      [28, -48],
      [58, 45.5],
      [-66, 44.5],
    ]) {
      const [x, z] = TRACK.at(u, v),
        g = ground.sample(x, z),
        [cx, cz] = TRACK.at(u * 0.3, 0),
        l = Math.hypot(cx - x, cz - z),
        f = [(cx - x) / l, (cz - z) / l],
        t = [-f[1], f[0]];
      B.prism(x, z, 0.28, g - 0.5, g + 24, 10, col('#8b9092'), { r1: 0.14 });
      for (let r = 0; r < 3; r++) {
        B.box(x, z, t, 1.9, 0.05, g + 21.4 + r * 1.1, g + 21.5 + r * 1.1, col('#5a5f61'));
        for (let i = -2; i <= 2; i++) {
          B.box(x + t[0] * i * 0.75 + f[0] * 0.18, z + t[1] * i * 0.75 + f[1] * 0.18, t, 0.28, 0.13, g + 21.5 + r * 1.1, g + 22 + r * 1.1, col('#3b3f41'));
          const X = x + t[0] * i * 0.75 + f[0] * 0.33,
            Z = z + t[1] * i * 0.75 + f[1] * 0.33,
            a = g + 21.53 + r * 1.1;
          lampB.quad([X - t[0] * 0.25, a, Z - t[1] * 0.25], [X + t[0] * 0.25, a, Z + t[1] * 0.25], [X + t[0] * 0.25, a + 0.44, Z + t[1] * 0.25], [X - t[0] * 0.25, a + 0.44, Z - t[1] * 0.25], [f[0], 0, f[1]], null, [1, 1, 1]);
        }
      }
      collide.pin(x, z, 0.35);
    }
    const [sx, sz] = TRACK.at(TRACK.half + 1.4, TRACK.r - 1.6);
    board(G, B, sx, sz, y, Math.atan2(-Math.cos(TRACK.a), -Math.sin(TRACK.a)), ['Running track', 'Start and finish'], 1.9);
    collide.pin(sx, sz, 0.8);
  }

  // --- Tennis courts ---
  const y = COURTS.y,
    net = new Buf(),
    dark = col('#1c2420'),
    steel = col('#2a2e2d'),
    white = col('#e9e9e4');
  COURTS.blocks.forEach(([x0, z0, x1, z1], k) => {
    G.add(plate((a, b) => [a, b], x0, z0, x1, z1, y + 0.02, sheet(U, courtPaint(k), { rough: 0.85 })));
    // fence with wind screens, open at the gates
    const gate = k ? -236 : -276,
      runs = [
        [x0, z0, x1, z0],
        [x1, z0, x1, z1],
        [x1, z1, x0, z1],
        [x0, z1, x0, gate + 1.1],
        [x0, gate - 1.1, x0, z0],
      ];
    for (const [ax, az, bx, bz] of runs) {
      const l = Math.hypot(bx - ax, bz - az),
        d = [(bx - ax) / l, (bz - az) / l],
        m = Math.ceil(l / 3.2);
      B.box((ax + bx) / 2, (az + bz) / 2, d, l / 2, 0.012, y + 0.06, y + 2.1, dark);
      B.box((ax + bx) / 2, (az + bz) / 2, d, l / 2, 0.025, y + 3, y + 3.05, steel);
      B.box((ax + bx) / 2, (az + bz) / 2, d, l / 2, 0.02, y + 2.52, y + 2.55, steel);
      for (let i = 0; i <= m; i++) B.prism(ax + (d[0] * l * i) / m, az + (d[1] * l * i) / m, 0.035, y - 0.2, y + 3.05, 6, steel);
      collide.solid(ax, az, bx, bz, -1e3, 1e3);
    }
    for (const c of COURTS.list.slice(k * 6, k * 6 + 6)) {
      const h = (a) => y + 0.92 + 0.15 * Math.min(1, Math.abs(a) / 6.4);
      for (const s of [-1, 1]) B.prism(c.x + s * 6.4, c.z, 0.045, y, y + 1.1, 8, dark);
      for (let i = -4; i < 4; i++) {
        const a = i * 1.6,
          b = a + 1.6;
        net.quad([c.x + a, y + 0.03, c.z], [c.x + b, y + 0.03, c.z], [c.x + b, h(b), c.z], [c.x + a, h(a), c.z], [0, 0, 1], [a * 6, 0, b * 6, 0, b * 6, 6, a * 6, 6], [1, 1, 1]);
        B.beam([c.x + a, h(a), c.z], [c.x + b, h(b), c.z], 0.05, white, 0.07);
      }
      B.box(c.x, c.z, [1, 0], 0.025, 0.008, y + 0.02, y + 0.92, white);
      collide.solid(c.x - 6.4, c.z, c.x + 6.4, c.z, y - 1, y + 1.05);
      if (c.n % 6) {
        for (const s of [-3.2, 3.2]) {
          B.box(c.x + 7.36, c.z + s, [0, 1], 0.75, 0.2, y + 0.42, y + 0.46, col('#8d9396'));
          for (const e of [-0.6, 0.6]) B.box(c.x + 7.36, c.z + s + e, [1, 0], 0.18, 0.02, y, y + 0.42, steel);
          collide.pin(c.x + 7.36, c.z + s, 0.35);
        }
      }
    }
    // Lights for evening play. Guessed: the pictures do not show them clearly.
    for (let i = 0; i < 3; i++) {
      const X = x0 + 7.4 + 14.72 * (i * 2 + 1),
        Z = k ? z0 + 0.6 : z1 - 0.6;
      B.prism(X, Z, 0.09, y, y + 8, 8, steel, { r1: 0.06 });
      B.box(X, Z, [1, 0], 1.1, 0.12, y + 8, y + 8.14, steel);
      lampB.box(X, Z, [1, 0], 1.0, 0.1, y + 7.95, y + 7.99, [1, 1, 1]);
      collide.pin(X, Z, 0.12);
    }
  });
  {
    const t = T.field(1, 1, 64, (c) => {
      c.clearRect(0, 0, 1, 1);
      c.strokeStyle = '#15181a';
      c.lineWidth = 0.16;
      c.strokeRect(0, 0, 1, 1);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = new THREE.Mesh(net.geometry(), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false }));
    G.add(m);
  }
  board(G, B, 426.4, -240, y, -Math.PI / 2, ['Tennis courts', 'Come in and play'], 2);
  collide.pin(426.4, -240, 0.5);

  // --- Golf ---
  const cloth = new Buf(),
    pole = new Buf();
  pole.prism(0, 0, 0.011, 0, 2.25, 6, col('#f2efe2'));
  cloth.tri([0, 2.22, 0], [0, 1.84, 0], [0.56, 2.03, 0.06], [0, 0, 1], null, [1, 1, 1]);
  const flags = GOLF.holes.map((h) => {
    const f = new THREE.Group(),
      [x, z] = h.pin;
    f.position.set(x, ground.sample(x, z), z);
    f.rotation.y = 0.5;
    const a = new THREE.Mesh(pole.geometry(), std()),
      b = new THREE.Mesh(cloth.geometry(), new THREE.MeshStandardMaterial({ color: '#c8202f', side: THREE.DoubleSide, roughness: 0.8 }));
    a.castShadow = b.castShadow = true;
    f.add(a, b);
    G.add(f);
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.058, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b0d0a', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })),
      rim = new THREE.Mesh(new THREE.RingGeometry(0.058, 0.068, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f4f4ee', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    const n = new THREE.Vector3(ground.sample(x - 1, z) - ground.sample(x + 1, z), 2, ground.sample(x, z - 1) - ground.sample(x, z + 1)).normalize();
    for (const q of [cup, rim]) {
      q.position.set(x, f.position.y + 0.012, z);
      q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      G.add(q);
    }
    // tee markers and the sign beside the tee
    const s = Math.sin(h.dir),
      c = Math.cos(h.dir),
      [tx, tz] = h.tee;
    for (const e of [-1, 1]) {
      const X = tx + c * e * 2.6 + s * 0.4,
        Z = tz - s * e * 2.6 + c * 0.4;
      B.prism(X, Z, 0.075, ground.sample(X, Z), ground.sample(X, Z) + 0.12, 10, col('#e8c32a'), { r1: 0.045 });
    }
    const X = tx - c * 4.4 - s * 1.5,
      Z = tz + s * 4.4 - c * 1.5;
    board(G, B, X, Z, ground.sample(X, Z), h.dir + Math.PI / 2 + 0.5, [`Hole ${h.n}`, `Par ${h.par}`, `${h.yards} yards`], 1.1);
    collide.pin(X, Z, 0.45);
    return f;
  });
  board(G, B, 392.5, -207, ground.sample(392.5, -207), -Math.PI / 2, ['L.C. Boles Golf Course', 'Nine holes'], 2.8);
  collide.pin(392.5, -207, 0.7);

  for (const p of GOLF.water) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2),
      m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#26352f', roughness: 0.12, metalness: 0.1, envMapIntensity: 1.1 }));
    m.position.y = p.y;
    m.receiveShadow = true;
    G.add(m);
    p.forEach((q, i) => collide.solid(...q, ...p[(i + 1) % p.length], -1e3, p.y + 1.2));
  }

  // --- Playing fields as draped, painted sheets ---
  const drape = (cx, cz, a, w, d, tex) => {
    const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 2), Math.ceil(d / 2));
    g.rotateX(-Math.PI / 2);
    g.rotateY(a);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground.sample(p.getX(i), p.getZ(i)) + 0.07);
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * w, g.attributes.uv.getY(i) * d);
    const m = new THREE.Mesh(
      g,
      sheet(U, `vec4 t=texture2D(tField,q/vec2(${f1(w)},${f1(d)})); c=t.rgb*mix(.88,1.08,ns(q*.5)*.6+ns(q*3.)*.4)*mix(1.,.75+.5*hs(floor(q*90.)),fine);
if(uSnow>0.) c=mix(c,vec3(.72,.77,.85),uSnow*smoothstep(.12,.4,ns(q*1.3)*.6+.3));`, { maps: { tField: tex } }),
    );
    m.receiveShadow = true;
    G.add(m);
  };
  const lines = (w, h) =>
    T.field(w, h, 9, (c) => {
      c.fillStyle = '#4a7634';
      c.fillRect(0, 0, w, h);
      for (let i = 1; i < 12; i += 2) {
        c.fillStyle = '#578140';
        c.fillRect((i * w) / 12, 0, w / 12, h);
      }
      c.strokeStyle = '#f3f3ee';
      c.lineWidth = 0.12;
      c.strokeRect(3, 3, w - 6, h - 6);
      c.beginPath();
      c.moveTo(w / 2, 3);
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

  const things = new THREE.Mesh(B.geometry(), std()),
    lampM = std({ color: '#f4f6f7', emissive: '#fff3dc', emissiveIntensity: 0 });
  things.castShadow = things.receiveShadow = true;
  G.add(things, new THREE.Mesh(lampB.geometry(), lampM));
  scenery(G);
  G.name = 'sports';
  G.traverse((o) => (o.matrixAutoUpdate = false, o.updateMatrix()));
  scene.add(G);
  const a = TRACK.at(-TRACK.half, 0),
    b = TRACK.at(TRACK.half, 0),
    P = COURTS.blocks;
  L.wFloodA.value.set(...a, ...b);
  L.wFloodB.value.set(P[0][0] - 3, P[0][1] - 1, P[1][2] + 1, P[1][3] + 1);
  return {
    G,
    flags,
    // floodlights at night
    light(time) {
      const on = time === 'night' ? 1 : 0;
      lampM.emissiveIntensity = on * 3;
      L.wFloodC.value.set(0.95, 0.97, 1, on);
    },
  };
}

// The last column of the campus light map stays neutral, because the golf course beyond it reads that edge.
export function neutralEdge(site) {
  const { data, width: w, height: h } = site.image;
  for (let j = 0; j < h; j++)
    for (let i = w - 3; i < w; i++) {
      const o = (j * w + i) * 4;
      data[o] = data[o + 2] = data[o + 3] = 0;
      data[o + 1] = 255;
    }
  site.needsUpdate = true;
}
