---
title: "Tasks: Phase 14: bots-list-over-lower-part"
description: "The ordered tasks of phase 14 with a check for each."
trigger_phrases:
  - "bots list over lower part tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: bots-list-over-lower-part

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record how many tests pass before the change (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file. Evidence: app 1,956 and runtime 6,119 passed, 0 failed in both.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Give the list its place (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs`). Verify: `a_short_list_stands_over_the_lower_part_of_the_page` passes. Evidence: it passes at 120 by 40 and 80 by 24.
- [x] T003 Keep the whole terminal where the page has no room (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs`). Verify: `a_list_that_leaves_no_page_takes_the_whole_terminal` passes. Evidence: it passes one row on each side of the limit.
- [x] T004 Name the Option key from the state (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs`). Verify: `rg -n "cfg!\(target_os" .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` prints nothing. Evidence: it prints nothing.
- [x] T005 Bring the documents in line (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: a search for the old place finds no line about the list. Evidence: three lines of `DESIGN.md` were the last ones and are corrected.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down. Evidence: App: 1,958 passed against 1,956, 0 failed, 2 ignored. Runtime: 6,119 passed in both, 0 failed, 11 skipped.
- [x] T007 Look at the running app at three sizes (`pictures/`). Verify: 12 PNG files. Evidence: at 120 by 40 and 80 by 24 the page stands above the list, and at 80 by 16 the list takes the terminal.
- [x] T008 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 5 of 5 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The `pictures` folder holds 12 PNG files. Evidence: four states at each of three sizes.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../006-research-pi-chat-ux-parity/research/research.md`
- **Operator answers**: See `../decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `dd313d74561`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 5 of 5 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T006.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: the values and bots are invented, and the pictures show the same scenes as phase 13.
- [x] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass. Evidence: both suites pass, those tests among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: README, guide, design document, terminal reference, feature catalog, changelog and 22 test scenarios name the place.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs stood in the scratch and state folders. The capture script stays in `scratch`, since the next change of the page needs it.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-25
<!-- /ANCHOR:summary -->
