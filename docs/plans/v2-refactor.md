# ASF v2: status and refactor plan

Status: **approved 2026-12-05**, with the changes in section 7. Recorded as ADR 0015.
Date: 2026-12-05.

## 1. Where the repository is today

Facts, read from the repository and the noxh pilot:

| | |
| --- | --- |
| Branch | Local `fix/pilot-runner-bugs`, already merged into `origin/main` (PR #7). `origin/main` has one more commit (a README line). Working tree clean. |
| Size | Runner 4,918 lines of TypeScript, plus 2,270 lines of tests. 14 JSON schemas (802 lines), 8 role briefs, 18 skills, 3 workflows, 9 eval cases. Docs: 1,355 lines across README, ARCHITECTURE, owner's guide, roadmap and 14 ADRs. |
| Shape | A Node CLI (`asf`) that plays the manager. It starts `claude -p` or `codex` as a subprocess for each step and enforces policy in code: worktrees, locked acceptance tests, budgets, protected paths, secret scan, sandbox, Jira through `acli`, evals with hidden tests. |
| Roadmap | M0 to M6 built against a fake runtime. M7 (pilot) started, not finished. M8 (14-day soak) not started. |

The noxh pilot (`~/Workspace/personal/true-noxh`) on 2026-11-14 and 2026-11-15:

- 20 backlog items. 2 delivered (B-0001 monorepo setup, B-0020 review follow-ups). B-0002 blocked with "claude-code failed in tests: timed out". Nothing has run since.
- Cost, API-equivalent as Claude Code reported it: B-0001 $9.11 (34 min), B-0020 $3.42, B-0002 $4.49 before it stopped. Developer about 60% of the spend, QA (acceptance tests written first, then the verdict) about 29%.
- The security and UX specialists both ran on a monorepo-setup item with no UI and no secrets.
- The first build was lost to the sandbox (pnpm store lock). That led to ADR 0014 (sandbox opt-in).

## 2. What is wrong, measured against the three goals

**Lightweight.**

- The factory reimplements, in its own runner, what the agent harnesses now ship: subagents, skills, hooks, worktrees, background and scheduled runs, plan mode. Every new behaviour costs code, a schema, tests and often an ADR. The harness gets better every month; our runner does not get better with it.
- One fixed pipeline for every item: QA writes tests, the developer builds, checks run, QA judges, the tech lead reviews, then specialists. The process does not scale down for small work, which the pilot's cost shows.
- Too much to read before using it: five long documents and 14 ADRs, and a product template with seven folders.

**Adaptable.**

- It assumes a greenfield product that starts with `asf discover`. There is no path for "here is my existing repository, maintain the API part".
- Runtimes: Claude Code and Codex only, wired in code. There is no way to send research to a free model (opencode, Gemini) or a cheaper one.
- Tools: Jira is the only integration, through an adapter that was never checked against the real `acli`. Vercel, Cloudflare, SSH, Confluence and GitHub issues are not part of the model at all.

**Effective.**

- The orchestrator is code, not the product owner. The PO is one step in a pipeline, so nobody holds the whole picture: what the project needs now, what the team is weak at, what to research before deciding.
- No sprint. Learning happens only per item, after rework. There is no regular look at the project as a whole: what went well, what went badly, what to change in the product and in the process.
- Context is thin. A market scan happens once, in discovery. Unattended agents have no web access, so technical research does not happen at all.

What is worth keeping: lessons become checks, not longer prompts. Whoever writes the code does not judge it. The owner decides outcomes, not diffs. Production moves only on the owner's release. Tokens are a design metric. Worktrees for parallel work.

## 3. What we take from the references, and what we leave out

| Source | Take | Leave out |
| --- | --- | --- |
| Zaze, *Build your own AI software factory* | The factory lives **inside** Claude Code: one orchestrating skill, subagents, markdown state per job, worktrees, a status view. | A reviewer per concern (security, UX, UI, approver) on every feature. It costs tokens, the feedback contradicts itself, and our pilot shows the waste. |
| Matt Pocock's skills | Small, composable skills that work with any model. Vertical-slice tickets with blocking edges (the frontier). A local-markdown tracker. Grilling, domain modelling and a `GLOSSARY.md`. TDD at agreed seams. `CODING_STANDARDS.md` read at review, not at build. `AGENTS.md` kept to navigation pointers. The retro's categories (navigation, checks, standards, tool economy, information access). `wayfinder` for big, foggy work. | Copying them. We **use the plugin** and write ASF skills only for what is ASF-specific. |
| Lauren Tan | Every correction becomes a deterministic check (a lint rule, a script, a narrower API), not a line in a prompt. The codebase is the prompt, so clean old code too. Give agents hands and eyes (run the app, Playwright, logs) and spend tokens on verification. A coordinator that passes context pointers to subagents. A gardening pass that logs bad patterns. | Her scale (thousands of PRs a month, auto-merge by default). That is a company with a platform team. |
| Every, compound engineering | Plan, work, review, compound: every cycle leaves the system easier for the next. This is our retro. | The eight-step version with ideate, brainstorm and polish as separate stages. Too much ceremony for a 3-to-8-agent team. |

## 4. The target: ASF v2

### One sentence

ASF becomes a **Claude Code plugin**: a product owner who orchestrates, a handful of role subagents, a few skills,
and a `.asf/` folder of markdown in each project. No runner of our own.

### Why a plugin and not a runner

- The harness does orchestration better and keeps improving: subagents with their own model, background agents,
  worktrees, hooks, scheduled runs, plan mode. We stop maintaining a copy of it.
- It is first-party use of the user's own CLI. The open terms question in ADR 0001, about a third-party runner that
  drives the CLI, mostly goes away.
- Unattended work is `claude -p "/asf:run"` on cron, or Claude Code's scheduled tasks. Nothing to install beyond the
  plugin.
- Agent Skills (`SKILL.md`) are an open format that Codex, Gemini CLI and opencode also read, so the skills stay
  portable. Only the orchestration is Claude-Code-first, which is the default the owner asked for.

### The team

The team size (3 to 8) and the roles are chosen per project at onboarding and written to `.asf/team.md`.

| Role | Does | Default model |
| --- | --- | --- |
| **Product owner** (the main session) | Orchestrates. Collects context before every decision, keeps the roadmap and sprint goal, picks the frontier, assigns work, talks to the owner in business terms, runs review and retro. | Strongest Claude model |
| **Researcher** | Market, user, technical and solution research, with sources. Writes to `.asf/context/`. | Cheap: Haiku, or an external free model (below) |
| **Tech lead** | Architecture and stack (ADRs), plans risky tickets, reviews every diff against `CODING_STANDARDS.md`. | Strong |
| **Developer** (1 to 3, in parallel worktrees) | Builds one ticket, TDD at the agreed seam, runs checks before it finishes. | Mid: Sonnet, or Codex/opencode for well-scoped tickets |
| **QA** | Verifies like a user, with evidence: runs the app, Playwright, API calls, screenshots. Writes tests first only for risky tickets. | Mid |
| **DevOps / SRE** (when the project needs it) | CI, deploy, Vercel, Cloudflare, SSH, monitoring, and turning alerts into tickets. | Mid |

Specialists such as security or UX are skills the tech lead or QA loads when a ticket calls for them, not extra
agents on every ticket.

### Process scales with the ticket

| Ticket size | Path |
| --- | --- |
| Small (one clear change, nothing to decide) | Developer, checks, tech-lead review |
| Normal | Developer with TDD, checks, QA verifies with evidence, tech-lead review |
| Risky (money, keys, data, irreversible, public contract) | Tech-lead plan first, QA writes acceptance tests first, then as normal, then the owner approves |

### Two ways in

`/asf:onboard` asks one question first: is this a new idea or an existing repository?

- **New idea.** Grill the owner (Matt's grilling), research the market, alternatives and technical options, then the
  tech lead picks the stack. Output: `context/`, a roadmap, the first sprint.
- **Existing repository.** Map the codebase, infer context, existing checks and deploys, then ask which parts ASF owns
  ("maintain the API", "all of it", "ops only"). Output: `context/`, `team.md` with the scope, a first backlog from
  open issues, TODOs and gaps.

### The loop: sprints

```mermaid
flowchart LR
  O["/asf:onboard"] --> P["/asf:plan<br/>PO gathers context,<br/>sets the sprint goal,<br/>slices tickets"]
  P --> R["/asf:run<br/>work the frontier:<br/>build, check, verify, review"]
  R --> V["/asf:review<br/>owner sees evidence,<br/>accepts or redirects"]
  V --> T["/asf:retro<br/>what worked, what did not;<br/>fix the environment"]
  T --> P
  R -. "blocked on the owner" .-> V
```

- **Plan.** The PO reads `context/`, the last retro, open tickets and the state of the code before deciding. It
  writes the sprint goal and a frontier of tickets, each with blocking edges and acceptance criteria.
- **Run.** Unattended or attended. Developers run in parallel worktrees on tickets that do not touch the same area.
  A ticket that fails twice goes to the tech lead, then back to the PO, and only then to the owner.
- **Review.** A short report: what shipped, the evidence (test runs, screenshots, links to deploys), what is waiting
  for the owner and why.
- **Retro.** Reads the sprint's tickets, git history, Claude Code transcripts and token usage. Every finding goes,
  in this order, to a deterministic check, a script or tool, `CODING_STANDARDS.md`, a skill or context edit, and only
  last to a prompt line. The product's improvements become tickets. Improvements to ASF itself are written to a
  proposal file for the owner to merge into the factory.

### Models and tools: adapt, do not wire

`.asf/team.md` holds, in plain markdown:

- The model per role. Claude subagents get it from frontmatter. Other runtimes go through one `delegate` skill that
  shells out to `codex exec`, `opencode run --model <free model>` or `gemini -p`.
- The tools the project uses and how to reach them: the tracker (local markdown by default; Jira and Confluence
  through the Atlassian MCP or `acli`; GitHub issues through `gh`), deploy (Vercel CLI, Cloudflare `wrangler`,
  SSH host aliases), monitoring.

No adapters in code. A new tool is a line in `team.md` and, if it needs know-how, a short skill.

Research through a Chrome profile driving ChatGPT, Gemini or NotebookLM is the last option, attended only, and only
for material that is not confidential. Free tiers may train on what they receive, automating consumer chat UIs may
break their terms, and the UIs change often. Official CLIs (Gemini CLI, opencode) cover most of the same need.

### Guardrails that stay, as deterministic checks

| Guardrail | v1 (runner code) | v2 |
| --- | --- | --- |
| Production only on the owner's release | runner | Branch protection on `production`, and a `PreToolUse` hook that denies push or merge to it |
| No secrets committed | `integrity.ts` | `gitleaks` pre-commit hook and CI, set up at onboarding |
| Checks before "done" | Stop hook | The same Stop hook, kept |
| Acceptance tests not weakened | runner scan | Tech-lead review plus a small check script, for risky tickets only |
| Agents never push or rewrite history | denied commands | `permissions.deny` in the project's `.claude/settings.json`, written by onboarding |
| Token budget | runner counter | Sprint-level budget in `team.md`, reported in review; Claude Code's own limits |
| Sandbox | our wrapper | Claude Code's native sandbox setting, off by default (the ADR 0014 choice stands) |

### A project after onboarding

```text
.asf/
  team.md            roles, models, tools, scope, budget
  context/           product.md, market.md, tech.md, ops.md: living, cited, dated
  tickets/           NN-slug.md: what, blocked by, criteria, status
  sprints/           NN.md: goal, plan, review, retro
GLOSSARY.md          domain words (Matt's domain-modeling)
CODING_STANDARDS.md  read by the reviewer
docs/adr/            decisions
```

### The ASF repository after the refactor

```text
.claude-plugin/plugin.json
agents/          researcher.md, tech-lead.md, developer.md, qa.md, devops.md (the PO is the main session)
skills/          product-owner, onboard, plan, run, review, retro, research, delegate, verify
hooks/           guard.mjs: production, history and the merge gate
scripts/         asf.mjs: init, status, answer, loop, release, start, merge (no dependencies)
templates/       team.md, context/*, ticket.md, sprint.md
docs/adr/        0001 to 0014 kept as history; 0015 records v2
README.md        install, the two ways in, the loop, one page
```

Engineering skills (TDD, code review, diagnosing bugs, grilling, domain modelling, tickets, research, prototype)
come from the `mattpocock-skills` plugin, listed as a requirement in the README.

**Removed:** `src/`, `dist/`, `schemas/`, `policies/`, `workflows/`, `evals/`, `ARCHITECTURE.md`,
`docs/owners-guide.md`, `docs/roadmap.md`, and the `yaml` and `ajv` dependencies.

## 5. Implementation steps

1. **ADR 0015**, recording v2: plugin, not runner; PO as orchestrator; sprints; per-project team. It supersedes ADRs
   0003, 0005, 0008 and 0009, and amends 0001, 0004, 0010 and 0012.
2. **Plugin skeleton**: `plugin.json`, the six role agents, the hooks moved over from `src/hooks/`.
3. **Skills**: onboard (both modes), plan, run, review, retro, delegate, research, verify-like-a-user. Each under
   about 60 lines, process only.
4. **Templates** for `.asf/`, plus onboarding writing `.claude/settings.json` (deny rules, hooks) and the gitleaks
   hook.
5. **Delete** the runner, the schemas, the evals and the old docs. Write the new one-page README.
6. **Pilot** on the project the owner names: onboard, one sprint, review, retro. Give a token estimate before it
   runs.
7. **Fix what the pilot shows**, then tag v2.0.

Each step is a local commit. Nothing is pushed without the owner's go-ahead.

### Verification

- **Per step:** the plugin loads (`claude plugin validate`, or install it locally and list the skills and agents),
  the hooks fire on a scripted case (push to `production` denied, a failing check blocks "done"), and onboarding
  run on a scratch repository produces `.asf/` and `.claude/settings.json`.
- **End to end:** one sprint on the pilot. Measure tickets delivered against tickets planned, cost per ticket against the
  v1 pilot ($3 to $9), how many times the owner was asked, and what the retro turned into checks.

## 6. Trade-offs and risks

- **Less is enforced in code.** Locked acceptance tests, per-item token budgets and protected paths move from runner
  checks to hooks, CI and review. What stays hard: production, secrets, history. The rest is judgement, which the
  owner chose over strictness.
- **Tied to Claude Code for orchestration.** Skills stay portable. If another harness ever needs to orchestrate, the
  agents and hooks have to be ported.
- **No eval harness.** v1 measured itself on synthetic cases, and that cost a full 5-hour quota once. v2 measures on
  real sprints. We lose a cheap regression signal for the factory itself.
- **External skills change under us.** The `mattpocock-skills` plugin updates itself. Pin a version if one update
  ever hurts.
- **Unattended runs and subscription terms.** `claude -p` on cron is the user's own CLI on their own machine. Still,
  ask Anthropic before promoting ASF as a product, as ADR 0001 says.

## 7. The owner's decisions (2026-12-05)

1. **A plugin, and it runs on its own, day and night.** It must survive a session that stops when the usage limit runs
   out. Hence the keeper script `asf loop` (ADR 0015): it resumes from the markdown state and waits for the limit to
   reset.
2. **The eval harness is removed.** The factory is measured on real sprints.
3. **Browser-driven free LLMs are fine** when they fit the work (research, second opinions). The Chrome profile is
   set per project in `team.md`.
4. **Audience:** a developer maintaining a project, or a technical client with an idea.
5. **The noxh pilot is dropped.** The owner will name a better pilot. Until then, verification runs on a scratch
   repository.
