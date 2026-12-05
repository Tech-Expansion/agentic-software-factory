# 0004. What is enforced in code

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

Models get better quickly, and rules written for today's models age. A few things must hold whatever a model does,
because getting them wrong is costly or irreversible. Everything else is better left to the team's judgement, checked
by review, than written as a prompt rule.

## Decision

Enforced in code, with tests:

- **main is the development line; production is the owner's.** Production moves only when the owner runs
  `asf release`: a pull request when `team.md` names a remote, a fast-forward when it does not. Owners should add
  branch protection on the remote as well.
- **The merge gate.** Code reaches main only through `asf merge <id>`. It merges main into the ticket first, refuses
  added lines that look like secrets, refuses deleted or skipped tests on a risky ticket, runs the project's
  `checks`, then moves main forward.
- **The guard hook** (PreToolUse on Bash, active only in a project with `.asf/team.md`). It refuses pushes, merges
  and commits to production; force pushes and remote deletes; rewriting main; `gh pr merge` and `asf release` run by
  an agent; `--no-verify`; and commits of code on main. Only the team's records may be committed there. In the
  owner's own sessions, `ASF_GUARD=off` turns it off.
- **Permission rules** written by `asf init` into the project's `.claude/settings.json`: what unattended agents may
  use, and no reading of `.env` files or the user's SSH, AWS and `gh` credentials. Claude Code applies them only once
  the folder is trusted.

The sandbox is Claude Code's own setting, **off by default**. A product with keys, money or personal data should turn
it on. The owner chose this on 2026-11-15, after an earlier sandbox that was on by default broke builds (package
store locks, TLS through the macOS keychain), and because it does not exist on native Windows.

## Consequences

- With the sandbox off, a command an agent runs has the user's access to files and the network, as with any coding
  agent the user runs themselves.
- The hook is a guard rail, not a sandbox: it reads command lines, and a determined command can get around it. Branch
  protection is the second line.
