---
title: Deep Research Strategy
description: Runtime strategy for the fan-out lineage vibe-3 (frontier node F-1-003, the pi-claude-code-ui plugin).
trigger_phrases:
  - "deep research strategy"
importance_tier: normal
contextType: planning
version: 1.14.4.0
---

# Deep Research Strategy - vibe-3 lineage (F-1-003)

Fan-out lineage of the research run on Pi chat UX parity for the bots terminal app. This lineage owns frontier node F-1-003 only.

## 2. TOPIC
Pi chat UX parity for the bots terminal app: how exactly does the Pi chat look and behave, what does our Rust app bots-ui do differently in its chat, and how can each gap be closed? Each worker owns ONE of five areas, given to it as its frontier node: (1) the Pi chat itself, (2) the question plugin rpiv-ask-user-question and what a fork means for a Rust app, (3) the plugin pi-claude-code-ui, (4) an honest critique of our own app today, (5) feasibility in ratatui 0.30 and crossterm 0.29. Stay in the area of your node. SOURCES (absolute paths, read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question. UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). EARLIER RESEARCH, build on it and do not redo it = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built, and the operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat. FIXED DECISIONS: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps. If Pi parity conflicts with one of these, name the conflict as a choice for the operator and do not settle it. EVIDENCE: every claim carries [SOURCE: absolute or repo path:line] of a line you opened. Say what is read and what is inferred. Give exact values: glyphs, colours in hex, padding in cells, key names, thresholds, timings. Quote code sparingly. RULES: change no source file, write only the files of your own research folder. Never read, copy or print auth.json, tokens, sessions or environment values. Never kill a process by name or pattern, only one you started yourself, by its stored process id. Start no other AI program, no Rust build and no Pi session. No em dashes in what you write.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] The plugin pi-claude-code-ui 1.0.118: how exactly does it draw one-line tool groups, highlighted diffs, the activity spinner and theme colours, and which other UI ideas in it are worth taking?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- This lineage answers only frontier node F-1-003 (the plugin pi-claude-code-ui 1.0.118). The Pi chat itself, the question plugin rpiv-ask-user-question, the honest critique of our own app, and ratatui/crossterm feasibility belong to the sibling lineages vibe-1, vibe-2, vibe-4 and vibe-5.
- No research target is modified; every source is read-only.
- The fixed decisions (stored secrets never appear on screen; sending an answer takes two deliberate steps) are not settled here. A Pi parity idea that conflicts with one of them is named as a choice for the operator.
- No auth.json, tokens, sessions or environment values are read, copied or printed. No other AI program, Rust build or Pi session is started.

---

## 5. STOP CONDITIONS
- config.stopPolicy is max-iterations with maxIterations 2: the loop stops after iteration 2 with stopReason maxIterationsReached.
- Convergence before the cap is telemetry only; review angles broaden instead of synthesizing early.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- The plugin pi-claude-code-ui 1.0.118: how exactly does it draw one-line tool groups, highlighted diffs, the activity spinner and theme colours, and which other UI ideas in it are worth taking?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- rg-first windows over the 10068-line index.ts found every constant without wasting the read budget, and reading the small files (theme-colors.ts, spinner.ts windows, bash-intent.ts header, README, CHANGELOG) whole gave exact values with line numbers. (iteration 1)
- rg anchors followed by narrow sed windows gave exact constants and line-level mechanics without breaching the read budget; the awk non-empty-line windows made the 500-line CHANGELOG sweep affordable; recovering the truncated bash output from the saved tool-result JSON preserved the middle of the sweep. (iteration 2)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- nothing failed; the only limit is that index.ts is too large to read whole, so the diff mark renderer stays unverified until iteration 2. (iteration 1)
- one bash call emitted about 22800 characters and the tool-result cap cut the middle of the output; root cause was unbounded line length in the awk print. (iteration 2)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### None new this iteration. The iteration 1 exhausted approaches (whole-file reads of index.ts, live running of the plugin or pi) remain blocked and were not retried. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: None new this iteration. The iteration 1 exhausted approaches (whole-file reads of index.ts, live running of the plugin or pi) remain blocked and were not retried.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new this iteration. The iteration 1 exhausted approaches (whole-file reads of index.ts, live running of the plugin or pi) remain blocked and were not retried.

### None. Every located window yielded the exact constants asked for. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None. Every located window yielded the exact constants asked for.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None. Every located window yielded the exact constants asked for.

### Reading CHANGELOG.md whole (561 lines, over the 300-line read budget): used numbered non-empty-line windows with `awk` instead. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading CHANGELOG.md whole (561 lines, over the 300-line read budget): used numbered non-empty-line windows with `awk` instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading CHANGELOG.md whole (561 lines, over the 300-line read budget): used numbered non-empty-line windows with `awk` instead.

### Reading extensions/index.ts whole (10068 lines): carried over from iteration 1, still blocked; used rg-located windows. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading extensions/index.ts whole (10068 lines): carried over from iteration 1, still blocked; used rg-located windows.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading extensions/index.ts whole (10068 lines): carried over from iteration 1, still blocked; used rg-located windows.

### Reading extensions/index.ts whole: 10068 lines, far over the 300-line read budget. Used rg to locate the group-sentence builder, row renderer, chrome contrast and diff tint windows instead, and read only those windows. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading extensions/index.ts whole: 10068 lines, far over the 300-line read budget. Used rg to locate the group-sentence builder, row renderer, chrome contrast and diff tint windows instead, and read only those windows.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading extensions/index.ts whole: 10068 lines, far over the 300-line read budget. Used rg to locate the group-sentence builder, row renderer, chrome contrast and diff tint windows instead, and read only those windows.

### Running the plugin or pi to observe the UI live: the dispatch rules forbid starting a Pi session, so all findings are static-source findings. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Running the plugin or pi to observe the UI live: the dispatch rules forbid starting a Pi session, so all findings are static-source findings.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Running the plugin or pi to observe the UI live: the dispatch rules forbid starting a Pi session, so all findings are static-source findings.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- None. Every located window yielded the exact constants asked for. (iteration 1)
- Reading extensions/index.ts whole: 10068 lines, far over the 300-line read budget. Used rg to locate the group-sentence builder, row renderer, chrome contrast and diff tint windows instead, and read only those windows. (iteration 1)
- Running the plugin or pi to observe the UI live: the dispatch rules forbid starting a Pi session, so all findings are static-source findings. (iteration 1)
- None new this iteration. The iteration 1 exhausted approaches (whole-file reads of index.ts, live running of the plugin or pi) remain blocked and were not retried. (iteration 2)
- Reading CHANGELOG.md whole (561 lines, over the 300-line read budget): used numbered non-empty-line windows with `awk` instead. (iteration 2)
- Reading extensions/index.ts whole (10068 lines): carried over from iteration 1, still blocked; used rg-located windows. (iteration 2)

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
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/CHANGELOG.md (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/CHANGELOG.md (entries 1.0.112 through 1.0.54, lines 60-561) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/CHANGELOG.md (lines 1-60) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/README.md (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/README.md (lines 1-229) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/bash-intent.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/bash-intent.ts (lines 1-58) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/index.ts (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/index.ts (windows 204-205, 807-812, 857-945, 1380-1430, 5529-5536, 5773-5830) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/index.ts (windows 5100-5111, 5150-5215, 5492-5503, 5819-5822, 5860-5863, 6330-6347, 6355-6420, 6546-6625, 6690-6720) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/spinner.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/spinner.ts (windows 120-170, 208-240, 475, 535-545) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/theme-colors.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/theme-colors.ts (lines 1-242) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-state.jsonl (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-state.jsonl (tail -n 50) (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-strategy.md (iterations 1, 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-strategy.md (Next Focus, Exhausted Approaches, SOURCES ALREADY READ) (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-strategy.md (Next Focus, read after the seed reduce) (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-focus.txt (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-focus.txt and the frontier-admit block output (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-nodes.jsonl (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-nodes.jsonl and inbox.jsonl (node F-1-003) (iterations 1)
- steer.md checked again before this iteration: does not exist (iterations 2)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
[None yet]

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
- UI PLUGIN (this node's scope, read-only): /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. Seed evidence pointers: extensions/index.ts, extensions/spinner.ts, extensions/theme-colors.ts, extensions/bash-intent.ts, README.md, CHANGELOG.md.
- PI (context only, read-only): /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist).
- OUR APP (context only, read-only): /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design).
- EARLIER RESEARCH (build on it, do not redo it): specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 (buttons, coloured tool boxes, live thoughts, live command output) are already built.
- resource-map.md not present; skipping coverage gate.
- Init conflict recorded: the workflow's spec.md seed and write-back steps target {spec_folder}/spec.md, outside this lineage's write surface, so they were not run; the dispatcher's standing answer is to follow the workflow within the write limits, record the conflict, and continue.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 2
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 900 seconds
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output, written at phase_synthesis inside this lineage directory
- Lifecycle branch: new (generation 1)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: inbox.jsonl in this lineage directory (holds frontier row F-1-003, origin frontier)
- Current generation: 1
- Started: 2026-12-23T21:10:33.000Z
- Session id: fanout-vibe-3-1798060095932-6ve8hx
