---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: Pi-Bolt terminal design for the bots app: how Pi and Pi-Bolt draw thinking, tool calls, streaming, scrolling and clickable controls in the terminal, how the question tool of Claude Code takes mouse and keys, and what of that the Rust app bots-tui of system-skilled-bots should copy as code or as design, including what its step recorder drops today, how raw live thinking can stay free of secrets and what a click on an approve or reject button may do
- Started: 2026-12-23T09:18:53Z
- Status: INITIALIZED
- Iteration: 12 of 12
- Session ID: 2026-12-23T09:18:53Z
- Parent Session: none
- Lifecycle Mode: completed-continue
- Generation: 1
- continuedFromRun: 10

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Iteration 1 of the order in Known Context: thinking in Pi and Pi-Bolt (assistant-message.ts, thinking theme tokens, the hide-thinking switch, markdown.ts) and every difference between the two. | terminal-ui | 1.00 | 9 | complete |
| 2 | Tool calls that read or change files: `packages/coding-agent/src/core/tools/renderers/{read,edit,write,grep,find,ls}.ts`, `components/diff.ts`, `components/tool-execution.ts` (box, background colour per state, padding, title), Pi-Bolt extras `text-preview.ts` and `highlighting.ts`. | terminal-ui | 0.94 | 9 | complete |
| 3 | Finish the tool-call question before moving to streaming: read PI `renderers/write.ts` and PB `components/diff.ts`, capture PI grep/find/ls collapsed caps, then follow the bash live-output path in `core/tools/render-utils.ts` (`getTextOutput`, `startToolTimer`, `toolTimerText`) and find how nested/subagent tool calls are drawn; after that, the streaming and mouse-region questions in the Known Context order. | terminal-ui | 0.83 | 6 | complete |
| 4 | Streaming and calm scrolling: `modes/interactive/chat-viewport.ts`, `interactive-mode.ts` (message_update handling), `packages/tui/src/components/scroll-view.ts`, `wheel-scroll.ts`, `tui-alt-screen.ts`, `tui-main-screen.ts`, render throttling, Pi-Bolt `transcript-container.ts`, `rendered-markdown.ts`, `terminal-writer.ts`. (Known Context order item 4, named word for word; the mouse-region question follows as item 5.) | architecture | 0.96 | 12 | complete |
| 5 | Mouse and controls: `packages/tui/src/components/{mouse-region,select-list,settings-list}.ts`, `tui.ts`, `tui-alt-screen.ts` (mouse mode on and off, hit testing, hover, press and release, drag and selection, links), `components/extension-selector.ts`, and how bots-tui handles the mouse today. (Known Context order item 5, named word for word.) Carry in from this iteration's gap list: the unopened `tui-alt-screen.ts` render-loop role and the PB `interactive-mode.ts` L4453 body. | - | 0.00 | 0 | error |
| 6 | Mouse and controls: `packages/tui/src/components/{mouse-region,select-list,settings-list}.ts`, `tui.ts`, `tui-alt-screen.ts` (mouse mode on and off, hit testing, hover, press and release, drag and selection, links), `components/extension-selector.ts`, and how bots-tui handles the mouse today. (Known Context order item 5, named word for word.) Carry in from this iteration's gap list: the unopened `tui-alt-screen.ts` render-loop role and the PB `interactive-mode.ts` L4453 body. | - | 0.00 | 0 | error |
| 7 | Mouse and controls: `packages/tui/src/components/{mouse-region,select-list,settings-list}.ts`, `tui.ts`, `tui-alt-screen.ts` (mouse mode on and off, hit testing, hover, press and release, drag and selection, links), `components/extension-selector.ts`, and how bots-tui handles the mouse today. (Known Context order item 5, named word for word.) Carry in from this iteration's gap list: the unopened `tui-alt-screen.ts` render-loop role and the PB `interactive-mode.ts` L4453 body. | - | 1.00 | 13 | complete |
| 8 | Everything else in which Pi-Bolt differs from Pi on screen: status indicator, footer, subagents under the prompt, themes, docs/PLUGINS.md, plugins/, packages/coding-agent/docs/tui.md (Known Context order item 6, named word for word; unworked because iterations 5 and 6 crashed). Also the interactive question examples question.ts and questionnaire.ts in both clones (keys, mouse, free text row, tabs, submit), and the dispatched correction to iteration 7 finding 11: bots-tui terminal.rs comments capture as on only under --mouse while lib.rs decides the default and has --no-mouse; the code is reported, not the comment. | - | 0.95 | 11 | complete |
| 9 | What our recorder drops: for each runtime (Claude Code, Codex, OpenCode, Pi, Vibe) which events exist, which are read and which are left out or cut. Compare with what the views of iterations 1 to 4 need, partial thinking and partial tool output first (Known Context order item 7, named word for word). | - | 0.95 | 10 | complete |
| 10 | Conflict A (Known Context order item 8): whether a hold-back window can make raw live thinking secret-free — soundness for known values, encoded forms and key-like shapes, what it delays and cannot catch, the part-record travel path through events.jsonl and add_step in bots-tui live.rs, the 8 MB cap under repeated rewrites, and a verdict with the exact builder rule | secret-handling | 0.93 | 12 | complete |
| 11 | Conflict B (Known Context order item 9): today a click only chooses an answer and never sends, and Yes stays locked until the whole action was shown. Studied the question tool of Claude Code (fullscreen docs Use the mouse section, changelog v2.1.187 and v2.1.195 with CLAUDE_CODE_DISABLE_MOUSE_CLICKS, GitHub issues 71547, 72614, 73832, 75599, 76528, each opened and quoted) and the bots-tui side (event.rs L339-368 and L597-598, card.rs choose/click/takes_yes L1385-1410, overlay.rs click_answer L536-553, mod.rs on_click L733-771, Ctrl+X Take back, focus mode 1004), with a verdict on what one click may do for Yes, for No and for a plain reply and how a wrong click is caught | - | 0.93 | 15 | complete |
| 12 | What to port (Known Context order item 10): port table with source file, lines, size, code vs design, the Rust file it would touch and the MIT notice duty; re-verify five prior findings by opening their sources again; judge finding (4) for the stricter full.ts rule; last round, list what stays unknown | porting | 0.82 | 17 | complete |

- iterationsCompleted: 12
- keyFindings: 97
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] How do Pi and Pi-Bolt draw thinking in the terminal: streaming, raw text or Markdown, colour, folding, hidden label, position and spacing?
- [x] How do Pi and Pi-Bolt draw each tool call: read, edit with diff, write, bash with live output, grep, find, nested calls, errors, truncation and the expand key?
- [x] How do Pi and Pi-Bolt stream partial output with calm scrolling, and how do mouse regions, buttons, selectors, hover and click work in their terminal library?
- [x] How does the question tool of Claude Code take mouse and keys, and what may one click on an approve or reject button of bots-tui do when today a click only chooses and Yes stays locked until the whole action was shown?
- [x] What does the step recorder of system-skilled-bots drop today, can raw live thinking stay free of secrets, and which Pi or Pi-Bolt code is worth porting to Rust with its size and license duty?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ██▇▇▇█▅▁▁▂▇███████▇▇
- score sparkline: ██▇▇▇█▅▁▁▂▇███████▇▇
- Last 3 ratios: 0.93 -> 0.93 -> 0.82
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.82
- coverageBySources: {"api.github.com":5,"code":23,"code.claude.com":6,"deepwiki.com":1,"github.com":126,"other":74,"takopi.dev":2}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Broad `rg` for `thinking*` token definitions across all of `packages/` matched provider API types (Anthropic/Google/Bedrock request shapes), not theme tokens; narrowed to the theme directory, which located the tokens immediately. (iteration 1)
- None. Every planned source file existed in both clones. (iteration 1)
- None definitively eliminated. Two combined `cat` reads exceeded the 16k tool-output cap and truncated; the remedy (per-file reads or `jq` extraction from the saved tool-result JSON) worked and is a process note, not a research dead end. (iteration 2)
- None. Every planned source file existed in both clones; no approach was tried and failed. (iteration 2)
- Case-insensitive search for the word "nested" in both clones' `tool-execution.ts` and `assistant-message.ts` returned no hits; the feature is documented under `nestedCalls`/`parentToolCallId` in `core/extensions/types.ts`, so the search was re-angled to the record field name and its consumers, which located every consumer in one pass. (iteration 3)
- None definitively eliminated. Candidate for the reducer's Exhausted Approaches: looking for nested-call drawing by searching the word "nested" in the TUI components — the TUI never draws nested calls; the record lives in `core/` and is consumed by compaction, agent-session and the HTML export only. (iteration 3)
- Diffing PB `wheel-scroll.ts` against PI: same line count (82) but content not verified identical this iteration (budget); no claim is made about PB wheel behavior. (iteration 4)
- None. Every opened source yielded findings; no approach failed. (iteration 4)
- Reading the `tui-alt-screen.ts` bodies (PI 1815 lines, PB 2570 lines) this iteration: both exceed the remaining tool-call budget, and the render-throttle and scroll mechanisms they would contextualize are fully carried by `tui.ts`, `scroll-view.ts` and `tui-main-screen.ts`. Deferred to iteration 5, which names `tui-alt-screen.ts` for mouse mode. (iteration 4)
- Looking for mouse handling in bots-tui `src/input/mod.rs`: zero hits; the mouse path lives in `event.rs`, `terminal.rs`, `update/mod.rs`, `app.rs` and `selection.rs`. (iteration 7)
- Looking for mouse handling inside `extension-selector.ts`: zero hits; it is keyboard-only (finding 9). (iteration 7)
- None definitively eliminated. Candidate for the reducer's Exhausted Approaches: none this iteration; every opened source yielded findings. (iteration 7)
- Whole-file reads of `tui-alt-screen.ts` (PB 2570 lines, PI 1815 lines): BLOCKED since iteration 4 (budget); targeted windows used instead and yielded the full gesture model. (iteration 7)
- None definitively eliminated. Candidate for the reducer's Exhausted Approaches: looking for an interactive-TUI subagent renderer by grepping `subagent` under `modes/interactive` returned zero hits; the consumers found so far are rpc-mode and remote-control. (iteration 8)
- Searching for a mouse path in the question examples beyond `grep -c -i mouse`: zero hits in both files, so there is no mouse code to read there. (iteration 8)
- Whole-file reads of the large PB files (`interactive-mode.ts` 7553 lines, `subagent-stream.ts` 1152 lines): structure maps plus narrow sed windows used instead, inside the 24-call budget. (iteration 8)
- None definitively eliminated. Candidate for future verification, not for Exhausted Approaches: fetch the official Codex exec documentation page and the Vibe event type source directly; this iteration's web results for those two were third-party (cheatsheets, DeepWiki), so two live-arrival claims stay UNKNOWN. (iteration 9)
- Starting any runtime to observe its events directly: forbidden by dispatch; code and documentation only. (iteration 9)
- Whole-file reads of `run-steps.ts` (1074 lines), `run-steps-recorder.ts` (495) and `fanout-run.cjs` (7586): structure maps plus narrow windows used instead, inside the 24-call budget (same pattern as iterations 4, 7, 8). (iteration 9)
- Executing the two paper breaks with node inside this iteration: skipped to stay inside the 24-call budget; the exact execution check is named under Recommended Next Focus. (iteration 10)
- None definitively eliminated; every opened source yielded findings. No candidate for the reducer's Exhausted Approaches this iteration. (iteration 10)
- Treating the dispatch-reported "60 of 60 rounds" as covering every listed attack case: the proto code implements only zero-width insertion (proto.ts:36) and not-stored key shapes (proto2.ts:46-47); CSI-split multi-word values and wrapped base64 of stored values appear in no proto. (iteration 10)
- Whole-file reads of run-steps.ts (1074 lines) and secret-matcher.ts (483 lines): windows used instead, per the read rules. (iteration 10)
- Broad pattern grep with head caps over changelog.md: hit the output cap twice before reaching the v2.1.187 entry. Eliminated as a method for this file; fetch by exact line range (sed -n) once the version header line is known. No research direction was definitively eliminated; every opened source yielded findings. (iteration 11)
- Isolating the v2.1.187 changelog bullet on mouse clicks in select menus: the broad mouse grep hit the 80-line output cap before reaching the entry, and the narrow re-fetch (`2\.1\.187|2\.1\.195|MOUSE_CLICKS`) stopped at the 2.1.187 "Added" header (changelog.md L11126-L11130). The bullet text stays unquoted this iteration; issue 75599 dates click-to-select in select menus to v2.1.181. (iteration 11)
- Locating a 10-second hold constant for Ctrl+X Take back: rg for `from_secs(10)` hit only test asserts in app.rs, and the Take back rows read (keys/chat.rs:541-544, keys/mod.rs:465-466) name no duration. The dispatch's "10-second hold" figure stays UNKNOWN; what would resolve it is reading the TakeBack action handler and any timer near keys/chat.rs:541 or in update/mod.rs. (iteration 11)
- Reading the row conditions that gate the "Enter Send Yes" footer hint: key_fit.rs:486-497 shows the hint in the ANSWER context, but its `when` conditions were not read inside the 24-call budget. (iteration 11)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
### Citation Integrity
- WARN iteration 12 finding f-iter012-017 citation .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs:490-491: quote_not_found

<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
