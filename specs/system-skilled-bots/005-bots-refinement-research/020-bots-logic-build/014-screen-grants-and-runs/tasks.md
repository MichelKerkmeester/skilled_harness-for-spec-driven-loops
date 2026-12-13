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

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` and `cargo test --locked` print their pass counts, and `rg -n 'baseline' $P/goal.md` prints both counts. Evidence: the worktree already held the runtime's `node_modules`. Baselines on `6113862f93b` before any change, in goal.md section 4: `cargo test --locked --no-fail-fast` 1143 passed, 0 failed, 0 ignored; `cargo clippy --locked --all-targets -- -D warnings` exit 0. The whole vitest suite is not run in a builder worktree by the build brief's rule; this phase changes no TypeScript, so the targeted file is `tests/payload-contract.vitest.ts`, which reads every crate payload sample: 3 passed, 0 failed with the new samples, and `npm run typecheck` exit 0.
- [x] T002 Confirm the redesign's screen phases are Complete in this worktree (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/`). Verify: `rg -l 'Status\*\* \| Complete' specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/00[2456]-*/spec.md | wc -l` prints 4. Evidence: the command printed 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the grant revoke palette command with a confirm (`$C/src/components/palette_panel.rs`, `$C/src/update/`, `$C/src/model.rs`). Verify: `cargo test --locked --test render_keys -- revoke` prints 0 failed. Evidence: 2 passed, 0 failed (`revoke_a_grant_waits_on_its_confirm_line_then_reads_again`, `revoke_steps_back_on_esc_and_a_refusal_keeps_the_grant`). The menu reads `bots grants list --json` when it opens and lists each live grant under `revoke`; the first Enter opens the confirm line and sends nothing, the second sends `Effect::RevokeGrant`, a landed revoke drops the grant and reads the grants again, Esc steps back, and a refusal takes the status row.
- [x] T004 Add the run-detail view (`$C/src/screens/`, `$C/src/components/`). Verify: `cargo test --locked --test panes -- run_detail` prints 0 failed. Evidence: 2 passed, 0 failed (`run_detail_opens_from_the_menu_and_draws_reason_times_and_steps`, `run_detail_says_a_failed_read_and_drops_a_late_reply`). The `run detail` entries open the run on the health page's sheet, read from `bots runs show --json`, at 80x24, 70x16 and 60x14 with no row cut. The test failed at 70x16 before the sheet's page step was bounded by its own rows, which skipped two steps.
- [x] T005 Fold expired questions into one group (`$C/src/screens/`). Verify: `cargo test --locked --test panes -- expired` prints 0 failed. Evidence: 3 passed, 0 failed (`expired_questions_fold_into_one_group_with_a_count`, `expired_group_leaves_open_questions_and_takes_their_parked_turns`, `expired_sample_draws_one_group_of_thirty`). Thirty questions draw as one `▸ 30 expired questions` line at the three sizes, the `expired` command opens and folds them, and an expired question's parked turn folds with it.
- [x] T006 Document both commands and the folded group (`$K/USER-GUIDE.md`, `$C/design/DESIGN.md`). Verify: `rg -n -i 'revoke' $K/USER-GUIDE.md` prints at least one line. Evidence: `rg -n -i 'revoke' $K/USER-GUIDE.md` prints the menu paragraph in 6.2 and the line in the grants section; `design/DESIGN.md` gains the group line's component row and the sheets, expired-questions and confirm-line structure rules, and `cargo test --locked --test design_md` prints 2 passed, 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Review the changed frames by eye, then re-record them (`$C/tests/golden/`). Verify: `cargo test --locked --test golden` prints 0 failed and the changed frame names are in implementation-summary.md. Evidence: 8 passed, 0 failed. No golden frame changed, so none was re-recorded: the new elements draw only when a grant is live, a page has runs with ids and the menu is open, or a timeline holds an expired question, and no golden fixture holds those. The three new pictures (127, 128, 129) were read by eye.
- [x] T008 Run the whole gates for the suites this phase touches (`$R`, `$C`). Verify: `npx vitest run --no-coverage` prints 0 failed, `cargo test --locked 2>&1 | rg -c 'test result: FAILED'` prints nothing, and `cargo clippy --locked --all-targets -- -D warnings` exits 0. Evidence: `cargo test --locked --no-fail-fast` 1153 passed, 0 failed on the final state; two earlier full runs each failed only `pty_smoke::interposer_passes_a_paste_with_escapes_whole`, which then passed alone 10 of 10 on this tree and failed 1 of 10 alone on the unchanged base, so it is a flake the change did not bring. `cargo test --locked 2>&1 | rg -c 'test result: FAILED'` printed nothing on that run. `cargo clippy --locked --all-targets -- -D warnings` exit 0, `cargo fmt --check` exit 0. Vitest: the targeted `tests/payload-contract.vitest.ts` 3 passed, 0 failed; the whole suite is the coordinator's gate at merge.
- [x] T009 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [x] T010 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: `implementation-summary.md` names every changed file and the commands; `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [x] T011 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `validate.sh $P --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: pictures 127, 128 and 129 read by eye
- [x] The palette revokes a grant and opens a run, expired questions fold, and the crate suite and clippy pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
