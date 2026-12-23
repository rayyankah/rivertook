// Talks to the free Landsat archive on Microsoft's Planetary Computer. No account or key is needed.
import { readNpy } from './npy.js';

const SEARCH = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
const CROP = 'https://planetarycomputer.microsoft.com/api/data/v1/item/bbox';
const L7_BROKE = '2003-05-31'; // Landsat 7 pictures have stripes missing after this day
export const PIXEL = 30; // metres
export const SIDE = 121; // pixels in a crop, about 3.6 km

const wait = ms => new Promise(r => setTimeout(r, ms));

async function ask(url, options, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { ...options, signal: AbortSignal.timeout(45000) });
      if (r.ok) return r;
      if (r.status < 500 && r.status !== 429) throw Object.assign(new Error(`The archive answered ${r.status}`), { final: true });
      throw new Error(`The archive answered ${r.status}`);
    } catch (e) {
      if (e.final || i >= tries) throw e;
      await wait(800 * i);
    }
  }
}

export async function listPictures(lat, lon) {
  let body = {
    collections: ['landsat-c2-l2'], limit: 500,
    intersects: { type: 'Point', coordinates: [lon, lat] },
    query: { 'eo:cloud_cover': { lt: 50 } },
    fields: {
      include: ['id', 'properties.datetime', 'properties.eo:cloud_cover', 'properties.platform', 'properties.landsat:collection_category'],
      exclude: ['links', 'assets', 'geometry', 'bbox', 'stac_extensions']
    }
  };
  const out = [];
  for (let page = 0; body && page < 8; page++) {
    const r = await ask(SEARCH, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    for (const f of j.features) {
      const p = f.properties, date = p.datetime.slice(0, 10);
      out.push({
        id: f.id, date, cloud: p['eo:cloud_cover'], platform: p.platform,
        striped: p.platform === 'landsat-7' && date > L7_BROKE,
        tier: p['landsat:collection_category'] || 'T1'
      });
    }
    const next = j.links?.find(l => l.rel === 'next');
    body = next?.body ? (next.merge ? { ...body, ...next.body } : next.body) : null;
  }
  return out;
}

export function box(lat, lon, side = SIDE) {
  const half = side * PIXEL / 2;
  const dLat = half / 111320, dLon = half / (111320 * Math.cos(lat * Math.PI / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

// Returns the four layers of one crop: green, near infrared, short infrared and the quality flags.
export async function readCrop(id, lat, lon, side = SIDE) {
  const b = box(lat, lon, side).map(x => x.toFixed(6)).join(',');
  const assets = ['green', 'nir08', 'swir16', 'qa_pixel'].map(a => `assets=${a}`).join('&');
  const r = await ask(`${CROP}/${b}/${side}x${side}.npy?collection=landsat-c2-l2&item=${id}&${assets}`);
  const { shape, data } = readNpy(await r.arrayBuffer());
  const n = side * side;
  if (shape[0] < 4 || data.length < 4 * n) throw new Error('The archive sent an incomplete picture');
  const layer = k => data.subarray(k * n, (k + 1) * n);
  return { side, green: layer(0), nir: layer(1), swir: layer(2), flags: layer(3) };
}
