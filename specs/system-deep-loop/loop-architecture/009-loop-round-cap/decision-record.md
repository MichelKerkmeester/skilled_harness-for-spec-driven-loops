---
title: "Decision Record: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "009-loop-round-cap operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/009-loop-round-cap"
    last_updated_at: "2026-12-19T08:29:08.764Z"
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
# Decision Record: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Run /speckit:complete for the round-cap packet in autonomous mode. | Not stated. | None | spec.md |
| Q002 | Treat the round cap as a bug fix in one packet, not a phased one. | Not stated. | None | spec.md |
| Q003 | Author a packet goal.md for the round-cap packet and send its chat slice. | Not stated. | None | specs/system-deep-loop/loop-architecture/009-loop-round-cap/goal.md |
| Q004 | For list and graph loops a round is one attempt at a unit, so the loop stops capped once an unverified unit has used the round cap's attempts. | Not stated. | None | REQ-001, REQ-003 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:74a65501-73ac-48b1-8135-37e7a532f928oolu_01XqDAnx46K8wyWvJVKsbXC5:1 -->

Question:
```text
/speckit:complete for specs/system-deep-loop/loop-architecture/009-loop-round-cap (make loop.cjs read the round cap for list and graph loops): which execution mode?
```

Options:
```text
Autonomous (Recommended)
Interactive
Autopilot
```

Answer:
```text
Autonomous (Recommended)
```

### Q002
<!-- source: claude:74a65501-73ac-48b1-8135-37e7a532f928oolu_01XqDAnx46K8wyWvJVKsbXC5:2 -->

Question:
```text
Research intent and shape for the round-cap packet?
```

Options:
```text
fix_bug, one packet (Recommended)
fix_bug, phased
add_feature, one packet
```

Answer:
```text
fix_bug, one packet (Recommended)
```

### Q003
<!-- source: claude:74a65501-73ac-48b1-8135-37e7a532f928oolu_01XqDAnx46K8wyWvJVKsbXC5:3 -->

Question:
```text
Session goal for the round-cap packet?
```

Options:
```text
Set goal (Recommended)
Skip
```

Answer:
```text
Set goal (Recommended)
```

### Q004
<!-- source: claude:74a65501-73ac-48b1-8135-37e7a532f928oolu_01HimsAwnUhs8DssHCkAtKLh:0 -->

Question:
```text
List and graph loops are one-pass: every row is round 1, and repeat work only happens when a unit is retried (bounded per unit by the failure cap, default 3). What should the Loop row's round cap bind for list and graph loops?
```

Options:
```text
Attempts per unit (Recommended)
Total work rows
Refuse, don't enforce
```

Answer:
```text
Attempts per unit (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
