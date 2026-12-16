---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: How to properly fix eight open spec-gate gaps, one ranked fix per gap with the root cause confirmed against the code. Shared code: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs. Recorded state: Known Limitations in specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md (gaps 2, 4, 5, 7, 8), specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding (gap 3), specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter (gap 6), and the decision-capture packet 018-auto-record-bound-packet (gap 1). Gap 1: linked worktrees skip auto-record; when a session moves into a linked worktree the gate state lands there but the Stop hook reads the main checkout, so answers wait for /speckit:save. Gap 2: detection skips deferral runtimes; DSH, OpenCode, Vibe and Pi without a dialog never auto-bind a detected packet, only Claude, Codex, Cursor, Devin and Pi with a dialog do. Gap 3: one real path in a first prompt still binds; a review report about exactly one existing packet binds the session to it. Gap 4: a menu-shaped answer to an unrelated question binds; "Which spec folder should I validate?" answered with A) specs/x reads as placement. Gap 5: Cursor binds only from typed replies; no Cursor question tool has been seen returning an answer to a hook. Gap 6: the report filter knows one wrapper; if Claude renames the task-notification block, agent reports reach the gate again, and other runtimes are not covered. Gap 7: POSIX paths only; containment checks append /, so binding fails on Windows paths. Gap 8: two registration tests carry stale counts; they failed on main before this work and still fail.
- Started: 2026-12-13T12:41:38Z
- Status: COMPLETE
- Iteration: 5 of 5
- Session ID: fanout-luna-1797165407305-qkm9a7
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Gap 1: Which workspace root owns a bound spec packet when a session moves into a linked worktree, and what root do the Save and Stop paths read? | runtime-integration | 1.00 | 1 | complete |
| 2 | Trace Gap 2 through the runtime capability checks and the detection call sites for DSH, OpenCode, Vibe, and Pi without a dialog. | runtime-integration | 1.00 | 1 | complete |
| 3 | Trace the first-prompt self-binding and unrelated menu-answer paths for Gaps 3 and 4, including the classifier's intent and answer-provenance checks. | classifier-intent | 1.00 | 2 | complete |
| 4 | Trace Cursor question-answer capture and the agent-report wrapper filter for Gaps 5 and 6, including every runtime that shares the answer helper or prompt sanitizer. | runtime-adapters | 1.00 | 2 | complete |
| 5 | Trace the Windows containment failure and verify the two registration-count claims against their current test assertions and authoritative registration data for Gaps 7 and 8. | path-and-test-contracts | 1.00 | 2 | complete |

- iterationsCompleted: 5
- keyFindings: 8
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] Gap 1: Which workspace root owns a bound spec packet when a session moves into a linked worktree, and what root do the Save and Stop paths read?
- [x] Gap 2: Which capability or runtime condition prevents DSH, OpenCode, Vibe, and Pi without a dialog from auto-binding a detected packet?
- [x] Gaps 3 and 4: Which prompt-intent and answer-provenance checks let one quoted path or an A/B/C menu answer bind an unrelated session?
- [x] Gaps 5 and 6: Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect?
- [x] Gaps 7 and 8: Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄
- score sparkline: ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄
- Last 3 ratios: 1.00 -> 1.00 -> 1.00
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 1.00
- coverageBySources: {"code":88,"cursor.com":1,"other":4}
- WARNING event: novelty_signal_inert metric=newInfoRatio run=5 window=3 sparkline=▄▄▄ — newInfoRatio held flat at 1 across 3 iterations — the novelty signal is uninformative, so convergence and "not exhausted" claims derived from it are untrustworthy.
- Advisory event: trend_flatline metric=score run=5 window=3 sparkline=▄▄▄

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded. (iteration 1)
- The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root. (iteration 1)
- No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526] (iteration 2)
- None established in this iteration. (iteration 2)
- Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event. (iteration 4)
- No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape. (iteration 4)
- No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior. (iteration 5)
- The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10. (iteration 5)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
