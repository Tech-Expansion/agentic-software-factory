---
# Read by the asf command. Keep these flat, one value per line.
main_branch: main             # the development line: tickets merge here after the checks
production_branch: production # what is live: moves only on the owner's `asf release`
remote:                       # e.g. origin: main is pushed after each merge, a release is a pull request
setup:                        # run once in each new ticket worktree, e.g. npm ci
checks:                       # must pass before a ticket merges, e.g. npm run lint && npm test
notify:                       # shell command run when something waits for the owner; the text is in $ASF_MESSAGE
max_run_minutes: 120          # an unattended run is stopped after this long, and resumed
---

# Team

Written by `/asf:onboard`, kept up to date by the product owner and the retro.

## Scope

What the team owns in this project, and what it must not touch.

## Owner

Who the owner is (developer maintaining the project, or client with an idea), how they want to be asked, and
standing preferences.

## Autonomy

- Plan the next sprint without the owner: yes / no (within the agreed roadmap only)
- Parallel developers: 1

## Roles and models

| Role | Model or runtime | Notes |
| --- | --- | --- |
| product owner | main session (strongest Claude model) | |
| tech lead | opus | |
| developer | sonnet | well-scoped tickets may go to Codex or opencode |
| qa | sonnet | |
| researcher | sonnet | broad reading through the external models below |

## External models

| Runtime | How | Use for |
| --- | --- | --- |
| Chrome profile | profile name: | ChatGPT, Gemini, NotebookLM research |

## Tools

| Need | Tool | How the team reaches it |
| --- | --- | --- |
| Tickets | local markdown (`.asf/tickets/`) | |
| Source | git | |
