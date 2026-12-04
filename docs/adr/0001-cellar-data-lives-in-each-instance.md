# Cellar data lives in each Instance's own D1 database, not in git

Until now the cellar was `data/bottles.json` in the Upstream repo. Once friends fork Upstream, a data file in the repo means every fork inherits Max's Bottles, every "Sync fork" after a cellar update conflicts, and a friend's cellar is public (GitHub doesn't allow private forks of a public repo). So each Instance's data lives in its own Cloudflare D1 database. Upstream ships only an example cellar, and `bottles.json` leaves the repo.

## Consequences

- Friends get access only after Milestone 6 (D1) lands. Milestone 6 is built assuming the deploy isn't Max's.
- Git history is not rewritten. Max's past cellar stays in history, which is acceptable. Removal applies from now on.
- Max loses diffable cellar history in git. Export (ADR 0004) replaces it.
