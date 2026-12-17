---
title: "Decision Record: Phase 1: carry-operator-instruction"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "001-carry-operator-instruction operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction"
    last_updated_at: "2026-12-17T12:50:08.176Z"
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
# Decision Record: Phase 1: carry-operator-instruction

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The hop-0 operator instruction is the session's first user turn, read through the shared session readers, failing open. | Not stated. | None | 001-carry-operator-instruction/spec.md REQ-001 |
| Q002 | Document the operator_instruction field and the claim history block in handoff.md and handoff-protocol.md. | Not stated. | None | c07c334b4b4 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:804dc005-f014-40d1-9c3f-76948b4f591e:toolu_01GGdRRdkbRzgiBgEnYoddWn:1 -->

Question:
```text
001's plan says to capture the operator's hop-0 instruction at the first prepare, but it never says where that text comes from. prepare only gets the handoff note and the session id. Where should it come from?
```

Options:
```text
First user turn via history adapters (Recommended)
Wrapper captures launch prompt
Note field the session writes
```

Answer:
```text
First user turn via history adapters (Recommended)
```

### Q002
<!-- source: claude:804dc005-f014-40d1-9c3f-76948b4f591e:toolu_01496QYxoAEkEABaeXfVrF5g:1 -->

Question:
```text
The handover docs (handoff.md, handoff-protocol.md) don't mention the new prepare-owned operator_instruction note field or the history block a claim now prints. Close that gap?
```

Options:
```text
Yes, add a docs commit (Recommended)
No, leave docs
```

Answer:
```text
Yes, add a docs commit (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
