import test from 'node:test';
import assert from 'node:assert/strict';
import { letter, asText, asTable, LANGUAGES } from '../src/letter.js';
const base = { lat: 24.1727, lon: 89.7928, metres: 150, lost: { after: '2010-12-23', before: '2012-12-04', how: { word: 'washed away' } }, back: { after: '2016-12-07', before: '2018-12-29' }, latest: '2026-12-04', today: '2026-12-24', ids: ['A', 'B'] };
test('the letter names all four dates in every language, and never claims the land', () => {
  for (const lang of Object.keys(LANGUAGES)) {
    const t = asText(letter({ ...base, lang }));
    assert.ok(!/undefined|null|NaN/.test(t), lang);
    const digits = lang === 'bn' ? ['২০১০', '২০১২', '২০১৬', '২০১৮'] : ['2010', '2012', '2016', '2018'];
    for (const y of digits) assert.ok(t.includes(y), `${lang} ${y}`);
  }
  assert.ok(asText(letter(base)).includes('do not show who owns the land'));
});
test('the letter leaves out how the river came when the pictures cannot tell', () => {
  const t = asText(letter({ ...base, lost: { ...base.lost, how: { word: 'unclear' } }, back: null }));
  assert.ok(!t.includes('washing') && !t.includes('new bed') && t.includes('latest picture'));
});
test('what the visitor types is used as it is', () => {
  const t = asText(letter({ ...base, name: '<b>Rahima</b>', plot: 'Plot 12', office: '' })); assert.ok(t.includes('<b>Rahima</b>') && t.includes('Plot 12'));
});
test('the table has one line for each picture', () => {
  const t = asTable([{ date: '2001-01-01', id: 'A', water: 0, seen: 1 }, { date: '2002-01-01', id: 'B', water: null, seen: 0, hidden: true }], new Map([['2001-01-01', 0]]));
  assert.equal(t.trim().split('\r\n').length, 3); assert.ok(t.includes('2002-01-01,B,,0.00,hidden'));
});
