// node tools/river.js LAT LON  Reads a 12 km stretch of a river, one clear picture a year, for the moving river on
// the first screen. Saves examples/river.json: for every year, one bit per 30 m pixel, 1 where there is water.
import { writeFileSync } from 'node:fs';
import { listPictures, readCrop } from '../src/archive.js';
import { pickSeason, candidates } from '../src/season.js';
import { readGround, WATER, LAND, HIDDEN } from '../src/ground.js';
const [lat = -8.5216, lon = -74.2956] = process.argv.slice(2).map(Number), W = 401, H = 241, top = (W - H) / 2;
const list = await listPictures(lat, lon), season = pickSeason(list, lat), plan = candidates(list, season.first), got = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < plan.length) {
    const { year, list: some } = plan[next++]; let best = null;
    for (const p of some.filter(p => !p.striped).slice(0, 3)) {
      try {
        const g = readGround(await readCrop(p.id, lat, lon, W)).slice(top * W, (top + H) * W), hidden = g.reduce((a, v) => a + (v === HIDDEN), 0) / g.length;
        if (!best || hidden < best.hidden) best = { year, date: p.date, id: p.id, g, hidden };
        if (hidden < .02) break;
      } catch (e) { console.log(year, p.id, e.message); }
    }
    if (best) { console.log(year, best.date, `${(best.hidden * 100).toFixed(1)}% hidden`); if (best.hidden < .12) got.push(best); }
  }
}));
got.sort((a, b) => a.year - b.year);
// What a cloud hides is taken from the year before, or from the first later year that shows it.
got.forEach((p, t) => { for (let i = 0; i < p.g.length; i++) if (p.g[i] === HIDDEN) p.g[i] = t ? got[t - 1].g[i] : got.find(q => q.g[i] !== HIDDEN)?.g[i] ?? LAND; });
const pack = g => { const out = new Uint8Array(Math.ceil(g.length / 8)); g.forEach((v, i) => { if (v === WATER) out[i >> 3] |= 1 << (i & 7); }); return Buffer.from(out).toString('base64'); };
writeFileSync(new URL('../examples/river.json', import.meta.url), JSON.stringify({ name: 'Ucayali River, Peru', lat, lon, width: W, height: H, metres: 30, years: got.map(p => ({ date: p.date, id: p.id, bits: pack(p.g) })) }));
console.log(got.length, 'years saved');
