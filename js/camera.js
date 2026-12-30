// The camera: behind the person, behind the cart, or at eye level. Never on the far side of a wall.
import { G } from './render.js';
const mix = (a, b, t) => a + (b - a) * t;

export function createCamera(cam, collide, ground, calm) {
  const s = { y: null, back: 0, side: 0, up: 1.66, tilt: 0, grade: 0, free: 1, sideFree: 1, ox: 0, oy: 0, oz: 0, px: 0, py: 0, pz: 0, zoom: 1, reset: true, gap: 0 };
  const chest = cam.position.clone();
  // t: { x, y, z, yaw, pitch, speed, bob, mode: 'first' | 'third' | 'cart', indoor, eye: [x, y, z] or null, tilt }
  const update = (dt, t) => {
    const k = (rate) => (s.reset ? 1 : 1 - Math.exp(-dt * rate)),
      wide = Math.min(1, cam.aspect / 1.25),
      W =
        t.mode === 'first'
          ? [0, 0, 1.66, t.eye ? -0.14 : 0]
          : t.mode === 'cart'
            ? t.indoor
              ? [(t.slim ? 2.4 : 3) * Math.min(1.25, s.zoom), 0, t.slim ? 1.7 : 2.02, (t.slim ? -0.1 : -0.03) + t.slope * 0.8] // below the door heads, along the stairs
              : [((t.slim ? 3.7 : 4.9) + t.speed * 0.13) * s.zoom, 0, 1.75, -0.2]
            : t.indoor
              ? [2.15 * Math.min(1.25, s.zoom), 0.42 * wide, 1.56, -0.1]
              : [(3.3 + t.speed * 0.11) * s.zoom * (cam.aspect < 1 ? 1.15 : 1), 0.44 * wide, 1.56, -0.13];
    if (t.low && t.mode === 'third') {
      W[2] -= t.indoor ? 0.12 : 0.5;
      W[3] -= t.indoor ? 0.1 : 0.06;
      if (!t.indoor) W[0] += 0.9;
    }
    s.back += (W[0] - s.back) * k(5);
    s.side += (W[1] - s.side) * k(5);
    s.up += (W[2] - s.up) * k(8);
    s.tilt += (W[3] - s.tilt) * k(6);
    // up and down hill you look along the ground, not into it or over it
    s.grade += ((t.grade || 0) * 0.75 - s.grade) * k(3.5);
    // follow height gently, so steps and kerbs do not shake the picture
    s.y = s.reset || s.y == null || Math.abs(s.y - t.y) > 1.2 ? t.y : s.y + (t.y - s.y) * k(13);
    let x = t.eye ? t.eye[0] : t.x,
      y = t.eye ? t.eye[1] : s.y + s.up,
      z = t.eye ? t.eye[2] : t.z;
    // glide when the thing we follow changes (getting in or out of a cart)
    if (s.reset) s.ox = s.oy = s.oz = 0;
    else if (Math.hypot(x - s.px, z - s.pz) > 0.9 || t.mode !== s.mode) {
      const far = Math.hypot(x - s.px, y - s.py, z - s.pz);
      if (far < 4 && !calm) {
        s.ox += s.px - x;
        s.oy += s.py - y;
        s.oz += s.pz - z;
      }
    }
    s.px = x;
    s.py = y;
    s.pz = z;
    s.mode = t.mode;
    const d = Math.exp(-dt * 9);
    s.ox *= d;
    s.oy *= d;
    s.oz *= d;
    x += s.ox;
    y += s.oy;
    z += s.oz;

    const pitch = Math.max(-1.45, Math.min(1.45, t.pitch + s.tilt + s.grade)),
      sn = Math.sin(t.yaw),
      cs = Math.cos(t.yaw),
      cp = Math.cos(pitch),
      r = t.mode === 'cart' ? 0.28 : 0.17;
    // in a jump the camera comes along, from behind only partly
    y += (t.rise || 0) * (t.mode === 'first' ? 1 : 0.55);
    if (t.mode === 'first' && !calm) y += Math.sin(t.bob * 4.4) * 0.016;
    if (s.back > 0.02) {
      // sideways first, then back; close in at once, ease out slowly
      const a = collide.sweep(x, y, z, x + cs * s.side, y, z - sn * s.side, r);
      s.sideFree = a < s.sideFree ? a : mix(s.sideFree, a, k(4));
      const sx = x + cs * s.side * s.sideFree,
        sz = z - sn * s.side * s.sideFree,
        ex = sx + sn * cp * s.back,
        ey = y - Math.sin(pitch) * s.back,
        ez = sz + cs * cp * s.back,
        b = collide.sweep(sx, y, sz, ex, ey, ez, r),
        now = s.free * (s.last || s.back);
      s.free = (b * s.back < now ? b * s.back : mix(now, b * s.back, k(3.2))) / s.back;
      s.last = s.back;
      x = mix(sx, ex, s.free);
      y = mix(y, ey, s.free);
      z = mix(sz, ez, s.free);
      const [low, high] = collide.headroom(x, z, t.y);
      y = Math.max(low + 0.3, Math.min(high - 0.12, y));
    } else s.free = s.last = 0;
    cam.position.set(x, y, z);
    cam.rotation.set(pitch, t.yaw, 0);
    s.gap = Math.hypot(x - t.x, z - t.z);
    // where the person is in the picture, so that posts in front of them can be thinned out (render.js)
    cam.updateMatrixWorld();
    chest.set(t.x, t.y + 1.05, t.z).applyMatrix4(cam.matrixWorldInverse);
    G.wClear.value.set(chest.x, chest.y, chest.z, t.mode !== 'first' && s.gap > 0.8 ? 1 : 0);
    s.reset = false;
  };
  // A look at the person from the front. shift: where the person stands in the picture (-1 to 1)
  const portrait = (t) => {
    const a = t.heading + t.turn,
      th = Math.tan((cam.fov * Math.PI) / 360),
      far = t.dist,
      f = collide.sweep(t.x, t.y + 1.3, t.z, t.x + Math.sin(a) * far, t.y + 1.3, t.z + Math.cos(a) * far, 0.2),
      D = Math.max(0.9, far * f),
      right = -t.shift[0] * th * cam.aspect * D,
      up = -t.shift[1] * th * D,
      rx = Math.cos(a),
      rz = -Math.sin(a),
      g = Math.max(ground.sample(t.x + Math.sin(a) * D, t.z + Math.cos(a) * D), t.y - 0.4);
    cam.position.set(t.x + Math.sin(a) * D + rx * right, Math.max(g + 0.25, t.y + t.look + up - Math.tan(t.pitch) * D), t.z + Math.cos(a) * D + rz * right);
    cam.rotation.set(t.pitch, a, 0);
    G.wClear.value.w = 0;
    s.reset = true;
    s.gap = D;
  };
  return { update, portrait, state: s, cut: () => (s.reset = true), zoom: (f) => (s.zoom = Math.max(0.55, Math.min(2, s.zoom * f))) };
}
