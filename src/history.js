// Turns a row of yearly pictures into a history: land, then water, then land again.
export const CLEAR_LAND = 0.25, CLEAR_WATER = 0.75;
const CHANGE_COST = 0.9; // one odd picture is not enough to claim that the river moved, two in a row are

// The history that fits all pictures best when every change has a price (exact, by dynamic programming).
export function fitHistory(shares) {
  const n = shares.length;
  if (!n) return [];
  const cost = (t, s) => s ? 1 - shares[t] : shares[t];
  let a = [cost(0, 0), cost(0, 1)];
  const from = [[0, 1]];
  for (let t = 1; t < n; t++) {
    const next = [0, 1].map(s => {
      const stay = a[s], move = a[1 - s] + CHANGE_COST;
      return move < stay ? [move + cost(t, s), 1 - s] : [stay + cost(t, s), s];
    });
    from.push(next.map(x => x[1]));
    a = next.map(x => x[0]);
  }
  const out = new Array(n);
  let s = a[1] < a[0] ? 1 : 0;
  for (let t = n - 1; t >= 0; t--) { out[t] = s; s = from[t][s]; }
  return out;
}

// pictures: [{date, water}] in date order, with water between 0 and 1.
export function findChanges(pictures) {
  const state = fitHistory(pictures.map(p => p.water)), changes = [];
  const clear = (p, s) => s ? p.water > CLEAR_WATER : p.water < CLEAR_LAND;
  for (let t = 1; t < state.length; t++) {
    if (state[t] === state[t - 1]) continue;
    const was = state[t - 1], is = state[t];
    let i = t - 1, j = t;
    while (i >= 0 && state[i] === was && !clear(pictures[i], was)) i--;
    while (j < state.length && state[j] === is && !clear(pictures[j], is)) j++;
    // The new state must be seen clearly at least twice before the next change.
    let seen = 0;
    for (let k = t; k < state.length && state[k] === is; k++) seen += clear(pictures[k], is);
    const sure = seen > 1 && i >= 0 && state[i] === was && j < state.length && state[j] === is;
    changes.push({ kind: is ? 'lost' : 'returned', sure, after: sure ? pictures[i].date : null, before: sure ? pictures[j].date : null, index: t });
  }
  const odd = pictures.filter((p, t) => clear(p, 1 - state[t])).length;
  return { state, changes, odd };
}
