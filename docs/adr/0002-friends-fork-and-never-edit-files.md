# Friends fork Upstream and never edit a file in their fork

Friends need Max's updates without knowing git. A GitHub fork with the "Sync fork" button is the only option that gives that: a template repo or the "Deploy to Cloudflare" button creates a copy with no update path. Sync only stays conflict-free if a fork never diverges, so **all Instance-specific settings live outside the repo**: the cellar name and Places are saved in the Instance's database through a first-run setup screen, and the Owner PIN is a Cloudflare secret.

## Consequences

- Nothing Instance-specific may be added to tracked files: no account IDs, names, Places or PINs. This includes Max's own Instance.
- Upstream `main` must always be deployable, because a friend may sync at any moment. Work keeps happening on branches merged by PR. There is no separate stable branch or release process unless that bites.
- Owner actions stay locked until the PIN secret is set. There is no default PIN on a deployed Instance.

## Considered Options

- A config file friends edit (rejected: conflicts whenever Upstream touches it).
- Deploy to Cloudflare button (rejected: clones rather than forks, so no "Sync fork").
