// Turns one Landsat crop into colours a person can read: short infrared as red, near infrared as green and green
// light as blue. Water is dark blue, plants are green, bare sand is pink. Pixels the satellite could not see
// (Landsat 7's missing stripes after 2003, or no data) are drawn grey, so they do not look like water.
export function toRGBA(crop) {
  const n = crop.side * crop.side, out = new Uint8ClampedArray(n * 4), { swir, nir, green, flags } = crop;
  const tone = (v, low, high) => 255 * Math.min(1, Math.max(0, (v * 2.75e-5 - 0.2 - low) / (high - low))) ** 0.8;
  for (let i = 0; i < n; i++) {
    if (flags[i] & 1 || !green[i]) { out.set([92, 99, 101, 255], i * 4); continue; }
    out.set([tone(swir[i], 0, .42), tone(nir[i], 0, .34), tone(green[i], .02, .24), 255], i * 4);
  }
  return out;
}
