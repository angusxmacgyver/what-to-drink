# What To Drink

A laptop-first web app for a personal whisky cellar. It keeps the bottles still on hand, and it can ask for one to walk to.

Guests can browse what is still available, look at the cellar as a whole, and pick a bottle. The owner can import a workbook, add or edit bottles, and send finished ones to the Graveyard.

Live at https://what-to-drink.max-krueger.workers.dev/. A push to `main` deploys.

## What you can do

**The Library** is every bottle that is still available, and the app opens on it. Bottles of the same expression are grouped, with a stock count. List and grid show the same groups. Search and filters narrow the list. Opening a row shows that expression in place.

**Pick** is a button in the Library's filter drawer. It chooses one physical bottle to walk to, from the bottles the filters leave showing: at the House, unless Place is set to the Apartment. The Library scrolls to that bottle and opens it, marked "Your dram". The pick does not change the bottle. A checkbox beside it, I feel fancy, sends the next pick through a separate wheel, which hands its bottle back to the Library.

**Graveyard** is finished bottles. Browse only. They are not in the Library, so they are never picked.

**Analytics** is a picture of the cellar, counted by physical bottle. It follows imports and owner edits. It ends with Recently poured, the latest 25 drams.

**Flavor** is how the cellar tastes. It names the two most common Families and the rarest, each with its Share, over the Cellar wheel: the whole Flavor Wheel, with each Family in its own color and the parts outside it shaded by how many bottles carry them. Choosing a part lists the expressions behind it, open ones first, and where they sit. On a Phone the wheel leaves out the Descriptors, and lists them under it instead.

Flavor can also show one Producer, or only the open bottles. With a Producer picked, a sentence says what it has more and less of than the cellar, and Vs cellar colors only the parts it has more of.

The owner unlocks with the lock beside the theme switch. Pour This Dram, on an Open bottle's line in the Library, records a dram from it. Bottle Management can replace the cellar from a workbook or a downloaded bottles.json, add bottles from a workbook, add or edit one bottle, mark one open, or kill one into the Graveyard. Those writes go to the shared catalog, so another device sees them on the next load.

Scotch Malt Whisky Society bottles are ordinary bottles after import. The SMWS sheet is only a capture format.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` has no API. It shows the bundled catalog, and owner edits fail. For the API and a local database:

```bash
npm run build && npx wrangler dev
```

Add `--remote` to use the production database.

The owner PIN is the Worker secret `OWNER_PIN`. See `.dev.vars.example`. The local default is `cellar`. Copy that file to `.dev.vars` for `wrangler dev`.

```bash
npm test
npm run ingest
```

`npm run ingest` rebuilds `data/bottles.json` from an Excel export. Loading that file into the database replaces every bottle:

```bash
npm run seed:sql
npx wrangler d1 execute what-to-drink --remote --file=./data/seed.sql
```

Work that is not built yet is listed in [PROJECT.md](PROJECT.md).

## Timeline

What shipped, newest first. Each entry is the date the work landed on `main`.

- **29 Dec 2026:** The Graveyard marks the bottle the newest dram emptied, when that dram was a kill shot, with Last Poured on that row. A later dram clears it, and the Kill shot mark stays. ([#180](https://github.com/angusxmacgyver/what-to-drink/issues/180))
- **29 Dec 2026:** The Library Grid marks the same Last Poured expression as the List, with a diagonal sash reading "Last poured" on that expression's card and on its Phone tile. ([#179](https://github.com/angusxmacgyver/what-to-drink/issues/179))
- **29 Dec 2026:** The Library List marks the expression that gave the newest dram with Last Poured, a sash reading "Last poured" on the right of its row and of a Phone List row, while any bottle of that expression remains. ([#178](https://github.com/angusxmacgyver/what-to-drink/issues/178))
- **28 Dec 2026:** The owner can revive a Graveyard bottle from its entry after one confirmation: it returns to The Library as Open with its drams, and its kill shot becomes an ordinary dram. ([#51](https://github.com/angusxmacgyver/what-to-drink/issues/51))
- **28 Dec 2026:** An Edit, a Kill or Mark open sends only what changed, so a page left open for days no longer overwrites another device's changes, and after a save the page catches up with the shared cellar. ([#163](https://github.com/angusxmacgyver/what-to-drink/issues/163))
- **27 Dec 2026:** A kill shot shows as a burst, a bottle breaking in a crosshair: on the Recently poured line that emptied its bottle, and with the words "Kill shot" on that bottle's Graveyard row and in its Detail. ([#45](https://github.com/angusxmacgyver/what-to-drink/issues/45))
- **27 Dec 2026:** Analytics ends with Recently poured: the latest 25 drams from the shared cellar, newest first, each with its bottle, where it sits and when it was poured, for bottles in the Graveyard too. ([#38](https://github.com/angusxmacgyver/what-to-drink/issues/38))
- **26 Dec 2026:** Add bottle always opens a blank form, so pressing it during an Edit adds a new bottle instead of overwriting the one being edited. ([#165](https://github.com/angusxmacgyver/what-to-drink/issues/165))
- **26 Dec 2026:** Saving an Edit changes only what the owner changed, and a Kill, an Edit or an import starts from the newest cellar on the page, so a change from another device that arrived meanwhile is kept. ([#161](https://github.com/angusxmacgyver/what-to-drink/issues/161))
- **26 Dec 2026:** A dram, kill shot, Kill, Edit or other change made while the app is still loading stays on screen and in this browser, instead of disappearing until a reload when the shared cellar answers late. ([#158](https://github.com/angusxmacgyver/what-to-drink/issues/158))
- **25 Dec 2026:** The Pour This Dram confirmation has a Kill shot checkbox: checked, that dram is recorded as the kill shot, and its bottle moves to the Graveyard with its drams and that day as its date finished. ([#39](https://github.com/angusxmacgyver/what-to-drink/issues/39))
- **25 Dec 2026:** The owner can record a dram with Pour This Dram on any Open bottle in the Detail, after a confirmation. Everyone sees each Open bottle's own dram count, and "Your dram" marks the Pick's own line. ([#37](https://github.com/angusxmacgyver/what-to-drink/issues/37))
- **25 Dec 2026:** Date finished is the calendar day on the device that recorded the Kill, so an evening Kill in the US no longer lands in the Graveyard dated the next day. ([#153](https://github.com/angusxmacgyver/what-to-drink/issues/153))
- **25 Dec 2026:** An expression's Detail shows its Hero bottle, the open or most recently changed one, and keeps its other bottles behind a caret that counts them and that a Pick among them opens. ([#98](https://github.com/angusxmacgyver/what-to-drink/issues/98))
- **25 Dec 2026:** The Flavor screen can show one Producer or only open bottles, and Vs cellar colors the Cellar wheel by where that Producer's Share is above the cellar's, with a sentence that says the same in words. ([#147](https://github.com/angusxmacgyver/what-to-drink/issues/147))
- **25 Dec 2026:** The new Flavor screen draws the Cellar wheel, which shades the Flavor Wheel by each part's Share of the cellar and lists the expressions behind a chosen one, and replaces the Palate word cloud in Analytics. ([#146](https://github.com/angusxmacgyver/what-to-drink/issues/146))
- **24 Dec 2026:** Clearing the search or all filters holds your place in the Library: an open Detail in view stays where it is, or else the first expression below the Distillery banner does. ([#143](https://github.com/angusxmacgyver/what-to-drink/issues/143))
- **24 Dec 2026:** The Library bar has a search box in place of its filter chips: the same search as the drawer's, with a clear button, so a bottle can be found from anywhere in the Library. ([#139](https://github.com/angusxmacgyver/what-to-drink/issues/139))
- **24 Dec 2026:** The app has a new dark and light look: stencilled Distillery banners, each row led by its Flavor Wheel's Wheel picture, and on a Phone a Pinned line that holds an open expression under its banner. ([#122](https://github.com/angusxmacgyver/what-to-drink/issues/122))
- **16 Dec 2026:** On a phone's narrow screen the Library's List shows one line per expression and Grid a Wheel picture mosaic, and an open expression and the Pick hold their place when the window crosses the breakpoint. ([#107](https://github.com/angusxmacgyver/what-to-drink/issues/107))
- **14 Dec 2026:** An opened Library expression reads in order: its Region and casks line, the flavor, Tasting notes, Notes, the Society's vintage and listing, then an always-listed Bottles list. ([#96](https://github.com/angusxmacgyver/what-to-drink/issues/96))
- **14 Dec 2026:** Every bottle remembers when it was last changed: the Worker stamps `updatedAt` on save, merge-import, and replace, the app stamps its own copy on save, open, and kill, and an old catalog reads as no known time. ([#97](https://github.com/angusxmacgyver/what-to-drink/issues/97))
- **7 Dec 2026:** The Library header stays pinned and shrinks as you scroll, its Filters pill counts the applied filters, and once the header scrolls away a floating Applied bar shows them as removable chips with Pick from N. ([#53](https://github.com/angusxmacgyver/what-to-drink/issues/53))
- **7 Dec 2026:** The Library drawer drops its Match exactly switch, so choices within a filter category are always alternatives; a fancy round-trip staged with it on still restores. ([#85](https://github.com/angusxmacgyver/what-to-drink/issues/85))
- **6 Dec 2026:** The Library drawer drops its Country filter and keeps Region, which already names the country; a bottle still shows its Country. ([#54](https://github.com/angusxmacgyver/what-to-drink/issues/54))
- **6 Dec 2026:** Flavor Families and Sub-Characteristics leave the app, so bottles carry only Families, Subgroups, and Descriptors from the Flavor Wheel; the Analytics peat donut and headline count the Peaty Family. ([#62](https://github.com/angusxmacgyver/what-to-drink/issues/62))
- **2 Dec 2026:** The Analytics flavor radar draws its Family spokes in the Wheel picture's order, clockwise from the top, with a Family the picture does not name last, so each Family sits where it does on the Wheel picture. ([#72](https://github.com/angusxmacgyver/what-to-drink/issues/72))
- **2 Dec 2026:** A Library grid card shows a Wheel picture on its right in place of its Family dots, with the title across the card and a picked card's "Your dram" and "Bottle is at" lines at full width. ([#76](https://github.com/angusxmacgyver/what-to-drink/issues/76))
- **30 Nov 2026:** An opened Graveyard bottle shows its Characteristics on the left and a large Wheel picture on the right, with each Family's name curved along the wheel's edge, and no Families chips, the same flavor section as an opened Library expression. ([#71](https://github.com/angusxmacgyver/what-to-drink/issues/71))
- **30 Nov 2026:** An opened Library expression shows its Characteristics on the left and a large Wheel picture on the right, with each Family's name curved along its edge; on a narrow screen the wheel stacks above. ([#70](https://github.com/angusxmacgyver/what-to-drink/issues/70))
- **30 Nov 2026:** Each collapsed Library list row shows a Wheel picture of its bottle, with every Family drawn faintly and each one the bottle carries filled by its Family strength; clicking it opens the row. ([#69](https://github.com/angusxmacgyver/what-to-drink/issues/69))
- **30 Nov 2026:** The flavor radar's axes are the Flavor Wheel's Families, each in its own color, and the palate cloud is built from Descriptors under their Family; a bottle with no Family or Descriptor is left out. ([#61](https://github.com/angusxmacgyver/what-to-drink/issues/61))
- **17 Nov 2026:** The owner form edits a bottle's Family, Subgroup, and Descriptor from the Flavor Wheel, offering each level under the picked parents and keeping a stray term until the owner removes it. ([#60](https://github.com/angusxmacgyver/what-to-drink/issues/60))
- **17 Nov 2026:** The Library drawer filters by Family, then Subgroup, then Descriptor, listing each level only under the picked parents, and text search also matches a Descriptor. ([#59](https://github.com/angusxmacgyver/what-to-drink/issues/59))
- **16 Nov 2026:** Confirming "Add bottles from a workbook" replaces the Flavor Wheel on every device with the workbook's Wheel Glossary tab, and a workbook without that tab, or a cancelled add, leaves the Flavor Wheel as it was. ([#58](https://github.com/angusxmacgyver/what-to-drink/issues/58))
- **16 Nov 2026:** `npm run ingest` and the "Add bottles from a workbook" preview show a Wheel report of Glossary problems and stray terms, without ever stopping the import. ([#57](https://github.com/angusxmacgyver/what-to-drink/issues/57))
- **16 Nov 2026:** Bottles show their Families, Subgroups, and Descriptors from the workbook's Wheel columns in place of Flavor Families and Sub-Characteristics, each in its Family's color; a term off the Flavor Wheel keeps its own spelling and shows neutral. ([#56](https://github.com/angusxmacgyver/what-to-drink/issues/56))
- **16 Nov 2026:** The Flavor Wheel travels with the cellar: the importer reads it from the workbook's Wheel Glossary tab, Download bottles.json carries it, and a full replace restores it. ([#55](https://github.com/angusxmacgyver/what-to-drink/issues/55))
- **13 Nov 2026:** Graveyard bottles keep their drams: a Kill keeps the dram list, and Download bottles.json and a full replace carry it. ([#50](https://github.com/angusxmacgyver/what-to-drink/issues/50))
- **12 Nov 2026:** I feel fancy draws the same way a Pick does: the fancy wheel never lands on a backup while its expression has an open bottle showing. ([#48](https://github.com/angusxmacgyver/what-to-drink/issues/48))
- **12 Nov 2026:** The Library drawer has a Pick modifiers section with Favor last third, which gives each last-third bottle three tickets to every other bottle's one and also weights the fancy wheel. ([#44](https://github.com/angusxmacgyver/what-to-drink/issues/44))
- **12 Nov 2026:** The Library's Status filters offer Last third, with a live count. It narrows whatever else is picked, so Islay plus Last third shows last-third Islay bottles, it shows in the Applied tray, and a Pick draws only from the bottles it leaves showing. ([#43](https://github.com/angusxmacgyver/what-to-drink/issues/43))
- **11 Nov 2026:** A replace that would clear dram history asks for two confirmations, both saying dram counts are cleared. ([#36](https://github.com/angusxmacgyver/what-to-drink/issues/36))
- **11 Nov 2026:** The catalog round-trips its dram history: Download bottles.json carries drams, last third, kill shots, and Recently poured, and a full replace restores them onto the same bottle ids. ([#35](https://github.com/angusxmacgyver/what-to-drink/issues/35))
- **11 Nov 2026:** Text search matches primary-cask and secondary-cask tags, but not Notes. ([#13](https://github.com/angusxmacgyver/what-to-drink/issues/13))
- **30 Oct 2026:** The Pick a Dram screen is retired. The Library is the only screen for the cellar, and the Pick lives in its filter drawer (ADR 0002). ([#18](https://github.com/angusxmacgyver/what-to-drink/issues/18), [#27](https://github.com/angusxmacgyver/what-to-drink/issues/27))
- **29 Oct 2026:** I feel fancy spins the fancy wheel from the Library drawer, and the wheel hands its bottle back to the Library. ([#26](https://github.com/angusxmacgyver/what-to-drink/issues/26))
- **29 Oct 2026:** A Pick lasts for the visit. The app opens on the Library, and the Pick is made only from its drawer. ([#24](https://github.com/angusxmacgyver/what-to-drink/issues/24), [#25](https://github.com/angusxmacgyver/what-to-drink/issues/25))
- **28 Oct 2026:** Pick a dram from the Library drawer. The Library scrolls to the picked bottle, pulses it, and opens it. ([#23](https://github.com/angusxmacgyver/what-to-drink/issues/23))
- **28 Oct 2026:** The Library drawer guides filtering with live counts, a flag on the filter that hides the most bottles, and a way back from an empty result. ([#22](https://github.com/angusxmacgyver/what-to-drink/issues/22))
- **28 Oct 2026:** A Match exactly switch in the Library drawer. ([#21](https://github.com/angusxmacgyver/what-to-drink/issues/21))
- **28 Oct 2026:** A Place filter on the Library, for the House or the Apartment. ([#20](https://github.com/angusxmacgyver/what-to-drink/issues/20))
- **21 Oct 2026:** Primary cask and secondary cask are read from the workbook, shown on a bottle's detail, and edited in the owner form. ([#11](https://github.com/angusxmacgyver/what-to-drink/issues/11))
- **20 Oct 2026:** Library filters and Pick criteria are kept separate for one visit (ADR 0001, later replaced by ADR 0002). ([#7](https://github.com/angusxmacgyver/what-to-drink/issues/7), [#8](https://github.com/angusxmacgyver/what-to-drink/issues/8))
- **14 Oct 2026:** The fancy wheel easter egg (I feel fancy) on Pick a Dram, and pours grouped by distillery.
- **12 Oct 2026:** The Library is grouped by distillery. SMWS themes get their own palettes, themes and flavor families are ordered by flavor, and open cards group their characteristics.
- **9 Oct 2026:** Pick a Dram is rebuilt around a sliding filter drawer: live option counts, a removable tray of applied filters, undo for the last selection, matches as cards, a bottle dialog, and a selection remembered on this device. A pour walks to the open bottle of its expression.
- **8 Oct 2026:** Age and ABV filters are histograms, built from the bottles every other filter leaves.
- **7 Oct 2026:** The Library shows one detail per expression and adds a card grid beside the list. It remembers which one you chose.
- **7 Oct 2026:** Kill, merge-import, replacing the cellar, and overwriting a bottle each ask for confirmation.
- **6 Oct 2026:** The Worker checks the owner PIN. A lock glyph replaces the owner login and opens Bottle Management.
- **5 Oct 2026:** The catalog lives in D1 behind a Worker API. Owner changes are saved per bottle, so another device sees them. ([PR #6](https://github.com/angusxmacgyver/what-to-drink/pull/6))
- **30 Sep 2026:** Merge-import adds bottles from a workbook without a full replace. ([PR #5](https://github.com/angusxmacgyver/what-to-drink/pull/5))
- **30 Sep 2026:** Each flavor family has its own color, and sub-characteristics sit under the family that owns them. ([PR #1](https://github.com/angusxmacgyver/what-to-drink/pull/1), [PR #2](https://github.com/angusxmacgyver/what-to-drink/pull/2), [PR #3](https://github.com/angusxmacgyver/what-to-drink/pull/3))
- **29 Sep 2026:** The Analytics screen: headline numbers, the shelf, region, producer, age, and ABV bars, a smoke donut, a flavor radar, and a palate cloud. The app deploys on Cloudflare Workers.
- **29 Sep 2026:** A light and dark theme toggle that remembers your choice, chip filters with a distillery typeahead, and an Open/Closed status filter.
- **23 Sep 2026:** The first version: the Library, Pick a Dram, and the Graveyard.
