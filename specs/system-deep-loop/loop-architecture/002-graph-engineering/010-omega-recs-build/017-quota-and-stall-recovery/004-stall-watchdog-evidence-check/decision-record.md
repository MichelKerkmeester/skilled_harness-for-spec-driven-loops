---
title: "Decision Record: Phase 4: stall-watchdog-evidence-check"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-stall-watchdog-evidence-check operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/004-stall-watchdog-evidence-check"
    last_updated_at: "2026-12-17T06:36:51.980Z"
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
# Decision Record: Phase 4: stall-watchdog-evidence-check

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | OpenCode Go accounts are switched by a manual login swap today, and phase 003 should replace it with a more efficient switch. | Not stated. | None | 003-quota-pool-registry-and-account-switch/spec.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:bea9f87c-16e4-46b2-bc4e-f1f0b0f3bd4f:toolu_01MGUQpbFnmps2mGedaR5UVj:1 -->

Question:
```text
How do you switch between your two OpenCode Go accounts today? Phase 003 needs this to name the credential each pool gets.
```

Options:
```text
Two OPENCODE_HOME dirs
Two API keys in env
Manual login swap
```

Answer:
```text
Manual login swap, but would orefer more efficient way
```

<!-- /ANCHOR:operator-answers-verbatim -->
