---
title: "Tasks: Claude Code dark theme for the bots terminal screen"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "claude dark theme tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Claude Code dark theme for the bots terminal screen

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate root. `S` is `$C/src/style/sheet.rs`. Run every verify command from the worktree root with both set, and every `cargo` command from `$C`.

T001 to T014 are the first pass. T015 to T028 are the reopened scope, which matches the dark page to Claude Code 2.1.346's real dark layout. T029 to T036 are the phase-1 Orca look, committed as `7b5485c2759`, and the citation relink, committed as `f7e7277393a`; their verify lines were rerun on 2026-12-12 against `f7e7277393a`, except T036, which quotes the commit message. Some first-pass verify lines name line numbers and values the reopened scope moved: T004 now reads line 25, T005 line 267, T011 version 1.5.0.0 and T012 1340 passed.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the before values from the committed sheet (`$S` at HEAD). Verify: `git show HEAD:$S | grep -n -E 'accent:|needs_you:'` prints six lines, and lines 18, 23, 235 and 237 carry `#afd7ff`, `#d78787`, `#1d6fb8` and `#af5f5f`.
- [x] T002 [P] Confirm the nine Claude Code dark values in the installed binary (`~/.local/share/claude/versions/2.1.345`). Verify: `grep -a -c -F 'rgb(215,119,87)'` on the binary prints 1, the same for `rgb(177,185,249)`, `rgb(153,153,153)`, `rgb(255,107,128)`, `rgb(255,193,7)`, `rgb(78,186,101)`, `rgb(253,93,177)` and `rgb(80,80,80)`, and `grep -a -c -F 'rgb(55, 55, 55)'` prints 1 with spaces after the commas.
- [x] T003 [P] Confirm the crate holds the change and nothing is committed (`$C`). Verify: `git --no-optional-locks status --short -- $C` prints 13 modified paths and no untracked path.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Set the dark sheet's accent, working, needs-you, error, stale, code, keyword and quiet inks, and its fixed fills, to Claude Code's dark values (`$S`). Verify: `grep -n 'accent:' $S` prints line 21 with `hex("#b1b9f9")`.
- [x] T005 Set the light sheet's inks and panel fills to Claude's warm day values (`$S`). Verify: `grep -n 'accent:' $S` prints line 239 with `hex("#121212")`.
- [x] T006 Update the colour pins and contrast floors in the unit tests (`$C/src/style/look.rs`). Verify: `git --no-optional-locks diff --stat -- $C/src/style/look.rs` lists the file as changed.
- [x] T007 Update the pane and PTY tests to the new colours (`$C/tests/panes/`, `$C/tests/panes.rs`, `$C/tests/pty_smoke.rs`). Verify: `git --no-optional-locks status --short -- $C/tests/panes $C/tests/panes.rs $C/tests/pty_smoke.rs` lists eight modified paths.
- [x] T008 Re-record the colour values in the golden tier file (`$C/tests/golden/tiers.txt`). Verify: with the `fg=` and `bg=` values masked, `diff` of the HEAD file and the worktree file exits 0.
- [x] T009 Update the five docs that named the old colours (`$C/README.md`, `$C/src/style/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/themes-and-theme-list.md`). Verify: `grep -rn -E '#afd7ff|#d78787|#1d6fb8'` over those five files prints nothing.
- [x] T010 Retake the 132 terminal-screen PNGs, 116 desktop and 16 mobile (`.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/`). Verify: `ls .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/*.png | wc -l` prints 116, and the mobile folder prints 16 the same way.
- [x] T011 Rebuild `contact-sheet.html` with 168 images and set the `index.md` header to version 1.4.0.0 (`.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/`). Verify: `grep -o '<img' contact-sheet.html | wc -l` prints 168, and `grep -n '1.4.0.0' index.md` prints line 10.
- [x] T015 Reopened: give working the orange and needs-you the periwinkle on the dark sheet (`$S`). Verify: `grep -n -E '^ +(needs_you|working): tiers' $S | head -2` prints line 29 with `hex("#b1b9f9")` and line 32 with `hex("#d77757")`.
- [x] T016 Reopened: mark the dark sheet ruled and the light sheet boxed (`$S`, `$C/src/style/look.rs`). Verify: `grep -n 'structure:' $S` prints line 182 `Structure::Ruled` and line 314 `Structure::Boxed`.
- [x] T017 Reopened: draw the ruled frame, the screen rules and the grey column rule between panes (`$C/src/components/rule.rs`, `$C/src/components/pane_frame.rs`, `$C/src/screens/mod.rs`). Verify: `cargo test --locked --lib -- ruled` prints `test result: ok` with the ruled rule, pane and composer tests passing.
- [x] T018 Reopened: draw the selected row and active tab in the accent with no band or chip, and the footer keys grey (`$S`, `$C/src/components/sidebar.rs`, `$C/src/components/footer_keys.rs`). Verify: `grep -n -E 'tab_active:|footer_key:|row_picked:' $S | head -3` prints line 67 `role(Accent)`, line 75 `role(Dim)` and line 128 `role(Accent)`.
- [x] T019 Reopened: draw the composer between two grey rules and the user's message on the `#373737` band (`$C/src/components/composer.rs`, `$C/src/components/turn.rs`). Verify: `cargo test --locked --lib -- the_ruled_composer_stands the_operators_turn_stands_on_the_band` prints 2 tests ok.
- [x] T020 Reopened: draw approval prompts with the permission-prompt layout and dashed `#505050` rules (`$C/src/components/overlay_panel.rs`, `$C/src/layout/overlay.rs`). Verify: `grep -n 'dash: tiers' $S` prints line 53 with `hex("#505050")`, and `cargo test --locked --test golden -- golden_panels` prints 1 passed.
- [x] T021 Reopened: write the dark tokens and roles to `$C/design/DESIGN.md` and add the drift test (`$C/tests/design_md.rs`). Verify: `cargo test --locked --test design_md` prints `2 passed; 0 failed`.
- [x] T022 Reopened: re-record the goldens and update the pane, chat and key tests for the ruled dark page (`$C/tests/golden/`, `$C/tests/panes/`, `$C/tests/chat/`). Verify: `cargo test --locked --test golden -- golden_lists golden_chat golden_panels golden_tiers` prints `4 passed; 0 failed`.
- [x] T023 Reopened: sweep the docs and the manual testing playbook for the ruled dark page (`.skilled/skills/system-skilled-bots/`). Verify: `python3 .skilled/skills/sk-doc/scripts/validate_document.py` over the 54 changed `.md` files reports 0 failures.
- [x] T024 Reopened: retake every terminal-screen and component picture headlessly (`.skilled/skills/system-skilled-bots/assets/screenshots/`). Verify: `grep -n '^version' terminal-screen/index.md` prints line 10 `version: 1.5.0.0`, and `git status --short` lists 130 terminal-screen PNGs and 27 component PNGs as modified.
- [x] T029 Phase-1 Orca look: take every purple and light-orange ink off the ruled dark sheet and its design document (`$S`, `$C/design/DESIGN.md`). Verify: `grep -c 'b1b9f9' $C/design/DESIGN.md` prints 0.
- [x] T030 Phase-1 Orca look: draw needs-you in one orange `#d77757` for its glyph and its words (`$S`). Verify: `grep -n 'needs_you: tiers' $S | head -1` prints line 30 with `hex("#d77757")`.
- [x] T031 Phase-1 Orca look: draw the picked row on a soft `#2a2726` band with a bold name and no mark (`$S`, `$C/src/components/sidebar.rs`). Verify: `grep -n '2a2726' $S` prints line 230, and `grep -n 'Selected row' $C/design/DESIGN.md` prints the row reading `bold name, no mark`.
- [x] T032 Phase-1 Orca look: draw the active tab as a `#403e3d` pill with an orange count badge (`$S`, `$C/src/components/tab_bar.rs`). Verify: `grep -n -E 'tab_fill:|badge:' $S | head -2` prints line 49 with `hex("#403e3d")` and line 64 with `hex("#d77757")`.
- [x] T033 Phase-1 Orca look: from 100 columns, the bots column on the left and the list stacked above the detail on the right (`$C/src/style/metrics.rs`, `$C/src/layout/frame.rs`). Verify: `grep -n 'RULED_SIDEBAR_FROM: u16' $C/src/style/metrics.rs` prints line 36 with 100, and `grep -n 'Two columns' $C/design/DESIGN.md` prints one line.
- [x] T034 Commit the phase-1 Orca look with its goldens, tests and mockups (`7b5485c2759`). Verify: `git show --stat 7b5485c2759 | tail -1` prints `80 files changed, 34347 insertions(+), 33730 deletions(-)`.
- [x] T035 Relink the reference-repo citations to `context/repositories` across the bots specs (`f7e7277393a`). Verify: `git show f7e7277393a | grep -c '^+.*context/repositories'` prints 48124, and `git show --stat f7e7277393a | tail -1` prints `884 files changed, 48353 insertions(+), 48354 deletions(-)`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run the full suite in the crate (`$C`). Verify: `cargo test --locked --no-fail-fast` prints `1323 passed, 0 failed`.
- [x] T013 Run the format check and the lint gate in the crate (`$C`). Verify: `cargo fmt --check` exits 0, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [x] T014 Review the twelve captured frames visually and record the verdict in `implementation-summary.md`. Verify: `grep -n 'twelve' implementation-summary.md` prints one line.
- [x] T025 Reopened: run the full suite in the crate (`$C`). Verify: `cargo test --locked --no-fail-fast` prints 1340 passed, 0 failed and 1 ignored, against a 1323 baseline.
- [x] T026 Reopened: run the format check and the lint gate in the crate (`$C`). Verify: `cargo fmt --check` exits 0, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [x] T027 Reopened: prove the drift test bites (`$C/tests/design_md.rs`). Verify: changing the dark `working` hex to `#d77758` in the sheet alone makes `cargo test --locked --test design_md` fail with a line that starts `working:`, and `a_one_sided_change_names_the_drifting_ink` keeps that case as a test.
- [x] T028 Reopened: run the runtime suite (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npx vitest run` prints 1975 passed.
- [x] T036 Phase-1 Orca look: run the crate, runtime, format and lint gates (`$C`, `.skilled/skills/system-skilled-bots/runtime`). Verify: `git show -s --format=%B 7b5485c2759` quotes `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, `npx vitest run --no-coverage` 1975 passed, and `cargo fmt --check` and `cargo clippy` exit 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `implementation-summary.md` records the suite result and the twelve-frame verdict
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
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

This packet has no blocked tasks. A `[B]` task would name its blocker, and the packet could not close until that blocker cleared.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `grep -c '^| REQ-' spec.md` prints 14.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `grep -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] Dependencies identified and available. Verify: `command -v cargo` prints a path, and the Claude Code binary exists at `~/.local/share/claude/versions/2.1.345`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format check passes. Verify: `cargo fmt --check` exits 0.
- [x] CHK-011 [P0] Lint check passes with no warnings. Verify: `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [x] CHK-012 [P1] Error handling implemented: N/A, the change edits colour values, tests and docs, and adds no error path.
- [x] CHK-013 [P1] Code follows project patterns. Verify: `grep -n 'accent:' $S` shows the same `tiers(name, idx(n), hex("..."))` form on both sheets.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads Met, the reopened rows AC-007 to AC-013 included.
- [x] CHK-021 [P0] Manual testing complete. Verify: the twelve frames are reviewed (T014).
- [x] CHK-022 [P1] Edge cases tested. Verify: the 256-colour capture tier and the no-colour frame are in the review set.
- [x] CHK-023 [P1] Error scenarios validated. Verify: the failure-line frame is in the review set, and the error ink `#ff6b80` holds 3.0:1 on each fixed fill under the pins in `look.rs`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git --no-optional-locks status --short -- $C` lists no untracked path, and the change adds colour values only.
- [x] CHK-031 [P0] Input validation implemented: N/A, the change reads no input.
- [x] CHK-032 [P1] Auth/authz working correctly: N/A, the change touches no access path.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, tasks and summary name the same dark accent. Verify: `grep -l 'b1b9f9' spec.md tasks.md implementation-summary.md` lists all three files.
- [x] CHK-041 [P1] Code comments adequate. Verify: `grep -n -E '[Pp]acket|[Pp]hase|task|0[0-9]{2}-' $S` prints nothing.
- [x] CHK-042 [P2] README updated. Verify: `grep -rn -E '#afd7ff|#d78787|#1d6fb8' $C/README.md $C/src/style/README.md` prints nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `find specs/system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme/scratch -type f` prints only `.gitkeep`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: the same `find` command prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-11, reopened scope 2026-12-12
<!-- /ANCHOR:summary -->

---
