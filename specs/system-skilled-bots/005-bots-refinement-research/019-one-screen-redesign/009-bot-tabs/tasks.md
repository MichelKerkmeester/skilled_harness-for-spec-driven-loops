---
title: "Tasks: Phase 9: bot-tabs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot tabs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: bot-tabs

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. Run every verify command from the worktree root except each `cargo` command, which runs from `$C`. Record the integration head and its baseline in `goal.md` section 4 before implementation.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baseline counts and the inventory of assertions that mention the removable lines (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/goal.md`). Verify: `rg -n 'Baseline|Removed-line assertion inventory' specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/goal.md` prints both headings, and the inventory contains every hit of `rg -n 'need you|asks: |Alt+N|Message [A-Za-z]|top edge names the bot|page_title_line' $C/src $C/tests --glob '*.rs'`.
- [ ] T002 Add failing state tests for unique open, focus existing, switch snapshots, close focus, close-last empty state, removed-bot reconciliation and restart posture (`$C/tests/panes/tabs.rs`, `$C/tests/panes.rs`). Verify: `cargo test --locked --test panes -- tabs` exits nonzero and names the new failing tests before T004 starts.
- [ ] T003 Add failing draw, overflow, key and click tests for the strip, Ctrl+Left, Ctrl+Right, Ctrl+W, panel rows and mouse targets (`$C/tests/panes/tabs.rs`, `$C/tests/render_keys.rs`). Verify: `cargo test --locked --test panes -- tabs` and `cargo test --locked --test render_keys -- tabs` each exit nonzero and name the new failing cases before T006 starts.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the ordered tab model and exhaustive per-bot page snapshot (`$C/src/state/tabs.rs`, `$C/src/state/mod.rs`, `$C/src/state/chat.rs`). Verify: `cargo test --locked --lib tabs` prints 0 failed for order, uniqueness, snapshot round trip, close focus and restart posture.
- [ ] T005 Route every bot-showing path through open-or-focus and cache or restore page state (`$C/src/update/tabs.rs`, `$C/src/update/lists.rs`, `$C/src/update/chat.rs`, `$C/src/update/mod.rs`). Verify: `cargo test --locked --test panes -- tabs_open` prints 0 failed, including a send that lands after its tab is backgrounded.
- [ ] T006 Map Ctrl+Left, Ctrl+Right and context-sensitive Ctrl+W into key actions (`$C/src/event.rs`, `$C/src/keys/mod.rs`, `$C/src/keys/shell.rs`, `$C/src/keys/chat.rs`). Verify: `cargo test --locked --test render_keys -- tabs` prints 0 failed for wrapping switches, close outside text entry and delete-word while typing.
- [ ] T007 Draw the tab strip and right-column geometry from one shared layout (`$C/src/components/tab_strip.rs`, `$C/src/screens/mod.rs`, `$C/src/layout/frame.rs`, `$C/src/style/metrics.rs`). Verify: `cargo test --locked --lib tab_strip` prints 0 failed for active reverse video, glyph-name-close labels, whole-tab overflow and the 59/60 column breakpoint.
- [ ] T008 Route mouse activation and close through the strip's hit boxes (`$C/src/components/tab_strip.rs`, `$C/src/update/mod.rs`, `$C/src/update/tabs.rs`). Verify: `cargo test --locked --test panes -- click_tab` prints 0 failed for activate, close, hidden overflow and no hit on the rule.
- [ ] T009 Make the active bot's panel row one subtitle-free line while background rows keep two lines (`$C/src/screens/bot_panel.rs`, `$C/src/components/sidebar.rs`). Verify: `cargo test --locked --test panes -- panel_tab` prints 0 failed and click hit-tests use the same variable-height entries.
- [ ] T010 Remove the duplicated chrome from the page and header (`$C/src/components/header.rs`, `$C/src/components/sidebar.rs`, `$C/src/components/composer.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- deduped_chrome` prints 0 failed and the frames contain no top-bar counts, page status header, composer bot label or separate ask line.
- [ ] T011 Pin the current open question once above the composer and keep Alt+N as an action rather than drawn copy (`$C/src/components/question_card.rs`, `$C/src/screens/bot_page.rs`, `$C/src/layout/chat.rs`, `$C/src/update/lists.rs`). Verify: `cargo test --locked --test answer_flow -- card` prints 0 failed, including one card at the bottom, no duplicate timeline card and Alt+N focusing the owning bot's tab.
- [ ] T012 Reconcile tabs when bots disappear and define empty, close-last and restart states (`$C/src/update/reads.rs`, `$C/src/update/tabs.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- tabs_removed` prints 0 failed for successful reads closing, failed reads closing nothing, right-then-left focus and no persisted tabs.
- [ ] T013 Implement the overflow window and narrow geometry at 80x24, 70x16, 60x14 and the below-60 fallback (`$C/src/components/tab_strip.rs`, `$C/src/layout/frame.rs`, `$C/src/style/metrics.rs`). Verify: `cargo test --locked --test panes -- tabs_layout` prints 0 failed at those sizes and no partial tab is drawn.
- [ ] T019 Remove the `b bot` row and its picker, list the active tab's named conversations in the Ctrl+P palette, show the choose-a-bot page on a first visit with several bots and no startup bot, and add no per-bot open entry to the palette (`$C/src/keys/chat.rs`, `$C/src/update/chat.rs`, `$C/src/layout/palette.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- b_key` prints 0 failed for no `b` row in footer or help, a conversation switch from the palette keeping the tab, the first-visit ask and no per-bot palette entry. T019 is numbered last because it was added after T001 to T018; run it with T005.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T014 Rewrite every inventoried removed-line assertion against the replacement surface (`$C/tests/panes/*.rs`, `$C/tests/render_keys.rs`, `$C/tests/chat.rs`, `$C/tests/answer_flow.rs`, `$C/tests/pty_smoke.rs`). Verify: the after inventory in `goal.md` accounts for every before name as rewritten or names a justified removal, and `cargo test --locked --test panes -- column budget panel` prints 0 failed.
- [ ] T015 Review and re-record the crate's text frames (`$C/tests/golden/*.txt`, `$C/design/mockups.md`, `$C/design/chat-mockups.md`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 only after the frames are read by eye, and `cargo test --locked --test golden` prints 0 failed.
- [ ] T016 Sweep the required sizes and tiers (`$C/tests/golden.rs`, `$C/tests/panes/tabs.rs`). Verify: `cargo test --locked --test panes -- tabs_size_sweep` prints 0 failed for 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono.
- [ ] T017 Prove terminal key encoding and mouse behaviour in the smoke tests (`$C/tests/pty_smoke.rs`). Verify: `cargo test --locked --test pty_smoke -- tabs` prints 0 failed for Ctrl+Left, Ctrl+Right, Ctrl+W outside typing, Ctrl+W while typing and tab close clicks.
- [ ] T018 Run the final gates (`$C`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, `cargo clippy --locked --all-targets -- -D warnings` exits 0 and `cargo fmt --check` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: the desktop and 80x24 frames are compared with `scratch/mockups/A-bot-tabs-desktop.png` and `scratch/mockups/A-bot-tabs-80x24.png`
- [ ] The removed-line assertion inventory is closed out in `goal.md` section 4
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 11.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor baseline and removed-line assertion inventory are recorded in `goal.md` section 4. Verify: `rg -n 'Baseline|Removed-line assertion inventory' goal.md` prints both headings.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: the sweep of added `.rs` lines for spec paths, phase numbers and task ids prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`, `Waived` or `Superseded` with a valid decision reference.
- [ ] CHK-021 [P0] The whole Rust suite passes. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0.
- [ ] CHK-022 [P0] No removed-line test was silently deleted. Verify: the before-and-after inventory in `goal.md` accounts for every name as rewritten or justified.
- [ ] CHK-023 [P1] Goldens draw the static working glyph, never a new spinner frame. Verify: the spinner-frame sweep over `$C/tests/golden/*.txt` names no frame added by this change.
- [ ] CHK-024 [P1] The required sizes and tiers pass. Verify: T016's sweep prints 0 failed for 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: the diff sweep for added token, secret or password values prints no added value.
- [ ] CHK-031 [P0] Runtime text drawn in tabs and cards is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints 0 failed.
- [ ] CHK-032 [P1] No tab state is persisted or sent outside the existing read and write paths. Verify: the diff names no state file write, and T012's restart case prints 0 failed.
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

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: the status sweep lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` and the mockup files this packet intentionally keeps under `scratch/mockups/`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
