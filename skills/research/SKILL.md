---
name: research
description: How the ASF team researches - which source or model to use for which question, including external LLMs (ChatGPT, Gemini, NotebookLM through a Chrome profile; Gemini CLI, opencode, Codex) to save Claude tokens. Use for market, user, technical or solution research.
---

Match the tool to the question, cheapest first:

| Question | Use |
| --- | --- |
| A fact with an official source (API limits, pricing, a law, a library's behaviour) | Web search and fetch, then the primary page |
| Broad reading: many sources, a landscape, "what do people use for X" | An external model from `.asf/team.md`: Gemini CLI (`gemini -p`), opencode with a free model, or ChatGPT or Gemini in the browser |
| Digesting a set of documents (specs, long PDFs, a regulation) | NotebookLM in the browser, with the documents uploaded there |
| A second opinion on a design or a plan | A different vendor's model (Codex, ChatGPT, Gemini) |
| Anything about this codebase | Read the code. No external model |

## External models

- **CLIs:** run them through the `asf:delegate` skill. Ask for sources, and verify the important ones yourself.
- **Browser:** use the Chrome tools, if this session has them, with the profile named in `.asf/team.md`. Open the
  site (chatgpt.com, gemini.google.com, notebooklm.google.com), send one focused prompt that asks for sources, read
  the answer with the page-reading tools, and close the tab. If the profile is not signed in, or a CAPTCHA appears,
  stop and note it for the owner; never sign in or solve it yourself.
- Never send secrets, credentials, personal data or private code to an external model. Describe the problem instead.
- External answers are leads, not facts: keep a claim only when a source you checked supports it.

## Output

Write to `.asf/context/<topic>.md`, dated, newest first: a summary of five lines or fewer, then findings with
sources (primary or secondary), then open questions. Note which model or tool produced what.
