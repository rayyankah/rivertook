import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXAMPLES } from '../src/examples.js';
import { fromSaved, packGround, unpackGround } from '../src/saved.js';

test('packs land, water and hidden pixels without losing any', () => {
  const g = Uint8Array.from({ length: 121 * 121 }, (_, i) => (i * 7919) % 3);
  assert.deepEqual([...unpackGround(packGround(g))], [...g]);
});

// The card on the page promises an answer. The saved pictures must still give it, so the page, the README and the
// video all say the same thing.
for (const ex of EXAMPLES) test(`the ${ex.name} example still says "${ex.line}"`, async () => {
  const saved = JSON.parse(readFileSync(new URL(`../examples/${ex.key}.json`, import.meta.url)));
  assert.equal(saved.lat, ex.lat); assert.equal(saved.lon, ex.lon);
  const r = await fromSaved(saved);
  assert.ok(!r.noisy && r.changes.length && r.changes.every(c => c.steady), 'a steady history');
  const i = r.changes.findLastIndex(c => c.kind === 'lost'), lost = r.changes[i], back = r.changes[i + 1];
  const year = d => d.slice(0, 4);
  if (ex.line.startsWith('Taken')) assert.equal(ex.line, `Taken by ${year(lost.before)}, back by ${year(back.before)}`);
  else if (ex.line.startsWith('A new bed')) { assert.equal(ex.line, `A new bed by ${year(lost.before)}, back by ${year(back.before)}`); assert.equal(lost.how.word, 'new bed'); }
  else { assert.equal(ex.line, `The bank washed away by ${year(lost.before)}`); assert.equal(lost.how.word, 'washed away'); assert.equal(back, undefined); }
});
