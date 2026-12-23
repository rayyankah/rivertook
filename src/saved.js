// Saved examples: the pictures the archive gave on the day they were saved, so the examples open at once and still
// work when the archive is slow. The answer is worked out again from them by the same code as a live reading.
import { SIDE } from './archive.js';
import { fieldState, nearestRiver } from './ground.js';
import { judge, NUDGES } from './investigate.js';

const toBase64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// Land, water and hidden take two bits each, so four pixels fit in one byte.
export function packGround(g) {
  const out = new Uint8Array(Math.ceil(g.length / 4));
  for (let i = 0; i < g.length; i++) out[i >> 2] |= g[i] << ((i & 3) * 2);
  return toBase64(out);
}
export function unpackGround(s, n = SIDE * SIDE) {
  const b = fromBase64(s), g = new Uint8Array(n);
  for (let i = 0; i < n; i++) g[i] = (b[i >> 2] >> ((i & 3) * 2)) & 3;
  return g;
}
// Rebuilds the pictures and the answer from a saved file. `decode` turns the saved image into something to draw.
export async function fromSaved(saved, half = 2, decode = null) {
  const pictures = await Promise.all(saved.pictures.map(async p => {
    const ground = unpackGround(p.ground), f = fieldState(ground, SIDE, half);
    return {
      ...p, ground, side: SIDE, water: f.water, seen: f.seen, river: nearestRiver(ground, SIDE, half),
      nudged: NUDGES.map(([x, y]) => fieldState(ground, SIDE, half, x, y).water),
      image: decode ? await decode(p.image) : null
    };
  }));
  return { ok: true, saved: saved.saved, season: saved.season, failed: 0, ...judge(pictures, half), pictures };
}
