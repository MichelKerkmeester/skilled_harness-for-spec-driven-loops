---
title: "Decision Record: Phase 24: faster-ci-after-push"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "024-faster-ci-after-push operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/runtime-and-release/006-test-cycle-speed/024-faster-ci-after-push"
    last_updated_at: "2026-12-24T19:22:38.803Z"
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
# Decision Record: Phase 24: faster-ci-after-push

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The slowest CLI test file is split in two and the three CLI shards are balanced by measured time. | Not stated. | None | REQ-006, REQ-007, T010, T011 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:331169bd-b824-4db8-97b1-3dfac3fbaa43:toolu_01MxaK8SH9jvgSX3KCRkFsV2:1 -->

Question:
```text
Shall I also split the slowest command-line test file, upgrade-legacy-core-b.vitest.ts, into two files and balance the three CI test parts by measured time? That one file took 187 to 324 seconds and set the time of its whole part in all five measured runs.
```

Options:
```text
Split and balance (Recommended)
Split the file only
Leave it as it is
```

Answer:
```text
Split and balance (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
