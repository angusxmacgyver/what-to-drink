@AGENTS.md

## Claude Code notes

`AGENTS.md` above is the working agreement. Read it first and follow it exactly. This file only adds what is specific to Claude Code.

- **Start here:** read `PROJECT.md` (the **Next session** paragraph and **In GitHub**), `GLOSSARY.md`, and any ADR in `docs/adr/` that touches the area. Use the glossary's terms in code, tests, commits, and PRs.
- **Node:** if `npm` or `npx` is not on `PATH`, use `.claude/dev-with-node.sh` as the pattern: prepend `$HOME/.nvm/versions/node/<version>/bin`.
- **Permissions:** `.claude/settings.json` denies `gh pr merge` and pushes to `main`, and asks before `git push`, `gh issue close`, and `gh issue edit`. Do not work around those by another route (for example `gh api`). If a rule blocks you, tell the owner.
- **Autonomy:** this repo's owner does not want unattended runs. Do not chain tickets. After one PR is open, stop and report. The one exception is the **Reskin exception** in `AGENTS.md`, once the owner says go in the session.
- **Skills:** if the matt-pocock skills are installed, `tdd`, `diagnosing-bugs`, `domain-modeling`, and `code-review` fit this repo. Their "AFK agent" wording does not override `AGENTS.md`: a ticket still needs the owner's go.
- **PR bodies:** follow the shape of PRs #84 and #86: what changed, why, notes for the reviewer, and the checks you ran. End with `Closes #N`.
