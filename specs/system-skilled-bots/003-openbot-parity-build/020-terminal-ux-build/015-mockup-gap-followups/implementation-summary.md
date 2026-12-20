---
title: "Implementation Summary"
description: "The bots screen's right pane now starts under a full-width divider row, the composer opens on a WRITE chip, a running bot no longer reads as Done on a stale read, and the docs describe the screen that ships."
trigger_phrases:
  - "mockup gap followups implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/015-mockup-gap-followups"
    last_updated_at: "2026-12-20T07:10:00Z"
    last_updated_by: "claude"
    recent_action: "Closed the packet: code, pictures and docs verified"
    next_safe_action: "Merge 785 into main through sk-git finish"
    packet_purpose: "Purpose: The screen matches the mockups on those rows, a running bot never reads as done, and the docs describe the screen that ships."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/palette_panel.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-mockup-gap-followups"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3e9d15a9-3c1c-4962-8fd8-cfca3a527587"
      workspace: "/Users/michelkerkmeester/worktrees/public/785-bots-tui-review-redesign"
      savedAt: "2026-12-20T07:10:00Z"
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
| **Spec Folder** | 015-mockup-gap-followups |
| **Completed** | 2026-12-20 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The four gaps the review redesign left open are closed. The right pane now starts where the mockups put it, the composer tells you which bot you are writing to, and a bot that is still running never shows the last run's Done mark.

### Close the four mockup gaps

On a titled frame of 24 rows or more the divider row runs across both panes with a `┼` junction, so the schedule line sits on row 5 and every page line below it lands on its mockup row. The composer's first row opens on `WRITE  <bot>`, and drops the chip on a page too narrow to hold it rather than cut your prompt. A working row from an Activity read older than 30 seconds now stands while its run is newer than the last run the status read records, so the open tab keeps its working mark until the run is really done. `DESIGN.md`, the user guide and `terminal-screen.md` now describe the chip, the junction and the diagnosis-first run detail sheet.

The divider row shortened every pane body by one row, which surfaced fallout that was fixed in the same change: the body row count missed the title row, the card-reply and click_chat looks drew as untitled, the first-run page drew a title rule it has no title for, and the sidebar rule did not run `across`. The palette and help panels also let the page's title rule and transcript letters bleed beside them, which they now stop by clearing their rows across the full pane width. That also removed a bleed main already had.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/screens/mod.rs`, `src/layout/pane.rs`, `src/components/pane_frame.rs`, `src/components/rule.rs` | Modified | The full-width divider row and the body under it |
| `src/screens/bot_page.rs`, `src/screens/bot_panel.rs`, `src/layout/chat.rs` | Modified | Page and panel rows from the shorter body |
| `src/components/composer.rs` | Modified | The `WRITE  <bot>` chip |
| `src/state/attention.rs`, `src/state/mod.rs` | Modified | The stale working row rule and the body row count |
| `src/update/mod.rs`, `src/update/chat.rs`, `src/components/first_run.rs` | Modified | Titled looks for card reply and clicks, and no rule on the first-run page |
| `src/components/palette_panel.rs`, `src/components/help_panel.rs` | Modified | Full-width clear under covering panels |
| `tests/golden/*.txt`, `design/mockups.md`, `design/chat-mockups.md` and their two spec copies | Modified | Rerecorded frames |
| `tests/render_keys.rs`, `tests/panes.rs`, `tests/chat/flow.rs`, `tests/answer_flow/prompt_list.rs` and five more test files | Modified | Tests restated for the one-row-shorter body |
| `design/DESIGN.md`, `USER-GUIDE.md`, `references/terminal-screen.md` | Modified | The chip, the junction and the run detail sheet |
| `assets/screenshots/terminal-screen/` and `shots-desktop.tsv` | Modified | 117 retaken pictures, the contact sheet, the indexes and the shot 116 and 117 script fix |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The code landed as `87c28aa7fc5` and the pictures as `a740dd6161e` on branch `worktrees/785-bots-tui-review-redesign`. Each golden diff was read before it was kept. The crate gate ran fmt, clippy with warnings denied and every test target on the final code state, then the release `pty_smoke`, then the full desktop and phone retake and the retake check.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The divider row draws only on titled frames of 24 rows or more | A shorter frame cannot give up a row without pushing the card or the composer off screen, so its goldens stay as they were |
| ui_06 and io_01 were restated, not the layout (operator: "Keep layout, restate (Recommended)") | The 80x24 frame lost one row to the divider. ui_06 now types its 200-character draft at 100x24 and io_01 checks `1 short` and `more lines` at 80x24, with the long option still checked at 80x30 |
| The palette and help panels clear the full pane width | Their docked rows left the page drawing its title rule and transcript letters beside them |
| Shots 116 and 117 wait for digest's question before `Alt+J` | The key raced the refresh read on main's binary too, so it is a capture race, not a regression. The new script passed 3 of 3 runs |
| A stale working row needs a newer run id to stand | Without that guard a dead run could keep reading Working forever. The status read advances the last run when the run ends |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Crate gate (fmt, clippy `-D warnings`, every test target) | PASS on `87c28aa7fc5`: `passed 1241 failed 0 test_rc=0`, exit 0. Baseline was 1,238 |
| Release `pty_smoke` | PASS on `87c28aa7fc5`: 35 passed, exit 0 |
| Mockup rows | PASS: golden rows 6, 7 and 28 read as REQ-001 and REQ-004 state |
| Retake | PASS on `a740dd6161e`: `checked 143 files, 0 older than the last crate commit` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The out-of-scope mockup differences stay.** The outer border, the event wording, the `PgUp  N earlier` count and the `▾` fold caret still differ from the mockups for the reasons `spec.md` lists under Out of Scope.
2. **A frame under 24 rows keeps the title on its rule.** It draws no separate divider row, so on short terminals the right pane still starts one row higher than the mockups.
<!-- /ANCHOR:limitations -->
