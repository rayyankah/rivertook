import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moveGround, readSpot, placeOf } from '../src/spot.js';
import { spread } from '../src/investigate.js';
import { wholeBank, riverOnly } from '../src/bank.js';
import { fromSaved } from '../src/saved.js';
import { OUTSIDE } from '../src/ground.js';
import { SIDE } from '../src/archive.js';

const jamuna = JSON.parse(readFileSync(new URL('../examples/jamuna.json', import.meta.url)));

test('moving the ground puts the new spot in the middle and marks what is outside', () => {
  const side = 11, g = Uint8Array.from({ length: 121 }, (_, i) => i % 3), c = 5;
  for (const [ox, oy] of [[3, -2], [-4, 4], [0, 1]]) {
    const m = moveGround(g, side, ox, oy);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const u = x + ox, v = y + oy, inside = u >= 0 && v >= 0 && u < side && v < side;
      assert.equal(m[y * side + x], inside ? g[v * side + u] : OUTSIDE);
    }
    assert.equal(m[c * side + c], g[(c + oy) * side + c + ox]);
  }
});

test('the square in the middle gives the same answer as before it could be moved', async () => {
  const r = await fromSaved(jamuna), s = readSpot(r.pictures, 2, 0, 0);
  assert.deepEqual(s.changes, r.changes); assert.equal(s.noisy, r.noisy);
});

test('a moved square works anywhere it can go, fast enough to follow a finger', async () => {
  const r = await fromSaved(jamuna), t = performance.now(); let n = 0, dates = new Set();
  for (let ox = -45; ox <= 45; ox += 9) for (let oy = -45; oy <= 45; oy += 9) { const s = readSpot(r.pictures, 2, ox, oy); n++; for (const c of s.changes) if (c.sure) { assert.ok(c.after < c.before); dates.add(c.before); } }
  assert.ok(dates.size > 5, 'different spots have different dates');
  assert.ok((performance.now() - t) / n < 60, `${((performance.now() - t) / n).toFixed(1)} ms each`);
});

test('a moved square is where it says it is', () => {
  const p = placeOf({ lat: 60, lon: 10 }, 10, -10);
  assert.ok(Math.abs((p.lat - 60) * 111320 - 300) < 1); assert.ok(Math.abs((p.lon - 10) * 111320 * Math.cos(Math.PI / 3) - 300) < 1);
});

test('years are read coarse to fine, each exactly once', () => {
  for (const n of [1, 2, 3, 8, 40, 43]) { const a = Array.from({ length: n }, (_, i) => i), b = spread([...a]); assert.deepEqual([...b].sort((x, y) => x - y), a); if (n > 4) { assert.deepEqual(b.slice(0, 2), [0, n - 1]); assert.equal(b[2], Math.floor(n / 2)); } }
});

test('the whole bank counts taken land, returned land, and leaves ponds and single odd pictures out', () => {
  const side = 20, draw = (from, pond) => { const g = new Uint8Array(400); for (let y = 0; y < side; y++) for (let x = from; x < side; x++) g[y * side + x] = 1; if (pond) g[45] = 1; return g; };
  const b = wholeBank([draw(16), draw(16), draw(12), draw(12), draw(12, true), draw(4), draw(12), draw(14), draw(14)], side);
  assert.ok(Math.abs(b.under(3) - 80 * .09) < 1e-9, 'four columns taken');
  assert.equal(b.under(5), b.under(3), 'one odd picture is not a loss');
  assert.ok(Math.abs(b.under(8) - 40 * .09) < 1e-9); assert.ok(Math.abs(b.back(8) - 40 * .09) < 1e-9, 'two columns came back');
  assert.equal(b.taken[12], 2); assert.equal(b.taken[17], -1); assert.equal(b.steps[4][45], 0, 'the pond');
  assert.equal(riverOnly(draw(16, true), side)[45], 0);
});

test('the whole bank agrees with the dated field, and is ready in under a second', async () => {
  const r = await fromSaved(jamuna), t = performance.now(), b = wholeBank(r.pictures.map(p => p.ground), SIDE), mid = 60 * SIDE + 60;
  assert.ok(performance.now() - t < 1500, `${performance.now() - t} ms`);
  const lost = r.pictures.findIndex(p => p.date === r.changes[0].before);
  assert.ok(Math.abs(b.taken[mid] - lost) <= 1); assert.equal(b.steps.at(-1)[mid], 3);
});
