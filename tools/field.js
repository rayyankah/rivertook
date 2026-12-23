// node tools/field.js LAT LON [half]  prints the history of one field
import { investigate } from '../src/investigate.js';
import { MONTHS } from '../src/season.js';
const [lat, lon, half = 2] = process.argv.slice(2).map(Number);
const t = Date.now(), r = await investigate({ lat, lon, half });
if (!r.ok) { console.log(r.reason); process.exit(); }
console.log(`${lat}, ${lon}: season ${MONTHS[r.season.first]} to ${MONTHS[(r.season.first + 2) % 12]}, ${r.pictures.length} years, ${((Date.now() - t) / 1000).toFixed(0)} s, failed reads ${r.failed}, odd ${r.odd}${r.noisy ? ' NOISY' : ''}`);
console.log(r.pictures.map((p, i) => `${p.date.slice(0, 7)}${'.~#'[p.water < .25 ? 0 : p.water > .75 ? 2 : 1]}${p.river.at ? Math.round(p.river.distance * 30) : '-'}`).join(' '));
for (const c of r.changes) console.log(c.kind, c.sure ? `between ${c.after} and ${c.before}` : 'unsure', `nudges agreeing ${c.agree}/4`, c.how ? JSON.stringify(c.how) : '');
