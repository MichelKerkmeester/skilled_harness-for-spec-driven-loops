---
title: Deep Research Strategy Template
description: Runtime template copied to research/ during initialization to track research progress, focus decisions, and outcomes across iterations.
trigger_phrases:
  - "deep research strategy"
  - "research strategy template"
  - "research session tracking"
  - "exhausted research approaches"
  - "research stop conditions"
  - "ruled out research directions"
importance_tier: normal
contextType: planning
version: 1.14.4.0
---

# Deep Research Strategy - Session Tracking Template

Runtime template copied to `{spec_folder}/research/` during initialization. Tracks research progress across iterations.

## 1. OVERVIEW

### Purpose

Serves as the "persistent brain" for a deep research session. Records what to investigate, what worked, what failed, and where to focus next. Read by the orchestrator and agents at every iteration.

### Usage

- **Init:** Orchestrator copies this template to `{spec_folder}/research/deep-research-strategy.md` and populates Topic, Key Questions, Known Context, and Research Boundaries from config and memory context.
- **Per iteration:** Agent reads Next Focus, writes iteration evidence, and the reducer refreshes What Worked/Failed, answered questions, carried-forward questions, ruled-out directions, and Next Focus.
- **Mutability:** Mutable — analyst-owned sections remain stable, while machine-owned sections are rewritten by the reducer after each iteration. Section 3 is a generated projection from the reducer registry.
- **Protection:** Shared state with explicit ownership boundaries. Orchestrator validates consistency on resume.

### Question Injection Surface

Use `{spec_folder}/research/inbox.jsonl` to append external questions during an active run. Each line is one JSON object with:

- `id`: stable inbox record identifier
- `text`: question text to promote
- `source`: concrete source label, such as an angle bank entry, analyst strategy, or operator note
- `origin`: one of `angle-bank`, `analyst-strategy`, `frontier`, `operator`, or `legacy-import`
- `injectedAtIteration`: iteration number when the question was introduced
- `promotedQuestionId`: promoted registry question id, or `null` until promotion

The reducer reads the inbox on every reduce step and carries `origin` into the question registry and dashboard badges. Direct edits to Section 3 still work as a compatibility path, but they are attributed as `legacy-import`.

Question ownership is explicit:

- Inbox rows are immutable input.
- The reducer registry is canonical question state.
- Section 3 is rendered only from the registry view.

When an inbox row targets an existing registry question but carries different text, the reducer keeps the registry value, records `operatorDecision: needs_decision`, and appends a `question_conflict` event with both `inboxValue` and `registryValue`.

---

## 2. TOPIC
Pi chat UX parity for the bots terminal app: how exactly does the Pi chat look and behave, what does our Rust app bots-ui do differently in its chat, and how can each gap be closed? Each worker owns ONE of five areas, given to it as its frontier node: (1) the Pi chat itself, (2) the question plugin rpiv-ask-user-question and what a fork means for a Rust app, (3) the plugin pi-claude-code-ui, (4) an honest critique of our own app today, (5) feasibility in ratatui 0.30 and crossterm 0.29. Stay in the area of your node. SOURCES (absolute paths, read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question. UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). EARLIER RESEARCH, build on it and do not redo it = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built, and the operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat. FIXED DECISIONS: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps. If Pi parity conflicts with one of these, name the conflict as a choice for the operator and do not settle it. EVIDENCE: every claim carries [SOURCE: absolute or repo path:line] of a line you opened. Say what is read and what is inferred. Give exact values: glyphs, colours in hex, padding in cells, key names, thresholds, timings. Quote code sparingly. RULES: change no source file, write only the files of your own research folder. Never read, copy or print auth.json, tokens, sessions or environment values. Never kill a process by name or pattern, only one you started yourself, by its stored process id. Start no other AI program, no Rust build and no Pi session. No em dashes in what you write.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
This lineage owns frontier node F-1-005 only: feasibility in ratatui 0.30 and crossterm 0.29 for matching the Pi chat and both plugins. It does not research the Pi chat itself, the question plugin, the UI plugin, or a critique of our own app (other lineages own those nodes), does not redo the earlier 001-research packet, and does not implement any fix.

---

## 5. STOP CONDITIONS
Stop policy is max-iterations: the loop runs to config.maxIterations = 2 and then synthesizes with stopReason maxIterationsReached. Convergence signals before the cap are telemetry only. Fixed decisions that bound the research: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps; a Pi parity conflict with either is named as a choice for the operator, not settled here.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading the crossterm crate source and the pi-tui dist source in the same pass made the mouse mode mismatch concrete, because both sides could be quoted line for line instead of described from memory. (iteration 1)
- reading the earlier research packet before concluding changed the cost picture, because the app already had markdown, highlighting, and a question card; the gap shifted from building renderers to matching Pi's feature set, which is cheaper and better grounded. (iteration 2)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- the first attempt to show crossterm's CRLF line endings used cat -A, which macOS cat does not support; tr -d '\r' solved it. Root cause: assuming GNU coreutils flags on macOS. (iteration 1)
- iteration 1's Dead Ends section was written as a prose sentence, and the reducer promoted that sentence into a BLOCKED exhausted-approach entry; root cause: writing prose where a bare None belongs, in a field the reducer parses. (iteration 2)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes. Exact parity requires raw writes in the Modes::set MouseCapture arm. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes. Exact parity requires raw writes in the Modes::set MouseCapture arm.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes. Exact parity requires raw writes in the Modes::set MouseCapture arm.

### None definitively eliminated this iteration. The raw-write path for mouse modes remains open and is scheduled for cost estimation in iteration 2. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None definitively eliminated this iteration. The raw-write path for mouse modes remains open and is scheduled for cost estimation in iteration 2.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None definitively eliminated this iteration. The raw-write path for mouse modes remains open and is scheduled for cost estimation in iteration 2.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes. Exact parity requires raw writes in the Modes::set MouseCapture arm. (iteration 1)
- None definitively eliminated this iteration. The raw-write path for mouse modes remains open and is scheduled for cost estimation in iteration 2. (iteration 1)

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
- .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock:192-193 and 974-975 (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/notify_osc.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs (iterations 1)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs (iterations 2)
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/clipboard.rs (iterations 2)
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs (iterations 1, 2)
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:385-388 and 293-312 (iterations 2)
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs (iterations 2)
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs (iterations 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/stdin-buffer.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/terminal-image.d.ts (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-main-screen.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js (iterations 1)
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js:885-888 and 911-915 (iterations 1)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:471 (reused from iteration 1) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts (iterations 1, 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts:3-5 (reused from iteration 1) (iterations 2)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json (iterations 1)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deep-research-strategy.md sections 3, 9, 11 (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deep-research-strategy.md sections 3, 9, 11 (reducer state after iteration 1) (iterations 2)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deep-research-strategy.md sections 9, 10B and 11 (iterations 1)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter001-008 (iteration 1, weak): specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/vibe-prompt.txt:420
- f-iter002-002 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:18-24, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs:15, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:16, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:5, .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs:14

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
None from prior continuity. Bounded source pointers for this node (read-only):

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and .../pi-tui (dist); QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question; UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui; OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design); EARLIER RESEARCH = specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md.
- Reuse candidates: existing utilities, patterns, docs, or agents worth extending.
- Integration points: files or contracts the research is likely to touch.
- Constraints and risks: scope limits, stale graph or memory gaps, and known non-goals.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 2
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 900 seconds
- Progressive synthesis: true (default)
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `{spec_folder}/research/inbox.jsonl`
- Question conflict owner: reducer registry; `question_conflict` events surface inbox/registry disagreements for operator decision
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability matrix doc: `.skilled/skills/system-deep-loop/deep-research/references/guides/capability-matrix.md`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: 1
- Started: 2026-12-23T21:11:18.451Z
