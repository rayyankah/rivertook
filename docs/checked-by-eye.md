# Checking "washed away" and "new bed" by eye

Done on 23 and 24 December 2026.

**Question:** when the page says how the river reached a field, is it right?

**Method.** Candidate fields came from scans of river stretches around these points: Jamuna (24.17 N, 89.79 E), the Brahmaputra at Majuli (26.95 N, 94.20 E), Ucayali (8.52 S, 74.30 W) and Padma (23.45 N, 90.25 E). For each field, the two pictures before the loss and the two after it were drawn side by side, with the point the page measured from in red. Each one was judged by eye and the verdict written down.

There were three sets: 20 fields that the first version of the rule called "new bed" or something near it, 8 more as a first holdout, and 12 picked at random by a script (seed 7) from fields not yet seen, as a second holdout. The second holdout showed the problem with narrow channels described below.

## Results

| Version | Confident answers | Wrong by eye | "Cannot tell" |
|---|---|---|---|
| First rule: measure from the nearest water before the loss | 19 of 20 | **6**, all "new bed" | 0 |
| Final rule, all 40 fields | 20 of 38 with a steady date | **0** | 18 |

With the final rule:
- **"Washed away":** 17 fields, all agree with the eye check.
- **"New bed":** 3 fields on the Brahmaputra (26.9349, 94.1976; 26.9220, 94.1807; 26.9284, 94.1879), all agree with the eye check.
- **"Cannot tell":** 18 fields. Most are braided channels where a channel moved sideways, or a new channel with sand on both sides. Two were not the river at all: a lake in an old meander of the Ucayali, and flooded rice fields 1.3 km from the Padma. For those, the page now says that the water on the field does not join a river.
- 2 fields had no steady date, so the page gave no answer.

## What went wrong first, and what changed

1. **The wrong water.** The first rule measured from the nearest water before the loss. In 4 fields that was a pond or a side channel, while the river really came from the other side and washed the bank away. Now only water that is joined to the field afterwards counts.
2. **Not a river.** In 2 fields the water on the field was a lake or a flood. Now the water must reach the edge of the 3.6 km picture, as a river that flows through it does.
3. **Narrow channels.** A middle version also called a narrow channel with land on both sides a new bed. It looked right on the first 28 fields, but in the random 12, five of six such "new beds" were braided channels that had simply moved sideways. Now a new bed needs the old river still in its place, the land between it and the field still standing, and no nearby direction from which water runs straight to the field.

## What this does and does not show

- On these 40 fields the page made no wrong confident claim.
- The fields were chosen because something happened there, so they are harder than a random field. How often a random field gets "cannot tell" is not known.
- The rule was changed after looking at the first 28, so those are not a fair test of the final rule. The 12 random fields are fairer, and the final rule is right or silent on all 12, but 12 is a small number.
- The pictures were judged by an AI assistant (Kiro), one field at a time. No surveyor or hydrologist has checked them.

**Later the same day** the page became stricter: a field that is half land and half water for many years now gets no date. On the same 40 fields it gives 15 full answers (12 "washed away", 3 "new bed"), all of them among the ones judged right above. It says "cannot tell" on 15 and gives no date on 10. The table above is from before that change.

The fields are in `results/forty-fields.json`. `node tools/check-forty.js` reads them again, and `results/forty-fields.txt` holds the latest answers.
