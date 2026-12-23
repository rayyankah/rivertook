// A small map: OpenStreetMap tiles, drag to move, wheel or buttons to zoom, tap to mark a field.
const T = 256;
const toX = (lon, z) => (lon + 180) / 360 * 2 ** z * T;
const toY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z * T; };
const toLon = (x, z) => x / (2 ** z * T) * 360 - 180;
const toLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (2 ** z * T)))) * 180 / Math.PI;

export function makeMap(el, { lat, lon, zoom, onMark }) {
  const tiles = el.querySelector('.tiles'), mark = el.querySelector('.mark');
  let z = zoom, x = toX(lon, z), y = toY(lat, z), at = null, size = 150;
  function draw() {
    const w = el.clientWidth, h = el.clientHeight, left = x - w / 2, top = y - h / 2, n = 2 ** z, want = new Map();
    for (let i = Math.floor(left / T); i * T < left + w; i++) for (let j = Math.max(0, Math.floor(top / T)); j * T < top + h && j < n; j++) want.set(`${z}/${((i % n) + n) % n}/${j}/${i}`, [i, j]);
    for (const img of [...tiles.children]) if (!want.has(img.dataset.k)) img.remove();
    const have = new Map([...tiles.children].map(i => [i.dataset.k, i]));
    for (const [k, [i, j]] of want) {
      let img = have.get(k);
      if (!img) { img = new Image(T, T); img.alt = ''; img.draggable = false; img.dataset.k = k; img.src = `https://tile.openstreetmap.org/${k.split('/').slice(0, 3).join('/')}.png`; tiles.append(img); }
      img.style.transform = `translate(${Math.round(i * T - left)}px,${Math.round(j * T - top)}px)`;
    }
    mark.hidden = !at;
    if (at) {
      const m = 156543.03 * Math.cos(at.lat * Math.PI / 180) / n, s = Math.max(12, size / m);
      mark.style.width = mark.style.height = s + 'px';
      mark.style.transform = `translate(${toX(at.lon, z) - left - s / 2}px,${toY(at.lat, z) - top - s / 2}px)`;
    }
  }
  function zoomBy(d, px = el.clientWidth / 2, py = el.clientHeight / 2) {
    const nz = Math.min(17, Math.max(2, z + d)); if (nz === z) return;
    const k = 2 ** (nz - z), ox = px - el.clientWidth / 2, oy = py - el.clientHeight / 2;
    x = (x + ox) * k - ox; y = (y + oy) * k - oy; z = nz; draw();
  }
  let down = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; down = { x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 5) return;
    down.moved = true; x -= dx; y -= dy; down.x = e.clientX; down.y = e.clientY; draw();
  });
  el.addEventListener('pointerup', e => {
    if (down && !down.moved) {
      const r = el.getBoundingClientRect();
      onMark({ lat: toLat(y + e.clientY - r.top - r.height / 2, z), lon: ((toLon(x + e.clientX - r.left - r.width / 2, z) + 540) % 360) - 180 });
    }
    down = null;
  });
  let last = 0;
  el.addEventListener('wheel', e => { e.preventDefault(); if (e.timeStamp - last < 120) return; last = e.timeStamp; const r = el.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  el.querySelector('.in').onclick = () => zoomBy(1);
  el.querySelector('.out').onclick = () => zoomBy(-1);
  new ResizeObserver(draw).observe(el);
  return { set(p, metres, move, zoom) { at = p; size = metres; if (zoom) z = zoom; if (move) { x = toX(p.lon, z); y = toY(p.lat, z); } draw(); } };
}
