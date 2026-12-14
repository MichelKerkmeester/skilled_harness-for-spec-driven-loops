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

- [ ] T001 Copy the capture harness and record the picture counts (`scratch/capture/`). Verify: `bash scratch/capture/capture.sh --help` mentions `--no-window`, and the counts 116 and 16 are in `goal.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Rewrite DESIGN.md section 5 and its test (`$C/design/DESIGN.md`, `$C/tests/design_md.rs`). Verify: `cargo test --locked --test design_md` prints 0 failed.
- [ ] T003 Update the READMEs, USER-GUIDE and the terminal-screen reference (`$C/README.md`, `$C/src/keys/README.md`, `USER-GUIDE.md`, `terminal-screen.md`). Verify: `rg -c -i 'tab strip|Alt\+[1-4]'` over them prints nothing.
- [ ] T004 Update the playbook terminal-screen pages (`manual-testing-playbook/terminal-screen/`). Verify: `validate_document.py` exits 0 on each changed page.
- [ ] T005 Retake every terminal-screen and component picture with `--no-window` (`assets/screenshots/`). Verify: the harness log shows `--no-window` for every shot and the desktop and mobile counts match the recorded ones or the new list.
- [ ] T006 Rebuild the contact sheet and bump the index version (`assets/screenshots/terminal-screen/`). Verify: `grep -o '<img' contact-sheet.html | wc -l` equals the PNG count on disk.
- [ ] T007 Regenerate the mockup frames after an eye review (`$C/design/mockups.md`, `chat-mockups.md`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 and the packet copies match with `cmp`.
- [ ] T008 Write the before and after page (`assets/screenshots/terminal-screen/before-after.html`). Verify: `grep -c '<img' before-after.html` prints at least 6.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run the doc validator on every changed `.md` (the changed list). Verify: each run exits 0.
- [ ] T010 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The contact sheet shows only one-screen pictures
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed.
- [ ] CHK-022 [P1] Pictures are headless only. Verify: the harness log shows `--no-window` on every shot.
- [ ] CHK-023 [P1] The packet mockup copies match. Verify: `cmp` of each pair exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal data in a picture. Verify: the pictures draw the fixture world only, checked in the eye review.
- [ ] CHK-031 [P0] Input validation: N/A, docs and pictures read no input.
- [ ] CHK-032 [P1] Auth/authz: N/A, no access path changes.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P2] READMEs updated. Verify: `rg -c 'SHELL_SPLIT' $C/src/keys/README.md` reflects the new table or prints nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
