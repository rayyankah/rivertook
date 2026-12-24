import { judge } from '../src/investigate.js';
import { listPictures } from '../src/archive.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readNpy } from '../src/npy.js';
import { pickSeason, seasonYear, candidates } from '../src/season.js';
import { readGround, fieldState, nearestRiver, landBetween, LAND, WATER, HIDDEN } from '../src/ground.js';
import { fitHistory, findChanges } from '../src/history.js';
import { howItCame } from '../src/how.js';

const row = (s, y = 1990) => [...s].map((c, i) => ({ date: `${y + i}-01-15`, water: { '.': 0, '#': 1, '~': .5 }[c] }));

test('reads a .npy file and refuses anything else', () => {
  const head = "{'descr': '<u2', 'fortran_order': False, 'shape': (1, 2), }".padEnd(117) + '\n';
  const b = new Uint8Array(10 + head.length + 4);
  b.set([0x93, 78, 85, 77, 80, 89, 1, 0, head.length, 0]); b.set(new TextEncoder().encode(head), 10);
  new DataView(b.buffer).setUint16(10 + head.length, 500, true); new DataView(b.buffer).setUint16(12 + head.length, 7, true);
  const r = readNpy(b.buffer);
  assert.deepEqual(r.shape, [1, 2]); assert.deepEqual([...r.data], [500, 7]);
  assert.throws(() => readNpy(new ArrayBuffer(20)));
});
test('a season over New Year belongs to the year it ends in', () => {
  assert.equal(seasonYear('2012-12-20', 10), 2013); assert.equal(seasonYear('2013-01-02', 10), 2013); assert.equal(seasonYear('2013-06-02', 5), 2013);
});
test('picks the months with the most clear years, and avoids winter far from the equator', () => {
  const p = [];
  for (let y = 1990; y < 2020; y++) p.push({ date: `${y}-12-10`, cloud: 1 }, { date: `${y}-07-10`, cloud: y % 2 ? 5 : 40 });
  assert.ok([10, 11, 9].includes(pickSeason(p, 24).first)); assert.ok([5, 6, 4].includes(pickSeason(p, 47).first));
});
test('a striped picture is tried last', () => {
  const [c] = candidates([{ date: '2012-01-05', cloud: 0, striped: true }, { date: '2012-01-20', cloud: 15, striped: false }], 0);
  assert.equal(c.list[0].cloud, 15);
});
test('tells land, water and hidden pixels apart', () => {
  const v = x => Math.round((x + .2) / 2.75e-5);
  const g = readGround({ side: 2, green: [v(.1), v(.08), v(.1), 0], swir: [v(.02), v(.25), v(.02), 0], flags: [64, 64, 8, 1] });
  assert.deepEqual([...g], [WATER, LAND, HIDDEN, HIDDEN]);
});
test('measures the field and the distance to the river, and ignores ponds', () => {
  const side = 41, g = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 35; x < side; x++) g[y * side + x] = 1;
  g[20 * side + 24] = 1;
  assert.equal(fieldState(g, side, 2).water, 0); assert.equal(nearestRiver(g, side, 2).distance, 13);
});
test('one odd picture is not a change, two are', () => {
  assert.equal(findChanges(row('.....#.....')).changes.length, 0);
  assert.deepEqual(findChanges(row('.....##.....')).changes.map(c => c.kind), ['lost', 'returned']);
});
test('gives the last clear picture before and the first clear picture after', () => {
  const [a, b] = findChanges(row('......~####..~.....')).changes;
  assert.deepEqual([a.after, a.before], ['1995-01-15', '1997-01-15']); assert.deepEqual([b.after, b.before], ['2000-01-15', '2001-01-15']);
});
test('the fitted history is never beaten by any other history', () => {
  const total = (s, h) => h.reduce((c, x, t) => c + (x ? 1 - s[t] : s[t]) + (t && h[t - 1] !== x ? .9 : 0), 0);
  for (let k = 0; k < 400; k++) {
    const s = Array.from({ length: 1 + k % 10 }, () => Math.random()), mine = total(s, fitHistory(s));
    for (let m = 0; m < 1 << s.length; m++) assert.ok(mine <= total(s, s.map((_, t) => m >> t & 1)) + 1e-9);
  }
});
test('a change seen only once at the end is not sure', () => {
  assert.equal(findChanges(row('.........#')).changes.some(c => c.sure), false);
});
test('tells a river that washed the land away from one that cut a new bed', () => {
  const side = 61, draw = (...bands) => { const g = new Uint8Array(side * side); for (const [a, b] of bands) for (let y = 0; y < side; y++) for (let x = a; x < b; x++) g[y * side + x] = 1; return g; };
  const pic = (date, g) => ({ date, ground: g, side, river: nearestRiver(g, side, 2) });
  const change = { sure: true, after: '1990-01-01', before: '1991-01-01' };
  const old = draw([48, 56]);
  assert.equal(howItCame([pic('1990-01-01', old), pic('1991-01-01', draw([26, 56]))], change, 2).word, 'washed away');
  assert.equal(howItCame([pic('1990-01-01', old), pic('1991-01-01', draw([26, 36], [48, 56]))], change, 2).word, 'new bed');
  // The old bed is dry afterwards: it may have cut a new bed, or simply moved sideways. We do not guess.
  assert.equal(howItCame([pic('1990-01-01', old), pic('1991-01-01', draw([26, 36]))], change, 2).word, 'unclear');
  assert.equal(howItCame([pic('1990-01-01', draw([34, 56])), pic('1991-01-01', draw([26, 56]))], change, 2).word, 'washed away');
  assert.equal(howItCame([pic('1990-01-01', draw()), pic('1991-01-01', draw([26, 36]))], change, 2).word, 'unclear');
});
test('a history made of half answers gets no date, as with the dark roofs of a city', () => {
  const at = (rows) => rows.map((water, i) => ({ date: `${1990 + i}-01-01`, water, nudged: [water, water, water, water], ground: new Uint8Array(121 * 121), side: 121, river: { distance: Infinity, at: null } }));
  const city = judge(at([.6, 0, 1, .6, .4, 1, .6, .7, 1, 0, .6, 0, 0, 0, 0, 0, 0, 0]));
  assert.ok(!city.changes.some(c => c.steady));
  const river = judge(at([1, 1, .6, 1, 1, 1, 0, 0, 0, 0, .3, 0, 0, 0]));
  assert.ok(river.changes.length === 1 && river.changes[0].steady);
});
test('pictures that may lie in the wrong place are never used', async () => {
  const one = (id, tier) => ({ id, properties: { datetime: '1985-10-26T10:00:00Z', 'eo:cloud_cover': 1, platform: 'landsat-5', 'landsat:collection_category': tier } }), real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [one('good_T1', 'T1'), one('astray_T2', 'T2')], links: [] }));
  try { assert.deepEqual((await listPictures(48.8566, 2.3522)).map(p => p.id), ['good_T1']); } finally { globalThis.fetch = real; }
});
