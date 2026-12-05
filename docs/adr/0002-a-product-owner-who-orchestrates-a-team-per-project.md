# 0002. A product owner who orchestrates a team per project

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

The owner is either a developer who wants part of an existing project maintained, or a technical client with an idea.
Either way they act as a client: they want to make the decisions that are theirs, not review every diff. A fixed
pipeline of agents, the same for every change, leaves nobody holding the whole picture. It also spends as much on a
one-line fix as on a payment flow.

## Decision

- The **product owner** is the main Claude Code session. It collects context before deciding, keeps the roadmap and
  the sprint goal, slices tickets, assigns work to subagents with context pointers, and talks to the owner in
  business terms.
- **Subagents**: researcher, tech lead, developer, QA, DevOps. Each project chooses three to eight roles at
  onboarding, with the cheapest model or runtime that does each job, recorded in `.asf/team.md`.
- **Two ways in** (`/asf:onboard`): a new idea (interview, market research, stack chosen by the tech lead), or an
  existing repository (map the code first, then agree on the part the team owns).
- **The owner decides** scope and priorities, cost (paid services, new accounts), what cannot be undone, and releases.
  The team decides the rest. A question to the owner comes with options and a recommendation. When the team is
  unattended, it goes on the ticket as `waiting-owner`, and the team works on something else.
- **Process scales with risk.** A small ticket gets the build, the checks and the tech lead's review. A normal one
  also gets QA with evidence. A risky one (money, keys, personal data, irreversible changes, public contracts) also
  gets a plan, tests written first, and the owner's approval.

## Consequences

- The quality of the team depends on the product owner's judgement. The skills ask it to read before deciding and to
  get missing facts from the researcher.
- There are no specialist reviewers by default. Security, for example, has no dedicated role yet.
