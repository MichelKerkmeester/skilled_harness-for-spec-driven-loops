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
- Topic: Study the omega repository (future-agi/omega at commit 00e2dc56, vendored at specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega) to find concrete improvements for the system-deep-loop hub (.skilled/skills/system-deep-loop/, with its runtime/ scripts and the /deep:research, /deep:review and /deep:loop commands under .skilled/commands/deep/) and its three modes: deep-research, deep-review and deep-loop (the bounded list, rotation and graph loop runner in deep-loop/scripts/loop.cjs). Cover loop logic and stop rules, state, convergence and resume, verification and evidence trust, recursive self-improvement (omega's rsi/ folder), benchmarking and experiments, multi-agent orchestration and fan-out, automation, integration with the rest of the framework, and operator UX. Read omega's ARCHITECTURE.md and README.md first, then its packages, rsi, bench and experiments folders. For every finding name the omega source path and line, the deep-loop file it would change, what changes, the benefit, the cost and risk, and a priority (P0, P1 or P2). Say plainly when omega does something the deep-loop hub already does as well or better, so the synthesis can separate real gaps from parity.
- Started: 2026-12-12T19:21:30Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: fanout-b-deepseek-flash-opencode-go-1797103135644-s63syc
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
| 1 | Loop logic, stop rules, state, convergence and resume | architecture | 0.92 | 6 | complete |
| 2 | Verification and evidence trust | trust | 0.85 | 6 | complete |
| 3 | Recursive self-improvement (omega rsi/) versus deep-loop graph mode | rsi | 0.88 | 6 | complete |
| 4 | Benchmarking and experiments | benchmarking | 0.83 | 6 | complete |
| 5 | Multi-agent orchestration, fan-out, automation, integration and operator UX | orchestration | 0.80 | 5 | complete |
| 6 | Deep-review hardening: executable refutation and reviewer independence | review | 0.78 | 6 | complete |
| 7 | Research-mode context, memory and citation binding | research | 0.82 | 5 | complete |
| 8 | Security, containment and secret handling | security | 0.90 | 6 | complete |
| 9 | Declarative claims and documentation trust | documentation | 0.76 | 5 | complete |
| 10 | Synthesis hardening and final gap/parity ledger | synthesis | 0.35 | 7 | insight |

- iterationsCompleted: 10
- keyFindings: 58
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] How do omega's loop logic, stop rules, state, convergence and resume compare with the deep-loop runtime, and what should change?
- [x] How does omega establish verification and evidence trust, and which mechanisms should deep-research and deep-review adopt?
- [x] What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?
- [x] What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?
- [x] How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ██▇▇▇▇▇▇▇▆▆▆▇▇▇█▇▆▃▁
- score sparkline: ██▇▇▇▇▇▇▇▆▆▆▇▇▇█▇▆▃▁
- Last 3 ratios: 0.90 -> 0.76 -> 0.35
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.35
- coverageBySources: {"code":165,"other":3}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Porting omega's full process kernel as a replacement runtime. It is a general process-lifecycle substrate with SQLite/Postgres snapshots and typed transitions; deep-loop's executor surface is a per-iteration CLI dispatch, and replacing the loop runner would exceed the scope of an evidence-backed improvement. Borrow the specific records instead (Findings 1, 4, 5). (iteration 1)
- Searching omega for a direct equivalent of deep-loop's `goal.md` Loop-row contract found none; omega expresses loop policy through runtime code and agent profiles rather than a declarative per-packet contract. Further time on that comparison is unlikely to produce a gap. (iteration 1)
- Treating omega's checkpoint list as authoritative state. The source explicitly calls the list advisory and keeps committed state as the truth `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts:90]`; a deep-loop port must not become a second source of truth. (iteration 1)
- Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine. (iteration 2)
- Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level. (iteration 2)
- Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`. (iteration 2)
- Looking for an explicit RSI implementation inside deep-loop's graph mode found only the declarative loop contract and the graph-shaped dependencies; there is no population or fitness mechanism to compare one-to-one. The comparison therefore targets the loop state machine, where the gap is real. (iteration 3)
- Porting omega's full genome/matrix runtime. It is a 3,400-line git matrix plus population orchestration designed for a fleet of self-modifying agents; deep-loop's graph mode is a bounded per-packet loop, so the transferable units are the ladder rules, firewall and attribution, not the fleet. (iteration 3)
- Using a single pass/fail verify as the fitness signal for improvement. Omega's own lesson is that a binary gate cannot accumulate valley-crossing gains; a repeated-trial fitness band is required for the ladder to mean anything. (iteration 3)
- Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules. (iteration 4)
- Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree. (iteration 4)
- Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one. (iteration 4)
- Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area. (iteration 5)
- Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation. (iteration 5)
- Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline. (iteration 5)
- Replacing deep-review's severity model with omega's organ verdicts. Deep-review's P0/P1/P2 and PASS/CONDITIONAL/FAIL mapping is a product contract; the transferable mechanism is the executed refutation and independence evidence, not the organ's pass/fail vocabulary. (iteration 6)
- Requiring an executable reproducer for every finding class. Documentation drift and design contradictions have no command; the rule must be evidence-class aware or it will manufacture fake precision. (iteration 6)
- Searching for a deep-review reference that already requires an executable counterexample found only the prose "adversarial self-check" and the `counterevidenceSought` field; the executable form is a genuine gap. (iteration 6)
- Copying omega's full memory store into deep-research. The research packet is a file-based externalized state; the transferable parts are the layered streams and retrieval ranking, not the storage engine. (iteration 7)
- Searching for an existing deep-research source-archiving mechanism found none; the citation rule and the `SOURCE_TAGS` validator only check that a path and line resolve, not that the cited content supports the claim. (iteration 7)
- Treating a URL citation as captured evidence. The whole point of the omega primitive is that a URL can change or disappear; a hash of the source bytes is what makes the claim verifiable later. (iteration 7)
- Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary. (iteration 8)
- Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree. (iteration 8)
- Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real. (iteration 8)
- Adopting omega's entire docs gate. It is tuned to a public-docs site with hundreds of pages and a citation lock file; deep-loop needs a small subset (verified-by, include, citation-lock for capability claims, status consistency), not the full public-site machinery. (iteration 9)
- Marking every prose claim with a verifier. That would be noise; only executable commands and load-bearing capability claims earn a marker. (iteration 9)
- Searching deep-loop docs for an existing `verified-by`, include or citation-lock convention found none; the docs rely on human review and the spec validator's path/line check, so the gap is real. (iteration 9)
- A search for an existing single-executor budget cap or citation-capture helper found none; the findings are not duplicating a hidden implementation. (iteration 10)
- Presenting every P2 as equally urgent. The ledger orders by dependency so a P0/P1 fix is not blocked by a P2 docs task. (iteration 10)
- Re-opening settled parity claims. The loop contract, ledger verification, fan-out accounting and fresh-context design are confirmed as parity-or-ahead; the synthesis should say so plainly rather than force a gap. (iteration 10)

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
