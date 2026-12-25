---
title: "Implementation Summary"
description: "The bots list opens over the lower part of the page, and the conversation stays in view above it."
trigger_phrases:
  - "bots list over lower part implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 014, the list stands over the lower part of the page"
    next_safe_action: "Build the six findings of phase 015"
    packet_purpose: "Purpose: The operator keeps the conversation in view while picking another bot."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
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
| **Spec Folder** | 014-bots-list-over-lower-part |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can pick another bot while you still see the conversation. The list opens between two rules directly above the footer and is as tall as its content. While you walk it with the arrows, the page above shows the picked bot. Where the page would keep fewer than three rows, the list takes the whole terminal. `src/screens/bot_panel.rs` holds the place of the list.

Every test frame now names the Option key the same way on macOS and Linux. The running app still names the key of its own system.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The main session wrote it without a worker, since the weekly limit of Vibe had run out. Pictures of the running app came from the stand-in with invented bots.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The draw and the click read one function | A click can then never land on another row than the one drawn |
| The page keeps three rows or none | One or two rows of talk say nothing and would cost the list its last bots |
| A wheel step does nothing while the list is open | The page would move behind the list without a sign |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| App suite | 1,958 passed against 1,956, 0 failed, 2 ignored |
| Runtime suite, `npx vitest run` | 6,119 passed in both, 0 failed, 11 skipped |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| The running app at three sizes | 12 pictures. The page stands above the list at 120 by 40 and 80 by 24, and at 80 by 16 the list takes the terminal |
| Acceptance criteria | 5 of 5 `Met`. None is waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The Linux job was not green yet at the last commit.** Run 51745962300 passed the chat frames and stopped at a test that starts the whole app and expected `Option+N`. That test and one more now hold with both key names, shown on macOS with the name switched.
2. **No fresh reviewer judged the pictures.** The main session compared them with the mock.
<!-- /ANCHOR:limitations -->
