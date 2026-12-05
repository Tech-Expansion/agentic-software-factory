# 0003. State in markdown, work in worktrees

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

Sessions stop: a usage limit, a timeout, the owner closing the terminal. The next session must pick up where the
last one stopped, without a database or a service. The owner wants tickets kept in the project as markdown, and
mirrored to Jira or another tracker only when a project asks for it.

## Decision

- A project's state is in `.asf/`, committed with the code: `team.md`, `context/` (product, market, tech, ops,
  roadmap), `tickets/` and `sprints/`. `GLOSSARY.md`, `CODING_STANDARDS.md` and `docs/adr/` sit at the root.
- A ticket has a status (`draft`, `ready`, `doing`, `waiting-owner`, `done`, `dropped`), a size (`small`, `normal`,
  `risky`) and its blockers (`blocked_by`). The frontier is the ready tickets whose blockers are done or dropped.
- A ticket is built in its own worktree, `.asf/worktrees/<id>`, on branch `asf/<id>`, created by `asf start <id>`.
- Run state (`.asf/runs/`, `.asf/worktrees/`) stays out of git.
- An external tracker is a mirror kept by the product owner with the tools `team.md` lists. It is not an adapter in
  code.

## Consequences

- Any session, attended or not, resumes from files and worktrees.
- The `asf` command reads only flat frontmatter, so a ticket's fields stay simple.
- The team's records are committed on main in the root checkout. That checkout stays on main while the team works.
