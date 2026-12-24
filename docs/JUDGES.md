# Five minutes with Rivertook

Open [the page](https://rayyankah.github.io/rivertook/). No account, no key, nothing to install. The first screen and the four examples are saved in the page, so they work even if the satellite archive is down.

1. **Look (10 seconds).** The river on the first screen is real: 12 km of the Ucayali in Peru, drawn from 39 satellite pictures between 1984 and 2026. The pale ground is where the river used to be.
2. **Guess.** Press "Guess when a river took a field". You see one field in 1987. Pick the year in which the river will reach it, and then watch what really happened.
3. **Drag the yellow square** anywhere on the picture. The years below and the answer change while you drag. Every place in the picture has its own forty years.
4. **Press "Whole bank".** Orange is land the river has taken, and pale is land it has given back, added up in hectares, year by year.
5. **See the full answer.** Two dates for each change, how the river came, how sure the page is, and what the law asks. Change the country next to "What the law asks in": the same river means different things in different places.
6. **Try the other fields.** In "Brahmaputra, India" the river cut a new bed through the field, while the old river stayed where it was. In "Ucayali, Peru" the page says that it cannot tell how the river came. It would rather say so than guess.
7. **Try your own river.** On the Field step, search for a town, tap the map, and press "Look back in time". The first answer comes after a few seconds and gets narrower. Then try a city street: it should not claim that a river took it.
8. **Take it away.** The Letter step writes to a land office in English, Bangla or Spanish, and prints a page of evidence. There is also a link and a file with every reading.

## What was built for this hackathon

Everything in this repository, from 23 December 2026. There are no libraries and no build step. The main parts:

| File | What it does |
|---|---|
| `src/archive.js`, `src/npy.js` | Finds and reads Landsat pictures straight from the browser |
| `src/season.js` | Chooses the three months that can be compared across the years |
| `src/ground.js`, `src/history.js` | Land or water for each 30 m, then the best history of changes |
| `src/how.js` | Washed away, or a new bed? |
| `src/spot.js`, `src/bank.js` | The movable square and the whole bank |
| `src/moving.js` | The moving river on the first screen |
| `src/rules.js`, `src/letter.js` | Seven countries' rules with their sources, and the letter |

AI coding assistants (Claude Code and Kiro) helped to write the code and to judge the pictures in the 40-field check. No AI is used when the page answers: the dates come from fixed rules.

## What it cannot do

It does not know whose land it is. It cannot tell a river from a lake or the sea that fills the picture. It cannot see anything smaller than 30 metres. No court or land office has reviewed it. The numbers behind the claims are in `results/`.
