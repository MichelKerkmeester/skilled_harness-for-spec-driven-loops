---
title: "Feature Specification: Phase 64: subagent-handover-trial"
description: "A nearly full sub-agent on Claude Code, OpenCode, Codex or Vibe can return a handover note that its parent continues in a fresh sub-agent. It has its own switch, on by default for OpenCode only. Live runs passed on Claude Code and OpenCode."
trigger_phrases:
  - "subagent handover trial"
  - "sub-agent runs out of context"
  - "parent continues sub-agent"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 64: subagent-handover-trial

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 64 of 64 |
| **Predecessor** | 063-handover-default-on-every-runtime |
| **Successor** | None |
| **Handoff Criteria** | The live runs on both runtimes return one complete answer, the affected suites pass and this packet validates strict. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 64** of the session handover loop specification.

**Scope Boundary**: sub-agent handover on Claude Code, OpenCode, Codex and Vibe, behind a switch that is on by default for OpenCode only.

**Dependencies**:
- The Claude nudge adapter and the OpenCode handover plugin, which already see every sub-agent step.

**Deliverables**:
- A shared library, the two runtime sides and a redacted history search.
- Live evidence that a parent starts the continuation without being told to in its prompt.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A main session hands over by restarting its process. A sub-agent cannot do that, because the new process would no longer report to the parent. A full sub-agent therefore only has its runtime's own compaction.

### Purpose
A sub-agent that runs out of context is continued by a fresh one that reports to the same parent.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
2026-12-26T09:01:21.968Z subagent-handover sessionId=6ae9e930-ad4d-4d41-b1c7-880b1b001a69 agentId=afff20927cfc4f080 continuation=0 fill=64104
2026-12-26T09:01:47.067Z subagent-handover sessionId=ses_d4e6ac2d0ffeT0MUzMOM6xRiIL continuation=0 fill=42628
```
These relaunch log lines are the first request on each runtime, from the first live round.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Ask a nearly full sub-agent once for a note, and stop a chain after five continuations.
- Tell the parent to continue from the hook, and only for a sub-agent the hook asked.
- Refuse further tool calls on OpenCode two calls after the request.
- Search an earlier sub-agent's turns with credentials redacted.
- Set the point of the main handover per runtime, on the operator's request of 2026-12-26.
- Make the main handover fire on OpenCode 2, which passes no window size to the plugin.
- Measure quality, tokens, cost and time against compaction with live runs on every runtime but Vibe.

### Out of Scope
- Pi - it has no sub-agent tool of its own.
- Turning the trial on by default - that is the operator's decision.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/subagent-handover.cjs` | Create | The rule, the note shape and the parent instruction. |
| `.skilled/hooks/session-handover/bin/subagent-history.mjs` | Create | The redacted history search. |
| `.skilled/hooks/session-handover/claude/handover-context-nudge.mjs`, `.opencode/plugins/session-handover.js`, `codex/shared.mjs`, `vibe/handover-parts.mjs` | Modify | Measure the fill and deliver both texts. |
| `lib/context-usage.cjs`, `lib/nudge.cjs`, `history/lib/core.ts` | Modify | A sub-agent log reader option and two shared helpers. |
| Tests, flag examples, hook README and `ENV-REFERENCE.md` | Modify | Cover and document the switch. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Nothing changes while the switch is off. | The switch-off cases in both test files pass. |
| REQ-002 | The parent starts the continuation without a hint in its prompt and returns one complete answer. | The second live round scores correct on both runtimes. |
| REQ-003 | Text a sub-agent merely quotes never makes a parent start an agent. | The quoted-note cases in `subagent-handover.test.cjs` pass. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A detail left out of the note can be found, and a credential stays hidden. | The history search test passes and both runtimes found the planted word. |
| REQ-006 | Either handover can be on while the other is off. | The Claude, OpenCode, Codex and Vibe tests pass with the main switch off. |
| REQ-007 | Each runtime asks its main session at the operator's token point, or earlier on a small window. | The `handoverPoints` cases in `nudge.test.cjs` pass. |
| REQ-008 | OpenCode asks a main session without a forced window size. | The host-shape cases in the plugin test pass and a live main session hands over. |
| REQ-009 | The benefit is measured, not assumed. | `implementation-summary.md` gives scores, tokens, cost and time per runtime. |
| REQ-005 | This packet validates strict. | `validate.sh` with `--strict` prints RESULT: PASSED. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A continuation picks up where the first sub-agent stopped and does not repeat its reading.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The parent is a model and can ignore the hook's instruction | The task ends with a note as its answer | The operator sees an unfinished note, and the switch turns the trial off |
| Risk | A task that never fits one window | An endless chain | The chain stops after five continuations |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- A live run on Vibe is still open. It waits for usage allowance.
<!-- /ANCHOR:questions -->

---
