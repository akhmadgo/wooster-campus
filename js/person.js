// How a person can look: the choices, their colours, and one mesh put together from the parts in figure.js.
import * as THREE from 'three';
import { part, SLOTS, skeleton, REST, NAMES, ARM, LEG } from './figure.js';
export { REST, NAMES, ARM, LEG, SLOTS, skeleton };

export const LOOKS = {
  body: { label: 'Body', set: { masc: 'Masculine', fem: 'Feminine' } },
  build: { label: 'Build', set: { slim: 'Slim', medium: 'Medium', broad: 'Broad' } },
  skin: {
    label: 'Skin',
    set: { fair: '#efc6ab', light: '#e0ae8b', tan: '#c98f66', brown: '#a56d47', deep: '#7d4e32', dark: '#593828' },
  },
  hair: {
    label: 'Hair, hat or headscarf',
    set: {
      short: 'Short',
      wavy: 'Wavy',
      buzz: 'Buzz cut',
      curls: 'Curls',
      afro: 'Afro',
      bob: 'Bob',
      long: 'Long',
      ponytail: 'Ponytail',
      bun: 'Bun',
      scarf: 'Headscarf',
      beanie: 'Knit hat',
      beanieLong: 'Knit hat, long hair',
      cap: 'Cap',
      capTail: 'Cap, ponytail',
    },
  },
  hairColor: {
    label: 'Hair colour',
    set: { black: '#1b1512', brown: '#432a1a', chestnut: '#6f4226', blond: '#c39a5c', red: '#98451f', grey: '#96938f' },
  },
  wear: { label: 'Upper body', set: { hoodie: 'Hoodie', crew: 'Sweatshirt', tee: 'T-shirt', jacket: 'Letter jacket', coat: 'Winter coat' } },
  top: {
    label: 'Colour, upper body',
    set: { black: '#1d1d1f', gold: '#cf9a2e', white: '#e2ded4', grey: '#8d8f92', maroon: '#74232e', navy: '#27385a', green: '#3d6049', sky: '#7fa3bd', rose: '#c08585', raspberry: '#c24a5b', pink: '#e08fab', lilac: '#a493c4', cream: '#e6dac0', rust: '#a5532f' },
  },
  logo: { label: 'On the front', set: { none: 'Nothing', w: 'A Wooster W' } },
  low: { label: 'Lower body', set: { jeans: 'Jeans', slacks: 'Loose trousers', leggings: 'Leggings', shorts: 'Shorts', skirt: 'Skirt' } },
  legs: { label: 'Colour, lower body', set: { denim: '#3b5072', black: '#26262a', khaki: '#a8916c', grey: '#74767a', olive: '#575a40', navy: '#2b3550' } },
  extra: { label: 'Also', set: { none: 'Nothing', glasses: 'Glasses', bag: 'Backpack', both: 'Glasses and backpack' } },
};
export const DEFAULT_LOOK = { body: 'masc', build: 'medium', skin: 'light', hair: 'curls', hairColor: 'black', wear: 'hoodie', top: 'raspberry', logo: 'none', low: 'jeans', legs: 'grey', extra: 'none' };
// A headscarf that goes with the top
const SCARF = { black: '#b78a2c', gold: '#26262a', white: '#6d2029', grey: '#2f4a5c', maroon: '#d8cdb8', navy: '#cfa445', green: '#e0d6c0', sky: '#2c3a52', rose: '#efe6da', raspberry: '#efe6da', pink: '#efe6da', lilac: '#2c3a52', cream: '#6d2029', rust: '#e0d6c0' };
export const sizeOf = (look) => (look.body === 'fem' ? 0.95 : 1);

// One colour for each kind of surface, in the order of SLOTS
export function palette(look) {
  const C = (h) => new THREE.Color(h),
    skin = C(LOOKS.skin.set[look.skin]),
    hair = C(LOOKS.hairColor.set[look.hairColor]),
    top = C(LOOKS.top.set[look.top]),
    legs = C(LOOKS.legs.set[look.legs]),
    gold = C('#d9a232'),
    ink = C('#1b1b1d'),
    dark = skin.r + skin.g + skin.b < 0.6,
    fem = look.body === 'fem',
    p = {
      skin,
      hair,
      top,
      trim: look.top === 'black' ? (look.logo === 'w' ? gold : C('#2b2b2e')) : look.top === 'gold' && look.logo === 'w' ? ink : top.clone().multiplyScalar(look.top === 'raspberry' ? 0.95 : 0.84),
      accent: look.wear === 'jacket' ? (look.top === 'gold' ? ink : gold) : look.wear === 'coat' ? C('#8d8f94') : look.top === 'white' ? ink : look.top === 'raspberry' ? C('#a8222e') : C('#ddd7c8'),
      legs,
      shoe: C(look.legs === 'black' ? '#dcd8ce' : look.low === 'slacks' || look.low === 'skirt' ? '#ece8df' : '#2a2b2f'),
      sole: C('#e2ded4'),
      eye: C('#ece8e2'),
      iris: C(dark || look.hairColor !== 'blond' ? '#4a2d18' : '#4d7088'),
      ink: C('#0d0908'),
      lip: skin.clone().lerp(C(dark ? '#7a3230' : '#b9504a'), fem ? 0.5 : 0.26),
      brow: hair.clone().multiplyScalar(0.8).lerp(skin, look.hairColor === 'black' ? 0.04 : 0.14),
      sleeve: look.top === 'black' ? gold : look.top === 'gold' ? ink : C('#ddd5c2'),
      bag: C(look.top === 'black' ? '#8a6a35' : look.top === 'navy' ? '#7b2530' : '#2b3038'),
      hat: look.hair === 'scarf' ? C(SCARF[look.top]) : look.top === 'black' ? gold : ink,
      sock: C(look.low === 'leggings' ? '#d9d6cf' : '#ece9e2'),
      glint: C('#ffffff'),
      print: look.top === 'black' ? gold : ink,
    };
  if (/cap/.test(look.hair) && look.wear !== 'jacket') p.accent = look.top === 'black' ? ink : gold;
  return SLOTS.map((n) => p[n]);
}
// The parts a look is made of
export function partsOf(look) {
  const { body, build, wear, low, hair, extra } = look;
  return [
    `head ${body}`,
    `hands ${body}`,
    `top ${wear} ${body} ${build}`,
    `low ${low} ${body} ${build}`,
    `hair ${hair === 'scarf' && wear === 'coat' ? 'scarfThick' : hair}`,
    ...(wear !== 'coat' && look.logo === 'w' ? [`print ${wear} ${body} ${build}`] : []),
    ...(extra === 'glasses' || extra === 'both' ? ['glasses'] : []),
    ...(extra === 'bag' || extra === 'both' ? [`bag ${body} ${wear === 'coat' ? 'thick' : 'thin'}`] : []),
  ];
}

// --- Modelling happens in a worker; if the browser refuses one, a part at a time here ---
const made = new Map(),
  wait = new Map();
let worker = null,
  n = 0,
  turn = Promise.resolve();
const local = (key, c) => (turn = turn.then(() => new Promise((r) => setTimeout(() => r(part(key, c)), 0))));
try {
  worker = new Worker(new URL('./figure-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    wait.get(data.id)?.done(data.p);
    wait.delete(data.id);
  };
  worker.onerror = () => {
    worker = null;
    for (const w of wait.values()) local(w.key, w.c).then(w.done);
    wait.clear();
  };
} catch {
  worker = null;
}
// c: 1 is finest
export function getPart(key, c) {
  const k = `${key} ${c}`;
  if (!made.has(k))
    made.set(
      k,
      worker
        ? new Promise((done) => {
            wait.set(++n, { key, c, done });
            worker.postMessage({ id: n, key, c });
          })
        : local(key, c),
    );
  return made.get(k);
}

// Start on your own person while the rest of the campus is still loading
const FINE = [1.9, 1.2]; // on phones, on computers
for (const k of partsOf(readLook())) getPart(k, FINE[matchMedia('(pointer: coarse)').matches ? 0 : 1]);

// One mesh for one look. Resolves to a geometry with skinning; colours come from paint().
export async function personGeometry(look, fine = true) {
  const P = await Promise.all(partsOf(look).map((k) => getPart(k, FINE[fine ? 1 : 0])));
  const sum = (k) => P.reduce((t, p) => t + p[k].length, 0),
    take = (k, T) => {
      const a = new T(sum(k));
      let o = 0;
      for (const p of P) {
        a.set(p[k], o);
        o += p[k].length;
      }
      return a;
    },
    g = new THREE.BufferGeometry(),
    idx = new Uint32Array(sum('idx'));
  let o = 0,
    v = 0;
  for (const p of P) {
    for (let i = 0; i < p.idx.length; i++) idx[o++] = p.idx[i] + v;
    v += p.slot.length;
  }
  g.setAttribute('position', new THREE.BufferAttribute(take('pos', Float32Array), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(take('nor', Float32Array), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(v * 3), 3));
  g.setAttribute('rough', new THREE.BufferAttribute(take('rough', Float32Array), 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(take('bone', Uint8Array), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(take('wgt', Float32Array), 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6);
  g.userData = { slot: take('slot', Uint8Array), tone: take('tone', Float32Array) };
  paint(g, look);
  return g;
}
export function paint(g, look) {
  const pal = palette(look),
    { slot, tone } = g.userData,
    a = g.attributes.color.array;
  for (let i = 0; i < slot.length; i++) {
    const c = pal[slot[i]];
    a[i * 3] = c.r * tone[i * 3];
    a[i * 3 + 1] = c.g * tone[i * 3 + 1];
    a[i * 3 + 2] = c.b * tone[i * 3 + 2];
  }
  g.attributes.color.needsUpdate = true;
}

export function readLook() {
  let s;
  try {
    s = JSON.parse(localStorage.getItem('campus-look'));
  } catch {}
  const o = { ...DEFAULT_LOOK };
  for (const k in o) if (s && Object.hasOwn(LOOKS[k].set, s[k])) o[k] = s[k];
  return o;
}
export const saveLook = (o) => {
  try {
    localStorage.setItem('campus-look', JSON.stringify(o));
  } catch {}
};
