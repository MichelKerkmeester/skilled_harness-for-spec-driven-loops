---
title: "Implementation Summary"
description: "Not built yet. The spec of the chats-not-kept phase waits for its turn in the build order."
trigger_phrases:
  - "chats not kept implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept"
    last_updated_at: "2026-12-30T07:02:34Z"
    last_updated_by: "spec-writer"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-chats-not-kept"
      parent_session_id: null
    completion_pct: 0
    open_questions:
      - "Should a not kept chat remember its lines while it is open and lose them after one quiet hour or on closing, or should each message stand alone"
      - "Should the session file of the AI tool be deleted after the reply where the runtime knows its exact name for Pi and Claude Code"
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

Nothing is built yet. This phase wrote its spec and waits for its turn in the build order.

### Phase 13: chats-not-kept

The spec defines a `chats.notKept` feature flag in `bots/config.json` and one switch for each conversation id, so each thread is its own chat. The switch keeps no chat text on this host. As built here each message of a not kept chat stands alone and the bot does not see earlier messages. Turning the flag on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` through `configDigest` (`backend/lib/approval.ts:49` and `137`). Turning the flag off never begins to store a not kept chat and only hides the choice for other chats. The build starts only after the operator reviews the spec and answers the open questions.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md` | Created | The five documents of this phase |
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
| Each message of a not kept chat stands alone as built here | The bot sees no earlier messages of that chat. Open question 1 asks whether to remember lines while the chat is open |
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

1. **Nothing is implemented** The text of a not kept chat can still be removed only by a later build.
2. **Each message stands alone** As built here the bot does not see earlier messages of a not kept chat. Open question 1 asks whether to remember lines while the chat is open.
3. **Tool session files stay as built here** The exact file name is known for Pi and Claude Code (`backend/lib/dispatch.ts:373-374`). Open question 2 asks whether to delete those two files. The other three keep theirs and the screen says so.
4. **Copies outside this host stay** The AI provider and the messenger keep their own copies. Older encrypted backups keep the removed files.
<!-- /ANCHOR:limitations -->

---
