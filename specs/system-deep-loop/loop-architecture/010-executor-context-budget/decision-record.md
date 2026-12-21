---
title: "Decision Record: Executor context budget for system-deep-loop dispatch"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "010-executor-context-budget operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/010-executor-context-budget"
    last_updated_at: "2026-12-21T05:52:50.813Z"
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
# Decision Record: Executor context budget for system-deep-loop dispatch

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Keep native agent loops in scope of the context budget work. | Not stated. | none | spec.md scope |
| Q002 | Measure only where usage exists, since not every runtime has usage left to measure live. | Not stated. | none | plan.md measurement step |
| Q003 | Build the per-step usage script and take the baseline from the Vibe exports already measured, measuring other runtimes when their usage returns. | Not stated. | none | plan.md, usage script |
| Q004 | Land the budget packet on Skilled main and push it. | Not stated. | none | Skilled main 71f4d9c8f07..d8fa2c3e485 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_012augzUiHC2Xiza86ByPir4:0 -->

Question:
```text
Context-budget plan for every system-deep-loop executor (Vibe, codex, claude, opencode, pi): step one measures input tokens per step on one fixed research brief and one fixed review brief. Then: a contextBudget setting on executor config translated per CLI (compaction threshold, tool output cap, skip project context), the same in quota failover, read/log rules in iteration prompts (grep first, at most 80 lines per read, gate output to a log), a handoff file on failover instead of a bare rerun, and iterations reading a reducer summary plus the last few state rows. The measured cause: whole-file reads re-sent every step, 50 to 84 percent of input. It edits the Skilled skill in its own packet. Start it?
```

Options:
```text
Start, measure first (Recommended)
Measure only
Hold until loop ends
```

Answer:
```text
What about when you use native agents for loops
```

### Q002
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_01WKKfyaMy3amuWnnBT7c3FR:0 -->

Question:
```text
With native agents in scope: the prompt read rules and the reducer-summary input apply to native loops. The per-CLI budget flags don't, because native subagents inherit the parent session's settings. Start the context-budget packet in Skilled with that scope?
```

Options:
```text
Start, native included (Recommended)
Measure only
Hold until loop ends
```

Answer:
```text
We dont have usage for each runtime
```

### Q003
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_019uwKfwLocPrJ4v1nb9nK73:0 -->

Question:
```text
There's no usage left to measure every runtime live. So: build the per-step usage script anyway, take the baseline from the Vibe exports already measured today (b119, fcx, fes, lv, vr8), then make all the changes, with native covered by the prompt and summary rules. Other runtimes get measured whenever their usage comes back. Start the Skilled packet on that basis?
```

Options:
```text
Start, Vibe baseline (Recommended)
Changes only, no script
Hold
```

Answer:
```text
Start, Vibe baseline (Recommended)
```

### Q004
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_01UjvPNdX2SoGvfiVxALbm63:0 -->

Question:
```text
The executor context-budget packet is built and checked in its own Skilled clone: 8 commits, budget flags on every external CLI and every deep-loop mode, read rules and summary input for native agents too. I reran the tests (72 of 72 dispatch tests plus 185 others pass), and the strict validate says PASSED. How should it go into Skilled?
```

Options:
```text
Land on main, no push (Recommended)
Land and push
Hold in the clone
```

Answer:
```text
Land and push
```

<!-- /ANCHOR:operator-answers-verbatim -->
