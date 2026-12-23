// Thousands of random cases through the engine. Each one checks promises the page relies on, rather than one
// expected answer. The random numbers are seeded, so a failure can be repeated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findChanges } from '../src/history.js';
import { judge } from '../src/investigate.js';
import { howItCame } from '../src/how.js';
import { nearestRiver, fieldState, LAND, WATER, HIDDEN } from '../src/ground.js';
import { PLACES, span } from '../src/rules.js';

let seed = 20261224;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const date = (y, k = 0) => `${y}-${String(1 + (k % 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 27)).padStart(2, '0')}`;

// A history of land and water with noise, missing years and odd pictures.
function row() {
  const n = 3 + Math.floor(rnd() * 40), start = 1984 + Math.floor(rnd() * 5), out = [];
  let state = rnd() < .5 ? 0 : 1;
  for (let t = 0, y = start; t < n; t++, y += rnd() < .15 ? 2 : 1) {
    if (rnd() < .12) state = 1 - state;
    const noise = rnd() < .1 ? rnd() : state ? .75 + rnd() * .25 : rnd() * .25;
    out.push({ date: date(y, 10), water: noise, nudged: [0, 1, 2, 3].map(() => rnd() < .05 ? null : Math.min(1, Math.max(0, noise + (rnd() - .5) * .3))) });
  }
  return out;
}

test('3,000 random histories: changes take turns, dates are in order, and both dates are clear pictures', () => {
  for (let k = 0; k < 3000; k++) {
    const pics = row(), r = findChanges(pics), clear = (p, s) => s ? p.water > .75 : p.water < .25;
    for (let i = 1; i < r.changes.length; i++) assert.notEqual(r.changes[i].kind, r.changes[i - 1].kind);
    for (const c of r.changes) {
      if (!c.sure) { assert.equal(c.after, null); continue; }
      assert.ok(c.after < c.before, `${c.after} before ${c.before}`);
      const a = pics.find(p => p.date === c.after), b = pics.find(p => p.date === c.before);
      assert.ok(clear(a, c.kind === 'lost' ? 0 : 1) && clear(b, c.kind === 'lost' ? 1 : 0));
    }
    assert.ok(r.odd >= 0 && r.odd <= pics.length);
  }
});

// A random river picture: one or two bands of water, ponds, cloud.
function ground(side) {
  const g = new Uint8Array(side * side), bands = 1 + Math.floor(rnd() * 2);
  for (let b = 0; b < bands; b++) {
    const a = Math.floor(rnd() * side), w = 2 + Math.floor(rnd() * 25), tilt = (rnd() - .5) * 1.5, across = rnd() < .5;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const u = across ? x : y, v = across ? y : x;
      if (Math.abs(u - a - tilt * (v - side / 2)) < w / 2) g[y * side + x] = WATER;
    }
  }
  for (let p = 0; p < 6; p++) { const x = Math.floor(rnd() * side), y = Math.floor(rnd() * side); for (let i = 0; i < 9; i++) g[Math.min(side - 1, y + (i / 3 | 0)) * side + Math.min(side - 1, x + i % 3)] = WATER; }
  if (rnd() < .3) { const x0 = Math.floor(rnd() * side), y0 = Math.floor(rnd() * side), r = 3 + rnd() * 20; for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (Math.hypot(x - x0, y - y0) < r) g[y * side + x] = HIDDEN; }
  return g;
}

test('2,000 random pairs of pictures: "how" always gives one of three answers with sensible numbers', () => {
  const side = 61;
  for (let k = 0; k < 2000; k++) {
    const half = pick([1, 2, 3]), old = ground(side), now = ground(side);
    const pic = (d, g) => ({ date: d, ground: g, side, river: nearestRiver(g, side, half) });
    const h = howItCame([pic('2000-01-01', old), pic('2001-01-01', now)], { sure: true, after: '2000-01-01', before: '2001-01-01' }, half);
    assert.ok(['washed away', 'new bed', 'unclear'].includes(h.word));
    if (h.gap != null) assert.ok(h.gap >= 0);
    if (h.kept != null) assert.ok(h.kept >= 0 && h.kept <= 1);
    if (h.word === 'unclear') assert.ok(h.reason, 'an unclear answer says why');
    if (h.at) assert.ok(h.at[0] >= 0 && h.at[1] >= 0 && h.at[0] < side && h.at[1] < side);
    if (h.word === 'new bed') assert.equal(now[h.at[1] * side + h.at[0]], WATER, 'a new bed needs the old river still in its place');
    // The page draws "the river took this field" only when the water joins a river.
    if (h.joined === false) assert.equal(h.word, 'unclear');
  }
});

test('300 random whole readings: judge never throws, and a steady change is always sure', () => {
  const side = 61;
  for (let k = 0; k < 300; k++) {
    const half = 2, n = 5 + Math.floor(rnd() * 20), pics = [];
    for (let t = 0; t < n; t++) {
      const g = ground(side), f = fieldState(g, side, half);
      if (f.seen < .7) continue;
      pics.push({ date: date(1990 + t, 11), ground: g, side, water: f.water, river: nearestRiver(g, side, half), nudged: [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => fieldState(g, side, half, x, y).water) });
    }
    const r = judge(pics, half);
    for (const c of r.changes) { if (c.steady) assert.ok(c.sure); if (c.how) assert.equal(c.kind, 'lost'); }
  }
});

test('3,000 random dates: every rule reads without error, and Bangladesh follows the 30 years exactly', () => {
  const words = ['washed away', 'new bed', 'unclear'];
  for (let k = 0; k < 3000; k++) {
    const y = 1984 + Math.floor(rnd() * 40), lost = { after: date(y, 1), before: date(y + 1 + Math.floor(rnd() * 3), 1), how: { word: pick(words) } };
    const by = +lost.before.slice(0, 4), back = rnd() < .6 ? { after: date(by + Math.floor(rnd() * 35), 2), before: null } : null;
    if (back) back.before = date(+back.after.slice(0, 4) + 1 + Math.floor(rnd() * 2), 2);
    if (back && back.after <= lost.before) continue;
    for (const p of Object.values(PLACES)) for (const [kind, text] of p.read({ lost, back })) { assert.ok(typeof kind === 'string' && text.length > 10); }
    const bd = PLACES.bd.read({ lost, back }), kinds = bd.map(r => r[0]);
    if (lost.before <= '1994-07-13') assert.deepEqual(kinds, ['rule', 'no']);
    else if (back && lost.after >= '1994-07-13') {
      const s = span(lost, back); assert.ok(s.least <= s.most);
      assert.equal(kinds[2], s.most <= 30 ? 'yes' : s.least > 30 ? 'no' : 'unsure');
    }
  }
});
