---
title: "Decision Record: Phase 2: evidence-state-fingerprint"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "002-evidence-state-fingerprint operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint"
    last_updated_at: "2026-12-17T07:18:57.614Z"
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
# Decision Record: Phase 2: evidence-state-fingerprint

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Keep the rule's vitest in runtime/cli/tests/ only, with no mirror under runtime/tests/. | Not stated. | none | spec.md open questions, tasks.md |
| Q002 | Stop the build and replan so plan.md records how the row digest works before any code is written. | Not stated. | None | REQ-007 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:fa5768b6-dd6e-41e2-b8b7-4306534f8a40:toolu_01R1RvemuBV7VNKBmxyJ91LU:3 -->

Question:
```text
Phase 002's new rule gets one vitest file in runtime/cli/tests/. Should it also be mirrored in runtime/tests/, like continuity-freshness?
```

Options:
```text
One location (Recommended)
Mirror both
```

Answer:
```text
One location (Recommended)
```

### Q002
<!-- source: claude:18fa8fc9-782b-441a-9cb7-ff0d4cae392b:toolu_01UJLZkiNG6E66yX724Uifhi:0 -->

Question:
```text
Phase 002's plan says the new EVIDENCE_STATE_FINGERPRINT rule should also catch a row whose text changed while its commit did not, by reusing the docs-fingerprint digest. No requirement or acceptance row defines how. The only stored digest is implementation-summary.md's session_dedup.fingerprint, which CONTINUITY_FRESHNESS already compares (as content_stale). How should the build handle it?
```

Options: none

Answer:
```text
Back to /speckit:plan
```

<!-- /ANCHOR:operator-answers-verbatim -->
