---
title: "Implementation Summary"
description: "The bots list names the current step of every working bot and the chat shows the last steps of the shown one."
trigger_phrases:
  - "chat and bots list steps implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/006-chat-and-bots-list-steps"
    last_updated_at: "2026-12-23T01:05:00Z"
    last_updated_by: "evidence-collector"
    recent_action: "Recorded in ADR-001 what the finished design replaced"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/run-control.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/status.ts"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-chat-and-bots-list-steps"
      parent_session_id: null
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
| **Spec Folder** | 006-chat-and-bots-list-steps |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You see what each bot does without opening it. The second line of a working bot names its step, as in `Run npm run build`, after the time it has worked. The chat shows the last steps of the shown bot in place of `run working`.

### Phase 6: chat-and-bots-list-steps

A bot with no output for more than 5 minutes says `No new step for 6m`. In the chat stand the last four steps, three below 60 columns. When the run ends, one line with its length and its step count stands above the reply. A chat you scrolled up stays where it is while steps arrive.

`Alt+J` and `Alt+K` go to the next and the previous bot inside the live view, and the view stays open.

The step travels in the read of the activity that already runs. A bot never gets the step of another bot, and no text output, message or notice carries one.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/runtime/` unless they start with a dot or `specs/`.

| File | Action | Purpose |
|------|--------|---------|
| `lib/run-control.ts`, `lib/activity.ts`, `lib/status.ts` | Modified | Read the current step and leave it out inside a bot run |
| `lib/README.md` | Modified | The row of `run-control.ts` |
| `tests/run-control.vitest.ts`, `tests/activity.vitest.ts`, `tests/timeline.vitest.ts` | Modified | Tests of the field |
| `bots-tui/src/model.rs`, `bots-tui/src/state/attention.rs` | Modified | The field in the app |
| `bots-tui/src/components/sidebar.rs` | Modified | The second line of a working bot |
| `bots-tui/src/components/timeline_event.rs`, `bots-tui/src/layout/chat.rs`, `bots-tui/src/screens/bot_page.rs` | Modified | The steps in the chat |
| `bots-tui/src/update/live.rs`, `bots-tui/src/keys/live.rs`, `bots-tui/src/components/footer_keys.rs` | Modified | One reader for the chat and the view, and the two keys |
| `bots-tui/tests/panes/timeline.rs`, `bots-tui/tests/panes/budget.rs`, `bots-tui/tests/live.rs`, `bots-tui/src/keys/tests.rs`, `bots-tui/tests/golden/` | Modified | Tests and recorded frames |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md` | Modified | The new field |
| `bots-tui/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modified | The step lines and the two keys |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The runtime field was built first with its tests, then the list, the chat and the keys. The runtime suite passed whole after its merge on 2026-12-22. The app part was merged into the live view and ran at 00:29 on 2026-12-23. Phase 008 then changed both places and ran the list tests at 01:14 and the chat tests at 01:51. Nothing is committed since the checkpoint 8c73ac10747.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Put the step into the read that already runs | A second read per bot would cost a process for every row of the list |
| Leave the step out inside a bot run | A bot must not read what another bot does |
| One reader for the chat and the live view | Opening the view on a working bot starts no second child |
| Fewer steps on a small page | The conversation keeps at least five rows at 59x20 |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `--test panes timeline`, 2026-12-23 01:51 | 31 passed, 0 failed |
| `--test panes budget`, 01:52 | 4 passed, 0 failed |
| Library tests with `sidebar`, `attention`, `bot_panel` and `group_heading`, 01:14 | 48 passed, 0 failed |
| Whole runtime suite, 01:41, during phase 008 | 4,006 passed, 27 failed, 10 skipped of 4,043. No red test is in `run-control`, `activity` or `timeline` |
| `npm run typecheck`, 01:41 | Exit 0 |
| Whole crate, format and lints in this state | Last gate of 2026-12-23: 1,613 passed, 0 failed, 2 ignored |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One behavior differs from the first specification.** Phase 008 took `Esc to stop` out of the working line, and `Ctrl+C` now asks to stop a run. ADR-001 in `decision-record.md` replaces AC-006 with AC-011. The operator has not reviewed that decision.
2. **The step count stands only on a run whose steps the app holds.** An older run shows its length alone.
3. **It is not known how the list feels with many working bots.** Only tests drew it.
<!-- /ANCHOR:limitations -->

---


