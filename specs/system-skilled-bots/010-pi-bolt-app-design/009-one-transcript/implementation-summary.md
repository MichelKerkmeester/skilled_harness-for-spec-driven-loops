---
title: "Implementation Summary"
description: "The work of a run stays in the conversation after the run, in order and once each."
trigger_phrases:
  - "one transcript implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/009-one-transcript"
    last_updated_at: "2026-12-24T18:22:25Z"
    last_updated_by: "generate-context"
    recent_action: "Closed phase 009 with both suites green"
    next_safe_action: "Go on with phase 010"
    packet_purpose: "Purpose: The operator reads afterwards what the bot thought, ran and changed, in the order it happened."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/slash_list.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat/ended.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-one-transcript"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "c630c716-12aa-4971-8cc9-9084c78c6977"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build"
      savedAt: "2026-12-24T18:22:25Z"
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
| **Spec Folder** | 009-one-transcript |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run that ended keeps its work on the page. Thoughts, sentences, commands, edits and the answer stand in the order they happened, once each.

### Reading the past

The app reads the steps of the runs near the window only. A conversation with 200 runs opens without reading all of them. A run whose folder is gone says in one line that its work was not kept.

### Whole thoughts and a page that holds still

A long thought can be read to its last sentence. A reader who scrolled up keeps the top row when steps arrive, also while another view covers the page.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/state/kept.rs`, `src/update/kept.rs`, `src/layout/chat/kept.rs` | Modified, created | The steps of finished runs, which are read and how they are drawn |
| `src/state/timeline.rs`, `src/state/live.rs`, `src/state/messages.rs` | Modified | One order for messages and steps |
| `src/update/reads.rs` | Modified | The page keeps its place under a read |
| `src/components/turn.rs`, `src/screens/bot_page.rs`, `src/layout/chat.rs` | Modified | Messages without clock and name columns |
| `tests/chat/ended.rs`, `tests/chat/transcript.rs` | Created, modified | The acceptance tests |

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
| Steps come from the file a run already writes | No second store and no change to the command line tool |
| Only runs near the window are read | A long conversation opens as fast as a short one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime suite, `npx vitest run` | 6,115 passed against 6,114, 0 failed, 11 skipped in both |
| App suite, `cargo test --locked` | 1,920 passed against 1,786, 0 failed, 2 ignored |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| The running app at 120 by 40 and 80 by 24 | at 120 by 40 and at 80 by 24 a finished run shows its thoughts, sentences, calls, edit and answer in the order they happened, once each. At 80 by 24 the older rows stand above the window, with a line that counts them |
| Acceptance criteria | 7 of 7 `Met`. None is waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One kind of secret can stay in the steps file.** This needs a stored secret that equals one of the words the program writes itself, such as `codex exec --json`, and a run that was killed.
2. **A read that broke is tried again only after another bot was opened.**
<!-- /ANCHOR:limitations -->
