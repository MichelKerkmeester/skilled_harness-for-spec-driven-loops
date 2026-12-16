---
title: "Goal: Phase 6: tool-result-scan"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "tool result scan goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/006-tool-result-scan"
    last_updated_at: "2026-12-13T08:27:31Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 6: tool-result-scan

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep a standing grant from answering a run's question when that run read a web or fetch tool result that tripped a high injection rule, and record on every run whether its tool results could be scanned.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The scan runs after the run, on the saved, redacted stdout, and its only effect is skipping the standing grant. It refuses, rewrites and undoes nothing. |
| D2 | Only web and fetch tool results are scanned by default: `WebFetch`, `WebSearch` and an `mcp__` tool whose name contains `fetch`. |
| D3 | Only `claude-stream-json` is scanned in this phase. Every other kind records `contentScan` `unavailable`, and a positive log answer for another kind becomes a follow-up. |
| D4 | The scan fails closed on a readable kind: an error or unreadable stream skips the grant. |
| D5 | No tool-result text is written to a record, event or doc. Open questions are answered from saved or fixture logs only, never a live run. |
| D6 | Building starts only after `020-bots-logic-build/012-grants-and-secrets` merges. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed.
- [ ] A granted question after a high `WebFetch` result parks with `answer` null, pinned by a test that failed before the change.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] Section 4 holds the answers to open questions 2 and 3 with their log sources.
- [ ] Every row of `acceptance-criteria.md` reads `Met`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-13 against `3dde91c9091` |
| 020/012 merged | Pending | Gate for the build |
| Guard lines re-cited | Pending | At plan time: flag `runner.ts:1724`, redaction call `:2306`, guard `:2372-2375` |
| Baseline | Pending | Recorded by T002 before any edit |
| Open question 2 | Pending | Per-kind tool output, from saved or fixture logs |
| Open question 3 | Pending | High hits over all results and over web results only |
| Build | Pending | Built in its own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research placed this as an amendment of 020/012. It is built here as its own child after 020/012 merges, so the grant guard is edited once at a time. |
<!-- /ANCHOR:log -->
