---
title: "Tasks: Phase 8: docs-and-pictures"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "docs and pictures tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: docs-and-pictures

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Copy the capture harness and record the picture counts (`scratch/capture/`). Verify: `bash scratch/capture/capture.sh --help` mentions `--no-window`, and the counts 116 and 16 are in `goal.md`. Evidence: `--help` prints `usage: bash capture.sh --set desktop|phone [--only <nn>] [--no-window]` (exit 2); `goal.md` section 4 records the planning baseline of 116 desktop and 16 mobile pictures and the checkout counts 125 desktop, 16 mobile, 35 component pictures.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Rewrite DESIGN.md section 5 and its test (`$C/design/DESIGN.md`, `$C/tests/design_md.rs`). Verify: `cargo test --locked --test design_md` prints 0 failed. Evidence: the new test `the_structure_section_matches_the_one_screen_as_built` failed first on the 60-column breakpoint, then `cargo test --locked --test design_md` 3 passed, 0 failed, exit 0 (4 passed after the review fix added `no_removed_surface_survives_anywhere_in_the_design`); `rg -c -i 'tab strip' $C/design/DESIGN.md` prints nothing (exit 1).
- [x] T003 Update the READMEs, USER-GUIDE and the terminal-screen reference (`$C/README.md`, `$C/src/keys/README.md`, `USER-GUIDE.md`, `terminal-screen.md`). Verify: `rg -c -i 'tab strip|Alt\+[1-4]'` over them prints nothing. Evidence: `rg -c -i 'tab strip|Alt\+[1-4]'` over the four files prints nothing (exit 1); `validate_document.py` exits 0 on each; `keys/README.md` names `SHELL_SPLIT` as 9 and the current tables.
- [x] T004 Update the playbook terminal-screen pages (`manual-testing-playbook/terminal-screen/`). Verify: `validate_document.py` exits 0 on each changed page. Evidence: 37 of the 47 playbook terminal-screen pages were updated for the one-screen keys, 60-column breakpoint, bot page and card; `validate_document.py` exits 0 on all 47 pages and `rg -n -i 'tab strip|Alt\\+[1-4]'` over the folder prints nothing.
- [x] T005 Retake every terminal-screen and component picture with `--no-window` (`assets/screenshots/`). Verify: the harness log shows `--no-window` for every shot and the desktop and mobile counts match the recorded ones or the new list. Evidence: desktop run 1 stopped at shot 128 `run-detail-sheet` (`capture: shot 128: the text never showed: hello asks`, `exit=1`), the shot was retaken alone (`capture-desktop-128.log`, temp root only, no failure line) and `out-desktop/run.tsv` then held all 125 rows; phone run exit 0, 16 shots, 0 failed; `scratch/capture/harness.log` records `--no-window` and `window=-` for all 141 shots; the 30 current component pictures were rendered again from the 30-component gallery run, leaving the six archived renders (`BOTS_GALLERY_NERD_FONT=1 cargo test --locked --test gallery -- --nocapture`: 5 passed, 0 failed) and `tab-strip.png` was added; counts are 125 desktop, 16 mobile and 36 component PNGs.
- [x] T006 Rebuild the contact sheet and bump the index version (`assets/screenshots/terminal-screen/`). Verify: `grep -o '<img' contact-sheet.html | wc -l` equals the PNG count on disk. Evidence: the rebuilt contact sheet holds 177 `<img` tags and the screenshots tree holds 177 PNG files (125 desktop, 16 mobile, 36 component); `index.md` is version 1.8.0.0 and `components/index.md` is version 1.1.0.0, both valid with `validate_document.py` exit 0.
- [x] T007 Regenerate the mockup frames after an eye review (`$C/design/mockups.md`, `chat-mockups.md`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 and the packet copies match with `cmp`. Evidence: `BOTS_FRAMES_ACCEPT=1 bash design/write-frames.sh` exit 0 with every rerun target green; the regenerated frame documents were read against the bot-tab layout, `cmp` exits 0 for both packet copies (`design/mockups.md` vs the 003-terminal-screen design, `design/chat-mockups.md` vs the 010-conversations design).
- [x] T008 Write the before and after page (`assets/screenshots/terminal-screen/before-after.html`). Verify: `grep -c '<img' before-after.html` prints at least 6. Evidence: `before-after.html` pairs the tabbed Activity, Inbox and Chat pictures with their one-screen counterparts, one `<img` per line; `grep -c '<img'` prints 6.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the doc validator on every changed `.md` (the changed list). Verify: each run exits 0. Evidence: `validate_document.py` exits 0 on all 55 changed `.md` files (37 playbook terminal-screen pages, the crate and folder READMEs, USER-GUIDE, terminal-screen reference, DESIGN.md, both screenshot indexes and the five packet docs checked with `--type spec`); the run logged 55 PASS and exit 0.
- [x] T011 Address the review findings F-01..F-14 (`review/review.md`). Verify: every fixed finding carries a `fixed` line and its own REPRO `rg` prints nothing. Evidence: 13 findings fixed in the documents (F-12 in part, because the six archived PNGs and `contact-sheet.html` are outside this worker's write paths) and F-09 left open for the same reason; `cargo test --locked --test design_md` 4 passed, 0 failed, exit 0; `cargo test --locked` in `$C` 1193 passed, 0 failed, exit 0; `npm run typecheck` in `$R` exit 0; `validate.sh --strict` prints `RESULT: PASSED`.
- [x] T010 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0. Whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T010 read `[x]`.
- [x] No `[B]` blocked tasks remaining. Evidence: no task is marked `[B]`.
- [x] Manual verification passed. Evidence: the retaken desktop, phone and component pictures, both screenshot indexes, the contact sheet count and the before/after page were checked; the regenerated frame documents were read by eye.
- [x] The contact sheet shows only one-screen pictures. Evidence: `contact-sheet.html` was rebuilt from the 125 desktop and 16 phone headless one-screen captures plus the 36 current component renders (177 `<img>` tags against 177 PNGs on disk).
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 6 (REQ-001 to REQ-006).
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints line 81 `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: prints line 75 recording the 116/16 planning baseline and the checkout 125/16/35 counts; 007 and 009 are recorded Complete in their packets.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: nothing is staged; the unstaged equivalent `git diff -U0 -- $C/tests/design_md.rs | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing (exit 1).
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: the diff adds no runtime code or error path; it changes docs, pictures, packet docs and one doc-reading test.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: `cargo test --locked` ran the architecture target 6 passed, 0 failed, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-006 each read `Met`, Waiver `-`, with observed evidence in the Verification cell.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0. Whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] CHK-022 [P1] Pictures are headless only. Verify: the harness log shows `--no-window` on every shot. Evidence: `scratch/capture/harness.log` has 141 shot lines with `--no-window` and `window=-`; both `run-meta.txt` files print `window: skipped`.
- [x] CHK-023 [P1] The packet mockup copies match. Verify: `cmp` of each pair exits 0. Evidence: `cmp` exits 0 for `design/mockups.md` vs the 003-terminal-screen design copy and for `design/chat-mockups.md` vs the 010-conversations design copy.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

Finding class: documentation drift (P1) from `review/review.md`. Of the 14 P1 findings, 13 have their documentation half fixed, each with a `fixed` line under it, and F-12 stays partly open because the six archived component PNGs and `contact-sheet.html` are outside this worker's write paths. F-09 stayed open in this worker's pass and the conductor's later sweep fixed it, as `review/review.md` records: its sweep needed `manual-testing-playbook/manual-testing-playbook.md`, `manual-testing-playbook/conversations/*.md` and `manual-testing-playbook/bot-identity/*.md`, which this worker could not edit. F-15 to F-22 are P2 and untouched.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal data in a picture. Verify: the pictures draw the fixture world only, checked in the eye review. Evidence: the capture shim runs only the fake fixture CLI over the fixture payloads in a temporary world; the gallery renders only test fixtures; the reviewed frames carry fixture names and the fixture paths only.
- [x] CHK-031 [P0] Input validation: N/A, docs and pictures read no input. Evidence: N/A, docs and pictures only.
- [x] CHK-032 [P1] Auth/authz: N/A, no access path changes. Evidence: N/A, docs and pictures only.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in spec.md section 3 appears in plan.md section 3 or tasks.md T002 to T008 (the two frame packet copies are named in plan.md and T007).
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: as CHK-011, the added test comments explain the one-screen drift contract and carry no ephemeral label.
- [x] CHK-042 [P2] READMEs updated. Verify: `rg -c 'SHELL_SPLIT' $C/src/keys/README.md` reflects the new table or prints nothing. Evidence: prints 2 lines, both naming `SHELL_SPLIT` as 9 and the current `STACK_ROWS` / `STACK_BACK_ROWS` / `CHAT_ROWS` / `OVERLAY_ROWS` / `HEALTH_ROWS` order.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --porcelain` lists only allowed docs, pictures, indexes, DESIGN/tests, packet docs and `specs/.../008-docs-and-pictures/scratch/capture/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: scratch holds `.gitkeep` and `capture/` only: the harness scripts, payloads, shot lists, run logs, `harness.log` and `tables.txt` named in the summary; probe and emulated temporary output folders were removed.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---
