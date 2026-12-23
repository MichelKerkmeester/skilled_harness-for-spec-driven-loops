---
title: "Implementation Summary"
description: "A run reads in the bots app the way it reads in Pi: whole thoughts, one box per tool call and the end of its output."
trigger_phrases:
  - "pi look implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/003-pi-look"
    last_updated_at: "2026-12-23T15:36:01Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase, 1,658 tests passed"
    next_safe_action: "Build the rest of 004-live-thoughts-and-text"
    packet_purpose: "Purpose: A run reads in the bots app the way it reads in Pi: whole thoughts, one coloured box per tool call and the end of its output."
    blockers: []
    key_files:
      - "review.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:1576d133eebe47c5ec1975f6e5740f8aeace7d5ec55f08ab9c03a63c067792da"
      session_id: "scaffold-003-pi-look"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "5365c090-1541-48e8-9f47-cfb9df87bc1f"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/809-pi-bolt-app-design"
      savedAt: "2026-12-23T15:36:01Z"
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
| **Spec Folder** | 003-pi-look |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now read a run in the bots app the way Pi shows its own. A thought stands whole in the chat, every tool call is a coloured box, and a finished command keeps the end of its output on the screen.

### Thoughts

A thought stands in grey italics with all its paragraphs. When it does not fit, its end stays and a count says how many lines went before. A click folds it to `Thinking...` and a second click opens it.

### Boxes

The ground of a box says whether the tool runs, worked or failed. A box shows the last five output rows, a count of the earlier ones and the time it took. Long lines wrap. Steps without room are counted in one row, and a click on that row opens the steps.

### Edits

An edit marks the words that changed inside a changed line. The rule is translated from Pi.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/layout/chat/block.rs` | Created | Which steps of a run stand in the chat and how many rows each gets |
| `bots-tui/src/text/changed_words.rs` | Created | The words that differ between two lines |
| `bots-tui/src/components/step_row.rs` | Modified | The box, its ground and its marks |
| `bots-tui/src/layout/live.rs`, `screens/live_run.rs` | Modified | The rows of a step and the steps view |
| `bots-tui/src/layout/chat.rs`, `screens/bot_page.rs`, `state/`, `update/` | Modified | Fold a thought by a click |
| `bots-tui/src/style/`, `components/markdown.rs`, `components/timeline_event.rs` | Modified | The inks of thoughts, boxes and marked words |
| `bots-tui/tests/` | Modified | Tests for the thoughts, the boxes, the sizes and the notices |
| `THIRD-PARTY-NOTICES.md` | Modified | The licences of Pi and Pi-Bolt |
| `USER-GUIDE.md`, `DESIGN.md` and the README files | Modified | The new look |

The paths that start with `bots-tui` stand in `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The code went through three code reviews and three picture reviews, and `review.md` holds every finding with its answer. The code reviews ended with no open finding. The Opus high reviewer of the pictures found 5, then 1, then 0 P1 findings.

For each fix of the third code review the fix was taken out once, and the named test then failed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A window under 24 rows keeps the short form | A box needs rows that a short window does not have |
| The clock time, the verb and the fact at the right edge stay | Pi lacks them, and the app used them before |
| The newest finished box goes before an older thought | The reason of a failure must stand on the screen |
| The third code review ran through Vibe with two `mistral-5-flash` workers | The operator chose it. The workflow names a native agent |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `cargo test --locked` on the unchanged code | 1,613 passed, 0 failed, 2 ignored |
| `cargo test --locked` on the final code | 1,658 passed, 0 failed, 2 ignored |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check` | Both exit 0 |
| Cost of one frame | An edit of eight long pairs takes 0.36 ms where it took 239, and a run of 1,900 commands 0.37 ms where it took 34 |
| Pictures of the running app | 25 PNG files in `pictures/`, no open P0 or P1 |
| Acceptance criteria | 10 of 10 `Met`, none waived, see `acceptance-criteria.md` |
| Checklist in `tasks.md` | 8 of 8 P0 and 3 of 3 P1 |
| Browser testing | Not applicable, this is a terminal app |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

The first four are the open P2 findings 17 to 20 of the last picture review.

1. **An edit can show only its head at 80 by 24.** This happens when a running step follows the edit and an older thought keeps its rows.
2. **A reply can be cut to one line while blank rows inside the boxes stay.** Seen at 160 columns.
3. **One coloured row without words can stand at the top of the steps view.** It is the last blank row of a box that scrolled off.
4. **The kept end of a long thought can start in the middle of a sentence.** The count covers wrapped rows, not lines of the text.
5. **The operator has not seen the pictures yet.** They stand in `pictures/`.

No skill beyond `system-skilled-bots` changed. The next step is phase 4, `../004-live-thoughts-and-text/`.
<!-- /ANCHOR:limitations -->
