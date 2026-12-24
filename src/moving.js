// The first screen: a real river, drawn year by year from what the satellites saw. Between two years the banks slide
// from one shape to the next, and the ground that the river has left keeps a trace that slowly fades.
const LAND = [22, 66, 77], LEFT = [196, 172, 118], WATER = [143, 212, 226], UP = 2, FADE = 26;

const unpack = (text, n) => { const b = atob(text), out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = b.charCodeAt(i >> 3) >> (i & 7) & 1; return out; };
// The 30 m steps are softened and drawn at twice the size, so that a bank is a line and not a staircase.
export function soften(bits, w, h) {
  const near = new Float32Array(w * h), W = w * UP, H = h * UP, out = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) { const k = a === x && b === y ? 2 : 1; s += k * bits[b * w + a]; n += k; }
    near[y * w + x] = s / n;
  }
  for (let y = 0; y < H; y++) {
    const v = Math.min(h - 1, Math.max(0, (y + .5) / UP - .5)), y0 = Math.floor(v), y1 = Math.min(h - 1, y0 + 1), fy = v - y0;
    for (let x = 0; x < W; x++) {
      const u = Math.min(w - 1, Math.max(0, (x + .5) / UP - .5)), x0 = Math.floor(u), x1 = Math.min(w - 1, x0 + 1), fx = u - x0;
      out[y * W + x] = 255 * ((near[y0 * w + x0] * (1 - fx) + near[y0 * w + x1] * fx) * (1 - fy) + (near[y1 * w + x0] * (1 - fx) + near[y1 * w + x1] * fx) * fy);
    }
  }
  return out;
}

export async function movingRiver(canvas, { calm, onYear }) {
  const r = await fetch('examples/river.json'); if (!r.ok) throw new Error(`the page answered ${r.status}`);
  const { width: w, height: h, years } = await r.json(), W = canvas.width = w * UP, H = canvas.height = h * UP, pen = canvas.getContext('2d');
  const image = pen.createImageData(W, H), d = image.data, last = new Float32Array(W * H).fill(-1e6), shapes = [];
  const shape = t => shapes[t] ??= soften(unpack(years[t].bits, w * h), w, h);
  for (let i = 3; i < d.length; i += 4) d[i] = 255;
  function draw(t) {
    const k = Math.min(years.length - 1, Math.floor(t)), part = t - k, f = part * part * (3 - 2 * part), A = shape(k), B = shape(Math.min(years.length - 1, k + 1));
    for (let i = 0, j = 0; i < A.length; i++, j += 4) {
      const v = A[i] + (B[i] - A[i]) * f, wet = v <= 96 ? 0 : v >= 144 ? 1 : (v - 96) / 48;
      if (wet > .5) last[i] = t;
      const old = Math.max(0, 1 - (t - last[i]) / FADE) * .8;
      for (let c = 0; c < 3; c++) { const g = LAND[c] + (LEFT[c] - LAND[c]) * old; d[j + c] = g + (WATER[c] - g) * wet; }
    }
    pen.putImageData(image, 0, 0); onYear(years[k], k, years.length);
  }
  let on = false, t = 0, before = 0, rest = 0, id = 0;
  const step = now => {
    if (!on) return;
    id = requestAnimationFrame(step);
    if (now - before < 32) return;
    const dt = Math.min(100, now - before); before = now;
    if (t >= years.length - 1) { rest += dt; if (rest > 3500) { t = 0; rest = 0; last.fill(-1e6); } return; }
    t = Math.min(years.length - 1, t + dt / 620); draw(t);
  };
  if (calm) for (let k = 0; k < years.length; k++) draw(k); else draw(0);
  // The share of a small square, seven pixels wide, that is under water in year k.
  const share = (k, x, y) => { const A = shape(k); let s = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) s += A[(y + b) * UP * W + (x + a) * UP] > 127; return s / 49; };
  return { width: w, height: h, years: years.length, share, run(yes) { cancelAnimationFrame(id); on = yes && !calm; if (on) { before = performance.now(); id = requestAnimationFrame(step); } } };
}
