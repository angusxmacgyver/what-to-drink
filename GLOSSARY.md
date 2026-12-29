# What To Drink

A personal whisky cellar: the bottles still on hand, and the record of what was taken from them.

## Identity

**Bottle**:
One physical bottle. Several bottles can be the same expression.
_Avoid_: Stock, unit

**Backup**:
A closed bottle of an expression, shown collapsed as closed and where it sits.
_Avoid_: Spare, extra, stock

**Hero bottle**:
The one bottle that stands for its expression in the Library: the open bottle, or the most recently changed when several are open or none is. The Detail and the Wheel picture are drawn from it, and the expression's other bottles wait behind a caret.
_Avoid_: Main bottle, first bottle, representative

**Expression**:
A particular whisky — the producer and the bottling — shared by every bottle of it.
_Avoid_: Product, SKU, bottling

**Producer**:
The name a bottle is grouped under: a distillery such as Ardbeg, or a blender such as Compass Box.
_Avoid_: Distillery (for blenders too), brand, maker

**Place**:
A building where a cellar keeps bottles, named by its owner. Naming a new Place in an Import Template creates it. This cellar's two Places are the House and the Apartment.
_Avoid_: Site, building, venue

**Location**:
Where a bottle sits inside its Place, such as a cabinet or a shelf.
_Avoid_: Place, spot, position

**House**:
The place a bottle is kept when it is not at the apartment.
_Avoid_: Home

**Apartment**:
The other place a bottle can be kept.
_Avoid_: Flat

## Casks

**Primary cask**:
The kind of cask or casks a bottle's whisky matured in for most of its time, written as short tags such as Ex-bourbon or Oloroso sherry. A bottle with none recorded has no primary cask.
_Avoid_: Cask type, SMWS cask, main cask

**Secondary cask**:
The kind of cask or casks the whisky was moved into to finish, written as short tags such as Rum or PX sherry. A bottle with none recorded has no secondary cask.
_Avoid_: Finish, secondary maturation

**SMWS cask**:
The Society's own description of the cask a Society bottle came from. It is shown with the bottle and is not a primary cask.
_Avoid_: Primary cask, cask type

**Secondary maturation**:
The Society's own account of how a Society bottle moved between casks. It is shown with the bottle and is not a secondary cask.
_Avoid_: Secondary cask, finish

## Flavor

**Profile**:
A bottle's overall character, as one value from a fixed list such as Peated or Spicy & Sweet. The Flavor Wheel gives the detail. A bottle with no tasting notes has no Profile.
_Avoid_: Theme, SMWS Theme, style

**Flavor Wheel**:
The vocabulary for how a bottle tastes, in three levels: Family, Subgroup, and Descriptor, as in Fruity, Citric, orange. It is not the fancy wheel. A bottle with none recorded has not been tasted for it yet.
_Avoid_: Flavor taxonomy, flavor families, fancy wheel

**Family**:
The top level of the Flavor Wheel, such as Fruity. Each Family has its own color, which everything under it shares.
_Avoid_: Flavor family, category

**Subgroup**:
The middle level of the Flavor Wheel. Each Subgroup belongs to exactly one Family, as Citric belongs to Fruity.
_Avoid_: Sub-characteristic, sub-category

**Descriptor**:
The bottom level of the Flavor Wheel. Each Descriptor belongs to exactly one Subgroup, as orange belongs to Citric.
_Avoid_: Flavor note, tasting note, tag

**Characteristics**:
A bottle's Subgroups, each with the Descriptors under it, shown together in their Family's color. Rows and the Detail show them. A Stray term keeps the same shape, in no Family's color.
_Avoid_: Flavor tags, sub-characteristics

**Family block**:
The Detail's way of showing Characteristics on a wide screen: one block for each Family the bottle carries, with that Family's Subgroups running along it.
_Avoid_: Family group

**Stray term**:
A Family, Subgroup, or Descriptor on a bottle that matches nothing on the Flavor Wheel. It shows as typed, in no Family's color.
_Avoid_: Unknown term, orphan

**Missing parent**:
A Descriptor on a bottle without any Subgroup it belongs to, or a Subgroup without any Family it belongs to.
_Avoid_: Orphan, missing Family

**Wheel report**:
What in a workbook does not fit its Flavor Wheel, such as stray terms and missing parents, shown before an import is saved. It never stops an import.
_Avoid_: Dry run, validation, wheel errors

**Wheel picture**:
The drawing of a bottle's Flavor Wheel, with every Family drawn and each Family the bottle carries filled out from the hub by its Family strength. A Family the bottle does not carry is drawn faded, and a bottle with no wheel terms shows a wheel with no Family lit. It is not the fancy wheel.
_Avoid_: Flavor wheel picture, fancy wheel, radar, chart

**Family strength**:
How much of a Family a bottle carries, from 0 to 1. It averages the weights of the Family's Subgroups: a Subgroup the bottle lists, or has a Descriptor under, weighs half, and each of its Descriptors the bottle has adds to that, up to full at three. A Family the bottle lists, or has a lit Subgroup in, is at least 0.1.
_Avoid_: Intensity, score, weight

## The Flavor screen

**Flavor**:
The screen of interactive flavor charts. Analytics is the screen of counts.
_Avoid_: Flavor page, flavor analytics

**Cellar wheel**:
The drawing of the Flavor Wheel for many bottles at once, either the whole cellar or one Producer. It has a ring each for Family, Subgroup and Descriptor, and on a Phone only the first two. A Wheel picture is one bottle's.
_Avoid_: Wheel picture, fancy wheel, Palate, word cloud

**Share**:
The part of the bottles on the Cellar wheel that carry a Family, Subgroup or Descriptor, as in 87 of 92 Ardbeg bottles. Bottles with no wheel terms are left out.
_Avoid_: Strength, intensity, Family strength

**Vs cellar**:
A Producer's Share set against the whole cellar's, that Producer included. Both sides count all bottles, or both count only open ones.
_Avoid_: Lift, versus average

## The Library screen

**Phone**:
A narrow screen, or a short touch screen such as a phone held sideways. It is decided by the screen's size, never by the device.
_Avoid_: Mobile, small screen

**Distillery banner**:
The filled heading over one distillery's bottles in the Library, with its name and counts. It stays in view while that distillery's bottles pass, until the next distillery's banner pushes it out.
_Avoid_: Distillery header, group header, sticky header

**Pinned line**:
On a Phone, an opened expression's line, held right under its Distillery banner while its Detail scrolls. Tapping it closes the Detail.
_Avoid_: Sticky row, sticky line

**Library bar**:
The bar that rises over the Library once its header has scrolled away. It holds a search box, the same search as the filter drawer's, and the Pick, so a bottle can be found without scrolling back up.
_Avoid_: Applied bar, Filter bar, floating bar

## Choosing bottles

**Library filters**:
Choices that narrow which bottles the Library shows. A Pick is chosen from the bottles they leave showing.
_Avoid_: Pick criteria, facets

**Pick modifier**:
A choice that changes how a Pick is chosen, never which bottles it can be chosen from. Anything that narrows the bottles is a Library filter instead.
_Avoid_: Pick criteria, Pick option, filter

**I feel fancy**:
A Pick modifier that shows the Pick landing on the fancy wheel. It never changes which bottle is chosen, and it clears after each Pick.
_Avoid_: Fancy mode

**Favor last third**:
A Pick modifier that makes each last-third bottle three times as likely to be the Pick as any other bottle showing. It stays on until it is turned off or the app is reloaded.
_Avoid_: Weighted, Last third only

## Taking a dram

**Pick a dram**:
Asking for a random suggestion of what to pour, drawn from the bottles the Library is showing, to cut an absurd number of options down to one. It never records a dram.
_Avoid_: Pour, roll, Pick a Dram screen

**Pick**:
One bottle chosen at random, from the bottles the Library is showing, to walk to. It is chosen at the House unless the Apartment is chosen. Choosing it does not record a taking.
_Avoid_: Pour, dram, Pick criteria

**Dram**:
A recorded taking from one bottle. It stays with that bottle, in the graveyard too, and it is not removed one at a time.
_Avoid_: Pour, pick, glass

**Dram count**:
How many drams have been recorded from one live bottle. It includes drams that have fallen off Recently poured.
_Avoid_: Volume, level, fill, remaining

**Pour This Dram**:
The owner action that records a dram from one bottle, once the owner PIN has been entered. A dram is never recorded any other way.
_Avoid_: Pouring now, Recently poured, pick, pour one

**Recently poured**:
The 25 most recent drams, kept with the shared cellar and shown in Analytics. A line remains here after its bottle is killed, until it ages out.
_Avoid_: Just poured, recent drams, history, pour log

**Last Poured**:
The mark on the expression that gave the newest dram. It shows in the Library while any bottle of that expression remains, open or closed, and also on the Graveyard bottle that dram emptied when the dram was a kill shot.
_Avoid_: Last Taste, last pour, latest, most recent

**Kill shot**:
The dram that emptied its bottle. After the bottle is killed, the bottle keeps the fact that a kill shot finished it.
_Avoid_: Kill, last dram, finish

**Last third**:
A bottle whose remaining whisky is in its last third.
_Avoid_: Low, nearly empty, running out

**Graveyard**:
A killed bottle, listed on its own with its details, its drams, the day it was finished, and whether a kill shot finished it. It is no longer in the Library and cannot be picked.
_Avoid_: Empty, fallen

**Date finished**:
The day a bottle was sent to the graveyard.
_Avoid_: Date emptied

**Revive**:
Returning a graveyard bottle to the Library as an open bottle. A kill shot that finished it becomes an ordinary dram.
_Avoid_: Undo kill, restore

## Bringing in a cellar

**Import Template**:
The workbook a cellar is written into before it is imported: open bottles, closed bottles, and the graveyard on their own tabs, with the Flavor Wheel and the Profiles alongside for reference.
_Avoid_: Import sheet, inventory file

**Research Guide**:
The instructions an owner gives an AI agent to fill in an Import Template from verified sources. Anything it cannot prove for the exact release stays blank.
_Avoid_: Lookup prompt, whisky lookup
