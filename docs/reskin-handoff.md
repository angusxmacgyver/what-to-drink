# Reskin handoff

Written 2026-12-23, after the owner passed Checkpoint 2. It is for the session that finishes the reskin. Delete this file in #137, before the final PR.

## Where things stand

- `feat/reskin` holds 13 of the 14 tickets under the [spec, #122](https://github.com/angusxmacgyver/what-to-drink/issues/122): #124 to #136, plus the Checkpoint 2 changes. Each was reviewed by a separate agent.
- `npx tsc -b`, `npm test` (781 tests) and the Vite build passed on the merge commit `17e4628`.
- `main` was still `e7f4946`, the commit this branch started from.
- No PR is open. The issues are open too: they close from the final PR.

## What is left

1. **[#137](https://github.com/angusxmacgyver/what-to-drink/issues/137):** remove the old look, check the whole app, bring the records up to date.
2. **Checkpoint 3:** stop. The owner checks `feat/reskin` on a real phone.
3. **The final PR**, `feat/reskin` to `main`, only when the owner says so. Its body lists `Closes` for all 14 tickets, #124 to #137. Only the owner merges it.

`AGENTS.md` has the rules, including the Reskin exception. The owner's instructions for this run also said:

- At most three subagents at once, one ticket each. The owner later asked for fewer to save usage, and the work went on one agent at a time.
- A separate agent reviews each diff before it merges into `feat/reskin`.
- Builders use the `mattpocock-skills:tdd` skill, reviewers `mattpocock-skills:code-review`.
- Don't close or relabel issues. Nothing goes to `main` without the owner's say-so.

## Owner decisions that `DESIGN.md` doesn't record yet

#137 adds these to `DESIGN.md`.

From #125 and Checkpoint 1:

- The marker for a bottle with no Profile is neutral, in Control edge.
- List rows hide the word "Characteristics" by eye and keep it for screen readers. The Detail shows it.
- A stray term is in Muted text. The brand is in Identity.
- The radar's "Open bottles" line is in Text.

From Checkpoint 2:

- On a phone, opening an expression below an open one keeps the tapped row or tile where it was.
- No fill of an opened row shows beside the sticky Library header and banner.
- An opened Graveyard row's hover reaches the screen's edges on a phone.
- The pinned line in a phone's Grid shows the Pick's mark.
- Distillery names in the Graveyard are stencil, 24px at every width.
- The Peat chart's "Untagged" slice is in Text. This replaces the Quiet text chosen at Checkpoint 1.

Seen at Checkpoint 2 and left as they are:

- An opened Grid card can shrink, and its Wheel moves by up to 64px.
- A blank band shows for a moment under the Library header as it shrinks. It stops the header flickering.
- At 375 there is empty space to the left of the Filters button.
- Turning a Family off near the end of the filter list shifts the list, by up to 56px.
- Applied filters on the page push the Library down.
- The phone's page margin is 24px. The prototype had 16px.
- The "Add bottles" confirmation is red only when the workbook also replaces the Flavor Wheel.

## Built without a rule in `DESIGN.md`

For #137 to record:

- From 641 to 740px, List rows use the 68px Wheel, with the Profile before the Age.
- When nothing matches, the drawer's Age and ABV charts stay, with empty bars, so nothing below them moves.
- On a phone, a tap on the pinned line, the tile or the Characteristics, and Escape, all close the Detail and bring the row or tile back below the banner.
- A bottle's box in the Detail is filled with Hover.
- In a confirm dialog, red means it removes or overwrites something. Save, Unlock and "Add N bottles" are main actions.

## Notes for #137

- `src/styles/theme.css` has a marked OLD NAMES block to delete. `.inline` and `.filters label` in `page.css` still use old names or are partly overridden.
- `.result`, `.walk` and `.split` looked unused. Check before deleting.
- `public/fancy` still loads Google Fonts. It was left out of the reskin.
- The visually hidden rule stands in four places.
- `src/test/cascade.ts` reads the real stylesheets, but not `!important`, shorthand against longhand, `:is()` or `:where()`, or inherited font properties.
- Bottles per screen, measured during the tickets. Approved numbers are in [#118](https://github.com/angusxmacgyver/what-to-drink/issues/118); #137 measures both layouts again.

  | Width | List, approved | Grid, approved | Grid, measured in #129 |
  |---|---|---|---|
  | 375 | 11.2 | 10.8 | 10.6 |
  | 768 | 6.6 | 13.6 | 13.7 |
  | 820 | 8.1 | 15.9 | 15.9 |
  | 1024 | 5.2 | 11.6 | 11.6 |
  | 1280 | 6.7 | 13.7 | 13.7 |

## Known, and not fixed

- A range typed in the drawer and confirmed with Enter takes two Undos. It did before the reskin.
- Removing the last filter above the Library, or one in the Applied bar, loses keyboard focus.
- The sliders' handles take focus but ignore the arrow keys. The number fields work.
- Graveyard rows have no `aria-expanded`.
- At 320px, the page header's theme button wraps to a second row.
- For [#121](https://github.com/angusxmacgyver/what-to-drink/issues/121): small file pickers, large gaps under headings, duplicate rows squeezed at 375, and an import error that stays after later actions.

## Not tested

A real phone, Safari, and a real screen reader. Browser checks ran in headless Chromium, at 375, 641, 768, 820, 1024 and 1280 in both themes, with the bundled catalog. The owner screens ran against a local stub only. Never test an import or a kill against the live cellar.
