---
title: Deep Research Strategy
description: Runtime strategy for the fan-out lineage vibe-1 (frontier node F-1-001, the Pi chat itself).
version: 1.14.4.0
---

# Deep Research Strategy - Session Tracking

Fan-out lineage vibe-1, session fanout-vibe-1-1798060095932-6ve8hx. Frontier scope F-1-001.

## 1. OVERVIEW

### Purpose

Persistent brain for this deep research lineage. Records what to investigate, what worked, what failed, and where to focus next.

### Usage

- Init: written at phase init with Topic, Key Questions (empty under expansive depth, the frontier inbox rows are the only question intake), Known Context, and Research Boundaries.
- Per iteration: the leaf reads Next Focus, writes iteration evidence, and the reducer refreshes the machine-owned sections.
- Mutability: analyst-owned sections stay stable; machine-owned sections are rewritten by the reducer after each iteration.

---

## 2. TOPIC
Pi chat UX parity for the bots terminal app: how exactly does the Pi chat look and behave, what does our Rust app bots-ui do differently in its chat, and how can each gap be closed? Each worker owns ONE of five areas, given to it as its frontier node: (1) the Pi chat itself, (2) the question plugin rpiv-ask-user-question and what a fork means for a Rust app, (3) the plugin pi-claude-code-ui, (4) an honest critique of our own app today, (5) feasibility in ratatui 0.30 and crossterm 0.29. Stay in the area of your node. SOURCES (absolute paths, read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question. UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). EARLIER RESEARCH, build on it and do not redo it = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built, and the operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat. FIXED DECISIONS: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps. If Pi parity conflicts with one of these, name the conflict as a choice for the operator and do not settle it. EVIDENCE: every claim carries [SOURCE: absolute or repo path:line] of a line you opened. Say what is read and what is inferred. Give exact values: glyphs, colours in hex, padding in cells, key names, thresholds, timings. Quote code sparingly. RULES: change no source file, write only the files of your own research folder. Never read, copy or print auth.json, tokens, sessions or environment values. Never kill a process by name or pattern, only one you started yourself, by its stored process id. Start no other AI program, no Rust build and no Pi session. No em dashes in what you write.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] The Pi chat itself: what exactly are its layout, editor and input, message and tool-call drawing, streaming, scrolling, queueing and steering of messages, footer, slash commands, autocomplete, keys, mouse, overlays and behaviour in small windows?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Other workers own the question plugin rpiv-ask-user-question, the plugin pi-claude-code-ui, the critique of our own app, and ratatui/crossterm feasibility. This lineage stays inside frontier node F-1-001: the Pi chat itself.
- No implementation. Report findings only; closing gaps in the Rust app is a separate follow-up step.
- No changes to any source file. The Pi install, the plugins, the bots-tui app and the earlier research packet are read-only.
- The fixed decisions are not reopened here: stored secrets never appear on screen, and sending an answer takes two deliberate steps. A Pi parity conflict with either is named as a choice for the operator, not settled.

---

## 5. STOP CONDITIONS
- stopPolicy max-iterations: the lineage runs exactly config.maxIterations (2) iterations, then synthesizes with stopReason maxIterationsReached. Convergence before the cap is telemetry only.
- Three trailing failed iterations stop the loop with stop reason error.
- maxDurationMinutes 120 against config.createdAt stops with maxDurationReached.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
[None yet]

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- targeted rg -n plus sed ranges on the dist components produced exact line-anchored citations inside the tool budget, and reading the small components whole (chat-viewport, dynamic-border, keybinding-hints, custom-editor) gave complete pictures cheaply. (iteration 1)
- rg hit ranges on the 6299-line interactive-mode.js gave line-anchored evidence for streaming, queueing, hints and selectors without reading the file whole, and reading the small pi-tui modules whole (scroll-view, keybindings, status-indicator) gave complete algorithms cheaply. (iteration 2)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- assuming every component lives under components/ failed once for chat-viewport.js; find located it at the interactive/ root. Hand conversion of okhsl to hex was avoided because it would be unverified. (iteration 1)
- the first mouse rg used a pattern that matched comment text without line pins in tui-alt-screen.js, so the click rule could not be pinned exactly; a follow-up rg with createMouseEvent and handleMouseEvent located the press and release handling. (iteration 2)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### Hand-computing okhsl to hex conversions: ruled out because theme.js converts at runtime per terminal color mode, so a hand conversion would be unverified. The okhsl source values and the conversion code are cited instead. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Hand-computing okhsl to hex conversions: ruled out because theme.js converts at runtime per terminal color mode, so a hand conversion would be unverified. The okhsl source values and the conversion code are cited instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Hand-computing okhsl to hex conversions: ruled out because theme.js converts at runtime per terminal color mode, so a hand conversion would be unverified. The okhsl source values and the conversion code are cited instead.

### None. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: None.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None.

### None. One path correction: chat-viewport.js is not under dist/modes/interactive/components/, it lives at dist/modes/interactive/chat-viewport.js. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None. One path correction: chat-viewport.js is not under dist/modes/interactive/components/, it lives at dist/modes/interactive/chat-viewport.js.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None. One path correction: chat-viewport.js is not under dist/modes/interactive/components/, it lives at dist/modes/interactive/chat-viewport.js.

### Re-verifying the packet 001 same-cell click rule line by line in tui-alt-screen.js: ruled out by budget; the press and release event distinction was confirmed instead and the rule is flagged as not re-verified. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Re-verifying the packet 001 same-cell click rule line by line in tui-alt-screen.js: ruled out by budget; the press and release event distinction was confirmed instead and the rule is flagged as not re-verified.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-verifying the packet 001 same-cell click rule line by line in tui-alt-screen.js: ruled out by budget; the press and release event distinction was confirmed instead and the rule is flagged as not re-verified.

### Reading footer.js render output into this iteration: the lines were opened (footer.js:130-262) but the analysis is deferred to iteration 2 to keep this iteration inside layout, editor and message drawing. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading footer.js render output into this iteration: the lines were opened (footer.js:130-262) but the analysis is deferred to iteration 2 to keep this iteration inside layout, editor and message drawing.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading footer.js render output into this iteration: the lines were opened (footer.js:130-262) but the analysis is deferred to iteration 2 to keep this iteration inside layout, editor and message drawing.

### Reading interactive-mode.js (304293 bytes) whole: ruled out by the read-budget rule. Only targeted rg hit ranges will be read in iteration 2. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading interactive-mode.js (304293 bytes) whole: ruled out by the read-budget rule. Only targeted rg hit ranges will be read in iteration 2.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading interactive-mode.js (304293 bytes) whole: ruled out by the read-budget rule. Only targeted rg hit ranges will be read in iteration 2.

### Reading interactive-mode.js (6299 lines) whole: ruled out by the read-budget rule, only rg hit ranges were read. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading interactive-mode.js (6299 lines) whole: ruled out by the read-budget rule, only rg hit ranges were read.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading interactive-mode.js (6299 lines) whole: ruled out by the read-budget rule, only rg hit ranges were read.

### Reading our Rust app bots-tui source in this lineage: outside this node's scope, area 4 belongs to another worker. The divergence map in research.md uses the packet 001 recorded gaps instead. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading our Rust app bots-tui source in this lineage: outside this node's scope, area 4 belongs to another worker. The divergence map in research.md uses the packet 001 recorded gaps instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading our Rust app bots-tui source in this lineage: outside this node's scope, area 4 belongs to another worker. The divergence map in research.md uses the packet 001 recorded gaps instead.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Hand-computing okhsl to hex conversions: ruled out because theme.js converts at runtime per terminal color mode, so a hand conversion would be unverified. The okhsl source values and the conversion code are cited instead. (iteration 1)
- None. One path correction: chat-viewport.js is not under dist/modes/interactive/components/, it lives at dist/modes/interactive/chat-viewport.js. (iteration 1)
- Reading footer.js render output into this iteration: the lines were opened (footer.js:130-262) but the analysis is deferred to iteration 2 to keep this iteration inside layout, editor and message drawing. (iteration 1)
- Reading interactive-mode.js (304293 bytes) whole: ruled out by the read-budget rule. Only targeted rg hit ranges will be read in iteration 2. (iteration 1)
- None. (iteration 2)
- Re-verifying the packet 001 same-cell click rule line by line in tui-alt-screen.js: ruled out by budget; the press and release event distinction was confirmed instead and the rule is flagged as not re-verified. (iteration 2)
- Reading interactive-mode.js (6299 lines) whole: ruled out by the read-budget rule, only rg hit ranges were read. (iteration 2)
- Reading our Rust app bots-tui source in this lineage: outside this node's scope, area 4 belongs to another worker. The divergence map in research.md uses the packet 001 recorded gaps instead. (iteration 2)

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
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/core/keybindings.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/core/slash-commands.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/chat-viewport.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/assistant-message.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/bash-execution.js (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/custom-editor.js (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/dynamic-border.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/footer.js (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/footer.js (render range held for iteration 2) (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/keybinding-hints.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/status-indicator.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/tool-execution.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/user-message.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/interactive-mode.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/interactive-mode.js (rg hit ranges only) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/dark.json (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/theme.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/autocomplete.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/autocomplete.js (rg hit ranges) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/colors.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/components/editor.js (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/components/editor.js (400-470) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/components/scroll-view.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/keybindings.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/keys.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/keys.js (rg hit ranges) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js (rg hit ranges) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js (rg hit ranges and 460-480, 960-1060) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/wheel-scroll.js (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/wheel-scroll.js (rg hit ranges) (iterations 2)
- /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (iterations 1, 2)
- /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (baseline) (iterations 2)
- /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (baseline, sections already read) (iterations 1)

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

### Bounded Context Snapshot

- Source pointers (read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). This lineage reads only these two Pi areas.
- Earlier research to build on, not redo: /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built.
- Our app for comparison context only: /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). The honest critique of it belongs to another worker; this lineage cites it only where a Pi behaviour needs a parity contrast.
- Fixed decisions: stored secrets never appear on screen (hold-back rule); sending an answer takes two deliberate steps. Pi parity conflicts with these are named as operator choices.
- Evidence rule: every claim carries [SOURCE: absolute or repo path:line] of a line actually opened, with exact values (glyphs, hex colours, padding in cells, key names, thresholds, timings). What is read and what is inferred is stated.
- Constraints and risks: never read auth.json, tokens, sessions or environment values; no Rust build, no Pi session, no other AI program; no em dashes in written artifacts.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 2 (stopPolicy max-iterations)
- Convergence threshold: 0.05 (telemetry only before the cap)
- Per-iteration budget: 24 tool calls, 900 seconds
- Progressive synthesis: true
- research.md ownership: this lineage writes and updates it inside the lineage directory; synthesis finalizes it
- Lifecycle branch: new (generation 1)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A
- Question injection surface: inbox.jsonl inside this lineage directory (frontier rows only; never hand-written by the leaf)
- Current generation: 1
- Started: 2026-12-23T21:11:20.592Z
