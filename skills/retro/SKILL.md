---
name: retro
description: The ASF sprint retrospective - what went well and badly, and changes that make the next sprint better, for the product and for the team's process. Use after the sprint review.
---

Load the `asf:product-owner` skill first.

## Evidence, not impressions

Read the sprint's tickets and their notes, git history, `.asf/runs/*.jsonl` (runs, failures, usage limits, cost),
the tech lead's "prevent" findings, and, if you need detail, the Claude Code transcripts of the runs.

Look for:

- Rework: tickets that went back to the developer, and why.
- Missed context: a decision made on a wrong or missing fact; research that came too late.
- Waste: expensive runs, a model stronger than the work needed, steps that added nothing, searches that took long.
- The owner: questions they should not have been asked, and decisions taken without them that they reversed.
- The product: what users or monitoring say, if anything.

## Changes, cheapest that holds

For each finding, choose the first option that would have prevented it:

1. A **deterministic check**: a lint rule, a test, a type, a script, a CI job, a hook.
2. A **tool or script** that makes the right way the easy way.
3. A rule in `CODING_STANDARDS.md` (read at review).
4. An edit to `.asf/context/`, `GLOSSARY.md` or `.asf/team.md` (models, tools, roles).
5. Only then, a line of instruction.

Also remove what did not help: a role, a step, a rule nobody needed.

## Record

Write `## Retro` in the sprint file: went well, went badly, changes. Each change is a ticket for the next sprint,
or an edit done now if it is small and inside the team's records. A change to the ASF plugin itself (its skills,
agents or script) goes to `.asf/factory-feedback.md` for the owner to take to the factory. Set `next:` in the sprint
file to `plan` if the team may plan the next sprint on its own and the roadmap has more, otherwise `wait-owner`.
Commit the records.
