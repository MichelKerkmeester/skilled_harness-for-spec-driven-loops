---
title: "Implementation Summary"
description: "The bots terminal screen now matches the four review mockups closely, and no single key on a question card sends an answer the operator has not reviewed."
trigger_phrases:
  - "review redesign build implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build"
    last_updated_at: "2026-12-19T10:00:51Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the build: final crate gate, review, difference list and retake all verified"
    next_safe_action: "Merge the worktree branch through sk-git finish"
    packet_purpose: "Purpose: The screen shows at a glance what needs attention, what has the keys and what the next key will do, and no single key on the card sends an answer the operator has not reviewed."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/spec.md"
      - "specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/plan.md"
      - "specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/tasks.md"
      - "specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/scratch/mockup-frames.md"
      - "specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/scratch/astra-mockup3-report.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-review-redesign-build"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "2ae421d2-583e-4630-8b44-5c6cdbc57b81"
      workspace: "/Users/michelkerkmeester/worktrees/public/785-bots-tui-review-redesign"
      savedAt: "2026-12-19T10:00:51Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 013-review-redesign-build |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots terminal screen now shows at a glance what needs you, what holds the keys and what the next key will do. A question card no longer sends an answer on one stray key: you pick an answer into a review line and only Enter there writes it.

### Phase 13: review-redesign-build

You get a bordered decision card with its deadline read by how near it is, a header that names the next-question key and how many bots wait, and a bots panel grouped as NEEDS YOU, FAILED and DONE with two steady lines per bot. The page opens with the bot's schedule and next run, turns carry a time column, and while the panel holds the keys the page previews the selected bot's outcome. A failed run opens a full-screen run detail sheet that leads with its diagnosis. The footer opens with a mode chip so you always know which pane your keys reach.

A graph loop in the sibling packet `014-loop-finish-the-review-redesign` finished the work: a pty harness flake, eight fidelity fixes against the mockup frames, a two-reviewer code review, the remaining difference list and the screenshot retake.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/components/question_card.rs`, `src/state/overlay.rs`, `src/layout/overlay.rs` | Modified | The bordered decision card, its review line and the rule that a fresh card arms nothing |
| `src/components/header.rs`, `src/components/footer_keys.rs` | Modified | The next-question cue, the waiting count and the footer mode chip |
| `src/components/sidebar.rs`, `src/screens/bot_panel.rs`, `src/state/attention.rs` | Modified | Panel groups in capitals, two steady lines per bot and waiting bots ordered longest-waiting first |
| `src/components/tab_strip.rs` | Modified | Tabs with a state glyph and close mark, the glyph only on the open tab |
| `src/screens/bot_page.rs`, `src/components/schedule_line.rs`, `src/text/age.rs` | Modified | The schedule head, next runs named by weekday or Tomorrow and the panel preview |
| `src/components/turn.rs`, `src/components/timeline_event.rs`, `src/layout/chat.rs` | Modified | The time column, no per-turn meta lines and a transcript that fills every row first |
| `src/components/health_page.rs`, `src/components/detail_block.rs`, `src/state/health.rs` | Modified | Full-height health and settings sheets and the full-screen run detail sheet |
| `src/components/pane_frame.rs`, `src/screens/mod.rs`, `src/update/mod.rs` | Modified | Pane text from the pane's first column and wide glyphs that survive a half-overlapping redraw |
| `tests/golden/mockups.txt`, `tests/golden.rs`, `tests/pty_smoke.rs` | Modified | The four mockup golden frames and pty tests that wait for drawn screen events |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Tasks T004 to T025 were built by Mistral and Astra workers, each checked against its own verify line, and committed one change at a time. The closing tasks ran as the `/deep:loop` graph in `014-loop-finish-the-review-redesign`: every item ran its declared verify through `loop.cjs record --run`, so an item counted only when its check passed on the committed tree. The crate gate ran fmt, clippy with warnings denied and every test target. The review ran on DeepSeek and Mistral in parallel, and every finding was checked against the code before its fix. The work stays on branch `worktrees/785-bots-tui-review-redesign` until the sk-git finish merges it.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A card answer goes through a review line before Enter sends it | One stray digit or `y` could send an answer the operator never read |
| Waiting bots rank by their oldest open question | The panel promises the longest wait first, and a bot's newer question must not push its oldest one down |
| Pane text starts at the pane's own first column | The mockups put the schedule keys and the draft notice there, and the old two-column inset cut them at 100 columns |
| The review ran on cli-opencode DeepSeek with a Mistral second lens, not cli-claude-code | cli-claude-code refuses to run inside a Claude Code session, and the overnight directive ruled out native Claude agents |
| The tab-glyph finding on a stale Activity read is deferred | Its cause is the older Done fall-through in `group_of`, which reaches past this redesign |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `cargo fmt --check` and clippy with warnings denied | PASS on head `f245e30ed02`, both exit 0 |
| Crate tests | PASS, 1,238 passed and 0 failed across every target on head `f245e30ed02` |
| Release `pty_smoke` | PASS, exit 0 on head `f245e30ed02`; the flake fix passed 15 runs in a row |
| Mockup fidelity checks | PASS, every check the loop's fix items added holds on the final frames |
| Mockup differences | PASS, all four frames' differing rows are cited under Known Limitations |
| Review | PASS, round 1 ends `RESULT: P0=0 P1=0`, with 7 of 8 findings fixed and one P2 deferred |
| Screenshots | PASS, 125 desktop and 16 phone pictures retaken, all 143 published files newer than the last crate commit |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The app still differs from the mockups in a few places.** The sections below list every differing row of the four mockup frames with its reason. The larger ones are the right pane starting one row higher, the missing `WRITE  <bot>` composer chip and the deferred tab glyph on a stale Activity read. They go to a follow-up packet rather than this one.

### Mockup 1 (bots overview)

- Row 1, row 2, row 25 and row 27: the target frame sits inside an outer border with 98 columns of content. The app draws 100 columns with no outer border, so the rules run two columns longer and right-aligned text sits two columns further right.
- Rows 4 to 23: the right pane starts one row higher than the target. On row 4 the schedule line takes the place of the right half of the divider, and every right-pane line below it moves up one row. The left divider on row 4 also starts one column in.
- Rows 6 to 7: the day header shows "PgUp  1 earlier" in the app where the target shows "PgUp  43 earlier".
- Rows 8 to 9: the run line reads "run done" in the app where the target reads "Scheduled run finished in 12s".
- Row 15: the app draws a "▾" before "DONE  1". The target has no caret.
- Row 26: the composer is missing the "WRITE  archive" chip. The line starts three columns in with only the prompt.

### Mockup 2 (decision card)

- Row 1, row 2 and row 27: the target frame sits inside an outer border with 98 columns of content. The app draws 100 columns with no outer border, so the rules run two columns longer and right-aligned text sits two columns further right.
- Row 5: the day header adds "PgUp  1 earlier" after "Today". The target shows "Today" alone.
- Rows 4 to 25: the right pane sits higher than the target. On row 4 the schedule line takes the place of the right half of the divider. The chat and the decision card sit two rows higher, so the card top moves from row 15 to row 13 and its bottom moves from row 25 to row 23. The card box is also three columns wider, and the left divider on row 4 starts one column in.
- Row 15: the app draws a "▾" before "DONE  1". The target has no caret.
- Row 17: the sidebar is missing the "18 files archived" line under archive. The test fixture for this frame has no done message for archive.
- Row 26: the draft notice starts two columns further right than in the target.

### Mockup 3 (bot page)

- Row 1, row 2 and row 25: the target frame sits inside an outer border with 98 columns of content. The app draws 100 columns with no outer border, so the rules run two columns longer and right-aligned text sits two columns further right.
- Row 3: the tab strip adds a "nightly-report ×" tab after digest. The target shows only archive, hello and digest.
- Rows 4 to 24: the right pane starts one row higher than the target. On row 4 the preview header takes the place of the right half of the divider, and every right-pane line below it moves up one row. The left divider on row 4 also starts one column in.
- Row 15: the app draws a "▾" before "DONE  1". The target has no caret.

### Mockup 4 (run detail)

- Row 1: the header's right-aligned "Esc Back to hello" sits two columns further right than in the target.
- Row 2, row 10 and row 26: the target puts each rule inside its outer border. The app draws the same rule one column in from the left edge, so the rule shifts one column right.
- Row 4 and row 20: the failure text differs. The app shows "Git rejected the push (environment)" where the target shows "Git rejected the push" on row 4 and "executor-failed (git)" on row 20.
- Row 7, row 8, row 18, row 19 and row 20: the value column starts two columns earlier than in the target.
- Rows 12 to 13: the first two steps use different words. The app shows "started from schedule" for "Started on schedule" and "delivery to ops on telegram sent: message 4411" for "Sent message 4411 to ops".
- Rows 14 to 15: the last two steps differ in order and wording. The app shows a success "kept its tree at ..." on row 14 and a truncated "ended Git rejected the push (environment): ..." on row 15. The target shows "Push rejected: remote branch moved" then "Kept the working tree for inspection".
<!-- /ANCHOR:limitations -->

---


