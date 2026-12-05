---
name: delegate
description: Hand a well-scoped task to a non-Claude runtime (Codex, opencode with a free model, Gemini CLI, or another CLI agent listed in .asf/team.md) to save Claude tokens or get a second vendor's view.
---

Delegate when the task is clear enough to state in one prompt, and checking the result is cheaper than doing the
work: a ticket with sharp acceptance criteria, a bulk mechanical change, research reading, a second-opinion review.
Keep what needs this session's context, or judgement about the owner's intent.

## How

1. Check that the runtime is listed in `.asf/team.md` and installed (`which codex opencode gemini`).
2. Write the prompt to a file: the goal, context pointers (paths, the ticket), the acceptance criteria, what not to
   touch, and the output wanted. No secrets.
3. Run it in the right folder (the ticket's worktree for code), in the background for long tasks, with a timeout:

   | Runtime | Command |
   | --- | --- |
   | Codex | `codex exec --cd <dir> "$(cat <prompt-file>)"` |
   | opencode | `opencode run --model <model from team.md> "$(cat <prompt-file>)"` |
   | Gemini CLI | `gemini -p "$(cat <prompt-file>)"` |
   | Other | the command `.asf/team.md` gives |

4. Check the result as you would a developer's: the diff, the checks, the criteria. A delegated ticket still goes
   through QA and the tech lead's review, and reaches main only through `asf merge`.
5. Note in the ticket which runtime did the work and whether it held up, for the retro.

If the runtime fails, is rate-limited or produces poor work twice, fall back to the Claude role and note it.
