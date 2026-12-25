---
title: "Implementation Summary"
description: "A line above the input names the current work, the input grows and slash commands stand under it."
trigger_phrases:
  - "working line input and slash implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/011-working-line-input-and-slash"
    last_updated_at: "2026-12-24T07:03:21Z"
    last_updated_by: "template-author"
    recent_action: "Closed phase 011 with both suites green"
    next_safe_action: "Go on with phase 012"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-working-line-input-and-slash"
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
| **Spec Folder** | 011-working-line-input-and-slash |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The row above the input says what the bot does now, such as the command it runs, with its clock. It stands during every run, also one this app did not start. A sent line stands on the page at once, before the bot's file holds it.

### The input

It grows to 12 rows in a window of 40 rows and to 7 rows in one of 24. A line sent while another send is out is called queued, and Alt+Up or a click takes it back into the draft.

### Slash commands

A typed `/` opens at most five commands under the input. The footer keeps its row. Fewer rows show in a short window.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/components/working_line.rs`, `src/screens/bot_page.rs`, `src/layout/chat.rs` | Modified | The working line and the rows around the input |
| `src/components/composer.rs`, `src/style/metrics.rs` | Modified | The growing input |
| `src/components/slash_list.rs`, `src/layout/slash_list.rs`, `src/layout/palette.rs` | Modified, created | The list under the input |
| `src/keys/`, `src/event.rs`, `src/update/` | Modified | Alt+Up, clicks and the hints |
| `tests/chat/working_line.rs`, `queued.rs`, `slash.rs`, `motion.rs` | Created | The acceptance tests |

The code paths stand in `.skilled/skills/system-skilled-bots/runtime/bots-tui/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`mistral-5-flash` workers wrote most of the code, the tests and the documents. The main session read every diff, repaired by hand what the suites found and ran both suites. Phases 009 to 012 were built through each other, so they stand in one commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A slash command that is not drawn cannot be run by Enter | A hidden row must not decide what happens |
| Only the star, the dot and the clock move | The page stays calm while a bot works |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime suite, `npx vitest run` | 6,115 passed against 6,114, 0 failed, 11 skipped in both |
| App suite, `cargo test --locked` | 1,920 passed against 1,786, 0 failed, 2 ignored |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| The running app at 120 by 40 and 80 by 24 | at 120 by 40 and at 80 by 24 the row above the input names the running command with its clock, a second line stands as queued with Alt+Up beside it, and `/` opens five commands under the input while the footer stays |
| Acceptance criteria | 7 of 7 `Met`. None is waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Some terminals send Alt+Up as Esc and the arrow.** There a queued line comes back only by a click.
2. **The mouse help still names Ctrl+Shift+C.** Not every terminal passes that key on.
<!-- /ANCHOR:limitations -->
