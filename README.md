# Agentic Software Factory (ASF)

**A small AI dev team for your project.** A product owner leads three to eight agents (researcher, tech lead,
developers, QA, DevOps). They build a new idea, or maintain the parts of an existing project you hand them, in
sprints. It runs on your own Claude Code subscription, with you or unattended, day and night.

> Status: 0.0.1, experimental. The `asf` command and the hook are tested, and the plugin has been loaded in Claude
> Code. No full sprint has been run with it yet: keep an eye on what the team does.

## Install

You need Claude Code, signed in, plus Node.js 22 or later and git.

```bash
claude plugin marketplace add Tech-Expansion/agentic-software-factory
```

```bash
claude plugin install asf@asf
```

Or, inside Claude Code: `/plugin install asf --marketplace Tech-Expansion/agentic-software-factory`.

Then the `asf` command, which runs the team unattended and guards the merge:

```bash
npm install -g github:Tech-Expansion/agentic-software-factory
```

Recommended: [mattpocock-skills](https://github.com/mattpocock/skills). The team uses its TDD, code review, debugging,
grilling and domain-modelling skills when they are installed.

```bash
claude plugin install mattpocock-skills@claude-plugins-official
```

Optional, to save Claude tokens: Codex, opencode or Gemini CLI for delegated work, and a Chrome profile signed in to
ChatGPT, Gemini or NotebookLM for research.

## Start

In your repository (or a new, empty one):

```bash
asf init
```

Then open `claude` there, trust the folder when it asks, and run:

```text
/asf:onboard
```

It asks whether this is a **new idea** or an **existing project**:

- **New idea:** an interview, a market scan with sources, and a stack chosen by the tech lead.
- **Existing project:** it maps the code first, then asks which part the team owns.

Either way you end with `.asf/team.md` (roles, models, tools, scope), `.asf/context/` (product, market, tech, ops,
roadmap) and a first sprint of tickets.

## The loop

```mermaid
flowchart LR
  P["/asf:plan"] --> R["/asf:run"] --> V["/asf:review"] --> T["/asf:retro"] --> P
```

- **Plan:** the product owner reads the context and the last retro, sets a sprint goal and slices it into tickets.
- **Run:** each ticket is built in its own worktree, then checked. Every ticket gets the project's checks and the
  tech lead's review. Normal tickets also get QA with evidence. Risky ones (money, keys, data, anything
  irreversible) get a plan and tests written first, and wait for your approval.
- **Review:** what shipped, with evidence, and what waits for you.
- **Retro:** what went well and what went badly. Fixes go to checks and scripts first, prompts last.

You can run each step yourself in Claude Code, or leave the team working:

```bash
asf loop
```

It starts `/asf:run` whenever there is work and spends nothing while there is none. When your usage limit runs out it
waits for the reset, then resumes where it stopped: all state is in files and worktrees. To keep it running after you
close the terminal, use `tmux`, or `nohup asf loop >> .asf/runs/loop.log 2>&1 &`. On a Linux server, use a systemd
user service with `ExecStart=asf loop` and `WorkingDirectory=` your repository. For cron, use `asf loop --once`.

Check in any time:

```bash
asf status
```

To answer a question or approve a risky ticket:

```bash
asf answer T-7 approve
```

To ship main to production:

```bash
asf release
```

## What you decide, and what is enforced

You decide scope and priorities, anything that costs money, anything that cannot be undone, and releases. The team
decides the rest, and asks you in business terms with a recommendation.

Enforced whatever a model says:

- **Production moves only when you run `asf release`.** The plugin's hook refuses pushes, merges and commits to it.
  Add branch protection on your remote as well.
- **Code reaches main only through `asf merge`.** It runs your checks and refuses changes that look like secrets. On
  risky tickets it also refuses changes that delete or skip tests.
- **No force pushes, rewritten main or deleted branches.** The team commits only its records (`.asf/`, docs) on
  main.
- **No reading `.env` or your SSH, AWS or `gh` credentials.** These are permission rules in `.claude/settings.json`.

Agents run commands with your user's access, like any coding agent you run yourself. For a project with keys, money
or personal data, turn on Claude Code's sandbox in its settings.

In your own sessions in an ASF project, `ASF_GUARD=off claude` turns the hook off. Never set it for the loop.

## Commands

| | |
| --- | --- |
| `asf init` | Set up `.asf/` and the project's Claude Code permissions |
| `asf status [--json]` | The board: sprint, tickets, what waits for you, the loop |
| `asf answer <id> <text>` | Answer a ticket waiting for you; it goes back to the team |
| `asf loop [--interval s] [--once] [--model m]` | Keep the team working unattended |
| `asf release [--dry]` | Move production to main: a pull request if `remote` is set, a fast-forward if not |
| `asf start <id>`, `asf merge <id>`, `asf work` | Used by the team |

In Claude Code: `/asf:onboard`, `/asf:plan`, `/asf:run`, `/asf:review`, `/asf:retro`.

## Inside

| | |
| --- | --- |
| `agents/` | Researcher, tech lead, developer, QA, DevOps. The product owner is the main session |
| `skills/` | `product-owner` (how the PO works), `onboard`, `plan`, `run`, `review`, `retro`, `research`, `delegate`, `verify` |
| `hooks/` | The guard on production, history and the merge gate |
| `scripts/asf.mjs` | The `asf` command. No dependencies |
| `templates/` | What `asf init` puts in a project |
| `docs/adr/` | Why it is built this way, in seven short decisions |

Working on ASF itself: [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
