---
title: "Decision Record: Plan for a message to a running bot"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "006-plan-message-to-running-bot operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/006-plan-message-to-running-bot"
    last_updated_at: "2026-12-26T17:03:57.483Z"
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
# Decision Record: Plan for a message to a running bot

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | All seven recommendations for messages to a running bot are accepted. | Not stated. | None | plan-steering.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:6851126e-1914-4df4-be2e-b98ea7e49afd:toolu_01EZAJWMGN7ibEArE1z6KX6t:1 -->

Question:
```text
You can send a message to a bot while it runs: do you accept all 7 recommendations of that plan? In short: Pi first, the message arrives before the bot's next model call with a flag to let it wait, read-only runs only at first, a `bots steer` command before the app gets it, a message that comes too late becomes the next run, at most 20 waiting messages, and runs with extensions stay out for now.
```

Options:
```text
Accept all 7 (Recommended)
Accept, but wait by default
Decide later
```

Answer:
```text
Accept all 7 (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
