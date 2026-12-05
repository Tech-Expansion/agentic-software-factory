# 0006. Sprints and retros: checks before prompts

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

The team should get better at the project and at its own process over time. Instructions added to prompts pile up,
age as models change, and are followed unevenly. Deterministic checks hold. Measuring the team on synthetic eval
cases once cost the owner a full usage window, before any real product existed.

## Decision

- Work runs in **sprints**: plan, run, review, retro. One file per sprint in `.asf/sprints/`.
- The **review** shows what shipped, with evidence, and what waits for the owner.
- The **retro** works from evidence: tickets, git history, run logs, transcripts. Each finding goes to the cheapest fix
  that would have prevented it, in this order: a deterministic check, a tool or script, `CODING_STANDARDS.md`, a
  context or team edit, and only then a line of instruction. Steps that did not help are removed.
- A change to ASF itself goes to `.asf/factory-feedback.md`, for the owner to bring back to this repository.
- ASF is measured on real sprints (tickets delivered against planned, cost per ticket, questions asked of the owner,
  findings turned into checks), not on an eval harness.

## Consequences

- Improvements to ASF need a real project to surface them.
- No cheap regression signal for the plugin's prompts. `npm test` covers the `asf` command and the hook.
