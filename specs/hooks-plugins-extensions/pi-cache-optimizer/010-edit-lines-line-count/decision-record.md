---
title: "Decision Record: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "010-edit-lines-line-count operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/pi-cache-optimizer/010-edit-lines-line-count"
    last_updated_at: "2026-12-23T08:49:04.176Z"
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
# Decision Record: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Fix both findings of the third review and send one more review. | Not stated. | None | REQ-002, plan.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:1f18e95b-d334-4c4a-8b1f-7ab70ce0fc6f:toolu_01GWzDaC7TKmceeeiEPWTt5A:0 -->

Question:
```text
The last allowed review of the edit_lines line-count fix (worktree 805) asked for changes, so the workflow stops here. I reproduced both findings. P1: if a file changes in the moment between Pi's read and our hook, and the read ended in a blank line plus text in square brackets, the read still states a line count when it should state none. No moved line gets hidden, because every numbered line is checked against the file. P2: in the same rare moment, a line that looks like a Pi notice is skipped and the lines below it get a number that is one too low. In 925 normal reads through Pi 1.11.0, no count was wrong. How should I continue?
```

Options:
```text
Fix both, review once more (Recommended)
Fix both, no new review
Accept both as known limits
```

Answer:
```text
Fix both, review once more (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
