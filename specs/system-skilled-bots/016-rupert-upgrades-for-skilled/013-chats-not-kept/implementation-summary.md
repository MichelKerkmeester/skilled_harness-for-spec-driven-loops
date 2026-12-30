---
title: "Implementation Summary"
description: "Not built yet. The build of the chats-not-kept phase waits for the yes of the operator."
trigger_phrases:
  - "chats not kept implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept"
    last_updated_at: "2026-12-30T07:49:17Z"
    last_updated_by: "generate-context"
    recent_action: "Amended the spec with the two operator answers"
    next_safe_action: "Review the spec again when the operator says build"
    packet_purpose: "Purpose: Let the operator turn on a per-chat switch under which the bot remembers the lines of that chat while it is open."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-chats-not-kept"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "a288a497-9b2c-46c9-8168-0dac78a2dc80"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-30T07:49:17Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 0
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
| **Spec Folder** | 013-chats-not-kept |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. The operator answered both questions on 2026-12-30 and has not said yes to the build. The build waits for that yes. The status stays Draft and every task is open.

### Phase 13: chats-not-kept

The spec defines a `chats.notKept` feature flag in `bots/config.json` and one switch for each conversation id, so each thread is its own chat. The bot remembers the lines of a switched-on chat while it is open. They are gone after one quiet hour or on closing. The session of a Pi or Claude Code run is deleted and Codex, OpenCode and Mistral Vibe keep theirs. Turning the flag on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` through `configDigest` (`backend/lib/approval.ts:49` and `137`). Turning the flag off never begins to store a not kept chat and only hides the choice for other chats.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md` | Created, then amended | The five documents of this phase, with the two answers of the operator |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. No code is written and no test has run. The strict validation of these documents is the only command that ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The switch lives in one file for each conversation id | Each thread is its own chat. The file holds no chat text and a switch for one chat cannot touch another chat |
| Existing removal functions are reused | `removeConversation` and `clearKeptBlocks` already clear the transcript and the finished request prompts |
| The run record stays as the text-free record | It already holds the bot, the time and the cost and no chat text |
| The approval record keeps the question, options, answer and approved action | The record stays useful without chat text. The prompt copies go when the question closes and the screen says an open question keeps them until then |
| The flag stands in `bots/config.json` | Turning it on asks for a new approval of the bots of that repository because the approval covers that file through `configDigest` |
| The app and command line always show the state. A messenger shows the line once when the switch is set and as the answer to a bare `/not-kept` | The state shows without adding the line to every message |
| Turning the flag off only hides the choice for other chats | It must never begin to store a not kept chat. A not kept chat stays so until a person switches it back |
| The lines of an open chat stand in one owner-only file that builds the next prompt | The operator chose memory while open. One file is one place to expire, close and leave out of a backup |
| The quiet hour is checked at read and by a sweep, with no periodic job | An expired line is never used. The disk limit is stated |
| Pi and Claude Code sessions are deleted by exact id, the other three tools keep theirs | The operator chose this. An exact id cannot reach another session |
| The backup leaves out the open folder | The backup has an exclusion function, so this needs no new mechanism |
| `chat --close` is added for the app quit | `--reset` would remove the history of a chat that was switched back to kept in the meantime |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Build | Not started |
| Tests | Not run |
| Strict spec validation | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept --strict` printed `RESULT: PASSED` on 2026-12-30 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nothing is implemented** The build waits for the yes of the operator.
2. **The hour needs something of Skilled to run** An expired file stays on the disk until the next bots command or app start. It is not used.
3. **Some text outlives closing** A waiting or running message, an open approval question and an unsettled queue entry keep their text until they end.
4. **Tool sessions** Codex, OpenCode and Mistral Vibe keep theirs. So do the sessions of earlier kept runs of a chat.
5. **Copies outside this host stay** The AI provider and the messenger keep their own copies. Older backups and disk copies made by other means are not changed.
<!-- /ANCHOR:limitations -->

---
