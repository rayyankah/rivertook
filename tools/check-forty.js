// node tools/check-forty.js [part of]  Reads the forty fields of docs/checked-by-eye.md live and prints each answer.
// Four at once: for i in 0 1 2 3; do node tools/check-forty.js $i 4 & done; wait
import { readFileSync } from 'node:fs';
import { investigate } from '../src/investigate.js';
const [part = 0, of = 1] = process.argv.slice(2).map(Number), fields = JSON.parse(readFileSync(new URL('../results/forty-fields.json', import.meta.url)));
for (const [i, f] of fields.entries()) {
  if (i % of !== part) continue;
  try {
    const r = await investigate({ ...f, half: 2 }), c = r.changes?.findLast(x => x.kind === 'lost');
    const word = !r.ok || r.noisy || !c || r.changes.some(x => !x.steady) ? 'no date' : c.how.word === 'unclear' ? 'cannot tell' : c.how.word;
    console.log(`${String(i + 1).padStart(2)} ${f.river} ${f.lat}, ${f.lon}: ${word}${c?.sure ? ` (lost ${c.after} to ${c.before})` : ''}`);
  } catch (e) { console.log(`${String(i + 1).padStart(2)} ${f.river} ${f.lat}, ${f.lon}: failed, ${e.message}`); }
}
