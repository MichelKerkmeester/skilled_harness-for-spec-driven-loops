---
title: "Tasks: Phase 4: live-thoughts-and-text"
description: "The ordered tasks of phase 4 with a check for each."
trigger_phrases:
  - "live thoughts and text tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: live-thoughts-and-text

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

- [x] T001 Change the contract first (`shared-contract.md`). Verify: `rg -n hold-back` finds the rule and the field.
- [x] T002 Move the acceptance test into the suite (`.skilled/skills/system-skilled-bots/runtime/tests/hold-back.vitest.ts`). Verify: it fails while the rule is missing. Evidence: its 22 cases passed on the final code, and the two cases of the first code review failed before their fix.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Build the hold-back rule (`.skilled/skills/system-skilled-bots/runtime/lib/hold-back.ts`). Verify: 480 of 480 rounds pass.
- [x] T004 Write live records with only new letters (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts`). Verify: the size test passes. Evidence: `writes no more letters than a thought of 16 KB in 1,000 pieces holds` passes.
- [x] T005 Read the pieces of Claude Code and Pi (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts`). Verify: one step per block in the reader tests. Evidence: the recorded runs of Claude Code and Pi each give one thought and one answer.
- [x] T006 Set the arguments and keep live events out of the log limit (`.skilled/skills/system-skilled-bots/runtime/lib/runner.ts`). Verify: switch off gives the line of today. Evidence: `starts %s with its own arguments alone when the steps are off` passes for four runtimes, and Codex has a test of its own.
- [x] T007 Grow the step in the app (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs`). Verify: pieces and block give one step. Evidence: `a_growing_thought_is_one_step` passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Ask the operator for the real runs (`spec.md`). Verify: the answer stands in the decision record. Evidence: Q005 in `../decision-record.md`.
- [x] T009 Record one run per runtime (`.skilled/skills/system-skilled-bots/runtime/tests/fixtures/run-steps`). Verify: the reader test covers each fixture. Evidence: three fixtures in `tests/fixtures/run-steps`. The Vibe run failed on its key, so it left none.
- [x] T010 Run both suites (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, delta against the baseline written down. Evidence: vitest: 6,082 passed against 6,034, 0 failed, 10 skipped in both. App: 1,659 passed against 1,658, 0 failed.
- [x] T011 Take three pictures of a growing thought and let an Opus high reviewer judge them (`pictures/`). Verify: the review holds no open P0 or P1. Evidence: round 2 of `review.md` has P0 0 and P1 0. Its four P2 findings are kept as limits.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] A thought grows in the pictures and the hold-back test passes in the suite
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on the final code
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none
- [x] CHK-012 [P0] The type check of the runtime exits 0. Evidence: `npm run -s typecheck` exits 0
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 10 of 10 `Met`
- [x] CHK-021 [P0] The whole suite ran again from the final state and its delta against the baseline is written down. Evidence: the numbers stand at T010
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: every id, path and signature in the fixtures is replaced, and the pictures come from a stand-in with invented bots
- [x] CHK-031 [P0] The hold-back rule fails closed. Evidence: `writes nothing when the rule fails, and the finished step still comes` passes
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The shared contract, the user guide and the README describe live text the same way. Evidence: all three were changed together with the code
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: builds, logs and the picture driver stood outside the repository
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
