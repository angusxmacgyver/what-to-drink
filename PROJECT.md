# What To Drink — project brief

**How to use this document.** Product and architecture context for the app. Work that is ready to build is a GitHub issue. Work that is named but not specified is under **Undeveloped**. The milestones under **To spec** are in the order to specify them. Milestones 1–6 below are the record of what shipped.

**Current milestone:** 6 of 6 (Remote editing) is done through guest-visible edits. The order of the next builds is under **In GitHub**. Issue #9 owns the catalog export. Milestones 1–5 are done. The first version of the app is listed under **Done**.

**Bottle counts (as of 2 Dec 2026):** the live catalog in D1 holds 660 live bottles and 10 in the Graveyard. 614 carry a primary cask and 211 a secondary cask, and the Flavor Wheel has 8 Families. Its `importedAt` is 30 Nov 2026 21:32 UTC, so the full replace from the workbook (#28) happened before any dram could be recorded. The tracked seed `data/bottles.json` (imported 17 Nov 2026) holds 651 live and 10 Graveyard bottles, and the gitignored `data/seed.sql` is older still, with 547 bottle rows. The seed is behind the live catalog, so re-seed before relying on it for a fresh environment.

**Next session (as of 29 Dec 2026).** Work one thread at a time, and only the ticket the owner names. `ready-for-agent` means buildable, not started (see `AGENTS.md`).

- **Built: #38,** Recently poured in Analytics, merged in #170 on 27 Dec 2026. The remaining dram tickets follow, under **Drams**. #158, a first load that answered late and hid a change made on this device, merged in #160 on 26 Dec 2026.
- **Reskin:** merged in [#138](https://github.com/angusxmacgyver/what-to-drink/pull/138) on 24 Dec 2026. The map is [Reskin What To Drink](https://github.com/angusxmacgyver/what-to-drink/issues/111), the spec is [#122](https://github.com/angusxmacgyver/what-to-drink/issues/122), and `DESIGN.md` records it.
- **Search and the filter drawer:** #142 is next (search every bottle attribute), then #32, which #142 blocks. Both are `ready-for-agent`. #53, #54, #85, #139 (the Library bar's search) and #143 (hold your place when the search or filters are cleared) are shipped. The drawer prototype is on `proto/filter-drawer`.
- **Detail (#47):** closed on 28 Dec 2026. The reorder (#96) merged in #104 on 14 Dec 2026, and the Hero bottle's line and its caret (#98) merged in #154 on 25 Dec 2026. The dram parts are under **Drams**.
- **Drams (#9):** #37 (Pour This Dram) merged in #156 on 25 Dec 2026. #39 (kill shot) merged in #157 the same day. #38 (Recently poured) merged in #170 on 27 Dec 2026. #51 (Revive) is built on `feat/51-revive-bottle`, not merged yet. Next come #40, #41, and #42. #153 (date finished uses the local day, not UTC) merged in #155 on 25 Dec 2026.
- **Saves (#163):** a save sends only what changed. Merged in #168 on 28 Dec 2026.
- **Friends' Instances:** #82, after the Places ADR for anything past House and Apartment (see **To spec**).
- **A–Z scrubber (#106, `needs-triage`):** a follow-up to the phone Library (#107) that adds an A–Z scrubber. Grill it with the owner before any build.
- **Phone Library (#107):** merged in #109 on 16 Dec 2026.
- **Flavor Wheel:** done. #62 closed #31 on 6 Dec 2026, and the drawn wheel shipped as #69, #70, #71, #72, and #76.
- **Flavor:** grilled with the owner on 25 Dec 2026. #146, the Flavor screen with the Cellar wheel for the whole cellar, merged in #150 on 25 Dec 2026, and the Palate word cloud is gone from Analytics. #147, one Producer's Cellar wheel and Vs cellar, is built on `feat/147-producer-wheel`. Next is the flavor compare, which needs grilling and has no issue yet. See **Flavor** under **In GitHub**, and ADR 0004.
- **Last Poured (#46):** #178 (Library List) is built on `feat/178-last-poured-list`, not merged. #179 (Library Grid) is built on `feat/179-last-poured-grid`, not merged. #180 (Graveyard bottle) is built on `feat/180-last-poured-graveyard`, not merged. #34 closed on 29 Dec 2026, and the copper sash is retired.
- **Needs the owner (`needs-triage`):** #33, #65, and #106.

**Side quest:** Fancy Picker Easter Egg is done.

**Living copy:** this file.

---

## Product

**What To Drink** is a laptop-first web app for a personal whisky cellar.

One screen for the cellar:

**The Library** — the book of every bottle that is still available (not killed). Searchable and filterable. Grouped by expression with a stock count. It is the first screen. Its filter drawer also makes a **Pick**: one bottle, chosen at random from the bottles the filters leave showing, and where to walk (ADR 0002).

A second surface, **Graveyard**, holds killed bottles. It is browse-only. Those bottles are not in The Library, so they are never picked.

Guests get The Library and the Pick (and Graveyard, Analytics and Flavor). Owner-only surfaces are ingest and add/edit.

The workbook tab named SMWS is only how Society bottles are captured in Excel. After ingest they are ordinary Library bottles that can be picked like any other. There is no SMWS-only screen or chip.

---

## Stack and hosting

How an agent starts is in `AGENTS.md`, under **Start here**.

**Stack:** React 19 + TypeScript + Vite SPA, plus a small Worker API (`worker/index.ts`) over Cloudflare D1.

**Hosting (from Milestone 3):** Cloudflare Workers static assets, git-connected (Workers Builds). Pushes to `main` deploy to https://what-to-drink.max-krueger.workers.dev/. The catalog lives in D1 (from Milestone 6); `data/bottles.json` is the bundled offline fallback and the seed source.

**Owner PIN:** Worker secret `OWNER_PIN` (see `.dev.vars.example`; local default `cellar`). The browser sends it on each owner request and does not bundle it. The header lock glyph, next to the theme switch, asks for it.

---

## Source data

Ingest file (current snapshot): [`/Users/max.krueger/Library/CloudStorage/OneDrive-WarnerBros.Discovery/Desktop/Whisky Inventory- Oct 19.xlsx`](/Users/max.krueger/Library/CloudStorage/OneDrive-WarnerBros.Discovery/Desktop/Whisky%20Inventory-%20Oct%2019.xlsx)

Workbook sheets to read:

- **Open Bottles** — 231 rows (as of 19 Oct 2026). Already has **Primary Cask** and **Secondary Cask** columns
- **Closed Bottles** — 201 rows
- **SMWS** — 165 rows (same cellar; different columns). The expression is in **Bottling**
- **Fallen soldiers** — 8 rows → Graveyard
- **Apartment** — 39 rows. Its headers follow the SMWS sheet, with **Theme** in place of **SMWS Theme**
- Skip **Draft Participants** (contacts). Do not copy that sheet into the app or git.

Wheel Families, Wheel Subgroups, and Wheel Descriptors in the sheet use ` | ` as the delimiter. The Wheel Glossary tab is the Flavor Wheel itself, not bottles. Older Flavor Families and Sub-Characteristics columns are ignored.

CLI ingest: `npm run ingest` (optional path argument). Writes `data/bottles.json` after copying any previous file to `data/bottles.backup.json`. That file no longer reaches guests on its own; to load it into D1, run `npm run seed:sql && npx wrangler d1 execute what-to-drink --remote --file=./data/seed.sql` (this replaces every row). The in-app replace-import writes to D1 directly.

---

## Canonical bottle schema

Open Bottles and Closed Bottles define the fields shown on every surface:

- Distillery / Producer
- Bottling
- Age — number, `NAS`, or blank
- ABV % — number (parse `55.3` / `55.3%`)
- Status — `Open` | `Closed` | `empty` (normalize case on ingest; Graveyard uses `Killed`)
- Notes
- Tasting Notes
- Location
- Region
- Theme
- Wheel Families, Wheel Subgroups, Wheel Descriptors — string arrays of Flavor Wheel terms, as written in the workbook
- Primary cask, Secondary cask — string arrays

Store two identifiers on every live bottle:

- **`id`** — UUID per physical bottle
- **`bottleKey`** — expression identity for grouping stock
  - Non-SMWS: slug of Distillery/Producer + Bottling (example `ardbeg::cask-strength-10`)
  - SMWS: Full Code + US name (example `smws::1.246::a-one-like-no-other`)

JSON envelope:

- `schemaVersion` (start at `1`)
- `importedAt`
- `bottles` — live bottles (the Library, which the Pick draws from)
- `graveyard` — killed bottles

On each replace-import: copy current `data/bottles.json` to `data/bottles.backup.json`, then write the new file. One backup copy only. Git history is the longer record.

### SMWS → schema (built into ingest)

- Distillery → Distillery / Producer
- Bottling (display) → **Name (Bottling)** on the current sheet, or **Full Code + Name (USA)** when that older column is present
- Age, ABV, Status, Location, Region, Theme, Tasting Notes → same-named canonical fields
- Wheel Families, Wheel Subgroups, Wheel Descriptors → `wheelFamilies`, `wheelSubgroups`, `wheelDescriptors`
- Notes (placeholder) → `SMWS Cask` plus `Secondary Maturation`
- Keep on detail only: Full Code, Distillery No., Cask No., Flavor Profile, SMWS Cask, Secondary Maturation, Name (Intl), Vintage, SMWS URL
- `bottleKey` → Full Code + US name
- Blank Location still imports. Those bottles are at the **House** until Location (or an apartment flag) says otherwise. A Pick of one says the bottle is "not tagged yet".

### Derived fields

- **`atApartment`** — from the Apartment sheet, or from a Location that contains "apartment". The bundled catalog tags 39 bottles that way. An empty Apartment sheet does not by itself put the whole cellar at the house.
- **Country** — derived from Region for display, as in a card's "Islay, Scotland" (not a Library filter: Region already implies it) (Scotland from Islay / Highland / Speyside / Island / Campbeltown / Lowland / Blended Scotch / Blended Malt; plus Japan, Ireland, Canada, USA from the obvious Region values). Store Region as authored; Country is derived.

---

## UX

Laptop-first, responsive web. Bottle detail stays in place (no new page or dialog): under the row in the list, under the card in the grid.

### The Library

Live bottles, grouped by `bottleKey`, in distillery then expression order. The panel header toggles a list and a grid. The list is the default, and the choice is remembered on this device the same way the theme is. Search and filters apply to both, and both use the same grouping.

The list row is distillery, expression, age, ABV, theme, and stock count. Five Ardbeg Cask Strength 10s render as one row `×5`. A card shows the distillery on one line and the expression on at most two, then an ellipsis. It also shows region and country (once, when they are the same), flavor-family swatches, age, ABV, and `×N` when stock is more than one. No Society or distillery code on the card. The full name stays in the hover text, the accessible name, and the detail.

Selecting a row or a card opens one detail under that row. Later cards move down. Selecting it again, or Escape, closes it. The detail shows one field block for the expression (the 12 canonical fields, plus SMWS extras when present): the Hero bottle's, even when the others differ. That is the Open bottle, or the most recently changed of several Open, or the most recently changed Closed when none is Open; one with no known time ranks last, and ties go to cellar order. Each physical bottle has its own line, with its status and location and, for an Open bottle, its dram count. Once unlocked, the owner also gets Edit and Kill on every line, Pour This Dram on an Open bottle's, and Mark open on a Closed one's. Pour This Dram asks first, then records one dram. Its confirmation has a Kill shot checkbox, off by default, which makes that dram the kill shot and moves the bottle to the Graveyard. The Hero bottle's line always shows, and the others wait behind a caret that is closed by default and that a Pick among them opens.

### The Pick

A random choice from the Library, not a second list. It lives in the filter drawer's foot, beside I feel fancy.

- Pool: the bottles the Library is showing, at the Apartment when Place is Apartment, otherwise at the House
- The button states the pool size, and reads "No pours available" and is disabled when the pool is empty
- Random among **physical bottles** (`id`), so stock of 5 is five tickets. A closed pick leads to an opened bottle of the same expression. Picking again chooses a different bottle when there is one
- Reveal: the drawer closes, the Library scrolls to the bottle, pulses it, and expands it in place, marked "Your dram · Bottle is at: …" (blank is "not tagged yet"). In the Detail, "Your dram" is also on that bottle's own line. Reduced motion skips the scroll animation and the pulse
- A Pick never records a dram, and it stays after an ordinary dram from its bottle; a kill shot clears it, because the bottle leaves the Library
- The Pick lasts for the visit, across other screens and layout switches. A filter change that hides it clears it, and so does a reload
- I feel fancy sends the same pool through the wheel, which hands its bottle back to the Library as the Pick

### Graveyard

Separate view of killed bottles. Same 12 fields as available. Not in Library scroll, so never picked. A bottle finished by a kill shot carries the burst and the words "Kill shot" on its row and in its Detail; a manual Kill shows neither. When the newest dram was a kill shot, that Graveyard bottle also carries Last Poured.

### Library filters

One set of filters, in one drawer, for the visit (not saved across reloads):

- Text search over distillery, expression, and SMWS code and name, in the drawer and in the Library bar
- Place (House or Apartment, at most one; none shows the whole cellar)
- Status (Open, Closed)
- Age range, snapped to whole years, with a NAS toggle beside From and To (on by default; blank ages count as NAS)
- ABV range, snapped to whole percents (a blank ABV stays in the results)
- Theme (multi)
- Family, Subgroup, and Descriptor from the Flavor Wheel (multi)
- Region (multi)

Choices within one category are alternatives, and categories combine. Each option shows how many showing bottles it would leave. When nothing matches, the Library says so, flags the most constraining filter, and offers Undo last.

A filter applies only when the user sets it. Bottles missing a tag still appear when that filter is unset.

Subgroups appear only under the picked Families, and Descriptors only under the picked Subgroups, as the Flavor Wheel places them (`scopedOptions` in `src/lib/wheel.ts`). A stray term the wheel does not list stays unscoped and neutral. Unpicking a Family drops its Subgroups and Descriptors. Text search also matches Descriptors.

---

## Architecture

The catalog lives in Cloudflare D1, one row per bottle: `id`, `bottle_key`, `status` (`Killed` rows are the Graveyard), the full bottle as JSON in `data`, and `updated_at`. A `meta` table holds `importedAt`, the Recently poured lines (`recentlyPoured`, one JSON array), and the Flavor Wheel (`wheel`, one JSON array of Families, each with its color name and its Subgroups of Descriptors). The Worker answers `/api/*` ahead of the static assets (`run_worker_first` in `wrangler.toml`):

- `GET /api/catalog` — the whole catalog, in the same envelope as `bottles.json`
- `PATCH /api/bottles/:id` — change one stored bottle (edit, mark Open, kill), as only the details the owner changed, in one write; everything else stays as stored, a Kill needs its day finished, and a bottle in the Graveyard is refused (ADR 0005)
- `PUT /api/bottles/:id` — add one bottle, or one the server never received; a bottle already stored keeps its stored drams, so a device with an older copy can't erase one, and a bottle in the Graveyard is refused, so an older copy can't change how it was finished
- `POST /api/bottles/:id/drams` — record one dram, as `{ at }`, on the stored bottle and in Recently poured; `finishedOn`, the local day, makes it the kill shot and moves the bottle to the Graveyard in the same write; refused unless the bottle is Open. It saves only if the bottle and Recently poured are unchanged since it read them, and otherwise tries again
- `POST /api/bottles` — add bottles (merge-import), as `{ bottles, wheel? }`; a `wheel` replaces the Flavor Wheel in the same batch, and without one the stored wheel stays
- `PUT /api/catalog` — replace everything (replace-import)
- `POST /api/owner` — check the PIN and write nothing

Those six owner routes require the header `X-Owner-Pin` to match the `OWNER_PIN` secret. A missing secret rejects them. `GET /api/catalog` stays open.

Written for the Workers free plan: bulk writes insert 500 bottles per statement via `json_each` (D1 allows 50 queries per request), and reads join the stored JSON instead of parsing it (10 ms CPU per request). On load the app shows its `localStorage` copy (or the bundled `bottles.json`), then swaps in the D1 catalog and caches it, unless a change was made on this device while it loaded: then it drops that answer (#158). After a save it loads again, once this page has nothing left unsaved. A write the server doesn't accept stays on that device with a notice: a bottle's changes go with that bottle's next save, and any that never do are gone at the next load. An Edit, a Kill or Mark open on a bottle finished on another device is dropped instead, and the notice says so.

`npm run dev` (Vite alone) has no API, so the app falls back to the bundled catalog and owner writes fail. To work against the API, run `npm run build && npx wrangler dev` (local D1 under `.wrangler/`) or add `--remote` to use the production database.

**Layout:**

- `PROJECT.md` — this brief
- `data/bottles.json` — bundled fallback and seed source
- `data/bottles.backup.json`
- `scripts/ingest.ts` — workbook → JSON
- `scripts/seed-sql.ts` — `bottles.json` → `data/seed.sql` (gitignored) for `wrangler d1 execute`
- `src/` — React app; `src/lib/rows.ts` converts bottles to and from D1 rows
- `worker/index.ts` — the Worker API
- `schema.sql` — D1 schema

---

## Done

The first version of the app, built before the roadmap was renumbered:

- **Scaffold.** Vite + React + TypeScript, `PROJECT.md`, git at `~/Projects/what-to-drink`.
- **Ingest.** xlsx → canonical bottles from Open, Closed, and SMWS. Fallen soldiers → `graveyard`. Draft Participants skipped. Ardbeg Cask Strength 10 `bottleKey` count is 5; graveyard length is 5.
- **The Library.** Grouped list with stock badge, shared filter bar, text search, expanding row with the 12 fields (SMWS extras on Society rows).
- **Graveyard.** Separate view for `graveyard`. Lagavulin 16 appears only here.
- **Pick a Dram.** Place question, Open default, include-Closed, shared filters plus derived Country. Never rolls a graveyard bottle; empty apartment has an explicit empty state. Retired by #18: the Pick now lives in the Library.
- **Replace import and backup.** Replace JSON after writing `bottles.backup.json`. Shows `importedAt`.
- **Import UI.** In-app upload of xlsx/csv. Open/Closed headers are the default map; SMWS mapping is built in.
- **Owner edit.** PIN-gated add (sparse fields allowed), edit, mark Open, kill → Graveyard.
- **Filter redesign and theme.** Chip filters, a distillery typeahead with counts, sub-characteristics scoped to the picked flavor families, and a light/dark toggle.

---

## Milestones (6)

### Milestone 1 — Land the filter and theme work

Commit the docs, the filter redesign, and the light/dark theme as separate commits.

**Done when:** the working tree is clean and this file uses the new numbering.

### Milestone 2 — Test setup

`vitest` with a `npm test` script. Tests for `src/lib/library.ts`: `subsForFamilies`, `distilleryCounts`, and grouping by `bottleKey`.

**Done when:** `npm test` runs and passes.

### Milestone 3 — Deploy

**Done.** Live at https://what-to-drink.max-krueger.workers.dev/, confirmed on a phone with the laptop off. Cloudflare's new-project flow only offers Workers, so `wrangler.toml` serves `dist` as static assets with single-page-app fallback instead of Pages. The GitHub repo is connected with Workers Builds (build `npm run build`, deploy `npx wrangler deploy`), so every push to `main` deploys and other branches get preview builds. Bottle locations are public.

### Milestone 4 — Analytics

**Done.** One scrolling Analytics screen, computed from the in-app catalog so it follows imports and owner edits. Counts are per physical bottle, and Society bottles are counted like any other (no Society-only panels). Hand-built SVG/CSS graphics, no chart library, and plain one-line takeaways generated from the numbers.

- Headline numbers: bottles, producers, expressions, top region share, share with the Peaty Family, median ABV.
- The shelf: Open vs Closed stacked bar, plus the Graveyard count.
- Where it's from (sub-regions such as "Speyside, Lossie" roll up to their parent), top producers, age buckets, ABV buckets.
- Peat donut: Peaty, not peaty, and untagged (no Wheel Families).
- Flavor fingerprint radar: one axis per Family on the Flavor Wheel, in that Family's color. Each spoke is the share of bottles that carry that Family, among bottles with a Family. Open bottles are drawn over the whole cellar. A bottle with no Family is left out.
- Recently poured (#38): the latest 25 drams, each with its bottle, location, and local time. The dram that emptied its bottle carries the kill-shot burst (#45).

Calculations live in tested helpers in `src/lib/analytics.ts`. Deferred: flavor-by-region heatmap, click-through from a bar to a filtered Library, Graveyard trends, and charts of dram counts and kill shots.

### Milestone 5 — Color-coded flavor families

**Done, then retired.** Flavor Families, Sub-Characteristics, and these colors and lookups were removed in #62 (Dec 2026); bottles are described by the Flavor Wheel. Each of the 11 flavor families had its own accent color, tuned separately for light and dark themes (`familyClass` in `src/lib/colors.ts`). Applied to the Flavor Families filter chips (tinted when available, solid-filled with `--on-gold` text when selected) and to family tag chips on Library rows and the Pick a Dram result.

Sub-characteristics were meant to take the color of the family they most often co-occur with, but that statistic turned out to carry no real signal (bottles average 5.9 of 11 families tagged at once, so every sub touches every family at a near-uniform rate). Replaced with a curated lookup instead (`SUB_FAMILY` / `subOwnerFamily` in `src/lib/library.ts`), assigned by what each sub-characteristic actually means. A sub with no curated owner yet falls back to a neutral look rather than breaking.

That same curation exposed a related filtering gap: picking a flavor family used to list every sub-characteristic merely co-occurring with it, not the ones it actually owns. `subsForFamilies` now also requires a sub's curated owner to be one of the picked families (OR across families when several are picked), so the chips shown match the colors shown.

### Milestone 6 — Remote editing

Migrate the catalog into Cloudflare D1, served by a Worker script (`main` in `wrangler.toml`) since Pages Functions don't run on Workers. Guest refresh sees writes without a commit. Scoped and decided below. **Storage**, **merge-import**, **owner access**, the **lock glyph**, and **confirm steps** are done; export and backups are not yet implemented.

**Storage.** Done. One D1 row per bottle, not a single JSON blob. Enables partial writes — a single edit, or a merge-import, touches only the rows it needs, instead of read-modify-write-the-whole-blob. See Architecture for the schema and routes.

**Owner access.** Done. The threat model is accidental guest interference, not a hardened security boundary — a PIN is proportionate. The PIN is the Worker secret `OWNER_PIN`, checked on every owner request (kill, edit, merge-import, and later export). The browser keeps an accepted PIN in `sessionStorage` for the tab and sends it as `X-Owner-Pin`. No separate login page, no Cloudflare Access, no server sessions or rate-limiting — those solve a problem this app doesn't have. Local `wrangler dev` reads `.dev.vars`; production needs `npx wrangler secret put OWNER_PIN` (and the same secret on preview builds) or every owner request is rejected.

**Owner-mode UI.** Done. "Owner login" is renamed **Bottle Management** and comes off the persistent top nav. In its place: a lock glyph next to the dark-mode toggle in the header. A closed padlock is the guest default; clicking it opens a popover for the PIN. A correct PIN switches the glyph to an open padlock for the rest of the session. That open padlock offers Bottle Management and Lock. This is the general mechanism for any future owner-only action, not just this milestone's — see Pour tracking under Future features.

**Confirmation.** Done. Kill, Pour This Dram, committing a merge-import, replacing the whole cellar, and saving an Edit each open a confirm dialog. An Edit saves only what the owner changed, onto the shared cellar's own copy of the bottle (ADR 0005). Cancel and Escape leave the cellar unchanged. Adding a bottle and marking one open stay a single click.

**Editor scope.** Just the owner, from multiple places (laptop, phone, Excel workbook, in-app) — not multiple people, no per-user accounts. Excel and in-app editing are both first-class, indefinitely; neither replaces the other.

**New feature: merge-import.** Done. A second, additive import path (distinct from today's full-replace `ImportPanel`) for dropping in a workbook of new bottles without touching the existing database:

- Lives in Bottle Management, owner-gated.
- Upload always opens a preview screen first; nothing writes to D1 until confirmed.
- Rows matching an existing `bottleKey` are flagged in that preview; the owner chooses per row whether to insert as new stock or skip.
- A workbook with a Wheel Glossary tab replaces the Flavor Wheel on confirm. Without the tab, the wheel stays and the Wheel report says so.

**Export and backups.** Not required for the done-when above. Issue #9 owns the catalog export that a replace can read back.

**Done when:** an owner edit appears for a guest on the deployed URL with no git push, and every owner-gated request is rejected without the correct PIN.

The D1 database `what-to-drink` exists, is bound as `DB` in `wrangler.toml`, and was seeded from the 2 Oct 2026 catalog (540 live, 7 Graveyard).

---

## Undeveloped

GitHub issues are the spec for work that is ready to build. **In GitHub** is that queue. **To spec** is the later milestones, in the order to specify them. Each one needs a spec, and then an issue, before it is built. **Not tracked yet** is a name only. A finished milestone is a record, not a prompt to build it again.

### In GitHub

Blocking links on GitHub are the source of truth for order. Work any open issue whose blockers are all closed. Status as of 4 Dec 2026:

- **#18 Pick a dram from the Library, and retire Pick a Dram.** Closed, shipped. ADR 0002 supersedes ADR 0001: one set of Library filters, and a Pick is made from what the Library shows, at the House unless the Apartment is chosen. The Library is the only screen for the cellar.
- **#10 Primary cask and secondary cask.** The spec, closed 4 Dec 2026. Casks are shown in the bottle detail and matched by text search. They are not filters (3 Nov 2026), so #12 (cask chips) and #29 are closed as wontfix.
  - #11 (cask data) is closed. The code is done.
  - #28 (load the casks) is closed, 2 Dec 2026. The seed and the live cellar both carry primary and secondary cask and the Flavor Wheel. The live cellar's full replace (importedAt 30 Nov 2026) happened before any dram was recorded.
  - #13 (cask search) is closed. Text search matches primary-cask and secondary-cask tags, not Notes. Shipped 11 Nov 2026.
  - #65 (`needs-triage`) replaces the owner form's Primary cask and Secondary cask chip lists. The seed has 251 tags, and a bottle can still carry more than one of each, so the replacement stays a multi-select.
- **#31 Flavor wheel taxonomy** and **#32 Filter drawer clean-up.** #55 through #58 shipped on 16 and 17 Nov 2026: the Flavor Wheel travels with the cellar, bottles show Family, Subgroup, and Descriptor in their Family's color, import prints a Wheel report, and a merge replaces the wheel. #59 (Library filters) and #60 (owner form) shipped on 17 Nov 2026, and #61 (Analytics) on 30 Nov 2026. #62 removed Flavor Families and Sub-Characteristics, closing out #31. The drawn wheel, spec #68, shipped as #69, #70, #71, #72, and #76, and the spec closed on 4 Dec 2026; #52 closed in its favor after a prototype. #54 and #85 shipped on 6 and 7 Dec 2026. #53 shipped on 8 Dec 2026. #32 is specified from the 6 Dec 2026 filter-drawer grill, updated on 24 Dec 2026 to one search instead of two, and is `ready-for-agent`; it lands after #142. SMWS Theme stays a filter.
- **#97 Bottles remember when they were last changed.** Shipped in #99 on 14 Dec 2026, and closed. The Worker stamps `updatedAt` on save, merge-import, and replace; the app stamps its own copy on save, open, and kill; a catalog without it reads as no known time. Nothing shows in the Library yet.
- **#107 Phone Library layouts.** Merged in [#109](https://github.com/angusxmacgyver/what-to-drink/pull/109) on 16 Dec 2026. On phones (640px wide or less, or a short touch screen held sideways), List shows one line per expression and Grid a 4-up mosaic of Wheel pictures. The Pick marks its line or tile, and the open expression and the place in view carry across the breakpoint. Tablets and laptops keep today's layouts. The prototype is on the throwaway branch `prototype/mobile-library`, which is never merged; two-column mini cards and collapsible distilleries were tried there and set aside.
  - #105 (the Detail in a bottom sheet on phones) is closed as wontfix, 24 Dec 2026. The reskin's Pinned line keeps the open expression's name in view and holds your place, so the Detail stays in place on phones too, without an overlay.
  - #106 (`needs-triage`) adds an A–Z scrubber that shows while the Library scrolls. Its drag and tap targets need refining.
- **#33 Graveyard styling.** `needs-triage`: grill it with the owner. Bring the Graveyard closer to the Library views, partly so it can carry the Last Poured sash after a kill shot.
- **#47 Expanded views.** Closed on 28 Dec 2026. The Detail reads in order, with the header (#102), the Bottles list (#103), and the Hero bottle's line and caret (#98) shipped. The dram count, Pour This Dram, the last-third mark, and the dram list land on the bottle line under #37 (shipped), #40, #41, and #42.
- **#9 Record drams against each bottle and round-trip that history.** The spec. Its Pick stories were re-grilled in #30 (closed 10 Nov 2026), and the owner approved the edited body. It now covers Pour This Dram on each bottle in an opened row, Recently poured as a section in Analytics, the Last Poured sash, the Last third filter, and the Favor last third and I feel fancy Pick modifiers (ADR 0003). The vocabulary is in `GLOSSARY.md`. Broken into sub-issue tickets on 11 Nov 2026, with native blocking links:
  - #35 round-trips the catalog with its dram history, keeping bottle ids. Closed, shipped 11 Nov 2026. Download bottles.json and a full replace from it carry drams, last third, kill shot, and Recently poured, which D1 keeps in `meta`.
  - #36 (two warnings before a replace clears dram history), #43 (Last third filter), and #44 (Favor last third and I feel fancy) needed only #35. All three shipped, on 11 and 12 Nov 2026.
  - #50 (graveyard bottles keep their drams) shipped on 13 Nov 2026.
  - #37 (Pour This Dram) shipped on 25 Dec 2026. #39 (kill shot) shipped the same day. #38 (Recently poured) merged in #170 on 27 Dec 2026. #40 (last third), #41 (sealed bottles), and #42 (the owner's dram list) are next. #51 (Revive) is built on `feat/51-revive-bottle`: its own owner-only request, because an ordinary save can't reopen a Graveyard bottle.
  - #39 records the kill shot, as a Kill shot checkbox on the Pour This Dram confirmation. #45 shows it: a burst on its Recently poured line, and the burst with the words "Kill shot" on the bottle's Graveyard row and in its Detail. The look was settled with the owner on 27 Dec 2026.
  - #46 is the Last Poured sash, split into #178 (Library List), #179 (Library Grid), and #180 (Graveyard bottle). #178 is built on `feat/178-last-poured-list`, not merged. #179 is built on `feat/179-last-poured-grid`, not merged. #180 is built on `feat/180-last-poured-graveyard`, not merged. The Graveyard mark uses the row the app has today, and does not wait on #33.
- **#34 Finish the Last Poured sash.** Closed on 29 Dec 2026. The copper left-edge strip, the font question, and the full-height opened strip are retired. The mark #46 builds is in `GLOSSARY.md`.

- **Flavor.** A new screen for interactive flavor charts, while Analytics stays about counts (ADR 0004). In order: the Cellar wheel (#146 for the whole cellar, #147 for one Producer), which replaced the Palate word cloud; a flavor compare with presets, which replaces the flavor radar; then building your own two sides of the compare. The last two still need grilling and have no issues yet.
  - **What the Cellar wheel counts.** Two switches decide it: All bottles or Open only, and Share or Vs cellar. "All" means every live bottle, open and closed. The Graveyard is never counted, and neither is a bottle with no wheel terms.

    | Showing | Bottles | Color by | Bottles on the wheel | Compared with | Smokey, as an example |
    |---|---|---|---|---|---|
    | Whole cellar | All bottles | Share | Every live bottle | Nothing | 374 of 648 (58%) |
    | Whole cellar | Open only | Share | Every open bottle | Nothing | 213 of 353 (60%) |
    | One Producer | All bottles | Share | All of its bottles | Nothing | Ardbeg: 87 of 92 (95%) |
    | One Producer | Open only | Share | Its open bottles | Nothing | Ardbeg: 57 of 59 (97%) |
    | One Producer | All bottles | Vs cellar | All of its bottles | Every live bottle | Ardbeg 95% vs 58% |
    | One Producer | Open only | Vs cellar | Its open bottles | Every open bottle | Ardbeg 97% vs 60% |

    Vs cellar is not offered for the whole cellar. Open only never compares open bottles with all bottles. The cellar side always includes the Producer's own bottles. The examples come from the tracked seed, which is behind the live cellar.
  - **What Open only does not change.** Two rules always count every live bottle, so the switch never moves a wedge or empties the picker: a Descriptor gets a wedge at three bottles, and a Producer is listed at three bottles.
  - **What the Producer sentence names.** Up to three standouts: the Subgroups or Descriptors furthest above the cellar, one per Subgroup, each on at least two of the bottles in view and 25% of them. Then the Family furthest below. One bottle is too few to compare. The rules live in `producerSentence` in `src/lib/cellarWheel.ts`.

### To spec

1. **`empty` status.** `BottleStatus` is `Open`, `Closed`, `empty`, or `Killed`. The Graveyard is `Killed`. Ingest can still write `empty`. The Pick pool already refuses it, and the bundled catalog has none. Still open: should ingest turn `empty` into `Killed`? #9 left that decision alone.
2. **Search inside a filter section.** (Folded into #32, whose spec adds a search box pinned at the top of the drawer.) The Library's filter drawer has no search box for a value that appears only after its parent is picked, such as a Descriptor or a region. Whether it needs one was never decided.
3. **Analytics, later.** A click from a bar through to a filtered Library, Graveyard trends, and a cask breakdown. Charts of dram counts and kill shots wait until #9, which left them out of scope. The Recently poured list is part of #9. A flavor-by-region heatmap would go on Flavor (ADR 0004).
4. **Quick Pours.** Named starting points, such as Heavily Peated or Sweet & Mellow, applied as presets that can then be changed. Theme stays its own facet. This is a taxonomy change, so it stays separate from the Library filters.
5. **Origin imagery.** A picture of each bottle's region of Scotland, or its country.
6. **Friends' Instances.** Friends run their own copy of the app for their own cellars. Beta testers are already formatting their cellars with the Import Template and Research Guide in `docs/cellar/`; #82 makes the importer read that template as written. Friends get their own Instance after #62, #37 and #82, and once the app no longer bundles this cellar's `data/bottles.json` as its offline fallback.
   - **Decided (re-grill, 4 Dec 2026):** each Instance's cellar lives in its own D1 database, never in git. Friends fork and update with Sync fork, and never edit a tracked file: Instance settings (cellar name, Places) come from a first-run setup screen, and the PIN is the `OWNER_PIN` secret. Each friend deploys on their own free Cloudflare account through Workers Builds, with no `database_id` in `wrangler.toml` (D1 auto-provisioning, with a manual fallback in the README). The app creates and upgrades its own tables. No R2 storage and no cron: backup is Download bottles.json plus a reminder after 30 days without one. Browser-only setup with screenshots; the test is a fresh fork deploying by following the README word for word. Friends take part through Issues. `main` stays deployable, and the license stays AGPL-3.0.
   - **Needs an ADR first: Places.** A list of Places per Instance, any length, with one marked as the home Place, replacing House and Apartment. A Pick would draw from the home Place unless another is chosen. This adapts ADR 0002 and changes the House and Apartment entries in `GLOSSARY.md`. Until it lands, the template's Place column maps only to the House and the Apartment (#82).
   - **Still to grill:** how strict import is about missing required cells (#82 only reports them); `data/bottles.json`, the CLI ingest's personal default path, and `seed:sql`; whether the README becomes the friends' setup guide with the Timeline moved to `CHANGELOG.md`; renaming the Profile field and the "SMWS Theme" filter label; and renaming the app.

### Not tracked yet

- **Not Poured Yet and The Usual.** Possible Pick modifiers or Library filters named while grilling #30. Neither is defined, and both are outside #9.
- **Slimmer distillery header on phones.** The prototype found the distillery headers, not the rows, limit how many expressions fit on a phone: about 100px per distillery across 137 distilleries. A thin sticky label could lift a typical screen from about 7 one-line rows to 9 or 10. Ticket it once #107 lands.
- **Sticky distillery header on iPhone Safari.** The owner saw rows show through the stuck anCnoc header. It did not reproduce in Chromium at 390×844, and the header is opaque in CSS. Not filed: check it on an iPhone, and against the Library header work, before anyone fixes it.
- **Whisky Draft.** Not scoped. The data need not live in D1. If it uses the workbook's Draft Participants sheet, decide what happens to contact data first. That sheet stays out of the app and git.

Already in the app, and so not listed above: the Age and ABV range histograms, the Library's list and card grid, the Pick in the filter drawer, the fancy wheel, guest-visible owner edits, and apartment bottles tagged from a location of `Apartment` (39 in the bundled catalog). The Library opens a bottle's detail under its row or card. Sheet hygiene (theme spelling, SMWS location, and status case) was finished in the workbook. It is not app work.

---

## Conventions for later chats

- Unbuilt work is an open GitHub issue, a milestone under **To spec**, or a line under **Not tracked yet**. Phrase status that way.
- Theme aliases may be normalized at ingest so filters match.
- Flavor terms come from the Flavor Wheel (the workbook's Wheel Glossary tab), not a curated lookup in code. A term the wheel does not list is kept and shown neutral, and the import's Wheel report lists it.
