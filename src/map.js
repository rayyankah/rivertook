// A small map: satellite tiles with place names on top, drag to move, wheel or buttons to zoom, tap to mark a field.
// Satellite: Sentinel-2 cloudless 2023 by EOX (CC BY-NC-SA 4.0). Names: OpenStreetMap data, drawn by EOX.
const T = 256, MAX = 16, LABELS_UP_TO = 14;
const satellite = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/${z}/${y}/${x}.jpg`;
// The map server can take seconds for one tile, so a few coarse tiles, three zoom levels up, lie underneath and fill the gaps.
const LAYERS = [
  { el: '.under', url: satellite, upTo: MAX, up: 3 },
  { el: '.tiles', url: satellite, upTo: MAX },
  { el: '.labels', url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/overlay_base_bright_3857/default/g/${z}/${y}/${x}.png`, upTo: LABELS_UP_TO }
];
const toX = (lon, z) => (lon + 180) / 360 * 2 ** z * T;
const toY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z * T; };
const toLon = (x, z) => x / (2 ** z * T) * 360 - 180;
const toLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (2 ** z * T)))) * 180 / Math.PI;

export function makeMap(el, { lat, lon, zoom, onMark }) {
  const mark = el.querySelector('.mark'), layers = LAYERS.map(l => ({ ...l, box: el.querySelector(l.el) }));
  let z = zoom, x = toX(lon, z), y = toY(lat, z), at = null, size = 150;
  function draw() {
    const w = el.clientWidth, h = el.clientHeight, left = x - w / 2, top = y - h / 2;
    for (const layer of layers) {
      const lz = Math.max(0, z - (layer.up || 0)), n = 2 ** lz, S = T * 2 ** (z - lz), want = new Map();
      if (z <= layer.upTo) for (let i = Math.floor(left / S); i * S < left + w; i++) for (let j = Math.max(0, Math.floor(top / S)); j * S < top + h && j < n; j++) want.set(`${lz}/${((i % n) + n) % n}/${j}/${i}`, [i, j]);
      for (const img of [...layer.box.children]) if (!want.has(img.dataset.k)) img.remove();
      const have = new Map([...layer.box.children].map(i => [i.dataset.k, i]));
      for (const [k, [i, j]] of want) {
        let img = have.get(k);
        if (!img) {
          const [tz, tx, ty] = k.split('/').map(Number);
          img = new Image(S, S); let tries = 0; img.alt = ''; img.draggable = false; img.dataset.k = k; 
          // Tiles that are only passed over while zooming are never asked for.
          setTimeout(() => { if (img.isConnected) img.src = layer.url(tz, tx, ty); }, layer.up ? 0 : 150);
          img.onload = () => { img.style.visibility = ''; };
          img.onerror = () => { img.style.visibility = 'hidden'; if (tries++ < 4) setTimeout(() => { if (img.isConnected) img.src = `${layer.url(tz, tx, ty)}?again=${tries}`; }, 1500 * tries); };
          layer.box.append(img);
        }
        img.style.transform = `translate(${Math.round(i * S - left)}px,${Math.round(j * S - top)}px)`;
      }
    }
    mark.hidden = !at;
    if (at) {
      const m = 156543.03 * Math.cos(at.lat * Math.PI / 180) / 2 ** z, s = Math.max(14, size / m);
      mark.style.width = mark.style.height = s + 'px';
      mark.style.transform = `translate(${toX(at.lon, z) - left - s / 2}px,${toY(at.lat, z) - top - s / 2}px)`;
    }
  }
  function zoomBy(d, px = el.clientWidth / 2, py = el.clientHeight / 2) {
    const nz = Math.min(MAX, Math.max(2, z + d)); if (nz === z) return;
    const k = 2 ** (nz - z), ox = px - el.clientWidth / 2, oy = py - el.clientHeight / 2;
    x = (x + ox) * k - ox; y = (y + oy) * k - oy; z = nz; draw();
  }
  let down = null, spread = 0;
  const fingers = new Map(), apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { down = null; spread = apart(); return; } down = { x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      const d = apart(), r = el.getBoundingClientRect(), [a, b] = [...fingers.values()];
      if (d > spread * 1.5 || d < spread / 1.5) { zoomBy(d > spread ? 1 : -1, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); spread = d; }
      return;
    }
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 6) return;
    down.moved = true; x -= dx; y -= dy; down.x = e.clientX; down.y = e.clientY; draw();
  });
  el.addEventListener('pointerup', e => {
    fingers.delete(e.pointerId);
    if (down && !down.moved) {
      const r = el.getBoundingClientRect();
      onMark({ lat: toLat(y + e.clientY - r.top - r.height / 2, z), lon: ((toLon(x + e.clientX - r.left - r.width / 2, z) + 540) % 360) - 180 });
    }
    down = null;
  });
  el.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); down = null; });
  let last = 0;
  el.addEventListener('wheel', e => { e.preventDefault(); if (e.timeStamp - last < 120) return; last = e.timeStamp; const r = el.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  el.querySelector('.in').onclick = () => zoomBy(1);
  el.querySelector('.out').onclick = () => zoomBy(-1);
  el.addEventListener('keydown', e => {
    if (e.target !== el) return;
    const move = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
    if (move) { x += move[0]; y += move[1]; draw(); }
    else if (e.key === '+' || e.key === '=') zoomBy(1);
    else if (e.key === '-') zoomBy(-1);
    else if (e.key === 'Enter') onMark({ lat: toLat(y, z), lon: ((toLon(x, z) + 540) % 360) - 180 });
    else return;
    e.preventDefault();
  });
  new ResizeObserver(draw).observe(el);
  return {
    set(p, metres, move, zoom) { at = p; size = metres; if (zoom) z = Math.min(MAX, zoom); if (move) { x = toX(p.lon, z); y = toY(p.lat, z); } draw(); },
    go(p, zoom) { z = Math.min(MAX, zoom); x = toX(p.lon, z); y = toY(p.lat, z); draw(); }
  };
}
