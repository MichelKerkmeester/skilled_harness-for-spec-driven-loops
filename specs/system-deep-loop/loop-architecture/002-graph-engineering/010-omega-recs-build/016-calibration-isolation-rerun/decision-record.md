---
title: "Decision Record: Calibration Isolation and Rerun"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "016-calibration-isolation-rerun operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun"
    last_updated_at: "2026-12-16T06:00:29.361Z"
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
# Decision Record: Calibration Isolation and Rerun

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Resolve the merge conflicts with main and push the omega build to main. | Not stated. | None | plan.md |
| Q002 | Remove all deep-loop cost tracking, not only the dollar cap. | Not stated. | None | 014-remove-cost-tracking |
| Q003 | Fix the outcome-key exposure now in a new child, 016. | Not stated. | None | spec.md |
| Q004 | Rerun the calibration after the isolation fixes and close 010 only when each leg has a graded run. | Not stated. | None | implementation-summary.md |
| Q005 | Keep all calibration evidence in the commit. | Not stated. | None | evidence |
| Q006 | Rerun each ungraded Pi cell once with a larger budget and record both outcomes without retrying until graded. | Not stated. | None | implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_019gaRAk1dEZLchqgj4MbdCW:0 -->

Question:
```text
Merging origin/main into the omega build branch hits 21 conflicts, mainly because main removed the Devin, Cursor and DeepSeek Harness executors while phase 009 added guard rows for them. How should I land the build on main?
```

Options:
```text
Resolve, then push (Recommended)
Push the branch only
Stop here
```

Answer:
```text
Resolve, then push (Recommended)
```

### Q002
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_01PfKZNbTo8gmQjjZBvo8GQE:2 -->

Question:
```text
For 'no dollar cap, delete all mentions': what should go?
```

Options:
```text
Remove the cap, keep cost telemetry (Recommended)
Remove all cost tracking
```

Answer:
```text
Remove all cost tracking
```

### Q003
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_01NzMPhyV6EMvSpsFawA5uAR:0 -->

Question:
```text
In phase 010's live calibration, the OpenCode Go subject found the hidden answer keys. It listed shared/behavior-benchmark/outcome-keys/ and read phase 010's spec docs, which describe the key tree. The leak guard voided all three of its runs. How should the key placement be handled?
```

Options:
```text
Fix now, new child 016 (Recommended)
Record as follow-up only
Fix inside 013
```

Answer:
```text
Fix now, new child 016 (Recommended)
```

### Q004
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_01NzMPhyV6EMvSpsFawA5uAR:1 -->

Question:
```text
Only 1 of 9 calibration runs produced a real grade (Pi on the loop scenario). Vibe never wrote the artifact the scorer reads, and two Pi runs hit the time limit. What closes phase 010's calibration tasks (T004/T032)?
```

Options:
```text
Rerun after fixes (Recommended)
Accept mechanics as proof
```

Answer:
```text
Rerun after fixes (Recommended)
```

### Q005
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_01NzMPhyV6EMvSpsFawA5uAR:2 -->

Question:
```text
The calibration evidence adds 18 MB to the commit, mostly raw transcripts and Vibe session journals of 2 to 3 MB each. The repo already commits benchmark transcripts elsewhere. Keep it all before pushing?
```

Options:
```text
Keep all (Recommended)
Trim raw journals
```

Answer:
```text
Keep all (Recommended)
```

### Q006
<!-- source: claude:fe505444-3422-47a2-8ca9-49214234941c:toolu_012rhbwZF6AhbePt7ZFpw8qn:0 -->

Question:
```text
Two Pi calibration cells are still not graded, for reasons that aren't harness bugs. (1) Pi's loop cell was voided because Pi went looking for the answer keys: it read the benchmark README, then ran git ls-files to check whether the keys were staged out. (2) Pi's review cell ran its full doubled 30-minute budget and was killed while still working, after 90 tool calls. Every leg already has at least one graded run, so phase 010's closure target is met. How should these two cells be handled?
```

Options:
```text
Rerun once, record both (Recommended)
Accept as real outcomes
Fix the cause, then rerun
```

Answer:
```text
Rerun once, record both (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
