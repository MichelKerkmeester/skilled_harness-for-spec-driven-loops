---
title: "Implementation Summary"
description: "The spec-gate core now reads SYSTEM_SPEC_GATE_COMMAND_ONLY and stays silent on ordinary turns while the answer binders keep working."
trigger_phrases:
  - "hook core flag implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag"
    last_updated_at: "2026-12-16T08:20:45Z"
    last_updated_by: "generate-context"
    recent_action: "Implemented the command-only switch in the spec-gate core with eight tests"
    next_safe_action: "Document the switch in phase 002"
    packet_purpose: "Purpose: With the switch on, every Gate 3 entrypoint in the core returns closed or allow before it reads or writes gate state, and with it off the core behaves exactly as now."
    blockers: []
    key_files:
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag/spec.md"
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag/plan.md"
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag/tasks.md"
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag/acceptance-criteria.md"
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/goal.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-hook-core-flag"
      parent_session_id: null
    completion_pct: 100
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
| **Spec Folder** | 001-hook-core-flag |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

With `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` set in the environment or in `hook-flags.env`, an ordinary write turn no longer opens Gate 3. A gate opened before the switch was set stops advising and denying, and a folder answer still binds.

### Phase 1: hook-core-flag

The core gained an exported `COMMAND_ONLY_ENV` constant and a `commandOnlyMode(env)` helper. An env key the adapter passed decides on its own, even an empty one. An absent key falls through to `isFlagOn()` called with no env, which is the call that reads `hook-flags.env`. A resolver failure reads as off. The helper guards five sites: `classifyIntent()`, `evaluateMutation()` and the three delivery helpers. `gate3EmissionBlocked()` is unchanged, so `bindGate3Answer()` and `bindQuestionToolAnswer()` keep accepting a folder answer.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Constant, helper and five early returns |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Eight command-only cases, two of them in child processes |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline core suite ran first, then the edit, then the eight new cases. The new cases also ran against the unedited core: four failed there (classify, open-state enforce, delivery helpers, file-only activation) and four passed as regression guards (export name, binders, child marker, env-over-file). The full hooks suite and the module-mock variant ran last.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The switch stays out of `gate3EmissionBlocked()` | That helper also guards both binders, and a command's own setup must still be able to bind a folder |
| `evaluateMutation()` checks the switch too | A gate opened before the switch was set would otherwise keep advising or denying |
| No warning-log row for a suppressed turn | No tool displays that log, so the row would add writes for no reader |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline `node --test tests/hooks/spec-gate-core.test.mjs` | PASS: 179 tests, 176 pass, 3 skipped, 0 fail |
| Final core suite with module mocks | PASS: 187 tests, 187 pass, 0 fail |
| `node --test tests/hooks/*.test.mjs` from the runtime folder | PASS: 233 tests, 230 pass, 3 skipped, 0 fail |
| New cases against the unedited core | 4 fail and 4 pass, as designed |
| Probe on a scratch git repo | `unset -> status=open`, `1 -> status=closed` |
| `rg -c 'commandOnlyMode\(environment\)' spec-gate-core.mjs` | 5 |
| `node --check spec-gate-core.mjs` | exit 0 |
| Comment hygiene grep | 10 matches before and after the edit, so none added |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A long-lived process keeps the old file value.** The resolver parses `hook-flags.env` once per process, so the OpenCode service and an interactive Pi session need a restart after the file changes. An exported variable set before launch avoids that.
2. **With the switch on, `bindGate3Answer()` needs an open gate.** No gate opens in this mode, so a command binds its folder through its own argument or `bindQuestionToolAnswer()`, which works on a fresh session.
<!-- /ANCHOR:limitations -->
