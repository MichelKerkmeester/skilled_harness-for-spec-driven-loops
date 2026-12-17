---
title: "Tasks: Phase 3: chat-search-wrapped-rows"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "chat search wrapped rows tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: chat-search-wrapped-rows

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `C` is `$R/bots-tui`, the screen crate. `B` is `$C/src`. `T` is `$C/tests`. Run every verify command from the worktree root with these set. A `cargo` command runs from `$C`. A `npx vitest` command runs from `$R`. No task reaches a network, a real provider or a real terminal: every case drives the layout function and reducer over in-memory states.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$C`, `$R`). Verify: `(cd $C && cargo test --locked)` prints no FAILED line and its passed counts are written in `goal.md` section 4 as `Baseline`, `(cd $C && cargo clippy --locked --all-targets -- -D warnings)` exits 0, `(cd $R && npx vitest run --no-coverage)` reports 0 failed and `npm --prefix $R run typecheck` exits 0, with their counts also written in `goal.md` section 4. Baseline recorded in `goal.md` section 4: `cargo test --locked` 1193 passed, 0 failed across all targets; clippy and fmt exited 0. The bots vitest suite was not run under the build instruction; typecheck exited 0 after the change.
- [x] T002 Write the five new cases in `$T/chat.rs`: `tx_16_a_phrase_split_by_a_soft_wrap_is_found_at_two_widths`, `tx_16_a_phrase_across_two_messages_or_a_hard_break_is_not_a_match` with a positive one-message control, `tx_16_a_phrase_split_inside_a_markdown_reply_is_found`, `tx_16_a_word_cut_across_two_rows_is_found` and `tx_16_a_split_match_reports_one_match_and_jumps_to_its_first_row`. Verify: `(cd $C && cargo test --locked --test chat tx_16_a_)` against the unchanged code prints each new case failed, and the failing lines are written in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Replace the per-row containment test in `transcript_matches` with per-message logical text matching: build lowercased chars with a parallel row index, join continuation rows with `Join::Space` as one space, `Join::Cut` as nothing and `Join::Line` as a new segment, trim continuation leading hang indent as the copy path does, map each hit to the first row's index, keep oldest-first order and list a repeated start row once. Update the function's doc comment to state the logical-text rule and the first-row mapping (`$B/layout/chat.rs`). Verify: `(cd $C && cargo test --locked --test chat)` prints no FAILED line, including all five new cases and the existing `tx_16_` and `tx_26_` search cases.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Run the chat and architecture targets (`$T`). Verify: `(cd $C && cargo test --locked --test chat)` and `(cd $C && cargo test --locked --test architecture)` each print no FAILED line.
- [x] T005 Run the whole crate suite, clippy and fmt (`$C`). Verify: `(cd $C && cargo test --locked)` prints no FAILED line, `cargo clippy --locked --manifest-path $C/Cargo.toml --all-targets -- -D warnings` exits 0 and `cargo fmt --manifest-path $C/Cargo.toml --check` exits 0.
- [x] T006 Run the whole bots suite and typecheck (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed with the T001 passed count, and `npm --prefix $R run typecheck` exits 0. Typecheck exited 0; the bots vitest suite was not run under the build instruction, and no TypeScript files changed.
- [x] T007 Check the diff stays inside the two named files and has no ephemeral labels (`$B/layout/chat.rs`, `$T/chat.rs`). Verify: `git status --short -- .skilled/skills/system-skilled-bots/runtime/bots-tui` lists only `$B/layout/chat.rs` and `$T/chat.rs` changed, and `git diff -U0 -- $B $T | rg -n '^\+.*(026-|003-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A phrase split by a soft wrap is found at its first display row at two widths, two messages and a hard break yield no hit, and the typecheck, crate `cargo test --locked`, clippy and fmt pass; the bots vitest suite was not run under the build instruction
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 5.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'The exact seam' plan.md` prints one line.
- [x] CHK-003 [P1] The baseline and the failing-first lines are in `goal.md` section 4. Verify: `rg -n 'Baseline|Failing first' goal.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types, lint and format pass. Verify: `npm --prefix $R run typecheck` exits 0, and in `$C` `cargo clippy --locked --all-targets -- -D warnings` and `cargo fmt --check` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number, task id or requirement id. Verify: `git diff -U0 -- $B $T | rg -n '^\+.*(026-|003-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing.
- [x] CHK-012 [P1] No public item is added and the production diff stays in `transcript_matches`. Verify: `git diff -U0 -- $B/layout/chat.rs | rg -n '^\+\s*pub '` prints nothing and `git diff --name-only -- $B | rg -v 'layout/chat\.rs'` prints nothing.
- [x] CHK-013 [P1] The crate import and look rules hold. Verify: `(cd $C && cargo test --locked --test architecture)` prints no FAILED line.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The new cases failed on the code before the change and the touched target passes after it. Verify: `(cd $C && cargo test --locked --test chat)` prints no FAILED line, and `goal.md` section 4 holds one failing line per new case captured before the fix.
- [x] CHK-022 [P1] The edge cases in spec.md each have a case: empty query, repeated hit on one row and order, `Join::Space`, `Join::Cut`, `Join::Line`, two messages, markdown hang indent and a no-hit Enter. Verify: the five new case names in `$T/chat.rs` and the existing `tx_16_ctrl_f_finds_and_steps_through_transcript_matches` cover them and print no FAILED line.
- [x] CHK-023 [P1] No stored frame, golden or fixture changes and no live terminal is used. Verify: `git diff --name-only -- $C/design $C/tests/golden $C/tests/fixtures` prints nothing and the new cases build in-memory `State` values only.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies. The consumer inventory is in plan.md's affected-surfaces table.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff -U0 -- $B $T | rg -n '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [x] CHK-031 [P0] Query and message text add no log line, output field or file write. Verify: `git diff -U0 -- $B | rg -n '^\+.*(println!|eprintln!|File::|OpenOptions|std::fs)'` prints nothing.
- [x] CHK-032 [P1] Matching stays literal and case-insensitive with no regular expression or unsafe code. Verify: `git diff -U0 -- $B | rg -n '^\+.*(Regex|regex::|unsafe)'` prints nothing and the two-width case includes a mixed-case query.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same two files, and the plan lists every test file that imports `layout::chat`. Verify: `rg -n 'layout/chat\.rs|tests/chat\.rs' spec.md plan.md tasks.md` prints lines in all three, and `rg -n 'answer_flow/card\.rs|answer_flow/prompt_list\.rs|chat/flow\.rs|gallery/chat\.rs|gallery/timeline\.rs|panes/budget\.rs|render_keys\.rs' plan.md` prints at least seven lines.
- [x] CHK-041 [P1] No user-facing doc line becomes false, so no guide edit is needed. Verify: `git diff --name-only -- $C/README.md $R/../USER-GUIDE.md $R/../skilled-bot-status/references/terminal-screen.md` prints nothing.
- [x] CHK-042 [P2] `transcript_matches`'s doc comment names the logical text and the first display row. Verify: `rg -n 'logical|soft wrap|first display row' $B/layout/chat.rs` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files live in scratch only. Verify: `git status --short` lists no new file outside the two named paths and the packet's own docs or `scratch/`.
- [x] CHK-051 [P1] scratch is cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
