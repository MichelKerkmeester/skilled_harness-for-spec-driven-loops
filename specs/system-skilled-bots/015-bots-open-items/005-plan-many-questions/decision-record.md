---
title: "Decision Record: Plan for several questions at once"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "005-plan-many-questions operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/005-plan-many-questions"
    last_updated_at: "2026-12-26T17:03:53.305Z"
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
# Decision Record: Plan for several questions at once

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | A bot may ask up to 8 questions at once, shown one at a time behind clickable tabs with clickable numbered answers and a footer that names the keys. | The tabs of Claude Code show that the size is no problem. | None | plan-questions.md |
| Q002 | The other seven recommendations stand, with one description line per option added. | Not stated. | None | plan-questions.md |
| Q003 | Both plans are built after the current bots work has landed, without a push and without paid live runs. | Not stated. | None | plan-questions.md, ../006-plan-message-to-running-bot/plan-steering.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:6851126e-1914-4df4-be2e-b98ea7e49afd:toolu_01EZAJWMGN7ibEArE1z6KX6t:0 -->

Question:
```text
A bot can ask several questions at once: do you accept all 8 recommendations of that plan? In short: at most 4 questions per batch, approvals come in a later separate step, plain option labels only, chat shows the questions but you answer in the app, one `--answers` argument on the command line, every question must be answered for now, a standing permission never answers a batch, and a single question keeps today's screen.
```

Options:
```text
Accept all 8 (Recommended)
Accept, but allow 8 questions
Decide later
```

Answer:
```text
2. no problem fitting it in just do like claude code does, have tabs in the ask question tool box for each question, you still see 1 question at a time, see screenshot, ps all tabs and numbered answers etc need to be clickable like claude code, also add a footer similar to this  (Image attached)
```

### Q002
<!-- source: claude:6851126e-1914-4df4-be2e-b98ea7e49afd:toolu_018hrKaR2CE5u7EabExSgaDH:0 -->

Question:
```text
For the plan where a bot asks several questions at once, you chose up to 8 questions with clickable tabs and a footer. Do the other seven recommendations stand? They are: approvals in a later separate step, plain option labels without descriptions, chat shows the questions but you answer in the app, one `--answers` argument on the command line, every question must be answered, a standing permission never answers a batch, and a single question keeps today's screen.
```

Options:
```text
Yes, all seven stand (Recommended)
Yes, but add descriptions
Not all of them
```

Answer:
```text
Yes, but add descriptions
```

### Q003
<!-- source: claude:6851126e-1914-4df4-be2e-b98ea7e49afd:toolu_018hrKaR2CE5u7EabExSgaDH:1 -->

Question:
```text
May I build the two decided plans, several questions at once and messages to a running bot? Muse Ember workers build them after the current bots work has landed. Results land on local main. No push and no paid live runs are included.
```

Options:
```text
Build both (Recommended)
Only several questions
Not yet
```

Answer:
```text
Build both (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
