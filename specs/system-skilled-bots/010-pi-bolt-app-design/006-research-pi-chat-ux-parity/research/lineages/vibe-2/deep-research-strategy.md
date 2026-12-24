---
title: Deep Research Strategy
description: Runtime strategy for the vibe-2 fan-out lineage (frontier node F-1-002, the rpiv-ask-user-question plugin).
version: 1.14.4.0
---

# Deep Research Strategy - vibe-2 lineage

Fan-out lineage packet. Artifact directory: `specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2`. Frontier node: F-1-002 (depth 1).

## 1. OVERVIEW

### Purpose

Tracks research progress for this lineage across iterations. Read by the executor at every iteration; machine-owned sections are rewritten by the reducer after each iteration.

### Question Injection Surface

`inbox.jsonl` in this directory already holds the frontier row for node F-1-002, so under expansive depth the frontier rows are the only question intake and Section 3 starts with no question lines; the reducer adds them on the next reduce.

---

## 2. TOPIC

Pi chat UX parity for the bots terminal app. This lineage owns frontier node F-1-002: the question plugin rpiv-ask-user-question 2.16.0 (schema, states, keys, previews, notes, multi-select, review step, external editor, fallbacks) and what a fork means for a Rust app, connecting to our needs-you items and approve cards.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS

- Other lineages' areas: the Pi chat itself (F-1-001), pi-claude-code-ui (F-1-003), the honest critique of our app (F-1-004), ratatui/crossterm feasibility (F-1-005).
- Implementing any fix. Report findings only.
- Reading or printing auth.json, tokens, sessions or environment values.

---

## 5. STOP CONDITIONS

- Max iterations: 2 (stop policy max-iterations).
- Convergence threshold 0.05 on newInfoRatio is telemetry only before the cap; the run broadens review angles instead of synthesizing early.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading the plugin's own docs/ folder alongside the source gave exact values (glyphs, thresholds, key names) with line-level citations, because the docs are written as the contract and the source confirms them. (iteration 1)
- anchoring each plugin mechanic from iteration 1 against the exact our-app structure that would have to hold it (Asks, Shows, Standing, Enter) turned a vague "what would a fork mean" into twelve concrete, cited statements; reading our send path end to end (key row, update arm, press_enter, send_words) showed the two-deliberate-steps decision is already implemented in code, not just policy. (iteration 2)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- the `find` command silently returned no files under the plugin path on this host; root cause is an environment quirk with that path, and `rg --files` replaced it without loss. (iteration 1)
- the first broad rg over src returned more output than the context budget allows, so later searches were narrowed to named files and line ranges; broad discovery should stay file-scoped. (iteration 2)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### No "Click again to send Yes" string exists anywhere in our src (rg over the tree returned nothing), so the earlier research's advised Choice 2 option B is not implemented; the app follows the choose-then-send shape instead. Candidate for the strategy's exhausted approaches only if a later iteration goes looking for it again. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: No "Click again to send Yes" string exists anywhere in our src (rg over the tree returned nothing), so the earlier research's advised Choice 2 option B is not implemented; the app follows the choose-then-send shape instead. Candidate for the strategy's exhausted approaches only if a later iteration goes looking for it again.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No "Click again to send Yes" string exists anywhere in our src (rg over the tree returned nothing), so the earlier research's advised Choice 2 option B is not implemented; the app follows the choose-then-send shape instead. Candidate for the strategy's exhausted approaches only if a later iteration goes looking for it again.

### None. Every planned source opened on the first attempt. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None. Every planned source opened on the first attempt.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None. Every planned source opened on the first attempt.

### Reading the compiled dist bundle: the package ships TypeScript source, so the source files are the canonical record and no dist read was needed. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading the compiled dist bundle: the package ships TypeScript source, so the source files are the canonical record and no dist read was needed.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the compiled dist bundle: the package ships TypeScript source, so the source files are the canonical record and no dist read was needed.

### Reading the plugin sources again: iteration 1 already captured schema, keys, previews, notes, multi-select, review step, external editor and fallbacks with verified line numbers; the strategy's SOURCES ALREADY READ discipline says not to reread. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading the plugin sources again: iteration 1 already captured schema, keys, previews, notes, multi-select, review step, external editor and fallbacks with verified line numbers; the strategy's SOURCES ALREADY READ discipline says not to reread.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the plugin sources again: iteration 1 already captured schema, keys, previews, notes, multi-select, review step, external editor and fallbacks with verified line numbers; the strategy's SOURCES ALREADY READ discipline says not to reread.

### Reading the whole of src/state/card.rs (4643 lines), src/state/attention.rs (1929 lines) or src/layout/overlay/card.rs (2055 lines): the read budget allows only targeted ranges, and the rg anchors plus the ranges read answered the fork questions. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading the whole of src/state/card.rs (4643 lines), src/state/attention.rs (1929 lines) or src/layout/overlay/card.rs (2055 lines): the read budget allows only targeted ranges, and the rg anchors plus the ranges read answered the fork questions.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the whole of src/state/card.rs (4643 lines), src/state/attention.rs (1929 lines) or src/layout/overlay/card.rs (2055 lines): the read budget allows only targeted ranges, and the rg anchors plus the ranges read answered the fork questions.

### Treating the reducer's post-iteration-1 marking of the F-1-002 question as resolved as a reason to stop: the dispatch fixes maxIterations at 2 and treats early convergence as telemetry only, and the fork half was genuinely uncovered. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Treating the reducer's post-iteration-1 marking of the F-1-002 question as resolved as a reason to stop: the dispatch fixes maxIterations at 2 and treats early convergence as telemetry only, and the fork half was genuinely uncovered.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating the reducer's post-iteration-1 marking of the F-1-002 question as resolved as a reason to stop: the dispatch fixes maxIterations at 2 and treats early convergence as telemetry only, and the fork half was genuinely uncovered.

### Web search for the plugin docs: the package carries its own docs/ folder (tool-schema.md, keyboard.md, configuration.md, hosts.md), which is more precise than any external summary. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Web search for the plugin docs: the package carries its own docs/ folder (tool-schema.md, keyboard.md, configuration.md, hosts.md), which is more precise than any external summary.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Web search for the plugin docs: the package carries its own docs/ folder (tool-schema.md, keyboard.md, configuration.md, hosts.md), which is more precise than any external summary.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- None. Every planned source opened on the first attempt. (iteration 1)
- Reading the compiled dist bundle: the package ships TypeScript source, so the source files are the canonical record and no dist read was needed. (iteration 1)
- Web search for the plugin docs: the package carries its own docs/ folder (tool-schema.md, keyboard.md, configuration.md, hosts.md), which is more precise than any external summary. (iteration 1)
- No "Click again to send Yes" string exists anywhere in our src (rg over the tree returned nothing), so the earlier research's advised Choice 2 option B is not implemented; the app follows the choose-then-send shape instead. Candidate for the strategy's exhausted approaches only if a later iteration goes looking for it again. (iteration 2)
- Reading the plugin sources again: iteration 1 already captured schema, keys, previews, notes, multi-select, review step, external editor and fallbacks with verified line numbers; the strategy's SOURCES ALREADY READ discipline says not to reread. (iteration 2)
- Reading the whole of src/state/card.rs (4643 lines), src/state/attention.rs (1929 lines) or src/layout/overlay/card.rs (2055 lines): the read budget allows only targeted ranges, and the rg anchors plus the ranges read answered the fork questions. (iteration 2)
- Treating the reducer's post-iteration-1 marking of the F-1-002 question as resolved as a reason to stop: the dispatch fixes maxIterations at 2 and treats early convergence as telemetry only, and the fork half was genuinely uncovered. (iteration 2)

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:sources-already-read -->
## 10B. SOURCES ALREADY READ
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs range 285-315 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (whole, 119 lines) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/external_editor.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/external_editor.rs line 29 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs rg anchors at 23-170 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/permissions.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/permissions.rs (whole, 170 lines) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs rg anchors at 59-65, 188-189, 253, 293, 423 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs range 630-640 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs ranges 30-40, 85-280, 279-340, 495-515, 745-775, 1540-1620, 1720-1740 plus rg anchors at 151-152, 159-160, 181-188, 190-207, 269-275, 313-340, 499-515, 518, 539-540, 1218-1232, 1321, 1729 (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs range 300-345 (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts (rg hits at lines 83, 271-279, 366-368, 520-536) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/config.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/hosts.md (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/tool-schema.md (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/package.json (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/package.json (version 2.16.0) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/package.json line 15 (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/rpc-fallback.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/external-editor.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/key-router.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/key-router.ts (rg hits at lines 55, 151, 341-345) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/state.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/multi-select-view.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/preview/preview-layout-decider.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/submit-picker.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/wrapping-select.ts (iterations 1)
- Plugin sources cited from iteration 1: tool/types.ts, docs/keyboard.md, view/components/submit-picker.ts, view/components/multi-select-view.ts, view/components/preview/preview-layout-decider.ts, state/external-editor.ts (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md ranges 66-74, 150-178, 238-248 (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/deep-research-strategy.md (iterations 1, 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/deep-research-strategy.md (Next Focus, Key Questions) (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/deep-research-strategy.md (reducer summary read before focus selection) (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-focus.txt (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-nodes.jsonl (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-nodes.jsonl (node F-1-002) (iterations 1)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter002-001 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/permissions.rs:117-119, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:634, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:636, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:100, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:102, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:130
- f-iter002-005 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1321, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:159-160, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1729, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:539-540
- f-iter002-010 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:501-502, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:507, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:513
- f-iter002-011 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:274, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:316, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:318, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:32, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:322, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:325, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:333, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:335, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:337, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:35

<!-- /ANCHOR:confirmed-claims -->

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT

- Question plugin source (read only): /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question
- Our app (read only): /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design)
- Earlier research to build on, not redo: /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md
- Fixed decisions: stored secrets never appear on screen (hold-back rule); sending an answer takes two deliberate steps. Conflicts with Pi parity are named as a choice for the operator, not settled.
- resource-map.md not present; skipping coverage gate.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 2
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 900 seconds
- Progressive synthesis: true
- research.md ownership: workflow-owned canonical synthesis output, written in this lineage directory
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` (live); `fork` deferred
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `inbox.jsonl` in this directory
- Current generation: 1
- Started: 2026-12-23T21:11:15.000Z
