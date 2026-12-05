---
name: verify
description: Verify a change like a user, with evidence, against a ticket's acceptance criteria - run the app, drive the UI, call the API, read the logs. Use for QA after a build.
---

1. Read the ticket's acceptance criteria. Each one gets a verdict and evidence.
2. Start what a user would use, from the ticket's worktree: the dev server, the CLI, the API, a worker. Use the
   project's own commands from `.asf/context/tech.md`. Run long-lived processes in the background and read their
   logs.
3. Exercise each criterion the way a user would:
   - **UI:** a browser tool (Playwright, or the session's browser tools). Follow the flow, take a screenshot at the
     moment that proves the criterion, and check the console for errors.
   - **API:** real requests (`curl` or the project's client), including one bad input.
   - **CLI or job:** run it with realistic input, and check its output and exit code.
4. Try the obvious edge: empty input, a wrong value, a second click, a slow network if it matters.
5. Save evidence under `.asf/runs/evidence/<id>/`: commands with their output, screenshots, response bodies.
6. Stop what you started.

Verdict in the ticket's notes: `pass`, or `fail` with each failing criterion, what you did, what you expected and
what happened, and the evidence path. If a criterion cannot be checked this way, say so and how it was checked
instead. When a check you had to do by hand could be automated, say so under "prevent".
