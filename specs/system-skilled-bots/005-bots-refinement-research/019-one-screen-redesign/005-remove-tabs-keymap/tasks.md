---
title: "Tasks: Phase 5: remove-tabs-keymap"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "remove tabs keymap tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: remove-tabs-keymap

<!-- SPECKIT_LEVEL: 3 -->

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

- [ ] T001 Map every test that names a tab, list, inbox or drill to rewrite or delete with a reason (`scratch/test-map.md`). Verify: `rg -c '^\|' scratch/test-map.md` is at least the count of affected test functions.
- [ ] T002 Record the baselines (`$C`). Verify: the cargo pass count and `rg -c 'Tab::'` (691) are in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Delete the three list screens and the tab body (`$C/src/screens/`). Verify: `ls $C/src/screens` lists `mod.rs`, `bot_panel.rs` and `bot_page.rs` only.
- [ ] T004 Delete `tab_bar`, `detail_block`, `picker_row`, `inbox_row` and the docked `overlay_panel` drawing (`$C/src/components/`). Verify: `ls $C/src/components | rg -c 'tab_bar|detail_block|picker_row|inbox_row|overlay_panel'` prints 0.
- [ ] T005 Remove `Tab`, `active_tab`, `DrillOrigin`, `RowFilters` and `state/rows.rs` (`$C/src/ids.rs`, `$C/src/state/mod.rs`). Verify: `rg -c 'Tab::|DrillOrigin|RowFilters' $C/src` prints nothing.
- [ ] T006 Add the Panel, Page, Composer and Card contexts (`$C/src/state/context.rs`). Verify: `cargo test --locked --lib context` prints 0 failed.
- [ ] T007 Map Tab and Shift+Tab to `Key::Tab` after the paste-burst check (`$C/src/event.rs`, `$C/src/keys/mod.rs`). Verify: `cargo test --locked --lib event -- tab paste_with_tab` prints 0 failed.
- [ ] T008 Install the keymap: Ctrl+P opens the palette everywhere, `/` opens it from the panel and page and types in the composer and other text fields, no Ctrl+K palette, digits pick, the Esc ladder, a real Enter per row (`$C/src/keys/`). Verify: `cargo test --locked --test render_keys` prints 0 failed with the `slash` and `ctrl_p` cases, and `rg -c 'Alt\+[1-4]' $C/tests/golden/keys.txt` prints 0.
- [ ] T009 Add the palette homes and panel filters (`$C/src/state/palette.rs`, `$C/src/update/shell.rs`). Verify: `cargo test --locked --lib palette -- ask answered conversations health settings` prints 0 failed.
- [ ] T010 Rewrite the mapped tests (`$C/tests/`). Verify: every row of `scratch/test-map.md` names a passing test or a reason, and `cargo test --locked --test panes` prints 0 failed.
- [ ] T014 Migrate the 46 answer_flow tests to the question card; all pass (`$C/tests/answer_flow.rs`, `$C/tests/answer_flow/*.rs`). Verify: `cargo test --locked --test answer_flow` prints 0 failed, and no test in it opens the docked panel. Carried from 004's AC-001 by the parent decision D012.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Regenerate the key table and help, review the frames, re-record (`$C/tests/golden/`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 after review and `cargo test --locked --test golden` prints 0 failed.
- [ ] T012 Prove the tabs are gone (`$C`). Verify: `rg -c 'Tab::' $C/src $C/tests` prints nothing.
- [ ] T013 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `rg -c 'Tab::'` prints nothing and the key table holds no tab row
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
- [ ] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file.
- [ ] CHK-023 [P1] No light theme path came back: 002 removed the light theme (parent D009). Verify: 002's AC-003 sweep prints nothing.
- [ ] CHK-024 [P1] No coverage lost. Verify: every row of `scratch/test-map.md` names a passing test or a reason.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value.
- [ ] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`.
- [ ] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [ ] CHK-100 [P0] ADR-001 and ADR-002 are followed. Verify: `plan.md` names both and the key table shows Ctrl+P (every context) and `/` (panel and page only) as the two palette rows and no Ctrl+K palette row.
- [ ] CHK-101 [P1] All ADRs have status. Verify: `rg -c 'Status\*\*: Accepted' plan.md` prints 2.
- [ ] CHK-102 [P1] Alternatives documented. Verify: each ADR holds an Alternatives Rejected line.
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [ ] CHK-110 [P1] Cold start meets NFR-P01. Verify: the PTY smoke first-frame time is at most the baseline's, both recorded.
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [ ] CHK-120 [P0] Rollback documented. Verify: `plan.md` section 7 names the revert of the phase commit.
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

N/A: the phase adds no dependency and no data handling.
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [ ] CHK-140 [P1] Spec, plan and tasks agree on the deleted files. Verify: each file in spec.md's Files to Change appears in tasks.md.
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| Operator | Merges the phase commit | Pending | - |
<!-- /ANCHOR:sign-off -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 0/11 |
| P1 Items | 15 | 0/15 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
