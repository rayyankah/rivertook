import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, span } from '../src/rules.js';
const kinds = x => PLACES.bd.read(x).map(r => r[0]).slice(1, 3);
const c = (after, before, how) => ({ after, before, how });
test('Bangladesh: the day of loss decides', () => {
  assert.equal(kinds({ lost: c('1990-01-01', '1991-01-01') })[0], 'no');
  assert.equal(kinds({ lost: c('1994-01-20', '1995-01-20') })[0], 'unsure');
  assert.deepEqual(kinds({ lost: c('1995-01-01', '1996-01-01'), back: c('2010-01-01', '2011-01-01') }), ['yes', 'yes']);
});
test('Bangladesh: 30 years, with an honest answer near the limit', () => {
  assert.equal(kinds({ lost: c('1995-01-01', '1996-01-01'), back: c('2025-06-01', '2026-06-01') })[1], 'unsure');
  assert.equal(kinds({ lost: c('1995-01-01', '1996-01-01'), back: c('2027-01-01', '2028-01-01') })[1], 'no');
});
test('the gap runs from the shortest to the longest the pictures allow', () => {
  const s = span(c('2010-01-01', '2012-01-01'), c('2016-01-01', '2018-01-01'));
  assert.ok(Math.abs(s.least - 4) < .02 && Math.abs(s.most - 8) < .02);
});
test('outside Bangladesh we say what the pictures show and give no verdict, and every named place has a source', () => {
  const k = w => PLACES.us.read({ lost: { how: { word: w } } })[1][0];
  assert.deepEqual([k('new bed'), k('washed away'), k('unclear')], ['here', 'here', 'unsure']);
  for (const [n, p] of Object.entries(PLACES)) if (n !== 'none') assert.ok(p.sources.length);
});
