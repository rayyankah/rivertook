// How did the river reach the field? Speed is the wrong question. In Oklahoma v. Texas, 260 U.S. 606 (1922), the
// US Supreme Court repeated that even a bank that falls in fast counts as gradual loss. What counts as sudden is a
// river that leaves its old bed and cuts a new one. So we look at the land between the old river and the field.
import { PIXEL } from './archive.js';
import { landBetween } from './ground.js';

const NEAR = 150; // metres. Closer than this, there is too little land in between to judge a jump.

export function howItCame(pictures, change, half) {
  const old = pictures.find(p => p.date === change.after), now = pictures.find(p => p.date === change.before);
  const side = old.side ?? Math.sqrt(old.ground.length);
  if (!old.river.at) return { word: 'unclear', gap: null, kept: null, reason: 'No river was visible near the field before the change.' };
  const gap = Math.round(old.river.distance * PIXEL);
  if (gap <= NEAR) return { word: 'washed away', gap, kept: null };
  const kept = landBetween(now.ground, side, half, old.river.at);
  if (kept == null) return { word: 'unclear', gap, kept, reason: 'The land in between is hidden by cloud.' };
  return { word: kept >= 0.6 ? 'new bed' : kept <= 0.3 ? 'washed away' : 'unclear', gap, kept: +kept.toFixed(2) };
}
