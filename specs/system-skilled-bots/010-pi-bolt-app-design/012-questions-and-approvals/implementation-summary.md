---
title: "Implementation Summary"
description: "A question or a permission stands where the input was, and still needs two steps to send."
trigger_phrases:
  - "questions and approvals implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/012-questions-and-approvals"
    last_updated_at: "2026-12-24T21:53:36Z"
    last_updated_by: "generate-context"
    recent_action: "Closed phase 012 with both suites green"
    next_safe_action: "Go on with phase 013"
    packet_purpose: "Purpose: The operator answers where they type, sees what a yes would do and never sends an answer they did not choose."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/question_screen.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-questions-and-approvals"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "9a3ae4f9-5724-4c84-9bae-dc6cf47c7fee"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build"
      savedAt: "2026-12-24T21:53:36Z"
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
| **Spec Folder** | 012-questions-and-approvals |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A question takes the place of the input, and the conversation stays in sight above it. A permission shows its command, the changed files and the end of its wait.

### Two steps

A number or a click chooses, and only Enter or a click on the send line sends. Nothing is chosen when a permission opens. A yes waits until the command and every file name were shown, and the screen says so.

### Fold and bring back

Ctrl+] puts the question away and brings it back with its words. While it is away, a line says that typing does not answer it.

### Small windows

A question without room for the screen takes the whole window, where Enter reads it to its end.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/layout/overlay/question_screen.rs`, `src/layout/overlay/card.rs` | Modified | The rows of the screen and its room |
| `src/state/card.rs` | Modified | What can be chosen and why a yes waits |
| `src/keys/`, `src/update/overlay.rs`, `src/screens/mod.rs` | Modified | Fold, bring back and draw |
| `tests/question_screen_frames.rs`, `tests/answer_flow/fold.rs`, `resize.rs`, `switch.rs` | Created | The acceptance tests |
| `THIRD-PARTY-NOTICES.md` | Modified | The notice of the question plugin |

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
| A question that does not fit takes the window | Nothing is cut that the operator has to read before a yes |
| Enter while a question is folded opens it again | The bot takes no message while its question is open |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime suite, `npx vitest run` | 6,115 passed against 6,114, 0 failed, 11 skipped in both |
| App suite, `cargo test --locked` | 1,920 passed against 1,786, 0 failed, 2 ignored |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| The running app at 120 by 40 and 80 by 24 | at 120 by 40 and at 80 by 24 a question and a permission stand where the input was, with the conversation above. Nothing is chosen when they open, a chosen answer stands on a send line, and a command with a hidden part says that a yes is not possible |
| Acceptance criteria | 11 of 11 `Met`. None is waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Several questions at once are not built.** The app shows one question at a time.
<!-- /ANCHOR:limitations -->
