// node tools/scan.js LAT LON [side]  looks for fields around a point that were lost or returned
import { listPictures, readCrop } from '../src/archive.js';
import { pickSeason, candidates } from '../src/season.js';
import { readGround, fieldState, nearestRiver } from '../src/ground.js';
import { judge } from '../src/investigate.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [lat, lon, big = 361] = process.argv.slice(2).map(Number), S = 121, half = 2;
const t0 = Date.now(), took = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
mkdirSync('.cache', { recursive: true });
const ground = async id => {
  const f = `.cache/${id}_${lat}_${lon}_${big}.bin`;
  if (existsSync(f)) return new Uint8Array(readFileSync(f));
  const g = readGround(await readCrop(id, lat, lon, big)); writeFileSync(f, g); return g;
};
const all = await listPictures(lat, lon), season = pickSeason(all, lat), jobs = candidates(all, season.first), pics = [];
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let j; (j = jobs.shift());) for (const p of j.list.slice(0, 2)) {
    try { const g = await ground(p.id); if (g.filter(v => v === 2).length / g.length > .2) continue; pics.push({ ...p, year: j.year, big: g }); break; } catch {}
  }
}));
pics.sort((a, b) => a.date < b.date ? -1 : 1);
const cut = (g, cx, cy) => { const o = new Uint8Array(S * S); for (let y = 0; y < S; y++) o.set(g.subarray((cy - 60 + y) * big + cx - 60, (cy - 60 + y) * big + cx + 61), y * S); return o; };
console.log('read', pics.length, 'pictures in', took());
const tally = {}, best = {};
for (let cy = 60; cy < big - 60; cy += 8) for (let cx = 60; cx < big - 60; cx += 8) {
  const quick = pics.map(p => p.big[cy * big + cx]); if (!quick.includes(1) || !quick.includes(0)) continue;
  const row = pics.map(p => ({ ...p, ground: cut(p.big, cx, cy) })).map(p => ({ ...p, f: fieldState(p.ground, S, half) })).filter(p => p.f.seen >= .7)
    .map(p => ({ date: p.date, ground: p.ground, side: S, water: p.f.water, get river() { return nearestRiver(p.ground, S, half); }, nudged: [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => fieldState(p.ground, S, half, x, y).water) }));
  const r = judge(row, half), good = r.changes.length && r.changes.length <= 2 && r.changes.every(c => c.steady) && !r.noisy;
  if (!good || r.changes[0].kind !== 'lost') continue;
  const c = r.changes[0], key = c.how.word + (r.changes[1] ? ' + returned' : ''); tally[key] = (tally[key] || 0) + 1;
  const score = -r.odd * 10 - row.filter(p => p.water > 0 && p.water < 1).length + (c.how.word === 'new bed' ? c.how.gap / 300 : 0);
  (best[key] ??= []).push({ score, at: `${(lat - (cy - (big - 1) / 2) * 30 / 111320).toFixed(4)},${(lon + (cx - (big - 1) / 2) * 30 / (111320 * Math.cos(lat * Math.PI / 180))).toFixed(4)}`, lost: `${c.after}..${c.before}`, back: r.changes[1] && `${r.changes[1].after}..${r.changes[1].before}`, gap: c.how.gap, kept: c.how.kept });
}
console.log(lat, lon, 'pictures', pics.length, tally);
for (const [k, v] of Object.entries(best)) for (const b of v.sort((a, b) => b.score - a.score).slice(0, 3)) console.log(' ', k, JSON.stringify(b));
console.log('done in', took());
