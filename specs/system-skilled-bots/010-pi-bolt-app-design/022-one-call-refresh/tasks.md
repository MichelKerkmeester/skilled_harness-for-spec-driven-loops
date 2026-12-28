---
title: "Tasks: Phase 22: one-call-refresh"
description: "The ordered tasks of phase 22 with a check for each."
trigger_phrases:
  - "one call refresh tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 22: one-call-refresh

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

- [x] T001 Find what an open screen starts for each refresh (`spec.md`). Verify: the processes of one poll are counted. Evidence: four, `bots inbox --with`, `list`, `show` and `chat`, on 2026-12-28.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Let `inbox --with` answer `list`, `show` and `chat` (`.skilled/bin/bots.cjs`). Verify: the cases in `cli-run.vitest.ts` pass.
- [x] T003 Send one call for each refresh and fall back for an older command (`.skilled/skills/system-skilled-bots/app/src/cli/read.rs`). Verify: the pty case counts one call, and the scenario `refresh-old` draws a full screen.
- [x] T004 Slow the poll of a screen left alone (`.skilled/skills/system-skilled-bots/app/src/update/reads.rs`). Verify: the poll cases pass.
- [x] T005 Repair the words and the indent (`.skilled/skills/system-skilled-bots/app/src/components/elsewhere_page.rs`). Verify: the `gallery` and `golden` tests pass.
- [x] T006 Update the documents and write the changelog (`.skilled/skills/system-skilled-bots/changelog/v1.8.0.0.md`). Verify: `rg -c refresh-old .skilled/skills/system-skilled-bots/app/tests/fixtures/README.md` prints 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Let a second model try to break the change (`scratch/review.md`). Verify: no open P0 or P1. Evidence: the first run found one P1, it is repaired, and the second run passed.
- [x] T008 Run both suites from the final state on macOS and Linux (`implementation-summary.md`). Verify: no failed test. Evidence: 0 failed in both suites on both systems, the numbers stand in `implementation-summary.md`.
- [x] T009 Measure an open screen before and after (`spec.md`). Verify: the time after is lower. Evidence: 279.7 s before and 66.8 s after in 12 minutes.
- [x] T010 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: all five rows are Met.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The app suite and the bots suite pass on both systems
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: exit 0 on macOS and Linux on 2d38933244b
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added lines of 203c8dd8a78 finds none
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: AC-001 to AC-005
- [x] CHK-021 [P0] Both suites ran from the final state and their numbers are written down. Evidence: the table in `implementation-summary.md`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The merged read keeps every refusal of its parts. Evidence: the refusal row in `scratch/review.md`, run and read
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guides, the pictures and the skill describe the one call and the slower poll. Evidence: they changed in 203c8dd8a78
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: the diff of 203c8dd8a78 holds none
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 7/7 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-28
<!-- /ANCHOR:summary -->
