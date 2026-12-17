---
title: "Decision Record: Phase 8: deep-loop-phased-folder"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-deep-loop-phased-folder operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder"
    last_updated_at: "2026-12-17T19:29:54.796Z"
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
# Decision Record: Phase 8: deep-loop-phased-folder

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Every deep-loop run lives in a child phase of a phase parent, completion scaffolds follow-up phases from the conclusion, and runs can nest in existing parents. | Not stated. | None | REQ-001, REQ-004, REQ-005, REQ-006, `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs` |
| Q002 | The Skilled and Barter v4.2.2.0 release tags stay on their published commits. | Not stated. | None | `implementation-summary.md` |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:680be1bb-9eb9-4964-b53e-3cd9fe9a8f4a:toolu_01HBTZabjTjhwdziEATo8bMb:1 -->

Question:
```text
What should 'multi-phased spec' mean when /deep:research, /deep:review or /deep:loop starts?
```

Options:
```text
Phase parent + run child (Recommended)
Phase parent required, run at parent
Refuse only, no auto-create
```

Answer:
```text
Phase parent run child also make sure it creates new phases once done for implementation or whateber conclusion comes out of it but do support nesting it in existing parents
```

### Q002
<!-- source: claude:680be1bb-9eb9-4964-b53e-3cd9fe9a8f4a:toolu_01HBTZabjTjhwdziEATo8bMb:2 -->

Question:
```text
Should the two v4.2.2.0 release tags (Skilled and Barter) move to the newer heads (fd046819e7e and 4380ee4c44b) that carry the drift-guard fixes?
```

Options:
```text
Leave tags as they are (Recommended)
Move both tags
```

Answer:
```text
Leave tags as they are (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
