---
title: "Tasks: Phase 5: live-command-output"
description: "The ordered tasks of phase 5 with a check for each."
trigger_phrases:
  - "live command output tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: live-command-output

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Extend the hold-back test with output (`.skilled/skills/system-skilled-bots/runtime/tests/hold-back.vitest.ts`). Verify: it fails while output pieces are not held back.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Read output pieces as finished lines with a limit (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts`). Verify: progress bar, colour and size tests pass.
- [ ] T003 Grow the output of a running step (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs`). Verify: the result replaces the lines.
- [ ] T004 Draw five lines and the clock while it runs (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs`). Verify: 30 lines give five.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T005 Run both suites (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, delta written down.
- [ ] T006 Take pictures of a running command (`pictures/`). Verify: output and clock are on them.
- [ ] T007 Validate the whole packet (`../spec.md`). Verify: `validate.sh --recursive --strict` prints `RESULT: PASSED` for each folder.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The picture of a running command shows its last five lines
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../001-research-pi-bolt-terminal-design/research/research.md`
- **Operator answers**: See `../decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|---|---|---|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0
- [ ] CHK-011 [P0] No comment names a packet, a phase, a task or a finding
- [ ] CHK-012 [P0] The type check of the runtime exits 0
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [ ] CHK-021 [P0] The whole suite ran again from the final state and its delta against the baseline is written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture
- [ ] CHK-031 [P0] Output pieces pass the hold-back rule
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The shared contract and the README name live output
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in the session scratch folder only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 9 | 2/9 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
