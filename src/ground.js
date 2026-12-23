// Decides what each pixel shows. 0 = land, 1 = water, 2 = cannot see (cloud, shadow, snow, missing).
export const LAND = 0, WATER = 1, HIDDEN = 2;
const BLOCKED = 1 | 2 | 4 | 8 | 16 | 32; // fill, cloud edge, thin cloud, cloud, shadow, snow

export function readGround(crop) {
  const n = crop.side * crop.side, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (crop.flags[i] & BLOCKED || !crop.green[i] || !crop.swir[i]) { out[i] = HIDDEN; continue; }
    const g = crop.green[i] * 2.75e-5 - 0.2, s = crop.swir[i] * 2.75e-5 - 0.2;
    // Water throws back green light and swallows short infrared. Land does the opposite.
    out[i] = g > s ? WATER : LAND;
  }
  return out;
}

// Share of the field under water, and share of the field that can be seen at all.
export function fieldState(ground, side, half, dx = 0, dy = 0) {
  const c = (side - 1) / 2;
  let water = 0, seen = 0, all = 0;
  for (let y = c + dy - half; y <= c + dy + half; y++) for (let x = c + dx - half; x <= c + dx + half; x++) {
    const v = ground[y * side + x];
    all++;
    if (v !== HIDDEN) { seen++; water += v; }
  }
  return { water: seen ? water / seen : null, seen: seen / all };
}

// The nearest large water: how many pixels from the edge of the field, and where. Small ponds are ignored.
export function nearestRiver(ground, side, half, smallest = 60) {
  const mark = new Uint8Array(side * side), c = (side - 1) / 2;
  let best = { distance: Infinity, at: null };
  for (let s = 0; s < mark.length; s++) {
    if (mark[s] || ground[s] !== WATER) continue;
    const stack = [s]; mark[s] = 1; let size = 0, near = Infinity, at = null;
    while (stack.length) {
      const i = stack.pop(), x = i % side, y = (i - x) / side;
      size++;
      const d = Math.hypot(Math.max(0, Math.abs(x - c) - half), Math.max(0, Math.abs(y - c) - half));
      if (d < near) { near = d; at = [x, y]; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = x + a, v = y + b, k = v * side + u;
        if (u >= 0 && v >= 0 && u < side && v < side && !mark[k] && ground[k] === WATER) { mark[k] = 1; stack.push(k); }
      }
    }
    if (size >= smallest && near < best.distance) best = { distance: near, at };
  }
  return best;
}

// Follows a three pixel wide strip from the old river to the field and says how much of it is still land.
export function landBetween(ground, side, half, at) {
  const c = (side - 1) / 2, dx = c - at[0], dy = c - at[1], n = Math.ceil(Math.hypot(dx, dy));
  let land = 0, seen = 0;
  for (let k = 1; k < n; k++) {
    const x = at[0] + dx * k / n, y = at[1] + dy * k / n;
    if (Math.abs(x - c) <= half && Math.abs(y - c) <= half) break;
    for (const w of [-1, 0, 1]) {
      const u = Math.round(x - w * dy / n), v = Math.round(y + w * dx / n);
      if (u < 0 || v < 0 || u >= side || v >= side || ground[v * side + u] === HIDDEN) continue;
      seen++; land += ground[v * side + u] === LAND;
    }
  }
  return seen ? land / seen : null;
}
