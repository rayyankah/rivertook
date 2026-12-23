# When the River Moved

Mark a field beside any river. The page reads free satellite pictures going back to the 1980s and shows when the river took the field, when it gave it back, and whether it washed the bank away or cut a new bed.

![The page: four example fields, and the film of the Jamuna field in the year the river took it](docs/images/page.png)

## Why it matters

When a river swallows a farm, the law in many places asks how and when it happened.

- **United States:** if the river wears the bank away, the boundary moves with it, even when the bank falls in fast. If the river leaves its bed and cuts a new one, the boundary stays ([Oklahoma v. Texas, 1922](https://www.govinfo.gov/content/pkg/USREPORTS-260/pdf/USREPORTS-260-606.pdf)).
- **Bangladesh:** land taken after 13 July 1994 stays the owner's if it returns in the same place within 30 years ([section 86](https://bdlaws.minlaw.gov.bd/act-print-241/section-print-7064.html)). In [one case](https://supremecourt.gov.bd/resources/documents/2102331_CR_998_2022.pdf) the two sides were 40 years apart on the date.

The rules for Canada and the Philippines are also included. Anywhere else, the page gives the dates and says that it has no rule on file.

## Try it

You need Node 20.11 or newer. There is nothing to install and no key.

    npm start      # then open http://localhost:8123
    npm test       # 24 tests, including about 8,000 random cases
    npm run field -- 24.1727 89.7928

The four examples at the top of the page open at once from pictures saved in `examples/`. The answer is worked out again from those pictures by the same code, and "Read them again live" fetches them fresh from the archive. To save them again, run `npm start` and open http://localhost:8123/tools/examples.html.

## How it works

1. **Find the season.** Rivers are wider in flood, so it compares only the same three months of each year, chosen by which months give the most clear years.
2. **Read each year.** Water reflects green light and absorbs short infrared. Cloud, shadow and snow are left out.
3. **Fit the history.** It finds the best-fitting order of land and water, with a price on every change, so one odd picture is not a flood of false dates.
4. **Give two dates, not one.** The answer is the last clear picture before and the first clear picture after.
5. **Find the water that took the field.** Only water joined to the field afterwards counts, so a pond or a side channel on the other side does not. If that water does not reach the edge of the picture, it is not called a river.
6. **Check the ground in between.** From each direction where that water already was, it looks at the land between it and the field. If wide water now runs all the way, the river washed the bank away. If the old river is still in its place and the land in between still stands, it cut a new bed. Anything else is "cannot tell".
7. **Refuse when unsure.** It moves the field one pixel each way. If the date changes, it gives no date.

## How well it works

- **Dates:** on a 14 by 15 km reach of the Jamuna, the date engine was run on two different satellites, Landsat and Sentinel-2, for the winters 2017 to 2026, in blocks of about one hectare. For the land that both call lost, they gave the same winter for 90.6% of it and were within one winter for 96.3%. They agreed on *whether* land was lost in 78.5% of cases, which is one reason the page refuses so often.
- **Washed away or new bed:** checked by eye on 40 fields on five rivers. The final rule made no wrong confident claim on any of them, and said "cannot tell" on 18. The details, and what the check does not show, are in [docs/checked-by-eye.md](docs/checked-by-eye.md).

## Limits

- It never says who owns land, and cannot know that the marked place is your plot.
- A pixel is 30 metres, so the smallest field is 90 metres square.
- One picture a year cannot show how fast a single day was.
- In braided rivers, a channel that moves sideways can look like a new channel. The page then says it cannot tell.
- No court or land office has reviewed it.

## Credits

Landsat pictures courtesy of the U.S. Geological Survey, read through Microsoft Planetary Computer. Map: Sentinel-2 cloudless 2023 by EOX IT Services (contains modified Copernicus Sentinel data, CC BY-NC-SA 4.0), with names from OpenStreetMap contributors. Place search by Open-Meteo, country lookup by OpenStreetMap Nominatim. Built with the help of the AI coding assistants Claude Code and Kiro. MIT licence.
