# When the River Moved

Mark a field beside any river. The page reads free satellite pictures going back to the 1980s and shows when the river took the field, when it gave it back, and whether it washed the bank away or cut a new bed.

## Why it matters

When a river swallows a farm, the law in many places asks how and when it happened.

- **United States:** if the river wears the bank away, the boundary moves with it, even when the bank falls in fast. If the river leaves its bed and cuts a new one, the boundary stays ([Oklahoma v. Texas, 1922](https://www.govinfo.gov/content/pkg/USREPORTS-260/pdf/USREPORTS-260-606.pdf)).
- **Bangladesh:** land taken after 13 July 1994 stays the owner's if it returns in the same place within 30 years ([section 86](https://bdlaws.minlaw.gov.bd/act-print-241/section-print-7064.html)). In [one case](https://supremecourt.gov.bd/resources/documents/2102331_CR_998_2022.pdf) the two sides were 40 years apart on the date.

The rules for Canada and the Philippines are also included. Anywhere else, the page gives the dates and says that it has no rule on file.

## Try it

You need Node 20.11 or newer. There is nothing to install and no key.

    npm start      # then open http://localhost:8123
    npm test       # 15 tests
    npm run field -- 24.1727 89.7928

## How it works

1. **Find the season.** Rivers are wider in flood, so it compares only the same three months of each year, chosen by which months give the most clear years.
2. **Read each year.** Water reflects green light and absorbs short infrared. Cloud, shadow and snow are left out.
3. **Fit the history.** It finds the best-fitting order of land and water, with a price on every change, so one odd picture is not a flood of false dates.
4. **Give two dates, not one.** The answer is the last clear picture before and the first clear picture after.
5. **Check the ground in between.** If the land between the old river and the field still stands, the river cut a new bed.
6. **Refuse when unsure.** It moves the field one pixel each way. If the date changes, it gives no date.

## Limits

- It never says who owns land, and cannot know that the marked place is your plot.
- A pixel is 30 metres, so the smallest field is 90 metres square.
- One picture a year cannot show how fast a single day was.
- Flooded farmland can look like a river.
- No court or land office has reviewed it.

## Credits

Landsat pictures courtesy of the U.S. Geological Survey, read through Microsoft Planetary Computer. Map tiles by OpenStreetMap contributors. Built with Claude Code. MIT licence.
