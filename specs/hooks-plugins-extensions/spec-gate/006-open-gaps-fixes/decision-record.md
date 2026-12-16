---
title: "Decision Record: Fix the open spec-gate gaps from the 005 research ranking"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "006-open-gaps-fixes operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes"
    last_updated_at: "2026-12-13T17:47:06.827Z"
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
# Decision Record: Fix the open spec-gate gaps from the 005 research ranking

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Recorded automatically: Fix it (Recommended) | Not stated. | None | Not linked to a requirement yet. |
| Q002 | Recorded automatically: Commit and push (Recommended) | Not stated. | None | Not linked to a requirement yet. |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:3e6b4884-da97-4d24-af46-8acd471d6022:toolu_01UuvjXjuRVvfKwAvQeqe3g9:0 -->

Question:
```text
The spec-gate hook README (linked from the root README) has two stale lines left by the open-gap fixes: the first-turn bind now needs a placement cue, and detection now also runs once per open gate after a deferral. It also omits that backslash spec paths bind. Should I correct it?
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

### Q002
<!-- source: claude:3e6b4884-da97-4d24-af46-8acd471d6022:toolu_01UuvjXjuRVvfKwAvQeqe3g9:1 -->

Question:
```text
The two changelog updates (v4.2.2.0 release notes and system-spec-kit v2.18.0.1) are uncommitted on main. What should happen with them?
```

Options:
```text
Commit and push (Recommended)
Commit only
Leave uncommitted
```

Answer:
```text
Commit and push (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
