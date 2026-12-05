---
name: onboard
description: Set up an ASF team for this project, from a new idea or an existing repository. Writes the team, the context and the first backlog.
disable-model-invocation: true
---

Load the `asf:product-owner` skill first.

## 0. Prepare

If `.asf/team.md` does not exist, run `asf init`. If `asf` is not found, tell the owner to install it (see the
plugin's README) and stop.

Ask the owner one question: **is this a new idea, or an existing project the team should work on?**

## 1a. A new idea

1. Interview the owner until the idea is clear: who it is for, the problem, what they use today, what success looks
   like, and what must never happen. Use the `grilling` and `domain-modeling` skills if they are available. One
   question at a time; "decide for me" is a valid answer, recorded as an assumption.
2. In parallel, have the `researcher` scan the market and the alternatives, with sources, into
   `.asf/context/market.md`.
3. Write `.asf/context/product.md`: the problem, the users, the hypothesis, the success metric, what is out of scope.
4. Have the `tech-lead` choose the stack from those two files and the owner's constraints (budget, hosting, devices,
   integrations). It records an ADR in `docs/adr/` and fills `.asf/context/tech.md` and the `setup` and `checks`
   lines of `.asf/team.md`. The first ticket scaffolds the project so that `setup` and `checks` pass; until it lands,
   `asf start` lets `setup` fail.

## 1b. An existing project

1. Map the repository yourself, or with an Explore subagent: what it does, its stack, how it is built, tested and
   deployed, its CI, its docs and ADRs, open issues and TODOs. Read before asking.
2. Ask the owner which part the team owns (for example "the API", "everything", "ops and monitoring only"), what
   must not be touched, and how the work should reach them (local branches, pull requests, a tracker).
3. Write `.asf/context/product.md`, `tech.md` and `ops.md` from what you found. Mark what you inferred.
4. Set `setup` and `checks` in `.asf/team.md` from the project's own scripts and CI. Run them once. If they fail on
   main, that is the first ticket.

## 2. The team

Fill in `.asf/team.md` with the owner:

- **Roles**: three to eight, sized to the scope. A small scope needs PO, developer and tech lead; add QA for
  user-facing work, DevOps for anything deployed, a second developer only when there is parallel work.
- **Models**: per role, the cheapest one that does the job. Claude by default; Codex, opencode or Gemini CLI where
  they fit and are installed (check with `which`); browser LLMs through the Chrome profile for research.
- **Tools**: what the team may use and how (tracker, docs, hosting, servers, monitoring). Only what this project
  needs.
- **Autonomy**: whether the team may plan the next sprint on its own from the agreed roadmap, or waits for the owner
  after each sprint.
- **Settings**: `main_branch`, `production_branch`, `remote`, `notify` (for example a desktop notification or a chat
  webhook command).

Add tool permissions the team needs to `.claude/settings.json` (MCP servers, CLIs). Keep the deny rules `asf init`
wrote.

## 3. The first backlog

Write `.asf/context/roadmap.md`: the next few milestones, each with its outcome. Then run the `asf:plan` skill for
the first sprint.

Commit `.asf/`, `docs/`, `GLOSSARY.md`, `CODING_STANDARDS.md`, `.gitignore` and `.claude/settings.json` with
`chore(asf): onboard`. Tell the owner how to leave the team working: `asf loop`, and `asf status` to check in.
