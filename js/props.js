// Where the outdoor things stand: benches, bikes, cars, signs, sculptures, kerbs, road markings.
//
// Known places come from the college's sculpture guide and safety page, from its news, and from the 2023 aerial
// photo (parking rows, crossings). They are marked "known". Everything else is placed by rule where such things
// usually stand, and is a guess.
import * as THREE from 'three';
import { Buf, col, inPoly, edgeDist, segDist } from './geo.js';
import * as T from './textures.js';
import * as P from './parts.js';
import { TABLES } from './cafe.js';

export const flowerBeds = []; // [x, z, along, across, half depth], read by planting() for bare soil
export const saplings = []; // extra trees: [x, z, height, radius, kind, hue]

export const pads = []; // outlines of small concrete pads, where no grass grows

const SERIF = 'Georgia,"Times New Roman",serif',
  SANS = '"Helvetica Neue",Arial,sans-serif',
  aim = (x, z, tx, tz) => Math.atan2(tx - x, tz - z),
  far2 = (l, x, z, d) => l.every((p) => Math.hypot(p[0] - x, p[1] - z) > d);

function signTexts() {
  const S = new P.Signs(),
    text = (key, w, h, bg, ink, font, lines, frame) =>
      S.add(key, w, h, (x) => {
        x.fillStyle = bg;
        x.fillRect(0, 0, w, h);
        if (frame) {
          x.strokeStyle = ink;
          x.lineWidth = 3;
          x.strokeRect(6, 6, w - 12, h - 12);
        }
        x.fillStyle = ink;
        x.font = font;
        lines.forEach((t, i) => x.fillText(t, w / 2, (h * (i + 0.5)) / lines.length + 2, w - 24));
      });
  S.add('college', 1200, 153, (x, w, h) => {
    x.fillStyle = '#d8c69c';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#26221d';
    x.lineWidth = 4;
    x.strokeRect(12, 12, w - 24, h - 24);
    x.fillStyle = '#1f1b17';
    x.font = '700 78px ' + SERIF;
    x.fillText('THE COLLEGE OF WOOSTER', w / 2, h / 2 + 4, w - 70);
  });
  S.add('emergency', 64, 224, (x, w, h) => {
    x.fillStyle = '#20262e';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.font = '700 38px ' + SANS;
    x.translate(w / 2, h / 2);
    x.rotate(-Math.PI / 2);
    x.fillText('EMERGENCY', 0, 2, h - 12);
  });
  S.add('recycle', 64, 64, (x) => {
    x.fillStyle = '#1b1d1f';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#e6b31e';
    x.font = '700 54px ' + SERIF;
    x.fillText('W', 32, 36);
  });
  text('1907', 90, 128, '#a98a68', '#4c3a29', '700 26px ' + SERIF, ['CLASS', 'OF', '1907']);
  S.add('stop', 128, 128, (x) => {
    x.fillStyle = '#b1161d';
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#f4f2ee';
    x.lineWidth = 5;
    x.beginPath();
    for (let i = 0; i < 8; i++) x.lineTo(64 + Math.cos(((i + 0.5) / 8) * 6.2832) * 62, 64 + Math.sin(((i + 0.5) / 8) * 6.2832) * 62);
    x.closePath();
    x.stroke();
    x.fillStyle = '#f4f2ee';
    x.font = '700 42px ' + SANS;
    x.fillText('STOP', 64, 67);
  });
  const street = (t) => text(t, 256, 48, '#1d6b3f', '#fff', '700 32px ' + SANS, [t]),
    arm = (t) => text('>' + t, 320, 50, '#17181a', '#efe6cd', '600 28px ' + SERIF, [t]),
    name = (t) => {
      S.x.font = '700 40px ' + SERIF;
      const w = Math.ceil(S.x.measureText(t).width) + 50;
      text('#' + t, w, 68, '#d8c69c', '#1f1b17', '700 40px ' + SERIF, [t], true);
      return w / 162;
    };
  return { S, street, arm, name };
}

// Rows of parking stalls read off the aerial photo (known): line the noses touch, from, to, sides, along x or z
const ROWS = [
  ['x', 51.5, 113, 157, [1, -1]],
  ['x', 70, 100, 152, [1, -1]],
  ['x', 89.3, 97, 123, [-1]],
  ['x', 89.3, 126, 151, [1, -1]],
  ['x', 108, 122, 150, [-1]],
  ['z', -307, 4, 44, [1, -1]],
  ['z', -326, 4, 44, [1, -1]],
  ['z', -290, 4, 44, [-1]],
  ['x', -276.3, -110, -80, [1, -1]],
  ['x', -257.5, -153, -141, [-1]],
  ['x', -257.5, -103, -82, [-1]],
  ['x', -277.5, -153, -125, [1]],
  ['x', -296.5, -104, -82, [1]],
  ['x', 212, -118, -92, [1]],
  ['x', 111.8, -336, -266, [1]],
  // the lots by the stadium are along their edges, as in the photo, but the exact lines are a guess
  ['x', 109.5, 186, 262, [-1]],
  ['x', 93, 184, 224, [1]],
];

export function furnish({ D, ground, blds, isGrass, cover, lamps, solids, U, glow, root }) {
  const at = (x, z) => ground.sample(x, z),
    R = T.rng(4711),
    yard = new P.Yard(),
    seats = [],
    taken = [],
    { S, street, arm, name } = signTexts(),
    byKey = (k) => blds.find((b) => b.key === k),
    doors = blds.flatMap((b) => b.doors.map((d) => ({ b, d, x: d.seg.a[0] + d.seg.d[0] * d.u, z: d.seg.a[1] + d.seg.d[1] * d.u, n: d.seg.n, t: d.seg.d })));
  // ground cover under a point: [concrete or clay, brick, asphalt]
  const under = (x, z) => {
    const i = Math.round((x - ground.x0) * 2),
      j = Math.round((z - ground.z0) * 2),
      o = (j * cover.w + i) * 4;
    return i < 0 || j < 0 || i >= cover.w || j >= cover.h ? [0, 0, 0] : [cover.data[o], cover.data[o + 1], cover.data[o + 2]];
  };
  const tar = (x, z) => under(x, z)[2] > 128,
    walls = blds.flatMap((b) => b.data.parts.map((p) => {
      const X = p.p.map((q) => q[0]), Z = p.p.map((q) => q[1]);
      return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), p.p];
    })),
    outside = (x, z, m) => !walls.some((w) => x > w[0] - m && x < w[2] + m && z > w[1] - m && z < w[3] + m && (inPoly(x, z, w[4]) || edgeDist(x, z, w[4]) < m)),
    // clear way in front of doors, 6 m deep
    atDoor = (x, z) =>
      doors.some((q) => {
        const a = x - q.x,
          c = z - q.z,
          o = a * q.n[0] + c * q.n[1];
        return o > -1 && o < 7 && Math.abs(a * q.t[0] + c * q.t[1]) < 1.7 + q.d.w / 2;
      }),
    wood = new Map(), // trees by 10 m square
    noTree = (x, z, m) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) for (const t of wood.get(Math.floor(x / 10 + i) + '|' + Math.floor(z / 10 + j)) || []) if (Math.hypot(t[0] - x, t[1] - z) < m) return false;
      return true;
    },
    // is a disc of lawn free here?
    free = (x, z, r) =>
      isGrass(x, z) &&
      [0, 1, 2, 3, 4, 5].every((i) => isGrass(x + Math.cos(i * 1.05) * r, z + Math.sin(i * 1.05) * r)) &&
      !atDoor(x, z) &&
      outside(x, z, r + 0.2) &&
      taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > t[2] + r) &&
      lamps.every((l) => Math.hypot(l[0] - x, l[2] - z) > r + 0.3) &&
      noTree(x, z, r + 0.5);
  for (const t of D.trees) {
    const k = Math.floor(t[0] / 10) + '|' + Math.floor(t[1] / 10);
    wood.has(k) ? wood.get(k).push(t) : wood.set(k, [t]);
  }
  // Put a thing down: draw it, make it solid, list its seats. heading: the way it faces, 0 = south (+z)
  const place = (part, x, z, heading, o = {}) => {
    const y = o.y ?? at(x, z),
      c = Math.cos(heading),
      s = Math.sin(heading),
      go = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    yard.put(part, x, y, z, heading, o);
    if (!o.soft) for (const [a, b, r] of part.pins || []) solids.push([...go(a, b), r]);
    for (const [a, h, b, turn = 0] of part.seats || []) {
      const q = go(a, b);
      seats.push({ x: q[0], y: y + h, z: q[1], heading: heading + turn, kind: o.kind || 'bench' });
    }
    taken.push([x, z, o.room ?? 0.8]);
  };
  // Look for free lawn around a point, nearest first
  const spot = (x, z, r, reach = 8, ok = () => true) => {
    for (let d = 0; d <= reach; d += 0.5)
      for (let i = 0, n = d ? Math.ceil(d * 5) : 1; i < n; i++) {
        const a = (i / n) * 6.2832,
          p = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        if (free(...p, r) && ok(...p)) return p;
      }
    return null;
  };
  const small = { group: 'small' },
    decal = new Decals(at);

  // --- Known works of art and signs ---------------------------------------------------------------------------
  {
    const e = P.entrance(S);
    place(e, -211, 236, 0, { room: 5 });
    for (let i = 0; i < 26; i++) if (i % 13 !== 6) yard.put(P.flowers(31 + (i % 4), 0.42), -214.4 + (i % 13) * 0.57, at(-211, 237), 236.62 + ((i / 13) | 0) * 0.42, i * 1.7, { group: 'green', tint: col(i % 3 ? '#f0bd22' : '#e8e4d6') });
    place(P.doubleCore(), -202.5, 152.7, 0.35, { room: 2.4 });
    place(P.omnibus(), -166.3, 92, -1.57, { room: 1.8 });
    place(P.sundial(S), -225, 42, 0, { room: 1.6 });
    place(P.doves(), -210, -82.6, 0, { room: 1.4 });
    // by the family patio between Lowry and the Scot Center; the exact spot is not published
    place(P.piper(), 97, -6, -1.2, { room: 1.6 });
    // magnolia and daffodils near the sundial, from a photo on the college's site
    const f = [P.flowers(3, 0.38), P.flowers(5, 0.34)];
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = 1.0 + 1.5 * Math.sqrt(i / 46),
        x = -225 + Math.cos(a) * r,
        z = 42 + Math.sin(a) * r * 0.8;
      if (isGrass(x, z)) yard.put(f[i % 2], x, at(x, z), z, i, { group: 'green', tint: col(i % 5 ? '#f3c92b' : '#f4efdc') });
    }
    flowerBeds.push([-225, 42, [1, 0], [0, 1], 2.0], [-224, 42, [1, 0], [0, 1], 1.7], [-226, 42, [1, 0], [0, 1], 1.7]);
  }
  // Young black gums on both sides of the walk to the arch, planted in fall 2025 (known: fourteen, both sides)
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      const x = -195.4 + s * 5.4,
        z = 31 + i * 11.6;
      if (!isGrass(x, z) || !noTree(x, z, 2.5)) continue;
      saplings.push([x, z, 3.3 + R() * 0.5, 1.0, 7, 0.41 + R() * 0.1]);
      solids.push([x, z, 0.16]);
      taken.push([x, z, 1]);
    }
  // Emergency phones (known: the map on the safety page; the look of the post is a guess)
  const phone = P.phone(S);
  for (const [x, z] of [[-228, -90], [-145.6, -4.8], [-164, 137], [-204, 238], [22, -95.6], [-10.6, 101]]) {
    const p = spot(x, z, 0.35, 6);
    if (p) place(phone, ...p, R() * 6.28, { room: 0.6 });
  }

  // --- Benches beside the brick walks, facing them ---------------------------------------------------------------
  const bench = P.bench(),
    bin = P.bin(S),
    pad = (x, z, h, w, d) => decal.sheet(x, z, h, w, d, 0.035);
  {
    let k = 0;
    for (const w of D.ways) {
      if (!w.brick) continue;
      for (let i = 1; i < w.p.length; i++) {
        const [ax, az] = w.p[i - 1],
          [bx, bz] = w.p[i],
          L = Math.hypot(bx - ax, bz - az),
          d = [(bx - ax) / L, (bz - az) / L];
        for (let t = 7; t < L - 5; t += 15) {
          const s = ++k % 2 ? 1 : -1,
            n = [-d[1] * s, d[0] * s],
            o = w.w / 2 + 1.15,
            x = ax + d[0] * t + n[0] * o,
            z = az + d[1] * t + n[1] * o;
          if (!far2(seats.map((q) => [q.x, q.z]), x, z, 11) || !free(x + n[0] * 0.2, z + n[1] * 0.2, 0.85)) continue;
          const h = Math.atan2(-n[0], -n[1]);
          place(bench, x, z, h, { room: 1.1 });
          pad(x - n[0] * 0.05, z - n[1] * 0.05, h, 2.1, 1.0);
          const bx2 = x + d[0] * 1.7,
            bz2 = z + d[1] * 1.7;
          if (k % 3 === 0 && free(bx2, bz2, 0.4)) place(bin, bx2, bz2, h, { ...small, room: 0.5 });
        }
      }
    }
  }
  // Black and gold garden chairs under the oaks (known from photos; places are a guess)
  {
    const chair = P.adirondack(),
      K = [col('#e2aa1c'), col('#1c1c1e')];
    let n = 0;
    for (const [x, z] of [[-236, -38], [-214, -56], [-183, -44], [-160, -52], [-206, -26], [-148, -28], [-248, -62]]) {
      const p = spot(x, z, 2.2, 9);
      if (!p) continue;
      const m = 3 + (n % 2);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * 4.4 + n,
          cx = p[0] + Math.cos(a) * 1.35,
          cz = p[1] + Math.sin(a) * 1.35;
        place(chair, cx, cz, aim(cx, cz, ...p) + (R() - 0.5) * 0.4, { ...small, tint: K[(i + n) % 2], kind: 'lounge', room: 0.3 });
      }
      taken.push([...p, 2.2]);
      n++;
    }
  }
  // Tables: wooden ones at Bissman, gold umbrellas at Compton (known from photos), plain ones on the Lowry terrace
  {
    const pic = P.picnic(),
      sun = P.cafe(true),
      plain = P.cafe(false),
      near = (k, part, n, r, o, fx = 0, fz = 0) => {
        const b = byKey(k),
          q = b && (b.doors.find((d) => d.main) || b.doors[0]);
        if (!q) return;
        const x = q.seg.a[0] + q.seg.d[0] * q.u + q.seg.n[0] * 9 + fx,
          z = q.seg.a[1] + q.seg.d[1] * q.u + q.seg.n[1] * 9 + fz;
        for (let i = 0; i < n; i++) {
          const p = spot(x, z, r, 16);
          if (!p) return;
          place(part, ...p, R() * 6.28, { kind: 'table', room: r + 0.2, ...o });
          if (part !== pic) pad(...p, 0, 3.0, 3.0);
        }
      };
    near('bissman', pic, 3, 1.3);
    near('kittredge', pic, 2, 1.3);
    near('compton', sun, 4, 1.5);
    const kc = byKey('kauke').cellar;
    TABLES.forEach(([x, z], i) => {
      yard.put(plain, x, kc.f0, z, i * 1.3);
      solids.push([x, z, 0.62]);
    });
    for (const [x, z] of [[91, -24], [91, -18], [91, -12], [106, 0.2], [101.5, -0.3]]) if (outside(x, z, 1.6)) place(plain, x, z, R() * 6, { kind: 'table', room: 1.4 });
  }

  // --- At the doors: name boards, bike racks, planters -------------------------------------------------------------
  const rack = P.rack(),
    bikes = [P.bike(false), P.bike(true)],
    paint = ['#a9252b', '#22457a', '#2f6b52', '#c9ccce', '#1f2124', '#d98a1f', '#6d7f8d', '#e4e2da'].map(col),
    SHORT = { pec: 'Armington Physical Education Center', timken: 'Timken Science Library', williams: 'Williams Hall of Life Science', longbrake: 'Longbrake Wellness Center', admissions: 'Gault Admissions Center', ebert: 'Ebert Art Center' };
  for (const b of blds) {
    if (/stand|power|president|schoolhouse/.test(b.key) || !b.doors.length) continue;
    const d = b.doors.find((q) => q.main) || b.doors.find((q) => !q.closed) || b.doors[0],
      n = d.seg.n,
      t = d.seg.d,
      dx = d.seg.a[0] + t[0] * d.u,
      dz = d.seg.a[1] + t[1] * d.u,
      rel = (u, v) => [dx + t[0] * u + n[0] * v, dz + t[1] * u + n[1] * v],
      face = Math.atan2(n[0], n[1]);
    const text = SHORT[b.key] || b.name.replace(/ \(.*| in Frick Hall| \/ .*/g, ''),
      w = name(text),
      r = w / 2 + 0.1;
    // the first free place to one side of the door and a few metres out
    let done = false;
    for (let v = 6.5; v < 15 && !done; v += 1)
      for (const u of [4.5, -4.5, 6, -6, 8, -8, 10, -10]) {
        const p = rel(u, v);
        if (!free(...p, r) || !outside(...p, 2.6)) continue;
        place(P.board(S, '#' + text, w), ...p, face, { room: 0.9 });
        done = true;
        break;
      }
    if ((b.enter && b.key !== 'taylor') || /lowry|scot|pec|gaultlib|andrewslib|ebert|scheide|williams|luce/.test(b.key))
      for (const u of [7, -7, 9, -9, 12, -12, 15, -15]) {
        const p = [3.2, 4.2, 5.4].map((v) => rel(u, v)).find((q) => free(...q, 1.7) && outside(...q, 2));
        if (!p) continue;
        place(rack, ...p, face, { ...small, room: 2.2 });
        pad(...p, face, 4.6, 2.2);
        const c = Math.cos(face),
          s = Math.sin(face);
        for (let i = 0; i < 9; i++) {
          if (R() > 0.42) continue;
          const o = -1.6 + i * 0.4 + 0.1,
            q = R() < 0.5 ? 0 : Math.PI;
          yard.put(bikes[(R() * 2) | 0], p[0] + o * c + 0.1 * s, at(...p), p[1] - o * s + 0.1 * c, face + q + (R() - 0.5) * 0.1, { group: R() < 0.6 ? 'green' : 'small', tint: paint[(R() * 8) | 0], tip: (R() - 0.5) * 0.14 });
        }
        break;
      }
  }
  {
    const pot = P.planter(),
      bloom = [P.flowers(41, 0.5), P.flowers(43, 0.42)];
    for (const k of ['lowry', 'gaultlib', 'andrewslib', 'scheide', 'alumni', 'admissions', 'mcgaw', 'ebert']) {
      const b = byKey(k),
        d = b && (b.doors.find((q) => q.main) || b.doors[0]);
      if (!d) continue;
      for (const s of [-1, 1]) {
        const u = d.u + s * (d.w / 2 + 1.3),
          x = d.seg.a[0] + d.seg.d[0] * u + d.seg.n[0] * 1.1,
          z = d.seg.a[1] + d.seg.d[1] * u + d.seg.n[1] * 1.1;
        if (!outside(x, z, 0.5) || b.ramps.length) continue;
        place(pot, x, z, 0, { ...small, room: 0.6 });
        for (let i = 0; i < 7; i++) yard.put(bloom[i % 2], x + Math.cos(i * 2.4) * 0.1 * (i % 4), at(x, z) + 0.5, z + Math.sin(i * 2.4) * 0.1 * (i % 4), i, { group: 'green', tint: col(['#c8324a', '#f0bd22', '#8d4fae'][i % 3]) });
      }
    }
  }

  for (const h of D.old || []) {
    // student houses: beside the front walk, on whichever side is free
    const text = h.name,
      w = name(text),
      p = h.sign.find((q) => free(...q, w / 2 + 0.1)) || h.sign.find((q) => outside(...q, 0.5) && noTree(...q, 0.5));
    if (p) place(P.board(S, '#' + text, w), ...p, h.front[2], { room: 0.9 });
  }

  // --- Finger posts at the main crossings of the walks ---------------------------------------------------------------
  {
    const goal = { 'KAUKE HALL': [-195, 5], 'LOWRY CENTER': [47, -5], 'GAULT LIBRARY': [-71, 14], 'MCGAW CHAPEL': [-246, 75], 'SCOT CENTER': [150, -75], 'SCHEIDE MUSIC CENTER': [30, 165], 'OAK GROVE': [-200, -45], 'EBERT ART CENTER': [-195, -100], 'PAPP STADIUM': [270, 30], 'ADMISSIONS': [-168, 273] };
    for (const t in goal) arm(t);
    for (const [x, z, ...names] of [
      [-189, 122, 'KAUKE HALL', 'GAULT LIBRARY', 'ADMISSIONS', 'MCGAW CHAPEL'],
      [-188, -12, 'OAK GROVE', 'LOWRY CENTER', 'EBERT ART CENTER', 'GAULT LIBRARY'],
      [2, -20, 'LOWRY CENTER', 'SCOT CENTER', 'KAUKE HALL', 'PAPP STADIUM'],
      [-44, 104, 'SCHEIDE MUSIC CENTER', 'GAULT LIBRARY', 'PAPP STADIUM', 'KAUKE HALL'],
      [-100, -125, 'EBERT ART CENTER', 'SCOT CENTER', 'OAK GROVE', 'LOWRY CENTER'],
    ]) {
      const p = spot(x, z, 0.4, 9);
      if (p) place(P.finger(S, names.map((t, i) => ['>' + t, aim(...p, ...goal[t]), 2.62 - i * 0.22])), ...p, 0, { room: 0.6 });
    }
  }

  // --- Streets: kerbs, lines, crossings, stop signs --------------------------------------------------------------------
  const near = (x, z) => x > -372 && x < 300 && z > -402 && z < 330,
    named = D.ways.filter((w) => w.n && !/footway|path/.test(w.h)),
    kerb = col('#b7b3a9'),
    walkTo = (w, step, f) => {
      let rest = 0;
      for (let i = 1; i < w.p.length; i++) {
        const [ax, az] = w.p[i - 1],
          [bx, bz] = w.p[i],
          L = Math.hypot(bx - ax, bz - az),
          d = [(bx - ax) / L, (bz - az) / L];
        let t = rest;
        for (; t < L; t += step) if (near(ax + d[0] * t, az + d[1] * t)) f(ax + d[0] * t, az + d[1] * t, d);
        rest = t - L;
      }
    },
    crossings = D.ways.filter((w) => /crossing/.test(w.c));
  {
    const K = new Map();
    for (const w of named)
      walkTo(w, 2, (x, z, d) => {
        for (const s of [1, -1]) {
          const n = [-d[1] * s, d[0] * s],
            o = w.w / 2 + 0.1,
            a = [x + n[0] * o, z + n[1] * o],
            b = [a[0] + d[0] * 2, a[1] + d[1] * 2];
          // no kerb where another road, a drive or a crossing comes in
          if (tar(x + n[0] * (o + 1.1), z + n[1] * (o + 1.1)) || tar(b[0] + n[0] * 1.1, b[1] + n[1] * 1.1)) continue;
          if (crossings.some((c) => c.p.some((q, i) => i && segDist(a[0] + d[0], a[1] + d[1], ...c.p[i - 1], ...q) < 1.7))) continue;
          const g = Math.floor(a[0] / 64) + '|' + Math.floor(a[1] / 64);
          if (!K.has(g)) K.set(g, new P.Part().finish(0.9));
          const B = K.get(g),
            ya = at(...a),
            yb = at(...b),
            v = (p, y, h, off) => [p[0] + n[0] * off, y + h, p[1] + n[1] * off],
            k = P.shadeOf(kerb, 0.88 + R() * 0.2);
          B.quad(v(a, ya, 0.11, 0.02), v(b, yb, 0.11, 0.02), v(b, yb, 0.1, 0.19), v(a, ya, 0.1, 0.19), [0, 1, 0], null, k);
          B.quad(v(a, ya, -0.1, -0.02), v(b, yb, -0.1, -0.02), v(b, yb, 0.11, 0.02), v(a, ya, 0.11, 0.02), [-n[0], 0.3, -n[1]], null, P.shadeOf(k, 0.9));
          B.quad(v(a, ya, -0.1, 0.2), v(b, yb, -0.1, 0.2), v(b, yb, 0.1, 0.19), v(a, ya, 0.1, 0.19), [n[0], 0.2, n[1]], null, k);
        }
      });
    for (const [g, B] of K) {
      const [i, j] = g.split('|').map(Number);
      yard.put(B, (i + 0.5) * 64, 0, (j + 0.5) * 64, 0, { origin: true });
    }
  }
  const YEL = col('#c99a1c'),
    WHI = col('#d9d9d4'),
    joint = (x, z, own) => named.some((w) => w !== own && w.n !== own.n && w.p.some((q, i) => i && segDist(x, z, ...w.p[i - 1], ...q) < w.w / 2 + 5)) || CROSS.some((c) => Math.hypot(c[0] - x, c[1] - z) < 6);
  // Crossings painted as ladders, read off the aerial photo (known): centre of the crossing, direction walked, length
  const CROSS = [[-29, 37, 0, 12], [-29, -66, 0, 12]];
  for (const w of crossings)
    for (let i = 1; i < w.p.length; i++) {
      const [ax, az] = w.p[i - 1],
        [bx, bz] = w.p[i],
        L = Math.hypot(bx - ax, bz - az);
      let on = null;
      for (let t = 0; t <= L; t += 0.5) {
        const T2 = t + 0.5 <= L && tar(ax + ((bx - ax) * t) / L, az + ((bz - az) * t) / L);
        if (T2 && on == null) on = t;
        if (!T2 && on != null) {
          const m = (on + t) / 2;
          if (t - on > 4) CROSS.push([ax + ((bx - ax) * m) / L, az + ((bz - az) * m) / L, Math.atan2(bz - az, bx - ax), t - on]);
          on = null;
        }
      }
    }
  for (const [x, z, a, L] of CROSS) {
    if (!near(x, z)) continue;
    const e = [Math.cos(a), Math.sin(a)];
    for (let u = -L / 2 + 0.6; u < L / 2 - 0.2; u += 1.2) decal.line(x + e[0] * u + e[1] * 1.4, z + e[1] * u - e[0] * 1.4, x + e[0] * u - e[1] * 1.4, z + e[1] * u + e[0] * 1.4, 0.55, WHI);
  }
  for (const w of named) {
    const beall = /Beall/.test(w.n),
      main = beall || /Bever|Wayne/.test(w.n);
    let i = 0;
    if (main)
      walkTo(w, 2, (x, z, d) => {
        i++;
        if (joint(x + d[0], z + d[1], w)) return;
        const l = (o, len) => decal.line(x - d[1] * o, z + d[0] * o, x - d[1] * o + d[0] * len, z + d[0] * o + d[1] * len, 0.11, YEL);
        // Beall has a turning lane down the middle (known); the others get a plain double line
        for (const s of [1, -1]) {
          l(s * (beall ? 1.85 : 0.13), 2.02);
          if (beall && i % 6 < 2) l(s * 1.62, 2.02);
        }
      });
    walkTo(w, 47, (x, z, d) => {
      const o = (R() - 0.5) * w.w * 0.5;
      if (tar(x - d[1] * o, z + d[0] * o)) decal.disc(x - d[1] * o, z + d[0] * o, 0.34, col('#2b2a29'), col('#4a4744'));
    });
  }
  // Stop signs with street names where side streets meet a larger one (guess, by rule)
  {
    const posts = { 'Beall Avenue': 'Beall Ave', 'East University Street': 'E University St', 'East Pine Street': 'E Pine St', 'College Avenue': 'College Ave', 'North Bever Street': 'N Bever St', 'Spink Street': 'Spink St' };
    for (const t of Object.values(posts)) street(t);
    for (const [x, z, dx, dz, a, b] of [
      [-29, 120, 1, 0, 'Beall Ave', 'E University St'],
      [-29, 121, -1, 0, 'Beall Ave', 'E University St'],
      [-28, 253, 1, 0, 'Beall Ave', 'E Pine St'],
      [-196, 250, 0, -1, 'E Pine St', 'College Ave'],
      [-364, 118, -1, 0, 'N Bever St', 'E University St'],
      [-366, 249, -1, 0, 'N Bever St', 'E Pine St'],
      [166, 122, 0, -1, 'E University St', 'Spink St'],
    ]) {
      // to the right of a driver heading (dx, dz), just before the junction
      const back = Math.abs(dx) && /Beall/.test(a) ? 12.5 : 8,
        px = x - dx * back,
        pz = z - dz * back;
      let q = null;
      for (let o = 4.6; o < 7 && !q; o += 0.3) {
        const c = [px - dz * o, pz + dx * o];
        if (!tar(...c) && isGrass(...c)) q = c;
      }
      if (!q) continue;
      place(P.roadSign(S, 'stop', 8, 0.39, 2.3, [a, b]), ...q, Math.atan2(-dx, -dz), { room: 0.5 });
      const e = [px + dx * 0.8, pz + dz * 0.8];
      decal.line(e[0] - dz * 0.2, e[1] + dx * 0.2, e[0] - dz * 3.5, e[1] + dx * 3.5, 0.45, WHI);
    }
  }
  // Hydrants by the kerb (guess)
  {
    const h = P.hydrant();
    for (const w of named)
      walkTo(w, 118, (x, z, d) => {
        const o = w.w / 2 + 0.75,
          p = [x - d[1] * o, z + d[0] * o];
        if (isGrass(...p) && noTree(...p, 0.8) && !joint(x, z, w)) place(h, ...p, Math.atan2(d[1], -d[0]), { ...small, room: 0.4 });
      });
  }
  // Posts that keep cars off the walk where University Street stops at the quad (guess). 3 m apart, so carts pass.
  {
    const b = P.bollard();
    for (const x of [-244.5, -149.5]) for (const o of [-4.5, -1.5, 1.5, 4.5]) if (outside(x, 118.6 + o, 0.5)) place(b, x, 118.6 + o, 0, { ...small, room: 0.4 });
  }

  // --- Parked cars ---------------------------------------------------------------------------------------------------------
  {
    const kinds = [P.car('sedan'), P.car('suv'), P.car('sedan'), P.car('suv'), P.car('truck')],
      pal = ['#b4b8bc', '#e6e6e3', '#1b1d20', '#6f1a20', '#1f3a5c', '#565d63', '#7b8089', '#dcdcd8', '#2c4a40', '#8a2622'].map(col),
      cars = [];
    const stall = (x, z, n, slant = 0) => {
      // x, z: middle of the nose line of one stall; n points into the stall
      const e = [-n[1], n[0]],
        c = [x + n[0] * 2.75, z + n[1] * 2.75],
        L = (s) => [x + e[0] * 1.35 * s, z + e[1] * 1.35 * s];
      for (const [u, v] of [[-1.2, 0.5], [1.2, 0.5], [-1.2, 5.2], [1.2, 5.2]]) if (!tar(x + e[0] * u + n[0] * v, z + e[1] * u + n[1] * v)) return;
      if (!outside(...c, 2.8)) return;
      for (const s of [-1, 1]) {
        const p = L(s);
        decal.line(...p, p[0] + n[0] * 5.3 + e[0] * slant, p[1] + n[1] * 5.3 + e[1] * slant, 0.1, WHI);
      }
      if (R() > 0.56 || !far2(cars, ...c, 2.4)) return;
      cars.push(c);
      const back = R() < 0.18 ? 0 : Math.PI;
      place(kinds[(R() * 5) | 0], c[0] + (R() - 0.5) * 0.25, c[1] + (R() - 0.5) * 0.25, Math.atan2(n[0], n[1]) + back + (R() - 0.5) * 0.05, { tint: pal[(R() * 10) | 0], room: 2 });
    };
    for (const [ax, c, t0, t1, sides] of ROWS)
      for (let t = t0 + 1.35; t < t1; t += 2.7) for (const s of sides) ax === 'x' ? stall(t, c, [0, s]) : stall(c, t, [s, 0]);
  }

  // --- Behind the buildings: electrical cabinets (guess) ----------------------------------------------------------------------
  {
    const c = P.cabinet();
    for (const b of blds) {
      if (/house|manor|cottage|president|stand|power|alumni/.test(b.key)) continue;
      const d = b.doors.find((q) => q.main) || b.doors[0];
      let best = null;
      for (const s of b.segs) {
        if (s.y0 != null || s.L < 6) continue;
        const u = s.L * 0.5,
          x = s.a[0] + s.d[0] * u + s.n[0] * 3.1,
          z = s.a[1] + s.d[1] * u + s.n[1] * 3.1;
        if (!free(x, z, 1.1)) continue;
        const q = d ? Math.hypot(x - d.seg.a[0] - d.seg.d[0] * d.u, z - d.seg.a[1] - d.seg.d[1] * d.u) : 1;
        if (!best || q > best[0]) best = [q, x, z, Math.atan2(s.n[0], s.n[1])];
      }
      if (best) place(c, best[1], best[2], best[3], { ...small, room: 1.2 });
    }
  }
  // --- The Learning Garden (known: it exists here; the beds inside are a guess) ---
  {
    const g = D.areas.find((a) => /Learning Garden/.test(a.n)),
      bed = P.growBed(),
      leaf = [P.flowers(61, 0.45), P.flowers(67, 0.3)];
    for (let i = 0; g && i < 12; i++) {
      const x = -122.5 + (i % 3) * 4.4,
        z = 264 + ((i / 3) | 0) * 6;
      if (!inPoly(x, z, g.p)) continue;
      place(bed, x, z, Math.PI / 2, { ...small, room: 1.5 });
      for (let j = 0; j < 10; j++) yard.put(leaf[i % 2], x - 0.3 + (j % 2) * 0.6, at(x, z) + 0.25, z - 0.95 + (j >> 1) * 0.46, j, { group: 'green', tint: col(['#d23b2a', '#e8e2d0', '#7d3f98', '#e9b21c'][i % 4]) });
    }
  }
  // --- Chain-link fences around the ball fields (known: mapped) ---
  const fences = fence(D, at, solids);

  // --- Winter: snow in the arch (an old custom: students fill it hoping for a day off), snowmen, tracks ------------------------
  {
    const k = byKey('kauke'),
      y = k.f0;
    for (const [x, a, q] of [[-197.68, Math.PI / 2, 5], [-193.12, -Math.PI / 2, 9]]) yard.put(P.drift(16.5, 1.15, 1.75, q), x, y - 0.02, 7.7, a, { group: 'winter' });
    const sh = P.shovel();
    // two shovels against the wall of the landing
    yard.put(sh, -198.42, y + 0.1, 18.3, Math.PI / 2, { group: 'winter', tip: -0.16 });
    yard.put(sh, -198.42, y + 0.1, 18.95, Math.PI / 2, { group: 'winter', tip: -0.19 });
    const m = P.snowman();
    for (const [x, z, h] of [[-184, 47, -0.7], [-211, -48, 0.9], [-128, -188, 2]]) {
      const p = spot(x, z, 0.7, 8);
      if (p) yard.put(m, p[0], at(...p) - 0.04, p[1], h, { group: 'winter', scale: 0.9 + R() * 0.2 });
    }
  }
  const tracks = new Decals(at);
  {
    const W = col('#8fa0ba');
    for (const [ax, az, bx, bz] of [
      [-190, 112, -160, 44], [-201, 108, -222, 58], [-187, 30, -165, 74], [-212, 66, -198, 26], [-179, -6, -205, -70], [-215, -14, -186, -66], [-150, -18, -178, -72], [-236, -28, -212, -74],
      [-118, -172, -170, -226], [-92, -238, -132, -170], [-60, -236, -88, -200], [-14, -170, -48, -232], [-30, 60, -52, 98], [6, 38, 40, 34], [-206, 190, -222, 160], [80, -60, 60, -30],
    ]) {
      const L = Math.hypot(bx - ax, bz - az),
        d = [(bx - ax) / L, (bz - az) / L],
        w = 1 + R() * 2;
      for (let t = 0, i = 0; t < L; t += 0.72, i++) {
        const o = Math.sin((t / L) * 6.28) * w,
          x = ax + d[0] * t - d[1] * (o + (i % 2 ? 0.1 : -0.1)),
          z = az + d[1] * t + d[0] * (o + (i % 2 ? 0.1 : -0.1));
        if (isGrass(x, z) && outside(x, z, 0.5)) tracks.foot(x, z, d, W);
      }
    }
  }

  // --- Put it all in the scene ---
  const night = { value: 0 },
    mat = P.yardMaterial(S, U, night),
    drawn = decal.mesh(U, false),
    steps = tracks.mesh(U, true);
  yard.build(root, mat);
  root.add(drawn, steps, ...fences);
  let lx = 1e9,
    lz = 0,
    was = -1;
  return {
    seats,
    update(x, z) {
      const winter = U.uSnow.value > 0.5 ? 1 : 0;
      night.value = Math.min(1, glow.emissiveIntensity / 3) * 3;
      if (Math.hypot(x - lx, z - lz) < 5 && winter === was) return;
      lx = x;
      lz = z;
      was = winter;
      yard.update(x, z, winter);
      steps.visible = !!winter;
    },
  };
}

// Paint on the ground: thin strips that follow the terrain
class Decals {
  constructor(at) {
    this.at = at;
    this.b = new Buf();
    this.b.a = [];
  }
  strip(x0, z0, x1, z1, w, k, lift = 0.02) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.ceil(L / 1.1)),
      e = [(-(z1 - z0) / L) * (w / 2), ((x1 - x0) / L) * (w / 2)],
      p = (t, s) => {
        const x = x0 + ((x1 - x0) * t) / n + e[0] * s,
          z = z0 + ((z1 - z0) * t) / n + e[1] * s;
        return [x, this.at(x, z) + lift, z];
      };
    for (let i = 0; i < n; i++) this.b.quad(p(i, -1), p(i + 1, -1), p(i + 1, 1), p(i, 1), [0, 1, 0], null, k);
  }
  line(...a) {
    this.strip(...a);
  }
  // concrete pad, d deep along the heading h
  sheet(x, z, h, w, d, lift) {
    const s = Math.sin(h),
      c = Math.cos(h),
      n = Math.ceil(d / 1.1),
      p = (a, b) => [x + (c * w * a + s * d * b) / 2, z + (c * d * b - s * w * a) / 2];
    pads.push([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)]);
    for (let i = 0; i < n; i++) {
      const o = -d / 2 + ((i + 0.5) * d) / n;
      this.strip(x + s * o - (c * w) / 2, z + c * o + (s * w) / 2, x + s * o + (c * w) / 2, z + c * o - (s * w) / 2, d / n, [-1, 0.36, 0.33], lift);
    }
  }
  disc(x, z, r, k, rim) {
    const y = this.at(x, z) + 0.025;
    for (const [q, c, l] of [[r + 0.07, rim, 0], [r, k, 0.004]])
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.2832,
          b = ((i + 1) / 14) * 6.2832;
        this.b.tri([x, y + l, z], [x + Math.cos(a) * q, y + l, z + Math.sin(a) * q], [x + Math.cos(b) * q, y + l, z + Math.sin(b) * q], [0, 1, 0], null, c);
      }
  }
  foot(x, z, d, k) {
    const y = this.at(x, z) + 0.02,
      p = (a) => [x + d[0] * Math.cos(a) * 0.15 - d[1] * Math.sin(a) * 0.055, y, z + d[1] * Math.cos(a) * 0.15 + d[0] * Math.sin(a) * 0.055];
    for (let i = 1; i < 6; i++) this.b.tri(p(0), p((i / 7) * 6.2832), p(((i + 1) / 7) * 6.2832), [0, 1, 0], null, k);
  }
  mesh(U, snowy) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uSnow = U.uSnow;
      s.uniforms.tNoise = U.tNoise;
      s.uniforms.tCon = { value: T.concrete() };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tNoise,tCon; uniform float uSnow;').replace(
        '#include <color_fragment>',
        snowy
          ? 'diffuseColor.rgb=vColor; diffuseColor.a=.75;'
          : `vec4 na=texture2D(tNoise,vW.xz/2.3),nb=texture2D(tNoise,vW.xz/11.); vec3 con=texture2D(tCon,vW.xz/1.8).rgb*vec3(.9,.91,.92)*mix(.8,1.05,nb.r);
bool pad=vColor.r<0.; diffuseColor.rgb=pad?con:vColor*mix(.8,1.05,na.g); float d=distance(vW,cameraPosition);
diffuseColor.a=(pad?1.:mix(.95,.35,smoothstep(.45,.72,na.r*.6+nb.g*.4)))*(1.-uSnow*(pad?.75:.6+.4*nb.r))*(1.-smoothstep(180.,260.,d));`,
      );
    };
    m.customProgramCacheKey = () => 'decal' + snowy;
    const M = new THREE.Mesh(this.b.geometry(), m);
    M.receiveShadow = true;
    M.frustumCulled = false;
    M.renderOrder = 1;
    return M;
  }
}

// Chain-link, 1.8 m tall
function fence(D, at, solids) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff';
  x.lineWidth = 3.4;
  for (const s of [-64, 0, 64]) {
    x.beginPath();
    x.moveTo(s, 0);
    x.lineTo(s + 64, 64);
    x.moveTo(s + 64, 0);
    x.lineTo(s, 64);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  const net = new Buf(),
    bar = new Buf(),
    K = col('#5b6063'),
    H = 1.8;
  for (const a of D.areas) {
    if (a.k !== 'fence') continue;
    for (let i = 1; i < a.p.length; i++) {
      const [ax, az] = a.p[i - 1],
        [bx, bz] = a.p[i],
        L = Math.hypot(bx - ax, bz - az),
        n = Math.max(1, Math.round(L / 3)),
        p = (j) => [ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n],
        N = [-(bz - az) / L, 0, (bx - ax) / L];
      for (let j = 0; j < n; j++) {
        const q = p(j),
          r = p(j + 1),
          y0 = at(...q),
          y1 = at(...r),
          w = L / n / 0.13;
        net.quad([q[0], y0, q[1]], [r[0], y1, r[1]], [r[0], y1 + H, r[1]], [q[0], y0 + H, q[1]], N, [0, 0, w, 0, w, H / 0.13, 0, H / 0.13], K);
        bar.box(...q, [1, 0], 0.03, 0.03, y0 - 0.2, y0 + H + 0.06, K);
        bar.beam([q[0], y0 + H, q[1]], [r[0], y1 + H, r[1]], 0.04, K);
        for (let e = 0; e < L / n; e += 0.5) solids.push([q[0] + ((r[0] - q[0]) * e * n) / L, q[1] + ((r[1] - q[1]) * e * n) / L, 0.28]);
      }
    }
  }
  if (net.empty) return [];
  const A = new THREE.Mesh(net.geometry(), new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 })),
    B = new THREE.Mesh(bar.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }));
  A.receiveShadow = B.receiveShadow = B.castShadow = true;
  return [A, B];
}
