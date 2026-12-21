---
title: "Decision Record: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "030-docs-alignment-remediation operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/030-docs-alignment-remediation"
    last_updated_at: "2026-12-20T22:17:33.848Z"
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
# Decision Record: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | All 154 alignment findings are remediated through Vibe, literal ones by script and judgment ones by Vibe briefs. | Not stated. | None | REQ-001, REQ-002, REQ-003, plan.md |
| Q002 | The three alignment tooling fixes are made: keychainKey false in vibe-deepseek, chmod before delete in prune-runs.cjs and bots-tui in the topic's codeRoots. | Not stated. | None | REQ-004, spec.md Files to Change |
| Q003 | The confirming rerun stays on Vibe, because the plan still has usage. The lane error came from an inherited `MISTRAL_API_KEY` on a spent plan, so the lanes run with that key unset. | The operator stated Vibe has usage, and a ping with the key unset answered `ok` where the same ping with it set failed. | None | REQ-006, tasks.md T011 |
| Q004 | Recorded automatically: Commit via sk-git (Recommended), Strip key in run-lanes, Fix root README guard, Second confirming rerun | Not stated. | None | tasks.md T015, T016, T017, AC-008, AC-009, AC-010 |
| Q005 | Fix all 105 findings of the second confirming rerun, literal ones by script and judgment ones by Vibe briefs. | Not stated. | None | tasks.md T018, AC-011 |
| Q006 | Push the commits to origin once the fix round is committed. | Not stated. | None | implementation-summary.md How It Was Delivered |
| Q007 | Run a third confirming rerun and fix every finding it reports, then commit and push. | Not stated. | None | tasks.md T019, AC-012 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:40b8a3d6-d726-4c03-ab4f-ba652ced8121:toolu_01EpXjmAhpQoYDM2vfH4Wycy:0 -->

Question:
```text
The system-skilled-bots alignment run found 154 open doc findings (3 P0, 74 P1, 77 P2; 52 are literal fixes), and none are fixed yet. How should I remediate them?
```

Options:
```text
All 154 via Vibe (Recommended)
P0 + P1 only
Literal only
Not now
```

Answer:
```text
All 154 via Vibe (Recommended)
```

### Q002
<!-- source: claude:40b8a3d6-d726-4c03-ab4f-ba652ced8121:toolu_01EpXjmAhpQoYDM2vfH4Wycy:1 -->

Question:
```text
Should I also make the three tooling fixes: keychainKey false in the shared vibe-deepseek preset, chmod before delete in prune-runs.cjs, and runtime/bots-tui added to the topic's codeRoots?
```

Options:
```text
Yes, all three (Recommended)
No
```

Answer:
```text
Yes, all three (Recommended)
```

### Q003
<!-- source: claude:03cca3f8-f40d-4c93-8754-5c9217a7fd08:toolu_01BkeYtjq6cHLUP2TNiVkEcY:0 -->

Question:
```text
The confirming alignment rerun for system-skilled-bots failed on all 4 lanes: Vibe's monthly plan quota is used up until 2027-01-01. The openscale and go-a OpenCode DeepSeek routes are also out. How should I handle the rerun (REQ-006: fewer than 154 open findings)?
```

Options:
```text
Defer to Vibe reset (Recommended)
Rerun on codex preset
Rerun on pi mistral
```

Answer:
```text
Vibe has usage
```

### Q004
<!-- source: claude:03cca3f8-f40d-4c93-8754-5c9217a7fd08:toolu_01BYiFBLQD8BWavtALtUdaGL:0 -->

Question:
```text
The system-skilled-bots doc remediation is done and validated, with 127 files uncommitted. What next?
```

Options:
```text
Commit via sk-git (Recommended)
Strip key in run-lanes
Fix root README guard
Second confirming rerun
```

Answer:
```text
Commit via sk-git (Recommended), Strip key in run-lanes, Fix root README guard, Second confirming rerun
```

### Q005

Question:
```text
The second alignment rerun found 105 open findings in the bots docs (0 P0, 34 P1, 71 P2), against 110 before. Should I start another fix round?
```

Options:
```text
Fix P1 only (Recommended)
Fix all 105
Stop here
```

Answer:
```text
Fix all 105
```

### Q006

Question:
```text
Commit 97266b86df1 is on local main, 1 ahead of origin/main. Should I push it?
```

Options:
```text
Push after the fix round (Recommended)
Push now
Don't push
```

Answer:
```text
Push after the fix round (Recommended)
```

### Q007

Question:
```text
Round four's 105 bots-doc fixes are committed and pushed, but no alignment check has run since. Should I run a third /local-alignment system-skilled-bots check to prove what's left?
```

Options:
```text
Run it, report only (Recommended)
Run it and fix all
Stop here
```

Answer:
```text
Run it and fix all
```

<!-- /ANCHOR:operator-answers-verbatim -->
