---
title: "Decision Record: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-v4-2-2-0-release-notes-priority operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/runtime-and-release/008-v4-2-2-0-release-notes-priority"
    last_updated_at: "2026-12-17T21:28:02.621Z"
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
# Decision Record: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The v4.2.2.0 changelog leads with /deep:loop and the loop gains, then command-only mode, then handover and spec kit. | Not stated. | None | T003 |
| Q002 | After the checks pass, Skilled main is pushed and the GitHub release v4.2.2.0 body is replaced, with the tag left in place. | Not stated. | None | T006 |
| Q003 | Barter's v4.2.2.0 notes keep command-only mode first, then /deep:loop, handover and spec kit, with the removals after them. | Not stated. | None | T007 |
| Q004 | The README drops the benchmark internals, the /deep:loop runner detail, the advisor routing cases and the small leftovers. | Not stated. | None | T008 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_01DY3gnLTA9y8YsCnTmaP6av:1 -->

Question:
```text
Proposed order for v4.2.2.0: the title and opening summary lead with (1) command-only mode, where spec automation turns off outside spec-kit commands and Barter ships it on, (2) /deep:loop plus the loop gains (quota recovery, account failover, goal loop caps), (3) session handover, (4) spec-kit gate binding and validation. Runtime removals, the CLI hub rename, model rosters, Obsidian and the style library move below. The breaking-changes box keeps all 11 items. Does this match what you want?
```

Options:
```text
Yes, that order (Recommended)
Loops first, then command-only
```

Answer:
```text
Loops first, then command-only
```

### Q002
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_01DY3gnLTA9y8YsCnTmaP6av:2 -->

Question:
```text
After the rewrite passes its checks, should I also update the published GitHub release v4.2.2.0 body to match, and push the changelog commit to Skilled main? The tag stays where it is. Undo is editing the body back with gh release edit and reverting the commit.
```

Options:
```text
Push and update release (Recommended)
Commit only
```

Answer:
```text
Push and update release (Recommended)
```

### Q003
<!-- source: claude:14fff9f1-40d1-4b3c-974a-07b98b2f246c:toolu_01Lb21EdwMZaqQiQyxMnQTX6:0 -->

Question:
```text
Barter's v4.2.2.0 changelog leads with command-only mode (correct, Barter turns it on) but then puts the Devin/Cursor/DeepSeek removals, CLI hub and Obsidian ahead of /deep:loop and handover. How should it be reordered?
```

Options:
```text
Command-only, then loops (Recommended)
Loops first, like Skilled
Leave Barter as is
```

Answer:
```text
Command-only, then loops (Recommended)
```

### Q004
<!-- source: claude:14fff9f1-40d1-4b3c-974a-07b98b2f246c:toolu_01Lb21EdwMZaqQiQyxMnQTX6:2 -->

Question:
```text
Which README trims should I apply (HVR, marketing tone, links to the detailed READMEs instead of internals)?
```

Options:
```text
Benchmark internals
/deep:loop paragraph
Advisor entry
Small leftovers
```

Answer:
```text
Benchmark internals, /deep:loop paragraph, Advisor entry, Small leftovers
```

<!-- /ANCHOR:operator-answers-verbatim -->
