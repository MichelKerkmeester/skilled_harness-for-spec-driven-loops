---
title: Deep Research Strategy - vibe-4 lineage (F-1-004)
description: Strategy for the vibe-4 fan-out lineage researching an honest critique of the bots-tui app today.
version: 1.14.4.0
---

# Deep Research Strategy - vibe-4 (F-1-004: bots-tui honest critique)

## 2. TOPIC
Pi chat UX parity for the bots terminal app. This lineage owns frontier node F-1-004: which concrete things in code and golden frames make the bots-tui chat look and feel worse than Pi, with file and line and weight, and why it still falls short after phases 002 to 005.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Our bots terminal app today: which concrete things in code and golden frames make its chat look and feel worse than Pi, with file and line and weight, and why does it still fall short after phases 002 to 005?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Do not research the Pi chat itself (that is lineage vibe-1, node F-1-001).
- Do not research the rpiv-ask-user-question plugin (vibe-2, F-1-002).
- Do not research the pi-claude-code-ui plugin (vibe-3, F-1-003).
- Do not research ratatui 0.30 / crossterm 0.29 feasibility (vibe-5, F-1-005).
- Do not redo the earlier research in 001-research-pi-bolt-terminal-design/research/research.md.
- Do not settle conflicts between Pi parity and the fixed decisions (hold-back rule, two-step send); name them as operator choices.

---

## 5. STOP CONDITIONS
- maxIterations = 2 reached (stopPolicy: max-iterations).
- Convergence before the cap is telemetry only; broaden review angles instead of synthesizing early.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
[None yet]

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- Reading the DESIGN.md first revealed the root cause (wrong reference app) immediately. Cross-referencing design docs against golden frames confirmed which gaps are real in the built app versus only planned. (iteration 1)
- Reading metrics.rs in full gave every layout constant in one pass. Cross-referencing the golden frame at 80x24 against the constants let me compute exact chrome overhead. Checking state.mouse default explained why no golden frame shows buttons. (iteration 2)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- Nothing failed. The read budget was sufficient. (iteration 1)
- Could not resolve the DESIGN.md:153 vs golden frame contradiction about steps visibility without running the app, which is prohibited. (iteration 2)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### Looking for a golden frame that shows button fills: none exists because the golden harness never sets mouse=true. This is itself a finding (finding 2), not a dead end. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Looking for a golden frame that shows button fills: none exists because the golden harness never sets mouse=true. This is itself a finding (finding 2), not a dead end.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a golden frame that shows button fills: none exists because the golden harness never sets mouse=true. This is itself a finding (finding 2), not a dead end.

### None. All research actions produced citable evidence. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None. All research actions produced citable evidence.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None. All research actions produced citable evidence.

### Proposing frontier child nodes: the FRONTIER block printed "no child slots left." -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Proposing frontier child nodes: the FRONTIER block printed "no child slots left."
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Proposing frontier child nodes: the FRONTIER block printed "no child slots left."

### Reading Pi TUI source directly: owned by vibe-1 (node F-1-001). This iteration uses packet 001's verified Pi findings as the baseline. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading Pi TUI source directly: owned by vibe-1 (node F-1-001). This iteration uses packet 001's verified Pi findings as the baseline.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading Pi TUI source directly: owned by vibe-1 (node F-1-001). This iteration uses packet 001's verified Pi findings as the baseline.

### Reading the Pi source directly: out of scope for this lineage (owned by vibe-1, node F-1-001). This iteration uses the earlier research packet 001's verified Pi findings as the comparison baseline. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading the Pi source directly: out of scope for this lineage (owned by vibe-1, node F-1-001). This iteration uses the earlier research packet 001's verified Pi findings as the comparison baseline.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the Pi source directly: out of scope for this lineage (owned by vibe-1, node F-1-001). This iteration uses the earlier research packet 001's verified Pi findings as the comparison baseline.

### Running the app or its tests: the dispatch rules prohibit starting a Rust build. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Running the app or its tests: the dispatch rules prohibit starting a Rust build.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Running the app or its tests: the dispatch rules prohibit starting a Rust build.

### Running the app or tests: prohibited by dispatch rules (no Rust build). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Running the app or tests: prohibited by dispatch rules (no Rust build).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Running the app or tests: prohibited by dispatch rules (no Rust build).

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- None. All research actions produced citable evidence. (iteration 1)
- Reading the Pi source directly: out of scope for this lineage (owned by vibe-1, node F-1-001). This iteration uses the earlier research packet 001's verified Pi findings as the comparison baseline. (iteration 1)
- Running the app or its tests: the dispatch rules prohibit starting a Rust build. (iteration 1)
- Looking for a golden frame that shows button fills: none exists because the golden harness never sets mouse=true. This is itself a finding (finding 2), not a dead end. (iteration 2)
- Proposing frontier child nodes: the FRONTIER block printed "no child slots left." (iteration 2)
- Reading Pi TUI source directly: owned by vibe-1 (node F-1-001). This iteration uses packet 001's verified Pi findings as the baseline. (iteration 2)
- Running the app or tests: prohibited by dispatch rules (no Rust build). (iteration 2)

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
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md (lines 3, 13, 21, 53, 108, 141, 148, 149, 153, 154, 179) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md (lines 30, 57, section 3) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs (lines 1-60) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (line 64) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs (lines 32-70) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs (lines 25-70) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs (lines 155-230, 425, 467) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs (lines 391-460) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs (lines 1-80) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs (line 644) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs (lines 468, 576-610, 644) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs (full file) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs (lines 34, 47, 51) (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs (lines 220-260) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt (lines 1130-1160, 9837) (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt (lines 1130-1215, 2339-2428, 7565-7654, 11489-11592) (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (iterations 1, 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (full file, 330 lines) (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (lines 55-80, 180-210) (iterations 2)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter001-001 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:179, .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:3
- f-iter001-002 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:644, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:34, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:47, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:51
- f-iter001-004 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:49, .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:7585
- f-iter001-005 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:153, .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:154
- f-iter001-006 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:141
- f-iter001-007 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:148
- f-iter001-008 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:53
- f-iter001-009 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:108
- f-iter001-010 (iteration 1, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md:30
- f-iter002-004 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:644, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:34, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:47
- f-iter002-008 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:3, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:49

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
Earlier research exists at specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 (buttons, coloured tool boxes, live thoughts, live command output) are already built. The operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat.

### Bounded Context Snapshot
- Source pointers: .skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design)
- Reuse candidates: earlier research packet 001-research-pi-bolt-terminal-design
- Integration points: bots-tui src/ chat rendering, tests/golden/ frame snapshots
- Constraints and risks: fixed decisions (stored secrets never on screen, two-step send) may conflict with Pi parity; name conflicts, do not settle them. No em dashes in output.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 2
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 900 seconds
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: new (this run)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: inbox.jsonl (frontier rows already present)
- Current generation: 1
- Started: 2026-12-23T21:09:49.064Z
