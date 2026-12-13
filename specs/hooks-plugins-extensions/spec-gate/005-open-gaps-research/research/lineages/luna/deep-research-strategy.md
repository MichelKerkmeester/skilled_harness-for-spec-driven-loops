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
version: 1.14.3.0
---

# Deep Research Strategy - Session Tracking Template

Runtime template copied into this detached lineage during initialization. Tracks research progress across iterations.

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
How to properly fix eight open spec-gate gaps, one ranked fix per gap with the root cause confirmed against the code. Shared code: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs. Recorded state: Known Limitations in specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md (gaps 2, 4, 5, 7, 8), specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding (gap 3), specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter (gap 6), and the decision-capture packet 018-auto-record-bound-packet (gap 1). Gap 1: linked worktrees skip auto-record; when a session moves into a linked worktree the gate state lands there but the Stop hook reads the main checkout, so answers wait for /speckit:save. Gap 2: detection skips deferral runtimes; DSH, OpenCode, Vibe and Pi without a dialog never auto-bind a detected packet, only Claude, Codex, Cursor, Devin and Pi with a dialog do. Gap 3: one real path in a first prompt still binds; a review report about exactly one existing packet binds the session to it. Gap 4: a menu-shaped answer to an unrelated question binds; "Which spec folder should I validate?" answered with A) specs/x reads as placement. Gap 5: Cursor binds only from typed replies; no Cursor question tool has been seen returning an answer to a hook. Gap 6: the report filter knows one wrapper; if Claude renames the task-notification block, agent reports reach the gate again, and other runtimes are not covered. Gap 7: POSIX paths only; containment checks append /, so binding fails on Windows paths. Gap 8: two registration tests carry stale counts; they failed on main before this work and still fail.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Gap 1: Which workspace root owns a bound spec packet when a session moves into a linked worktree, and what root do the Save and Stop paths read?
- [x] Gap 2: Which capability or runtime condition prevents DSH, OpenCode, Vibe, and Pi without a dialog from auto-binding a detected packet?
- [x] Gaps 3 and 4: Which prompt-intent and answer-provenance checks let one quoted path or an A/B/C menu answer bind an unrelated session?
- [x] Gaps 5 and 6: Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect?
- [x] Gaps 7 and 8: Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
This research will not implement fixes, change the shared hook, or alter any packet outside this lineage.

---

## 5. STOP CONDITIONS
Run all five iterations under max-iterations, then synthesize one ranked fix for each of the eight gaps. Stop on unrecoverable lineage-state or gateway failure.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Gap 1: Which workspace root owns a bound spec packet when a session moves into a linked worktree, and what root do the Save and Stop paths read?
- Gap 2: Which capability or runtime condition prevents DSH, OpenCode, Vibe, and Pi without a dialog from auto-binding a detected packet?
- Gaps 3 and 4: Which prompt-intent and answer-provenance checks let one quoted path or an A/B/C menu answer bind an unrelated session?
- Gaps 5 and 6: Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect?
- Gaps 7 and 8: Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- Comparing the prompt and Stop adapters exposed a precedence mismatch, and the core confirms the gate uses the repository root derived from that input. (iteration 1)
- Comparing the core's detection guard against each no-dialog adapter's marker write showed the state collision directly. (iteration 2)
- The core decision branches, known-limitations records, and current tests line up on the missing intent checks and reveal the exact untested negative cases. (iteration 3)
- reading the registered Cursor event together with its adapter showed that the event exists but its result is not parsed; reading the shared classifier and current report tests showed the exact wrapper assumption and its coverage boundary. (iteration 4)
- reading the containment helper with each caller exposed that the risk extends beyond one prefix check into relative-path classification; comparing the stale-count report to both test assertions and registration artifacts surfaced the present-state contradiction. (iteration 5)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- One guessed capture-core path was stale; the repository file listing resolved it immediately. (iteration 1)
- The first Pi test-path guess did not exist; listing the runtime test tree identified the correct suite without relying on the guessed path. (iteration 2)
- No test was run; this pass is source research only and the requested test designs are recorded for implementation. (iteration 3)
- no captured Cursor question-tool output was available, so the hook's ability to observe such answers cannot be established from the generic `tool_output` contract. (iteration 4)
- current source cannot explain the earlier test failures, and this pass did not run tests or check out the earlier baseline. (iteration 5)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded.

### Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event.

### No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape.

### No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526] -- BLOCKED (iteration 2, 1 attempts)
- What was tried: No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526]

### No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior.

### None established in this iteration. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: None established in this iteration.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None established in this iteration.

### The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root.

### The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded. (iteration 1)
- The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root. (iteration 1)
- No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526] (iteration 2)
- None established in this iteration. (iteration 2)
- Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event. (iteration 4)
- No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape. (iteration 4)
- No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior. (iteration 5)
- The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10. (iteration 5)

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

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
- Which capability or runtime condition prevents DSH, OpenCode, Vibe, and Pi without a dialog from auto-binding a detected packet? (iteration 1)
- Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts? (iteration 1)
- Which prompt-intent and answer-provenance checks let one quoted path or an A/B/C menu answer bind an unrelated session? (iteration 1)
- Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect? (iteration 1)

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
The current packet provides research framing and open-gap references. The detailed limitation record is in the named prior packets; each cause must be checked against the shared hook implementation and its tests. The packet has no resource map.

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: shared spec-gate core and the 002, 003, 004, and 018 packets named in the topic.
- Reuse candidates: existing hook routing, session binding, and registration test contracts.
- Integration points: spec-gate core, runtime hook adapters, Stop/Save entrypoints, and registration tests.
- Constraints and risks: research only; parent packet and shared code are read-only; root causes require code and test evidence.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 5
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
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
- Started: 2026-12-13T12:41:38Z
