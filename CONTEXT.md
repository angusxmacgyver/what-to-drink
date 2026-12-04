# What To Drink

A personal whisky cellar app: a searchable book of the bottles you own and a randomizer for picking a pour. One codebase, run separately by each person for their own cellar.

## Distribution

**Upstream**:
The shared codebase that every Instance runs, maintained by Max.
_Avoid_: main repo, Max's repo, the app (when meaning the code)

**Instance**:
One person's running copy of What To Drink: their fork, their hosting and their own cellar data. Max's cellar is an Instance like any other.
_Avoid_: deployment, site, copy, install

**Owner**:
The one person who manages an Instance's cellar. An Instance has exactly one Owner.
_Avoid_: admin, user

**Guest**:
Anyone viewing an Instance who is not acting as its Owner.
_Avoid_: visitor, reader

## Cellar

**Bottle**:
One physical bottle. Two identical bottles on a shelf are two Bottles.
_Avoid_: item, entry, row (outside the Import Template)

**Expression**:
A distinct whisky release, identified by Distillery/Producer plus Bottling. Several Bottles can share one Expression; their count is its **Stock**.
_Avoid_: product, SKU

**Status**:
Where a Bottle is in its life: Open, Closed or Killed.
_Avoid_: state, condition

**Killed**:
The Status of a finished Bottle. Killed Bottles live in the Graveyard and nowhere else. "Graveyard" is accepted as a synonym on import.
_Avoid_: empty, finished, dead, fallen soldier

**Place**:
A physical site where an Owner keeps Bottles, such as House, Apartment or Scotland. Each Instance defines its own Places, and every Bottle is at exactly one.
_Avoid_: location (see below), site, home

**Location**:
Where a Bottle sits within its Place, such as "Bar" or "top shelf". Free text and may be blank.
_Avoid_: place, shelf position, spot

## Surfaces

**Library**:
Every Bottle that is not Killed, grouped by Expression.
_Avoid_: catalog, inventory, collection

**Pick a Dram**:
The randomizer that picks one Bottle to pour, by default an Open Bottle at the Place the Owner is in.
_Avoid_: randomizer, roulette

**Graveyard**:
The browse-only list of Killed Bottles.
_Avoid_: archive, history

## Flavor

**Profile**:
The single overall character of a Bottle, such as "Spicy & Sweet" or "Heavily Peated". Adapted from the SMWS flavour profiles.
_Avoid_: theme, style, category

**Family**:
A broad flavor group on the wheel, such as Smoke, Coastal or Fruit (Fresh). A Bottle can have many.
_Avoid_: flavor category, wheel segment

**Sub-Characteristic**:
A specific flavor within exactly one Family, such as Citrus within Fruit (Fresh).
_Avoid_: note, descriptor, tag

**Glossary**:
The fixed, Upstream-defined list of every allowed Profile, Family and Sub-Characteristic. Instances cannot change it.
_Avoid_: wheel (when meaning the whole list), taxonomy, vocabulary

**Tasting Notes**:
Nose, palate and finish prose taken from a source for that exact release. Families and Sub-Characteristics are derived only from these.
_Avoid_: description, review

## Getting bottles in

**Import Template**:
The one spreadsheet layout every Instance imports from: one row per Bottle, plus a Glossary sheet.
_Avoid_: workbook (when meaning the template), ingest file

**Research Guide**:
The instructions an Owner gives an AI agent, along with a partly filled Import Template, so the agent can fill in the remaining columns from verified sources.
_Avoid_: prompt, lookup sheet, research skill

**Replace Import**:
An import that replaces the whole cellar with the sheet's contents.
_Avoid_: refresh, re-ingest

**Merge Import**:
An import that adds the sheet's Bottles to the existing cellar after a preview.
_Avoid_: append, add import
