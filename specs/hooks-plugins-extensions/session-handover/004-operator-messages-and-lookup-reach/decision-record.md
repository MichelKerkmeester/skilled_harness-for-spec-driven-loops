---
title: "Decision Record: Carry operator messages across hops and make the history lookup reach"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-operator-messages-and-lookup-reach operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/004-operator-messages-and-lookup-reach"
    last_updated_at: "2026-12-30T10:30:11.543Z"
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
# Decision Record: Carry operator messages across hops and make the history lookup reach

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Do not start building yet. Later the operator started the build with "STARTCONTINUE ALL WORK USING MISTRAL 5 FLASH 'HIGH' CLI VIBE" on 2026-12-30 | The operator gave no reason | None | Not linked to a requirement yet. |
| Q002 | The history lookup works for 24 hours after a claim | Saved session state is cleaned at that age | None | 001-lookup-reach REQ-002 |
| Q003 | A handover carries up to 4,000 characters of later messages | The largest measured session held 2,780 | None | 002-operator-messages REQ-004 |
| Q004 | All three phases stay in the plan | The operator gave no reason | None | All three phases |
| Q005 | Commit the plan and build later | The operator gave no reason | None | Not linked to a requirement yet. |
| Q006 | Redact one-time login codes, also a message that is only the code | The operator gave no reason | None | 002-operator-messages REQ-006 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:41d630c4-b14c-4fd7-80b8-64fbe36c3b22:toolu_01QJSHzn5E3dt1Uib9LTMzbR:1 -->

Question:
```text
Should I start building the planned session handover changes (lookup reach, carrying your later messages, one recovery instruction after a compaction)?
```

Options:
```text
Build all three (Recommended)
Lookup reach only
Not yet
```

Answer:
```text
Not yet
```

### Q002
<!-- source: claude:41d630c4-b14c-4fd7-80b8-64fbe36c3b22:toolu_01GYgdqSxqjHVs1nrb76bJb5:0 -->

Question:
```text
How long should the history lookup keep working after a session claims a handoff note? Today it stops after 30 minutes.
```

Options:
```text
24 hours (Recommended)
8 hours
Longer than 24 hours
```

Answer:
```text
24 hours (Recommended)
```

### Q003
<!-- source: claude:41d630c4-b14c-4fd7-80b8-64fbe36c3b22:toolu_01GYgdqSxqjHVs1nrb76bJb5:1 -->

Question:
```text
How much of your later messages should each handover carry? The largest session measured held 2,780 characters.
```

Options:
```text
4,000 characters (Recommended)
8,000 characters
2,000 characters
```

Answer:
```text
4,000 characters (Recommended)
```

### Q004
<!-- source: claude:41d630c4-b14c-4fd7-80b8-64fbe36c3b22:toolu_01GYgdqSxqjHVs1nrb76bJb5:2 -->

Question:
```text
Which phases should stay in the plan? Phase 3, one recovery instruction after a compaction, is tidiness: no harm was measured.
```

Options:
```text
Keep all three (Recommended)
Drop phase 3
```

Answer:
```text
Keep all three (Recommended)
```

### Q005
<!-- source: claude:41d630c4-b14c-4fd7-80b8-64fbe36c3b22:toolu_01GYgdqSxqjHVs1nrb76bJb5:3 -->

Question:
```text
What should happen with the session handover plan now?
```

Options:
```text
Commit the plan, build later (Recommended)
Build phase 1 now
Leave it uncommitted
```

Answer:
```text
Commit the plan, build later (Recommended)
```

### Q006
<!-- source: claude:02ff41a9-209d-4cba-81cd-a34c1191f567:toolu_0181nXVBNN6zvfpfuBCAGApB:0 -->

Question:
```text
Handovers now store your later messages in a local note that git ignores. Passwords and keys with a known shape are redacted, but a one-time login code typed as plain text (such as 482913) is stored as typed. Should those codes be redacted too?
```

Options:
```text
Leave as is (Recommended)
Redact near code words
Redact bare codes too
```

Answer:
```text
Redact bare codes too
```
<!-- /ANCHOR:operator-answers-verbatim -->
