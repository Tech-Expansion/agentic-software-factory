---
name: run
description: Work the current ASF sprint - resume tickets in progress, build the ready ones, close the sprint when it is done. The entry point of unattended runs (asf loop).
---

Load the `asf:product-owner` skill first. You may be unattended: never wait for an answer; put questions on the
ticket and move on.

Run `asf status`. Then, in this order:

## 1. Tickets in progress (`doing`)

A previous session stopped mid-way (a usage limit, a timeout). Read the ticket's `## Notes` and its worktree
(`.asf/worktrees/<id>`, `git log` and `git status` there) and continue from the step it reached.

## 2. Ready tickets on the frontier

For each ticket whose blockers are done, up to the parallelism the team allows:

1. `asf start <id>` gives the worktree path.
2. **Risky only:** the `tech-lead` writes a plan in the ticket, and `qa` writes acceptance tests on the branch that
   fail before the build.
3. The `developer` builds in the worktree until the checks pass and commits on the branch.
4. **Normal and risky:** `qa` verifies against the criteria, with evidence (the `asf:verify` skill).
5. The `tech-lead` reviews the diff (`git diff <main>...asf/<id>` in the worktree).
6. A `fail` or `changes` verdict goes back to the developer with the findings. After two failed rounds, ask the
   `tech-lead` for the cause: re-plan, split the ticket, or ask the owner, in that order.
7. **Risky only:** before the merge, set `waiting-owner` with a short summary and the evidence, unless the owner has
   already approved it under `## Owner`.
8. `asf merge <id>`. It runs the checks and the scans and moves main. If it refuses, fix the cause on the branch;
   never work around it.

Record each step as one line in the ticket's `## Notes`. Commit the records.

## 3. Nothing left in the sprint

When every sprint ticket is `done`, `dropped` or `waiting-owner`, close it: run the `asf:review` skill, then the
`asf:retro` skill. Then, if `.asf/team.md` lets the team plan on its own and the roadmap has more, run the
`asf:plan` skill for the next sprint.

## Cost

Stop starting new tickets when what is left of the session will not finish one; leave a note on what is in
progress. Prefer the model `.asf/team.md` names for each role, and delegate well-scoped tickets to cheaper runtimes
where it says so.
