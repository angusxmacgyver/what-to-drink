## Agent skills

### Issue tracker

Issues live in GitHub Issues (`angusxmacgyver/what-to-drink`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Working agreement

These rules apply to every agent in this repo, whatever the tool. The owner reviews each step.

- **A label is not a go.** `ready-for-agent` means a ticket is specified well enough to build. It does not mean start it. Work only on the ticket the owner names in the current session. If asked to "pick up the next one", propose the ticket and wait.
- **One ticket, one branch, one PR.** Name the branch `feat/<issue>-<slug>`. Never push to `main`.
- **Never merge a PR, and never close or relabel an issue** unless the owner asks in the current session. Opening a PR is where you stop. Issues close from the PR's `Closes #N` when the owner merges.
- **Stop after each step.** Summarize what changed and why it satisfies the step, run the checks, then ask: "Step X implemented. Ready to commit?" Do not start the next step.
- **Tests first.** Write the test that proves the behavior, watch it fail, then implement. Use `tdd` for features and bug fixes.
- **No scope creep.** Do not fix nearby bugs or refactor unrelated code. If a step would change more than about 200 lines, stop and suggest splitting it.
- **Atomic commits** in Conventional Commit form (`feat(filters): ...`, `docs(project): ...`). The owner approves the commit before you make it.
- **Check before you say done:** `npx tsc -b`, `npm test`, and `npm run build` all pass. Say which ones you ran.
  - **Docs-only exception:** when every changed file is Markdown, don't run them. Say in the PR that they were skipped because it is docs only. Any other file in the change brings the checks back.
  - **Keep the checks light:** `npm test` runs at most four test workers, set in `vite.config.ts`. Don't raise the limit or override it. Run the three checks one at a time. While working, run only the test files you need (`npx vitest run <file>`), and run the full suite once at the end.
- **Keep the record true.** If your change makes `PROJECT.md` or `GLOSSARY.md` wrong, fix them in the same commit. If a ticket's order or status changed, update the **Next session** paragraph in `PROJECT.md`.
- **Say what you did not do.** End every turn with what is finished, what is in progress, and what you left alone. Do not leave work half-done between turns without saying so.
- **Data and secrets:** never commit `.env`, `.dev.vars`, or the owner's workbook. Never run a full replace or any write against the live D1 database.

## README timeline

Any work that adds or changes a feature also adds an entry to the **Timeline** section of `README.md`, in the same commit as the work. If the section doesn't exist yet, create it at the end of the README. Entries are newest first. Each one gives the date the work landed on `main`, the feature in one sentence of about 200 characters using `GLOSSARY.md` terms, and the issue it closes. Leave out layout detail such as pixel sizes and every edge case; the PR and the tests hold those.

## Reskin exception (ends when the reskin PR merges or closes). Applies only to tickets under the reskin spec, once the owner says go in the session.

One manager session may start subagents, each on one ticket in its own worktree and branch.
Subagents may commit without approval. They never push, open PRs or touch issues.
The manager should assign a new agent to review each diff, run all checks and report to the manager who merges into feat/reskin.
The 200-line limit and per-step stops don't apply. The manager stops at each checkpoint, or when DESIGN.md doesn't answer a question.
One final PR goes from feat/reskin to main. Only the owner merges it. All other rules stand.