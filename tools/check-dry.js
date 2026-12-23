// node tools/check-dry.js [part of]  Reads places where no river moved, live. None of them should get a date.
// Four at once: for i in 0 1 2 3; do node tools/check-dry.js $i 4 & done; wait
import { investigate } from '../src/investigate.js';
const PLACES = [['Paris, a street', 48.8566, 2.3522], ['Paris, beside the Seine', 48.8530, 2.3499], ['New York, Manhattan', 40.7549, -73.9840], ['London', 51.5145, -0.0900], ['Tokyo', 35.6900, 139.6920], ['Dhaka', 23.7330, 90.4170], ['Hong Kong', 22.2819, 114.1580], ['Toronto', 43.6487, -79.3817], ['Vancouver, the port', 49.2870, -123.1115], ['Chicago', 41.8790, -87.6360], ['Mumbai', 18.9320, 72.8347], ['Amazon forest', -5.0, -62.0], ['Himalaya', 28.2, 84.4], ['Hawaii, lava', 19.40, -155.27], ['Mekong delta, rice', 10.55, 105.45], ['Lake Mead, a reservoir', 36.30, -114.40]];
const [part = 0, of = 1] = process.argv.slice(2).map(Number);
for (const [i, [name, lat, lon]] of PLACES.entries()) {
  if (i % of !== part) continue;
  let word;
  try {
    const r = await investigate({ lat, lon, half: 2 });
    word = !r.ok ? r.reason : r.noisy ? 'no date, too noisy' : !r.changes.length ? 'no change found' : r.changes.some(c => !c.steady) ? 'no date, not sure enough' : `DATE: ${r.changes.map(c => `${c.kind} ${c.after} to ${c.before}`).join(', ')}`;
  } catch (e) { word = `failed, ${e.message}`; }
  console.log(`${String(i + 1).padStart(2)} ${name} ${lat}, ${lon}: ${word}`);
}
