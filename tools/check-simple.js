// node tools/check-simple.js [part of]  How often would a simple rule be fooled at places where no river moved?
// The simple rule: the field is "taken" in the first year when most of it reads as water, straight after a year when most of it read as land.
// It gets the same pictures and the same water test as the page. Four at once: for i in 0 1 2 3; do node tools/check-simple.js $i 4 & done; wait
import { readFileSync } from 'node:fs';
import { investigate } from '../src/investigate.js';
const places = readFileSync(new URL('../results/dry-places.txt', import.meta.url), 'utf8').matchAll(/^(\d+) (.+?) (-?[\d.]+), (-?[\d.]+):/gm);
const [part = 0, of = 1] = process.argv.slice(2).map(Number);
for (const [, n, name, lat, lon] of places) {
  if ((n - 1) % of !== part) continue;
  try {
    const r = await investigate({ lat: +lat, lon: +lon, half: 2 }), seen = (r.pictures || []).filter(p => p.water != null);
    const at = seen.findIndex((p, i) => i && p.water > .5 && seen[i - 1].water <= .5);
    const page = r.ok && !r.noisy && r.changes.length && r.changes.every(c => c.steady);
    console.log(`${n} ${name}: ${seen.length} clear years, simple rule ${at < 0 ? 'no date' : `"taken ${seen[at].date}"`}, this page ${page ? 'gives a date' : 'gives no date'}`);
  } catch (e) { console.log(`${n} ${name}: failed, ${e.message}`); }
}
