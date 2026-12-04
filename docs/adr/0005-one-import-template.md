# One Import Template; the legacy workbook ingest and SMWS mapping are removed

Ingest used to read Max's own multi-sheet workbook (Open Bottles, Closed Bottles, SMWS, Fallen soldiers, Apartment) with SMWS-specific column mapping. Friends shouldn't inherit code built around one person's spreadsheet, and keeping two ingest paths doubles upkeep. There is now one **Import Template**: a single sheet (xlsx or CSV), one row per Bottle, with a Status column (Open / Closed / Killed, with Graveyard accepted as Killed), a Glossary sheet listing allowed terms, and no dropdowns.

- **Required:** Distillery/Producer, Bottling, Status, Place, Age (number or NAS), ABV, Region, Country.
- **Optional:** Location, Notes, Profile, Cask Type, Finish, Tasting Notes, Families, Sub-Characteristics.

Import is strict where in-app Add is lenient. A row missing a required field is flagged in the preview and not imported, while adding a single Bottle in the app still allows sparse fields. A Place that doesn't exist yet prompts "add it?", so a friend's first import can define their Places.

## Consequences

- SMWS bottles become ordinary rows: Bottling is "code + US name", and SMWS-only details go into Notes, Cask Type and Finish. Every Expression's key is Distillery/Producer + Bottling.
- Max moves his own cellar to the template and imports it through the normal import screen, as the first user of the new path. Only then is the old mapper deleted.
- "Theme" is renamed Profile everywhere.
