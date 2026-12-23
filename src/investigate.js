import { listPictures, readCrop, SIDE } from './archive.js';
import { pickSeason, candidates } from './season.js';
import { readGround, fieldState, nearestRiver } from './ground.js';
import { findChanges, CLEAR_LAND, CLEAR_WATER } from './history.js';
import { howItCame } from './how.js';

const ENOUGH = 0.7; // share of the field that must be visible
export const NUDGES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// half: how many pixels the field reaches from its centre. 1 is a 90 m square, 2 is 150 m, 3 is 210 m.
export async function investigate({ lat, lon, half = 2, onPicture = () => {}, onPlan = () => {}, workers = 8 }) {
  const all = await listPictures(lat, lon);
  const season = pickSeason(all, lat);
  if (!season || season.years < 8) return { ok: false, reason: 'There are not enough clear pictures of this place.', pictures: [] };
  const jobs = candidates(all, season.first), found = [];
  onPlan({ years: jobs.map(j => j.year), season });
  spread(jobs);
  let failed = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let job; (job = jobs.shift());) {
      for (const pic of job.list) {
        let crop;
        try { crop = await readCrop(pic.id, lat, lon); } catch { failed++; continue; }
        const ground = readGround(crop), f = fieldState(ground, SIDE, half);
        if (f.seen < ENOUGH) continue;
        const one = {
          ...pic, year: job.year, water: f.water, seen: f.seen, crop, ground,
          river: nearestRiver(ground, SIDE, half),
          nudged: NUDGES.map(([x, y]) => fieldState(ground, SIDE, half, x, y).water)
        };
        found.push(one);
        onPicture(one);
        break;
      }
    }
  }));
  const pictures = found.sort((a, b) => a.date < b.date ? -1 : 1);
  return { ok: true, season, failed, ...judge(pictures, half), pictures };
}

// Reads the years coarse to fine: first and last, then the middle, then the gaps. A first answer is there after a few
// pictures, and every new picture makes it narrower.
export function spread(list) {
  const n = list.length, order = [0, n - 1], seen = new Set(order);
  for (let step = n / 2; order.length < n; step /= 2) for (let x = step; x < n; x += step) { const i = Math.floor(x); if (!seen.has(i)) { seen.add(i); order.push(i); } }
  const out = order.filter((x, i) => x >= 0 && order.indexOf(x) === i).map(i => list[i]);
  list.splice(0, n, ...out);
  return list;
}

export function judge(pictures, half = 2) {
  const main = findChanges(pictures);
  // Move the field one pixel each way. A date that depends on the exact pixel is not a date we can give.
  const others = NUDGES.map((_, k) => findChanges(pictures.filter(p => p.nudged[k] != null).map(p => ({ date: p.date, water: p.nudged[k] }))));
  const year = d => +new Date(d) / 31557600000;
  // How often the field is plainly land, or plainly water, during the stretch of years that picture t belongs to. In a
  // city, dark roofs and shadows are often half like water, and a history made of half answers is not a history.
  const share = t => {
    const s = main.state[t]; let a = t, b = t, n = 0;
    while (a > 0 && main.state[a - 1] === s) a--;
    while (b < main.state.length - 1 && main.state[b + 1] === s) b++;
    for (let k = a; k <= b; k++) n += s ? pictures[k].water > CLEAR_WATER : pictures[k].water < CLEAR_LAND;
    return n / (b - a + 1);
  };
  const changes = main.changes.map(c => {
    const agree = others.filter(o => o.changes.some(x => x.kind === c.kind && x.sure && c.sure && Math.abs(year(x.before) - year(c.before)) < 1.6)).length;
    const plain = Math.min(share(c.index - 1), share(c.index)), steady = c.sure && agree >= 3 && plain >= 0.5;
    return { ...c, agree, plain, steady, how: c.kind === 'lost' && c.sure ? howItCame(pictures, c, half) : null };
  });
  const noisy = main.odd > Math.max(2, pictures.length * 0.1);
  return { state: main.state, changes, odd: main.odd, noisy };
}
