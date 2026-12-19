---
title: "Decision Record: Deep-loop setup always asks for a max iteration limit"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-always-ask-max-iterations operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/008-always-ask-max-iterations"
    last_updated_at: "2026-12-19T04:14:37.814Z"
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
# Decision Record: Deep-loop setup always asks for a max iteration limit

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Run /speckit:complete for this packet in autonomous mode. | Not stated. | None | 35d7ef7f7e8 |
| Q002 | Treat the change as add_feature in one packet, not phased. | Not stated. | None | spec.md |
| Q003 | Keep seed sizing under expansive depth, but only as an explicit answer or --max-iterations=seed. | Not stated. | None | REQ-004 |
| Q004 | Set no session goal for this workflow. | Not stated. | None | plan.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:07e8d1f4-ab68-4ce1-9b6f-1f0f0b578c9d:toolu_01BYULNgHA183bZkKRBHSdC6:0 -->

Question:
```text
Execution mode for /speckit:complete on specs/system-deep-loop/loop-architecture/008-always-ask-max-iterations (deep-loop setup always asks for a max iteration limit)?
```

Options:
```text
Autonomous (Recommended)
Interactive
```

Answer:
```text
Autonomous (Recommended)
```

### Q002
<!-- source: claude:07e8d1f4-ab68-4ce1-9b6f-1f0f0b578c9d:toolu_01BYULNgHA183bZkKRBHSdC6:1 -->

Question:
```text
Research intent and phase split for packet 008?
```

Options:
```text
add_feature, one packet (Recommended)
add_feature, phased
```

Answer:
```text
add_feature, one packet (Recommended)
```

### Q003
<!-- source: claude:07e8d1f4-ab68-4ce1-9b6f-1f0f0b578c9d:toolu_01BYULNgHA183bZkKRBHSdC6:2 -->

Question:
```text
Under --depth-mode=expansive, research and review currently size their own budget from the seed (10 to 24, or 7 to 24) when no --max-iterations is given. Once setup always asks, what happens to that?
```

Options:
```text
Keep as an explicit answer (Recommended)
Remove it
```

Answer:
```text
Keep as an explicit answer (Recommended)
```

### Q004
<!-- source: claude:07e8d1f4-ab68-4ce1-9b6f-1f0f0b578c9d:toolu_01BYULNgHA183bZkKRBHSdC6:3 -->

Question:
```text
Session goal for this workflow?
```

Options:
```text
Skip (Recommended)
Set a goal
```

Answer:
```text
Skip (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
