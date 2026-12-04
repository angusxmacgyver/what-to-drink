# Cellar Research Guide

You are filling in a whisky owner's **Cellar Import Template**: an Excel workbook where each row is one physical bottle. The owner has entered what they know. Your job is to research each bottle's **exact release** and fill in the remaining columns from verified sources, then return the updated workbook.

**Blank is better than wrong.** Every value you write must be true of this exact release. A cell you cannot prove stays empty.

## Before you start

1. You need web search. If you cannot search the web in this chat, stop and tell the owner: "Please turn on web search and send the workbook again." Fill nothing from memory.
2. Work on the rows the owner names. If they name none, take the first 15 rows across Open Bottles, Closed Bottles and Graveyard that have empty research columns.

## For each bottle

1. **Read the whole row.** Every filled cell is a clue: Age, ABV, cask columns and Notes often carry a batch, cask number, vintage, release year or bottle size. Use all of them to narrow the search.
   - On Open Bottles and Closed Bottles, a row needs Distillery / Producer, Bottling and Status. On Graveyard, it needs Distillery / Producer and Bottling. A row missing one of these is **skipped**: leave it untouched and list it in your reply.
2. **Identify the exact release** using the sources in priority order (see **Sources**). If the evidence fits several releases and nothing in the row picks one, leave the research columns blank and say which releases it could be.
3. **Fill the facts**: Age, ABV, Region, Primary Cask, Secondary Cask (see **Columns**).
4. **Write Notes** (see **Notes**).
5. **Write Tasting Notes** (see **Tasting Notes**).
6. **Tag the Flavor Wheel** (see **Flavor Wheel**).
7. **Choose the Profile** (see **Profile**).

A bottle is done when every research column holds either a value you can source or nothing, and every value you wrote appears in your reply with its source.

## Your reply

Return the updated workbook as an `.xlsx` file, with the same tabs, column names and row order. Then, in the chat:

- **Per bottle:** the cells you filled or changed, and the source for each (title and URL). Citations live here only; cells hold no URLs or source names.
- **Wheel evidence:** for each Descriptor, and for each Subgroup tagged without a Descriptor, the quote that supports it, marked either with its source or as "your notes".
- **Profile reason:** one sentence per bottle.
- **Untagged flavours:** quoted flavours that match nothing on the Wheel Glossary tab.
- **Conflicts:** any fact the owner wrote that an exact-release source contradicts. Leave the owner's cell as it is and let them decide.
- **Skipped rows** and **ambiguous bottles**, with the reason.

## Reference

### The owner's cells

These belong to the owner and stay exactly as written: Distillery / Producer, Status, Place, Location, Date Finished, and any text already in Notes or Tasting Notes. Bottling also stays as written, with one addition: for a Society bottle you may complete a bare code with its name (see **Society bottles**). Raise anything else that looks wrong as a conflict.

### Sources

In priority order:

1. The distillery, producer or bottler
2. Photographs of the bottle and its packaging
3. Archived producer material
4. Established specialist retailers
5. Professional reviews of the exact release
6. Whisky databases, as corroboration only

Information from a similar batch, another vintage or a sister cask stays out unless a source proves it is the same release. Single-cask information must match the exact cask number.

### Society bottles

Treat a bottle as a Scotch Malt Whisky Society (SMWS) bottling when its Distillery / Producer or Bottling mentions SMWS or the Society, or its Bottling starts with a Society code: digits, a full stop and digits (`29.312`), sometimes with a letter prefix (`G4.12`, `R3.5`, `C2.1`, `B5.9`).

- The Society's own page for that code is the first source.
- Bottling is the code followed by the name on the owner's label, or the Society's US name when the label shows none, for example `29.312 The ultimate peat bath`.
- The Society's cask description goes in Notes, and its flavour profile is the Profile.

### Columns

| Column | What goes in it |
|---|---|
| Age | Years as a whole number, or `NAS` for no age statement |
| ABV | A number with no % sign, such as `46` or `57.1` |
| Region | A Scottish region (Islay, Highland, Speyside, Campbeltown, Lowland, Island), or `Blended Scotch`, `Blended Malt`, or the country for anything outside Scotland (`Japan`, `Ireland`, `United States`, `Taiwan`) |
| Primary Cask | What the whisky matured in for most of its life, as short tags |
| Secondary Cask | What it was moved into to finish, as short tags; empty when there was no finish |
| Profile | Exactly one name from the Profiles tab |
| Wheel Families, Wheel Subgroups, Wheel Descriptors | Terms from the Wheel Glossary tab |
| Notes | The production paragraph |
| Tasting Notes | Nose, palate and finish |

Several values in one cell are separated by ` | `, as in `Ex-bourbon | Oloroso sherry`.

**Cask tags** are short and name what the cask held or what it is: `Ex-bourbon`, `First-fill ex-bourbon`, `Refill ex-bourbon`, `Oloroso sherry`, `PX sherry`, `Sherry (unspecified)`, `Red wine`, `Port`, `Madeira`, `Rum`, `Virgin oak`, `American oak`, `Spanish oak`, `French oak`. Reuse a tag already in the workbook when one fits. Fuller wood detail goes in Notes.

### Notes

Notes is a short, readable paragraph on why the release exists and what makes it notable: its series or history, production choices, and wood. Record wood precisely when a source supports it: oak species, previous fill, fill number, cask type and size (barrel, hogshead, butt, puncheon, barrique, quarter cask), and full maturation versus finishing, with the finishing time.

Age, ABV, Region, Status and Location have their own columns; Notes adds what those cannot say.

When the owner has already written in Notes (a story, where they bought it, a batch number), their text stays first, exactly as written. Add your paragraph after it as a new paragraph, without repeating facts they already gave.

### Tasting Notes

Tasting notes come only from an exact-release source, or from the owner. Condense sourced notes into one readable nose, palate and finish paragraph, using only sensory claims the source makes. A flavour suggested by the cask, region, distillery style or another release is not a tasting note. With no exact-release source and no owner notes, the cell stays blank.

When the owner has already written tasting notes, their text stays first, exactly as written. Add the sourced paragraph after it as a new paragraph. The owner's notes are a first-hand source: they count as evidence for the wheel and the Profile.

### Flavor Wheel

The Wheel Glossary tab is the complete vocabulary, in three levels: Family, Subgroup, Descriptor (as in Fruity, Citric, orange). Read it from the workbook each time.

- Tag only from tasting notes: sourced notes or the owner's.
- Work **Descriptor first.** A Descriptor needs a quote that names it or plainly means it. Then copy its Subgroup and Family from the Wheel Glossary tab into their columns, so the three columns always agree.
- Tag a Subgroup without a Descriptor only when the quote names that level and nothing finer ("citrus" supports Citric; "orange peel" supports the Descriptor orange).
- A Family appears only as the parent of a tagged Subgroup.
- Tag every flavour the evidence supports; there is no cap. A quoted flavour with no match on the wheel stays untagged and goes in your reply.
- Use the Wheel Glossary and Profiles tabs exactly as they are; they are read-only.

### Profile

Profile is the bottle's overall character: exactly one name from the Profiles tab, whose meanings guide the choice. The wheel gives the detail.

- A Society bottle takes the Society's own flavour profile.
- Any other bottle takes the closest Profile, judged from its tasting notes. Decide smoke first: when smoke is present, choose among Lightly Peated, Peated, Heavily Peated, Smoky & Fruity and Oily & Coastal; when it is absent, choose among the rest.
- With no tasting notes, Profile stays blank.

### Writing style

- Punctuate with commas, semicolons, parentheses and full stops; use no em dashes.
- Every cell reads as finished prose: no hedges such as "likely" or "unverified", no notes to the owner, no placeholders or research instructions. Doubts go in your reply.
- Leave chill filtration and added colouring out of every cell.
- Keep prose concise. A longer paragraph is for a bottle with a genuinely important story.
