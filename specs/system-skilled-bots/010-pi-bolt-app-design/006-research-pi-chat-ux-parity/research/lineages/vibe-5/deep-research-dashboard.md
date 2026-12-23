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
- Topic: Pi chat UX parity for the bots terminal app: how exactly does the Pi chat look and behave, what does our Rust app bots-ui do differently in its chat, and how can each gap be closed? Each worker owns ONE of five areas, given to it as its frontier node: (1) the Pi chat itself, (2) the question plugin rpiv-ask-user-question and what a fork means for a Rust app, (3) the plugin pi-claude-code-ui, (4) an honest critique of our own app today, (5) feasibility in ratatui 0.30 and crossterm 0.29. Stay in the area of your node. SOURCES (absolute paths, read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question. UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). EARLIER RESEARCH, build on it and do not redo it = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built, and the operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat. FIXED DECISIONS: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps. If Pi parity conflicts with one of these, name the conflict as a choice for the operator and do not settle it. EVIDENCE: every claim carries [SOURCE: absolute or repo path:line] of a line you opened. Say what is read and what is inferred. Give exact values: glyphs, colours in hex, padding in cells, key names, thresholds, timings. Quote code sparingly. RULES: change no source file, write only the files of your own research folder. Never read, copy or print auth.json, tokens, sessions or environment values. Never kill a process by name or pattern, only one you started yourself, by its stored process id. Start no other AI program, no Rust build and no Pi session. No em dashes in what you write.
- Started: 2026-12-23T21:11:18.451Z
- Status: COMPLETE
- Iteration: 2 of 2
- Session ID: fanout-vibe-5-1798060095932-6ve8hx
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Frontier node F-1-005 (depth 1, scope bots-tui app loop, terminal, event and style code against Pi terminal features): Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch? | feasibility | 0.94 | 8 | complete |
| 2 | Frontier node F-1-005 (depth 1, scope bots-tui app loop, terminal, event and style code against Pi terminal features): Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch? | feasibility | 0.81 | 8 | complete |

- iterationsCompleted: 2
- keyFindings: 16
- openQuestions: 0
- resolvedQuestions: 1

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 1/1
- [x] Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ██▇▇▇▆▆▅▅▅▄▄▄▃▃▂▂▂▁▁
- score sparkline: ██▇▇▇▆▆▅▅▅▄▄▄▃▃▂▂▂▁▁
- Last 3 ratios: 0.94 -> 0.81
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.81
- coverageBySources: {"code":40,"other":4}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes. Exact parity requires raw writes in the Modes::set MouseCapture arm. (iteration 1)
- None definitively eliminated this iteration. The raw-write path for mouse modes remains open and is scheduled for cost estimation in iteration 2. (iteration 1)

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
<!-- ANCHOR:frontier -->
## 6B. FRONTIER
- Frontier size: 1 nodes (0 open, 0 active, 1 answered, 0 exhausted, 0 blocked, 0 abstained)
- Pruned nodes: 0
- Revisits: 1
- Budget depth1: 2 of 1 iterations spent
- Budget depth2: 0 of 0.7 iterations spent
- Budget depth3: 0 of 1 iterations spent

<!-- /ANCHOR:frontier -->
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
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
