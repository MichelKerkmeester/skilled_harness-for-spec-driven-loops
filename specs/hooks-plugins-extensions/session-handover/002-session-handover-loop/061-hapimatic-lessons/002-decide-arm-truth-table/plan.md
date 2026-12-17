---
title: "Implementation Plan: Phase 2: decide-arm-truth-table"
description: "Move the four arm-time gates of prepare into one pure decideArm(facts) function in relaunch-core.cjs, call it from prepare, and prove the same refusals with a row-per-reason truth-table test."
trigger_phrases:
  - "decide arm truth table plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: decide-arm-truth-table

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (CommonJS), Node.js |
| **Framework** | None - session-handover CLI and library scripts |
| **Storage** | None - the facts object lives only in memory during `prepare` |
| **Testing** | Node built-in test runner (`node --test`) |

### Overview
Move the four arm-time gates of `prepare` into one pure `decideArm(facts)` in `.skilled/hooks/session-handover/lib/relaunch-core.cjs`, which returns `armed` or a named refusal reason. `prepare` gathers the gate facts, calls `decideArm`, and keeps the same exit codes and stderr reasons. A row-per-reason truth-table test in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` proves each refusal and the armed outcome.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` passes with the truth table and the existing session-handover suites pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure decision function with a thin CLI caller.

### Key Components
- **`decideArm(facts)` in `.skilled/hooks/session-handover/lib/relaunch-core.cjs`**: returns `armed` or a named refusal reason for the runtime conflict, live shell child, running workers and hop cap gates, without reading environment, filesystem or process state.
- **`prepare` in `.skilled/hooks/session-handover/bin/session-handover.cjs`**: gathers the gate facts, calls `decideArm`, and keeps each refusal's existing message and exit code.
- **Existing `shouldRelaunch` in the same module**: stays the pure claim-time decision and is unchanged.
- **Truth-table test in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`**: one row per refusal reason plus the armed row.

### Data Flow
`prepare` reads the runtime flag and environment, the process table, the note's In-flight state and the hop count and cap into one facts object. `decideArm(facts)` returns one decision. `prepare` converts that decision into the same output, stderr line and exit code it uses today.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Owns the scattered arm-time gates and their exit codes | update | `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` plus the truth table |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Owns the pure state helpers including `shouldRelaunch` | update | `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` passes with the `decideArm` rows |
| `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Covers `shouldRelaunch` and the other core helpers | update | the truth-table rows pass |
| `lib/relaunch-core.cjs` `shouldRelaunch` callers | Observe the claim-time decision, not the arm-time gates | unchanged | the existing `shouldRelaunch` cases in `relaunch-core.test.cjs` stay green |

Required inventories:
- Same-class producers: `rg -n "conflicts with SKILLED_LOOP_RUNTIME|refuseForShellChild|runningWorkersReason|SKILLED_LOOP_HOPS|SESSION_HANDOVER_MAX_HOPS" .skilled/hooks/session-handover/bin/session-handover.cjs` lists every arm-time gate that moves into `decideArm`.
- Consumers of changed symbols: `rg -n "shouldRelaunch|decideArm" .skilled/hooks/session-handover --glob '*.cjs'` lists the existing `shouldRelaunch` callers and the new `decideArm` call site.
- Matrix axes: runtime conflict (true, false), live shell child (present, absent), running workers declaration (valid, missing, malformed), hop count (below cap, at cap). Required rows: one per refusal reason (`runtime-conflict`, `shell-child`, `running-workers`, `hop-cap`) plus the `armed` row, and a row with more than one gate true to fix precedence.
- Algorithm invariant: `decideArm` reads only its facts argument and returns exactly one decision; gate precedence matches today's `prepare` order so a single refusal reason is always chosen. Adversarial cases: multiple gates true at once, missing or zero hop count below the cap, and a hop count at the cap.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the four gates and the existing `shouldRelaunch` test and runs the existing suite as a baseline. Implementation adds `decideArm(facts)` and calls it from `prepare`. Verification runs the truth-table test and the existing session-handover suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `decideArm(facts)` returns `armed` or one named refusal reason for each gate | `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` |
| Integration | `prepare` refusal exit codes and stderr reasons stay unchanged | `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` |
| Manual | Compare the `prepare` refusal output for each gate with the pre-change baseline | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js runtime | External | Green | The hooks and `node --test` suites cannot run |
| Existing `prepare` gates and `shouldRelaunch` in `.skilled/hooks/session-handover/` | Internal | Green | There is no gate code to move and no test pattern to extend |
| `001-carry-operator-instruction` | Internal | Yellow | Both phases edit `prepare` and `relaunch-core.cjs`; start 002 after 001 passes its handoff criteria |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: `prepare` returns a different exit code or stderr reason for a gate, the truth table fails, or an existing session-handover test regresses.
- **Procedure**: Revert this phase's change commit. `shouldRelaunch` and the prepare behaviour return to their previous shape with no data migration, because no state format changes.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---
