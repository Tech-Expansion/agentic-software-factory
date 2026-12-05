# 0005. Unattended runs and usage limits

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

The owner wants the team to work on its own, day and night. A subscription session stops when its usage limit runs
out and starts again when the limit resets. A plugin alone cannot outlive the session it runs in.

## Decision

`asf loop`, in the project's folder:

- Decides from the files alone whether there is work (a ticket in progress, a ready ticket on the frontier, a sprint
  to close, a sprint to plan when the retro allows it). With no work, it spends no tokens.
- With work, it starts `claude -p "/asf:run"` with stream-json output and `--permission-mode dontAsk`, so it uses the
  project's permission rules and never waits for a prompt.
- On a rejecting `rate_limit_event`, it waits until the limit's reset time, then resumes. Without a reset time it
  backs off, from 15 minutes up to an hour.
- It stops a run after `max_run_minutes`, backs off after errors, and slows down when two runs in a row change
  nothing.
- It logs each run (session, time, cost, outcome) to `.asf/runs/<date>.jsonl`, keeps a heartbeat in
  `.asf/runs/loop.json`, holds a lock so only one loop runs per project, and runs the `notify` command from `team.md`
  when something waits for the owner.

Keeping it alive is the operating system's job: `tmux`, `nohup`, a systemd user service, or cron with `--once`.

## Consequences

- A stop at any point loses nothing but the session's unsaved thinking. The skills keep progress in files.
- A product owner that keeps failing the same way is noticed by the stall check, not by a budget.
