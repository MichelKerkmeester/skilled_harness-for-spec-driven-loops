---
title: "Implementation Summary"
description: "Planning stub for the arm-decision truth table. Not started: the packet records the pure decideArm design, the planned files and the pending acceptance criteria only."
trigger_phrases:
  - "decide arm truth table implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table"
    last_updated_at: "2026-12-17T06:16:26Z"
    last_updated_by: "planner"
    recent_action: "Filled the planned packet docs from the 061 facts"
    next_safe_action: "Implement decideArm and its row-per-reason truth-table test"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-002-decide-arm-truth-table"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-decide-arm-truth-table |
| **Status** | Planned — not started |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Not started. This planned packet records how to move the four arm-time gates of `prepare` into one pure `decideArm(facts)` function with a row-per-reason truth-table test, while keeping every exit code and stderr reason unchanged.

### Phase 2: decide-arm-truth-table

Today the gates that decide whether `prepare` may arm a hand-over are scattered through `.skilled/hooks/session-handover/bin/session-handover.cjs`, while the pure `core.shouldRelaunch` helper already holds the claim-time decision. When built, one pure `decideArm(facts)` will own the runtime-conflict, live-shell-child, running-workers and hop-cap gates, and a truth-table test will hold one row per refusal reason plus the armed row.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| _None yet_ | — | Not started; the planned change set is in `spec.md` section 3 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not started. The planned delivery gathers the gate facts in `prepare`, calls `decideArm`, and keeps the existing output, stderr and exit codes. The truth-table test proves each refusal reason and the armed outcome, and the existing session-handover suites are run before and after.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Model `decideArm` on Hapimatic `server/src/contextReset/policy.ts` `checkArm` lines 72-95 without copying code | Hapimatic is AGPL-3.0, so only the design is borrowed |
| Keep the four gates and their existing messages and exit codes | Behavior must not change: the parent handoff criterion requires `prepare` exit codes and reasons unchanged |
| Leave `shouldRelaunch` as the claim-time decision | It is already pure and tested in `tests/relaunch-core.test.cjs`, and the facts scope only the arm-time gates in `prepare` |
| Use one pure `decideArm(facts)` with a truth-table test | The facts name one pure decision function with a row-per-reason test as the shape |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Strict spec validation (`validate.sh --strict`) | Pending — this is a planned packet and implementation has not started |
| Truth-table test (`node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs`) | Pending — not started |
| Existing session-handover suites | Pending — not started |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not started.** The design, planned files and acceptance criteria are recorded, but no code or test has been written. Workaround: implement the tasks in `tasks.md` before relying on the arm decision.
2. **Hapimatic is AGPL-3.0.** Only the design of `checkArm` at `server/src/contextReset/policy.ts` lines 72-95 is borrowed; no code may be copied. Workaround: implement from the described behavior and the cited Skilled files.
3. **Exact refusal reason names are open.** The facts require a named refusal reason per gate without naming the strings. Workaround: choose names that match the gate names at implementation and record them in the truth table.
<!-- /ANCHOR:limitations -->

---
