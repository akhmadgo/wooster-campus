// Materials and canvas textures for the interiors. Everything is drawn once, on first use.
import * as THREE from 'three';

const rng = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h, rng(w * 7 + h * 3 + draw.toString().length));
  return c;
};
const texture = (c, data) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (!data) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.keep = 1;
  return t;
};
const rgb = (a, f = 1) => `rgb(${a.map((v) => Math.max(0, Math.min(255, v * f)) | 0)})`;
const speck = (x, w, h, r, n, a, s = 2) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * a})`;
    x.fillRect(r() * w, r() * h, 1 + r() * s, 1 + r() * s);
  }
};
const grain = (x, a, b, w, h, r, n, dark, alpha) => {
  // long, slightly wavy streaks along x
  for (let i = 0; i < n; i++) {
    const y = b + r() * h,
      k = r() * 5 - 2.5;
    x.strokeStyle = `rgba(${dark},${r() * alpha})`;
    x.lineWidth = 0.5 + r() * 1.6;
    x.beginPath();
    x.moveTo(a, y);
    x.bezierCurveTo(a + w * 0.3, y + k, a + w * 0.6, y - k, a + w, y + k * 0.6);
    x.stroke();
  }
};

// --- Atlas: 8 x 4 cells of 256 px ---------------------------------------------------------------
export const CELL = {
  plain: 0,
  wood: 1,
  weave: 2,
  leather: 3,
  circles: 4,
  diamonds: 5,
  strie: 6,
  blocks: 7,
  crumple: 8,
  stripes: 9,
  plaid: 10,
  leaves: 11,
  dots: 12,
  waves: 13,
  lattice: 14,
  persian: 15,
  poster: 16, // eight of them
  books: 24,
  books2: 25,
  cork: 26,
  board: 27,
  screen: 28,
  stone: 29,
  desert: 30,
  mandala: 31,
  posterB: 32, // eight more
  marble: 40,
  globe: 41,
};
export const ROWS = 6; // of eight cells
// One of sixteen pictures
export const poster = (i) => (i % 16 < 8 ? CELL.poster + (i % 16) : CELL.posterB + (i % 16) - 8);
const S = 256;
const fill = (x, c) => {
    x.fillStyle = c;
    x.fillRect(0, 0, S, S);
  },
  words = (x, lines, c, size, y) => {
    x.fillStyle = c;
    x.textAlign = 'center';
    x.font = `900 ${size}px Arial Black, sans-serif`;
    lines.forEach((t, i) => x.fillText(t, S / 2, y + i * size * 1.05));
  };
const cells = {
  plain: (x, r) => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, S, S);
    speck(x, S, S, r, 700, 0.035);
  },
  wood: (x, r) => {
    x.fillStyle = '#efe6d8';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 14; i++) {
      x.fillStyle = `rgba(90,50,20,${r() * 0.07})`;
      x.fillRect(0, r() * S, S, 6 + r() * 26);
    }
    grain(x, 0, 0, S, S, r, 190, '70,35,12', 0.17);
  },
  weave: (x, r) => {
    x.fillStyle = '#e8e8e8';
    x.fillRect(0, 0, S, S);
    for (let j = 0; j < S; j += 2)
      for (let i = 0; i < S; i += 3) {
        const v = 212 + ((i / 3 + j / 2) % 2 ? 16 : 0) + r() * 26;
        x.fillStyle = rgb([v, v, v]);
        x.fillRect(i, j, 2, 1.4);
      }
  },
  leather: (x, r) => {
    x.fillStyle = '#f2f2f2';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 1600; i++) {
      x.strokeStyle = `rgba(0,0,0,${r() * 0.12})`;
      x.beginPath();
      x.arc(r() * S, r() * S, 1.5 + r() * 3, r() * 6, r() * 6 + 2);
      x.stroke();
    }
  },
  circles: (x, r) => {
    cells.weave(x, r);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        const X = (i + (j % 2) * 0.5) * 57,
          Y = j * 57 + 14;
        for (const [q, c] of [
          [25, 'rgba(60,50,45,.75)'],
          [20, 'rgba(235,225,205,.55)'],
          [14, 'rgba(60,50,45,.7)'],
          [7, 'rgba(235,225,205,.6)'],
        ]) {
          x.fillStyle = c;
          x.beginPath();
          x.arc(X, Y, q, 0, 7);
          x.fill();
        }
      }
  },
  diamonds: (x, r) => {
    cells.weave(x, r);
    x.lineWidth = 3;
    for (let j = -1; j < 9; j++)
      for (let i = -1; i < 9; i++) {
        const X = i * 32 + 16,
          Y = j * 32 + 16;
        x.fillStyle = (i + j) % 2 ? 'rgba(50,70,90,.65)' : 'rgba(250,245,230,.6)';
        x.beginPath();
        x.moveTo(X, Y - 13);
        x.lineTo(X + 11, Y);
        x.lineTo(X, Y + 13);
        x.lineTo(X - 11, Y);
        x.fill();
      }
  },
  strie: (x, r) => {
    x.fillStyle = '#dcdcdc';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(255,250,235,${r() * 0.25})`;
      x.fillRect(r() * S, r() * S, 10 + r() * 46, 1 + r() * 2);
    }
  },
  blocks: (x, r) => {
    x.fillStyle = '#555';
    x.fillRect(0, 0, S, S);
    const P = ['#e9e0cf', '#8f887b', '#c4ad86', '#6b6660', '#a4553f', '#d8d2c4'];
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 12; i++) {
        x.fillStyle = P[(r() * 6) | 0];
        x.fillRect(i * 21.4 + 2, j * 21.4 + 2, 12 + r() * 8, 12 + r() * 8);
      }
  },
  crumple: (x, r) => {
    x.fillStyle = '#f0f0f0';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const X = r() * S,
        Y = r() * S,
        q = 20 + r() * 50,
        g = x.createRadialGradient(X, Y, 0, X, Y, q),
        v = r() < 0.5 ? '0,0,0' : '255,255,255';
      g.addColorStop(0, `rgba(${v},.09)`);
      g.addColorStop(1, `rgba(${v},0)`);
      x.fillStyle = g;
      x.fillRect(0, 0, S, S);
    }
  },
  stripes: (x, r) => {
    cells.crumple(x, r);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = 'rgba(255,255,255,.75)';
      x.fillRect(0, i * 32, S, 9);
      x.fillStyle = 'rgba(20,25,40,.45)';
      x.fillRect(0, i * 32 + 14, S, 3);
    }
  },
  plaid: (x, r) => {
    cells.crumple(x, r);
    for (let i = 0; i < 4; i++)
      for (const [o, w, c] of [
        [0, 26, 'rgba(15,20,30,.38)'],
        [40, 5, 'rgba(255,245,215,.7)'],
        [50, 3, 'rgba(255,200,60,.6)'],
      ]) {
        x.fillStyle = c;
        x.fillRect(i * 64 + o, 0, w, S);
        x.fillRect(0, i * 64 + o, S, w);
      }
  },
  leaves: (x, r) => {
    cells.crumple(x, r);
    for (let i = 0; i < 80; i++) {
      x.save();
      x.translate(r() * S, r() * S);
      x.rotate(r() * 6.3);
      x.fillStyle = ['rgba(255,255,255,.75)', 'rgba(20,40,35,.5)', 'rgba(255,215,190,.6)'][(r() * 3) | 0];
      for (let k = 0; k < 5; k++) {
        x.beginPath();
        x.ellipse(k * 6, k % 2 ? 5 : -5, 8, 3, k % 2 ? 0.7 : -0.7, 0, 7);
        x.fill();
      }
      x.restore();
    }
  },
  dots: (x, r) => {
    cells.crumple(x, r);
    x.fillStyle = 'rgba(255,255,255,.85)';
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 9; i++) {
        x.beginPath();
        x.arc(i * 28.4 + (j % 2) * 14, j * 28.4 + 14, 5, 0, 7);
        x.fill();
      }
  },
  waves: (x, r) => {
    cells.crumple(x, r);
    x.lineWidth = 7;
    for (let j = 0; j < 9; j++) {
      x.strokeStyle = j % 2 ? 'rgba(255,255,255,.65)' : 'rgba(10,20,40,.35)';
      x.beginPath();
      for (let i = 0; i <= S; i += 8) x.lineTo(i, j * 28.4 + 12 + Math.sin(i * 0.0491) * 9);
      x.stroke();
    }
  },
  lattice: (x, r) => {
    x.fillStyle = '#8d8984';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      const v = 95 + r() * 100;
      x.fillStyle = `rgba(${v},${v - 3},${v - 8},.6)`;
      x.fillRect(r() * S, r() * S, 2, 4);
    }
    x.strokeStyle = 'rgba(245,240,228,.92)';
    x.lineWidth = 4;
    for (let k = -4; k < 8; k++)
      for (const g of [1, -1]) {
        x.beginPath();
        x.moveTo(k * 64, g > 0 ? 0 : S);
        x.lineTo(k * 64 + 192, g > 0 ? S : 0);
        x.stroke();
      }
  },
  persian: (x, r) => {
    x.fillStyle = '#f0e6d2';
    x.fillRect(0, 0, S, S);
    const box = (m, c) => {
      x.fillStyle = c;
      x.fillRect(m, m, S - 2 * m, S - 2 * m);
    };
    box(5, 'rgba(120,35,35,.9)');
    box(24, '#e8d9b8');
    box(29, 'rgba(35,45,80,.92)');
    box(48, '#e8d9b8');
    box(52, 'rgba(130,40,38,.92)');
    for (let i = 0; i < 260; i++) {
      const a = r() * S,
        b = r() * S;
      x.fillStyle = ['#e8d9b8', '#b98a3e', '#4a6b62', '#d8b9a0'][(r() * 4) | 0];
      x.fillRect(a, b, 4, 4);
      x.fillRect(S - a, b, 4, 4);
      x.fillRect(a, S - b, 4, 4);
      x.fillRect(S - a, S - b, 4, 4);
    }
    x.fillStyle = '#e8d9b8';
    x.beginPath();
    x.ellipse(128, 128, 38, 52, 0, 0, 7);
    x.fill();
    x.fillStyle = 'rgba(35,45,80,.95)';
    x.beginPath();
    x.ellipse(128, 128, 28, 40, 0, 0, 7);
    x.fill();
  },
  marble: (x, r) => {
    x.fillStyle = '#f1e8d8';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) {
      x.strokeStyle = `rgba(${r() < 0.5 ? '120,92,68' : '168,150,132'},${0.08 + r() * r() * 0.4})`;
      x.lineWidth = 0.5 + r() * r() * 3.5;
      x.beginPath();
      let a = r() * S,
        b = r() * S;
      x.moveTo(a, b);
      for (let k = 0; k < 7; k++) x.lineTo((a += 8 + r() * 14), (b += (r() - 0.25) * 34));
      x.stroke();
    }
    speck(x, S, S, r, 1500, 0.06);
  },
  globe: (x, r) => {
    x.fillStyle = '#cfe0dc';
    x.fillRect(0, 0, S, S);
    // rough outlines of the continents
    x.fillStyle = '#e3c98a';
    for (const [a, b, c, d, t] of [
      [52, 78, 34, 26, 0.3],
      [74, 160, 16, 36, -0.2],
      [134, 74, 20, 16, 0],
      [140, 132, 20, 34, 0.1],
      [196, 74, 44, 28, 0.1],
      [214, 164, 18, 12, 0.2],
    ]) {
      x.beginPath();
      x.ellipse(a, b, c, d, t, 0, 7);
      x.fill();
    }
    x.strokeStyle = 'rgba(80,90,100,.35)';
    for (let i = 0; i < 8; i++) {
      x.strokeRect(i * 32, 0, 32, S);
      x.strokeRect(0, i * 32, S, 32);
    }
  },
  ...Object.fromEntries(
    [
      // black type on yellow
      (x) => {
        fill(x, '#f0b31f');
        words(x, ['STUDY', 'ABROAD'], '#1c1c1f', 52, 96);
        x.fillStyle = '#1c1c1f';
        x.fillRect(28, 176, 200, 5);
        words(x, ['info night · library lobby'], '#1c1c1f', 17, 206);
      },
      // Bauhaus blocks
      (x) => {
        fill(x, '#e9e2d0');
        for (const [c, a, b, w, h] of [
          ['#c9402f', 20, 20, 100, 150],
          ['#1f3f6e', 130, 90, 106, 146],
          ['#e6b422', 130, 20, 106, 60],
          ['#1d1d20', 20, 180, 100, 56],
        ]) {
          x.fillStyle = c;
          x.fillRect(a, b, w, h);
        }
        x.fillStyle = '#e9e2d0';
        x.beginPath();
        x.arc(183, 163, 40, 0, 7);
        x.fill();
      },
      // a fern, as in an old botany book
      (x) => {
        fill(x, '#f3eedd');
        x.strokeStyle = '#3f6b46';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(128, 240);
        x.quadraticCurveTo(110, 120, 140, 24);
        x.stroke();
        x.fillStyle = '#4d7a52';
        for (let i = 0; i < 13; i++)
          for (const s of [-1, 1]) {
            x.beginPath();
            x.ellipse(124 + s * (44 - i * 2.8), 206 - i * 14, 40 - i * 2.6, 6, s * -0.45, 0, 7);
            x.fill();
          }
      },
      // contour map
      (x) => {
        fill(x, '#e7ecd9');
        for (let k = 0; k < 13; k++) {
          x.strokeStyle = k % 4 ? 'rgba(130,96,60,.6)' : 'rgba(110,70,40,.95)';
          x.lineWidth = k % 4 ? 1.3 : 2.4;
          x.beginPath();
          for (let a = 0; a <= 6.3; a += 0.1) x.lineTo(118 + Math.cos(a) * k * 12 * (1 + 0.24 * Math.sin(a * 3 + 1)), 132 + Math.sin(a) * k * 10 * (1 + 0.2 * Math.cos(a * 2)));
          x.stroke();
        }
        x.strokeStyle = '#4a86ab';
        x.lineWidth = 6;
        x.beginPath();
        x.moveTo(0, 60);
        x.bezierCurveTo(80, 40, 60, 210, 256, 190);
        x.stroke();
      },
      // film night
      (x) => {
        fill(x, '#31214a');
        x.fillStyle = '#f0cf6a';
        x.beginPath();
        x.moveTo(40, 0);
        x.lineTo(230, 256);
        x.lineTo(90, 256);
        x.fill();
        words(x, ['FILM', 'NIGHT'], '#fff', 58, 92);
        words(x, ['Friday 8 pm'], '#fff', 22, 222);
      },
      // stars
      (x, r) => {
        fill(x, '#0f1c33');
        x.fillStyle = '#fff';
        for (let i = 0; i < 260; i++) x.fillRect(r() * S, r() * S, r() * 2.6, r() * 2.6);
        x.strokeStyle = '#e9c25a';
        x.lineWidth = 2;
        x.beginPath();
        [50, 70, 100, 90, 150, 120, 190, 100, 214, 150, 170, 176, 150, 120].forEach((v, i, A) => i % 2 || x.lineTo(v, A[i + 1]));
        x.stroke();
        words(x, ['OBSERVATORY OPEN'], '#e9c25a', 20, 232);
      },
      // green print of a tree
      (x, r) => {
        fill(x, '#f6f2e6');
        x.fillStyle = '#6b4a30';
        x.fillRect(120, 140, 16, 96);
        for (let i = 0; i < 420; i++) {
          const a = r() * 6.3,
            d = Math.sqrt(r()) * 78;
          x.fillStyle = ['#5c8a4f', '#7da65c', '#3f6e45', '#c9a83f'][(r() * 4) | 0];
          x.beginPath();
          x.arc(128 + Math.cos(a) * d, 100 + Math.sin(a) * d * 0.9, 3 + r() * 6, 0, 7);
          x.fill();
        }
      },
      // lecture bill
      (x) => {
        fill(x, '#fbfaf4');
        x.fillStyle = '#a3262b';
        x.fillRect(0, 0, S, 84);
        words(x, ['LECTURE'], '#fff', 44, 58);
        x.fillStyle = '#333';
        for (let i = 0; i < 9; i++) x.fillRect(26, 112 + i * 14, i % 4 === 3 ? 110 : 190 - (i % 3) * 16, 4);
      },
    ].map((f, i) => ['poster' + (i + 8), f]),
  ),
  poster0: (x) => {
    // mountains
    const g = x.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#f3b37a');
    g.addColorStop(0.6, '#f6dcb8');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#e8603c';
    x.beginPath();
    x.arc(180, 80, 28, 0, 7);
    x.fill();
    [
      ['#7f8fae', 120, 50],
      ['#4d6286', 160, 38],
      ['#263a57', 205, 24],
    ].forEach(([c, y, a], k) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(0, S);
      for (let i = 0; i <= S; i += 16) x.lineTo(i, y - Math.abs(Math.sin(i * 0.021 + k * 1.3)) * a);
      x.lineTo(S, S);
      x.fill();
    });
  },
  poster1: (x) => {
    // cut paper shapes
    x.fillStyle = '#efe7d6';
    x.fillRect(0, 0, S, S);
    for (const [c, a, b, q] of [
      ['#d9573b', 80, 90, 58],
      ['#2f5d8a', 175, 150, 66],
      ['#e3b23c', 95, 190, 40],
      ['#22313f', 190, 60, 26],
    ]) {
      x.fillStyle = c;
      x.beginPath();
      x.arc(a, b, q, 0, 7);
      x.fill();
    }
  },
  poster2: (x) => {
    // a gig bill
    x.fillStyle = '#1c1c24';
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#ffcf3f';
    x.font = '900 58px Arial Black, sans-serif';
    x.textAlign = 'center';
    x.fillText('LIVE', 128, 78);
    x.fillText('MUSIC', 128, 134);
    x.fillStyle = '#e94f64';
    x.fillRect(24, 150, 208, 14);
    x.fillStyle = '#fff';
    x.font = '700 20px Arial';
    x.fillText('SATURDAY 9 PM', 128, 192);
    x.fillText('FREE', 128, 222);
  },
  poster3: (x, r) => {
    // night sky
    x.fillStyle = '#0c1734';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) {
      x.fillStyle = `rgba(255,255,240,${r()})`;
      x.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 5; i++) {
      x.fillStyle = '#e9e4cf';
      x.beginPath();
      x.arc(38 + i * 45, 128, 17, 0, 7);
      x.fill();
      x.fillStyle = '#0c1734';
      x.beginPath();
      x.arc(38 + i * 45 + (i - 2) * 9, 128, i === 2 ? 0 : 16, 0, 7);
      x.fill();
    }
  },
  poster4: (x, r) => {
    // photo wall
    x.fillStyle = '#f7f5ef';
    x.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const h = r() * 360;
        x.fillStyle = `hsl(${h},35%,${35 + r() * 30}%)`;
        x.fillRect(i * 62 + 8, j * 62 + 8, 52, 44);
        x.fillStyle = `hsl(${h + 30},30%,72%)`;
        x.beginPath();
        x.arc(i * 62 + 34, j * 62 + 30, 9, 0, 7);
        x.fill();
      }
  },
  poster5: (x) => {
    // retro sunset
    x.fillStyle = '#f2e3c4';
    x.fillRect(0, 0, S, S);
    ['#c8452e', '#dd6b32', '#e99a3d', '#edc062'].forEach((c, i) => {
      x.strokeStyle = c;
      x.lineWidth = 17;
      x.beginPath();
      x.arc(128, 190, 122 - i * 20, Math.PI, 0);
      x.stroke();
    });
    x.fillStyle = '#28464f';
    x.fillRect(0, 190, S, 66);
  },
  poster6: (x, r) => {
    // map
    x.fillStyle = '#c9dde2';
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#e8dfc4';
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.ellipse(r() * S, 40 + r() * 170, 24 + r() * 46, 16 + r() * 34, r() * 3, 0, 7);
      x.fill();
    }
    x.strokeStyle = 'rgba(70,90,110,.35)';
    for (let i = 0; i < 9; i++) {
      x.strokeRect(0, i * 30, S, 30);
      x.strokeRect(i * 30, 0, 30, S);
    }
  },
  poster7: (x) => {
    // school colours
    x.fillStyle = '#1d1d1f';
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#e7b11e';
    x.beginPath();
    x.moveTo(0, 60);
    x.lineTo(S, 128);
    x.lineTo(0, 196);
    x.fill();
    x.fillStyle = '#1d1d1f';
    x.font = '700 40px Georgia';
    x.fillText('SCOTS', 12, 141);
  },
  books: (x, r) => {
    x.fillStyle = '#1b1613';
    x.fillRect(0, 0, S, S);
    const P = ['#6b2a26', '#23364f', '#2f4d3b', '#8a6a35', '#4b3a5c', '#b9ab8d', '#2b2b2e', '#7c4a2c', '#9a8f7e', '#3f6472', '#c9c2b0', '#a83f32'];
    for (let j = 0; j < 4; j++)
      for (let a = 0; a < S;) {
        const w = 5 + r() * 9,
          h = 48 + r() * 14;
        x.fillStyle = P[(r() * P.length) | 0];
        x.fillRect(a, j * 64 + 64 - h, w - 0.8, h);
        x.fillStyle = 'rgba(255,255,255,.14)';
        x.fillRect(a, j * 64 + 64 - h, 1.2, h);
        x.fillStyle = 'rgba(245,228,180,.6)';
        x.fillRect(a + 2, j * 64 + 76 - h, w - 4.5, 1.4);
        x.fillRect(a + 2, j * 64 + 80 - h, w - 4.5, 1.4);
        a += w;
      }
  },
  books2: (x, r) => cells.books(x, rng(4242 + r() * 9)),
  cork: (x, r) => {
    x.fillStyle = '#e0ab35';
    x.fillRect(0, 0, S, S);
    speck(x, S, S, r, 3000, 0.1);
    for (let i = 0; i < 17; i++) {
      x.save();
      x.translate(14 + (i % 6) * 40 + r() * 8, 14 + ((i / 6) | 0) * 80 + r() * 14);
      x.rotate(r() * 0.12 - 0.06);
      x.fillStyle = ['#fbfaf5', '#f7f3da', '#1f1f22', '#e9eef2', '#f4c9b2'][(r() * 5) | 0];
      x.fillRect(0, 0, 32, 42 + r() * 16);
      x.fillStyle = 'rgba(40,40,40,.55)';
      for (let k = 0; k < 6; k++) x.fillRect(4, 7 + k * 6, 10 + r() * 14, 2);
      x.restore();
    }
  },
  board: (x, r) => {
    x.fillStyle = '#fbfcfc';
    x.fillRect(0, 0, S, S);
    x.strokeStyle = 'rgba(30,70,140,.55)';
    x.lineWidth = 2;
    for (let j = 0; j < 5; j++) {
      x.beginPath();
      for (let i = 0; i < 90 + r() * 60; i += 4) x.lineTo(24 + i, 50 + j * 30 + r() * 7);
      x.stroke();
    }
    x.strokeStyle = 'rgba(190,40,40,.6)';
    x.strokeRect(182, 60, 48, 70);
  },
  screen: (x) => {
    const g = x.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#28507a');
    g.addColorStop(1, '#8a5a8c');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#f7f8fa';
    x.fillRect(26, 30, 150, 176);
    x.fillStyle = '#4b5563';
    for (let k = 0; k < 11; k++) x.fillRect(40, 48 + k * 13, 70 + ((k * 37) % 50), 5);
    x.fillStyle = '#1f2937';
    x.fillRect(186, 60, 54, 120);
  },
  stone: (x, r) => {
    x.fillStyle = '#8b8072';
    x.fillRect(0, 0, S, S);
    let y = 0;
    while (y < S) {
      const h = 16 + r() * 18;
      let a = -r() * 30;
      while (a < S) {
        const w = 28 + r() * 58,
          v = r();
        x.fillStyle = rgb([168 + v * 60, 146 + v * 58, 116 + v * 56]);
        x.beginPath();
        x.roundRect(a + 1.5, y + 1.5, w - 3, h - 3, 5);
        x.fill();
        x.fillStyle = 'rgba(0,0,0,.16)';
        x.fillRect(a + 4, y + h - 6, w - 8, 3);
        a += w;
      }
      y += h;
    }
    speck(x, S, S, r, 2500, 0.12);
  },
  desert: (x, r) => {
    x.fillStyle = '#17263f';
    x.fillRect(0, 0, S, S);
    for (let i = 0; i < 130; i++) {
      x.fillStyle = '#e2a95c';
      x.fillRect(r() * S, r() * 110, 2.4, 3.4);
    }
    x.fillStyle = '#e6a65a';
    x.beginPath();
    x.arc(150, 92, 34, 0, 7);
    x.fill();
    ['#3f8fa3', '#c97f43', '#245a7a', '#7cc3c4', '#2c3b66', '#d48a4a', '#1b4a63'].forEach((c, k) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(0, S);
      for (let i = 0; i <= S; i += 8) x.lineTo(i, 122 + k * 19 + Math.sin(i * 0.02 + k * 1.7) * 14);
      x.lineTo(S, S);
      x.fill();
    });
  },
  mandala: (x) => {
    x.fillStyle = '#232428';
    x.fillRect(0, 0, S, S);
    x.strokeStyle = '#e8e4da';
    for (let k = 1; k < 9; k++) {
      x.lineWidth = k % 3 ? 1.6 : 3.4;
      x.beginPath();
      x.arc(128, 128, k * 14, 0, 7);
      x.stroke();
      for (let i = 0; i < k * 6; i++) {
        const a = (i / (k * 6)) * 6.283;
        x.beginPath();
        x.arc(128 + Math.cos(a) * (k * 14 + 6), 128 + Math.sin(a) * (k * 14 + 6), 4, 0, 7);
        x.stroke();
      }
    }
  },
};
const atlas = () =>
  texture(
    canvas(2048, S * ROWS, (x) => {
      const names = Object.entries(CELL).flatMap(([k, i]) =>
        k.startsWith('poster') ? Array.from({ length: 8 }, (_, j) => ['poster' + (j + (k === 'posterB' ? 8 : 0)), i + j]) : [[k, i]],
      );
      for (const [k, i] of names) {
        x.save();
        x.translate((i % 8) * S, ((i / 8) | 0) * S);
        x.beginPath();
        x.rect(0, 0, S, S);
        x.clip();
        cells[k](x, rng(911 + i * 131));
        x.restore();
      }
    }),
  );

// --- Tiling surfaces, one repeat = the size noted ------------------------------------------------
const planks =
  (tones, gap, streak, len = 1) =>
  (x, w, h, r) => {
    // 2.4 m x 1.2 m, eight boards
    for (let j = 0; j < 8; j++) {
      let a = 0;
      const off = r() * w;
      while (a < w) {
        const L = Math.min(w - a, (220 + r() * 420) * len),
          c = tones[(r() * tones.length) | 0],
          f = 0.93 + r() * 0.14;
        for (const o of [off, off - w]) {
          x.save();
          x.beginPath();
          x.rect(a + o, j * 64, L, 64);
          x.clip();
          x.fillStyle = rgb(c, f);
          x.fillRect(a + o, j * 64, L, 64);
          const q = rng(1 + ((a * 31 + j * 977) | 0));
          grain(x, a + o, j * 64, L, 64, q, 26, streak, 0.26);
          x.fillStyle = gap;
          x.fillRect(a + o, j * 64, 1.6, 64);
          x.fillRect(a + o, j * 64, L, 1.6);
          x.restore();
        }
        a += L;
      }
    }
  };
const FLOORS = {
  // photographed at Wooster: Wagner's mixed vinyl plank, Babcock's parquet, Andrews' oak plank and dark lounge boards,
  // Compton's dark tile and lounge carpet, Douglass' terrazzo-look sheet, Armington's grey plank and carpet
  plank: [
    1024,
    512,
    2.4,
    1.2,
    0.42,
    planks(
      [
        [122, 72, 38],
        [168, 112, 66],
        [206, 164, 112],
        [142, 88, 48],
        [96, 56, 32],
      ],
      'rgba(30,15,8,.5)',
      '50,24,8',
    ),
  ],
  oak: [
    1024,
    512,
    2.4,
    1.2,
    0.5,
    planks(
      [
        [190, 146, 100],
        [198, 154, 108],
        [182, 138, 92],
      ],
      'rgba(60,35,15,.35)',
      '90,55,25',
    ),
  ],
  walnut: [
    1024,
    512,
    2.4,
    1.2,
    0.45,
    planks(
      [
        [122, 88, 64],
        [108, 78, 56],
        [132, 96, 70],
      ],
      'rgba(20,10,5,.5)',
      '35,16,8',
    ),
  ],
  dark: [
    1024,
    512,
    2.4,
    1.2,
    0.42,
    planks(
      [
        [84, 58, 44],
        [74, 50, 38],
        [92, 66, 50],
      ],
      'rgba(10,5,2,.7)',
      '20,10,6',
      2,
    ),
  ],
  grey: [
    1024,
    512,
    2.4,
    1.2,
    0.55,
    planks(
      [
        [172, 154, 128],
        [158, 140, 114],
        [184, 168, 142],
      ],
      'rgba(50,40,28,.35)',
      '80,66,48',
    ),
  ],
  parquet: [
    512,
    512,
    1.2,
    1.2,
    0.4,
    (x, w, h, r) => {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++)
          for (let k = 0; k < 5; k++) {
            const v = 0.86 + r() * 0.26,
              c = rgb([206, 146, 82], v);
            x.save();
            x.translate(i * 128 + 64, j * 128 + 64);
            if ((i + j) % 2) x.rotate(Math.PI / 2);
            x.beginPath();
            x.rect(-64, -64 + k * 25.6, 128, 25.6);
            x.clip();
            x.fillStyle = c;
            x.fillRect(-64, -64, 128, 128);
            grain(x, -64, -64 + k * 25.6, 128, 25.6, r, 9, '96,52,18', 0.35);
            x.fillStyle = 'rgba(70,34,10,.5)';
            x.fillRect(-64, -64 + k * 25.6, 128, 1.2);
            x.fillRect(-64, -64, 1.2, 128);
            x.restore();
          }
    },
  ],
  vct: [
    512,
    512,
    1.2,
    1.2,
    0.32,
    (x, w, h, r) => {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          x.fillStyle = rgb([206, 190, 160], 0.96 + r() * 0.07);
          x.fillRect(i * 128, j * 128, 128, 128);
          x.fillStyle = 'rgba(70,60,45,.35)';
          x.fillRect(i * 128, j * 128, 128, 1.2);
          x.fillRect(i * 128, j * 128, 1.2, 128);
        }
      for (let i = 0; i < 900; i++) {
        x.fillStyle = `rgba(${r() < 0.5 ? '110,90,60' : '250,244,228'},${r() * 0.3})`;
        x.fillRect(r() * w, r() * h, 3 + r() * 16, 1 + r() * 3);
      }
    },
  ],
  darkvct: [
    512,
    512,
    1.2,
    1.2,
    0.3,
    (x, w, h, r) => {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          x.fillStyle = rgb([58, 50, 52], 0.9 + r() * 0.2);
          x.fillRect(i * 128, j * 128, 128, 128);
          x.fillStyle = 'rgba(0,0,0,.5)';
          x.fillRect(i * 128, j * 128, 128, 1.2);
          x.fillRect(i * 128, j * 128, 1.2, 128);
        }
      for (let i = 0; i < 700; i++) {
        x.fillStyle = `rgba(190,175,170,${r() * 0.16})`;
        x.fillRect(r() * w, r() * h, 4 + r() * 26, 1);
      }
    },
  ],
  terrazzo: [
    512,
    512,
    1.5,
    1.5,
    0.42,
    (x, w, h, r) => {
      x.fillStyle = '#dcdbd6';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 7000; i++) {
        const v = r();
        x.fillStyle = v < 0.5 ? `rgba(150,148,143,${0.2 + r() * 0.4})` : v < 0.8 ? 'rgba(245,244,240,.8)' : 'rgba(96,95,95,.4)';
        x.fillRect(r() * w, r() * h, 1.5 + r() * 3.4, 1.5 + r() * 3);
      }
    },
  ],
  tile: [
    512,
    512,
    1.2,
    1.2,
    0.32,
    (x, w, h, r) => {
      x.fillStyle = '#a7a49b';
      x.fillRect(0, 0, w, h);
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 16; i++) {
          x.fillStyle = rgb(r() < 0.13 ? [150, 160, 160] : [214, 212, 204], 0.95 + r() * 0.08);
          x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
        }
    },
  ],
  stone: [
    512,
    512,
    1.8,
    1.8,
    0.4,
    (x, w, h, r) => {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          x.fillStyle = rgb([186, 178, 164], 0.94 + r() * 0.1);
          x.fillRect(i * 171, j * 171, 171, 171);
          x.fillStyle = 'rgba(80,72,60,.5)';
          x.fillRect(i * 171, j * 171, 171, 2);
          x.fillRect(i * 171, j * 171, 2, 171);
        }
      speck(x, w, h, r, 9000, 0.12);
    },
  ],
  carpet: [512, 512, 2, 2, 0.95, (x, w, h, r) => pile(x, w, h, r, [112, 104, 92])],
  rug: [
    256,
    256,
    1.1,
    1.1,
    0.95,
    (x, w, h, r) => {
      // red carpet with a small gold and blue flower repeat
      pile(x, w, h, r, [118, 34, 34]);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const X = i * 64 + (j % 2) * 32,
            Y = j * 64 + 32;
          for (const o of [0, 256]) {
            x.fillStyle = 'rgba(196,150,86,.8)';
            for (let k = 0; k < 6; k++) {
              x.beginPath();
              x.ellipse(X - o + 32 + Math.cos(k * 1.047) * 11, Y + Math.sin(k * 1.047) * 11, 6, 3, k * 1.047, 0, 7);
              x.fill();
            }
            x.fillStyle = 'rgba(44,56,86,.9)';
            x.beginPath();
            x.arc(X - o + 32, Y, 4.5, 0, 7);
            x.fill();
            x.fillRect(X - o - 3, Y - 3, 6, 6);
          }
        }
    },
  ],
  greycarpet: [512, 512, 2, 2, 0.95, (x, w, h, r) => pile(x, w, h, r, [112, 114, 118], 1)],
  greencarpet: [512, 512, 2, 2, 0.95, (x, w, h, r) => pile(x, w, h, r, [98, 106, 92], 1)],
  brick: [
    512,
    512,
    1.6,
    1.6,
    0.85,
    (x, w, h, r) => {
      x.fillStyle = '#9b897b';
      x.fillRect(0, 0, w, h);
      for (let j = 0; j < 16; j++)
        for (let i = -1; i < 8; i++) {
          x.fillStyle = rgb([176, 112, 90], 0.85 + r() * 0.3);
          x.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29);
        }
    },
  ],
};
function pile(x, w, h, r, c, tiles) {
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      x.fillStyle = rgb(c, tiles ? 0.9 + r() * 0.2 : 1);
      x.fillRect(i * 128, j * 128, 128, 128);
    }
  for (let i = 0; i < 24000; i++) {
    const X = r() * w,
      Y = r() * h,
      v = tiles && (((X / 128) | 0) + ((Y / 128) | 0)) % 2;
    x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.22})` : `rgba(255,250,235,${r() * 0.2})`;
    x.fillRect(X, Y, v ? 1.4 : 4 + r() * 8, v ? 4 + r() * 8 : 1.4);
  }
}
const WALLS = {
  plaster: [
    256,
    256,
    1.6,
    1.6,
    0.9,
    (x, w, h, r) => {
      x.fillStyle = '#fbfbfb';
      x.fillRect(0, 0, w, h);
      speck(x, w, h, r, 2600, 0.035);
    },
  ],
  block: [
    512,
    512,
    1.6,
    1.6,
    0.75,
    (x, w, h, r) => {
      // painted concrete block, 40 x 20 cm
      x.fillStyle = '#f7f7f7';
      x.fillRect(0, 0, w, h);
      speck(x, w, h, r, 9000, 0.05);
      for (let j = 0; j < 8; j++) {
        x.fillStyle = 'rgba(0,0,0,.17)';
        x.fillRect(0, j * 64, w, 2.2);
        x.fillStyle = 'rgba(255,255,255,.8)';
        x.fillRect(0, j * 64 + 2.2, w, 1.4);
        for (let i = 0; i < 4; i++) {
          x.fillStyle = 'rgba(0,0,0,.15)';
          x.fillRect(i * 128 + (j % 2) * 64, j * 64, 2, 64);
        }
      }
    },
  ],
  grid: [
    256,
    256,
    1.2,
    1.2,
    0.95,
    (x, w, h, r) => {
      // suspended ceiling, 60 cm tiles
      x.fillStyle = '#f4f4f1';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) {
        x.fillStyle = `rgba(70,70,70,${r() * 0.32})`;
        x.fillRect(r() * w, r() * h, 1.2, 1.2);
      }
      for (let i = 0; i < 2; i++) {
        x.fillStyle = 'rgba(0,0,0,.22)';
        x.fillRect(i * 128, 0, 5, h);
        x.fillRect(0, i * 128, w, 5);
        x.fillStyle = '#fff';
        x.fillRect(i * 128 + 1, 0, 3, h);
        x.fillRect(0, i * 128 + 1, w, 3);
      }
    },
  ],
  panel: [
    512,
    512,
    1.2,
    1,
    0.5,
    (x, w, h, r) => {
      // stained wood panelling: one raised panel per 60 cm, 1 m high
      x.fillStyle = '#f0e4d2';
      x.fillRect(0, 0, w, h);
      grain(x, 0, 0, w, h, r, 260, '80,40,15', 0.22);
      for (let i = 0; i < 2; i++) {
        const a = i * 256 + 30;
        for (const [m, c] of [
          [0, 'rgba(50,22,6,.6)'],
          [5, 'rgba(255,240,215,.5)'],
          [10, 'rgba(60,28,8,.35)'],
        ]) {
          x.strokeStyle = c;
          x.lineWidth = 4;
          x.strokeRect(a + m, 60 + m, 196 - 2 * m, 372 - 2 * m);
        }
      }
      x.fillStyle = 'rgba(50,22,6,.5)';
      x.fillRect(0, 12, w, 4);
      x.fillRect(0, 494, w, 4);
    },
  ],
  boards: [
    256,
    256,
    1.2,
    1.2,
    0.5,
    (x, w, h, r) => {
      // vertical tongue and groove
      x.fillStyle = '#f0e4d2';
      x.fillRect(0, 0, w, h);
      x.save();
      x.rotate(Math.PI / 2);
      grain(x, 0, -w, h, w, r, 160, '80,40,15', 0.3);
      x.restore();
      for (let i = 0; i < 8; i++) {
        x.fillStyle = 'rgba(40,18,6,.55)';
        x.fillRect(i * 32, 0, 2, h);
      }
    },
  ],
  subway: [
    256,
    256,
    0.6,
    0.6,
    0.25,
    (x, w, h, r) => {
      x.fillStyle = '#c9c9c4';
      x.fillRect(0, 0, w, h);
      for (let j = 0; j < 8; j++)
        for (let i = -1; i < 4; i++) {
          x.fillStyle = rgb([246, 246, 243], 0.96 + r() * 0.05);
          x.fillRect(i * 64 + (j % 2) * 32 + 1, j * 32 + 1, 62, 30);
        }
    },
  ],
};

const made = {};
const surf = (T, k) => {
  const [w, h, su, sv, rough, draw] = T[k],
    t = texture(canvas(w, h, draw));
  t.repeat.set(1 / su, 1 / sv);
  return new THREE.MeshStandardMaterial({
    map: t,
    vertexColors: true,
    roughness: rough,
    envMapIntensity: rough < 0.6 ? 0.7 : 0.6,
    shadowSide: THREE.DoubleSide,
  });
};
// Per-vertex extras for the furniture. extra = (tinted by the instance?, glow, pattern shifts with the instance?, roughness or 1 + metal roughness).
// The instance colour's red channel also carries the pattern cell: red + 2 * cell.
const furniture = () => {
  const m = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 extra;varying vec2 vEx;').replace(
      '#include <color_vertex>',
      `vColor=color;vEx=extra.yw;
#ifdef USE_INSTANCING_COLOR
vec3 ic=instanceColor;float cell=floor(ic.r*.5);ic.r-=cell*2.;
vColor=mix(color,color*ic,extra.x);
vMapUv+=extra.z*vec2(mod(cell,8.)/8.,-floor(cell/8.)/${ROWS}.);
#endif`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEx;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vEx.y>1.?vEx.y-1.:vEx.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=step(1.001,vEx.y)*.6;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vEx.x;');
  };
  return m;
};
const blob = () => {
  // soft contact shadow
  const t = texture(
    canvas(64, 64, (x) => {
      const d = x.createImageData(64, 64);
      for (let j = 0; j < 64; j++)
        for (let i = 0; i < 64; i++) {
          const f = (q) => Math.min(1, Math.min(q + 0.5, 63.5 - q) / 15),
            a = f(i) * f(j);
          d.data[(j * 64 + i) * 4 + 3] = 255 * a * a * (3 - 2 * a);
        }
      x.putImageData(d, 0, 0);
    }),
  );
  return new THREE.MeshBasicMaterial({
    map: t,
    color: '#120c08',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
};
export function material(k) {
  return (made[k] ??= Object.assign(
    k === 'furniture'
      ? furniture()
      : k === 'blob'
        ? blob()
        : k === 'glass' || k === 'frost'
          ? new THREE.MeshStandardMaterial({
              color: k === 'glass' ? '#bfd3d3' : '#e6eeee',
              roughness: k === 'glass' ? 0.04 : 0.5,
              transparent: true,
              opacity: k === 'glass' ? 0.16 : 0.72,
              depthWrite: false,
              side: THREE.DoubleSide,
              envMapIntensity: 0.8,
            })
        : k === 'light'
          ? new THREE.MeshBasicMaterial({ color: '#fffaf0', vertexColors: true })
          : k in FLOORS
            ? surf(FLOORS, k)
            : surf(WALLS, k),
    { name: k, userData: { keep: 1 } },
  ));
}
// Everything a first visit needs, one piece per step, so that a caller can spread the drawing over several frames.
export function* prepareMaterials() {
  for (const k of ['furniture', 'blob', 'light', 'glass', 'frost', ...Object.keys(WALLS), ...Object.keys(FLOORS)]) {
    material(k);
    yield k;
  }
}
export const materials = () => Object.values(made);
