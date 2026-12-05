# 0001. A plugin inside the user's own Claude Code

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

ASF is meant to be a product other people run, not a hosted service. Anthropic's terms bar third parties from
offering claude.ai sign-in or subscription limits in their own products. Agent harnesses such as Claude Code already
ship subagents, skills, hooks, worktrees and headless runs, and they improve every month. A runner of our own that
drives the CLI would have to keep up with them, and it would be closer to the terms question.

## Decision

- ASF is a **Claude Code plugin**: role subagents, skills and hooks. It runs in the user's own Claude Code, signed in
  with their own subscription, on their own machine.
- A small **`asf` command** (plain Node, no dependencies) does only what must not depend on a model: setting up a
  project, the merge gate, the board, the release, and unattended runs ([0005](0005-unattended-runs-and-usage-limits.md)).
- ASF never calls a model API and never reads, stores or forwards credentials. It never passes `--bare` to Claude
  Code, because `--bare` ignores the subscription sign-in.
- Skills use the open Agent Skills format, so Codex, Gemini CLI and opencode can read them. Orchestration is Claude
  Code first.

## Consequences

- Each new Claude Code feature is available to ASF without ASF code.
- Orchestration depends on Claude Code. Another harness would need its own agents and hooks.
- `claude -p` on a schedule, on the user's machine, is the remaining terms question. Ask Anthropic before promoting
  ASF as a product.
