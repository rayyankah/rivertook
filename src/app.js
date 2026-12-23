import { investigate } from './investigate.js';
import { SIDE } from './archive.js';
import { MONTHS } from './season.js';
import { PLACES, span } from './rules.js';
import { makeMap } from './map.js';

const $ = id => document.getElementById(id);
const EXAMPLES = [
  ['Jamuna, Bangladesh', 24.1727, 89.7928, 'bd'],
  ['Ucayali, Peru', -8.5216, -74.2956, 'none'],
  ['Cagayan, Philippines', 17.6698, 121.7113, 'ph'],
  ['Missouri, United States', 42.7498, -96.9794, 'us']
];
let pictures = [], shown = 0, timer = null, run = 0;

for (const [k, p] of Object.entries(PLACES)) $('place').add(new Option(p.name, k));
const map = makeMap($('map'), { lat: 24.17, lon: 89.79, zoom: 11, onMark: p => { $('lat').value = p.lat.toFixed(5); $('lon').value = p.lon.toFixed(5); mark(); } });
const metres = () => ($('half').value * 2 + 1) * 30;
function mark(move, zoom) {
  const lat = +$('lat').value, lon = +$('lon').value;
  if ($('lat').value && $('lon').value && Math.abs(lat) < 80 && Math.abs(lon) <= 180) map.set({ lat, lon }, metres(), move, zoom);
}
$('lat').onchange = $('lon').onchange = () => mark(true);
$('half').onchange = () => mark();
for (const [name, lat, lon, place] of EXAMPLES) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
  b.onclick = () => { $('lat').value = lat; $('lon').value = lon; $('place').value = place; mark(true, 13); $('form').requestSubmit(); };
  $('examples').append(b, ' ');
}

function paint(canvas, p) {
  const c = canvas.getContext('2d'), img = c.createImageData(SIDE, SIDE), { swir, nir, green } = p.crop;
  const tone = (v, low, high) => 255 * Math.min(1, Math.max(0, (v * 2.75e-5 - 0.2 - low) / (high - low))) ** 0.8;
  for (let i = 0; i < SIDE * SIDE; i++) img.data.set([tone(swir[i], 0, .42), tone(nir[i], 0, .34), tone(green[i], .02, .24), 255], i * 4);
  c.putImageData(img, 0, 0);
  const half = +$('half').dataset.used, m = (SIDE - 1) / 2 - half;
  c.strokeStyle = '#ffd23f'; c.lineWidth = 1; c.strokeRect(m - .5, m - .5, 2 * half + 2, 2 * half + 2);
}
const look = p => p.water < .25 ? 'land' : p.water > .75 ? 'water' : 'mixed';
const WORDS = { land: 'The field is land', water: 'The field is under water', mixed: 'The field is partly water' };
const nice = d => { const [y, m, n] = d.split('-').map(Number); return `${n} ${MONTHS[m - 1]} ${y}`; };

function show(i) {
  shown = i; const p = pictures[i]; if (!p) return;
  $('hint').hidden = true; paint($('screen'), p); $('year').textContent = p.date.slice(0, 4); $('saw').textContent = `${WORDS[look(p)]}, ${nice(p.date)}`;
  [...$('strip').children].forEach((b, k) => b.classList.toggle('now', k === i));
}
function strip() {
  $('strip').replaceChildren(...pictures.map((p, i) => {
    const b = document.createElement('button'); b.className = look(p); b.title = `${nice(p.date)}: ${look(p)}`; b.ariaLabel = b.title;
    b.onclick = () => { stop(); show(i); }; return b;
  }));
}
function stop() { clearInterval(timer); timer = null; }
function play() { stop(); let i = 0; show(0); timer = setInterval(() => { if (++i >= pictures.length) return stop(); show(i); }, 330); }
$('play').onclick = play;

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const years = s => { const a = Math.round(s.least), b = Math.round(s.most); return a < 1 ? `less than about ${b} year${b > 1 ? 's' : ''}` : a === b ? `about ${a} year${a > 1 ? 's' : ''}` : `about ${a} to ${b} years`; };

function answer(r, lat, lon) {
  const box = el('div', '', 'sheet'), changes = r.changes, place = PLACES[$('place').value];
  const cannot = why => { box.append(el('h2', 'We cannot give dates for this field.'), el('p', why)); };
  if (!r.ok) cannot(r.reason);
  else if (r.noisy) cannot('The field switches between land and water too often in the pictures. It may lie on the edge of the river, or be flooded farmland. Try marking a spot further from the bank.');
  else if (!changes.length) box.append(el('h2', pictures.at(-1).water > .5 ? 'This field is under water in every year we can see.' : 'The river has not taken this field in any year we can see.'), el('p', `We read ${pictures.length} pictures from ${pictures[0].date.slice(0, 4)} to ${pictures.at(-1).date.slice(0, 4)}.`));
  else if (changes.some(c => !c.steady)) cannot('The river did change here, but the date depends on the exact spot or rests on a single picture. We will not guess.');
  else {
    const i = changes.findLastIndex(c => c.kind === 'lost'), lost = changes[i], back = changes[i + 1];
    if (!lost) box.append(el('h2', `This field came out of the river between ${nice(changes[0].after)} and ${nice(changes[0].before)}.`), el('p', 'The pictures do not go back far enough to show when it was lost.'));
    else {
      box.append(el('h2', `The river took this field between ${nice(lost.after)} and ${nice(lost.before)}.`));
      box.append(el('p', back ? `It gave the field back between ${nice(back.after)} and ${nice(back.before)}. The field was gone for ${years(span(lost, back))}.` : `It is still under water in the latest picture, from ${nice(pictures.at(-1).date)}.`));
      if (changes.length > 2) box.append(el('p', `The pictures show ${changes.length} changes in all. This is the latest loss.`));
      const shots = el('div', '', 'shots'); box.append(shots);
      for (const [d, t] of [[lost.after, 'Last clear picture as land'], [lost.before, 'First clear picture under water'], ...(back ? [[back.after, 'Last clear picture under water'], [back.before, 'First clear picture as land again']] : [])]) {
        const p = pictures.find(x => x.date === d), f = el('figure'), c = el('canvas'); c.width = c.height = SIDE; paint(c, p);
        const cap = el('figcaption'); cap.append(el('b', nice(d)), t, el('small', p.id)); f.append(c, cap); shots.append(f);
      }
      const h = lost.how;
      box.append(el('h3', 'How the river came'), el('p', h.word === 'new bed' ? `It cut a new bed. Before the loss the river was ${h.gap} m away, and ${Math.round(h.kept * 100)}% of the land in between was still standing afterwards.`
        : h.word === 'washed away' ? (h.gap ? `It washed the bank away. Before the loss the river was ${h.gap} m from the field.` : 'It washed the bank away. The river was already at the edge of the field.')
          : `The pictures cannot tell. ${h.reason || `The river was ${h.gap} m away, and ${Math.round(h.kept * 100)}% of the land in between was still standing.`}`));
      box.append(el('h3', `What the law asks: ${place.name}`)); const ul = el('ul'); box.append(ul);
      for (const [k, t] of place.read({ lost, back })) { const li = el('li', '', k); li.append(el('b', { rule: 'Rule', here: 'Here', yes: 'Fits', no: 'Against', unsure: 'Unclear', note: 'Note' }[k]), t); ul.append(li); }
      if (place.sources.length) { const p = el('p', 'Sources: '); place.sources.forEach(([n, u], k) => { const a = el('a', n); a.href = u; p.append(k ? '; ' : '', a); }); box.append(p); }
    }
  }
  if (r.ok) box.append(el('h3', 'How we looked'), el('p', `Place ${lat}, ${lon}, a square of ${metres()} m. ${pictures.length} Landsat pictures, one a year where we could, all from ${MONTHS[r.season.first]} to ${MONTHS[(r.season.first + 2) % 12]}, so that floods in other months are not mistaken for lost land.${r.odd ? ` ${r.odd} of them do not fit this history.` : ' All of them fit this history.'}`));
  box.append(el('p', 'This is not proof of who owns the land.', 'warn'));
  const b = el('button', 'Print this page', 'print'); b.onclick = () => print(); box.append(b);
  $('answer').replaceChildren(box);
}

$('form').onsubmit = async e => {
  e.preventDefault();
  const lat = +$('lat').value, lon = +$('lon').value, me = ++run, go = document.querySelector('.go');
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 80 || Math.abs(lon) > 180) { $('hint').hidden = false; $('hint').textContent = 'Please mark a place on the map first.'; return; }
  stop(); mark(true); pictures = []; $('half').dataset.used = $('half').value; $('answer').replaceChildren(); $('strip').replaceChildren(); $('play').hidden = true;
  $('year').textContent = $('saw').textContent = ''; $('screen').getContext('2d').clearRect(0, 0, SIDE, SIDE); $('hint').hidden = false; $('hint').textContent = 'Looking for clear pictures. This takes about half a minute.';
  go.disabled = true; go.textContent = 'Reading the archive…';
  try {
    const r = await investigate({ lat, lon, half: +$('half').value, onPicture: p => {
      if (me !== run) return;
      pictures.push(p); pictures.sort((a, b) => a.date < b.date ? -1 : 1); strip(); show(pictures.indexOf(p)); go.textContent = `Reading the archive… ${pictures.length} years`;
    } });
    if (me !== run) return;
    pictures = r.pictures; strip(); answer(r, lat, lon);
    if (pictures.length) { $('play').hidden = false; play(); }
  } catch (err) { $('hint').hidden = false; $('hint').textContent = `The satellite archive did not answer (${err.message}). Please try again in a minute.`; }
  finally { if (me === run) { go.disabled = false; go.textContent = 'Look back in time'; } }
};
