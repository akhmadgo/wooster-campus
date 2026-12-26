// Builds hall interiors ahead of time, a slice per frame, so walking up to a door never stalls.
import * as THREE from 'three';
import { settle } from './render.js';

// open(b) returns either {M, plates} or a generator that yields between rooms and returns that.
// finish(b, result) is a generator that yields after each mesh it adds to b.mesh.
export function streamer({ list, dist, open, finish, scene, drop, changed, keep }) {
  const halls = list.filter((b) => b.enter),
    // an archway shows what is inside from across the lawn
    SHOW = (b) => (b.spec?.arch ? 210 : 34),
    AHEAD = 120;
  let job = null;
  const start = (b) => {
      const run = (function* () {
        const r = open(b),
          out = r?.next ? yield* r : r;
        yield;
        yield* finish(b, out);
      })();
      return { b, run };
    },
    end = (j) => {
      while (!j.run.next().done);
      settle(j.b.mesh);
      j.b.ready = true;
    },
    show = (b, on) => {
      if (b.mesh.visible === on && b.mesh.parent) return;
      if (!b.mesh.parent) scene.add(b.mesh);
      b.mesh.visible = on;
      changed();
    };
  return {
    // Everything you could see from here, now. For teleports.
    now(x, z) {
      for (const b of halls) {
        if (dist(b, x, z) > SHOW(b)) continue;
        if (!b.ready) {
          end(job?.b === b ? job : start(b));
          if (job?.b === b) job = null;
        }
        show(b, true);
      }
    },
    // Call once per frame with the time it may spend, in ms.
    tick(x, z, ms) {
      let next = null,
        nd = AHEAD,
        kept = 0,
        last = null,
        ld = 0;
      for (const b of halls) {
        const d = dist(b, x, z);
        if (b.ready) {
          kept++;
          if (d > ld) {
            ld = d;
            last = b;
          }
          show(b, d < SHOW(b));
        } else if (d < nd && b !== job?.b) {
          nd = d;
          next = b;
        }
      }
      if (!job) {
        if (next && kept >= keep && last && ld > nd + 25) {
          drop(last);
          last.ready = false;
        } else if (next && kept < keep) job = start(next);
        return;
      }
      const t = performance.now();
      do {
        const r = job.run.next();
        if (r.value === 'frame') return;
        if (r.done) {
          settle(job.b.mesh);
          job.b.ready = true;
          job = null;
          return;
        }
      } while (performance.now() - t < ms);
    },
    get busy() {
      return !!job;
    },
  };
}
