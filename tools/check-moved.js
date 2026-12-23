// node tools/check-moved.js [example]  Is a dragged square as good as a fresh reading at the same place?
// Moves the square to fixed spots in a saved example, reads the same places live, and compares the answers.
import { readFileSync } from 'node:fs';
import { fromSaved } from '../src/saved.js';
import { readSpot, placeOf } from '../src/spot.js';
import { investigate } from '../src/investigate.js';
const key = process.argv[2] || 'jamuna', saved = JSON.parse(readFileSync(new URL(`../examples/${key}.json`, import.meta.url))), r = await fromSaved(saved);
const say = a => a.noisy ? 'no answer' : !a.changes.length ? 'never' : a.changes.some(c => !c.steady) ? 'no answer' : a.changes.map(c => `${c.kind} ${c.after.slice(0, 7)}..${c.before.slice(0, 7)}${c.how ? ` (${c.how.word})` : ''}`).join(', ');
for (const [x, y] of [[25, 10], [-20, 15], [30, -25], [-30, -20]]) {
  const p = placeOf(saved, x, y), here = readSpot(r.pictures, 2, x, y), live = await investigate({ lat: p.lat, lon: p.lon, half: 2 });
  console.log(`${key} ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}\n  dragged: ${say(here)}\n  live:    ${live.ok ? say(live) : live.reason}`);
}
