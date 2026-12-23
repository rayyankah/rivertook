// Finding a place by name, and the country of a marked spot. Both services are free and need no key.
// Search: Open-Meteo geocoding (towns and villages). Country: OpenStreetMap Nominatim, at most one request a second.
const RULES = { us: 'us', ca: 'ca', ph: 'ph', bd: 'bd', es: 'es', br: 'br', in: 'in' };
export const ruleFor = code => RULES[(code || '').toLowerCase()] || 'none';

export async function search(name) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=en&format=json`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`the place search answered ${r.status}`);
  const j = await r.json();
  return (j.results || []).map(p => ({
    name: [...new Set([p.name, p.admin1, p.country].filter(Boolean))].join(', '),
    lat: p.latitude, lon: p.longitude, code: (p.country_code || '').toLowerCase(), country: p.country
  }));
}

const known = new Map();
let last = 0;
export async function countryAt(lat, lon) {
  const k = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (known.has(k)) return known.get(k);
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&accept-language=en&lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(8000) });
    const j = r.ok ? await r.json() : null, out = j?.address ? { code: j.address.country_code, name: j.address.country } : null;
    known.set(k, out);
    return out;
  } catch { return null; }
}
