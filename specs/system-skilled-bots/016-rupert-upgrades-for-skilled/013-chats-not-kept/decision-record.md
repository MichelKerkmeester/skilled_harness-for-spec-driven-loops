---
title: "Decision Record: Phase 13: chats-not-kept"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "013-chats-not-kept operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept"
    last_updated_at: "2026-12-30T07:49:17.158Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 13: chats-not-kept

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | A chat that is not kept remembers its lines while it is open and loses them after one quiet hour or on closing. | Not stated. | None | REQ-016 |
| Q002 | The session files of Pi and Claude Code are deleted after the job of a not kept chat ends, the other three tools keep theirs. | Not stated. | None | REQ-021 |
| Q003 | The twelve Rupert features are not built yet. A build waits for a new yes of the operator. | Not stated. | None | `tasks.md` |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:a288a497-9b2c-46c9-8168-0dac78a2dc80:toolu_01W57urP5xVEzB1oAUDDpm8Q:0 -->

Question:
```text
A chat that is not kept stores no text. Should the bot still remember earlier lines while that chat is open?
```

Options:
```text
Remember while open (Recommended)
Each message stands alone
```

Answer:
```text
Remember while open (Recommended)
```

### Q002
<!-- source: claude:a288a497-9b2c-46c9-8168-0dac78a2dc80:toolu_01W57urP5xVEzB1oAUDDpm8Q:1 -->

Question:
```text
The AI tools keep their own session file of a chat. Should Skilled delete that file after each reply in a chat that is not kept?
```

Options:
```text
Delete for Pi and Claude Code (Recommended)
Leave all session files
```

Answer:
```text
Delete for Pi and Claude Code (Recommended)
```

### Q003
<!-- source: claude:a288a497-9b2c-46c9-8168-0dac78a2dc80:toolu_01W57urP5xVEzB1oAUDDpm8Q:2 -->

Question:
```text
May I build the twelve Rupert features (quiet hours, watches, old secrets, forgotten promises, meeting tickets, checkable findings, ClickUp catch-up, self-undoing update, important work first, chats not kept, bots ask each other, demo)?
```

Options:
```text
All, after the app screens (Recommended)
All, start now beside the app
Only the first three
Not yet
```

Answer:
```text
Not yet
```

<!-- /ANCHOR:operator-answers-verbatim -->
