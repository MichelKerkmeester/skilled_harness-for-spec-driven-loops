---
title: "Implementation Summary"
description: "The operator reads every step of a bot run on one key, live or afterwards, in any window from 24 columns up."
trigger_phrases:
  - "live view screen implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/005-live-view-screen"
    last_updated_at: "2026-12-23T01:05:00Z"
    last_updated_by: "evidence-collector"
    recent_action: "Recorded in ADR-001 what the finished design replaced"
    next_safe_action: "Operator tries Ctrl+T in the own terminals"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/follow.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/live.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-live-view-screen"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Do the operator terminals pass Ctrl+T through"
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
| **Spec Folder** | 005-live-view-screen |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You press `Ctrl+T` and read every step of the shown bot, while it works or afterwards. Before this the page drew one row for the whole run. `Esc` brings the page back with your draft, your place and your zone as they were.

### Phase 5: live-view-screen

The view opens from the bots list, the page, the message box, the command menu and the detail of an older run. It shows thinking, commands with their output, file changes, plans and what the bot says. A step is folded to its news and `Enter` opens it whole.

The view follows the newest step. `Up` holds it in place, the status line counts the new steps and `End` goes back to the newest. From 100 columns the bots list stays beside it. What a runtime does not share, what was cut and what could not be read is said in one plain sentence.

One child process reads the steps. It is gone within one second once nobody needs it. The app keeps the last 2,000 steps.

Phase 008 redrew parts of this view while this summary was written. The text above describes the view with those changes.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/runtime/bots-tui/` unless they start with a dot.

| File | Action | Purpose |
|------|--------|---------|
| `src/cli/follow.rs`, `src/cli/argv.rs` | Created and modified | Read the steps from a child that stays open |
| `src/model.rs`, `src/text/mod.rs` | Modified | The record type and the cleaner for tool text |
| `src/data.rs`, `src/app.rs` | Modified | One worker with one follow child at a time |
| `src/state/live.rs`, `src/state/` | Created and modified | The step store, the messages, the key context and the menu entry |
| `src/update/live.rs`, `src/update/` | Created and modified | Open, close, pick, fold, hold and the start and stop of the reader |
| `src/keys/live.rs`, `src/keys/` | Created and modified | The keys of the view and the keys that open it |
| `src/layout/live.rs`, `src/components/step_row.rs`, `src/components/footer_keys.rs`, `src/screens/live_run.rs` | Created and modified | The rows, one step, the key line and the screen |
| `tests/live.rs`, `tests/common/live.rs`, `tests/fixtures/payloads/steps.jsonl`, `tests/fixtures/bots` | Created and modified | The flow tests, their states, the sample run and the fake CLI |
| `tests/golden.rs`, `tests/golden/`, `tests/gallery/states.rs`, `tests/pty_smoke.rs` | Modified | The recorded frames, the states of one step and the real key |
| `design/DESIGN.md` | Modified | What each width shows |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modified | The keys of the view |
| `README.md`, `src/*/README.md`, `tests/README.md`, `tests/fixtures/payloads/README.md` | Modified | The view, its keys, what can still show and the new files |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The reader, the store and the drawing were built in copies of the crate and merged into the shared worktree. After the merge the library, `chat`, `golden`, `live` and `panes` ran there at 00:29 on 2026-12-23. The speed check ran in a release build at 00:31. Phase 008 then changed the drawing and ran `--test live` again at 01:14. Nothing is committed since the checkpoint 8c73ac10747 and the whole crate has not run in this state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A long-lived child on its own thread | The app reads no state file, so the CLI has to hand it the steps. A thread keeps the screen free while the child waits |
| Merge records into steps in a store of 2,000 | A call and its result are one step for a person. The limit keeps a long run from filling the memory |
| Plain text for tool output | A tool can print escape codes. Only the cleaned characters reach the screen |
| A held view keeps its rows | A row that moves while someone reads it is lost |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `--test live`, 2026-12-23 01:14 | 36 passed, 0 failed, 1 ignored. The ignored one is the speed check |
| Library, `chat`, `golden`, `live` and `panes`, 00:29 | 1,137 passed, 0 failed, 2 ignored, before the design work reached the app |
| Speed check in a release build, 00:31 | Median 0.49 ms, slowest 4.4 ms of 200 rounds, limit 100 ms |
| `--test pty_smoke ctrl_t`, 00:30 | 1 passed |
| Format and lints, 00:28 | Clean, before the design work reached the app |
| `--test architecture`, 01:48 | 5 passed, 1 failed on two files of phase 008 |
| Whole crate, `golden` and `gallery` in this state | Last gate of 2026-12-23: 1,613 passed, 0 failed, 2 ignored |
| Speed check in a release build of commit d7ff66e5d88 | Median 0.58 ms, slowest 1.03 ms of 200 rounds, limit 100 ms |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Five behaviors differ from the first specification.** Phase 008 changed `Ctrl+C`, `Ctrl+T` on a question, the fold of a failed command, the drawing of thoughts and speech and the words of a failed read. ADR-001 in `decision-record.md` replaces AC-001, AC-006, AC-007 and AC-009 with AC-016 to AC-019. The operator has not reviewed that decision.
2. **The view was not looked at in a real terminal for this phase.** T039 is open. Only the tests drew it.
3. **It is not known whether the operator's terminals pass `Ctrl+T` through.** The command menu opens the view too.
4. **Older steps are dropped above 2,000.** The view says how many are not shown.
<!-- /ANCHOR:limitations -->

---


