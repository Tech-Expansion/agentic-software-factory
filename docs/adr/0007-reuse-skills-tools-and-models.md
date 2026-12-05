# 0007. Reuse skills, tools and models

Status: accepted
Date: 2026-12-05
Deciders: project owner

## Context

Good engineering skills already exist and are maintained by others, and so do official CLIs and MCP servers for most
tools a project uses. Claude tokens are the user's quota. Free or cheaper models (opencode, Gemini CLI, ChatGPT,
Gemini and NotebookLM in a browser) can do part of the work, research especially.

## Decision

- Engineering skills (TDD, code review, debugging, grilling, domain modelling, prototypes) come from the
  `mattpocock-skills` plugin, recommended in the README. ASF writes a skill only for what is ASF-specific.
- Tools are reached through their own CLIs and MCP servers, listed per project in `.asf/team.md`. There are no
  adapters in code.
- Other models are reached through two skills. `delegate` hands well-scoped tasks to Codex, opencode or Gemini CLI.
  `research` routes each question to the cheapest source that can answer it, including a Chrome profile signed in to
  ChatGPT, Gemini or NotebookLM. The profile is named in the project's `team.md`, never in this repository.
- Nothing secret, personal or private to the project is sent to an external model. Answers from external models are
  leads, kept only when a checked source supports them.

## Consequences

- An update to `mattpocock-skills` can change the team's behaviour. Pin a version if one does harm.
- Browser automation of consumer chat sites can break when the sites change, and may conflict with their terms. The
  skill stops and tells the owner when a sign-in or a CAPTCHA appears.
