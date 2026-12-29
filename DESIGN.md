# Design system: What To Drink

**Status: approved 23 Dec 2026, and built on `feat/reskin`.** #137 added the decisions the build settled and the [Checked](#checked) section. The two reduced items in Checked (#12 and #15) are accepted under Known and accepted.

- **Map:** [Reskin What To Drink](https://github.com/angusxmacgyver/what-to-drink/issues/111)
- **Approved prototype:** branch `prototype/reskin-direction`, `/?variant=5&type=F&chars=F&controls=B&space=A`, with `&theme=dark` or `&theme=light`. It is throwaway: build from this document and use the prototype to see the result.
- **Terms** are from `GLOSSARY.md`.

## Principles

- **One identity, two themes.** Dark leads: charcoal and gold. Light is white and deep green.
- **The look is an Islay label:** serif names, a double rule, stencilled distillery banners, and the Wheel picture leading each row.
- **Green acts.** The main action is always a solid green button, and the only large solid green in dark. Flavor greens appear only as thin bars, dots and Wheel slices.
- **Color never works alone.** A Profile's color always appears with its name.
- **Nothing moves on a tap or a count change.** Controls reserve the width they need and never change text weight.
- **Density holds.** A screen shows about as many bottles as it did before the reskin.
- **WCAG AA in both themes:** 4.5:1 for text, 3:1 for large text and for the edges or fills that identify controls.
- **Not used:** brown, cream, terracotta, Fraunces, and pills as the default shape.

The reskin may rearrange a screen. It doesn't change what a screen shows or does, apart from the [pinned line](#pinned-line-on-phones).

## Color

| Role | Dark | Light |
|---|---|---|
| Page | `#1c1c1c` | `#ffffff` |
| Raised | `#292928` | `#e8f0ea` |
| Hover | `#333331` | `#d9e6dd` |
| Row hover | `#242423` | `#eef4f0` |
| Text | `#f2f1ee` | `#0a1f15` |
| Muted text | `#b9b6ae` | `#44584d` |
| Quiet text: placeholders, disabled | `#a5a29a` | `#50645a` |
| Identity, labels and the brand | `#c9a968` | `#0b4a2f` |
| Text on Identity | `#0c1a0e` | `#ffffff` |
| Hairlines | `#3d3c39` | `#c3d3c8` |
| Control edges | `#8c8a82` | `#5f7a6c` |
| Distillery banner | `#292928` | `#0b4a2f` |
| Distillery name | `#d9bf87` | `#ffffff` |
| Banner counts | `#b9b6ae` | `#c7dccf` |
| Main button | `#1fb25a` | `#006b4f` |
| Main button, hover | `#45c878` | `#00523c` |
| Text on it | `#0c1a0e` | `#ffffff` |
| Selected | `#f2f1ee` | `#0a1f15` |
| Text on Selected | `#1c1c1c` | `#ffffff` |
| Danger edge | `#e5534b` | `#b42318` |
| Danger text | `#ff9d94` | `#b42318` |
| Focus ring | `#e3c98f` | `#0a1f15` |

**Selected** is for the List/Grid switch, the Filters count and checkboxes. Chips have their own selected look, under [Controls](#controls).

### Family colors

| Wheel color | Dark | Light |
|---|---|---|
| Yellow | `#e0c04a` | `#6b5900` |
| Orange | `#f0934a` | `#97450f` |
| Violet | `#b79bf5` | `#5b37a6` |
| Green | `#7cc254` | `#33641a` |
| Blue | `#6db0f2` | `#1d5a96` |
| Grey | `#a9b4ba` | `#4f595e` |
| Brown | `#cf9c69` | `#6f451c` |
| Red | `#f58079` | `#a12428` |

Family names on a lit Wheel band are `#111814` in dark and `#ffffff` in light. On an unlit band, which is drawn at 26% opacity, they use the Text color.

**Names on the Cellar wheel are an exception:** pure black `#000000` or pure white `#ffffff`, whichever reads better on that wedge. The Text and on-wheel colors drop to about 4:1 on some half-strength fills. Black or white is always at least 4.5:1.

**Profile colors don't change.** They stay as they are in the app today, the same in both themes.

## Type

Three open-license fonts, all served from the app. The prototype still loads them from Google Fonts.

| Role | Font |
|---|---|
| Distillery names | Big Shoulders Stencil, 800, line height 0.95 |
| Titles and the brand | Source Serif 4, 600, upright |
| Expression names | Source Serif 4, 600, italic, normal case |
| Tasting notes and Notes | Source Serif 4, 400, line height 1.5, at most 76 characters a line |
| Everything else | Hanken Grotesk: 400 text, 500 controls, 600 labels |

| Size | Used for |
|---|---|
| 14 | Facts on cards and phones, tags, labels, counts, phone Grid names, navigation up to 365px wide |
| 16 | Buttons, navigation, inputs, chips; Profile, Age and ABV in laptop and iPad rows; Region and casks in the Detail |
| 18 | Expression names, notes, scrolled page title on phones |
| 24 | Brand, scrolled page title, distillery names on iPad and phone, and in the Graveyard at every width |
| 32 | Distillery names on laptop, drawer heading, page title on phones |
| 52 | Page title on laptop and iPad |

- Labels are sentence case, never uppercase or letter-spaced.
- Numbers in rows and counts are tabular, so they line up.
- Wheel and chart lettering scales with its picture and sits outside the scale. So do the Last Poured words when a row or a Phone tile is too short for the label size: they shrink until they fit.

## Space and shape

- **Spacing scale:** 4, 8, 12, 16, 24, 32. The prototype still has a few gaps of 5, 6, 10, 14, 20 and 22px in the page header, filter drawer and row facts. The build moves each to the nearest step, rounding down on ties. Padding inside chips and tags stays as the prototype has it. Chart bars sit outside the scale: the drawer's Age and ABV bars are 2px apart, and the segments of an Analytics stacked bar 3px.
- **Gaps a builder keeps:** a chip's label and its count are 4px apart. The prototype pads the List/Grid switch's buttons 6px by 14px; the build moves that to the nearest steps, 4px by 12px. A 2px text gap moves to 4px: under a card's title and its facts, under a List name, and inside the stock badge, above and below. Chart bars stay at 2px and 3px.
- **Spacing exceptions:**
  - The `.chipset-clear` button has a -10px margin above and below. It fits a 44px target into a 24px line, so showing it moves nothing.
  - The page (`.app`) has 80px of room at its foot.
  - The List has 88px of room under it, for the Library bar.
  - The List/Grid switch's buttons have a -1px margin above and below, so they sit over the switch's border.
  - The scrolling boxes around controls (`.drawer .applied-chips` and `.drawer-body`) have a -5px margin and 5px padding. That is the 3px focus ring plus its 2px offset, so a ring isn't clipped.
  - The Library bar's search box has 44px of room on its right for its clear button, there with or without text.
  - An opened List row has room for the Wheel: its name and Detail are inset by the Wheel's width, so they hold still.
- **Corners:** 4px on controls and cards, 2px on Characteristics tags, square on banners and the Library bar.
- **Double rule:** 4px, in the Identity color. It belongs to distillery banners and the Library bar.
- **Page:** at most 1200px wide.

| Width | Layout |
|---|---|
| Up to 640 | Phone |
| 641–740 | Banner across the top; row facts on a second line, with the Profile before the Age |
| 741–960 | iPad upright: banner across the top; row facts on one line |
| 961 and up | Banner at the side |
| 1240 and up | The Detail also groups Characteristics into Family blocks |

## Components

### Distillery banner

- Filled at every width. It stays in view while its bottles pass, until the next distillery pushes it out.
- **Up to 960px:** across the top at full width, name on the left and counts on the right, with the double rule along its foot.
- **Above 960px:** 206px wide at the side and as tall as its name, not the group. The double rule runs down the left of the bottles.

### List rows

- The Wheel leads: 72px on laptop, 68px from 641 to 960px, 38px on phones.
- **Laptop and iPad upright:** name, Profile, Age, ABV and stock share one line. Characteristics sit 8px below, beside the Wheel.
- **Phone:** the name with its facts under it. Rows are at least 56px tall, and names wrap rather than truncate.
- A Profile is its name with a 4px bar of its color on the left. A bottle with no Profile has a neutral bar in Control edge.
- Rows hide the word "Characteristics" by eye and keep it for screen readers. The Detail shows it.

### Cards and the Grid

- Cards have a Control edge border and 12px padding. The open card has an Identity border.
- The Wheel is 76px, or 56px when the card is 250px wide or less.
- The Wheel and the details center on each other at the foot of the card, so a wrapped title moves neither.
- **Phone Grid:** three across with 8px gaps, each name under a 72px Wheel, in Source Serif 4 at 14px.

### Characteristics

- **Two-part tag**, for rows on laptop and iPad and for the Detail on iPad and phone: a 3px edge in the Family's color, the Subgroup name on a 26% tint, a 1px divider, then its Descriptors on an 11% tint.
- **Family block**, for the Detail from 1240px: one block per Family on a 13% tint with a single 3px edge. Its Subgroups run along the line inside.
- Tints mix the Family's color into the surface behind them.
- A stray term keeps the shape, in no Family's color, with its text in Muted text.

### Detail

- It sits on Raised. Each bottle's box in it is filled with Hover.
- An opened row's fill never shows beside the sticky Library header or banner.
- **Laptop and iPad:** Region, casks and Characteristics beside the Wheel, then Tasting notes above Notes at full width, then the rest. The Wheel's column is 280px on laptop and 230px on iPad.
- **Phone:** Region, casks and Profile, then the Wheel at up to 240px, Characteristics, Tasting notes, Notes and the rest.

### Pinned line on phones

This is new behavior, agreed in [Settle spacing, rows, cards and Detail](https://github.com/angusxmacgyver/what-to-drink/issues/118), so it needs code and tests as well as styles.

- While an expression's Detail is open, its line stays pinned under the distillery banner as the Detail scrolls. The banner can wrap to two lines, so the pinned position follows its real height.
- In the Grid, the Detail opens with that line, and the line shows the Pick's mark.
- Tapping the line collapses the Detail. If the row or tile had scrolled under the banner, it comes back to just below the banner; otherwise the page doesn't move. A tap on the tile or the Characteristics, and Escape, close it the same way.
- Opening an expression below an open one keeps the tapped row or tile where it was.

### Controls

- **Navigation:** no borders. A 3px underline in the Identity color marks the current screen.
- **Buttons:** four kinds: solid green, bordered, red-bordered for danger, and underlined text. 44px high, 4px corners. On a button, red means the action removes or overwrites something; elsewhere it marks an error or a [kill shot](#kill-shot). In a confirm dialog, Save, Unlock, Pour This Dram and "Add N bottles" are solid green; Pour This Dram turns red while its Kill shot checkbox is on; "Add bottles" is red only when the workbook also replaces the Flavor Wheel.
- **Icon buttons:** 44px square and bordered.
- **Filters:** a bordered button, 104px wide. When filters are applied, their count replaces the funnel, so the width holds.
- **List/Grid switch:** bordered. The current view is filled with Selected.
- **Inputs:** 44px high, Control edge border, Raised fill, 16px text.
- **Focus:** a 3px ring, offset 2px.
- **Chips, off:** 36px high, bordered, on Raised. One with a color carries a 6px bar of it on the left. Each reserves room for its count.
- **Chips, on:** a 3px inner border in the chip's own color over a 35% tint of it, with dark text in both themes. The tint mixes into `#f2f1ee` in dark and `#ffffff` in light. In light, a Control edge line stays outside the color.
- **Chips with no color, on:** a `#8a6a2c` border on `#f2f1ee` in dark, and `#0b4a2f` on `#bfd8c8` in light.
- **Filter drawer:** at most 460px wide. Applied filters sit in one line that fades where it continues, and it is the same height empty or full. When nothing matches, the Age and ABV charts stay, with empty bars, so nothing below them moves.
- **Library bar:** square, on Raised, with the double rule on top and a strong shadow. It holds a search box and the Pick. The box's clear button is an x inside its right end, 44px square with no border or fill, and shows only when there is text. While in use it sits 8px above a phone's keyboard, which Return, a Pick or a tap outside the bar puts away.

### Graveyard

The prototype breaks this screen, so build it from these rules and not from the prototype.

- It takes the system's fonts, colors and spacing, with sentence-case column labels.
- **Laptop and iPad:** its own columns for bottle, Age, ABV and Date finished, all inside the page edge.
- Distillery names are stencil, 24px at every width.
- **Phone:** the facts sit under the name. An opened row's hover reaches the screen's edges.
- An opened bottle uses the Detail above.
- Grouping, a Grid view and kill shots are not part of the reskin.

### Kill shot

Settled with the owner on 27 Dec 2026 (#45). The prototype is on the throwaway branch `prototype/kill-shot`, which is never merged.

- The mark is the burst: a bottle breaking inside a crosshair. The accent is Danger edge and the bottle is Text. It keeps its full detail at every size, and it doesn't move.
- **Recently poured:** 32px, right after the expression name, with no words. It is named "Kill shot" on hover and to screen readers.
- **Graveyard row:** 32px with the words "Kill shot" after the expression name. Both drop under a name too long to share the line.
- **Graveyard Detail:** 72px with the words, and Date finished beside them on one line at every width.
- The words are Danger text, 600, at 14px on the row and 16px in the Detail. Where they show, the drawing is hidden from screen readers.
- A manual Kill shows neither the burst nor the words.

### Last Poured

The sash, settled with the owner in [#46](https://github.com/angusxmacgyver/what-to-drink/issues/46). Built for the List in [#178](https://github.com/angusxmacgyver/what-to-drink/issues/178), for the Grid in [#179](https://github.com/angusxmacgyver/what-to-drink/issues/179), and for the Graveyard in [#180](https://github.com/angusxmacgyver/what-to-drink/issues/180). The placement prototype is throwaway and is not merged.

Last Poured is worked out from the newest Recently poured line whenever the Library or the Graveyard is shown. The newest line is the first. Nothing is saved on the bottle or the expression. It shows on that expression's List row, Grid card and Phone tile while any bottle of the expression remains in the Library, open or closed. When that line is a kill shot, it also shows on the Graveyard bottle that dram emptied, and only on that bottle. An older Graveyard bottle of the same expression keeps its Kill shot mark and does not gain Last Poured. The next dram clears it everywhere and leaves the Kill shot mark. Before any dram, nothing shows the mark. A hidden expression takes the mark with it. Recently poured does not show it. Reviving leaves the mark on whichever expression gave the newest line.

- **List row, Phone List row, and Graveyard row:** a vertical sash on the right. It is a thin ribbon, clipped to that edge, with a folded end and an inner line. It is filled with Identity. The words are "Last poured", sentence case, in Text on Identity, at the label size. On a Graveyard row the Kill shot mark stays beside the name, and the sash stays on that row, not down the Detail.
- **Grid card and Phone tile:** a diagonal sash in the top-right corner. It is that same ribbon, clipped to the corner, with a folded end and an inner line, in Identity with the words in Text on Identity.
- **A short row:** on a Phone List row, on a List row with no Characteristics, and on a Graveyard row, the sash is exactly as tall as the row and the words shrink until they fit. The row does not grow, and a marked Phone row does not open a gap.
- **A Phone tile:** the diagonal is smaller than the card's and only nicks the Wheel. The words shrink until they fit.
- **On a card:** the diagonal stays off the Wheel and off the start of the name.
- **Characteristics:** the sash occupies a strip at the right and the tags wrap before that strip.
- **An opened row or card:** the sash stays on the header, at the header's height, and does not run down the Detail. The Detail's bottle lines do not repeat the mark.
- The stock count stays beside the sash. "Your dram" stays at the top of a picked row or card and stops short of the sash. The name and the Wheel stay where they are.
- There is no star, the words are not set in capitals, and there is no glass glyph. The flat bar is not the mark.
- Where a row, card or tile sets its own accessible name, that name includes "Last poured" while the mark is showing.

### Analytics

- The main value in each chart uses the Identity color.
- In the Peat chart, Not peaty uses the Control edge color, with a gap in the page color between slices. Untagged uses the Text color. The legend names each slice and gives its count.
- The radar's Open bottles line uses the Text color.
- Labels are 14px, headline figures 32px, and corners 4px.
- **Recently poured** is the last card, at full width. Each line has the distillery in Hanken Grotesk 600 and the expression as an expression name, not a banner's stencil. The location and local time are 14px in Muted text, at the right or under the name when both don't fit. Hairlines separate the lines.

### Cellar wheel

- It fills its column, up to 760px across: Families inside, Subgroups in the middle, Descriptors outside. Hairlines separate the wedges.
- **In Share,** a Family is in its full color, as on the Library's wheels, so the inner ring is the key to the others. One that no bottle carries stays the page color.
- A bigger Share moves a Subgroup or Descriptor from the page color toward its full Family color, reached at a Share of 65% for a Subgroup and 45% for a Descriptor.
- **In Vs cellar,** all three rings follow one rule, Families included. A wedge above the cellar moves from the page color toward its full Family color, reached at a gap of 40 percentage points. One at or below the cellar is blank: the page color, its name and the hairline. It can still be pointed at, focused and chosen.
- The wedges never move, whichever Producer or bottles are showing, so two can be compared by switching.
- **Controls:** under the heading and above the sentence, 12px apart. The Producer picker is a labeled native select. All bottles / Open only and Share / Vs cellar are switches like List/Grid. Share / Vs cellar shows only with a Producer picked, last in the row, so the others stay put when it appears. Up to 640px the picker takes the full width and the switches wrap under it.
- At full size, names are at most 17px for Families, 13px for Subgroups and 11px for Descriptors, and smaller in a wedge too narrow for that. They are centered between their ring's edges, and sit further out only where a wedge is too narrow at its center. A name that would be under 9px is hidden, and its wedge stays.
- The line above the wheel gives the name, count and Share of the wedge pointed at or focused by keyboard, whichever came last, or else the one chosen. With a Producer picked, it and the count above the list add the cellar's Share. It stays in view while the wheel scrolls.
- A chosen wedge has a 2px outline in the Text color. The keyboard's is dashed, in the Focus ring color, and the pointer's is 1px. Each has a line in the page color behind it, so it shows on any fill.
- The wheel is one Tab stop. Left and right go round a ring, up goes in to the parent, and down goes out to a wedge's own.
- From 961px up, the chosen wedge's list sits beside the wheel, at least 264px wide and as tall as the wheel, and scrolls in its own box. Below that, it runs down the page under the wheel.
- When no bottle in view has a wheel term, a sentence replaces the wheel and the list, and the controls stay.
- **Phone:** two rings, Families and Subgroups, with every Subgroup the same width. The Descriptors' ring goes, and the other two take its room, so every Subgroup's name stays readable at 320px. Names are at most 14px for Families and 13px for Subgroups. A chosen Subgroup's Descriptors are chips under its count. The wedges are under the 44px target size, which is accepted: a wrong tap is easy to see and correct.

### Icons and motion

- Keep today's line icons, 18px with a 2px stroke, and the 16px funnel. No icon library.
- Keep today's animations as they are, and add none. With reduced motion on, the filter drawer still slides shut, which is accepted.

## Known and accepted

- The phone Grid shows 10.8 bottles a screen against 12.1 before, in exchange for larger Wheels and readable names. Every other view shows more than before.
- About 17 phone Grid names split mid-word, down from 83.
- In a few Grid rows a long origin shifts the Wheel slightly.
- In light, 14 of the 20 Profile chips have an on-border under 3:1 against their own fill. The outer Control edge line passes, and the Applied list names every selection.
- In light, up to 960px, the banner's double rule is the same green as the banner and can't be seen. The filled banner stands out without it.
- An opened Grid card can shrink, and its Wheel moves by up to 64px.
- A blank band shows for a moment under the Library header as it shrinks. It stops the header flickering.
- At 375px there is empty space to the left of the Filters button.
- Turning a Family off near the end of the filter list shifts the list, by up to 56px.
- Applied filters on the page push the Library down.
- The phone's page margin is 24px, against the prototype's 16px.
- Rows jump in height at the phone breakpoint. The average List row is 57px at 640 and 175px at 641, down from 256 before the reskin. Rows are taller above 640px because they hold the Wheel picture and Characteristics.

## Checked

A Chrome pass of the whole app on `feat/reskin`, 23 Dec 2026: 23 screens at six widths in both themes, with the bundled catalog and reduced motion on. Nothing scrolled sideways, ran past the screen edge, cut off text or logged an error.

### Bottles per screen

Method: the viewport's height × 582 expressions ÷ the height of the list of distillery groups. It reproduces 8 of the 10 approved numbers within 0.3.

| Width × height | List, measured | List, approved | Grid, measured | Grid, approved |
|---|---|---|---|---|
| 375 × 812 | 10.89 | 11.2 | 10.82 | 10.8 |
| 768 × 1024 | 6.71 | 6.6 | 13.65 | 13.6 |
| 820 × 1180 | 8.29 | 8.1 | 14.92 | 15.9 |
| 1024 × 768 | 5.32 | 5.2 | 11.58 | 11.6 |
| 1280 × 800 | 6.67 | 6.7 | 13.60 | 13.7 |

- List at 375 is 0.31 under (10.89 against 11.2). It was the same before the spacing step.
- Grid at 820 is 14.9 against 15.9 approved. The 15.9 could not be reproduced, at the #129 merge or now. The cause is unknown.

### The 16 failures of #112

| # | Failure | Verdict | Measured |
|---|---|---|---|
| 1 | Filters button jumps on iPad | FIXED | Left edge and header height move 0px with 0, 1 and 10 filters |
| 2 | Filters widens with its count | FIXED | 104px with 0, 1 and 10 filters |
| 3 | Chips move when tapped | FIXED | 0 of the other chips moved in 10 taps at 375 |
| 4 | Applied filters squeeze the drawer | FIXED | The scrolling area is 486px with 0 or 12 filters at 375 |
| 5 | Applied filters push the Library down | Accepted, above | 248px at 375 with 12 filters |
| 6 | Navigation wraps | FIXED | One row at 320 to 430; the page header is 97px |
| 7 | Phone Library header too tall | FIXED | 131px at 360 to 430 |
| 8 | "The Library" wraps in the sticky header | FIXED | One line at 320 to 430 |
| 9 | Profile cut off at 761 to 912 | FIXED | 0 of 582 cut |
| 10 | Phone Grid and List names cut off | FIXED | 0 of 582 cut at 320, 375 and 430 |
| 11 | Pick button wraps in the drawer | FIXED | 44px high, one line, at seven widths |
| 12 | Rows balloon past the phone layout | Accepted, above | Average List row 56.8px at 640 and 175px at 641, down from 57 and 256 |
| 13 | Sticky phone header overflows | FIXED | 0px past the screen at 320 and 375 |
| 14 | Detail note cards touch the block above | FIXED | 16px gap at 641 to 1280 |
| 15 | Applied bar, now the Library bar, shows about one chip at 375 | FIXED | #139 put a search box in place of the chips |
| 16 | Sticky title lower than the controls | FIXED | Centers 0.8px apart from 641 up |

### Held and not tested

- Contrast is held by `src/test/contrast.test.ts`.
- A List row's line button is at least 44px high. Chrome measured all 582 at 44px or more at 768, 1024 and 1280.
- Not tested: a real phone, Safari, touch and a screen reader; motion (all runs had reduced motion on).

### Seen and left

- At 320px the scrolled Library header takes two rows: 82px, against 61px from 360 up.
- The "Society listing" link in an SMWS Detail is 21px high. It is an inline text link.
- On a phone, the back-to-top button covers the end of long row names at the right edge.

## Out of scope

- **The Fancy Picker:** the Easter egg in `public/fancy` keeps its own look and fonts.
- **Refining the owner screens:** their buttons, inputs and labels follow the rules above as part of the reskin. The file pickers, the gaps under headings and a full check in both themes and on a phone belong to a later ticket.
- **Features not in the app yet:** the [A–Z scrubber](https://github.com/angusxmacgyver/what-to-drink/issues/106). The Last Poured sash, on the List, the Grid and the Graveyard, is under [Last Poured](#last-poured). Each of the rest keeps its own issue and starts from this document.
