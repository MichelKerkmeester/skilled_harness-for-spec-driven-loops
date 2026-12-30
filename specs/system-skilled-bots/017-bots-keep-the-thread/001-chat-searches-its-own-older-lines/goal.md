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

- [ ] `npx vitest run tests/conversation.vitest.ts tests/cli-chat.vitest.ts` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and on Linux.
- [ ] With the same word in two chats of one bot, `bots chat <id> --search <word> --conversation <first chat>` prints one line, names the first chat and exits 0.
- [ ] In a chat of 45 messages that search finds a word of message 2, and the cut note of the chat holds `--conversation` with the id of that chat.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/017-bots-keep-the-thread/001-chat-searches-its-own-older-lines --strict` prints `RESULT: PASSED`.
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
| Build | Pending | Starts first of the three phases |

### Deviations and findings

| Item | Note |
|------|------|
| Sandbox | UNKNOWN which of the five AI tools can start `bots` inside a bot run. The first task measures it |
<!-- /ANCHOR:log -->
