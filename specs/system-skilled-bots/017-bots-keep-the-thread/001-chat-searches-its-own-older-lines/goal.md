---
title: "Goal: A cut chat can search its own older lines"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "chat searches its own older lines goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread/001-chat-searches-its-own-older-lines"
    last_updated_at: "2026-12-30T07:40:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "c5c1c243-cff1-416b-b3ac-485dde27d3d6"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: A cut chat can search its own older lines

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A bot asked about something said earlier in the same long chat finds the line and never a line of another chat.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The cut note names only the search of its own chat. The search over all chats is never named to a bot. |
| D2 | A bot that cannot run the command in its sandbox keeps the sentence of today. |
| D3 | At most 40 messages stay in the prompt. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/conversation.vitest.ts tests/cli-chat.vitest.ts` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and on Linux.
- [x] With the same word in two chats of one bot, `bots chat <id> --search <word> --conversation <first chat>` prints one line, names the first chat and exits 0.
- [x] In a chat of 45 messages that search finds a word of message 2, and the cut note of the chat holds `--conversation` with the id of that chat.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/017-bots-keep-the-thread/001-chat-searches-its-own-older-lines --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Spec, plan and tasks | Done | Validated on 2026-12-30 |
| Build | On main as `52641200567` | GitHub run 52876130030 passed every backend suite on macOS and Linux |
| Two chats, one word | Met | The test in `cli-chat.vitest.ts` runs the command and gets one line of the named chat |
| 45 messages | Met | `queued-run.vitest.ts` finds the second message and reads the chat id in the note. The search line came with `be8287a8b33` and passed on the Linux server |
| Manual page | Done | BOT-360 ran on the server and every turn matched |

### Deviations and findings

| Item | Note |
|------|------|
| Sandbox | Read from the code: Pi and OpenCode can when they may write. Claude Code and Vibe cannot. Codex stays UNKNOWN. No real model ran |
<!-- /ANCHOR:log -->
