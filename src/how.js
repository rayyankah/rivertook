// How did the river reach the field? Speed is the wrong question. In Oklahoma v. Texas, 260 U.S. 606 (1922), the
// US Supreme Court repeated that even a bank that falls in fast counts as gradual loss. What counts as sudden is a
// river that leaves its old bed and cuts a new one. So we look at the land between the old river and the field.
//
// Which old river? Only the water that later covers the field counts, so a pond or a side channel that never
// reached the field is left out. We look from each direction where that water already was before the loss,
// keeping only the directions about as near as the nearest:
// - wide water now runs from there to the field: the river washed the bank away;
// - the old river is still in its place and the land between it and the field still stands: a new bed;
// - anything else, such as a narrow channel that may have moved sideways: we cannot tell.
// Checked by eye on 40 fields on 23 and 24 December 2026 (see STATUS.md in the contest folder).
import { PIXEL } from './archive.js';
import { landBetween, landBeside, nearestRiver, riverAround, waterAtField, WATER } from './ground.js';
const NEAR = 150; // metres. Closer than this, there is too little land in between to judge a jump.
export function howItCame(pictures, change, half) {
  const old = pictures.find(p => p.date === change.after), now = pictures.find(p => p.date === change.before);
  const side = old.side ?? Math.sqrt(old.ground.length);
  const body = waterAtField(now.ground, side, half);
  if (!body.edge) return { word: 'unclear', gap: null, kept: null, joined: false, reason: 'The water on the field does not join a river in the picture. It may be a pond or flooded fields.' };
  const around = riverAround(old.ground, side, half, body.mark);
  const metres = d => Math.round(d * PIXEL);
  if (!around.length) {
    // None of the water on the field was there before: the river took a wholly new path. Measure from the old river.
    const river = old.river ?? nearestRiver(old.ground, side, half);
    if (!river.at) return { word: 'unclear', gap: null, kept: null, joined: true, reason: 'No river was visible near the field before the change.' };
    const gap = metres(river.distance), kept = landBetween(now.ground, side, half, river.at, 0, old.ground);
    if (gap <= NEAR) return { word: 'washed away', gap, kept: null, joined: true, at: river.at };
    if (kept == null) return { word: 'unclear', gap, kept, joined: true, at: river.at, reason: 'The land in between is hidden by cloud.' };
    const stays = now.ground[river.at[1] * side + river.at[0]] === WATER;
    return { word: kept >= 0.6 && stays ? 'new bed' : 'unclear', gap, kept: +kept.toFixed(2), joined: true, at: river.at, ...(kept >= 0.6 && stays ? {} : { reason: 'The river reached the field by a path we cannot follow in the pictures.' }) };
  }
  if (metres(around[0].distance) <= NEAR) return { word: 'washed away', gap: metres(around[0].distance), kept: null, joined: true, at: around[0].at };
  const looks = around.map(p => {
    const kept = landBetween(now.ground, side, half, p.at, 0, old.ground);
    if (kept == null) return { ...p, kind: 'hidden' };
    if (kept >= 0.6) return { ...p, kept, kind: 'jump' };
    if (kept > 0.3) return { ...p, kept, kind: 'unclear' };
    const beside = landBeside(now.ground, side, half, p.at, old.ground);
    return { ...p, kept, beside, kind: beside <= 0.3 ? 'eroded' : beside >= 0.6 ? 'channel' : 'unclear' };
  });
  // Only the directions about as near as the nearest one count. The water came from nearby, not from far away.
  const near = looks.filter(l => l.distance <= 1.5 * looks[0].distance + 5);
  const pick = kinds => near.find(l => kinds.includes(l.kind));
  const done = (l, word, extra = {}) => ({ word, gap: metres(l.distance), kept: l.kept == null ? null : +l.kept.toFixed(2), joined: true, at: l.at, ...(l.beside != null ? { beside: +l.beside.toFixed(2) } : {}), ...extra });
  const eroded = pick(['eroded']);
  if (eroded) return done(eroded, 'washed away');
  // A new bed only when two channels can be seen afterwards: the old river still in its place, and the water on the
  // field, with the land between them still standing. A narrow channel alone is not enough: on 23 December a
  // braided channel that simply moved sideways looked the same in four of eight fields.
  // It must hold for the nearest old river, and from no nearby direction may water run straight to the field.
  const jump = looks[0].kind === 'jump' && now.ground[looks[0].at[1] * side + looks[0].at[0]] === WATER && !near.some(l => l.kept != null && l.kept <= 0.3);
  if (jump) return done(looks[0], 'new bed');
  const first = pick(['unclear', 'channel', 'jump']) ?? looks[0];
  return done(first, 'unclear', {
    reason: first.kind === 'hidden' ? 'The land in between is hidden by cloud.'
      : first.kind === 'jump' ? 'The land between the old river and the field still stands, but the old river has moved too, so we cannot tell how the water reached the field.'
        : 'Water runs from the old river to the field, but part of the land beside it still stands. It could be a new channel, or a channel that moved sideways.'
  });
}
