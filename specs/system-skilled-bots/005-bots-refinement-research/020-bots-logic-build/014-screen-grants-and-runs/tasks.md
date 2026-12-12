---
title: "Tasks: Phase 14: screen-grants-and-runs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "screen grants and runs tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: screen-grants-and-runs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

This phase builds on the one-screen layout, so setup confirms that layout is in the base before anything else.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` and `cargo test --locked` print their pass counts, and `rg -n 'baseline' $P/goal.md` prints both counts.
- [ ] T002 Confirm the redesign's screen phases are Complete in this worktree (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/`). Verify: `rg -l 'Status\*\* \| Complete' specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/00[2456]-*/spec.md | wc -l` prints 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the grant revoke palette command with a confirm (`$C/src/components/palette_panel.rs`, `$C/src/update/`, `$C/src/model.rs`). Verify: `cargo test --locked --test render_keys -- revoke` prints 0 failed.
- [ ] T004 Add the run-detail view (`$C/src/screens/`, `$C/src/components/`). Verify: `cargo test --locked --test panes -- run_detail` prints 0 failed.
- [ ] T005 Fold expired questions into one group (`$C/src/screens/`). Verify: `cargo test --locked --test panes -- expired` prints 0 failed.
- [ ] T006 Document both commands and the folded group (`$K/USER-GUIDE.md`, `$C/design/DESIGN.md`). Verify: `rg -n -i 'revoke' $K/USER-GUIDE.md` prints at least one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Review the changed frames by eye, then re-record them (`$C/tests/golden/`). Verify: `cargo test --locked --test golden` prints 0 failed and the changed frame names are in implementation-summary.md.
- [ ] T008 Run the whole gates for the suites this phase touches (`$R`, `$C`). Verify: `npx vitest run --no-coverage` prints 0 failed, `cargo test --locked 2>&1 | rg -c 'test result: FAILED'` prints nothing, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [ ] T009 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T010 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T011 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The palette revokes a grant and opens a run, expired questions fold, and the crate suite and clippy pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
