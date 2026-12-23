---
title: "Implementation Summary"
description: "Two clicks on real buttons answer a bot, and no single click ever sends."
trigger_phrases:
  - "buttons and mouse implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/002-buttons-and-mouse"
    last_updated_at: "2026-12-23T12:55:23Z"
    last_updated_by: "generate-context"
    recent_action: "Built and closed phase 2"
    next_safe_action: "Build 003-pi-look"
    packet_purpose: "Purpose: The operator answers a bot with two clicks on buttons that look and behave like buttons, and no single click ever sends."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:b2162ff7a6dd5d545ed496e9f146ca57ea92589d78c96294ded278468432f1b7"
      session_id: "scaffold-002-buttons-and-mouse"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "9d1e6933-7af5-453a-940e-55e56061c626"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/809-pi-bolt-app-design"
      savedAt: "2026-12-23T12:55:23Z"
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
| **Spec Folder** | 002-buttons-and-mouse |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now answer a bot with the mouse. Each answer on a card is a filled button that lights up under the pointer, and a click on `Send` sends the answer you chose. No single click sends anything.

### Buttons on the card

Each answer, `Send` and `Change` is a button with its own look for rest, pointer over it, pressed, chosen and locked. The looks differ in colour, in mono and in ASCII. A Yes on a command you did not read to its end stays locked, and the card says why.

### Press and release

A button acts when the mouse button comes up, and only when it went down on the same button. The footer hints and `Take back` follow the same rule. Three guards hold back a press that you may not have meant: one right after another press, one that brings the window to the front, and one on a button that just appeared or moved.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/screens/buttons.rs` | Created | The one list of buttons on the screen with their cells |
| `bots-tui/src/components/button_look.rs` | Created | The five looks of a button |
| `bots-tui/src/state/pointer.rs` | Created | The pointer, the armed button and the focus |
| `bots-tui/tests/answer_flow/click.rs` | Created | The tests of the two clicks |
| `bots-tui/src/app.rs`, `event.rs`, `update/`, `state/` | Modified | Arm on press, act on release, and the three guards |
| `bots-tui/src/layout/`, `components/`, `screens/`, `style/` | Modified | Draw the buttons and light them up |
| `bots-tui/src/components/footer_keys.rs` | Modified | Hints light up, and a click reads the cells that were drawn |
| `bots-tui/tests/` | Modified | Tests for the looks, the sizes, the lock and the footer |
| README, user guide, architecture, feature catalog, hand test, `DESIGN.md` and `drawings.md` | Modified | A click on `Send` sends |

The paths that start with `bots-tui` stand in `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The code was built in the worktree of this packet and reviewed once. The review approved it with no P0 and no P1 finding. Its three P2 findings were each checked:

1. A press could be read against a card that moved before any frame showed it. Fixed, with a test step that fails without the fix.
2. A click could run a footer hint other than the one drawn under it, when a long warning moved from the header to the footer. This fault was older than the phase. Fixed, with a test over every width from 24 to 120 columns that failed before the fix.
3. An answer can be clicked over the full width of its card. This is on purpose, so no click on its row lands past the guards.

The running app then got real mouse bytes in tmux at four sizes, and 22 pictures were taken from the final build.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Two clicks for everything | The operator chose it, word for word in `../decision-record.md` |
| One list of buttons for the press, the light and the guards | They cannot disagree about where a button is |
| No blank row between the answers | The fills and the numbers part them, and a blank row costs room in a short window |
| The review ran through Vibe with `mistral-5-flash`, read-only | A deviation from the workflow, which names a native agent. The operator wants no native agents unless asked for. The prompt was the same |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| App suite on the unchanged code | 1,613 passed, 0 failed, 2 ignored |
| App suite on the final code | 1,627 passed, 0 failed, 2 ignored |
| `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check` | Both exit 0 |
| Each guard taken out of a copy | 7 of 7 caught by a named test |
| Real mouse bytes at 120, 80 and 46 columns, and at 80x24 through the footer | No answer after one click, exactly one after the second. Log in `scratch/mouse-run.txt` |
| Acceptance criteria | 12 of 12 `Met`, none waived, see `acceptance-criteria.md` |
| Checklist in `tasks.md` | 8 of 8 P0 and 3 of 3 P1 |
| Browser testing | Not applicable, this is a terminal app |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The operator has not seen the pictures yet.** They stand in `pictures/`.
2. **The focus guard needs a report from the terminal.** In tmux that is `focus-events on`. Without it a click that brings the window to the front can choose an answer, and it still takes a second click to send.
3. **The review read the code before the two fixes.** Tests, the guard run and the running app cover the fixes. No second review ran, because the first one approved.

No skill beyond `system-skilled-bots` changed. The next step is phase 3, `../003-pi-look/`.
<!-- /ANCHOR:limitations -->
