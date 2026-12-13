---
title: "Decision Record: Bind on the same turn only to a spec folder the prompt names alone and that exists"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "003-quoted-path-self-binding operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding"
    last_updated_at: "2026-12-13T07:53:54.555Z"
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
# Decision Record: Bind on the same turn only to a spec folder the prompt names alone and that exists

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Bind on the same turn only when the prompt names one existing spec folder and no other spec path | A path quoted in a reviewer report bound a fresh session to a folder that does not exist | None | REQ-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_01A62bXRnE6YZ7PQskku3LE1:1 -->

Question:
```text
A session with no binding yet gets bound to the first spec path quoted anywhere in a gate-triggering prompt, including a folder that doesn't exist. I reproduced this on current main with the round 3 reviewer report. Fix the same-turn self-binding?
```

Options:
```text
Fix it (Recommended)
Leave it
```

Answer:
```text
Fix it (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
