# Working on agentic-software-factory

What it is: [README](README.md). Why it is built this way: [docs/adr/](docs/adr/).

## Commands

- Test: `npm test`. Runs against a fake `claude` and spends no tokens.
- Validate the plugin: `claude plugin validate .`
- Try it in a scratch repository: `node scripts/asf.mjs init`, then `claude --plugin-dir <this repo>`.

## Rules

- Every line in `agents/` and `skills/` costs tokens every time it is loaded. Write process, not implementation.
  Keep each file short, and cut instructions a newer model no longer needs.
- What must hold whatever a model does goes in `scripts/` or `hooks/`, with a test, not in a prompt.
- `scripts/` and `hooks/` have no dependencies and no build step: plain Node 22 ESM.
- Reuse before writing. Engineering skills come from `mattpocock-skills`, tools from their own CLIs or MCP servers.
  Add a skill only for what is ASF-specific.
- Never pass `--bare` to Claude Code: it ignores the subscription sign-in.
- Code, comments, commits and docs are in English. Commits follow Conventional Commits.
- A decision that is hard to undo gets an ADR in `docs/adr/`. ADRs are history: a later one amends an earlier one.
- Before 1.0, nothing is kept for compatibility: rename or remove instead of adding aliases.
- Changes to the team's behaviour come from evidence: a project's retro (`.asf/factory-feedback.md`) or a real
  run, not from a hypothetical.
