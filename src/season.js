// Pictures from different seasons cannot be compared, because every river is wider when it is in flood.
// So we pick the three months of the year that give clear pictures in the most years, and use only those.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// A window that runs over New Year belongs to the year it ends in.
export function seasonYear(date, first) {
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1;
  return first > 9 && m >= first ? y + 1 : y;
}
const inWindow = (date, first) => ((+date.slice(5, 7) - 1 - first + 12) % 12) < 3;

export function pickSeason(pictures, lat) {
  const cold = Math.abs(lat) > 35; // stay away from snow and ice
  const allowed = f => !cold || [0, 1, 2].every(k => {
    const m = (f + k) % 12;
    return lat > 0 ? m >= 4 && m <= 9 : m >= 10 || m <= 3;
  });
  let best = null;
  for (let first = 0; first < 12; first++) {
    if (!allowed(first)) continue;
    const years = new Map();
    for (const p of pictures) {
      if (!inWindow(p.date, first) || p.cloud > 20 || p.striped) continue;
      const y = seasonYear(p.date, first);
      years.set(y, Math.min(years.get(y) ?? 99, p.cloud));
    }
    const cloud = [...years.values()].reduce((a, b) => a + b, 0) / (years.size || 1);
    const score = years.size - cloud / 20;
    if (!best || score > best.score) best = { first, score, years: years.size };
  }
  return best;
}

// For each year, the pictures worth trying, best first.
export function candidates(pictures, first) {
  const by = new Map();
  for (const p of pictures) {
    if (!inWindow(p.date, first)) continue;
    const y = seasonYear(p.date, first);
    if (!by.has(y)) by.set(y, []);
    by.get(y).push(p);
  }
  const middle = (first + 1) % 12;
  const off = p => { const d = Math.abs(+p.date.slice(5, 7) - 1 - middle); return Math.min(d, 12 - d); };
  const cost = p => p.cloud + (p.striped ? 60 : 0) + (p.tier === 'T1' ? 0 : 10) + off(p) * 2;
  return [...by].sort((a, b) => a[0] - b[0]).map(([year, list]) => ({ year, list: list.sort((a, b) => cost(a) - cost(b)).slice(0, 4) }));
}
