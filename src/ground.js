// Decides what each pixel shows. 0 = land, 1 = water, 2 = cannot see (cloud, shadow, snow, missing), 3 = outside
// the picture, which happens when the square is moved away from the middle.
export const LAND = 0, WATER = 1, HIDDEN = 2, OUTSIDE = 3;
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
    if (v < HIDDEN) { seen++; water += v; }
  }
  return { water: seen ? water / seen : null, seen: seen / all };
}

// The nearest large water: how many pixels from the edge of the field, and where. Small ponds are ignored.
// With `within`, only pixels marked there can be the nearest point, but a pond is still judged by its whole size.
export function nearestRiver(ground, side, half, smallest = 60, within = null) {
  const mark = new Uint8Array(side * side), c = (side - 1) / 2;
  let best = { distance: Infinity, at: null };
  for (let s = 0; s < mark.length; s++) {
    if (mark[s] || ground[s] !== WATER) continue;
    const stack = [s]; mark[s] = 1; let size = 0, near = Infinity, at = null;
    while (stack.length) {
      const i = stack.pop(), x = i % side, y = (i - x) / side;
      size++;
      const d = Math.hypot(Math.max(0, Math.abs(x - c) - half), Math.max(0, Math.abs(y - c) - half));
      if (d < near && (!within || within[i])) { near = d; at = [x, y]; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = x + a, v = y + b, k = v * side + u;
        if (u >= 0 && v >= 0 && u < side && v < side && !mark[k] && ground[k] === WATER) { mark[k] = 1; stack.push(k); }
      }
    }
    if (size >= smallest && near < best.distance) best = { distance: near, at };
  }
  return best;
}

// The river all around the field: in each of `sectors` directions, the nearest pixel of large water (ponds are
// ignored) that is also marked in `within`. Sorted from near to far.
export function riverAround(ground, side, half, within, smallest = 60, sectors = 16) {
  const label = new Int32Array(side * side).fill(-1), sizes = [], c = (side - 1) / 2;
  for (let s = 0; s < label.length; s++) {
    if (label[s] >= 0 || ground[s] !== WATER) continue;
    const id = sizes.length, stack = [s]; label[s] = id; let size = 0;
    while (stack.length) {
      const i = stack.pop(), x = i % side, y = (i - x) / side; size++;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = x + a, v = y + b, k = v * side + u;
        if (u >= 0 && v >= 0 && u < side && v < side && label[k] < 0 && ground[k] === WATER) { label[k] = id; stack.push(k); }
      }
    }
    sizes.push(size);
  }
  const best = new Array(sectors).fill(null);
  for (let i = 0; i < label.length; i++) {
    if (label[i] < 0 || sizes[label[i]] < smallest || !within[i]) continue;
    const x = i % side, y = (i - x) / side;
    if (Math.abs(x - c) <= half && Math.abs(y - c) <= half) continue;
    const d = Math.hypot(Math.max(0, Math.abs(x - c) - half), Math.max(0, Math.abs(y - c) - half));
    const k = Math.floor(((Math.atan2(y - c, x - c) + Math.PI) / (2 * Math.PI)) * sectors) % sectors;
    if (!best[k] || d < best[k].distance) best[k] = { distance: d, at: [x, y] };
  }
  return best.filter(Boolean).sort((a, b) => a.distance - b.distance);
}
// When water runs all the way from the old river to the field, is it a wide river that ate the bank, or a narrow
// new channel with standing land on both sides? Measures the water across the field, at right angles to the way
// the river came, then looks at strips just beyond it on both sides. Returns the share of land on the poorer side,
// or 0 when one side is open water for `max` pixels.
export function landBeside(ground, side, half, at, was = null, max = 30) {
  const c = (side - 1) / 2, dx = c - at[0], dy = c - at[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
  let worst = 1;
  for (const s of [-1, 1]) {
    let w = 0;
    for (let k = 1; k <= max; k++) {
      const u = Math.round(c + s * px * k), v = Math.round(c + s * py * k);
      if (u < 0 || v < 0 || u >= side || v >= side) return 0;
      if (ground[v * side + u] === LAND) { w = k; break; }
    }
    if (!w) return 0;
    // A band six strips wide, because a new channel rarely runs exactly along the line from the old river.
    const band = [0, 1, 2, 3, 4, 5].map(j => landBetween(ground, side, half, at, s * (w + 2 + j), was)).filter(k => k != null);
    if (!band.length) return 0;
    worst = Math.min(worst, band.reduce((a, b) => a + b, 0) / band.length);
  }
  return worst;
}
// The body of water that covers the field: all water joined to the water inside the field square.
// `edge` says whether it reaches the edge of the picture, as a river that flows through must.
export function waterAtField(ground, side, half) {
  const mark = new Uint8Array(side * side), c = (side - 1) / 2, stack = [];
  for (let y = c - half; y <= c + half; y++) for (let x = c - half; x <= c + half; x++) {
    const i = y * side + x;
    if (ground[i] === WATER) { mark[i] = 1; stack.push(i); }
  }
  let size = 0, edge = false;
  while (stack.length) {
    const i = stack.pop(), x = i % side, y = (i - x) / side;
    size++;
    if (x === 0 || y === 0 || x === side - 1 || y === side - 1) edge = true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = x + a, v = y + b, k = v * side + u;
      if (u < 0 || v < 0 || u >= side || v >= side) continue;
      if (ground[k] === OUTSIDE) edge = true;
      else if (!mark[k] && ground[k] === WATER) { mark[k] = 1; stack.push(k); }
    }
  }
  return { mark, size, edge };
}
// Follows a three pixel wide strip from the old river to the field and says how much of it is still land.
// `off` moves the strip sideways by that many pixels, to look at the ground beside it. With `was` (the picture
// before the loss), only ground that was land then is counted, so the old river itself does not count as lost land.
export function landBetween(ground, side, half, at, off = 0, was = null) {
  const c = (side - 1) / 2, dx = c - at[0], dy = c - at[1], n = Math.ceil(Math.hypot(dx, dy)), l = Math.hypot(dx, dy) || 1;
  let land = 0, seen = 0;
  for (let k = 1; k < n; k++) {
    const x = at[0] + dx * k / n, y = at[1] + dy * k / n;
    if (Math.abs(x - c) <= half && Math.abs(y - c) <= half) break;
    for (const w of [-1, 0, 1]) {
      const u = Math.round(x - (w + off) * dy / l), v = Math.round(y + (w + off) * dx / l);
      if (u < 0 || v < 0 || u >= side || v >= side || ground[v * side + u] >= HIDDEN || (was && was[v * side + u] !== LAND)) continue;
      seen++; land += ground[v * side + u] === LAND;
    }
  }
  return seen ? land / seen : null;
}
