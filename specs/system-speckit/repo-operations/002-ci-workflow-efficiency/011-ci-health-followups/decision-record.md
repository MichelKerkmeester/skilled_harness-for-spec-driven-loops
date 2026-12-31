---
title: "Decision Record: Phase 11: ci-health-followups"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "011-ci-health-followups operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/repo-operations/002-ci-workflow-efficiency/011-ci-health-followups"
    last_updated_at: "2026-12-31T08:00:56.755Z"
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
# Decision Record: Phase 11: ci-health-followups

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The message contract, the naming guard and the dispatch guard may skip specs/ in their checkout. | The rules they check stay the same, and the repository asks for a separate yes per protected workflow. | None | dc3aa2dc2ea |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01B8sPpVd91SaS3HkknSKazY:0 -->

Question:
```text
May I change these three protected checks? Your repository rules ask for a separate yes per name. message-contract.yml holds the only check GitHub requires: commit messages, branch names and pull request texts follow the templates. naming-standard-guard.yml keeps wrong file names out. dispatch-enforcement-guard.yml proves that the rules for starting other AI tools really work. Only their download changes: they no longer fetch the files in specs/. I tested that each gives the same result, and that the first two still fail on a wrong commit message and a wrong file name.
```

Options:
```text
Yes, all three (Recommended)
No, leave them
```

Answer:
```text
Yes, all three (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
