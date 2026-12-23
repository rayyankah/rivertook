// The whole bank: for every pixel of the picture, in which year did the river take it, and is it back?
import { fitHistory } from './history.js';
import { WATER, HIDDEN } from './ground.js';

// Water that belongs to a river: joined to at least `smallest` pixels and reaching the edge of the picture.
export function riverOnly(ground, side, smallest = 60) {
  const out = new Uint8Array(ground.length), mark = new Uint8Array(ground.length);
  for (let s = 0; s < ground.length; s++) {
    if (mark[s] || ground[s] !== WATER) continue;
    const body = [s]; mark[s] = 1; let edge = false;
    for (let q = 0; q < body.length; q++) {
      const i = body[q], x = i % side, y = (i - x) / side;
      if (!x || !y || x === side - 1 || y === side - 1) edge = true;
      if (x && !mark[i - 1] && ground[i - 1] === WATER) { mark[i - 1] = 1; body.push(i - 1); }
      if (x < side - 1 && !mark[i + 1] && ground[i + 1] === WATER) { mark[i + 1] = 1; body.push(i + 1); }
      if (y && !mark[i - side] && ground[i - side] === WATER) { mark[i - side] = 1; body.push(i - side); }
      if (y < side - 1 && !mark[i + side] && ground[i + side] === WATER) { mark[i + side] = 1; body.push(i + side); }
    }
    if (edge && body.length >= smallest) for (const i of body) out[i] = 1;
  }
  return out;
}

// Returns, for each picture t and pixel i: 0 never taken so far, 1 river from the start, 2 taken and under water
// now, 3 taken before and land again now. `year[i]` is the index of the picture in which the pixel was last taken.
export function wholeBank(grounds, side) {
  const T = grounds.length, n = side * side, rivers = grounds.map(g => riverOnly(g, side));
  const steps = Array.from({ length: T }, () => new Uint8Array(n)), taken = new Int16Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const at = [], shares = [];
    for (let t = 0; t < T; t++) if (grounds[t][i] < HIDDEN) { at.push(t); shares.push(rivers[t][i]); }
    if (at.length < 4) continue;
    let state = shares;
    // Most pixels never change, and need no fitting.
    if (shares.includes(1) && shares.includes(0)) {
      state = fitHistory(shares);
      const last = state.length - 1; // A change seen only in the last picture is not counted yet.
      if (state[last] !== state[last - 1]) state[last] = state[last - 1];
    }
    let k = 0, lost = false;
    for (let t = 0; t < T; t++) {
      if (k + 1 < at.length && at[k + 1] <= t) { k++; if (state[k] && !state[k - 1]) { lost = true; taken[i] = t; } }
      steps[t][i] = state[k] ? (lost ? 2 : 1) : (lost ? 3 : 0);
    }
  }
  const hectares = (t, code) => { let c = 0; for (const v of steps[t]) c += v === code; return c * 0.09; };
  return { steps, taken, under: t => hectares(t, 2), back: t => hectares(t, 3) };
}
