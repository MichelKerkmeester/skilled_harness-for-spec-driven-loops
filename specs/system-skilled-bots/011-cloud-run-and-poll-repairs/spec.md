---
title: "Feature Specification: Cloud run and poll repairs"
description: "Stops finished and unclear cloud runs from starting more vendor tasks and keeps the ClickUp listener free during a long poll."
trigger_phrases:
  - "cloud run and poll repairs"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Cloud run and poll repairs

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/811-cloud-run-and-poll-repairs` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A Codex cloud task that ended finished was judged in the local checkout, which never holds its work. An unmet `until_check` with `continue: 3` therefore started the vendor four times, and each start can cost money. A queued cloud start with an unknown end was started three times. One ClickUp poll over 4,999 moved tasks held the listener for 65.5 seconds.

### Purpose
One start of a cloud bot opens one vendor task, and a long ClickUp poll leaves the listener free to answer webhooks.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

### Measured Behavior
New tests against the code before the change:
```text
npx vitest run tests/delegate.vitest.ts -t "unknown end"
-     "outcome": "quarantined",
-     "reason": "started-unknown",
+     "outcome": "retry",
+     "reason": null,
npx vitest run tests/event-intake.vitest.ts -t "in between"
AssertionError: expected [] to deeply equal ArrayContaining [1, 2, 3]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Skip every local check, continuation and chain step after a delegated run that ended clean.
- Quarantine a queued delegated run that ended `started-unknown`.
- Yield to the event loop before each ClickUp entry.
- Run `post-rewrite-leg.test.sh` in the bots CI job.
- Let `ci-router-vocabulary-reach.cjs` write its whole report before it exits.

### Out of Scope
- Live cloud runs - paid runs wait for the operator.
- A task edit that hides a status move during a pass - an older cause with its own finding.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Skip rule and the unknown-start flag |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modify | Quarantine route |
| `.skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts` | Modify | Async reconcile |
| `.github/workflows/bots-runtime.yml` | Modify | One more step and its paths |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs` | Modify | Exit code instead of an exit call |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
.skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts
.skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A finished Codex cloud run starts one vendor task and runs no local check | `delegate.vitest.ts` counts one start and two `skipped` rows |
| REQ-002 | A queued start with an unknown end is not started again | `delegate.vitest.ts` counts one start and a `started-unknown` quarantine |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Other work runs between two ClickUp entries | `event-intake.vitest.ts` sees the inbox grow by one |
| REQ-004 | The amend and rebase harness runs in CI | `bots-runtime.yml` names it and the step passes |
| REQ-005 | A long reach report arrives whole | The slow reader test parses 40 rows and reads exit 1 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The whole bots suite and its type check pass with the new tests.
- **SC-002**: The bots CI job is green on main.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | macOS runner of the bots CI job | The new step cannot run | The harness also passes locally |
| Risk | A Codex bot relied on `postcheck` after a finished task | Med | The changelog names the change and points to the pull request |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator chose the worktree, this packet and the report repair on 2026-12-23.
<!-- /ANCHOR:questions -->

---


