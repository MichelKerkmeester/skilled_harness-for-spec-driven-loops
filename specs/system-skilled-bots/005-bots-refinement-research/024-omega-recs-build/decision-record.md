---
title: "Decision Record: Omega recommendations build for system-skilled-bots"
description: "The planning decisions that shaped the twelve phases of the Omega recommendations build, recorded on 2026-12-13."
trigger_phrases:
  - "omega recs build decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build"
    last_updated_at: "2026-12-13T09:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the planning decisions and the operator's build instruction"
    next_safe_action: "Run the loop from build-001 to build-005"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Omega recommendations build for system-skilled-bots

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D002 carries the operator's instruction. D001, D003 and D004 are planning decisions made while turning the research into phases. Each names why, so the coordinator can overturn one with a reason.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | One phase per small group of ranks. A phase that builds beside a Draft child of 020 or 022 waits for that child's merge, through a gate item in `loop.md`. | Most ranks amend a seam a Draft child owns and is building now. Waiting for its merge means nothing is built twice and no merge fights over one function. | The research's phase 0, which amends the Draft specs instead | specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/loop.md |
| D002 | Builders are a DeepSeek Flash swarm at max thinking, dispatched by the coordinator through cli-mistral-vibe (`deepseek-flash`), one task per dispatch, each in its child's numbered worktree off the integration branch. Workers never commit: the coordinator reads each diff, runs the gates and commits. Reviewers were first opus-high; on 2026-12-13 the operator set the executor rule "we need to use only deepseek flash max from here on out through cli opencode with opencode go or cli vibe or use swe-2.1 through cli devin at high, extra high or max. for ui work however you can keep using opus medium", so reviewers are DeepSeek Flash max or SWE-2.1 priority, and Opus medium for UI children. The same day the operator approved the loop edit that names those executors and makes each merge verify run only the suites its child touched (answer "Approve both (Recommended)"), because the runner caps a verify at 120 s and the full suite could not finish under load; the full suite still runs as the coordinator's merge gate. On 2026-12-16 the operator narrowed the rule again: "we only use deepseek flash 1214 high or max workers from here, dont use native claude agents at all unless absolutely neccesary", and chose the route "OpenCode Go v4.1-flash (Recommended)", so builders and reviewers, UI children included, are DeepSeek V4.1 Flash at high or max through cli-opencode with OpenCode Go, and the operator approved amending the executor columns of the 020, 021, 022 and 024 loops to say so (answer "Amend and rebind (Recommended)"). | The operator first asked for opus medium, then the same day asked to implement with a DeepSeek Flash max swarm through cli vibe or cli opencode go. Vibe was chosen because its binary matches the skill's version pin, while OpenCode 2.5.1 drifts from the 2.3.2 pin, which the skill says needs approval first. This supersedes the per-child requests for an opus-high builder (005, 006, 007, 012). | Opus builders (the first instruction, superseded) | specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/loop.md |
| D003 | Ranks 1 and 2 go into `022-cloud-hosting-build/010-credential-gateway`, not into a 024 child. A cost-capped run is never retried, the spend ledger is keyed by request id, and an unpriced model is refused under a cap. | 022/010 was not built yet and owns `cost-capped`. A separate child would build the same ledger twice. | The research's ranks 1 and 2 as separate work | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md |
| D004 | Omega's 60 s late-fire default stays out. 020/011 keeps its `run` default. | 60 s is stricter than the bots 120 s grace (`runtime/lib/slot-accounting.ts:43-45`), so it would skip normal launchd jitter and every fire after a laptop wake. | v1's part of rank 5 | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md |
| Q001 | Amend the executor columns of the 020, 021, 022 and 024 loops and D002 to DeepSeek V4.1 Flash at high or max through cli-opencode with OpenCode Go, and rebind each loop. | Not stated. | D002's earlier executor mix (cli-mistral-vibe, SWE-2.1 via cli-devin, Opus medium for UI) | D002, loop.md executor columns in 020, 021, 022 and 024 |
| Q002 | Add baseline skips for merge-002 to merge-005 in the 024 loop and rebind, because those merges landed before a baseline was recorded. | Not stated. | none | loop.md baseline lines |
| Q003 | LOOP_VERIFY_TIMEOUT_MS may raise the loop verify timeout up to a fixed 30-minute ceiling, so whole-suite merge and test-all verifies can record. | Not stated. | None | loop.md merge-003..005 and test-all, loop.cjs verifyTimeoutMs |
| Q004 | Add a baseline skip for merge-005 in the 022 loop and rebind, because the host deploy merge was committed before its baseline was captured, so the baseline ran on the merged tree. | Not stated. | Leaving merge-005 at baseline; reverting and redoing the merge | 022 loop.md baseline line |
| Q005 | Add baseline skips for 020 merge-012, merge-013 and merge-014, 021 merge-013 and 024 merge-008, rebind those loops, and record each with its full-suite verify, because each branch was merged into the integration branch before a baseline was recorded. | Not stated. | Leaving them unrecorded; reverting and redoing each merge | loop.md baseline lines in 020, 021 and 024 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Decision Wording As Received

### D002

The operator's own wording, 2026-12-13.

```text
plan omega recs create phases and implement using ultracode max opus medium parallel
```

The operator's follow-up the same day, which replaced the builder choice:

```text
Implement whenndone using deepseek flash max swarm cli vibe or cli opencode go
```

### Q001
<!-- source: claude:649c5e9f-93ba-4068-ab77-d6f8ccdf1db4:toolu_01UoVW8vAnGaDVnDov98xJm9:1 -->

Question:
```text
Your standing rule is "we only use deepseek flash 1214 high or max workers from here, dont use native claude agents at all unless absolutely neccesary." The executor columns in the 020, 021, 022 and 024 loop.md files and 024's decision D002 still name the earlier mix: cli-mistral-vibe, SWE-2.1 via cli-devin, and Opus medium for UI. Should I amend them to DeepSeek V4.1 Flash, high or max, via cli-opencode with OpenCode Go, quote your rule, and rebind each loop?
```

Options:
```text
Amend and rebind (Recommended)
Amend 024 only
Leave as is
```

Answer:
```text
Amend and rebind (Recommended)
```

### Q002
<!-- source: claude:649c5e9f-93ba-4068-ab77-d6f8ccdf1db4:toolu_01UoVW8vAnGaDVnDov98xJm9:0 -->

Question:
```text
In the 024 loop, merge-002 to merge-005 are merged and their verifies pass when I run them, but the loop refuses to record them as verified. Their baselines were taken after the merges, so they already pass. Should I add four lines to 024's loop.md, each reading `baseline: skip merge-00N because it was merged into the integration branch before a baseline was recorded`, rebind, and then record them with `record --run`?
```

Options:
```text
Add the skips (Recommended)
Leave them unrecorded
```

Answer:
```text
Add the skips (Recommended)
```

### Q003
<!-- source: claude:c626e54f-0281-4c53-81b1-8b32c75a61b5:toolu_01FhLGcxxSgRvbbxgRPFz9cL:0 -->

Question:
```text
The 024 loop is blocked: merge-003/004/005 verify runs the branch's vitest files (~200 s) but loop.cjs hard-caps any verify at 120 s, and a verify repair may not change the command. test-all (full bots suite + cargo) will hit the same cap. How should I unblock it?
```

Options:
```text
Engine: env may raise cap (Recommended)
loop.md: narrow merge verifies
Leave blocked for now
```

Answer:
```text
Engine: env may raise cap (Recommended)
```

### Q004
<!-- source: claude:1b24f7c7-9f0a-440a-a66c-a341a8ccd2d2:toolu_01H8rYyrQCitpbjb11N2VqwT:0 -->

Question:
```text
The 022 loop won't record merge-005 as verified. I committed the 749 merge on 679 (acbe54dc5d4) before recording it, so the loop's first baseline ran on the already-merged tree and passed, and loop.cjs refuses 'verified' when the baseline passed. The merge itself is real: the full suite passed apart from a load-only flake, and typecheck is clean. merge-005 blocks build-009 and test-all. How should I clear it?
```

Options:
```text
Baseline skip (Recommended)
Leave it at baseline
Revert and redo
```

Answer:
```text
Baseline skip (Recommended)
```

### Q005
<!-- source: claude:82df7f2e-fbc4-4bf9-ad3b-a32887f9d0e0:toolu_01CyNsbEHrARokN4BLBP7KYo:0 -->

Question:
```text
Five loop merge items are already merged into 679 but have no failing baseline, so loop.cjs refuses to record them as verified: 020 merge-012, merge-013 and merge-014, 021 merge-013, and 024 merge-008. They block 020 test-all, 021's later items and 024 merge-008's dependents. Should I add a 'baseline: skip <id> because it was merged into the integration branch before a baseline was recorded' line for each to its loop.md, rebind, then record each with the full-suite verify (the same fix you approved for merge-005)?
```

Options:
```text
Add all five (Recommended)
Leave them unrecorded
Revert and redo
```

Answer:
```text
Add all five (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
