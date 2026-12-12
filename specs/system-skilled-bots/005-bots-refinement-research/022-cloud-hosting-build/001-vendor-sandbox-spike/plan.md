---
title: "Implementation Plan: Phase 1: vendor-sandbox-spike"
description: "A standalone spike harness for the vendor cloud sandboxes, tested against fake CLIs and a loopback trigger."
trigger_phrases:
  - "vendor sandbox spike plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: vendor-sandbox-spike

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node 22 CommonJS script beside the other bots scripts; vitest in the runtime for the test |
| **Framework** | None: node:child_process and node:http only |
| **Storage** | None: the harness prints its result and writes nothing |
| **Testing** | vitest in `$R`, spawning the script with fakes first on PATH |

### Overview
The harness wraps three vendor surfaces behind one `--vendor` switch and prints one result object. Fakes pin the documented shapes so phase 008 can be built before any account is used, and the operator runs it once with `--live` (OA6).
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The documented shapes are copied into the fakes from the research synthesis, section 5
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every success criterion in `spec.md` holds
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed
- [ ] The field mapping below is written
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Adapter per vendor behind one result shape, with a live switch that defaults to refusal.

### Key Components
- **`cloud-spike.cjs`**: Parses `--vendor`, `--task`, `--live`, `--poll-seconds` and `--max-seconds`; runs the adapter; prints one JSON line
- **Fake `claude`**: Prints `{ok, session_id, url}` for a `--cloud` call and a done state on the second poll
- **Fake `codex`**: Answers `cloud exec` with a task id and `cloud status <id>` with a state

### Data Flow
Harness to vendor CLI (or trigger URL) to result object. Mapping for phase 008: `id` becomes the run record evidence `vendorTaskId`, `url` becomes evidence `vendorUrl`, `finished: true` with `state: done` becomes exit `ok`, `state: failed` becomes exit `failed`, and a poll past `--max-seconds` becomes exit `timeout`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and copies the documented shapes into the fakes. Implementation adds the harness, the fakes and the test. Verification runs the test file, the whole bots suite and the live-switch refusal.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and integration | Each vendor adapter against its fake, the live refusal, a missing binary, the trigger token kept out of output | vitest spawning the script |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the runtime's installed dependencies | Internal | Green | No test can run |
| The live vendor accounts | External | Operator action OA6 | Only the live answer to open question 5 waits; the build does not |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The harness breaks the bots suite or calls a real binary in a test.
- **Procedure**: Revert the phase commit with `git revert <sha>`; nothing else imports the script.
<!-- /ANCHOR:rollback -->

---
