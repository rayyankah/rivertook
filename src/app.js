import { investigate } from './investigate.js';
import { findChanges } from './history.js';
import { SIDE } from './archive.js';
import { MONTHS } from './season.js';
import { PLACES, span } from './rules.js';
import { makeMap } from './map.js';
import { toRGBA } from './picture.js';
import { EXAMPLES } from './examples.js';
import { fromSaved } from './saved.js';
import { search, countryAt, ruleFor } from './places.js';
import { readSpot, placeOf, REACH } from './spot.js';
import { wholeBank } from './bank.js';
import { letter, asText, asTable, LANGUAGES } from './letter.js';
import { movingRiver } from './moving.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const go = document.querySelector('.go'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const MIDDLE = (SIDE - 1) / 2;

// What is on the page now. `base` is one reading of the archive: 3.6 km around the first field, one picture a year.
// `spot` is where the square is, in pixels from the middle of that reading.
let base = null, spot = { x: 0, y: 0 }, result = null, pictures = [], turns = new Map();
let now = 0, view = 'photo', bank = null, rules = 'none', timer = null, run = 0, asked = 0;

// ---------- The stops: home, field, film, answer, letter. Only one is on the screen, and Back works between them.
let here = '';
const visitor = Math.random(), state = stop => ({ stop, run, visitor });
function visit(stop, push = true) {
  const old = document.body.dataset.stop;
  const move = () => {
    document.body.dataset.stop = stop;
    for (const s of document.querySelectorAll('[data-on]')) s.classList.toggle('on', s.dataset.on.split(' ').includes(stop));
    for (const b of document.querySelectorAll('.top [data-stop]')) b.dataset.stop === stop ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
    if (old !== stop) scrollTo(0, 0);
    river?.run(stop === 'home' && !document.hidden); placeFarm();
  };
  if (old === stop) return move();
  if (push) history.pushState(state(stop), '', stop === 'home' ? location.pathname + location.search : here || location.href);
  if (stop !== 'film') stop_();
  const focus = () => document.querySelector(`[data-on~="${stop}"].on [tabindex="-1"], [data-on~="${stop}"].on[tabindex="-1"]`)?.focus({ preventScroll: true });
  move(); focus();
}
const openStops = () => { for (const [s, yes] of [['film', !!base || go.disabled], ['answer', !!base && !guess], ['letter', !!base && !guess && !$('take').hidden]]) document.querySelector(`nav [data-stop=${s}]`).disabled = !yes; };
for (const b of document.querySelectorAll('.top [data-stop]')) b.onclick = () => visit(b.dataset.stop);
// The moving river on the first screen, with one field that it takes on the way.
let river = null; const FARM = { x: 102, y: 166 };
function placeFarm() {
  if (!river || document.body.dataset.stop !== 'home') return;
  const r = $('river').getBoundingClientRect(), s = Math.max(r.width / river.width, r.height / river.height);
  $('farm').style.transform = `translate(${$('river').offsetLeft + FARM.x * s}px,${$('river').offsetTop + r.height / 2 + (FARM.y - river.height / 2) * s}px)`;
}
function farmNow(k) { const wet = river.share(k, FARM.x, FARM.y) > .5; $('farm').classList.toggle('wet', wet); $('farm').firstChild.textContent = wet ? 'This spot is under water' : 'This spot is land'; }
movingRiver($('river'), { calm: calm.matches, onYear: (y, k) => { $('river-year').firstChild.textContent = y.date.slice(0, 4); if (river) farmNow(k); } })
  .then(r => { river = r; $('river').classList.add('ready'); $('farm').hidden = false; farmNow(calm.matches ? r.years - 1 : 0); r.run(document.body.dataset.stop === 'home' && !document.hidden); placeFarm(); }, () => { $('river-year').hidden = true; });
new ResizeObserver(placeFarm).observe($('home'));
document.addEventListener('visibilitychange', () => river?.run(document.body.dataset.stop === 'home' && !document.hidden));
$('start').onclick = () => openExample(EXAMPLES[0], true);
$('mine').onclick = () => visit('field');
$('more').onclick = () => visit('answer');

// ---------- Marking a field on the map
const map = makeMap($('map'), { lat: EXAMPLES[0].lat, lon: EXAMPLES[0].lon, zoom: 12, onMark: p => { setField(p.lat, p.lon); mark(); lookUpCountry(p.lat, p.lon); } });
const metres = half => (half * 2 + 1) * 30;
const typed = () => ({ lat: +$('lat').value, lon: +$('lon').value });
const valid = ({ lat, lon }) => $('lat').value.trim() !== '' && $('lon').value.trim() !== '' && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) < 80 && Math.abs(lon) <= 180;
function setField(lat, lon) { $('lat').value = lat.toFixed(5); $('lon').value = lon.toFixed(5); tip(`Field marked at ${lat.toFixed(4)}, ${lon.toFixed(4)}. Press "Look back in time" when you are ready.`); markCard(null); }
function mark(move, zoom) { const p = typed(); if (valid(p)) map.set(p, metres(+$('half').value), move, zoom); }
function tip(text, bad) { $('tip').textContent = text; $('tip').classList.toggle('bad', !!bad); }
$('lat').onchange = $('lon').onchange = () => { const p = typed(); if (valid(p)) { mark(true); lookUpCountry(p.lat, p.lon); } };
$('half').onchange = () => mark();

for (const ex of EXAMPLES) {
  const b = el('button', '', 'card'); b.type = 'button'; b.dataset.key = ex.key;
  const img = el('img'); img.src = `examples/${ex.key}.jpg`; img.alt = ''; img.width = 363; img.height = 121;
  b.append(img, el('b', ex.name), el('span', ex.line));
  b.onclick = () => openExample(ex);
  $('cards').append(b);
}
function markCard(key) {
  for (const b of $('cards').children) b.classList.toggle('now', b.dataset.key === key);
  const card = document.querySelector('.card.now'); if (card) $('cards').scrollLeft = card.offsetLeft - $('cards').offsetLeft - 16;
}

$('search').onsubmit = async e => {
  e.preventDefault();
  const q = $('q').value.trim(), box = $('found');
  if (!q) return;
  box.hidden = false; box.replaceChildren(el('p', 'Searching…'));
  try {
    const list = await search(q);
    if (!list.length) return box.replaceChildren(el('p', 'No place with that name was found. Try a larger town nearby.'));
    box.replaceChildren(...list.map(p => {
      const b = el('button', p.name); b.type = 'button';
      b.onclick = () => { map.go(p, 13); showCountry({ code: p.code, name: p.country }); box.hidden = true; toMap('Now find the river on the map and tap the field.'); };
      return b;
    }));
  } catch (err) { box.replaceChildren(el('p', `The place search did not answer (${err.message}). You can drag the map instead.`)); }
};
// For someone who is standing on the bank with a phone.
$('here').onclick = () => {
  const box = $('found'), say = t => { box.hidden = false; box.replaceChildren(el('p', t)); };
  if (!navigator.geolocation) return say('This browser cannot tell where you are. Search for a place instead.');
  say('Asking your device where you are…');
  navigator.geolocation.getCurrentPosition(p => {
    box.hidden = true; setField(p.coords.latitude, p.coords.longitude); mark(true, 14); lookUpCountry(p.coords.latitude, p.coords.longitude);
    toMap('This is where you are. If the field is somewhere else, tap it on the map.');
  }, () => say('Your device did not share the place. Search for a town, or drag the map.'), { enableHighAccuracy: true, timeout: 15000 });
};
function toMap(text) { tip(text); $('map').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); }
// `lostCountry` is true when the country could not be found, so that the page can ask for it.
let country = null, lostCountry = false;
async function lookUpCountry(lat, lon) {
  country = null; $('country').hidden = true; const me = ++asked, c = await countryAt(lat, lon);
  if (me === asked && c) showCountry(c);
}
function showCountry(c) {
  country = c; const p = $('country'), key = ruleFor(c?.code);
  p.hidden = !c?.name;
  if (c?.name) p.textContent = key === 'none' ? `This is in ${c.name}. We have no rule on file there, so you will get the dates and how the river came.` : `This is in ${c.name}, and we have its rule on file.`;
}

// ---------- Drawing one picture
const small = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }), pen = small.getContext('2d');
const VIEWS = {
  photo: { key: [], text: 'Plants look green, sand pink and water dark blue.' },
  water: { key: [['land', 'land'], ['water', 'water'], ['cloud', 'cloud']], text: '' },
  bank: { key: [['gone', 'taken by the river'], ['home', 'taken, then given back']], text: '' }
};
function layer(p, i) {
  const img = pen.createImageData(SIDE, SIDE), d = img.data, put = (k, r, g, b, a) => { d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = a; };
  if (view === 'water') { const g = p.whole ?? p.ground; for (let k = 0; k < g.length; k++) g[k] === 1 ? put(k, 44, 127, 148, 255) : g[k] === 0 ? put(k, 138, 154, 75, 255) : put(k, 176, 186, 188, 255); }
  else {
    // The first look at a place takes a moment, and is then kept.
    bank ??= wholeBank(base.pictures.map(q => q.whole ?? q.ground), SIDE);
    const s = bank.steps[i]; for (let k = 0; k < s.length; k++) if (s[k] === 2) put(k, 255, 122, 41, bank.taken[k] === i ? 255 : 205); else if (s[k] === 3) put(k, 255, 226, 168, 140);
  }
  pen.putImageData(img, 0, 0); return small;
}
function paint(canvas, p, { how, square = true, over = null } = {}) {
  const c = canvas.getContext('2d'), w = canvas.width, s = w / SIDE, half = base?.half ?? +$('half').value, x0 = MIDDLE + spot.x, y0 = MIDDLE + spot.y;
  c.imageSmoothingEnabled = true;
  if (p.image) c.drawImage(p.image, 0, 0, w, w);
  else { pen.putImageData(new ImageData(toRGBA(p.crop), SIDE, SIDE), 0, 0); c.drawImage(small, 0, 0, w, w); }
  // The colours are not what the eye would see, so they are toned down a little.
  c.save(); c.globalCompositeOperation = 'saturation'; c.globalAlpha = view === 'bank' && over != null ? .8 : .3; c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); c.restore();
  if (over != null) { c.imageSmoothingEnabled = false; c.drawImage(layer(p, over), 0, 0, w, w); }
  const lw = Math.max(1, s * .55);
  if (square) for (const [colour, width] of [['#10292f', lw * 2.4], ['#ffd23f', lw]]) { c.strokeStyle = colour; c.lineWidth = width; c.strokeRect((x0 - half) * s - lw / 2, (y0 - half) * s - lw / 2, (2 * half + 1) * s + lw, (2 * half + 1) * s + lw); }
  if (how?.at) {
    const x = how.at[0] + spot.x, y = how.at[1] + spot.y, dx = x0 - x, dy = y0 - y, k = Math.max(Math.abs(dx), Math.abs(dy)), t = k ? Math.max(0, 1 - (half + 1) / k) : 0;
    c.lineWidth = lw; c.strokeStyle = '#ff4d3d'; c.setLineDash([lw * 2.5, lw * 2]); c.beginPath(); c.moveTo((x + .5) * s, (y + .5) * s); c.lineTo((x + .5 + dx * t) * s, (y + .5 + dy * t) * s); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ff4d3d'; c.beginPath(); c.arc((x + .5) * s, (y + .5) * s, Math.max(2.5, s * 1.6), 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s * .4); c.stroke();
  }
}
const look = p => p.hidden || p.water == null ? 'cloud' : p.water < .25 ? 'land' : p.water > .75 ? 'water' : 'mixed';
const WORDS = { land: 'The field is land', water: 'The field is under water', mixed: 'The field is partly water', cloud: 'Cloud hides the field' };
const ICON = { ok: 'M4 10.5l4 4 8-9', bad: 'M5 5l10 10M15 5L5 15' };
function icon(name) { const b = el('b'); b.innerHTML = `<svg viewBox="0 0 20 20" role="img" aria-label="${name === 'ok' ? 'Yes' : 'No'}"><path d="${ICON[name]}"/></svg>`; return b; }
const nice = d => { const [y, m, n] = d.split('-').map(Number); return `${n}\u00a0${MONTHS[m - 1]} ${y}`; };
const about = ha => ha < 10 ? ha.toFixed(0) : String(Math.round(ha / 10) * 10);

// ---------- The film
// From one year to the next the pictures melt into each other, so that the eye can follow the river.
const next_ = Object.assign(document.createElement('canvas'), { width: 968, height: 968 }), last_ = Object.assign(document.createElement('canvas'), { width: 968, height: 968 });
let melt = 0;
function melting(soft) {
  cancelAnimationFrame(melt); const c = $('screen').getContext('2d');
  if (!soft || calm.matches) { c.drawImage(next_, 0, 0); return; }
  last_.getContext('2d').drawImage($('screen'), 0, 0); const from = performance.now();
  const step = t => { const a = Math.min(1, Math.max(0, (t - from) / 260)); c.globalAlpha = 1; c.drawImage(last_, 0, 0); c.globalAlpha = a; c.drawImage(next_, 0, 0); c.globalAlpha = 1; if (a < 1) melt = requestAnimationFrame(step); };
  melt = requestAnimationFrame(step);
}
function show(i, soft) {
  const p = pictures[i]; if (!p) return;
  now = i; $('hint').hidden = true;
  paint(next_, p, { square: !base, over: base && view !== 'photo' ? i : null }); melting(soft);
  $('year').textContent = p.date.slice(0, 4);
  $('saw').textContent = base && view === 'bank' ? `${about(bank.under(i))} hectares taken, ${about(bank.back(i))} given back` : `${turns.get(i)?.caption || WORDS[look(p)]}, ${nice(p.date)}`;
  $('saw').classList.toggle('turn', view !== 'bank' && turns.has(i));
  $('screen').ariaLabel = `Satellite picture of the field. ${$('saw').textContent}.`;
  $('scrub').value = i; $('scrub').ariaValueText = `${p.date.slice(0, 4)}. ${$('saw').textContent}`;
  [...$('strip').children].forEach((b, k) => { b.classList.toggle('now', k === i); b.classList.toggle('covered', !!guess && k > (guess.playing ? i : 0)); });
  if (guess?.playing && turns.get(i)?.word !== 'back' && turns.has(i)) told();
}
function strip() {
  $('strip').replaceChildren(...pictures.map(p => el('i', '', look(p))));
  $('scrub').max = Math.max(0, pictures.length - 1); $('scrub').disabled = !pictures.length;
}
function key() {
  const box = $('key'); box.hidden = !!guess; const v = VIEWS[base ? view : 'photo']; box.replaceChildren();
  const list = v.key.length ? v.key : [['land', 'land'], ['water', 'water'], ['mixed', 'partly water']];
  for (const [c, t] of list) { const s = el('span'); s.append(el('i', '', c), t); box.append(s); }
}
function stop() { clearTimeout(timer); timer = null; }
const stop_ = () => { stop(); if (guess?.playing) reveal(); };
function play() {
  stop(); let i = 0;
  const next = () => {
    show(i, i > 0); if (i >= pictures.length - 1) { if (guess?.playing) reveal(); return; }
    const rest = view !== 'bank' && turns.has(i); i++; timer = setTimeout(next, rest ? 1500 : 300);
  };
  next();
}
$('play').onclick = play;

// ---------- The guess: the visitor says when the river came, and then the pictures do.
let guess = null, rounds = 0;
const yearOf = i => +pictures[i].date.slice(0, 4);
function startGuess() {
  const { lost } = parts(); if (!lost) { guess = null; return false; }
  guess = { at: null, playing: false }; $('spot').disabled = true; $('nudge').hidden = true;
  $('verdict').textContent = 'When will the river take the ground inside the yellow square?';
  $('aside').textContent = `This is ${yearOf(0)}. Pick a year on the line below.`;
  $('check').hidden = $('skip').hidden = false; $('check').disabled = true; $('check').textContent = 'Pick a year first';
  $('more').hidden = $('play').hidden = $('next').hidden = document.querySelector('.views').hidden = true;
  stop(); show(0); key(); ticks(); openStops(); return true;
}
function pick(i) {
  guess.at = i; $('check').disabled = false; $('check').textContent = `Check ${yearOf(i)}`; $('scrub').value = i; $('scrub').ariaValueText = `Your guess: ${yearOf(i)}`;
  [...$('strip').children].forEach((b, k) => b.classList.toggle('guess', k === i)); ticks();
}
$('check').onclick = () => {
  guess.playing = true; $('check').hidden = true; $('skip').textContent = 'Skip the film'; $('verdict').textContent = `You said ${yearOf(guess.at)}.`; $('aside').textContent = 'Watch the river.';
  if (calm.matches) reveal(); else play();
};
$('skip').onclick = () => { stop(); reveal(); };
// What the pictures say about the guess.
function told() {
  if (guess.told || guess.at == null) return; guess.told = true;
  const { lost } = parts(), a = +lost.after.slice(0, 4), b = +lost.before.slice(0, 4), g = yearOf(guess.at), off = g < a ? a - g : g > b ? g - b : 0, when = a === b ? `in ${a}` : `between ${a} and ${b}`;
  $('verdict').textContent = off ? `You said ${g}. The river came ${when}, ${off} year${off > 1 ? 's' : ''} ${g < a ? 'later' : 'earlier'}.` : `You said ${g}, and you are right. The river came ${when}.`;
  $('aside').textContent = 'In one court case, the two sides were 40 years apart on the date that land came back.';
}
function reveal() {
  const at = guess.at; if (at != null) told(); else { $('verdict').textContent = short(); $('aside').textContent = ''; }
  guess = null; rounds++; $('skip').textContent = 'Just show me';
  $('check').hidden = $('skip').hidden = true; $('more').hidden = $('play').hidden = $('next').hidden = document.querySelector('.views').hidden = false; $('spot').disabled = false; $('nudge').hidden = false;
  const k = EXAMPLES.findIndex(x => x.key === base.key); $('next').textContent = rounds < EXAMPLES.length ? 'Guess the next field' : 'Now try your own field';
  $('next').onclick = () => rounds < EXAMPLES.length ? openExample(EXAMPLES[(k + 1) % EXAMPLES.length], true) : visit('field');
  strip(); key(); ticks(); openStops(); show([...turns.keys()][0] ?? now);
  if (at != null) $('strip').children[at]?.classList.add('guess');
}
for (const b of document.querySelectorAll('.views button')) b.onclick = () => {
  view = b.dataset.view; for (const o of document.querySelectorAll('.views button')) o.ariaPressed = String(o === b);
  $('stage').dataset.view = view; key(); if (view === 'bank' && !calm.matches) play(); else show(now);
};
// Drag along the years with a finger or the mouse, or use the arrow keys.
const yearUnder = e => { const r = $('strip').getBoundingClientRect(); return Math.min(pictures.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * pictures.length))); };
$('years').onpointerdown = e => { if (!pictures.length || $('scrub').disabled) return; $('years').setPointerCapture(e.pointerId); if (guess && !guess.playing) return pick(yearUnder(e)); stop_(); show(yearUnder(e)); };
$('years').onpointermove = e => { if (!$('years').hasPointerCapture(e.pointerId)) return; if (guess) { if (!guess.playing) pick(yearUnder(e)); } else show(yearUnder(e)); };
$('scrub').oninput = () => { if (guess && !guess.playing) return pick(+$('scrub').value); stop_(); show(+$('scrub').value); };
// The years under the strip: the two changes first, then the first and last year where there is room.
function ticks() {
  const box = $('ticks'), n = pictures.length; box.replaceChildren(); if (!n || !box.clientWidth) return;
  const width = box.clientWidth, taken = [];
  const put = (i, text, cls, keep) => {
    const t = el('span', text, cls); box.append(t);
    const w = t.offsetWidth, middle = (i + .5) / n * width; let left = Math.min(width - w, Math.max(0, middle - w / 2));
    for (const [a, b] of taken) if (left < b + 10 && left + w > a - 10) { if (!keep || b + 10 + w > width) { if (!keep) return t.remove(); left = a - 10 - w; } else left = b + 10; }
    t.style.left = `${left}px`; taken.push([left, left + w]);
  };
  if (guess) { if (guess.at != null) put(guess.at, `You say ${yearOf(guess.at)}`, 'turn', true); }
  else for (const [i, t] of turns) put(i, `${pictures[i].date.slice(0, 4)} ${t.word}`, 'turn', true);
  put(0, pictures[0].date.slice(0, 4)); put(n - 1, pictures[n - 1].date.slice(0, 4));
}
function bar(share) { const b = document.querySelector('.bar'); b.hidden = share == null; if (share != null) b.firstChild.style.transform = `scaleX(${Math.min(1, share)})`; }

// ---------- The square on the picture. Every place in the picture has its own forty years, so moving it is instant.
const scale = () => { const r = $('stage').getBoundingClientRect(); return { r, s: Math.max(r.width, r.height) / SIDE }; };
function placeSpot() {
  if (!base) return;
  const { r, s } = scale(), size = (base.half * 2 + 1) * s, b = $('spot');
  b.style.width = b.style.height = `${size}px`;
  b.style.transform = `translate(${r.width / 2 + spot.x * s - size / 2}px,${r.height / 2 + spot.y * s - size / 2}px)`;
}
function moveTo(x, y, done) {
  if (!base || guess) return;
  const { r, s } = scale(), reach = v => Math.min(REACH, Math.floor(v / 2 / s) - base.half - 1), rx = reach(r.width), ry = reach(r.height);
  x = Math.max(-rx, Math.min(rx, Math.round(x))); y = Math.max(-ry, Math.min(ry, Math.round(y)));
  const moved = x !== spot.x || y !== spot.y;
  if (moved) { stop(); spot = { x, y }; $('nudge').hidden = true; placeSpot(); update(); show(now); }
  if (done) settle();
}
let grab = null;
$('spot').onpointerdown = e => { if (guess) return; grab = { x: e.clientX, y: e.clientY, from: { ...spot } }; $('spot').setPointerCapture(e.pointerId); };
$('spot').onpointermove = e => { if (!grab) return; const { s } = scale(); moveTo(grab.from.x + (e.clientX - grab.x) / s, grab.from.y + (e.clientY - grab.y) / s); };
$('spot').onpointerup = $('spot').onpointercancel = () => { if (grab) { const far = grab.from.x !== spot.x || grab.from.y !== spot.y; grab = null; if (far) { settle(); toTurn(); } } };
$('screen').onclick = e => { const { r, s } = scale(); moveTo((e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s, true); toTurn(); };
// When the square is let go, the film jumps to the year the river took that place.
function toTurn() { if (view === 'photo' && turns.size) show([...turns.keys()][0]); }
let wait = null;
$('spot').onkeydown = e => {
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return;
  e.preventDefault(); moveTo(spot.x + m[0], spot.y + m[1]); clearTimeout(wait); wait = setTimeout(settle, 400);
};
new ResizeObserver(() => { placeSpot(); ticks(); }).observe($('stage'));
const spotPlace = () => { const p = placeOf(base, spot.x, spot.y); return { lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) }; };
// After the square has come to rest: the full answer, the map, the letter and the link follow it.
function settle() {
  const p = spotPlace(); if (spot.x || spot.y) markCard(null); else markCard(base.key);
  $('place').textContent = spot.x || spot.y || !base.name ? `Field at ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}` : base.name;
  $('lat').value = p.lat; $('lon').value = p.lon; map.set(p, metres(base.half));
  tip(spot.x || spot.y ? 'The square on the picture moved, so the map follows it.' : `${base.name || 'Your field'}: the yellow square is the field.`);
  answer(); write(); link(); openStops();
}
const link = () => { here = `#${spotPlace().lat},${spotPlace().lon},${metres(base.half)},${rules}`; if (document.body.dataset.stop !== 'home') history.replaceState(state(document.body.dataset.stop), '', here); };

// ---------- The answer, worked out again for every place of the square
function update() {
  const r = readSpot(base.pictures, base.half, spot.x, spot.y); result = { ...base.r, ...r, ok: true }; pictures = r.pictures; turns = new Map();
  if (!r.noisy && r.changes.length && r.changes.every(c => c.steady)) {
    const i = Math.max(0, r.changes.findLastIndex(c => c.kind === 'lost'));
    for (const c of r.changes.slice(i, i + 2)) {
      const lost = c.kind === 'lost';
      turns.set(pictures.findIndex(p => p.date === c.before), { word: !lost ? 'back' : c.how?.joined === false ? 'under water' : 'taken', caption: lost ? 'First clear picture under water' : r.changes[0].kind === 'lost' || i ? 'First clear picture as land again' : 'First clear picture as land' });
    }
  }
  strip(); ticks(); $('verdict').textContent = short();
}
const by = c => c.before.slice(0, 4);
function parts() { const c = result.changes, i = c.findLastIndex(x => x.kind === 'lost'); return { lost: c[i], back: i < 0 ? undefined : c[i + 1] }; }
const NOT = { noisy: 'This spot switches between land and water too often, so there is no date for it.', unsteady: 'Something changed at this spot, but the pictures cannot fix the date.' };
function short() {
  const c = result.changes, last = pictures.findLast(p => !p.hidden);
  if (!last) return 'Cloud hides this spot.';
  if (result.noisy) return NOT.noisy;
  if (!c.length) return last.water > .5 ? 'This spot is under water in every year we can see.' : 'The river has not taken this spot in any year we can see.';
  if (c.some(x => !x.steady)) return NOT.unsteady;
  const { lost, back } = parts();
  if (!lost) return `This spot came out of the river by ${by(c[0])}.`;
  const river = lost.how?.joined !== false;
  return `${river ? 'The river took this field' : 'This field went under water'} by ${by(lost)}${back ? ` and ${river ? 'gave it back' : 'it came back'} by ${by(back)}.` : '. It is still under water.'}`;
}
const years = s => { const a = Math.round(s.least), b = Math.round(s.most); return a < 1 ? `less than about ${b} year${b > 1 ? 's' : ''}` : a === b ? `about ${a} year${a > 1 ? 's' : ''}` : `about ${a} to ${b} years`; };

function figure(p, title, how) {
  const f = el('figure'), c = el('canvas'); c.width = c.height = SIDE * 3; c.role = 'img'; c.ariaLabel = `${title}, ${nice(p.date)}`; paint(c, p, { how });
  const cap = el('figcaption'); cap.append(el('b', nice(p.date)), title, el('small', p.striped ? `${p.id}. Grey stripes: Landsat 7 has missed these lines since 2003.` : p.id)); f.append(c, cap); return f;
}
function howText(h) {
  if (h.word === 'new bed') return `It cut a new bed. The old river was still in its place ${h.gap} m away, and ${Math.round(h.kept * 100)}% of the land between it and the field was still standing.`;
  if (h.word === 'washed away') return !h.gap ? 'It washed the bank away. The river was already at the edge of the field.'
    : h.kept == null ? `It washed the bank away. In the last picture before the loss, the river was ${h.gap} m from the field.`
      : `It washed the bank away. In the last picture before the loss, the river was ${h.gap} m from the field, and ${Math.round((1 - h.kept) * 100)}% of the land in between was gone in the next one.`;
  return `The pictures cannot tell. ${h.reason || ''}`;
}
function checks(r, n) {
  const ul = el('ul', '', 'checks'), changes = r.changes || [];
  const add = (ok, text) => { const li = el('li', '', ok ? 'ok' : 'bad'); li.append(icon(ok ? 'ok' : 'bad'), text); ul.append(li); };
  add(true, `Every picture is from ${MONTHS[r.season.first]} to ${MONTHS[(r.season.first + 2) % 12]}, so a flood at another time of year is not taken for lost land.`);
  add(!r.odd, r.odd ? `${r.odd} of the ${n} pictures ${r.odd === 1 ? 'does' : 'do'} not fit this history.` : `All ${n} pictures fit this history.`);
  if (changes.length) {
    const agree = Math.min(...changes.map(c => c.agree)), sure = changes.every(c => c.sure);
    add(sure, sure ? 'Each change is seen clearly in at least two pictures.' : 'A change rests on a single picture.');
    const plain = Math.min(...changes.map(c => c.plain));
    if (plain < .5) add(false, 'For many years the square is half land and half water, as on dark city roofs or on the edge of a river.');
    add(agree >= 3, `Moving the square 30 m each way gives the same dates ${agree} of 4 times.`);
    const lost = changes.findLast(c => c.kind === 'lost');
    if (lost?.how) add(lost.how.joined !== false, lost.how.joined === false ? 'The water on the field does not join a river in the picture.' : 'The water that covered the field joins the river.');
  }
  return ul;
}


function answer() {
  const r = result, box = el('div', '', 'sheet'), changes = r.changes || [], place = PLACES[rules], at = spotPlace(), seen = pictures.filter(p => !p.hidden);
  const today = new Date(), head = el('div', '', 'printhead');
  head.append(el('b', 'Rivertook: what the satellites saw at one place'), el('span', `Place ${at.lat}, ${at.lon}, a square of ${metres(base.half)} m. Printed on ${nice(`${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`)}${base.saved ? ` from pictures saved on ${nice(base.saved)}` : ''}. Anyone can repeat this reading at the same place.`));
  box.append(head);
  const cols = el('div', '', 'cols'), cannot = why => box.append(el('h2', 'We cannot give dates for this spot.'), el('p', why, 'lede'));
  const unknown = lostCountry && rules === 'none';
  const { lost, back } = parts(), steady = changes.length && !r.noisy && changes.every(c => c.steady);
  if (!seen.length) cannot('Cloud hides it in every picture.');
  else if (r.noisy) cannot('It switches between land and water too often in the pictures. It may lie on the edge of the river, or be flooded farmland. Try a spot further from the bank.');
  else if (!changes.length) box.append(el('h2', short()), el('p', `We read ${seen.length} pictures from ${seen[0].date.slice(0, 4)} to ${seen.at(-1).date.slice(0, 4)}. Go back to the film and drag the square towards the river to find land that it did take.`, 'lede'));
  else if (!steady) cannot('Something did change at this spot, but the date depends on the exact place of the square, or the pictures are not plain enough. We will not guess.');
  else if (!lost) box.append(el('h2', `This spot came out of the river between ${nice(changes[0].after)} and ${nice(changes[0].before)}.`), el('p', 'The pictures do not go back far enough to show when it was lost.', 'lede'));
  else {
    const h = lost.how, river = h.joined !== false;
    box.append(el('h2', river ? `The river took this field between ${nice(lost.after)} and ${nice(lost.before)}.` : `This field went under water between ${nice(lost.after)} and ${nice(lost.before)}.`));
    if (!river) box.append(el('p', 'The water on the field does not join a river in the picture. It may be a pond or flooded fields, so we do not say that a river took it.'));
    box.append(el('p', back ? `It came back as land between ${nice(back.after)} and ${nice(back.before)}. The field was gone for ${years(span(lost, back))}.` : `It is still under water in the latest picture, from ${nice(seen.at(-1).date)}.`, 'lede'));
    if (changes.length > 2) box.append(el('p', `The pictures show ${changes.length} changes in all. This is the latest loss.`));
    const shots = el('div', '', 'shots'), on = d => pictures.find(x => x.date === d);
    shots.append(figure(on(lost.after), 'Last clear picture as land', h), figure(on(lost.before), 'First clear picture under water', h));
    if (back) shots.append(figure(on(back.after), 'Last clear picture under water'), figure(on(back.before), 'First clear picture as land again'));
    box.append(shots);
    // With only two pictures, the explanation stands beside them.
    const how = el('section'), law = el('section', '', 'rule'); (back ? cols : shots).append(how); cols.append(law);
    how.append(el('h3', 'How the river came'), el('p', howText(h)));
    if (h.at) how.append(el('p', `On ${back ? 'the first two' : 'both'} pictures, the red dot marks the nearest part of that water before the loss${h.gap > 200 ? ', and the dashed line runs to the field' : ''}.`, 'small'));
    // The rule can be changed here, to see what the same river would mean somewhere else.
    const title = el('h3'), pick = el('select'); pick.ariaLabel = 'Country'; pick.id = 'rules';
    for (const [k, p] of Object.entries(PLACES)) pick.add(new Option(p.name, k, false, k === rules));
    pick.onchange = () => { rules = pick.value; lostCountry = false; answer(); link(); $('rules').focus(); };
    title.append('What the law asks in ', pick, el('span', place.name, 'only-print')); law.append(title); const ul = el('ul', '', 'law'); law.append(ul);
    for (const [k, t] of unknown ? [['note', 'We could not find out which country this is in. Choose it above to see its rule. The dates stand on their own.']] : place.read({ lost, back })) { const li = el('li', '', k); li.append(el('b', { rule: 'Rule', here: 'Here', yes: 'Fits', no: 'Against', unsure: 'Unclear', note: 'Note' }[k]), t); ul.append(li); }
    if (place.sources.length) { const p = el('p', 'Sources: ', 'small'); place.sources.forEach(([n, u], k) => { const a = el('a', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; p.append(k ? '; ' : '', a); }); law.append(p); }
  }
  const sure = el('section');
  if (seen.length) sure.append(el('h3', 'How sure is this?'), checks(r, seen.length), el('p', `Place ${at.lat}, ${at.lon}, a square of ${metres(base.half)} m. ${seen.length} Landsat pictures from ${seen[0].date.slice(0, 4)} to ${seen.at(-1).date.slice(0, 4)}, one a year where the sky was clear.`, 'small'));
  if (base.saved) {
    const p = el('p', `These pictures were saved from the archive on ${nice(base.saved)}, so this example opens at once.`, 'saved'), b = el('button', 'Read them again live');
    b.type = 'button'; b.onclick = () => $('form').requestSubmit(); sure.append(p, b);
  }
  if (sure.children.length) cols.append(sure);
  if (cols.children.length) box.append(cols);
  const foot = el('div', '', 'foot'), b = el('button', 'Print this page'), w = el('button', 'Write the letter', 'strong'), both = el('div', '', 'buttons'); b.type = w.type = 'button'; b.onclick = () => print(); w.onclick = () => visit('letter');
  if (steady && lost) both.append(w); both.append(b);
  foot.append(el('p', 'This is not proof of who owns the land. It shows what the satellites saw at the place you marked.', 'warn'), both); box.append(foot);
  $('answer').replaceChildren(box);
  $('take').hidden = !(steady && lost);
}

// ---------- The letter
for (const [k, n] of Object.entries(LANGUAGES)) $('lang').add(new Option(n, k));
const say = t => { $('done').textContent = t; };
function theLetter() {
  const { lost, back } = parts(), d = new Date(), pad = n => String(n).padStart(2, '0'), ids = [lost.after, lost.before, ...(back ? [back.after, back.before] : [])].map(x => pictures.find(p => p.date === x).id);
  return letter({ lang: $('lang').value, name: $('who').value.trim(), plot: $('plot').value.trim(), office: $('office').value.trim(), ...spotPlace(), metres: metres(base.half), lost, back, latest: pictures.findLast(p => !p.hidden).date, today: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, ids });
}
function write() {
  say(''); $('translated').hidden = $('lang').value === 'en';
  if ($('take').hidden) return;
  const l = theLetter(), dl = el('dl'), ul = el('ul'); $('paper').lang = $('lang').value;
  for (const [a, b] of l.head) dl.append(el('dt', a), el('dd', b));
  ul.append(...l.facts.map(f => el('li', f)));
  $('paper').replaceChildren(el('h3', l.title), dl, el('p', l.ask), ul, el('p', l.close), el('p', l.please), el('p', l.sign, 'sign'), el('p', l.pictures, 'names'));
}
for (const id of ['lang', 'who', 'plot', 'office']) $(id).oninput = write;
$('letter-form').onsubmit = e => e.preventDefault();
const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); } catch { say('This browser did not allow copying. Select the text and copy it by hand.'); } };
$('copy-letter').onclick = () => copy(asText(theLetter()), 'The letter is copied.');
$('copy-link').onclick = () => copy(location.href, 'The link is copied. It opens this field with the same answer.');
$('save-table').onclick = () => {
  const used = pictures.filter(p => !p.hidden), state = new Map(used.map((p, i) => [p.date, result.state[i]])), a = el('a'), p = spotPlace();
  a.href = URL.createObjectURL(new Blob([asTable(pictures, state)], { type: 'text/csv' })); a.download = `river-${p.lat}-${p.lon}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('The readings are saved as a file.');
};
$('print-letter').onclick = () => { document.body.classList.add('with-letter'); print(); };
addEventListener('afterprint', () => document.body.classList.remove('with-letter'));

// ---------- Opening a field: a saved example, or a live reading
function begin(text, live) {
  stop(); guess = null; base = null; bank = null; cancelAnimationFrame(melt); $('place').textContent = $('aside').textContent = ''; $('check').hidden = $('skip').hidden = $('next').hidden = true; $('spot').disabled = false; result = null; pictures = []; turns = new Map(); spot = { x: 0, y: 0 };
  for (const id of ['ticks', 'answer', 'strip']) $(id).replaceChildren();
  $('verdict').textContent = $('year').textContent = $('saw').textContent = ''; $('more').hidden = $('play').hidden = $('spot').hidden = $('take').hidden = document.querySelector('.views').hidden = true; $('scrub').disabled = true;
  const c = $('screen'); c.getContext('2d').clearRect(0, 0, c.width, c.height); key();
  $('hint').hidden = false; $('hint').textContent = text; go.disabled = live; go.textContent = live ? 'Reading the archive…' : 'Look back in time'; bar(live ? 0 : null); openStops();
}
function finish(r, about) {
  bar(null);
  if (!r.ok || !r.pictures.length) { fail(r.reason || 'No clear pictures of this place were found.'); return; }
  base = { ...about, r, pictures: r.pictures }; $('verdict').textContent = '';
  update(); placeSpot(); key(); $('spot').hidden = $('play').hidden = $('more').hidden = document.querySelector('.views').hidden = false; settle();
  if (about.guess && startGuess()) return;
  if (calm.matches) show([...turns.keys()][0] ?? pictures.length - 1); else play();
}
function fail(text) { bar(null); openStops(); $('verdict').textContent = ''; $('hint').hidden = false; $('hint').textContent = text; }
async function openExample(ex, guessing) {
  const me = ++run; asked++;
  $('lat').value = ex.lat; $('lon').value = ex.lon; $('half').value = '2'; rules = ex.place; country = null; lostCountry = false; $('country').hidden = true;
  mark(true, 13); markCard(ex.key);
  begin('Opening the saved pictures…', false); $('place').textContent = ex.name; visit('film');
  try {
    const answer = await fetch(`examples/${ex.key}.json`); if (!answer.ok) throw new Error(`the page answered ${answer.status}`);
    const saved = await answer.json(), r = await fromSaved(saved, 2, async src => { const i = new Image(); i.src = src; await i.decode(); return i; });
    if (me === run) finish(r, { lat: ex.lat, lon: ex.lon, half: 2, saved: saved.saved, key: ex.key, name: ex.name, guess: guessing });
  } catch (err) { if (me === run) fail(`The saved example could not be opened (${err.message}). Please reload the page.`); }
}

// While the archive is read, the years come coarse to fine, and the first answer gets narrower with every picture.
function soFar(found, total) {
  const read = `${found.length} of ${total} years read`, { changes } = findChanges(found), i = changes.findLastIndex(c => c.kind === 'lost'), lost = changes[i], back = changes[i + 1];
  const y = k => found[k].date.slice(0, 4), when = c => y(c.index - 1) === y(c.index) ? `in ${y(c.index)}` : `between ${y(c.index - 1)} and ${y(c.index)}`;
  if (found.length < 4 || !lost) return `${read}.`;
  return `Taken ${when(lost)}${back ? `, back ${when(back)}` : ''}? ${read}.`;
}
$('form').onsubmit = async e => {
  e.preventDefault();
  const p = typed();
  if (!valid(p)) { tip('Please tap the map to mark a field first.', true); visit('field'); return; }
  const me = ++run, half = +$('half').value, old = base?.saved && base.lat === p.lat && base.lon === p.lon ? rules : null; let plan = [], found = [];
  mark(true); markCard(null); begin('Looking for clear pictures…', true); $('place').textContent = `Field at ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`; visit('film');
  // The rules follow the place that is read now, never the example or the field before it.
  const where = old ? null : countryAt(p.lat, p.lon);
  const cells = () => { const have = new Map(found.map(f => [f.year, look(f)])); $('strip').replaceChildren(...plan.map(y => el('i', '', have.get(y) ?? 'empty'))); };
  try {
    const r = await investigate({
      lat: p.lat, lon: p.lon, half,
      onPlan: x => { if (me === run) { plan = x.years; cells(); $('hint').textContent = `Reading ${plan.length} years, one picture for each…`; } },
      onPicture: x => {
        if (me !== run) return;
        found.push(x); found.sort((a, b) => a.date < b.date ? -1 : 1); pictures = found; cells(); show(found.indexOf(x));
        [...$('strip').children].forEach((b, k) => b.classList.toggle('now', plan[k] === x.year));
        go.textContent = `Reading the archive… ${found.length} of ${plan.length}`; bar(found.length / plan.length); $('verdict').textContent = soFar(found, plan.length);
      }
    });
    const c = where && await where;
    if (me === run) { lostCountry = !old && !c; if (old) rules = old; else { rules = ruleFor(c?.code); if (c) showCountry(c); } finish(r, { lat: p.lat, lon: p.lon, half }); }
  } catch (err) { if (me === run) fail(`The satellite archive did not answer (${err.message}). Please try again in a minute, or open one of the examples above.`); }
  finally { if (me === run) { go.disabled = false; go.textContent = 'Look back in time'; openStops(); } }
};

// A link such as #24.17270,89.79280,150,bd opens that field again. Without one, the page starts at the moving river.
function open() {
  const m = /^#(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(90|150|210))?(?:,([a-z]+))?$/.exec(location.hash); here = location.hash;
  if (!m) return visit('home', false);
  const ex = EXAMPLES.find(x => Math.abs(x.lat - m[1]) < 1e-4 && Math.abs(x.lon - m[2]) < 1e-4);
  document.body.dataset.stop = 'film'; visit('film', false);
  if (ex && (!m[3] || m[3] === '150')) return openExample(ex);
  $('lat').value = m[1]; $('lon').value = m[2]; $('half').value = String(((+m[3] || 150) / 30 - 1) / 2); mark(true, 13); country = null;
  if (PLACES[m[4]] && m[4] !== 'none') base = { saved: true, lat: +m[1], lon: +m[2] }, rules = m[4];
  $('form').requestSubmit();
}
// Back and Forward move between the stops. A link to another field opens that field.
const back = () => {
  if (!location.hash) return visit('home', false);
  const s = history.state;
  // The same reading is still on the page: only the stop changes, and the square and the country stay as they are.
  if (s?.visitor === visitor && s.run === run && base) { history.replaceState(s, '', here); return visit(s.stop, false); }
  if (location.hash !== here) open();
};
addEventListener('popstate', back); addEventListener('hashchange', back);
open();
