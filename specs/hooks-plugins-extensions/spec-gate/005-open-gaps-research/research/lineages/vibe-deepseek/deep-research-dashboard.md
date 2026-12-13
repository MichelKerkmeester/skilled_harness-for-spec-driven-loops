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
- Topic: How to properly fix eight open spec-gate gaps, one ranked fix per gap with the root cause confirmed against the code. Shared code: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs. Recorded state: Known Limitations in specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md (gaps 2, 4, 5, 7, 8), specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding (gap 3), specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter (gap 6), and the decision-capture packet 018-auto-record-bound-packet (gap 1). Gap 1: linked worktrees skip auto-record; when a session moves into a linked worktree the gate state lands there but the Stop hook reads the main checkout, so answers wait for /speckit:save. Gap 2: detection skips deferral runtimes; DSH, OpenCode, Vibe and Pi without a dialog never auto-bind a detected packet, only Claude, Codex, Cursor, Devin and Pi with a dialog do. Gap 3: one real path in a first prompt still binds; a review report about exactly one existing packet binds the session to it. Gap 4: a menu-shaped answer to an unrelated question binds; "Which spec folder should I validate?" answered with A) specs/x reads as placement. Gap 5: Cursor binds only from typed replies; no Cursor question tool has been seen returning an answer to a hook. Gap 6: the report filter knows one wrapper; if Claude renames the task-notification block, agent reports reach the gate again, and other runtimes are not covered. Gap 7: POSIX paths only; containment checks append /, so binding fails on Windows paths. Gap 8: two registration tests carry stale counts; they failed on main before this work and still fail. For each gap give the confirmed root cause with file:line, the proper fix (not a symptom patch), its blast radius and callers, the test that would prove it, and a rank by value over risk. Research only, no implementation.
- Started: 2026-12-13T12:38:19.000Z
- Status: COMPLETE
- Iteration: 5 of 5
- Session ID: fanout-vibe-deepseek-1797165407305-qkm9a7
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
| 1 | Gap 1 (linked-worktree auto-record) and Gap 7 (POSIX-only containment) | path-and-state-resolution | 0.93 | 7 | complete |
| 2 | Gap 2 (deferral runtimes skip detection) and Gap 5 (Cursor binds only from a typed reply) | runtime-adapter-capability | 0.94 | 9 | complete |
| 3 | Gap 3 (one existing folder mentioned in passing binds) and Gap 4 (menu-shaped answer to an unrelated question binds) | binding-heuristics | 0.94 | 9 | complete |
| 4 | Gap 6 (report filter knows one wrapper) and Gap 8 (two registration tests carry stale counts) | prompt-provenance-and-test-drift | 0.95 | 9 | complete |
| 5 | Test surfaces, cross-gap sequencing, and the ranked fix plan for all eight gaps | cross-gap-ranking-and-test-design | 0.94 | 9 | complete |

- iterationsCompleted: 5
- keyFindings: 43
- openQuestions: 0
- resolvedQuestions: 8

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 8/8
- [x] Gap 1: why does a session that moves into a linked worktree lose auto-record because the Stop hook reads the main checkout, and what fixes the state root resolution?
- [x] Gap 2: which runtimes are excluded from packet-detection auto-bind because their classify hook relays a deferral, and where is that branch decided?
- [x] Gap 3: what makes a first prompt containing one real packet path, or a review report naming one existing packet, bind the session when it should not?
- [x] Gap 4: what makes a menu-shaped answer to an unrelated spec question bind as a placement answer, and how should the answer be qualified?
- [x] Gap 5: why does a Cursor session bind only from a typed reply, and what would let a Cursor question tool answer reach the gate?
- [x] Gap 6: how does the agent-report prompt filter recognize a report wrapper, and what happens when the wrapper name changes or belongs to another runtime?
- [x] Gap 7: where do containment and binding checks assume POSIX separators, and what is the portable replacement?
- [x] Gap 8: which registration tests carry stale counts, what are the real counts, and what makes the assertion self-maintaining?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ▁▂▂▃▄▄▄▄▄▄▅▆▆▇█▇▇▆▅▄
- score sparkline: ▁▂▂▃▄▄▄▄▄▄▅▆▆▇█▇▇▆▅▄
- Last 3 ratios: 0.94 -> 0.95 -> 0.94
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.94
- coverageBySources: {"code":126,"other":3}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is. (iteration 1)
- **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo. (iteration 1)
- Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one. (iteration 1)
- **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe. (iteration 2)
- **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced. (iteration 2)
- **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader. (iteration 2)
- Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there. (iteration 2)
- Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks. (iteration 2)
- **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it. (iteration 3)
- **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime. (iteration 3)
- **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice". (iteration 3)
- Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538] (iteration 3)
- **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime. (iteration 4)
- **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid. (iteration 4)
- **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision. (iteration 4)
- Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one. (iteration 4)
- Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved. (iteration 4)
- **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet. (iteration 5)
- **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one. (iteration 5)
- **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction. (iteration 5)
- Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1] (iteration 5)
- Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932] (iteration 5)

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
