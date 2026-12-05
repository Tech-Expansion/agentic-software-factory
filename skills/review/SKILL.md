---
name: review
description: The ASF sprint review - what shipped, with evidence, and what waits for the owner. Use at the end of a sprint, or when the owner asks where things stand.
---

Load the `asf:product-owner` skill first.

Write the `## Review` section of the current sprint file, short enough to read in two minutes:

- **Goal:** met, partly met, or missed, in one line, and why.
- **Shipped:** each done ticket, one line: what changed for the user, and the evidence (a test run, a screenshot
  path, a deployed URL, a commit).
- **Not done:** each ticket that is not done, and why.
- **Waiting for the owner:** each decision, with options and your recommendation, and the command that answers it
  (`asf answer <id> <text>`).
- **Release:** whether main is ready for production, what changed since the last release, and any risk. The owner
  runs `asf release`.
- **Usage:** runs, time and cost, from `.asf/runs/*.jsonl` for the sprint's days.

If the owner is in the session, walk them through it and record their answers on the tickets. Then set the sprint
`status: done` and commit the records.
