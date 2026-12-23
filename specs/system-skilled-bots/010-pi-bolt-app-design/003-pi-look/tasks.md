---
title: "Tasks: Phase 3: pi-look"
description: "The ordered tasks of phase 3 with a check for each."
trigger_phrases:
  - "pi look tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: pi-look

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

- [ ] T001 Read the colours and the word marking of Pi at its pinned commit (`theme/dark.json`, `diff.ts`). Verify: each value used is written in `plan.md` or in the notices.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add the inks of thought, box and marked word (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs`). Verify: `tests/design_md.rs` passes with the new rows in `DESIGN.md`.
- [ ] T003 Give a tool step its ground (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs`). Verify: three states give three grounds in the test.
- [ ] T004 Fold a command to five lines with its time (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs`). Verify: 25 lines give five and `20 earlier lines`.
- [ ] T005 Mark the changed words (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/changed_words.rs`). Verify: its table test passes.
- [ ] T006 Show whole thoughts in the chat and fold them by a click (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`). Verify: the test finds every paragraph.
- [ ] T007 Add the notices (`.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md`). Verify: `tests/notices.rs` passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run the whole suite, clippy and the format check (`.skilled/skills/system-skilled-bots/runtime/bots-tui`). Verify: all exit 0.
- [ ] T009 Make pictures of the run used for the pictures of phase 1 (`pictures/`). Verify: thought, running, done and failed box are on them.
- [ ] T010 Let an Opus high reviewer compare them with Pi (`review.md`). Verify: the file holds no open P0 or P1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The pictures passed the independent review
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
- [ ] CHK-031 [P0] Hostile output stays plain text
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] README and DESIGN.md describe the new steps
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
| P0 Items | 8 | 2/8 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
