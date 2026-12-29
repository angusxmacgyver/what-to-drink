## Agent skills

### Issue tracker

Issues live in GitHub Issues (`angusxmacgyver/what-to-drink`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Start here

Before any work, read:

- `PROJECT.md`: the **Next session** paragraph and **In GitHub**.
- `GLOSSARY.md`, and any ADR in `docs/adr/` that touches the area. Use the glossary's terms in code, tests, commits and PRs.
- `DESIGN.md`, for any UI work.

If `npm` or `npx` is not on `PATH`, prepend `$HOME/.nvm/versions/node/<version>/bin`. `.claude/dev-with-node.sh` shows how.

## Working agreement

These rules apply to every agent in this repo, whatever the tool. The owner reviews each step.

- **A label is not a go.** `ready-for-agent` means a ticket is specified well enough to build. It does not mean start it. A skill's "AFK agent" wording never overrides this. Work only on the ticket the owner names in the current session. If asked to "pick up the next one", propose the ticket and wait. The one exception is a spec batch, below.
- **One ticket, one branch, one PR.** Name the branch `feat/<issue>-<slug>`. Never push to `main`.
- **Work with no ticket** is only docs or chores that change no app behavior, and only when the owner asks for it in the current session. Name the branch `docs/<slug>` or `chore/<slug>`, use the matching Conventional Commit type, and leave `Closes #N` off the PR. If the change would alter what the app does, it needs a ticket.
- **Never merge a PR, and never close or relabel an issue** unless the owner asks in the current session. Opening a PR is where you stop. Issues close from the PR's `Closes #N` when the owner merges.
- **Stop after each step.** Summarize what changed and why it satisfies the step, run the checks, then ask: "Step X implemented. Ready to commit?" Do not start the next step.
- **Tests first.** Write the test that proves the behavior, watch it fail, then implement. Use `tdd` for features and bug fixes.
- **No scope creep.** Do not fix nearby bugs or refactor unrelated code. If a step would change more than about 200 lines, stop and suggest splitting it.
- **Atomic commits** in Conventional Commit form (`feat(filters): ...`, `docs(project): ...`). The owner approves the commit before you make it.
- **PR bodies** say what changed, why, notes for the reviewer, and the checks you ran. End with `Closes #N`, or leave it off for work with no ticket.
- **A rule or tool that blocks you** is a stop. Tell the owner. Do not work around it by another route (for example `gh api`).
- **Check before you say done:** `npx tsc -b`, `npm test`, and `npm run build` all pass. Say which ones you ran.
  - **Docs-only exception:** when no changed file is part of the app, don't run them. The app is `src/`, `worker/`, `scripts/`, `data/`, `public/`, `index.html`, `schema.sql`, `wrangler.toml`, `vite.config.ts`, `package.json`, `package-lock.json` and `tsconfig*.json`. Markdown, `docs/`, `.claude/` and `.gitignore` are not. Say in the PR that the checks were skipped because nothing in the app changed. Any app file in the change brings the checks back.
  - **Keep the checks light:** `npm test` runs at most four test workers, set in `vite.config.ts`. Don't raise the limit or override it. Run the three checks one at a time. While working, run only the test files you need (`npx vitest run <file>`), and run the full suite once at the end.
- **Keep the record true.** If your change makes `PROJECT.md` or `GLOSSARY.md` wrong, fix them in the same commit. If a ticket's order or status changed, update the **Next session** paragraph in `PROJECT.md`.
- **Say what you did not do.** End every turn with what is finished, what is in progress, and what you left alone. Do not leave work half-done between turns without saying so.
- **Data and secrets:** never commit `.env`, `.dev.vars`, or the owner's workbook. Never run a full replace or any write against the live D1 database.

## Spec batches

A spec is a parent issue with child tickets. When the owner names a spec in the current session and asks for all of it, the rules below replace the per-step stops, the commit approvals and the 200-line limit. Every other rule stands.

- **Confirm first.** List the child tickets in the order you will take them, what blocks each one, and the checkpoints the spec names, or say that it names none. Wait for the owner's yes. After that, work without asking until a checkpoint or a stop.
- **One spec branch.** Cut `spec/<issue>-<slug>` from `main`. All of the spec's work lands there. Never rewrite its history.
- **Roles.** One manager session runs the spec. It never writes code and never reviews. For each ticket it starts an implementer subagent in its own worktree, on `feat/<issue>-<slug>` cut from the spec branch. When the implementer is done, it starts a separate reviewer subagent that runs `/code-review`, the Standards and Spec review, against the spec branch.
- **Order.** Take one ticket at a time. Start a ticket only once every ticket that blocks it is on the spec branch.
- **A ticket lands** once its review passes and `npx tsc -b`, `npm test` and `npm run build` pass. The manager squash-merges it onto the spec branch as one Conventional Commit that names the ticket, then pushes the spec branch without asking. It pushes no other branch.
- **A failed review** goes back to the implementer, and a reviewer runs again. After two failed rounds on one ticket, stop and report.
- **Stop** at each checkpoint the spec names: those are the owner's review steps. Also stop when the spec, a ticket or `DESIGN.md` doesn't answer a question, when a check fails and the fix is outside the ticket, or when the work would touch anything outside the spec's tickets. Never guess to keep going.
- **Finish.** After the last ticket and the last checkpoint, a fresh reviewer runs `/code-review` on the whole spec branch against `main`, and its findings go back to an implementer as above. Then the manager opens one PR from the spec branch to `main` that closes the spec and each child ticket, and stops. Only the owner merges it.

## README timeline

Any work that adds or changes a feature also adds an entry to the **Timeline** section of `README.md`, in the same commit as the work. If the section doesn't exist yet, create it at the end of the README. Entries are newest first. Each one gives the date the work landed on `main`, the feature in one sentence of about 200 characters using `GLOSSARY.md` terms, and the issue it closes. Leave out layout detail such as pixel sizes and every edge case; the PR and the tests hold those.

## Design

`DESIGN.md` is the language of the app: its look, its tokens and its screens. Read it before any UI change, build from it, and don't invent styling it doesn't cover. If it doesn't answer a question, stop and ask the owner. If your change makes it wrong, fix it in the same commit.