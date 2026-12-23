import { investigate } from './investigate.js';
import { SIDE } from './archive.js';
import { MONTHS } from './season.js';
import { PLACES, span } from './rules.js';
import { makeMap } from './map.js';
import { toRGBA } from './picture.js';
import { EXAMPLES } from './examples.js';
import { fromSaved } from './saved.js';
import { search, countryAt, ruleFor } from './places.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const go = document.querySelector('.go');
let pictures = [], timer = null, run = 0, asked = 0;

for (const [k, p] of Object.entries(PLACES)) $('place').add(new Option(p.name, k));
const map = makeMap($('map'), { lat: EXAMPLES[0].lat, lon: EXAMPLES[0].lon, zoom: 12, onMark: p => { setSpot(p.lat, p.lon); mark(); lookUpCountry(p.lat, p.lon); } });
const metres = () => ($('half').value * 2 + 1) * 30;
const spot = () => ({ lat: +$('lat').value, lon: +$('lon').value });
const valid = ({ lat, lon }) => $('lat').value !== '' && $('lon').value !== '' && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) < 80 && Math.abs(lon) <= 180;
function setSpot(lat, lon) { $('lat').value = lat.toFixed(5); $('lon').value = lon.toFixed(5); tip(`Field marked at ${lat.toFixed(4)}, ${lon.toFixed(4)}. Press "Look back in time" when you are ready.`); markCard(null); }
function mark(move, zoom) { const p = spot(); if (valid(p)) map.set(p, metres(), move, zoom); }
function tip(text, bad) { $('tip').textContent = text; $('tip').classList.toggle('bad', !!bad); }
$('lat').onchange = $('lon').onchange = () => { const p = spot(); if (valid(p)) { mark(true); lookUpCountry(p.lat, p.lon); } };
$('half').onchange = () => mark();
$('place').onchange = () => { $('country').hidden = true; };

// The examples, as cards at the top. They open from saved pictures, so they appear at once.
for (const ex of EXAMPLES) {
  const b = el('button', '', 'card'); b.type = 'button'; b.dataset.key = ex.key;
  const img = el('img'); img.src = `examples/${ex.key}.jpg`; img.alt = ''; img.width = 363; img.height = 121;
  b.append(img, el('b', ex.name), el('span', ex.line));
  b.onclick = () => openExample(ex, true);
  $('cards').append(b);
}
function markCard(key) { for (const b of $('cards').children) b.classList.toggle('now', b.dataset.key === key); const now = document.querySelector('.card.now'); if (now) $('cards').scrollLeft = now.offsetLeft - $('cards').offsetLeft - 16; }

// Place search, then the country of the marked spot, so the right rules are used.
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
      b.onclick = () => { map.go(p, 13); $('place').value = ruleFor(p.code); showCountry(p.country); box.hidden = true; tip('Now find the river on the map and tap the field.'); $('map').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); };
      return b;
    }));
  } catch (err) { box.replaceChildren(el('p', `The place search did not answer (${err.message}). You can drag the map instead.`)); }
};
async function lookUpCountry(lat, lon) {
  const me = ++asked, c = await countryAt(lat, lon);
  if (me !== asked || !c) return;
  $('place').value = ruleFor(c.code); showCountry(c.name);
}
function showCountry(name) {
  const p = $('country'), key = $('place').value;
  p.hidden = !name;
  if (name) p.textContent = key === 'none' ? `The map puts this field in ${name}. We have no rules on file there, so the page gives the dates only.` : `The map puts this field in ${name}, so the page uses the rules for ${PLACES[key].name}.`;
}

// Drawing one yearly picture: the field in yellow and, when given, the old river in red with the line to the field.
function paint(canvas, p, how) {
  const c = canvas.getContext('2d'), s = canvas.width / SIDE, half = +($('half').dataset.used || 2), m = (SIDE - 1) / 2 - half;
  if (p.image) c.drawImage(p.image, 0, 0, canvas.width, canvas.height);
  else if (s === 1) c.putImageData(new ImageData(toRGBA(p.crop), SIDE, SIDE), 0, 0);
  else { const t = el('canvas'); t.width = t.height = SIDE; t.getContext('2d').putImageData(new ImageData(toRGBA(p.crop), SIDE, SIDE), 0, 0); c.imageSmoothingEnabled = true; c.drawImage(t, 0, 0, canvas.width, canvas.height); }
  const lw = Math.max(1, s * .55);
  const square = (colour, width) => { c.strokeStyle = colour; c.lineWidth = width; c.strokeRect(m * s - lw / 2, m * s - lw / 2, (2 * half + 1) * s + lw, (2 * half + 1) * s + lw); };
  square('#10292f', lw * 2.4); square('#ffd23f', lw);
  if (how?.at) {
    const [x, y] = how.at, centre = (SIDE - 1) / 2, dx = centre - x, dy = centre - y, k = Math.max(Math.abs(dx), Math.abs(dy)), t = k ? Math.max(0, 1 - (half + 1) / k) : 0;
    c.lineWidth = lw; c.strokeStyle = '#ff4d3d'; c.setLineDash([lw * 2.5, lw * 2]); c.beginPath(); c.moveTo((x + .5) * s, (y + .5) * s); c.lineTo((x + .5 + dx * t) * s, (y + .5 + dy * t) * s); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ff4d3d'; c.beginPath(); c.arc((x + .5) * s, (y + .5) * s, Math.max(2.5, s * 1.6), 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s * .4); c.stroke();
  }
}
const look = p => p.water < .25 ? 'land' : p.water > .75 ? 'water' : 'mixed';
const WORDS = { land: 'The field is land', water: 'The field is under water', mixed: 'The field is partly water' };
const ICON = { ok: 'M4 10.5l4 4 8-9', bad: 'M5 5l10 10M15 5L5 15' };
function icon(name) { const b = el('b'); b.innerHTML = `<svg viewBox="0 0 20 20" role="img" aria-label="${name === 'ok' ? 'Yes' : 'No'}"><path d="${ICON[name]}"/></svg>`; return b; }
const nice = d => { const [y, m, n] = d.split('-').map(Number); return `${n}\u00a0${MONTHS[m - 1]} ${y}`; };

// The first picture after each change. The film stops there for a moment and says what happened.
let turns = new Map();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function show(i) {
  const p = pictures[i]; if (!p) return;
  $('hint').hidden = true; paint($('screen'), p); $('year').textContent = p.date.slice(0, 4);
  $('saw').textContent = `${turns.get(i)?.caption || WORDS[look(p)]}, ${nice(p.date)}`; $('saw').classList.toggle('turn', turns.has(i));
  $('screen').ariaLabel = `Satellite picture of the field. ${$('saw').textContent}.`;
  $('scrub').value = i; $('scrub').ariaValueText = $('saw').textContent;
  [...$('strip').children].forEach((b, k) => b.classList.toggle('now', k === i));
}
function strip() {
  $('strip').replaceChildren(...pictures.map(p => el('i', '', look(p))));
  $('scrub').max = Math.max(0, pictures.length - 1); $('scrub').disabled = !pictures.length;
}
function stop() { clearTimeout(timer); timer = null; }
function play() {
  stop(); let i = 0;
  const next = () => { show(i); if (i < pictures.length - 1) timer = setTimeout(next, turns.has(i++) ? 1300 : 280); };
  next();
}
$('play').onclick = play;
// Drag along the years with a finger or the mouse, or use the arrow keys.
const yearUnder = e => { const r = $('strip').getBoundingClientRect(); return Math.min(pictures.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * pictures.length))); };
$('years').onpointerdown = e => { if (!pictures.length) return; stop(); $('years').setPointerCapture(e.pointerId); show(yearUnder(e)); };
$('years').onpointermove = e => { if ($('years').hasPointerCapture(e.pointerId)) show(yearUnder(e)); };
$('scrub').oninput = () => { stop(); show(+$('scrub').value); };

// The years under the strip: the two changes first, then the first and last year where there is room.
function ticks() {
  const box = $('ticks'), n = pictures.length; box.replaceChildren(); if (!n) return;
  const width = box.clientWidth, taken = [];
  const put = (i, text, cls, keep) => {
    const t = el('span', text, cls); box.append(t);
    const w = t.offsetWidth, middle = (i + .5) / n * width; let left = Math.min(width - w, Math.max(0, middle - w / 2));
    for (const [a, b] of taken) if (left < b + 10 && left + w > a - 10) { if (!keep || b + 10 + w > width) { if (!keep) return t.remove(); left = a - 10 - w; } else left = b + 10; }
    t.style.left = `${left}px`; taken.push([left, left + w]);
  };
  for (const [i, t] of turns) put(i, `${pictures[i].date.slice(0, 4)} ${t.word}`, 'turn', true);
  put(0, pictures[0].date.slice(0, 4)); put(n - 1, pictures[n - 1].date.slice(0, 4));
}
addEventListener('resize', ticks);
function bar(share) { const b = document.querySelector('.bar'); b.hidden = share == null; if (share != null) b.firstChild.style.transform = `scaleX(${Math.min(1, share)})`; }

const years = s => { const a = Math.round(s.least), b = Math.round(s.most); return a < 1 ? `less than about ${b} year${b > 1 ? 's' : ''}` : a === b ? `about ${a} year${a > 1 ? 's' : ''}` : `about ${a} to ${b} years`; };

function figure(p, title, how) {
  const f = el('figure'), c = el('canvas'); c.width = c.height = SIDE * 3; paint(c, p, how);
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
  add(!r.odd, r.odd ? `${r.odd} of the ${n} pictures do not fit this history.` : `All ${n} pictures fit this history.`);
  if (changes.length) {
    const agree = Math.min(...changes.map(c => c.agree)), sure = changes.every(c => c.sure);
    add(sure, sure ? 'Each change is seen clearly in at least two pictures.' : 'A change rests on a single picture.');
    add(agree >= 3, `Moving the square 30 m each way gives the same dates ${agree} of 4 times.`);
    const lost = changes.findLast(c => c.kind === 'lost');
    if (lost?.how) add(lost.how.joined !== false, lost.how.joined === false ? 'The water on the field does not join a river in the picture.' : 'The water that covered the field joins the river.');
  }
  return ul;
}

// Builds the full answer and returns it in one line, for the place under the film.
function answer(r, ctx) {
  let short = 'We cannot give dates for this field.';
  const box = el('div', '', 'sheet'), changes = r.changes || [], place = PLACES[$('place').value];
  const now = new Date(), head = el('div', '', 'printhead'), today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  head.append(el('b', 'When the River Moved: what the satellites saw at one place'), el('span', `Place ${ctx.lat}, ${ctx.lon}, a square of ${(ctx.half * 2 + 1) * 30} m. Printed on ${nice(today)}${ctx.saved ? ` from pictures saved on ${nice(ctx.saved)}` : ''}. Anyone can repeat this reading at the same place.`));
  box.append(head);
  const cols = el('div', '', 'cols');
  const cannot = why => box.append(el('h2', 'We cannot give dates for this field.'), el('p', why));
  if (!r.ok) cannot(r.reason);
  else if (r.noisy) cannot('The field switches between land and water too often in the pictures. It may lie on the edge of the river, or be flooded farmland. Try marking a spot further from the bank.');
  else if (!changes.length) box.append(el('h2', short = pictures.at(-1).water > .5 ? 'This field is under water in every year we can see.' : 'The river has not taken this field in any year we can see.'), el('p', `We read ${pictures.length} pictures from ${pictures[0].date.slice(0, 4)} to ${pictures.at(-1).date.slice(0, 4)}.`));
  else if (changes.some(c => !c.steady)) cannot('The river did change here, but the date depends on the exact spot or rests on a single picture. We will not guess.');
  else {
    const i = changes.findLastIndex(c => c.kind === 'lost'), lost = changes[i], back = changes[i + 1];
    if (!lost) { short = `This field came out of the river by ${changes[0].before.slice(0, 4)}.`; box.append(el('h2', `This field came out of the river between ${nice(changes[0].after)} and ${nice(changes[0].before)}.`), el('p', 'The pictures do not go back far enough to show when it was lost.')); }
    else {
      const h = lost.how, river = h.joined !== false;
      box.append(el('h2', river ? `The river took this field between ${nice(lost.after)} and ${nice(lost.before)}.` : `This field went under water between ${nice(lost.after)} and ${nice(lost.before)}.`));
      const by = d => d.before.slice(0, 4);
      short = `${river ? 'The river took this field' : 'This field went under water'} by ${by(lost)}${back ? ` and ${river ? 'gave it back' : 'it came back'} by ${by(back)}.` : '. It is still under water.'}`;
      if (!river) box.append(el('p', 'The water on the field does not join a river in the picture. It may be a pond or flooded fields, so we do not say that a river took it.'));
      box.append(el('p', back ? `It came back as land between ${nice(back.after)} and ${nice(back.before)}. The field was gone for ${years(span(lost, back))}.` : `It is still under water in the latest picture, from ${nice(pictures.at(-1).date)}.`, 'lede'));
      if (changes.length > 2) box.append(el('p', `The pictures show ${changes.length} changes in all. This is the latest loss.`));
      const shots = el('div', '', 'shots'), at = p => pictures.find(x => x.date === p);
      shots.append(figure(at(lost.after), 'Last clear picture as land', h), figure(at(lost.before), 'First clear picture under water', h));
      if (back) shots.append(figure(at(back.after), 'Last clear picture under water'), figure(at(back.before), 'First clear picture as land again'));
      box.append(shots);
      // With only two pictures, the explanation stands beside them.
      const how = el('section'), law = el('section'); (back ? cols : shots).append(how); cols.append(law);
      how.append(el('h3', 'How the river came'), el('p', howText(h)));
      if (h.at) how.append(el('p', `On ${back ? 'the first two' : 'both'} pictures, the red dot marks the nearest part of that water before the loss${h.gap > 200 ? ', and the dashed line runs to the field' : ''}.`, 'small'));
      law.append(el('h3', `What the law asks: ${place.name}`)); const ul = el('ul', '', 'law'); law.append(ul);
      for (const [k, t] of place.read({ lost, back })) { const li = el('li', '', k); li.append(el('b', { rule: 'Rule', here: 'Here', yes: 'Fits', no: 'Against', unsure: 'Unclear', note: 'Note' }[k]), t); ul.append(li); }
      if (place.sources.length) { const p = el('p', 'Sources: ', 'small'); place.sources.forEach(([n, u], k) => { const a = el('a', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; p.append(k ? '; ' : '', a); }); law.append(p); }
    }
  }
  const sure = el('section');
  if (r.ok) sure.append(el('h3', 'How sure is this?'), checks(r, pictures.length), el('p', `Place ${ctx.lat}, ${ctx.lon}, a square of ${(ctx.half * 2 + 1) * 30} m. ${pictures.length} Landsat pictures from ${pictures[0]?.date.slice(0, 4)} to ${pictures.at(-1)?.date.slice(0, 4)}, one a year where the sky was clear.`, 'small'));
  if (ctx.saved) {
    const p = el('p', `These pictures were saved from the archive on ${nice(ctx.saved)}, so this example opens at once.`, 'saved'), b = el('button', 'Read them again live');
    b.type = 'button'; b.onclick = () => { $('half').value = '2'; $('form').requestSubmit(); }; sure.append(p, b);
  }
  if (sure.children.length) cols.append(sure);
  if (cols.children.length) box.append(cols);
  const foot = el('div', '', 'foot'); box.append(foot);
  foot.append(el('p', 'This is not proof of who owns the land. It shows what the satellites saw at the place you marked.', 'warn'));
  const b = el('button', 'Print this page', 'print'); b.type = 'button'; b.onclick = () => print(); foot.append(b);
  $('answer').replaceChildren(box);
  return short;
}

function begin(text, live) {
  stop(); pictures = []; turns = new Map(); $('ticks').replaceChildren(); $('verdict').textContent = ''; $('more').hidden = true; $('answer').replaceChildren(); $('strip').replaceChildren(); $('play').hidden = true;
  $('year').textContent = $('saw').textContent = ''; const c = $('screen'); c.getContext('2d').clearRect(0, 0, c.width, c.height);
  $('hint').hidden = false; $('hint').textContent = text; go.disabled = live; go.textContent = live ? 'Reading the archive…' : 'Look back in time'; bar(live ? 0 : null);
}
function finish(r, ctx) {
  pictures = r.pictures; strip(); bar(null);
  if (r.ok && !r.noisy && r.changes?.length && r.changes.every(c => c.steady)) {
    const i = Math.max(0, r.changes.findLastIndex(c => c.kind === 'lost'));
    for (const c of r.changes.slice(i, i + 2)) {
      const lost = c.kind === 'lost';
      turns.set(pictures.findIndex(p => p.date === c.before), { word: !lost ? 'back' : c.how?.joined === false ? 'under water' : 'taken', caption: lost ? 'First clear picture under water' : i || r.changes[0].kind === 'lost' ? 'First clear picture as land again' : 'First clear picture as land' });
    }
  }
  $('verdict').textContent = answer(r, ctx); $('more').hidden = false; ticks();
  if (pictures.length) { $('play').hidden = false; if (calm.matches) show([...turns.keys()][0] ?? pictures.length - 1); else play(); } else { $('hint').hidden = false; $('hint').textContent = r.reason || 'No clear pictures were found.'; }
}
function fail(text) { bar(null); $('hint').hidden = false; $('hint').textContent = text; }

// Brings the film into view when it is not there already.
function toFilm() {
  const r = $('film').getBoundingClientRect();
  if (r.top < 0 || r.top + 240 > innerHeight) $('film').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
}

async function openExample(ex, scroll) {
  const me = ++run;
  $('lat').value = ex.lat; $('lon').value = ex.lon; $('place').value = ex.place; $('half').value = '2'; $('half').dataset.used = '2';
  $('country').hidden = true; mark(true, 13); markCard(ex.key); tip(`${ex.name}: the yellow square is the field.`);
  begin('Opening the saved pictures…', false);
  if (scroll) toFilm();
  try {
    const saved = await (await fetch(`examples/${ex.key}.json`)).json();
    const r = await fromSaved(saved, 2, async src => { const i = new Image(); i.src = src; await i.decode(); return i; });
    if (me === run) finish(r, { lat: ex.lat, lon: ex.lon, half: 2, saved: saved.saved });
  } catch (err) { if (me === run) fail(`The saved example could not be opened (${err.message}).`); }
}

$('form').onsubmit = async e => {
  e.preventDefault();
  const p = spot();
  if (!valid(p)) { tip('Please tap the map to mark a field first.', true); return; }
  const me = ++run, half = +$('half').value;
  mark(true); $('half').dataset.used = half; markCard(null);
  begin('Looking for clear pictures. This takes up to a minute.', true); toFilm();
  let total = 0;
  try {
    const r = await investigate({
      lat: p.lat, lon: p.lon, half,
      onPlan: x => { if (me === run) total = x.years; },
      onPicture: x => {
        if (me !== run) return;
        pictures.push(x); pictures.sort((a, b) => a.date < b.date ? -1 : 1); strip(); show(pictures.indexOf(x));
        go.textContent = `Reading the archive… ${pictures.length} years`; $('verdict').textContent = `Reading the archive: ${pictures.length}${total ? ` of ${total}` : ''} years`; if (total) bar(pictures.length / total);
      }
    });
    if (me === run) finish(r, { lat: p.lat, lon: p.lon, half });
  } catch (err) { if (me === run) fail(`The satellite archive did not answer (${err.message}). Please try again in a minute, or open one of the examples above.`); }
  finally { if (me === run) { go.disabled = false; go.textContent = 'Look back in time'; } }
};

openExample(EXAMPLES[0], false);
