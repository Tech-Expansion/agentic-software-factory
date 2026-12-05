---
name: plan
description: Plan the next ASF sprint. Sets a sprint goal from the roadmap, the context and the last retro, and slices it into ready tickets with blocking edges.
---

Load the `asf:product-owner` skill first.

1. **Context.** Read `.asf/context/roadmap.md`, the last sprint's review and retro, open tickets, anything waiting
   for the owner, and what changed in the code since. If the goal depends on facts you do not have (a user need, a
   competitor, an API's limits), get them from the `researcher` before you go on.
2. **Goal.** One sentence: the outcome the sprint delivers and why it matters now. A sprint is a few days of the
   team's work, usually three to eight tickets. Retro actions that improve the environment come first.
3. **Slice.** Turn the goal into tickets that are vertical slices: each cuts a narrow, complete path (data, logic,
   interface, tests), can be verified on its own, and fits one agent session. Prefactoring goes first. For a wide
   mechanical change, sequence expand, migrate, contract.
4. **Each ticket**, from `.asf/tickets/_template.md`: the outcome from the user's side, acceptance criteria that can
   be checked, `size` (`small`: one clear change, nothing to decide; `risky`: money, keys, personal data,
   irreversible changes, public contracts; otherwise `normal`), and `blocked_by`. No file paths or code; they go
   stale.
5. **Check with the tech lead** for risky tickets and anything architectural: the seams to test at, and whether the
   slicing holds.
6. **Ready.** Set `status: ready` on the tickets the team can start, `draft` on the rest. When the owner is in the
   session, show the goal and the tickets (title, blocked by, what it delivers) and adjust before marking them
   ready. When unattended, plan only within the agreed roadmap; anything new goes to the owner as a question.
7. **Record.** Write `.asf/sprints/<n>.md` from `_template.md`, `status: active`, and commit the records.
