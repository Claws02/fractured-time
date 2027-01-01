// A computer player that follows a written plan (the home screen's demo, the tests and the checker use it): "w2.5" wait until 2.5 s, "g20" go to column 20.
import { U, T } from './tuning.js';
export function follower(text, late = 0) {
  const todo = text.split(/\s+/).filter(Boolean).map((w) => [w[0], parseFloat(w.slice(1))]);
  return (body, t) => {
    while (todo.length) {
      const [k, v] = todo[0];
      if (k === 'w') { if (t >= Math.round(v * T.STEPS_PER_SECOND) + late) { todo.shift(); continue; } return { dir: 0, jump: false, fast: false }; }
      const gap = v * U + U / 2 - body.x, stop = (body.vx * body.vx) / (2 * T.SLOW_DOWN);
      if (Math.abs(gap) < 150 && body.ground) { todo.shift(); continue; }
      return { dir: Math.abs(gap) <= stop ? 0 : Math.sign(gap), jump: false, fast: false };
    }
    return { dir: 0, jump: false, fast: false };
  };
}
