![Rivertook, made for GenHacks](docs/images/banner.jpg)

# Rivertook

Mark a field beside any river. The page reads forty years of free satellite pictures and shows when the river took the field, when it gave it back, and whether it washed the bank away or cut a new bed. Then drag the square to any other spot, and the answer follows your finger.

**Live page:** [rayyankah.github.io/rivertook](https://rayyankah.github.io/rivertook/)

**Video:** [watch the film](https://youtu.be/gSjb4tUsOxc), 2 minutes 48 seconds.

**Judges:** [five minutes with the page](docs/JUDGES.md).

![The first screen: a real river in Peru, drawn from forty years of satellite pictures](docs/images/home.jpg)

![Forty years of one field: the river takes it by 2012 and gives it back by 2018](docs/images/film.gif)

## Why it matters

When a river swallows a farm, the law in many places asks how and when it happened.

- **United States:** if the river wears the bank away, the boundary moves with it, even when the bank falls in fast. If the river leaves its bed and cuts a new one, the boundary stays ([Oklahoma v. Texas, 1922](https://www.govinfo.gov/content/pkg/USREPORTS-260/pdf/USREPORTS-260-606.pdf)).
- **Bangladesh:** land taken after 13 July 1994 stays the owner's if it returns in the same place within 30 years ([section 86](https://bdlaws.minlaw.gov.bd/act-print-241/section-print-7064.html)). In [one case](https://supremecourt.gov.bd/resources/documents/2102331_CR_998_2022.pdf) the two sides were 40 years apart on the date.
- **Spain:** if a navigable river opens a new bed across private land, the owner gets the land back whenever the water leaves it dry again ([Código Civil, article 372](https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763)).

The rules for Brazil, Canada, India (the Bengal regulation of 1825) and the Philippines are also included, each with its source. Anywhere else, the page gives the dates and says that it has no rule on file.

## What you can do with it

- **Guess first.** See one field in its first picture, pick the year in which the river will take it, and watch what really happened.
- **Drag the square.** One reading covers 3.6 km around the field, so every place in the picture already has its forty years.
- **See the whole bank.** All the land the river took, and all it gave back, year by year in hectares.
- **Try your own river.** Search for a town, use your phone's position, or tap the map. A fresh field took 10 to 40 seconds in our tests, and a first answer shows after a few.
- **Take it away.** A letter to a land office in English, Bangla or Spanish, a page of evidence, a link and a table of every reading.

## Try it

You need Node 20.11 or newer. There is nothing to install and no key.

    npm start      # then open http://localhost:8123
    npm test       # 39 tests, including about 8,000 random cases
    npm run field -- 24.1727 89.7928

The four examples open at once from pictures saved in `examples/`. The answer is worked out again from those pictures by the same code, and "Read them again live" fetches them fresh from the archive. To save them again, run `npm start` and open http://localhost:8123/tools/examples.html. The river on the first screen comes from `examples/river.json`, which `node tools/river.js` reads from the archive.

## How it works

![Diagram: mark a field, get one picture a year, read land or water, fit a history, test it, then give two dates or no date](docs/images/how.png)

1. **Find the season.** Rivers are wider in flood, so it compares only the same three months of each year, chosen by which months give the most clear years.
2. **Read each year.** Water reflects green light and absorbs short infrared. Cloud, shadow and snow are left out. So are pictures that the archive marks as Tier 2, because they can lie far from where they belong.
3. **Fit the history.** It finds the best-fitting order of land and water, with a price on every change, so one odd picture is not a flood of false dates.
4. **Give two dates, not one.** The answer is the last clear picture before and the first clear picture after.
5. **Find the water that took the field.** Only water joined to the field afterwards counts, so a pond or a side channel on the other side does not. If that water does not reach the edge of the picture, it is not called a river.
6. **Check the ground in between.** From each direction where that water already was, it looks at the land between it and the field. If wide water now runs all the way, the river washed the bank away. If the old river is still in its place and the land in between still stands, it cut a new bed. Anything else is "cannot tell".
7. **Refuse when unsure.** It moves the field one pixel each way. If the date changes, it gives no date. It also refuses when the field is half land and half water for many years, as dark city roofs can be.

## How well it works

- **Dates:** on a 14 by 15 km reach of the Jamuna, the date engine was run on two different satellites, Landsat and Sentinel-2, for the winters 2017 to 2026, in blocks of about one hectare. For the land that both call lost, they gave the same winter for 90.6% of it and were within one winter for 96.3%. They agreed on *whether* land was lost in 78.5% of cases, which is one reason the page refuses so often.
- **Dragging:** a dragged square gave the same answer as a fresh reading at 15 of 16 places. At the other, the year of return differed ([results](results/moved-square.txt)).
- **Places where no river moved:** at 16 places (eleven city spots, a forest, a mountain valley, a lava field, rice fields and a reservoir) it gave no false date ([results](results/dry-places.txt)). An earlier version did, in Paris, and that is why the last rule in step 7 exists. A simple rule that takes the first wet year, with the same pictures, gave a false date at 7 of the 16 ([results](results/simple-rule.txt)).
- **Washed away or new bed:** checked on the pictures of 40 fields on four rivers, one at a time, by an AI assistant. The page gave a full answer for 15, and none of those was wrong. For 15 it said that it cannot tell how the river came, and for 10 it gave no date. The details, and what the check does not show, are in [docs/checked-by-eye.md](docs/checked-by-eye.md).

## Limits

- It never says who owns land, and cannot know that the marked place is your plot.
- A pixel is 30 metres, so the smallest field is 90 metres square.
- One picture a year cannot show how fast a single day was.
- In braided rivers, a channel that moves sideways can look like a new channel. The page then says it cannot tell.
- It cannot tell a river from a lake or the sea that fills the picture.
- No court or land office has reviewed it.
- The Bangla and Spanish letters were translated with the help of AI.

## Privacy

There is no server, account, cookie or tracking. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Credits

Landsat pictures courtesy of the U.S. Geological Survey, read through Microsoft Planetary Computer. Map: Sentinel-2 cloudless 2023 by EOX IT Services (contains modified Copernicus Sentinel data, CC BY-NC-SA 4.0), with names from OpenStreetMap contributors. Place search by Open-Meteo, country lookup by OpenStreetMap Nominatim. MIT licence.
