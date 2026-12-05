# 0015. v2: a plugin with a product owner who orchestrates

Status: accepted
Date: 2026-12-05
Deciders: project owner

Supersedes ADR 0003 (the runner), 0005 (the tracker through `acli`), 0007 (lessons as runner proposals), 0008 (checks
in the builder's session through the runner's Stop hook), 0009 (product overrides and the quick workflow) and 0011
(the deploy pipeline in the runner). Amends 0001 (still inside the user's own CLI, now as a plugin rather than a
runner that drives it), 0002 (the product side is `.asf/`), 0004 and 0014 (the sandbox is Claude Code's own setting,
still off by default), 0006 and 0013 (main is the development line, production moves only on the owner's release),
0010 and 0012 (the team is chosen per project; the product owner orchestrates).

## Context

v1 was a Node runner of about 5,000 lines. For every step it started `claude -p` or `codex` as a subprocess, and it
enforced policy in code, with 14 JSON schemas, 3 fixed workflows and an eval harness. The pilot, in November 2026,
delivered 2 of its 20 items before it stopped:

- Every item went through the same pipeline. A monorepo setup item cost about $9 at API prices, and the security and
  UX reviewers ran on it although it had no UI and no secrets.
- The orchestrator was code, so no agent held the picture of the whole project. Learning happened per item, after
  rework, never per sprint.
- Only one way in, a product started from an idea. There was no path to maintaining an existing repository.
- The runner rebuilt what the agent harnesses ship and keep improving: subagents, skills, hooks, worktrees, and runs in
  the background and on a schedule.

The owner asked for a factory that is effective (a product owner who collects context before deciding, and a team
that improves through sprint retros), adaptable (a developer's existing project or a technical client's idea; tools
and models chosen per project) and lightweight (few rules that age, easy to read, no wasted tokens).

## Options considered

1. **Keep the runner and slim it.** Keeps the hard guarantees in code. The cost of every new behaviour stays the same,
   and the runner still competes with the harness.
2. **A Claude Code plugin, and nothing else.** The lightest option. A plugin cannot keep working through the night, or
   after a usage limit stops the session.
3. **A Claude Code plugin with a small keeper script.** The plugin holds the team, skills and hooks. A script with no
   dependencies restarts the work unattended and waits out usage limits. It also does the few things that must be
   deterministic: the board, and the merge gate.

## Decision

Option 3.

- **Plugin.** `agents/` holds the roles, `skills/` the processes, `hooks/` the guard on production. The product owner
  is the main session and orchestrates. Researcher, tech lead, developer, QA and DevOps are subagents, each with the
  model its work needs.
- **Per project.** `/asf:onboard` takes a new idea or an existing repository. It writes `.asf/team.md` (roles, models,
  tools, scope, settings), `.asf/context/` (product, market, tech, ops), and the project's `.claude/settings.json`
  (permissions).
- **Sprints.** Plan, run, review, retro. A retro finding becomes a check or a script first, a standards or skill edit
  second, a prompt line last.
- **State is markdown.** Tickets in `.asf/tickets/`, with a status and blocking edges. Sprints in `.asf/sprints/`. A
  ticket's work happens in a worktree on branch `asf/<id>`, so a stopped session resumes where it was.
- **Keeper script (`asf`).** `asf loop` runs `claude -p "/asf:run"` whenever there is work, waits out usage limits
  until they reset, and restarts after a crash or a timeout. It spends no tokens while there is no work. `asf merge`
  runs the checks and the secret and test-tampering scans before a ticket reaches main. `asf status` is the board.
- **Other models.** Codex, opencode, Gemini CLI and browser sessions (ChatGPT, Gemini, NotebookLM through a Chrome
  profile) are reached through the `delegate` and `research` skills, configured in `team.md`. They are not adapters
  in code.
- **Engineering skills** (TDD, code review, debugging, grilling, domain modelling, tickets, prototypes) come from the
  `mattpocock-skills` plugin, not copies of our own.
- **Removed:** the runner, the schemas, the policies and workflows, the eval harness, and the long docs.

## Consequences

- Guarantees that hold whatever a model does: production moves only on the owner's release (hook plus branch
  protection); nothing reaches main without the checks and the scans (`asf merge`); agents do not push or rewrite
  history (the project's permission rules). Everything else is the team's judgement, checked by the tech lead's
  review.
- Orchestration depends on Claude Code. The skills stay portable, as the open Agent Skills format.
- The factory is no longer measured on synthetic cases. It is measured on real sprints: tickets delivered against
  planned, cost per ticket, questions asked of the owner, and what the retros turned into checks.
- The subscription-terms question in ADR 0001 narrows to `claude -p` running on a schedule on the user's own
  machine. Ask Anthropic before promoting ASF as a product.
