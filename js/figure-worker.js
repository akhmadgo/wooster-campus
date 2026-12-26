// Models people away from the main thread, so that nothing stutters.
import { part } from './figure.js';
onmessage = ({ data: { id, key, c } }) => {
  const p = part(key, c);
  postMessage({ id, p }, Object.values(p).map((a) => a.buffer));
};
