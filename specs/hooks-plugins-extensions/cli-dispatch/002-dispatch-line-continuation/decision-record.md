---
title: "Decision Record: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "002-dispatch-line-continuation operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/cli-dispatch/002-dispatch-line-continuation"
    last_updated_at: "2026-12-13T11:18:14.108Z"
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
# Decision Record: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Resolve the merge conflicts by taking main's trigger-index files and regenerating the index on main. | Not stated. | None | implementation-summary.md, merge commit 8b3c0125ebb |
| Q002 | Follow up on the recorded split-CLI-name lint gap and record the operator answers; leave the unsigned commits on main as they are. | Not stated. | None | implementation-summary.md Known Limitations, packet 003 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:62064a9f-0d42-4e7a-82a9-35d65dbb45df:toolu_01ABRvtDPNUGPHgHRUrJu4V5:0 -->

Question:
```text
Merging the dispatch line-continuation fix (639ddf6e8c5) into main hit conflicts, so I aborted and main is back at 76778e179c3, clean. Main moved at 11:12 when another session merged its integration branch. The only conflicts are the four generated trigger-index files (trigger-index.json and three retrieval fixtures). The code, the test and the packet merge cleanly. How should I resolve this?
```

Options:
```text
Regenerate index (Recommended)
Rebase branch first
Stop here
```

Answer:
```text
Regenerate index (Recommended)
```

### Q002
<!-- source: claude:62064a9f-0d42-4e7a-82a9-35d65dbb45df:toolu_019c8kp9xH6fpL9cai8MQzgQ:0 -->

Question:
```text
Which thing should "fix" cover? The open items after the dispatch line-continuation merge are listed in the options.
```

Options:
```text
Lint gap: split CLI name (Recommended)
Record operator answers
Unsigned commits on main
```

Answer:
```text
Lint gap: split CLI name (Recommended), Record operator answers
```

<!-- /ANCHOR:operator-answers-verbatim -->
