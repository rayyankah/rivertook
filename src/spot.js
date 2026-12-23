// Moves the field to another spot of the same pictures. Each picture shows 3.6 km around the first field, so every
// place in it already has its forty years, and the answer for a new spot needs no new download.
import { SIDE } from './archive.js';
import { fieldState, nearestRiver, OUTSIDE } from './ground.js';
import { judge, NUDGES } from './investigate.js';

export const REACH = 45; // pixels. Further out, too little of the river around the field would be in the picture.
export const clamp = v => Math.max(-REACH, Math.min(REACH, Math.round(v)));
const ENOUGH = 0.7;

// The same ground, moved so that the new spot is in the middle.
export function moveGround(ground, side, ox, oy) {
  if (!ox && !oy) return ground;
  const out = new Uint8Array(side * side).fill(OUTSIDE);
  const x0 = Math.max(0, -ox), x1 = Math.min(side, side - ox);
  for (let y = Math.max(0, -oy); y < Math.min(side, side - oy); y++) out.set(ground.subarray((y + oy) * side + x0 + ox, (y + oy) * side + x1 + ox), y * side + x0);
  return out;
}

// pictures: what investigate() or fromSaved() gave. Returns the pictures as seen from the new spot, and the answer.
export function readSpot(pictures, half, ox, oy) {
  const moved = pictures.map(p => {
    const whole = p.whole ?? p.ground, f = fieldState(whole, SIDE, half, ox, oy);
    let ground, river;
    return {
      ...p, whole, side: SIDE, water: f.water, seen: f.seen, hidden: f.seen < ENOUGH,
      nudged: NUDGES.map(([x, y]) => fieldState(whole, SIDE, half, ox + x, oy + y).water),
      // Only the pictures around a change need these, so they are worked out when asked for.
      get ground() { return ground ??= moveGround(whole, SIDE, ox, oy); },
      get river() { return river ??= nearestRiver(this.ground, SIDE, half); }
    };
  });
  return { pictures: moved, ...judge(moved.filter(p => !p.hidden), half) };
}
// The place on earth of a spot in the picture, and the other way round.
export const placeOf = (at, ox, oy) => ({ lat: at.lat - oy * 30 / 111320, lon: at.lon + ox * 30 / (111320 * Math.cos(at.lat * Math.PI / 180)) });
