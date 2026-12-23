---
title: "Feature Specification: Refuse an OpenCode or Pi deep-loop run that names no model"
description: "A deep-loop run or bot on OpenCode or Pi that names no model stops at the start with a clear message instead of using OpenCode Go."
trigger_phrases:
  - "loop model required"
  - "refuse an opencode or pi deep loop run"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Refuse an OpenCode or Pi deep-loop run that names no model

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/817-loop-model-required` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A deep-loop run on `cli-opencode` or `cli-pi` that names no model silently used `opencode-go/deepseek-v4.1-flash`. The operator no longer uses OpenCode Go, so such a run spent an account nobody had chosen for it.

### Purpose
A run of either kind without a model stops before anything starts and says that it needs one.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

`buildLineageCommand` in `fanout-run.cjs` called for both kinds with no model. Before the change:
```text
cli-opencode runs opencode-go/deepseek-v4.1-flash
cli-pi runs opencode-go/deepseek-v4.1-flash
```
After the change:
```text
cli-opencode refused: cli-opencode needs a model: it has no default, so name one with --model=<id> or the config's model field
cli-pi refused: cli-pi needs a model: it has no default, so name one with --model=<id> or the config's model field
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse a `cli-opencode` or `cli-pi` executor config without a model.
- Refuse the same lineage in the command builder, which a caller can reach without the config parser.
- Report the refusal of the single-iteration dispatcher as a usage error with exit 64.
- Name a model in every test that relied on the old default.
- Correct every document that promised the old default, and rebuild the two compiled command contracts.

### Out of Scope
- The `opencode-go` rows in the lists of allowed models - the operator did not choose "Remove OpenCode Go fully".
- The model a hand-written `opencode run` or `pi` dispatch uses by default - the question covered loop runs only.
- `cli-codex` and `cli-claude-code` - each fronts one provider and keeps its default.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | Refuses the config, drops the Pi default |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Refuses the lineage, drops both defaults |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | Exit 64 for the refusal |
| `.skilled/skills/system-deep-loop/runtime/tests/` | Modify | Six deep-loop test files and one shared fixture |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | Thirteen bots test files, one new case |
| `.skilled/commands/deep/assets/` | Modify | Two presentations and two rebuilt contracts |
| `.skilled/skills/system-cli-orchestration/`, `.skilled/skills/system-deep-loop/`, `.skilled/skills/system-skilled-bots/` | Modify | Documents that named the old default |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

```text
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | An executor config of kind `cli-opencode` or `cli-pi` without a model is refused with `<kind> needs a model` |
| REQ-002 | A lineage of either kind without a model is refused before a child starts |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | `dispatch-iteration.cjs` reports the refusal with exit 64 and no stack trace |
| REQ-004 | A bot of either kind without a model is refused `executor-config-invalid` |
| REQ-005 | No live document promises a default model for a deep-loop run of either kind, and the compiled contracts match their sources |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Both kinds print the refusal of the Measured Behavior block when no model is named.
- **SC-002**: The whole deep-loop suite and the whole bots suite pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The bots runtime parses its executor through the shared config | A bot without a model is refused as well | The bots documents and template say that the model is required |
| Risk | An older loop setup or bot names no model | Med | The message names the flag and the field that fix it |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty model string counts as no model and is refused.
- Maximum input: N/A, the check reads one field.
- Failure path: the dispatcher exits 64 with the message, and a fan-out stops before any child starts.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---


