# Five minutes with When the River Moved

Open the page. No account, no key, nothing to install. The four examples are saved in the page, so they work even if the satellite archive is down.

1. **Watch (20 seconds).** The Jamuna example plays by itself: forty years of one field. The film stops when the river takes it, and again when it gives it back.
2. **Drag the yellow square** anywhere on the picture. The years below and the answer change while you drag. Every place in the picture has its own forty years.
3. **Press "Whole bank".** Orange is land the river has taken, and pale is land it has given back, added up in hectares, year by year.
4. **Open "Brahmaputra, India".** The river was 1.2 km away in 2004. By 2006 it had cut a new bed through the field, while the old river stayed where it was. In the full answer, change the country next to "What the law asks in". The same river means different things in different places.
5. **Open "Ucayali, Peru".** Here the page says that it cannot tell how the river came. It would rather say so than guess.
6. **Try your own river.** Search for a town, tap the map, and press "Look back in time". The years are read coarse to fine, so the first answer comes after a few seconds and gets narrower. Then try a city street: it should not claim that a river took it.
7. **Take it away.** Under the answer there is a letter to a land office in English, Bangla or Spanish, a page of evidence to print, a link and a file with every reading.

## What was built for this hackathon

Everything in this repository, from 23 December 2026. There are no libraries and no build step. The main parts:

| File | What it does |
|---|---|
| `src/archive.js`, `src/npy.js` | Finds and reads Landsat pictures straight from the browser |
| `src/season.js` | Chooses the three months that can be compared across the years |
| `src/ground.js`, `src/history.js` | Land or water for each 30 m, then the best history of changes |
| `src/how.js` | Washed away, or a new bed? |
| `src/spot.js`, `src/bank.js` | The movable square and the whole bank |
| `src/rules.js`, `src/letter.js` | Seven countries' rules with their sources, and the letter |

AI coding assistants (Claude Code and Kiro) helped to write the code and to judge the pictures in the 40-field check. No AI is used when the page answers: the dates come from fixed rules.

## What it cannot do

It does not know whose land it is. It cannot tell a river from a lake or the sea that fills the picture. It cannot see anything smaller than 30 metres. No court or land office has reviewed it. The numbers behind the claims are in `results/`.
