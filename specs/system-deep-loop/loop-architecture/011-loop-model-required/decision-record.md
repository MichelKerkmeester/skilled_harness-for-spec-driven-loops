---
title: "Decision Record: Refuse an OpenCode or Pi deep-loop run that names no model"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "011-loop-model-required operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/011-loop-model-required"
    last_updated_at: "2026-12-23T18:05:50.716Z"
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
# Decision Record: Refuse an OpenCode or Pi deep-loop run that names no model

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | An OpenCode or Pi loop run that names no model is refused and asks for one. | Not stated. | None | REQ-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:ee2539c5-6b08-4724-a52e-80c9fb47eed1:toolu_01YWEw1HLSuGpZSDHP2otAbF:2 -->

Question:
```text
Today an OpenCode or Pi loop run that names no model silently uses opencode-go/deepseek-v4.1-flash. You said no OpenCode Go anymore. What should happen instead when no model is named?
```

Options:
```text
Refuse and ask for one (Recommended)
Use GPT-6 Luna
Remove OpenCode Go fully
```

Answer:
```text
Refuse and ask for one (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
