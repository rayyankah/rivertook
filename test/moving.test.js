import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { soften } from '../src/moving.js';

test('softening keeps a wide river and its place', () => {
  const w = 30, h = 20, bits = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 10; x < 18; x++) bits[y * w + x] = 1;
  const s = soften(bits, w, h), at = (x, y) => s[y * 2 * w * 2 + x * 2];
  assert.equal(s.length, w * h * 4);
  assert.ok(at(14, 10) > 250 && at(3, 10) === 0 && at(26, 10) === 0);
  const wet = s.reduce((a, v) => a + (v > 127), 0);
  assert.ok(Math.abs(wet - 8 * 2 * h * 2) <= h * 4, `${wet}`);
});

test('the saved river has one full picture a year, and it really moves', () => {
  const r = JSON.parse(readFileSync(new URL('../examples/river.json', import.meta.url))), n = r.width * r.height;
  assert.ok(r.years.length >= 30);
  const sets = r.years.map(y => { const b = Buffer.from(y.bits, 'base64'); assert.equal(b.length, Math.ceil(n / 8)); return b; });
  const share = sets.map(b => b.reduce((a, v) => a + v.toString(2).replaceAll('0', '').length, 0) / n);
  assert.ok(share.every(v => v > .03 && v < .5), share.map(v => v.toFixed(2)).join(' '));
  assert.deepEqual(r.years.map(y => y.date), r.years.map(y => y.date).sort());
  const same = sets[0].reduce((a, v, i) => a + (v & sets.at(-1)[i]).toString(2).replaceAll('0', '').length, 0) / n;
  assert.ok(same < share[0] * .6, 'more than 40% of the first river has moved away');
});
